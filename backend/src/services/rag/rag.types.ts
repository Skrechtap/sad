export type GroundingStatus = "grounded" | "no_context" | "retrieval_unavailable";

export type ExcludedRetrievalHit = {
  title: string;
  sourcePath: string;
  confidence: number;
};

export type RetrievalTransparency = {
  totalRetrieved: number;
  aboveThreshold: number;
  usedInPrompt: number;
  minScore: number;
  excludedSample?: ExcludedRetrievalHit[];
};

export type PublicGrounding = {
  strict: boolean;
  status: GroundingStatus;
  chunkCount: number;
  minScore?: number;
  retrieval?: RetrievalTransparency;
};

/** Публичная ссылка на источник — только пути относительно vault (без абсолютных путей сервера). */
export type PublicCitation = {
  index: number;
  title: string;
  sourcePath: string;
  chunkIndex: number;
  excerpt: string;
  confidence: number;
  tags?: string[];
  modifiedAt?: string;
  usedInPrompt: boolean;
};
