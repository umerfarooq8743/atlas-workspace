import { z } from "zod";
import { createId } from "@/lib/id";
import { DocumentRepository } from "@/lib/storage/repository";
import { NOTE_LANGUAGES, type NoteLanguage } from "../services/line-ops";

const NOTE_LANGUAGE_IDS = NOTE_LANGUAGES.map((l) => l.id) as [NoteLanguage, ...NoteLanguage[]];

export const NOTE_SCHEMA_VERSION = 1;

export const noteSchema = z.object({
  id: z.string().min(1),
  kind: z.literal("note"),
  schemaVersion: z.literal(NOTE_SCHEMA_VERSION),
  title: z.string().default(""),
  createdAt: z.number(),
  updatedAt: z.number(),
  content: z.string().default(""),
  tags: z.array(z.string()).default([]),
  category: z.string().default(""),
  pinned: z.boolean().default(false),
  favorite: z.boolean().default(false),
  /** Set when the note is in the trash; null when active. */
  trashedAt: z.number().nullable().default(null),
  /** "markdown" = writing mode with preview; "code" = Notepad++-style editor. */
  format: z.enum(["markdown", "code"]).catch("markdown").default("markdown"),
  /** Syntax highlighting for code notes. Unknown values fall back to plain text. */
  language: z.enum(NOTE_LANGUAGE_IDS).catch("plain").default("plain"),
});

export type Note = z.infer<typeof noteSchema>;

export const noteRepository = new DocumentRepository<Note>({
  store: "notes",
  kind: "note",
  schema: noteSchema,
  currentVersion: NOTE_SCHEMA_VERSION,
});

export function createNote(partial: Partial<Note> = {}): Note {
  const now = Date.now();
  return {
    id: createId("note"),
    kind: "note",
    schemaVersion: NOTE_SCHEMA_VERSION,
    title: "",
    createdAt: now,
    updatedAt: now,
    content: "",
    tags: [],
    category: "",
    pinned: false,
    favorite: false,
    trashedAt: null,
    format: "markdown",
    language: "plain",
    ...partial,
  };
}

/** Title shown in lists: explicit title, else first non-empty line of content. */
export function noteDisplayTitle(note: Pick<Note, "title" | "content">): string {
  if (note.title.trim()) return note.title.trim();
  const firstLine = note.content
    .split("\n")
    .map((l) => l.replace(/^#+\s*/, "").trim())
    .find(Boolean);
  return firstLine ? firstLine.slice(0, 80) : "Untitled note";
}

export function noteExcerpt(content: string, length = 140): string {
  const text = content
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/[#>*_`~[\]()!-]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return text.length > length ? `${text.slice(0, length).trimEnd()}…` : text;
}

export function textStats(text: string) {
  const trimmed = text.trim();
  const words = trimmed ? trimmed.split(/\s+/u).length : 0;
  const characters = [...text].length;
  const lines = text ? text.split(/\r\n|\r|\n/).length : 0;
  return { words, characters, lines, readingMinutes: Math.max(words ? 1 : 0, Math.round(words / 230)) };
}

/**
 * Markdown export: prepends the title as a top-level heading unless the
 * note already starts with one (a "## Section" heading still gets the title).
 */
export function noteToMarkdown(note: Pick<Note, "title" | "content">): string {
  const title = note.title.trim();
  if (!title || /^#\s/.test(note.content.trimStart())) return note.content;
  return `# ${title}\n\n${note.content}`;
}
