import { IndexJobRunner } from "../indexing/index-job-runner.service";
import type { IndexMode, IndexStatistics } from "../indexing/types";

export type { IndexMode, IndexStatistics };

export async function syncKnowledgeBase(mode: IndexMode = "incremental"): Promise<IndexStatistics> {
  return IndexJobRunner.getInstance().runSync(mode);
}

export function startBackgroundIndexing(mode: IndexMode = "incremental") {
  return IndexJobRunner.getInstance().startBackground(mode);
}

export function getIndexingJobStatus() {
  return IndexJobRunner.getInstance().getSnapshot();
}
