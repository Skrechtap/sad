import type { Document } from "@langchain/core/documents";
import { logger } from "../../logger/logger";
import { getEmbeddingModel } from "../rag/embedding.service";
import { vaultDocToChunkDocuments } from "../rag/markdown-chunking";
import type { IndexMode } from "./types";
import type { VaultDocument } from "../vault/vault.service";
import { VaultService } from "../vault/vault.service";
import { QdrantVectorStoreService } from "../qdrant/qdrant-vector-store.service";
import {
  emptyChunkStats,
  finalizeChunksPerDocument,
  mergeChunkStats,
} from "./chunk-stats";
import type { IndexStatistics, PhaseTimingsMs } from "./types";

function nowIso() {
  return new Date().toISOString();
}

function docMtime(v: VaultDocument): number {
  const stats = v.metadata.stats as { mtimeMs?: number } | undefined;
  return typeof stats?.mtimeMs === "number" ? stats.mtimeMs : 0;
}

function elapsed(start: number) {
  return Math.round(performance.now() - start);
}

export type IndexProgressCallback = (update: {
  phase: string;
  processed: number;
  total: number;
}) => void;

export class KnowledgeBaseIndexer {
  private readonly vault: VaultService;
  private readonly onProgress?: IndexProgressCallback;

  constructor(opts?: { onProgress?: IndexProgressCallback }) {
    this.vault = new VaultService();
    this.onProgress = opts?.onProgress;
  }

  async run(jobId: string, mode: IndexMode = "incremental"): Promise<IndexStatistics> {
    const startedAt = nowIso();
    const tTotal = performance.now();

    const timings: PhaseTimingsMs = {
      scanVault: 0,
      loadVectorState: 0,
      chunking: 0,
      embedding: 0,
      vectorUpsert: 0,
      vectorDelete: 0,
      collectionSetup: 0,
      total: 0,
    };

    const documents = {
      scanned: 0,
      updated: 0,
      skipped: 0,
      removed: 0,
      failed: 0,
    };

    let chunkStats = emptyChunkStats();
    const perDocChunkCounts: number[] = [];
    let vectorsUpserted = 0;
    let deleteOperations = 0;
    const errors: IndexStatistics["errors"] = [];

    const embeddings = getEmbeddingModel();
    const store = new QdrantVectorStoreService(embeddings);

    const report = (phase: string, processed: number, total: number) => {
      this.onProgress?.({ phase, processed, total });
      logger.debug({ jobId, phase, processed, total }, "Index progress");
    };

    logger.info({ jobId, mode }, "Knowledge base indexing started");

    try {
      report("scan_vault", 0, 1);
      const tScan = performance.now();
      const vaultDocs = await this.vault.listMarkdownDocuments();
      timings.scanVault = elapsed(tScan);
      documents.scanned = vaultDocs.length;
      report("scan_vault", 1, 1);

      logger.info(
        { jobId, documents: vaultDocs.length, scanMs: timings.scanVault },
        "Vault scan complete",
      );

      if (mode === "full") {
        const tSetup = performance.now();
        report("collection_setup", 0, 1);
        await store.recreateCollection();
        timings.collectionSetup = elapsed(tSetup);
        report("collection_setup", 1, 1);

        const tChunk = performance.now();
        report("chunking", 0, vaultDocs.length);
        const allChunks: Document[] = [];
        for (let i = 0; i < vaultDocs.length; i++) {
          try {
            const chunks = await vaultDocToChunkDocuments(vaultDocs[i]!);
            allChunks.push(...chunks);
            perDocChunkCounts.push(chunks.length);
            chunkStats = mergeChunkStats(chunkStats, chunks, vaultDocs.length);
            report("chunking", i + 1, vaultDocs.length);
          } catch (e) {
            documents.failed++;
            errors.push({
              path: vaultDocs[i]!.path,
              message: e instanceof Error ? e.message : String(e),
            });
          }
        }
        timings.chunking = elapsed(tChunk);
        chunkStats = finalizeChunksPerDocument(chunkStats, perDocChunkCounts);

        const tUpsert = performance.now();
        report("embedding", 0, 1);
        vectorsUpserted = await store.upsertDocuments(allChunks);
        timings.embedding = elapsed(tUpsert);
        timings.vectorUpsert = timings.embedding;
        report("embedding", 1, 1);

        documents.updated = vaultDocs.length - documents.failed;
      } else {
        const tState = performance.now();
        report("load_vector_state", 0, 1);
        await store.ensureReady();
        const indexed = await store.getIndexedSourceState();
        timings.loadVectorState = elapsed(tState);
        report("load_vector_state", 1, 1);

        const vaultByPath = new Map(vaultDocs.map((d) => [d.path, d]));

        const tDel = performance.now();
        for (const path of indexed.keys()) {
          if (!vaultByPath.has(path)) {
            await store.deleteBySourcePath(path);
            deleteOperations++;
            documents.removed++;
            logger.info({ jobId, path }, "Removed deleted vault document from index");
          }
        }
        timings.vectorDelete += elapsed(tDel);

        report("incremental_sync", 0, vaultDocs.length);

        for (let i = 0; i < vaultDocs.length; i++) {
          const doc = vaultDocs[i]!;
          const mtime = docMtime(doc);
          const prev = indexed.get(doc.path);

          if (prev !== undefined && prev === mtime) {
            documents.skipped++;
            report("incremental_sync", i + 1, vaultDocs.length);
            continue;
          }

          try {
            if (prev !== undefined) {
              const tOneDel = performance.now();
              await store.deleteBySourcePath(doc.path);
              timings.vectorDelete += elapsed(tOneDel);
              deleteOperations++;
            }

            const tChunk = performance.now();
            const chunks = await vaultDocToChunkDocuments(doc);
            timings.chunking += elapsed(tChunk);

            perDocChunkCounts.push(chunks.length);
            chunkStats = mergeChunkStats(chunkStats, chunks, perDocChunkCounts.length);
            chunkStats = finalizeChunksPerDocument(chunkStats, perDocChunkCounts);

            const tUpsert = performance.now();
            const n = await store.upsertDocuments(chunks);
            const upsertMs = elapsed(tUpsert);
            timings.embedding += upsertMs;
            timings.vectorUpsert += upsertMs;
            vectorsUpserted += n;
            documents.updated++;

            logger.info(
              {
                jobId,
                path: doc.path,
                chunks: chunks.length,
                mtime,
                upsertMs,
              },
              "Indexed changed document",
            );
          } catch (e) {
            documents.failed++;
            errors.push({
              path: doc.path,
              message: e instanceof Error ? e.message : String(e),
            });
            logger.error({ jobId, path: doc.path, err: e }, "Failed to index document");
          }

          report("incremental_sync", i + 1, vaultDocs.length);
        }
      }

      timings.total = elapsed(tTotal);
      const finishedAt = nowIso();

      const stats: IndexStatistics = {
        jobId,
        mode,
        status: errors.length > 0 && documents.updated === 0 ? "failed" : "completed",
        startedAt,
        finishedAt,
        timings,
        documents,
        chunks: chunkStats,
        vectors: {
          upserted: vectorsUpserted,
          deleteOperations,
        },
        errors,
      };

      logger.info(
        {
          jobId,
          mode,
          timings,
          documents,
          chunks: chunkStats,
          vectors: stats.vectors,
          errorCount: errors.length,
        },
        "Knowledge base indexing finished",
      );

      return stats;
    } catch (e) {
      timings.total = elapsed(tTotal);
      const finishedAt = nowIso();
      const message = e instanceof Error ? e.message : String(e);
      errors.push({ message });

      logger.error({ jobId, err: e, timings }, "Knowledge base indexing failed");

      return {
        jobId,
        mode,
        status: "failed",
        startedAt,
        finishedAt,
        timings,
        documents,
        chunks: chunkStats,
        vectors: { upserted: vectorsUpserted, deleteOperations },
        errors,
      };
    }
  }
}
