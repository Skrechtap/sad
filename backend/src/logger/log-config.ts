import { config } from "../config";

export type LogCategory = "app" | "request" | "ai" | "security" | "suspicious" | "error";

export type LogConfig = {
  level: string;
  dir: string;
  service: string;
  consoleEnabled: boolean;
  fileEnabled: boolean;
  rotateMaxSize: string;
  rotateMaxFiles: string;
  isProduction: boolean;
  aiPreviewChars: number;
  logAiContent: boolean;
};

export function getLogConfig(): LogConfig {
  const env = config.env;
  const isProduction = env.NODE_ENV === "production";

  return {
    level: env.LOG_LEVEL ?? (isProduction ? "info" : "debug"),
    dir: env.LOG_DIR,
    service: env.LOG_SERVICE_NAME,
    consoleEnabled: env.LOG_CONSOLE_ENABLED,
    fileEnabled: env.LOG_FILE_ENABLED ?? isProduction,
    rotateMaxSize: env.LOG_ROTATE_MAX_SIZE,
    rotateMaxFiles: env.LOG_ROTATE_MAX_FILES,
    isProduction,
    aiPreviewChars: env.LOG_AI_PREVIEW_CHARS,
    logAiContent: env.LOG_AI_CONTENT,
  };
}
