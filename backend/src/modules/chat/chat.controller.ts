import type { Request, RequestHandler, Response } from "express";
import { logAiQuery, summarizeChatMessages } from "../../logger/enterprise-log";
import { createId } from "../../utils/id";
import type { ChatRequestDto } from "./chat.validation";
import { ChatService } from "./chat.service";

function wantsSse(req: Request, body: ChatRequestDto): boolean {
  const accept = String(req.headers.accept ?? "");
  return body.stream === true || accept.includes("text/event-stream");
}

function sseWrite(res: Response, event: string, data: unknown): void {
  res.write(`event: ${event}\n`);
  res.write(`data: ${JSON.stringify(data)}\n\n`);
}

export function createChatController(chatService = new ChatService()): RequestHandler {
  return async (req, res) => {
    const body = req.validatedBody as ChatRequestDto;
    const stream = wantsSse(req, body);
    const summary = summarizeChatMessages(body.messages);
    const started = Date.now();

    logAiQuery("start", {
      requestId: req.id,
      user: req.corporateUser?.user,
      stream,
      ...summary,
    });

    const completeAiLog = (extra: Record<string, unknown>) => {
      logAiQuery("complete", {
        requestId: req.id,
        user: req.corporateUser?.user,
        stream,
        durationMs: Date.now() - started,
        ...summary,
        ...extra,
      });
    };

    if (!stream) {
      try {
        const out = await chatService.chatOnce(body.messages);
        completeAiLog({
          model: out.meta.model,
          responseChars: out.content.length,
          sourceCount: out.sources.length,
          groundingStatus: out.grounding?.status,
        });
        res.json({
          message: {
            id: createId(),
            role: "assistant",
            content: out.content,
            createdAt: out.createdAt,
          },
          meta: out.meta,
          sources: out.sources,
          grounding: out.grounding,
        });
      } catch (e) {
        const err = e as Error & { code?: string };
        logAiQuery("error", {
          requestId: req.id,
          user: req.corporateUser?.user,
          stream: false,
          durationMs: Date.now() - started,
          code: err.code,
          message: err.message,
        });
        throw e;
      }
      return;
    }

    res.status(200);
    res.setHeader("content-type", "text/event-stream; charset=utf-8");
    res.setHeader("cache-control", "no-cache, no-transform");
    res.setHeader("connection", "keep-alive");
    res.setHeader("x-accel-buffering", "no");
    res.flushHeaders?.();

    const messageId = createId();
    sseWrite(res, "meta", { requestId: req.id, messageId, startedAt: new Date().toISOString() });

    let full = "";
    let model: string | undefined;
    let doneReason: string | undefined;

    try {
      for await (const evt of chatService.chatStream(body.messages)) {
        if (evt.type === "sources") {
          sseWrite(res, "sources", { citations: evt.citations });
        } else if (evt.type === "grounding") {
          sseWrite(res, "grounding", evt.grounding);
        } else if (evt.type === "meta") {
          model = evt.meta.model;
          sseWrite(res, "model", evt.meta);
        } else if (evt.type === "delta") {
          full += evt.delta;
          sseWrite(res, "delta", { content: evt.delta });
        } else if (evt.type === "done") {
          doneReason = evt.doneReason;
          sseWrite(res, "done", {
            message: { id: messageId, role: "assistant", content: full, createdAt: evt.createdAt },
            doneReason: evt.doneReason,
          });
        }
      }
      completeAiLog({ model, responseChars: full.length, doneReason });
    } catch (e) {
      const err = e as Error & { code?: string };
      logAiQuery("error", {
        requestId: req.id,
        user: req.corporateUser?.user,
        stream: true,
        durationMs: Date.now() - started,
        code: err.code,
        message: err.message,
      });
      req.log?.error({ err: e }, "Streaming chat failed");
      sseWrite(res, "error", {
        error: err.code ?? "CHAT_STREAM_ERROR",
        message: err.message ?? "Streaming error",
        requestId: req.id,
      });
    } finally {
      res.end();
    }
  };
}
