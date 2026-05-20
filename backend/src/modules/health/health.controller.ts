import type { RequestHandler } from "express";
import { config } from "../../config";
import { QdrantCollectionService } from "../../services/qdrant/qdrant-collection.service";
import { getQdrantClient } from "../../services/qdrant/qdrant-vector-store.service";

export const healthController: RequestHandler = async (req, res) => {
  let qdrant: { ready: boolean; collectionExists?: boolean } = { ready: false };
  try {
    const svc = new QdrantCollectionService(getQdrantClient());
    const ready = await svc.isReady();
    const info = ready ? await svc.getInfo() : { exists: false };
    qdrant = { ready, collectionExists: info.exists };
  } catch {
    qdrant = { ready: false };
  }

  res.json({
    status: "ok",
    env: config.env.NODE_ENV,
    qdrant,
    requestId: req.id,
    timestamp: new Date().toISOString(),
  });
};

