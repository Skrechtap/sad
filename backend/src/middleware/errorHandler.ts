import type { ErrorRequestHandler } from "express";

import { ZodError } from "zod";

import { config } from "../config";

import { logApplicationError } from "../logger/enterprise-log";

import { auditSecurityEvent } from "./auditLog";

import { AppHttpError } from "./httpError";

import { PromptSecurityError } from "../services/security/prompt-security.errors";



export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {

  const requestId = req.id;

  const isProd = config.env.NODE_ENV === "production";



  if (err && typeof err === "object" && "type" in err && (err as { type?: string }).type === "entity.too.large") {

    auditSecurityEvent(req, "payload_too_large", {});

    return res.status(413).json({

      error: "PAYLOAD_TOO_LARGE",

      message: "Request body too large",

      requestId,

    });

  }



  if (err instanceof SyntaxError && "body" in err) {

    return res.status(400).json({

      error: "INVALID_JSON",

      message: "Invalid JSON body",

      requestId,

    });

  }



  if (err instanceof PromptSecurityError) {

    auditSecurityEvent(req, "prompt_injection_blocked", {

      categories: [...new Set(err.findings.map((f) => f.category))],

    });

    logApplicationError(

      { requestId, code: err.code, event: "prompt_security_block" },

      "Prompt security block",

    );

    return res.status(err.status).json({

      error: err.code,

      message: "Your message was blocked by the security policy.",

      requestId,

    });

  }



  if (err instanceof AppHttpError) {

    if (err.status >= 400 && err.status < 500) {

      auditSecurityEvent(req, "client_error", { code: err.code, status: err.status });

    }

    logApplicationError(

      { requestId, code: err.code, status: err.status, event: "client_error" },

      err.message,

    );

    return res.status(err.status).json({

      error: err.code,

      message: err.exposeMessage ? err.message : "Request rejected",

      requestId,

    });

  }



  if (err instanceof ZodError) {

    logApplicationError({ requestId, event: "validation_error", issues: err.issues.length }, "Validation error");

    return res.status(400).json({

      error: "VALIDATION_ERROR",

      requestId,

      details: err.issues.map((i) => ({ path: i.path.join("."), message: i.message })),

    });

  }



  const status = typeof (err as { status?: number })?.status === "number" ? (err as { status: number }).status : 500;

  const code =

    (err as { code?: string })?.code ?? (status === 429 ? "RATE_LIMIT_EXCEEDED" : status >= 500 ? "INTERNAL_ERROR" : "REQUEST_ERROR");



  if (status >= 500) {

    logApplicationError({ err, requestId, status, event: "unhandled_error" }, "Unhandled error");

    auditSecurityEvent(req, "server_error", { status });

  } else {

    logApplicationError({ err, requestId, status, event: "handled_error" }, "Handled error");

    if (status === 429) {

      auditSecurityEvent(req, "rate_limit_exceeded", { code });

    }

  }



  const message =

    status >= 500 && isProd

      ? "Internal Server Error"

      : (err as Error)?.message ?? "Request Error";



  return res.status(status).json({

    error: code,

    message,

    requestId,

    ...(isProd ? {} : { stack: (err as Error)?.stack }),

  });

};


