/** Хелперы фильтров Qdrant (индексы payload: source_path, tags, title). */

export type MetadataFilterInput = {
  source_path?: string;
  source_path_prefix?: string;
  tags?: string[];
  title?: string;
};

export function buildQdrantFilter(input?: MetadataFilterInput): Record<string, unknown> | undefined {
  if (!input) return undefined;

  const must: Record<string, unknown>[] = [];

  if (input.source_path) {
    must.push({ key: "source_path", match: { value: input.source_path } });
  }

  if (input.source_path_prefix) {
    must.push({
      key: "source_path",
      match: { text: input.source_path_prefix },
    });
  }

  if (input.title) {
    must.push({ key: "title", match: { value: input.title } });
  }

  if (input.tags?.length) {
    must.push({
      key: "tags",
      match: { any: input.tags },
    });
  }

  if (must.length === 0) return undefined;
  if (must.length === 1) return { must: must[0] };
  return { must };
}

export function parseTagsEnv(raw: string | undefined): string[] | undefined {
  if (!raw?.trim()) return undefined;
  const tags = raw
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
  return tags.length ? tags : undefined;
}
