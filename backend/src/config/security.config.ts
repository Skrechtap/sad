import { config } from "./index";

export type SecurityProfile = {
  isProduction: boolean;
  corsOrigins: string[];
  bodyLimit: string;
  rateLimitGlobal: { windowMs: number; max: number };
  rateLimitChat: { windowMs: number; max: number };
  rateLimitAuthProbe: { windowMs: number; max: number };
  bruteForce: { windowMs: number; maxAttempts: number; blockMs: number };
  helmet: {
    hsts: boolean;
    contentSecurityPolicy: boolean;
  };
  cookies: {
    secure: boolean;
    sameSite: "strict" | "lax" | "none";
    httpOnly: boolean;
    signed: boolean;
  };
};

function parseOrigins(raw: string | undefined): string[] {
  if (!raw?.trim()) return [];
  return raw
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

export function getSecurityProfile(): SecurityProfile {
  const isProduction = config.env.NODE_ENV === "production";
  const origins =
    parseOrigins(config.env.CORS_ORIGINS).length > 0
      ? parseOrigins(config.env.CORS_ORIGINS)
      : parseOrigins(config.env.CORS_ORIGIN);

  return {
    isProduction,
    corsOrigins: origins,
    bodyLimit: config.env.REQUEST_BODY_LIMIT,
    rateLimitGlobal: {
      windowMs: config.env.RATE_LIMIT_WINDOW_MS,
      max: config.env.RATE_LIMIT_MAX,
    },
    rateLimitChat: {
      windowMs: config.env.RATE_LIMIT_CHAT_WINDOW_MS,
      max: config.env.RATE_LIMIT_CHAT_MAX,
    },
    rateLimitAuthProbe: {
      windowMs: config.env.RATE_LIMIT_AUTH_WINDOW_MS,
      max: config.env.RATE_LIMIT_AUTH_MAX,
    },
    bruteForce: {
      windowMs: config.env.BRUTE_FORCE_WINDOW_MS,
      maxAttempts: config.env.BRUTE_FORCE_MAX_ATTEMPTS,
      blockMs: config.env.BRUTE_FORCE_BLOCK_MS,
    },
    helmet: {
      hsts: isProduction && config.env.SECURITY_HSTS_ENABLED,
      contentSecurityPolicy: false,
    },
    cookies: {
      secure: isProduction || config.env.COOKIE_SECURE,
      sameSite: config.env.COOKIE_SAME_SITE,
      httpOnly: true,
      signed: Boolean(config.env.COOKIE_SECRET),
    },
  };
}
