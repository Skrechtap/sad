import { QdrantClient } from "qdrant-client";
import { config } from "../../config";

let client: QdrantClient | null = null;

/** Общий клиент Qdrant на процесс (без нового подключения на каждый запрос). */
export function getQdrantClient(): QdrantClient {
  if (!client) {
    client = new QdrantClient({
      url: config.env.QDRANT_URL,
      apiKey: config.env.QDRANT_API_KEY,
    });
  }
  return client;
}
