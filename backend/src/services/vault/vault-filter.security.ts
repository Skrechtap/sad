import type { MetadataFilterInput } from "../qdrant/qdrant-filter";
import { AppHttpError } from "../../middleware/httpError";
import { getVaultPathGuard } from "./vault-bootstrap";

/**
 * Санитизация фильтров метаданных Qdrant — админы не могут зондировать пути вне vault.
 */
export function sanitizeVaultMetadataFilter(filter?: MetadataFilterInput): MetadataFilterInput | undefined {
  if (!filter) return undefined;

  const guard = getVaultPathGuard();
  const out: MetadataFilterInput = { ...filter };

  if (out.source_path) {
    out.source_path = guard.resolveRelative(out.source_path).relativePath;
  }

  if (out.source_path_prefix) {
    const normalized = out.source_path_prefix.replace(/\\/g, "/").replace(/^\/+/, "");
    const segments = normalized.split("/").filter(Boolean);
    for (const seg of segments) {
      if (!guard.isSafeEntryName(seg)) {
        throw new AppHttpError("Invalid source_path_prefix", 400, "VAULT_PATH_INVALID", false);
      }
    }
    out.source_path_prefix = segments.join("/");
  }

  return out;
}
