import { z } from "zod";
import { assertProductionSafety } from "./production-guards";

function parseBool(v: boolean | string | undefined, defaultValue: boolean): boolean {
  if (v === undefined) return defaultValue;
  if (typeof v === "boolean") return v;
  const s = v.trim().toLowerCase();
  if (["1", "true", "yes", "on"].includes(s)) return true;
  if (["0", "false", "no", "off"].includes(s)) return false;
  return defaultValue;
}

const EnvSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PORT: z.coerce.number().int().positive().default(8080),
  TRUST_PROXY: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => parseBool(v, true)),
  CORS_ORIGIN: z.string().optional(),
  CORS_ORIGINS: z.string().optional(),

  REQUEST_BODY_LIMIT: z.string().default("1mb"),
  RATE_LIMIT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
  RATE_LIMIT_MAX: z.coerce.number().int().positive().default(300),
  RATE_LIMIT_CHAT_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
  RATE_LIMIT_CHAT_MAX: z.coerce.number().int().positive().default(40),
  RATE_LIMIT_AUTH_WINDOW_MS: z.coerce.number().int().positive().default(60_000),
  RATE_LIMIT_AUTH_MAX: z.coerce.number().int().positive().default(60),
  BRUTE_FORCE_WINDOW_MS: z.coerce.number().int().positive().default(300_000),
  BRUTE_FORCE_MAX_ATTEMPTS: z.coerce.number().int().positive().default(20),
  BRUTE_FORCE_BLOCK_MS: z.coerce.number().int().positive().default(900_000),
  SECURITY_HSTS_ENABLED: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => parseBool(v, true)),
  AUDIT_LOG_ENABLED: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => parseBool(v, true)),

  LOG_LEVEL: z.string().optional(),
  LOG_DIR: z.string().default("./logs"),
  LOG_SERVICE_NAME: z.string().min(1).default("ai-chat-backend"),
  LOG_CONSOLE_ENABLED: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => parseBool(v, true)),
  LOG_FILE_ENABLED: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => (v === undefined ? undefined : parseBool(v, true))),
  LOG_ROTATE_MAX_SIZE: z.string().default("20m"),
  LOG_ROTATE_MAX_FILES: z.string().default("14d"),
  LOG_AI_PREVIEW_CHARS: z.coerce.number().int().min(0).max(2000).default(120),
  LOG_AI_CONTENT: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => parseBool(v, false)),
  COOKIE_SECRET: z.string().min(16).optional(),
  COOKIE_SECURE: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => parseBool(v, false)),
  COOKIE_SAME_SITE: z.enum(["strict", "lax", "none"]).default("strict"),

  OLLAMA_BASE_URL: z.string().url().default("http://ollama:11434"),
  OLLAMA_MODEL: z.string().min(1).default("qwen2.5"),
  OLLAMA_TIMEOUT_MS: z.coerce.number().int().positive().max(300_000).default(60_000),
  OLLAMA_RETRY_MAX: z.coerce.number().int().min(0).max(10).default(2),
  OLLAMA_RETRY_BASE_DELAY_MS: z.coerce.number().int().min(0).max(30_000).default(250),

  KB_VAULT_PATH: z.string().min(1).default("/vault"),
  KB_MAX_FILE_SIZE_BYTES: z.coerce
    .number()
    .int()
    .positive()
    .max(50_000_000)
    .default(2_000_000),
  KB_VAULT_RESOLVE_REALPATH: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => parseBool(v, true)),
  KB_VAULT_REJECT_ROOT_SYMLINK: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => parseBool(v, true)),

  KB_AUTO_INDEX: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => parseBool(v, false)),
  KB_AUTO_INDEX_ON_STARTUP: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => parseBool(v, false)),
  KB_WATCH_DEBOUNCE_MS: z.coerce.number().int().min(500).max(120_000).default(3000),
  KB_WATCH_STABILITY_MS: z.coerce.number().int().min(100).max(10_000).default(500),
  KB_WATCH_USE_POLLING: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => parseBool(v, false)),

  QDRANT_URL: z.string().url().default("http://qdrant:6333"),
  QDRANT_COLLECTION: z.string().min(1).default("obsidian_kb"),
  QDRANT_API_KEY: z.string().optional(),
  QDRANT_VECTOR_SIZE: z.coerce.number().int().min(0).max(8192).default(0),
  QDRANT_DISTANCE: z.enum(["Cosine", "Euclid", "Dot"]).default("Cosine"),
  QDRANT_REPLICATION_FACTOR: z.coerce.number().int().min(1).max(3).default(1),

  RAG_ADMIN_API_KEY: z.string().min(8).optional(),
  RAG_FILTER_TAGS: z.string().optional(),

  OLLAMA_EMBEDDING_MODEL: z.string().min(1).default("nomic-embed-text"),

  RAG_ENABLED: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => parseBool(v, true)),
  RAG_TOP_K: z.coerce.number().int().min(1).max(50).default(5),
  RAG_FETCH_K: z.coerce.number().int().min(1).max(100).default(24),
  RAG_CHUNK_SIZE: z.coerce.number().int().min(100).max(8000).default(1200),
  RAG_CHUNK_OVERLAP: z.coerce.number().int().min(0).max(2000).default(200),
  RAG_LAMBDA_MULT: z.coerce.number().min(0).max(1).default(0.65),
  RAG_MAX_CONTEXT_CHARS: z.coerce.number().int().min(1000).max(100_000).default(12_000),
  RAG_MIN_RELEVANCE_SCORE: z.coerce.number().min(0).max(1).default(0.35),
  RAG_STRICT_GROUNDING: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => parseBool(v, true)),
  KB_ABSENT_MESSAGE: z.string().min(1).default("Информация отсутствует в базе знаний"),

  CHAT_SYSTEM_PROMPT: z.string().default(
    "You are a helpful corporate assistant. Be concise and professional.",
  ),
  CHAT_MAX_HISTORY: z.coerce.number().int().positive().max(200).default(24),
  CHAT_MAX_MESSAGE_CHARS: z.coerce.number().int().min(256).max(32_000).default(8_000),
  CHAT_MAX_MESSAGES: z.coerce.number().int().min(1).max(100).default(50),
  CHAT_MAX_TOTAL_CHARS: z.coerce.number().int().min(1024).max(200_000).default(48_000),

  PROMPT_SECURITY_ENABLED: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => parseBool(v, true)),
  PROMPT_SECURITY_BLOCK: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => parseBool(v, true)),

  CORP_AUTH_ENABLED: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => parseBool(v, true)),
  CORP_AUTH_USER_HEADER: z.string().min(1).default("x-auth-request-user"),
  CORP_AUTH_EMAIL_HEADER: z.string().min(1).default("x-auth-request-email"),
  CORP_AUTH_GROUPS_HEADER: z.string().min(1).default("x-auth-request-groups"),
  CORP_AUTH_REQUIRE_TRUSTED_PROXY: z
    .union([z.boolean(), z.string()])
    .optional()
    .transform((v) => parseBool(v, true)),
  CORP_AUTH_TRUSTED_HEADER: z.string().min(1).default("x-corporate-auth-trusted"),
  CORP_AUTH_TRUSTED_VALUE: z.string().min(1).default("1"),
  CORP_AUTH_DEV_USER: z.string().optional(),
  CORP_AUTH_DEV_EMAIL: z.string().optional(),
  CORP_AUTH_DEV_GROUPS: z.string().optional(),
});

export type AppEnv = z.infer<typeof EnvSchema>;

export function loadEnv(input: NodeJS.ProcessEnv = process.env): AppEnv {
  const parsed = EnvSchema.safeParse(input);
  if (!parsed.success) {
    const msg = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Invalid environment variables: ${msg}`);
  }
  const data = parsed.data;
  assertProductionSafety(data);
  return data;
}

