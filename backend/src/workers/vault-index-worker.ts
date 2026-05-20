/**
 * Отдельный воркер индексации vault (без HTTP API).
 * Следит за markdown-файлами и запускает debounced инкрементальную переиндексацию.
 */
import "dotenv/config";
import { config } from "../config";
import { logger } from "../logger/logger";
import { bootstrapVaultFilesystem, setVaultPathGuard } from "../services/vault/vault-bootstrap";
import { bootstrapQdrant } from "../bootstrap/qdrant";
import { VaultAutoIndexService } from "../services/indexing/vault-auto-index.service";

const watcher = VaultAutoIndexService.getInstance();

async function shutdown(signal: string) {
  logger.info({ signal }, "Vault index worker shutting down");
  await watcher.stop();
  process.exit(0);
}

async function main() {
  const guard = await bootstrapVaultFilesystem();
  setVaultPathGuard(guard);
  await bootstrapQdrant();

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));

  watcher.start();

  logger.info(
    {
      debounceMs: config.env.KB_WATCH_DEBOUNCE_MS,
      startupIndex: config.env.KB_AUTO_INDEX_ON_STARTUP,
    },
    "Vault index worker running",
  );
}

main().catch((err) => {
  logger.error({ err }, "Vault index worker failed to start");
  process.exit(1);
});
