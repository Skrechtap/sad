import "dotenv/config";
import { createApp } from "./app";
import { bootstrapAutoIndex } from "./bootstrap/auto-index";
import { bootstrapQdrant } from "./bootstrap/qdrant";
import { config } from "./config";
import { getLogConfig, resolveLogDir } from "./logger/log-config";
import { logger } from "./logger/logger";
import { bootstrapVaultFilesystem, setVaultPathGuard } from "./services/vault/vault-bootstrap";

async function main() {
  const logCfg = getLogConfig();
  logger.info(
    {
      logDir: resolveLogDir(),
      logLevel: logCfg.level,
      fileLogging: logCfg.fileEnabled,
      consoleLogging: logCfg.consoleEnabled,
    },
    "Enterprise logging initialized",
  );

  const guard = await bootstrapVaultFilesystem();
  setVaultPathGuard(guard);
  await bootstrapQdrant();

  const app = createApp();

  app.listen(config.env.PORT, () => {
    logger.info(
      { port: config.env.PORT, env: config.env.NODE_ENV },
      "Backend server started",
    );
    bootstrapAutoIndex();
  });
}

main().catch((err) => {
  logger.error({ err }, "Server failed to start");
  process.exit(1);
});
