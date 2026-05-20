import { OllamaEmbeddings } from "@langchain/community/embeddings/ollama";
import { config } from "../../config";

let cached: OllamaEmbeddings | null = null;

export function getEmbeddingModel(): OllamaEmbeddings {
  if (cached) return cached;
  cached = new OllamaEmbeddings({
    baseUrl: config.env.OLLAMA_BASE_URL,
    model: config.env.OLLAMA_EMBEDDING_MODEL,
  });
  return cached;
}
