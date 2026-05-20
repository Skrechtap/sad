import { QdrantClient } from "qdrant-client";
import { config } from "../../config";
import { logger } from "../../logger/logger";

export type CollectionInfo = {
  name: string;
  exists: boolean;
  pointsCount?: number;
  vectorSize?: number;
  distance?: string;
  status?: string;
};

const PAYLOAD_INDEX_FIELDS: Array<{ field_name: string; field_schema: "keyword" | "integer" }> = [
  { field_name: "source_path", field_schema: "keyword" },
  { field_name: "title", field_schema: "keyword" },
  { field_name: "tags", field_schema: "keyword" },
  { field_name: "mtime_ms", field_schema: "integer" },
];

export class QdrantCollectionService {
  constructor(private readonly client: QdrantClient) {}

  get collectionName() {
    return config.env.QDRANT_COLLECTION;
  }

  async isReady(): Promise<boolean> {
    try {
      await this.client.getCollections();
      return true;
    } catch {
      return false;
    }
  }

  async getInfo(): Promise<CollectionInfo> {
    const name = this.collectionName;
    try {
      const details = await this.client.getCollection(name);
      return {
        name,
        exists: true,
        pointsCount: details.points_count ?? undefined,
        vectorSize: details.config?.params?.vectors?.size,
        distance: details.config?.params?.vectors?.distance,
        status: details.status,
      };
    } catch (e: any) {
      if (isNotFound(e)) {
        return { name, exists: false };
      }
      throw e;
    }
  }

  async ensureCollection(vectorSize: number): Promise<void> {
    const info = await this.getInfo();
    if (info.exists) {
      if (info.vectorSize && info.vectorSize !== vectorSize) {
        const err: any = new Error(
          `Qdrant collection "${this.collectionName}" vector size mismatch: expected ${vectorSize}, got ${info.vectorSize}. Run full reindex or recreate collection.`,
        );
        err.status = 409;
        err.code = "QDRANT_VECTOR_SIZE_MISMATCH";
        throw err;
      }
      await this.ensurePayloadIndexes();
      return;
    }

    await this.client.createCollection(this.collectionName, {
      vectors: {
        size: vectorSize,
        distance: config.env.QDRANT_DISTANCE,
      },
      optimizers_config: {
        default_segment_number: 2,
      },
      replication_factor: config.env.QDRANT_REPLICATION_FACTOR,
    });

    await this.ensurePayloadIndexes();
    logger.info(
      { collection: this.collectionName, vectorSize, distance: config.env.QDRANT_DISTANCE },
      "Qdrant collection created",
    );
  }

  async recreateCollection(vectorSize: number): Promise<void> {
    try {
      await this.client.deleteCollection(this.collectionName);
    } catch (e: any) {
      if (!isNotFound(e)) logger.warn({ err: e }, "Delete collection before recreate");
    }
    await this.ensureCollection(vectorSize);
  }

  private async ensurePayloadIndexes(): Promise<void> {
    for (const idx of PAYLOAD_INDEX_FIELDS) {
      try {
        await this.client.createPayloadIndex(this.collectionName, idx);
      } catch (e: any) {
        const msg = String(e?.message ?? "");
        if (/already exists|exist/i.test(msg)) continue;
        logger.debug({ err: e, field: idx.field_name }, "Payload index create skipped");
      }
    }
  }
}

function isNotFound(e: unknown): boolean {
  const any = e as { status?: number; message?: string };
  return any?.status === 404 || /404|not\s*found/i.test(String(any?.message ?? ""));
}
