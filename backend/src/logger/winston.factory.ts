import fs from "node:fs";
import path from "node:path";
import winston from "winston";
import DailyRotateFile from "winston-daily-rotate-file";
import { getLogConfig, type LogCategory } from "./log-config";
import { redactObject, serializeError } from "./redact";

const categoryLoggers = new Map<LogCategory, winston.Logger>();

function ensureLogDir(dir: string) {
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(dir, { recursive: true });
  }
}

function structuredFormat() {
  return winston.format((info) => {
    const { message, level, timestamp, category, service, event, requestId, ...rest } = info;
    const base: Record<string, unknown> = {
      timestamp,
      level,
      service,
      category,
      event,
      requestId,
      message,
    };

    if (rest.err) {
      rest.error = serializeError(rest.err);
      delete rest.err;
    }

    const payload = redactObject(rest as Record<string, unknown>);
    return { ...base, ...payload };
  })();
}

function buildTransports(category: LogCategory, cfg: ReturnType<typeof getLogConfig>): winston.transport[] {
  const transports: winston.transport[] = [];
  const jsonFormat = winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    structuredFormat(),
    winston.format.json(),
  );

  if (cfg.consoleEnabled) {
    transports.push(
      new winston.transports.Console({
        format: cfg.isProduction
          ? jsonFormat
          : winston.format.combine(
              winston.format.colorize(),
              winston.format.timestamp({ format: "HH:mm:ss" }),
              winston.format.printf((info) => {
                const { timestamp, level, message, category: cat, event, requestId } = info;
                const meta = { ...info };
                delete meta.timestamp;
                delete meta.level;
                delete meta.message;
                delete meta.category;
                delete meta.event;
                delete meta.requestId;
                delete meta.service;
                const extra = Object.keys(meta).length ? ` ${JSON.stringify(redactObject(meta as Record<string, unknown>))}` : "";
                const rid = requestId ? ` rid=${requestId}` : "";
                const ev = event ? ` event=${event}` : "";
                return `${timestamp} [${cat ?? "app"}] ${level}${rid}${ev}: ${message}${extra}`;
              }),
            ),
      }),
    );
  }

  if (cfg.fileEnabled) {
    ensureLogDir(cfg.dir);
    transports.push(
      new DailyRotateFile({
        dirname: cfg.dir,
        filename: `${category}-%DATE%.log`,
        datePattern: "YYYY-MM-DD",
        maxSize: cfg.rotateMaxSize,
        maxFiles: cfg.rotateMaxFiles,
        format: jsonFormat,
        zippedArchive: cfg.isProduction,
      }),
    );
  }

  return transports;
}

export function getWinstonLogger(category: LogCategory): winston.Logger {
  const existing = categoryLoggers.get(category);
  if (existing) return existing;

  const cfg = getLogConfig();
  const logger = winston.createLogger({
    level: cfg.level,
    defaultMeta: {
      service: cfg.service,
      category,
    },
    transports: buildTransports(category, cfg),
    exitOnError: false,
  });

  if (logger.transports.length === 0) {
    logger.add(
      new winston.transports.Console({
        format: winston.format.combine(winston.format.timestamp(), winston.format.json()),
      }),
    );
  }

  categoryLoggers.set(category, logger);
  return logger;
}

export function resetLoggersForTests() {
  for (const logger of categoryLoggers.values()) {
    logger.close();
  }
  categoryLoggers.clear();
}

export function resolveLogDir(): string {
  return path.resolve(getLogConfig().dir);
}
