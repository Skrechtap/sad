import path from "node:path";
import chokidar, { type FSWatcher } from "chokidar";
import { config } from "../../config";
import { getVaultPathGuard } from "../vault/vault-bootstrap";
import { logger } from "../../logger/logger";
import { IndexJobRunner } from "./index-job-runner.service";

const MD_EXT = new Set([".md", ".markdown"]);

function isTempFile(name: string) {
  const n = name.toLowerCase();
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

function isMarkdownFile(filePath: string): boolean {
  const base = path.basename(filePath);
  if (isTempFile(base)) return false;
  return MD_EXT.has(path.extname(filePath).toLowerCase());
}

function shouldIgnorePath(vaultRoot: string, watchPath: string, isDirectory: boolean): boolean {
  const rel = path.relative(vaultRoot, watchPath);
  if (!rel || rel.startsWith("..")) return false;

  const parts = rel.split(path.sep).filter(Boolean);
  for (const part of parts) {
    if (shouldIgnoreDir(part)) return true;
  }

  if (isDirectory) return false;

  const base = parts[parts.length - 1] ?? "";
  if (isTempFile(base)) return true;
  return !MD_EXT.has(path.extname(watchPath).toLowerCase());
}

export class VaultAutoIndexService {
  private static instance: VaultAutoIndexService | null = null;

  private watcher: FSWatcher | null = null;
  private debounceTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingPaths = new Set<string>();
  private started = false;

  static getInstance(): VaultAutoIndexService {
    if (!VaultAutoIndexService.instance) {
      VaultAutoIndexService.instance = new VaultAutoIndexService();
    }
    return VaultAutoIndexService.instance;
  }

  getStatus() {
    return {
      active: this.started,
      vaultConfigured: true,
      vaultIsolated: true,
      debounceMs: config.env.KB_WATCH_DEBOUNCE_MS,
      pendingPaths: this.pendingPaths.size,
    };
  }

  start(): void {
    if (this.started) {
      logger.warn("Vault auto-index watcher already running");
      return;
    }

    const vaultPath = getVaultPathGuard().getRoot();
    const runner = IndexJobRunner.getInstance();

    this.watcher = chokidar.watch(vaultPath, {
      ignored: (watchPath, stats) =>
        shouldIgnorePath(vaultPath, watchPath, stats?.isDirectory() ?? false),
      ignoreInitial: true,
      persistent: true,
      depth: 99,
      awaitWriteFinish: {
        stabilityThreshold: config.env.KB_WATCH_STABILITY_MS,
        pollInterval: 100,
      },
      usePolling: config.env.KB_WATCH_USE_POLLING,
    });

    this.watcher.on("all", (event, filePath) => {
      if (!filePath || !isMarkdownFile(filePath)) return;
      this.onVaultChange(event, filePath);
    });

    this.watcher.on("error", (err) => {
      logger.error({ err }, "Vault watcher error");
    });

    this.watcher.on("ready", () => {
      logger.info(
        { vaultPath, debounceMs: config.env.KB_WATCH_DEBOUNCE_MS },
        "Vault auto-index watcher ready",
      );

      if (config.env.KB_AUTO_INDEX_ON_STARTUP) {
        runner.scheduleIncremental("startup");
      }
    });

    this.started = true;
    logger.info({ vaultPath }, "Vault auto-index watcher started");
  }

  stop(): Promise<void> {
    if (this.debounceTimer) {
      clearTimeout(this.debounceTimer);
      this.debounceTimer = null;
    }
    this.pendingPaths.clear();
    const w = this.watcher;
    this.watcher = null;
    this.started = false;
    if (!w) return Promise.resolve();
    logger.info("Vault auto-index watcher stopping");
    return w.close();
  }

  private onVaultChange(event: string, filePath: string) {
    const rel = path.relative(getVaultPathGuard().getRoot(), filePath);
    this.pendingPaths.add(rel || filePath);

    logger.debug({ event, path: rel || filePath }, "Vault markdown change detected");

    if (this.debounceTimer) clearTimeout(this.debounceTimer);

    this.debounceTimer = setTimeout(() => {
      this.debounceTimer = null;
      void this.flushDebounced();
    }, config.env.KB_WATCH_DEBOUNCE_MS);
  }

  private flushDebounced() {
    const paths = [...this.pendingPaths];
    this.pendingPaths.clear();

    const reason =
      paths.length === 1
        ? `watch:${paths[0]}`
        : `watch:batch:${paths.length}_files`;

    logger.info(
      { paths: paths.slice(0, 20), total: paths.length },
      "Debounced vault changes — scheduling incremental reindex",
    );

    IndexJobRunner.getInstance().scheduleIncremental(reason);
  }
}
