import type { Document } from "@langchain/core/documents";

export function docMtimeMs(doc: Document): number {
  const v = doc.metadata.mtime_ms ?? doc.metadata.stats_mtimeMs;
  return typeof v === "number" ? v : 0;
}

export function docTags(doc: Document): string[] {
  const t = doc.metadata.tags;
  if (Array.isArray(t) && t.every((x) => typeof x === "string")) return t;
  return [];
}
