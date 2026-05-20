import rateLimit from "express-rate-limit";
import { getSecurityProfile } from "../config/security.config";
import { AppHttpError } from "./httpError";

function limiter(windowMs: number, max: number, code: string) {
  return rateLimit({
    windowMs,
    max,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (req, _res, next) => {
      next(new AppHttpError("Too many requests", 429, code, true));
    },
    keyGenerator: (req) => {
      const user = req.corporateUser?.user;
      const ip = req.ip ?? "unknown";
      return user ? `u:${user}` : `ip:${ip}`;
    },
  });
}

export function createRateLimiters() {
  const p = getSecurityProfile();
  return {
    global: limiter(p.rateLimitGlobal.windowMs, p.rateLimitGlobal.max, "RATE_LIMIT_GLOBAL"),
    chat: limiter(p.rateLimitChat.windowMs, p.rateLimitChat.max, "RATE_LIMIT_CHAT"),
    authProbe: limiter(
      p.rateLimitAuthProbe.windowMs,
      p.rateLimitAuthProbe.max,
      "RATE_LIMIT_AUTH",
    ),
  };
}
