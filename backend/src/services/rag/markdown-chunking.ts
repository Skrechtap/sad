import { Document } from "@langchain/core/documents";
import { RecursiveCharacterTextSplitter } from "@langchain/textsplitters";
import type { VaultDocument } from "../vault/vault.service";
import { config } from "../../config";

function pickSerializableMetadata(input: Record<string, unknown>): Record<string, string | number | boolean | string[]> {
  const out: Record<string, string | number | boolean | string[]> = {};
  for (const [k, v] of Object.entries(input)) {
    if (k === "stats" && v && typeof v === "object") {
      const st = v as { size?: number; mtimeMs?: number };
      if (typeof st.size === "number") out["stats_size"] = st.size;
      if (typeof st.mtimeMs === "number") out["stats_mtimeMs"] = st.mtimeMs;
      continue;
    }
    if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") {
      out[k] = v;
      continue;
    }
    if (Array.isArray(v) && v.every((x) => typeof x === "string")) {
      out[k] = v;
      continue;
    }
  }
  return out;
}

export async function vaultDocsToChunkDocuments(vaultDocs: VaultDocument[]): Promise<Document[]> {
  const splitter = new RecursiveCharacterTextSplitter({
    chunkSize: config.env.RAG_CHUNK_SIZE,
    chunkOverlap: config.env.RAG_CHUNK_OVERLAP,
    separators: [
      "\n## ",
      "\n### ",
      "\n#### ",
      "\n##### ",
      "\n\n",
      "\n",
      ". ",
      " ",
    ],
  });

  const results: Document[] = [];

  for (const v of vaultDocs) {
    if (!v.content.trim()) continue;

    const stats = v.metadata.stats as { mtimeMs?: number } | undefined;
    const baseMeta = {
      title: v.title,
      source_path: v.path,
      mtime_ms: typeof stats?.mtimeMs === "number" ? stats.mtimeMs : 0,
      ...pickSerializableMetadata(v.metadata),
    };

    const splits = await splitter.createDocuments([v.content], [baseMeta]);

    splits.forEach((doc, idx) => {
      doc.metadata.chunk_index = idx;
      doc.metadata.title = v.title;
      doc.metadata.source_path = v.path;
    });

    results.push(...splits);
  }

  return results;
}

export async function vaultDocToChunkDocuments(v: VaultDocument): Promise<Document[]> {
  return vaultDocsToChunkDocuments([v]);
}
