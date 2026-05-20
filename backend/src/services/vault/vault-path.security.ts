import path from "node:path";
import { AppHttpError } from "../../middleware/httpError";
import { logSecurityEvent } from "../../logger/enterprise-log";

const WINDOWS_RESERVED = /^(con|prn|aux|nul|com[1-9]|lpt[1-9])$/i;

export type VaultPathValidation = {
  relativePath: string;
  absolutePath: string;
};

/**
 * Каноническая защита путей vault — все чтения ФС только через этот модуль.
 */
export class VaultPathSecurity {
  private readonly rootAbs: string;

  constructor(rootAbs: string) {
    this.rootAbs = path.resolve(rootAbs);
  }

  getRoot(): string {
    return this.rootAbs;
  }

  /**
   * Преобразует путь относительно vault в абсолютный внутри «тюрьмы».
   * Отклоняет traversal, абсолютные пути, null-байты и небезопасные сегменты.
   */
  resolveRelative(relInput: string): VaultPathValidation {
    const rel = this.normalizeRelativeInput(relInput);
    const absolutePath = path.resolve(this.rootAbs, rel);

    if (!this.isInsideRoot(absolutePath)) {
      logSecurityEvent("vault_path_traversal", { rel, root: this.rootAbs });
      throw new AppHttpError("Invalid vault path", 400, "VAULT_PATH_TRAVERSAL", false);
    }

    return { relativePath: rel, absolutePath };
  }

  /** Проверяет, что абсолютный путь после обхода каталога всё ещё внутри корня. */
  assertInsideRoot(fileAbs: string): VaultPathValidation {
    const resolved = path.resolve(fileAbs);
    if (!this.isInsideRoot(resolved)) {
      logSecurityEvent("vault_path_escape", { fileAbs, root: this.rootAbs });
      throw new AppHttpError("Vault path escape detected", 500, "VAULT_PATH_ESCAPE", false);
    }
    return {
      relativePath: this.toPosixRelative(resolved),
      absolutePath: resolved,
    };
  }

  /** Безопасный относительный путь для API/RAG (не утекать абсолютные пути сервера). */
  toPosixRelative(fileAbs: string): string {
    const rel = path.relative(this.rootAbs, path.resolve(fileAbs));
    if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) {
      throw new AppHttpError("Path escapes vault root", 400, "VAULT_PATH_ESCAPE", false);
    }
    return rel.split(path.sep).join("/");
  }

  isInsideRoot(candidateAbs: string): boolean {
    const resolved = path.resolve(candidateAbs);
    const root = this.rootAbs;
    if (resolved === root) return true;
    const prefix = root.endsWith(path.sep) ? root : root + path.sep;
    return resolved.startsWith(prefix);
  }

  isSafeEntryName(name: string): boolean {
    if (!name || name === "." || name === "..") return false;
    if (name.includes("\0")) return false;
    if (name.includes("/") || name.includes("\\")) return false;
    if (name.includes("..")) return false;
    if (WINDOWS_RESERVED.test(name.replace(/\.[^.]+$/, ""))) return false;
    return true;
  }

  private normalizeRelativeInput(input: string): string {
    if (typeof input !== "string" || !input.trim()) {
      throw new AppHttpError("Empty vault path", 400, "VAULT_PATH_INVALID", true);
    }

    let decoded = input.trim();
    try {
      decoded = decodeURIComponent(decoded);
    } catch {
      throw new AppHttpError("Invalid vault path encoding", 400, "VAULT_PATH_INVALID", true);
    }

    if (decoded.includes("\0")) {
      throw new AppHttpError("Invalid vault path", 400, "VAULT_PATH_INVALID", false);
    }

    if (path.isAbsolute(decoded) || /^[a-zA-Z]:[\\/]/.test(decoded)) {
      throw new AppHttpError("Absolute paths are not allowed", 400, "VAULT_PATH_INVALID", true);
    }

    const posix = decoded.replace(/\\/g, "/");
    const segments = posix.split("/").filter((s) => s.length > 0);

    for (const seg of segments) {
      if (seg === "." || seg === "..") {
        throw new AppHttpError("Path traversal is not allowed", 400, "VAULT_PATH_TRAVERSAL", true);
      }
      if (!this.isSafeEntryName(seg)) {
        throw new AppHttpError("Invalid path segment", 400, "VAULT_PATH_INVALID", false);
      }
    }

    return segments.join("/");
  }
}
