import type { Request, RequestHandler } from "express";

import { config } from "../config";

import { logSecurityEvent } from "../logger/enterprise-log";



const SENSITIVE_PATHS = ["/api/chat", "/api/rag/index", "/api/rag/search", "/api/auth/me"];



export function auditSecurityEvent(

  req: Pick<Request, "method" | "path" | "ip" | "id" | "corporateUser">,

  event: string,

  extra: Record<string, unknown> = {},

) {

  if (!config.env.AUDIT_LOG_ENABLED) return;



  logSecurityEvent(event, {

    requestId: req.id,

    method: req.method,

    path: req.path,

    ip: req.ip,

    user: req.corporateUser?.user,

    ...extra,

  });

}



export const auditRequestMiddleware: RequestHandler = (req, res, next) => {

  if (!config.env.AUDIT_LOG_ENABLED) return next();



  const start = Date.now();

  const sensitive = SENSITIVE_PATHS.some((p) => req.path.startsWith(p));



  res.on("finish", () => {

    if (!sensitive && res.statusCode < 400) return;



    logSecurityEvent("http_request_audit", {

      requestId: req.id,

      method: req.method,

      path: req.path,

      statusCode: res.statusCode,

      durationMs: Date.now() - start,

      ip: req.ip,

      user: req.corporateUser?.user,

    });

  });



  next();

};


