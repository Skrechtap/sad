import { config } from "../config";
import { logger } from "../logger/logger";
import { VaultAutoIndexService } from "../services/indexing/vault-auto-index.service";

/** Запускает встроенный watcher vault в процессе API (не блокирует HTTP). */
export function bootstrapAutoIndex(): void {
  if (!config.env.KB_AUTO_INDEX) {
    logger.debug("KB_AUTO_INDEX disabled — vault watcher not started");
    return;
  }

  setImmediate(() => {
    try {
      VaultAutoIndexService.getInstance().start();
    } catch (e) {
      logger.error({ err: e }, "Failed to start vault auto-index watcher");
    }
  });
}
