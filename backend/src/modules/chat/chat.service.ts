import { config } from "../../config";
import {
  OllamaAiService,
  type AiChatMeta,
  type ChatMessage,
} from "../../services/ai/ollamaAi.service";
import { RagPipeline, type GroundingPrepareResult, type PublicCitation } from "../../services/rag/rag-pipeline";

export type ChatOnceResult = {
  content: string;
  createdAt: string;
  meta: AiChatMeta;
  sources: PublicCitation[];
  grounding: GroundingPrepareResult["grounding"];
};

export type ChatStreamEvent =
  | { type: "sources"; citations: PublicCitation[] }
  | { type: "grounding"; grounding: GroundingPrepareResult["grounding"] }
  | { type: "meta"; meta: AiChatMeta }
  | { type: "delta"; delta: string }
  | { type: "done"; createdAt: string; doneReason?: string };

function fixedLlmResult(answer: string): {
  meta: AiChatMeta;
  content: string;
  createdAt: string;
} {
  return {
    meta: { provider: "ollama", model: config.env.OLLAMA_MODEL },
    content: answer,
    createdAt: new Date().toISOString(),
  };
}

export class ChatService {
  constructor(
    private readonly ai = new OllamaAiService(),
    private readonly rag = new RagPipeline(),
  ) {}

  async chatOnce(messages: ChatMessage[]): Promise<ChatOnceResult> {
    const prep = await this.rag.prepare(messages);

    if (!prep.useLlm && prep.fixedAnswer) {
      const fixed = fixedLlmResult(prep.fixedAnswer);
      return {
        ...fixed,
        sources: prep.citations,
        grounding: prep.grounding,
      };
    }

    const out = await this.ai.chatOnce({
      messages,
      systemPrompt: prep.systemPrompt,
    });

    return { ...out, sources: prep.citations, grounding: prep.grounding };
  }

  async *chatStream(messages: ChatMessage[]): AsyncGenerator<ChatStreamEvent> {
    const prep = await this.rag.prepare(messages);

    yield { type: "sources", citations: prep.citations };
    yield { type: "grounding", grounding: prep.grounding };

    if (!prep.useLlm && prep.fixedAnswer) {
      const now = new Date().toISOString();
      yield { type: "meta", meta: { provider: "ollama", model: config.env.OLLAMA_MODEL } };
      yield { type: "delta", delta: prep.fixedAnswer };
      yield { type: "done", createdAt: now, doneReason: "no_kb_context" };
      return;
    }

    for await (const evt of this.ai.chatStream({
      messages,
      systemPrompt: prep.systemPrompt,
    })) {
      yield evt;
    }
  }
}
