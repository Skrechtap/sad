import { createHash } from "node:crypto";
import type { Document } from "@langchain/core/documents";
import type { Embeddings } from "@langchain/core/embeddings";
import type { QdrantClient } from "qdrant-client";
import { config } from "../../config";
import { docMtimeMs, docTags } from "./document-metadata";
import { getQdrantClient } from "./qdrant-client.singleton";
import { buildQdrantFilter, type MetadataFilterInput } from "./qdrant-filter";
import { QdrantCollectionService } from "./qdrant-collection.service";

export { getQdrantClient } from "./qdrant-client.singleton";

const BATCH_SIZE = 32;
const SCROLL_PAGE = 256;

export type IndexedSourceState = Map<string, number>;

export type SimilarityHit = {
  document: Document;
  score: number;
};

export function chunkPointId(sourcePath: string, chunkIndex: number): string {
  const hash = createHash("sha256").update(`${sourcePath}\0${chunkIndex}`).digest("hex");
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-${hash.slice(12, 16)}-${hash.slice(16, 20)}-${hash.slice(20, 32)}`;
}

function toPayload(doc: Document) {
  return {
    content: doc.pageContent,
    title: String(doc.metadata.title ?? "Untitled"),
    source_path: String(doc.metadata.source_path ?? ""),
    chunk_index: Number(doc.metadata.chunk_index ?? 0),
    mtime_ms: docMtimeMs(doc),
    tags: docTags(doc),
    embedding_model: config.env.OLLAMA_EMBEDDING_MODEL,
    indexed_at: Date.now(),
  };
}

function payloadToDocument(payload: Record<string, unknown>): Document {
  return new Document({
    pageContent: String(payload.content ?? ""),
    metadata: {
      title: payload.title,
      source_path: payload.source_path,
      chunk_index: payload.chunk_index,
      mtime_ms: payload.mtime_ms,
      tags: payload.tags,
    },
  });
}

export class QdrantVectorStoreService {
  private readonly client: QdrantClient;
  private readonly collections: QdrantCollectionService;
  private readyPromise: Promise<void> | null = null;

  constructor(
    private readonly embeddings: Embeddings,
    client: QdrantClient = getQdrantClient(),
  ) {
    this.client = client;
    this.collections = new QdrantCollectionService(client);
  }

  async resolveVectorSize(): Promise<number> {
    if (config.env.QDRANT_VECTOR_SIZE > 0) return config.env.QDRANT_VECTOR_SIZE;
    const probe = await this.embeddings.embedQuery("dimension probe");
    return probe.length;
  }

  /** Идемпотентная настройка коллекции — при старте или перед первой задачей индексации. */
  async ensureReady(): Promise<void> {
    if (!this.readyPromise) {
      this.readyPromise = (async () => {
        const size = await this.resolveVectorSize();
        await this.collections.ensureCollection(size);
      })();
    }
    await this.readyPromise;
  }

  async getCollectionInfo() {
    return this.collections.getInfo();
  }

  async recreateCollection(): Promise<void> {
    this.readyPromise = null;
    const size = await this.resolveVectorSize();
    await this.collections.recreateCollection(size);
    this.readyPromise = Promise.resolve();
  }

  async getIndexedSourceState(): Promise<IndexedSourceState> {
    const state: IndexedSourceState = new Map();
    let offset: string | number | undefined = undefined;

    while (true) {
      const page = await this.client.scroll(this.collections.collectionName, {
        limit: SCROLL_PAGE,
        offset,
        with_payload: ["source_path", "mtime_ms"],
        with_vector: false,
      });

      for (const p of page.points ?? []) {
        const pl = p.payload as Record<string, unknown> | undefined;
        if (!pl) continue;
        const path = String(pl.source_path ?? "");
        if (!path) continue;
        const mtime = Number(pl.mtime_ms ?? 0);
        const prev = state.get(path);
        if (prev === undefined || mtime > prev) state.set(path, mtime);
      }

      if (!page.next_page_offset) break;
      offset = page.next_page_offset;
    }

    return state;
  }

  async deleteBySourcePath(sourcePath: string): Promise<void> {
    await this.client.delete(this.collections.collectionName, {
      wait: true,
      filter: {
        must: [{ key: "source_path", match: { value: sourcePath } }],
      },
    });
  }

  async upsertDocuments(docs: Document[]): Promise<number> {
    if (docs.length === 0) return 0;
    await this.ensureReady();

    let upserted = 0;
    for (let i = 0; i < docs.length; i += BATCH_SIZE) {
      const batch = docs.slice(i, i + BATCH_SIZE);
      const texts = batch.map((d) => d.pageContent);
      const vectors = await this.embeddings.embedDocuments(texts);

      const points = batch.map((doc, idx) => ({
        id: chunkPointId(String(doc.metadata.source_path), Number(doc.metadata.chunk_index ?? idx)),
        vector: vectors[idx]!,
        payload: toPayload(doc),
      }));

      await this.client.upsert(this.collections.collectionName, {
        wait: true,
        points,
      });
      upserted += points.length;
    }

    return upserted;
  }

  async similaritySearch(
    query: string,
    k: number,
    filter?: MetadataFilterInput,
  ): Promise<SimilarityHit[]> {
    await this.ensureReady();
    const vector = await this.embeddings.embedQuery(query);
    const qFilter = buildQdrantFilter(filter);

    const res = await this.client.search(this.collections.collectionName, {
      vector,
      limit: k,
      with_payload: true,
      filter: qFilter,
    });

    return (res ?? []).map((hit) => ({
      document: payloadToDocument((hit.payload ?? {}) as Record<string, unknown>),
      score: hit.score ?? 0,
    }));
  }
}
