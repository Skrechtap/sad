import type { Document } from "@langchain/core/documents";
import type { ExcludedRetrievalHit, PublicCitation } from "./rag.types";
import type { RetrievedChunk } from "./retrieval.service";
import { sanitizeKbExcerpt } from "../grounding/secure-prompt.builder";

const EXCERPT_MAX_CHARS = 480;

export function sanitizePublicSourcePath(raw: string): string {
  const normalized = raw.replace(/\\/g, "/").replace(/^\/+/, "");
  const segments = normalized.split("/").filter((s) => s && s !== "." && s !== "..");
  return segments.join("/") || "unknown.md";
}

export function normalizeConfidence(score: unknown): number {
  const n = typeof score === "number" && Number.isFinite(score) ? score : 0;
  return Math.max(0, Math.min(1, n));
}

export function truncateExcerpt(text: string, max = EXCERPT_MAX_CHARS): string {
  const clean = sanitizeKbExcerpt(text);
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max)}…`;
}

export function mtimeToIso(mtimeMs: unknown): string | undefined {
  const n = typeof mtimeMs === "number" && Number.isFinite(mtimeMs) && mtimeMs > 0 ? mtimeMs : undefined;
  if (!n) return undefined;
  return new Date(n).toISOString();
}

export function citationFromDocument(doc: Document, index: number, usedInPrompt: boolean): PublicCitation {
  const title = sanitizeKbExcerpt(String(doc.metadata.title ?? "Untitled"));
  const body = doc.pageContent;
  const tags = Array.isArray(doc.metadata.tags)
    ? (doc.metadata.tags as unknown[]).filter((t): t is string => typeof t === "string")
    : undefined;

  return {
    index,
    title,
    sourcePath: sanitizePublicSourcePath(String(doc.metadata.source_path ?? "")),
    chunkIndex: Number(doc.metadata.chunk_index ?? 0),
    excerpt: truncateExcerpt(body),
    confidence: normalizeConfidence(doc.metadata.relevance_score),
    tags: tags?.length ? tags : undefined,
    modifiedAt: mtimeToIso(doc.metadata.mtime_ms),
    usedInPrompt,
  };
}

export function excludedHitFromChunk(chunk: RetrievedChunk): ExcludedRetrievalHit {
  return {
    title: chunk.title,
    sourcePath: sanitizePublicSourcePath(chunk.sourcePath),
    confidence: normalizeConfidence(chunk.score),
  };
}
