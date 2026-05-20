import { http } from "@/services/http";

export type ChatRole = "user" | "assistant" | "system";

export type SourceCitation = {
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

export type GroundingInfo = {
  strict: boolean;
  status: "grounded" | "no_context" | "retrieval_unavailable";
  chunkCount: number;
  minScore?: number;
  retrieval?: RetrievalTransparency;
};

export type ChatMessageDto = {
  id: string;
  role: ChatRole;
  content: string;
  createdAt: string;
  sources?: SourceCitation[];
  grounding?: GroundingInfo;
};

export type ChatRequest = {
  messages: Array<Pick<ChatMessageDto, "role" | "content">>;
};

export type ChatResponse = {
  message: ChatMessageDto;
  meta?: { provider: string; model: string };
  sources?: SourceCitation[];
  grounding?: GroundingInfo;
};

export async function sendChat(req: ChatRequest): Promise<ChatResponse> {
  return http.postJson<ChatResponse>("/chat", req);
}
