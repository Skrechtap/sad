import type { AppEnv } from "./env";

/**
 * Быстрый отказ при небезопасной production-конфигурации (вызывается из loadEnv).
 */
export function assertProductionSafety(env: AppEnv): void {
  if (env.NODE_ENV !== "production") return;

  if (!env.CORP_AUTH_ENABLED) {
    throw new Error("CORP_AUTH_ENABLED must be true in production");
  }

  if (env.CORP_AUTH_DEV_USER?.trim()) {
    throw new Error("CORP_AUTH_DEV_USER must not be set in production");
  }

  if (!env.RAG_ADMIN_API_KEY || env.RAG_ADMIN_API_KEY.length < 16) {
    throw new Error("RAG_ADMIN_API_KEY must be set (min 16 characters) in production");
  }

  const origins = env.CORS_ORIGINS?.trim() || env.CORS_ORIGIN?.trim();
  if (!origins) {
    throw new Error("CORS_ORIGINS must be set in production");
  }
}
