import type { RequestHandler } from "express";
import { getSecurityProfile } from "../config/security.config";
import { auditSecurityEvent } from "./auditLog";
import { AppHttpError } from "./httpError";

type Entry = { failures: number; firstAt: number; blockedUntil?: number };

const store = new Map<string, Entry>();

function clientKey(req: { ip?: string; headers: Record<string, unknown> }): string {
  const fwd = req.headers["x-forwarded-for"];
  const ip = typeof fwd === "string" ? fwd.split(",")[0]?.trim() : req.ip;
  return ip ?? "unknown";
}

function prune(key: string, now: number, windowMs: number) {
  const e = store.get(key);
  if (!e) return;
  if (e.blockedUntil && e.blockedUntil <= now) {
    store.delete(key);
    return;
  }
  if (now - e.firstAt > windowMs * 2) store.delete(key);
}

/**
 * Учитывает повторные 401/403 на чувствительных маршрутах (сбои corp auth, admin keys).
 */
export const bruteForceProtection: RequestHandler = (req, res, next) => {
  const profile = getSecurityProfile();
  const key = clientKey(req);
  const now = Date.now();
  prune(key, now, profile.bruteForce.windowMs);

  const entry = store.get(key);
  if (entry?.blockedUntil && entry.blockedUntil > now) {
    auditSecurityEvent(req, "brute_force_blocked", { clientKey: key });
    return next(
      new AppHttpError("Too many failed attempts. Try again later.", 429, "BRUTE_FORCE_BLOCKED", true),
    );
  }

  res.on("finish", () => {
    const status = res.statusCode;
    const sensitive =
      req.path.includes("/auth/") ||
      req.path.includes("/rag/index") ||
      status === 403 ||
      status === 401;

    if (!sensitive || (status !== 401 && status !== 403)) return;

    const e = store.get(key) ?? { failures: 0, firstAt: now };
    if (now - e.firstAt > profile.bruteForce.windowMs) {
      e.failures = 0;
      e.firstAt = now;
    }
    e.failures += 1;

    if (e.failures >= profile.bruteForce.maxAttempts) {
      e.blockedUntil = now + profile.bruteForce.blockMs;
      auditSecurityEvent(req, "brute_force_threshold", {
        clientKey: key,
        failures: e.failures,
      });
    }

    store.set(key, e);
  });

  next();
};
