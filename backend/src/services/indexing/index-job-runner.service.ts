import { logger } from "../../logger/logger";
import type { IndexMode } from "./types";
import { KnowledgeBaseIndexer } from "./knowledge-base-indexer.service";
import type { IndexJobSnapshot, IndexStatistics } from "./types";

function newJobId(): string {
  if (globalThis.crypto?.randomUUID) return globalThis.crypto.randomUUID();
  return `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export class IndexJobRunner {
  private static instance: IndexJobRunner | null = null;

  private current: IndexJobSnapshot | null = null;
  private lastCompleted: IndexJobSnapshot | null = null;
  private pendingIncremental = false;
  private pendingReason: string | null = null;

  static getInstance(): IndexJobRunner {
    if (!IndexJobRunner.instance) {
      IndexJobRunner.instance = new IndexJobRunner();
    }
    return IndexJobRunner.instance;
  }

  getSnapshot(): { current: IndexJobSnapshot | null; last: IndexJobSnapshot | null } {
    return {
      current: this.current ? { ...this.current } : null,
      last: this.lastCompleted ? { ...this.lastCompleted } : null,
    };
  }

  isRunning(): boolean {
    return this.current?.status === "running" || this.current?.status === "queued";
  }

  /**
   * Объединённая инкрементальная индексация (безопасна при параллельных правках vault).
   * Если задача уже идёт — помечает pending и запускает ещё раз после завершения.
   */
  scheduleIncremental(reason: string): { scheduled: boolean; status: "started" | "queued" | "already_running" } {
    if (this.isRunning()) {
      this.pendingIncremental = true;
      this.pendingReason = reason;
      logger.info({ reason }, "Incremental index queued (job already running)");
      return { scheduled: true, status: "queued" };
    }

    const { status } = this.startBackground("incremental");
    logger.info({ reason, status }, "Incremental index scheduled");
    return { scheduled: true, status: status === "already_running" ? "already_running" : "started" };
  }

  private drainPendingIncremental(): void {
    if (!this.pendingIncremental) return;
    this.pendingIncremental = false;
    const reason = this.pendingReason ?? "watch:coalesced";
    this.pendingReason = null;
    logger.info({ reason }, "Running coalesced incremental index after previous job");
    setImmediate(() => this.startBackground("incremental"));
  }

  /** Индексация в фоне (не блокирует HTTP-обработчики). */
  startBackground(mode: IndexMode = "incremental"): { jobId: string; status: "running" | "already_running" } {
    if (this.isRunning() && this.current) {
      return { jobId: this.current.jobId, status: "already_running" };
    }

    const jobId = newJobId();
    this.current = {
      jobId,
      mode,
      status: "queued",
      startedAt: new Date().toISOString(),
    };

    setImmediate(() => {
      void this.execute(jobId, mode);
    });

    return { jobId, status: "running" };
  }

  /** Синхронный запуск (CLI / sync API). */
  async runSync(mode: IndexMode = "incremental"): Promise<IndexStatistics> {
    if (this.isRunning()) {
      const err: any = new Error("Another indexing job is already running");
      err.status = 409;
      err.code = "INDEX_JOB_CONFLICT";
      throw err;
    }
    return this.execute(newJobId(), mode);
  }

  private async execute(jobId: string, mode: IndexMode): Promise<IndexStatistics> {
    this.current = {
      jobId,
      mode,
      status: "running",
      startedAt: new Date().toISOString(),
      progress: { phase: "starting", processed: 0, total: 0 },
    };

    logger.info({ jobId, mode }, "Background indexing job started");

    const indexer = new KnowledgeBaseIndexer({
      onProgress: (progress) => {
        if (this.current?.jobId === jobId) {
          this.current.progress = progress;
        }
      },
    });

    try {
      const result = await indexer.run(jobId, mode);
      const snapshot: IndexJobSnapshot = {
        jobId,
        mode,
        status: result.status === "failed" ? "failed" : "completed",
        startedAt: result.startedAt,
        finishedAt: result.finishedAt,
        result,
        error: result.status === "failed" ? result.errors[0]?.message : undefined,
      };

      this.lastCompleted = snapshot;
      if (this.current?.jobId === jobId) this.current = null;

      logger.info({ jobId, timings: result.timings }, "Background indexing job finished");
      this.drainPendingIncremental();
      return result;
    } catch (e) {
      const message = e instanceof Error ? e.message : String(e);
      const snapshot: IndexJobSnapshot = {
        jobId,
        mode,
        status: "failed",
        startedAt: this.current?.startedAt ?? new Date().toISOString(),
        finishedAt: new Date().toISOString(),
        error: message,
      };
      this.lastCompleted = snapshot;
      if (this.current?.jobId === jobId) this.current = null;
      logger.error({ jobId, err: e }, "Background indexing job crashed");
      this.drainPendingIncremental();
      throw e;
    }
  }
}
