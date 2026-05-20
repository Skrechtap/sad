import "dotenv/config";
import { IndexJobRunner } from "../services/indexing/index-job-runner.service";
import type { IndexMode, IndexStatistics } from "../services/indexing/types";
import { logger } from "../logger/logger";

function parseMode(): IndexMode {
  const arg = process.argv.find((a) => a.startsWith("--mode="));
  if (arg) {
    const v = arg.split("=")[1];
    if (v === "full" || v === "incremental") return v;
  }
  if (process.argv.includes("--full")) return "full";
  return "incremental";
}

function printHumanSummary(result: IndexStatistics) {
  const { timings, documents, chunks, vectors, errors } = result;
  const lines = [
    "",
    "── Knowledge base index ──",
    `Mode:              ${result.mode}`,
    `Status:            ${result.status}`,
    `Duration:          ${timings.total} ms`,
    "",
    "Documents:",
    `  Scanned:         ${documents.scanned}`,
    `  Updated:         ${documents.updated}`,
    `  Skipped:         ${documents.skipped} (unchanged)`,
    `  Removed:         ${documents.removed}`,
    `  Failed:          ${documents.failed}`,
    "",
    "Chunks:",
    `  Total:           ${chunks.totalChunks}`,
    `  Length (chars):  min ${chunks.minChunkLength} / avg ${chunks.avgChunkLength} / max ${chunks.maxChunkLength}`,
    `  Per document:    min ${chunks.chunksPerDocument.min} / avg ${chunks.chunksPerDocument.avg} / max ${chunks.chunksPerDocument.max}`,
    "",
    "Vectors:",
    `  Upserted:        ${vectors.upserted}`,
    `  Delete ops:      ${vectors.deleteOperations}`,
    "",
    "Timings (ms):",
    `  Scan vault:      ${timings.scanVault}`,
    `  Vector state:    ${timings.loadVectorState}`,
    `  Chunking:        ${timings.chunking}`,
    `  Embeddings:      ${timings.embedding}`,
    `  Vector upsert:   ${timings.vectorUpsert}`,
    `  Vector delete:   ${timings.vectorDelete}`,
    `  Collection:      ${timings.collectionSetup}`,
  ];

  if (errors.length > 0) {
    lines.push("", `Errors (${errors.length}):`);
    for (const e of errors.slice(0, 10)) {
      lines.push(`  - ${e.path ? `${e.path}: ` : ""}${e.message}`);
    }
    if (errors.length > 10) lines.push(`  … and ${errors.length - 10} more`);
  }

  lines.push("");
  process.stdout.write(lines.join("\n"));
}

async function main() {
  const mode = parseMode();
  const jsonOnly = process.argv.includes("--json");

  const runner = IndexJobRunner.getInstance();
  const result = await runner.runSync(mode);

  if (jsonOnly) {
    process.stdout.write(JSON.stringify({ ok: result.status !== "failed", ...result }, null, 2) + "\n");
  } else {
    printHumanSummary(result);
    process.stdout.write(JSON.stringify(result, null, 2) + "\n");
  }

  if (result.status === "failed") process.exit(1);
}

main().catch((e) => {
  logger.error({ err: e }, "Index command failed");
  process.stderr.write(String(e instanceof Error ? e.message : e) + "\n");
  process.exit(1);
});
