import { z } from "zod";

export const IndexRequestSchema = z.object({
  mode: z.enum(["full", "incremental"]).default("incremental"),
  background: z.coerce.boolean().optional().default(false),
});

export type IndexRequestDto = z.infer<typeof IndexRequestSchema>;

export const SearchRequestSchema = z.object({
  query: z.string().min(1).max(10_000),
  topK: z.coerce.number().int().min(1).max(50).optional(),
  filter: z
    .object({
      source_path: z.string().optional(),
      source_path_prefix: z.string().optional(),
      tags: z.array(z.string()).optional(),
      title: z.string().optional(),
    })
    .optional(),
});

export type SearchRequestDto = z.infer<typeof SearchRequestSchema>;
