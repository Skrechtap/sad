import { Document } from "@langchain/core/documents";
import { config } from "../../config";
import { KB_ABSENT_MESSAGE } from "../grounding/grounding.constants";
import { buildGroundedSystemPrompt } from "../grounding/secure-prompt.builder";
import { logger } from "../../logger/logger";
import type { ChatMessage } from "../ai/ollamaAi.service";
import { excludedHitFromChunk } from "./citation.builder";
import { getRetrievalService, type RetrievedChunk } from "./retrieval.service";
import type { PublicCitation, PublicGrounding, RetrievalTransparency } from "./rag.types";

export type { PublicCitation, PublicGrounding, GroundingStatus } from "./rag.types";

export type GroundingPrepareResult = {
  useLlm: boolean;
  systemPrompt: string;
  citations: PublicCitation[];
  fixedAnswer?: string;
  grounding: PublicGrounding;
};

function lastUserMessage(messages: ChatMessage[]): string {
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i]?.role === "user") return messages[i].content ?? "";
  }
  return "";
}

function chunksToDocuments(chunks: RetrievedChunk[]): Document[] {
  return chunks.map(
    (c) =>
      new Document({
        pageContent: c.content,
        metadata: {
          title: c.title,
          source_path: c.sourcePath,
          chunk_index: c.chunkIndex,
          mtime_ms: c.mtimeMs,
          tags: c.tags,
          relevance_score: c.score,
        },
      }),
  );
}

function buildRetrievalTransparency(
  scored: RetrievedChunk[],
  relevant: RetrievedChunk[],
  usedInPrompt: number,
  minScore: number,
): RetrievalTransparency {
  const chunkKey = (c: RetrievedChunk) => `${c.sourcePath}\0${c.chunkIndex}`;
  const aboveKeys = new Set(relevant.map(chunkKey));
  const excluded = scored.filter((c) => !aboveKeys.has(chunkKey(c)));

  return {
    totalRetrieved: scored.length,
    aboveThreshold: relevant.length,
    usedInPrompt,
    minScore,
    excludedSample: excluded.length
      ? excluded.slice(0, 5).map((c) => excludedHitFromChunk(c))
      : undefined,
  };
}

function noContextResult(
  strict: boolean,
  minScore: number,
  scored: RetrievedChunk[] = [],
): GroundingPrepareResult {
  const absent = config.env.KB_ABSENT_MESSAGE;
  return {
    useLlm: false,
    systemPrompt: "",
    citations: [],
    fixedAnswer: absent,
    grounding: {
      strict,
      status: "no_context",
      chunkCount: 0,
      minScore,
      retrieval:
        scored.length > 0
          ? buildRetrievalTransparency(scored, [], 0, minScore)
          : undefined,
    },
  };
}

export class RagPipeline {
  constructor(private readonly retrieval = getRetrievalService()) {}

  async prepare(messages: ChatMessage[]): Promise<GroundingPrepareResult> {
    const strict = config.env.RAG_STRICT_GROUNDING;
    const minScore = config.env.RAG_MIN_RELEVANCE_SCORE;
    const query = lastUserMessage(messages);

    if (!query.trim()) {
      return noContextResult(strict, minScore);
    }

    if (!config.env.RAG_ENABLED) {
      if (strict) {
        logger.warn("Strict grounding: RAG disabled — returning absent message");
        return noContextResult(true, minScore);
      }
      return {
        useLlm: true,
        systemPrompt: config.env.CHAT_SYSTEM_PROMPT,
        citations: [],
        grounding: { strict: false, status: "retrieval_unavailable", chunkCount: 0 },
      };
    }

    try {
      const scored = await this.retrieval.retrieveWithScores(query);
      const relevant = scored.filter((c) => (c.score ?? 0) >= minScore);

      if (relevant.length === 0) {
        logger.info(
          { queryLength: query.length, candidates: scored.length, minScore },
          "Strict grounding: no relevant KB context",
        );
        return noContextResult(strict, minScore, scored);
      }

      const docs = chunksToDocuments(relevant);
      const { systemPrompt, citations } = buildGroundedSystemPrompt(
        docs,
        config.env.RAG_MAX_CONTEXT_CHARS,
      );

      if (citations.length === 0) {
        return noContextResult(strict, minScore, scored);
      }

      const retrieval = buildRetrievalTransparency(scored, relevant, citations.length, minScore);
      const grounding: PublicGrounding = {
        strict,
        status: "grounded",
        chunkCount: citations.length,
        minScore,
        retrieval,
      };

      if (strict) {
        return { useLlm: true, systemPrompt, citations, grounding };
      }

      return {
        useLlm: true,
        systemPrompt: `${config.env.CHAT_SYSTEM_PROMPT}\n\n${systemPrompt}`,
        citations,
        grounding: { ...grounding, strict: false },
      };
    } catch (e) {
      logger.warn({ err: e }, "Retrieval failed");
      if (strict) {
        return {
          useLlm: false,
          systemPrompt: "",
          citations: [],
          fixedAnswer: config.env.KB_ABSENT_MESSAGE,
          grounding: { strict: true, status: "retrieval_unavailable", chunkCount: 0, minScore },
        };
      }
      return {
        useLlm: true,
        systemPrompt: config.env.CHAT_SYSTEM_PROMPT,
        citations: [],
        grounding: { strict: false, status: "retrieval_unavailable", chunkCount: 0 },
      };
    }
  }
}

export { KB_ABSENT_MESSAGE };
