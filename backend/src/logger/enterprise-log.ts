import { getLogConfig } from "./log-config";
import { EnterpriseLogger } from "./enterprise-logger";
import { getWinstonLogger } from "./winston.factory";

export type StructuredLogMeta = Record<string, unknown> & {
  event?: string;
  requestId?: string;
};

function write(
  category: "request" | "ai" | "security" | "suspicious" | "error",
  level: "info" | "warn" | "error",
  event: string,
  meta: StructuredLogMeta,
  message: string,
) {
  const logger = getWinstonLogger(category);
  logger.log(level, message, { event, ...meta });
}

export function logHttpRequest(meta: {
  requestId?: string;
  method: string;
  path: string;
  statusCode: number;
  durationMs: number;
  ip?: string;
  user?: string;
  contentLength?: number;
}) {
  const level = meta.statusCode >= 500 ? "error" : meta.statusCode >= 400 ? "warn" : "info";
  write("request", level, "http_request", meta, "HTTP request completed");
}

export function logSecurityEvent(event: string, meta: StructuredLogMeta = {}) {
  write("security", "info", event, meta, "Security event");
}

export function logSuspiciousActivity(event: string, meta: StructuredLogMeta = {}) {
  write("suspicious", "warn", event, meta, "Suspicious activity");
}

export type AiQueryPhase = "start" | "complete" | "error";

export function logAiQuery(phase: AiQueryPhase, meta: StructuredLogMeta) {
  const level = phase === "error" ? "error" : "info";
  write("ai", level, `ai_query_${phase}`, { phase, ...meta }, `AI query ${phase}`);
}

export function logApplicationError(meta: StructuredLogMeta, message: string) {
  write("error", "error", (meta.event as string) ?? "application_error", meta, message);
  const app = new EnterpriseLogger(getWinstonLogger("app"));
  app.error(meta, message);
}

export function truncateForLog(text: string, maxChars: number): string {
  if (text.length <= maxChars) return text;
  return `${text.slice(0, maxChars)}…`;
}

export function summarizeChatMessages(messages: Array<{ role: string; content: string }>) {
  const cfg = getLogConfig();
  const userMessages = messages.filter((m) => m.role === "user");
  const totalChars = messages.reduce((sum, m) => sum + (m.content?.length ?? 0), 0);
  const lastUser = userMessages.at(-1)?.content ?? "";

  return {
    messageCount: messages.length,
    userTurns: userMessages.length,
    totalChars,
    lastUserPreview: cfg.logAiContent
      ? truncateForLog(lastUser, cfg.aiPreviewChars)
      : undefined,
    lastUserFingerprint: cfg.logAiContent ? undefined : fingerprint(lastUser),
  };
}

function fingerprint(text: string): string {
  let h = 0;
  for (let i = 0; i < text.length; i++) {
    h = (h * 31 + text.charCodeAt(i)) | 0;
  }
  return `fp:${(h >>> 0).toString(16)}:len${text.length}`;
}
