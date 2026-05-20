import cors from "cors";
import helmet from "helmet";
import type { Application, Request, Response, NextFunction } from "express";
import { getSecurityProfile } from "../config/security.config";
import { applySecureCookies } from "./secureCookies";
import { createRateLimiters } from "./rateLimit";
import { bruteForceProtection } from "./bruteForce";
import { auditRequestMiddleware } from "./auditLog";
function createCorsMiddleware() {
  const profile = getSecurityProfile();

  if (profile.corsOrigins.length === 0) {
    if (profile.isProduction) {
      throw new Error("CORS_ORIGINS must be set in production");
    }
    return cors({ origin: true, credentials: true });
  }

  const allowlist = new Set(profile.corsOrigins);

  return cors({
    origin(origin, callback) {
      if (!origin) return callback(null, true);
      if (allowlist.has(origin)) return callback(null, true);
      callback(null, false);
    },
    credentials: true,
    methods: ["GET", "POST", "OPTIONS"],
    allowedHeaders: ["Content-Type", "Accept", "Authorization", "x-rag-admin-key"],
    maxAge: 600,
  });
}

function createHelmetMiddleware() {
  const profile = getSecurityProfile();

  return helmet({
    contentSecurityPolicy: profile.helmet.contentSecurityPolicy ? undefined : false,
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: "same-site" },
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
    hsts: profile.helmet.hsts
      ? { maxAge: 31_536_000, includeSubDomains: true, preload: true }
      : false,
    frameguard: { action: "deny" },
    noSniff: true,
    hidePoweredBy: true,
  });
}

/** Дополнительные заголовки безопасности для корпоративных деплоев. */
function additionalSecureHeaders() {
  return (_req: Request, res: Response, next: NextFunction) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("X-Frame-Options", "DENY");
    res.setHeader("Permissions-Policy", "geolocation=(), microphone=(), camera=()");
    res.setHeader("X-Permitted-Cross-Domain-Policies", "none");
    next();
  };
}

export function applyEnterpriseSecurity(app: Application) {
  const limiters = createRateLimiters();

  app.use(createHelmetMiddleware());
  app.use(additionalSecureHeaders());
  app.use(createCorsMiddleware());
  applySecureCookies(app);
  app.use(limiters.global);
  app.use(bruteForceProtection);
  app.use(auditRequestMiddleware);

  app.use("/api/chat", limiters.chat);
  app.use("/api/auth", limiters.authProbe);
  app.use("/api/rag", limiters.authProbe);
}
