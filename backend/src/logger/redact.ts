const SENSITIVE_KEYS = new Set([
  "authorization",
  "cookie",
  "set-cookie",
  "password",
  "secret",
  "token",
  "api_key",
  "apikey",
  "x-rag-admin-key",
  "rag_admin_api_key",
]);

const REDACTED = "[REDACTED]";

export function redactValue(key: string, value: unknown): unknown {
  const k = key.toLowerCase();
  if (SENSITIVE_KEYS.has(k) || k.includes("password") || k.includes("secret") || k.includes("token")) {
    return REDACTED;
  }
  return value;
}

export function redactObject<T extends Record<string, unknown>>(input: T): T {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(input)) {
    if (value && typeof value === "object" && !Array.isArray(value) && !(value instanceof Error)) {
      out[key] = redactObject(value as Record<string, unknown>);
      continue;
    }
    out[key] = redactValue(key, value);
  }
  return out as T;
}

export function serializeError(err: unknown): Record<string, unknown> | undefined {
  if (!err) return undefined;
  if (err instanceof Error) {
    return {
      name: err.name,
      message: err.message,
      stack: err.stack,
      code: (err as Error & { code?: string }).code,
    };
  }
  return { message: String(err) };
}
