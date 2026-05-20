import type { Document } from "@langchain/core/documents";
import type { ChunkStatistics } from "./types";

export function emptyChunkStats(): ChunkStatistics {
  return {
    totalChunks: 0,
    minChunkLength: 0,
    maxChunkLength: 0,
    avgChunkLength: 0,
    chunksPerDocument: { min: 0, max: 0, avg: 0 },
  };
}

export function mergeChunkStats(
  acc: ChunkStatistics,
  chunks: Document[],
  docsCount = 1,
): ChunkStatistics {
  if (chunks.length === 0) return acc;

  const lengths = chunks.map((c) => c.pageContent.length);
  const minL = Math.min(...lengths);
  const maxL = Math.max(...lengths);
  const sumL = lengths.reduce((a, b) => a + b, 0);

  const totalChunks = acc.totalChunks + chunks.length;
  const prevSum = acc.avgChunkLength * acc.totalChunks;
  const avgChunkLength = totalChunks > 0 ? Math.round((prevSum + sumL) / totalChunks) : 0;

  const minChunkLength =
    acc.totalChunks === 0 ? minL : Math.min(acc.minChunkLength, minL);
  const maxChunkLength =
    acc.totalChunks === 0 ? maxL : Math.max(acc.maxChunkLength, maxL);

  const prevDocChunks = acc.chunksPerDocument.avg * (acc.totalChunks > 0 ? docsCount : 0);
  const docChunkCount = chunks.length;
  const chunksPerDoc = {
    min:
      acc.totalChunks === 0
        ? docChunkCount
        : Math.min(acc.chunksPerDocument.min, docChunkCount),
    max:
      acc.totalChunks === 0
        ? docChunkCount
        : Math.max(acc.chunksPerDocument.max, docChunkCount),
    avg: Math.round((prevDocChunks + docChunkCount) / Math.max(1, docsCount)),
  };

  return {
    totalChunks,
    minChunkLength,
    maxChunkLength,
    avgChunkLength,
    chunksPerDocument: chunksPerDoc,
  };
}

export function finalizeChunksPerDocument(
  stats: ChunkStatistics,
  perDocCounts: number[],
): ChunkStatistics {
  if (perDocCounts.length === 0) return stats;
  return {
    ...stats,
    chunksPerDocument: {
      min: Math.min(...perDocCounts),
      max: Math.max(...perDocCounts),
      avg: Math.round(perDocCounts.reduce((a, b) => a + b, 0) / perDocCounts.length),
    },
  };
}
