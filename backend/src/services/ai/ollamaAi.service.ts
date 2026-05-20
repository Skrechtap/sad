import { config } from "../../config";
import { logger } from "../../logger/logger";

export type ChatRole = "user" | "assistant" | "system";
export type ChatMessage = { role: ChatRole; content: string };

type OllamaChatRequest = {
  model: string;
  messages: ChatMessage[];
  stream: boolean;
};

type OllamaStreamChunk = {
  model?: string;
  created_at?: string;
  message?: { role?: ChatRole; content?: string };
  done?: boolean;
  done_reason?: string;
};

export type AiChatMeta = {
  provider: "ollama";
  model: string;
};

export type AiChatResult = {
  meta: AiChatMeta;
  content: string;
  createdAt: string;
};

function sleep(ms: number) {
  return new Promise((r) => setTimeout(r, ms));
}

function isRetriableStatus(status: number) {
  return status === 408 || status === 409 || status === 429 || (status >= 500 && status <= 599);
}

function toUpstreamError(message: string, extra?: { status?: number; code?: string }) {
  const err: any = new Error(message);
  err.status = extra?.status ?? 502;
  err.code = extra?.code ?? "UPSTREAM_OLLAMA_ERROR";
  return err;
}

export class OllamaAiService {
  async chatOnce(input: { messages: ChatMessage[]; systemPrompt: string }): Promise<AiChatResult> {
    let content = "";
    let createdAt = new Date().toISOString();
    let model = config.env.OLLAMA_MODEL;

    for await (const evt of this.chatStream(input)) {
      if (evt.type === "meta") model = evt.meta.model;
      if (evt.type === "delta") content += evt.delta;
      if (evt.type === "done") {
        createdAt = evt.createdAt;
        break;
      }
    }

    return { meta: { provider: "ollama", model }, content, createdAt };
  }

  async *chatStream(input: {
    messages: ChatMessage[];
    systemPrompt: string;
  }): AsyncGenerator<
    | { type: "meta"; meta: AiChatMeta }
    | { type: "delta"; delta: string }
    | { type: "done"; createdAt: string; doneReason?: string }
  > {
    const trimmed = input.messages
      .filter((m) => m.role !== "system")
      .slice(-config.env.CHAT_MAX_HISTORY);

    const payload: OllamaChatRequest = {
      model: config.env.OLLAMA_MODEL,
      stream: true,
      messages: [{ role: "system", content: input.systemPrompt }, ...trimmed],
    };

    const url = new URL("/api/chat", config.env.OLLAMA_BASE_URL).toString();

    const attemptMax = config.env.OLLAMA_RETRY_MAX + 1;
    for (let attempt = 1; attempt <= attemptMax; attempt++) {
      const ctrl = new AbortController();
      const timeout = setTimeout(() => ctrl.abort(), config.env.OLLAMA_TIMEOUT_MS);
      try {
        const res = await fetch(url, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(payload),
          signal: ctrl.signal,
        });

        if (!res.ok) {
          const text = await res.text().catch(() => "");
          if (attempt < attemptMax && isRetriableStatus(res.status)) {
            logger.warn(
              { event: "ollama_retry", model: payload.model, status: res.status, attempt },
              "Ollama upstream retry",
            );
            await sleep(config.env.OLLAMA_RETRY_BASE_DELAY_MS * attempt * attempt);
            continue;
          }
          throw toUpstreamError(`Ollama error ${res.status}: ${text || res.statusText}`, {
            status: 502,
            code: "UPSTREAM_OLLAMA_HTTP_ERROR",
          });
        }

        if (!res.body) throw toUpstreamError("Ollama returned empty body", { code: "UPSTREAM_EMPTY_BODY" });

        yield { type: "meta", meta: { provider: "ollama", model: payload.model } };

        const reader = res.body.getReader();
        const dec = new TextDecoder();
        let buffer = "";
        let createdAt = new Date().toISOString();
        let doneReason: string | undefined;

        while (true) {
          const { value, done } = await reader.read();
          if (done) break;
          buffer += dec.decode(value, { stream: true });

          while (true) {
            const nl = buffer.indexOf("\n");
            if (nl === -1) break;
            const line = buffer.slice(0, nl).trim();
            buffer = buffer.slice(nl + 1);
            if (!line) continue;

            let obj: OllamaStreamChunk;
            try {
              obj = JSON.parse(line) as OllamaStreamChunk;
            } catch {
              continue;
            }

            if (obj.created_at) createdAt = obj.created_at;
            const delta = obj.message?.content ?? "";
            if (delta) yield { type: "delta", delta };

            if (obj.done) {
              doneReason = obj.done_reason;
              yield { type: "done", createdAt, doneReason };
              return;
            }
          }
        }

        yield { type: "done", createdAt, doneReason };
        return;
      } catch (e: any) {
        const isAbort = e?.name === "AbortError";
        if (attempt < attemptMax && !isAbort) {
          await sleep(config.env.OLLAMA_RETRY_BASE_DELAY_MS * attempt * attempt);
          continue;
        }
        if (isAbort) {
          const err: any = new Error("Ollama request timed out");
          err.status = 504;
          err.code = "UPSTREAM_TIMEOUT";
          throw err;
        }
        throw toUpstreamError(e instanceof Error ? e.message : "Ollama request failed", {
          code: "UPSTREAM_OLLAMA_FETCH_ERROR",
        });
      } finally {
        clearTimeout(timeout);
      }
    }
  }
}

