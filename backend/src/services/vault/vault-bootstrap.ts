import fs from "node:fs/promises";
import path from "node:path";
import { config } from "../../config";
import { logger } from "../../logger/logger";
import { VaultPathSecurity } from "./vault-path.security";

/**
 * Проверяет корень vault при старте — каталог существует и нет обхода через symlink (опционально).
 */
export async function bootstrapVaultFilesystem(): Promise<VaultPathSecurity> {
  const rootRaw = config.env.KB_VAULT_PATH;
  let rootAbs = path.resolve(rootRaw);

  if (config.env.KB_VAULT_RESOLVE_REALPATH) {
    try {
      rootAbs = await fs.realpath(rootAbs);
    } catch {
      logger.warn({ rootRaw }, "Vault realpath failed; using resolved path");
    }
  }

  const guard = new VaultPathSecurity(rootAbs);
  const stat = await fs.stat(guard.getRoot()).catch(() => null);

  if (!stat || !stat.isDirectory()) {
    throw new Error(`Knowledge base vault not found or not a directory: ${rootRaw}`);
  }

  if (config.env.KB_VAULT_REJECT_ROOT_SYMLINK && stat.isSymbolicLink()) {
    throw new Error("Vault root cannot be a symbolic link");
  }

  logger.info(
    {
      vaultRoot: config.env.NODE_ENV === "production" ? "[redacted]" : guard.getRoot(),
      maxFileBytes: config.env.KB_MAX_FILE_SIZE_BYTES,
    },
    "Vault filesystem isolated for backend-only access",
  );

  return guard;
}

let cachedGuard: VaultPathSecurity | null = null;

export function getVaultPathGuard(): VaultPathSecurity {
  if (!cachedGuard) {
    if (config.env.NODE_ENV === "production") {
      throw new Error("Vault guard not initialized — call bootstrapVaultFilesystem() at process startup");
    }
    cachedGuard = new VaultPathSecurity(path.resolve(config.env.KB_VAULT_PATH));
  }
  return cachedGuard;
}

export function setVaultPathGuard(guard: VaultPathSecurity): void {
  cachedGuard = guard;
}
