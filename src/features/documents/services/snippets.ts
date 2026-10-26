import { z } from "zod";
import { createId } from "@/lib/id";
import { DocumentRepository } from "@/lib/storage/repository";

export const SNIPPET_SCHEMA_VERSION = 1;

/** Input saved from a tool so it can be reopened later. */
export const snippetSchema = z.object({
  id: z.string().min(1),
  kind: z.literal("snippet"),
  schemaVersion: z.literal(SNIPPET_SCHEMA_VERSION),
  title: z.string().default("Untitled snippet"),
  createdAt: z.number(),
  updatedAt: z.number(),
  toolSlug: z.string().min(1),
  input: z.string().default(""),
  /** Optional secondary input (e.g. right side of a diff, schema for validation). */
  secondary: z.string().default(""),
});

export type Snippet = z.infer<typeof snippetSchema>;

export const snippetRepository = new DocumentRepository<Snippet>({
  store: "snippets",
  kind: "snippet",
  schema: snippetSchema,
  currentVersion: SNIPPET_SCHEMA_VERSION,
});

export function createSnippet(partial: Partial<Snippet> & { toolSlug: string }): Snippet {
  const now = Date.now();
  return {
    id: createId("snippet"),
    kind: "snippet",
    schemaVersion: SNIPPET_SCHEMA_VERSION,
    title: "Untitled snippet",
    createdAt: now,
    updatedAt: now,
    input: "",
    secondary: "",
    ...partial,
  };
}
