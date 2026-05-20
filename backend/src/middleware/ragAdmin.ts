import { timingSafeEqual } from "node:crypto";
import type { RequestHandler } from "express";
import { config } from "../config";

function safeEqual(a: string, b: string): boolean {
  const ba = Buffer.from(a);
  const bb = Buffer.from(b);
  if (ba.length !== bb.length) return false;
  return timingSafeEqual(ba, bb);
}

export const requireRagAdmin: RequestHandler = (req, res, next) => {
  const expected = config.env.RAG_ADMIN_API_KEY;
  if (!expected) {
    return res.status(503).json({
      error: "RAG_ADMIN_DISABLED",
      message: "Set RAG_ADMIN_API_KEY to enable admin API",
      requestId: req.id,
    });
  }

  const provided = req.header("x-rag-admin-key") ?? "";
  if (!provided || !safeEqual(provided, expected)) {
    return res.status(401).json({
      error: "UNAUTHORIZED",
      requestId: req.id,
    });
  }

  next();
};
