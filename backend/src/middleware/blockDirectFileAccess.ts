import type { RequestHandler } from "express";
import { auditSecurityEvent } from "./auditLog";
import { AppHttpError } from "./httpError";

const BLOCKED_PREFIXES = [
  "/vault",
  "/files",
  "/file",
  "/static",
  "/uploads",
  "/download",
  "/.obsidian",
  "/knowledge",
  "/kb",
];

const BLOCKED_EXTENSIONS = [".md", ".markdown", ".env", ".pem", ".key", ".sqlite"];

/**
 * Защита в глубину: API не должен отдавать сырые файлы vault/markdown.
 * Доступ к знаниям только через RAG и чат с привязкой к БЗ.
 */
export const blockDirectFileAccess: RequestHandler = (req, _res, next) => {
  const p = req.path.toLowerCase();

  if (BLOCKED_PREFIXES.some((prefix) => p === prefix || p.startsWith(`${prefix}/`))) {
    auditSecurityEvent(req, "direct_file_access_blocked", { path: req.path });
    return next(
      new AppHttpError("Direct file access is not allowed", 403, "FILE_ACCESS_FORBIDDEN", true),
    );
  }

  if (BLOCKED_EXTENSIONS.some((ext) => p.endsWith(ext))) {
    auditSecurityEvent(req, "direct_file_extension_blocked", { path: req.path });
    return next(
      new AppHttpError("Direct file access is not allowed", 403, "FILE_ACCESS_FORBIDDEN", true),
    );
  }

  if (p.includes("%2e") || p.includes("..")) {
    auditSecurityEvent(req, "path_traversal_blocked", { path: req.path });
    return next(new AppHttpError("Invalid path", 400, "PATH_TRAVERSAL", false));
  }

  next();
};
