import type { Document } from "@langchain/core/documents";
import { getEmbeddingModel } from "./embedding.service";
import { QdrantVectorStoreService } from "../qdrant/qdrant-vector-store.service";
import { buildQdrantFilter, parseTagsEnv, type MetadataFilterInput } from "../qdrant/qdrant-filter";
import { sanitizeVaultMetadataFilter } from "../vault/vault-filter.security";
import { config } from "../../config";
import { logger } from "../../logger/logger";
import { docMtimeMs } from "../qdrant/document-metadata";

export type RetrievedChunk = {
  content: string;
  title: string;
  sourcePath: string;
  chunkIndex: number;
  score?: number;
  tags?: string[];
  mtimeMs?: number;
};

export type RetrievalOptions = {
  filter?: MetadataFilterInput;
};

function docTags(doc: Document): string[] | undefined {
  const t = doc.metadata.tags;
  if (Array.isArray(t) && t.every((x) => typeof x === "string")) return t;
  return undefined;
}

function docToChunk(doc: Document, score?: number): RetrievedChunk {
  return {
    content: doc.pageContent,
    title: String(doc.metadata.title ?? "Untitled"),
    sourcePath: String(doc.metadata.source_path ?? ""),
    chunkIndex: Number(doc.metadata.chunk_index ?? 0),
    score,
    tags: docTags(doc),
    mtimeMs: docMtimeMs(doc) || undefined,
  };
}

function defaultFilter(override?: MetadataFilterInput): MetadataFilterInput | undefined {
  const tags = parseTagsEnv(config.env.RAG_FILTER_TAGS);
  const base = sanitizeVaultMetadataFilter(override);
  if (!tags && !base) return base;
  return { ...base, tags: base?.tags ?? tags };
}

let storeSingleton: QdrantVectorStoreService | null = null;

function getVectorStore(): QdrantVectorStoreService {
  if (!storeSingleton) {
    storeSingleton = new QdrantVectorStoreService(getEmbeddingModel());
  }
  return storeSingleton;
}

let retrievalSingleton: RetrievalService | null = null;

export function getRetrievalService(): RetrievalService {
  if (!retrievalSingleton) retrievalSingleton = new RetrievalService();
  return retrievalSingleton;
}

export class RetrievalService {
  /**
   * Семантический поиск в Qdrant с оценкой (чат RAG и админский поиск).
   */
  async retrieveWithScores(query: string, opts: RetrievalOptions = {}): Promise<RetrievedChunk[]> {
    if (!config.env.RAG_ENABLED || !query.trim()) return [];

    const filter = defaultFilter(opts.filter);

    try {
      const store = getVectorStore();
      const rows = await store.similaritySearch(query, config.env.RAG_TOP_K, filter);
      return rows.map((r) => docToChunk(r.document, r.score));
    } catch (e) {
      logger.warn({ err: e }, "Scored retrieval failed");
      return [];
    }
  }
}
