import type winston from "winston";
import { redactObject, serializeError } from "./redact";

/**
 * Фасад в стиле Pino поверх Winston (сначала объект: `logger.info({ meta }, "msg")`).
 */
export class EnterpriseLogger {
  constructor(private readonly winston: winston.Logger) {}

  child(bindings: Record<string, unknown>): EnterpriseLogger {
    return new EnterpriseLogger(this.winston.child(bindings));
  }

  debug(metaOrMsg: unknown, msg?: string): void {
    this.emit("debug", metaOrMsg, msg);
  }

  info(metaOrMsg: unknown, msg?: string): void {
    this.emit("info", metaOrMsg, msg);
  }

  warn(metaOrMsg: unknown, msg?: string): void {
    this.emit("warn", metaOrMsg, msg);
  }

  error(metaOrMsg: unknown, msg?: string): void {
    this.emit("error", metaOrMsg, msg);
  }

  private emit(level: string, metaOrMsg: unknown, msg?: string): void {
    if (typeof metaOrMsg === "string" && msg === undefined) {
      this.winston.log(level, metaOrMsg);
      return;
    }

    const meta =
      metaOrMsg && typeof metaOrMsg === "object"
        ? this.normalizeMeta(metaOrMsg as Record<string, unknown>)
        : {};

    const message = msg ?? (typeof meta.message === "string" ? meta.message : "");
    if (typeof meta.message === "string") delete meta.message;

    this.winston.log(level, message, meta);
  }

  private normalizeMeta(meta: Record<string, unknown>): Record<string, unknown> {
    const out = { ...meta };
    if (out.err) {
      out.error = serializeError(out.err);
      delete out.err;
    }
    return redactObject(out);
  }
}
