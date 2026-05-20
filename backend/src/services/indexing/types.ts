export type IndexMode = "full" | "incremental";

export type PhaseTimingsMs = {
  scanVault: number;
  loadVectorState: number;
  chunking: number;
  embedding: number;
  vectorUpsert: number;
  vectorDelete: number;
  collectionSetup: number;
  total: number;
};

export type ChunkStatistics = {
  totalChunks: number;
  minChunkLength: number;
  maxChunkLength: number;
  avgChunkLength: number;
  chunksPerDocument: {
    min: number;
    max: number;
    avg: number;
  };
};

export type DocumentStatistics = {
  scanned: number;
  updated: number;
  skipped: number;
  removed: number;
  failed: number;
};

export type IndexStatistics = {
  jobId: string;
  mode: IndexMode;
  status: "completed" | "failed";
  startedAt: string;
  finishedAt: string;
  timings: PhaseTimingsMs;
  documents: DocumentStatistics;
  chunks: ChunkStatistics;
  vectors: {
    upserted: number;
    deleteOperations: number;
  };
  errors: Array<{ path?: string; message: string }>;
};

export type IndexJobSnapshot = {
  jobId: string;
  mode: IndexMode;
  status: "queued" | "running" | "completed" | "failed";
  startedAt: string;
  finishedAt?: string;
  progress?: {
    phase: string;
    processed: number;
    total: number;
  };
  result?: IndexStatistics;
  error?: string;
};
