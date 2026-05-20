import type { RequestHandler } from "express";
import { getQdrantClient } from "../../services/qdrant/qdrant-client.singleton";
import { QdrantCollectionService } from "../../services/qdrant/qdrant-collection.service";
import {
  getIndexingJobStatus,
  startBackgroundIndexing,
  syncKnowledgeBase,
} from "../../services/rag/index.service";
import { getRetrievalService } from "../../services/rag/retrieval.service";
import { VaultAutoIndexService } from "../../services/indexing/vault-auto-index.service";
import type { IndexRequestDto, SearchRequestDto } from "./rag.validation";

export const ragStatusController: RequestHandler = async (_req, res) => {
  const collections = new QdrantCollectionService(getQdrantClient());
  const ready = await collections.isReady();
  const info = await collections.getInfo();

  res.json({
    qdrant: { ready },
    collection: { name: info.name, pointsCount: info.pointsCount, vectorSize: info.vectorSize },
    indexing: getIndexingJobStatus(),
    autoIndex: VaultAutoIndexService.getInstance().getStatus(),
  });
};

export const ragIndexJobController: RequestHandler = (_req, res) => {
  res.json(getIndexingJobStatus());
};

export const ragIndexController: RequestHandler = async (req, res) => {
  const body = req.validatedBody as IndexRequestDto;

  if (body.background) {
    const started = startBackgroundIndexing(body.mode);
    return res.status(202).json({
      ok: true,
      background: true,
      jobId: started.jobId,
      status: started.status,
      message:
        started.status === "already_running"
          ? "Indexing already in progress"
          : "Indexing started in background",
    });
  }

  const result = await syncKnowledgeBase(body.mode);
  return res.json({ ok: result.status !== "failed", ...result });
};

/** Админский семантический поиск — только отрывки, без скачивания сырых файлов vault. */
export const ragSearchController: RequestHandler = async (req, res) => {
  const body = req.validatedBody as SearchRequestDto;
  const hits = await getRetrievalService().retrieveWithScores(body.query, { filter: body.filter });

  res.json({
    query: body.query,
    results: hits.map((h) => ({
      title: h.title,
      sourcePath: h.sourcePath,
      chunkIndex: h.chunkIndex,
      score: h.score,
      excerpt: h.content.slice(0, 500),
    })),
  });
};
