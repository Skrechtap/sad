import { logger } from "../logger/logger";
import { getEmbeddingModel } from "../services/rag/embedding.service";
import { QdrantVectorStoreService } from "../services/qdrant/qdrant-vector-store.service";

/** Создаёт коллекцию Qdrant один раз при старте (без ensureReady на каждый запрос). */
export async function bootstrapQdrant(): Promise<void> {
  const store = new QdrantVectorStoreService(getEmbeddingModel());
  await store.ensureReady();
  logger.info("Qdrant collection ready");
}
