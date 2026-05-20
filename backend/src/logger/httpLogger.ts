import type { RequestHandler } from "express";
import { logHttpRequest } from "./enterprise-log";
import { logger } from "./logger";

function resolveRequestId(req: { headers: Record<string, unknown> }, res: { setHeader: (n: string, v: string) => void }): string {
  const hdr = req.headers["x-request-id"];
  const id = Array.isArray(hdr) ? hdr[0] : hdr;
  if (typeof id === "string" && id.trim()) return id.trim();

  const fallback =
    globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;
  res.setHeader("x-request-id", fallback);
  return fallback;
}

/**
 * Корпоративное логирование HTTP — requestId, дочерний логгер, структурированный лог по завершении.
 */
export const httpLogger: RequestHandler = (req, res, next) => {
  const requestId = resolveRequestId(req, res);
  req.id = requestId;
  req.log = logger.child({ requestId });

  const start = Date.now();

  res.on("finish", () => {
    logHttpRequest({
      requestId,
      method: req.method,
      path: req.path,
      statusCode: res.statusCode,
      durationMs: Date.now() - start,
      ip: req.ip,
      user: req.corporateUser?.user,
      contentLength: res.getHeader("content-length")
        ? Number(res.getHeader("content-length"))
        : undefined,
    });
  });

  next();
};
