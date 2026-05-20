import fs from "node:fs/promises";
import path from "node:path";
import matter from "gray-matter";
import { config } from "../../config";
import { getVaultPathGuard } from "./vault-bootstrap";
import type { VaultPathSecurity } from "./vault-path.security";

export type VaultDocument = {
  title: string;
  /** POSIX-путь относительно vault — только для внутренней индексации, не отдавать через публичный file API */
  path: string;
  content: string;
  metadata: Record<string, unknown>;
};

type WalkOptions = {
  extensions?: string[];
};

const DEFAULT_EXTS = new Set([".md", ".markdown"]);

function isTempFile(fileName: string) {
  const n = fileName.toLowerCase();
  return (
    n.endsWith("~") ||
    n.endsWith(".tmp") ||
    n.endsWith(".temp") ||
    n.endsWith(".swp") ||
    n.endsWith(".swo") ||
    n.startsWith("~$")
  );
}

function shouldIgnoreDir(dirName: string) {
  const n = dirName.toLowerCase();
  return n === ".obsidian" || n === "cache" || n === "temp";
}

function titleFromPath(rel: string) {
  const base = rel.split("/").pop() ?? rel;
  return base.replace(/\.[^.]+$/, "");
}

/**
 * Серверное чтение vault — единственный модуль с доступом к файлам БЗ на диске.
 * HTTP-маршруты не отдают пути ФС и сырые байты файлов клиентам.
 */
export class VaultService {
  private readonly guard: VaultPathSecurity;

  constructor(guard: VaultPathSecurity = getVaultPathGuard()) {
    this.guard = guard;
  }

  async listMarkdownDocuments(opts: WalkOptions = {}): Promise<VaultDocument[]> {
    const exts = new Set(
      (opts.extensions ?? [".md", ".markdown"]).map((e) => e.toLowerCase()),
    );
    const docs: VaultDocument[] = [];
    const root = this.guard.getRoot();

    const rootStat = await fs.stat(root).catch(() => null);
    if (!rootStat?.isDirectory()) {
      const err: any = new Error("Vault path not found or not a directory");
      err.status = 500;
      err.code = "VAULT_NOT_FOUND";
      throw err;
    }

    for await (const fileAbs of this.walkFiles(root)) {
      const { relativePath, absolutePath } = this.guard.assertInsideRoot(fileAbs);
      const ext = path.extname(absolutePath).toLowerCase();
      if (!exts.has(ext)) continue;

      const baseName = path.basename(absolutePath);
      if (isTempFile(baseName)) continue;

      const stat = await fs.lstat(absolutePath).catch(() => null);
      if (!stat?.isFile()) continue;
      if (stat.isSymbolicLink()) continue;
      if (stat.size > config.env.KB_MAX_FILE_SIZE_BYTES) continue;

      const raw = await fs.readFile(absolutePath, "utf8");
      const parsed = matter(raw);

      docs.push({
        title:
          (typeof parsed.data?.title === "string" && parsed.data.title.trim()) ||
          titleFromPath(relativePath),
        path: relativePath,
        content: parsed.content.trim(),
        metadata: {
          ...((parsed.data ?? {}) as Record<string, unknown>),
          stats: {
            size: stat.size,
            mtimeMs: stat.mtimeMs,
          },
        },
      });
    }

    return docs;
  }

  private async *walkFiles(dirAbs: string): AsyncGenerator<string> {
    const guard = this.guard;
    const dir = await fs.opendir(dirAbs);

    for await (const entry of dir) {
      if (!guard.isSafeEntryName(entry.name)) continue;

      const parentValidated = guard.assertInsideRoot(dirAbs);
      const entryAbs = path.join(parentValidated.absolutePath, entry.name);

      if (entry.isSymbolicLink()) continue;

      if (entry.isDirectory()) {
        if (shouldIgnoreDir(entry.name)) continue;
        yield* this.walkFiles(entryAbs);
        continue;
      }

      if (entry.isFile()) {
        yield entryAbs;
      }
    }
  }
}
