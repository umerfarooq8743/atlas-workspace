import { z } from "zod";
import { createId } from "@/lib/id";
import { DocumentRepository } from "@/lib/storage/repository";
import { ContentError, EMPTY_DOC, sanitizeContent, type PMNode } from "../domain/content";

/*
 * A rich-text document (Writer), stored in the "documents" IndexedDB store,
 * listed in My Documents and included in backups. The content is sanitized
 * on every read and write, so a tampered backup or record can't inject
 * scripts, remote images or unsafe links.
 */

export const WRITER_DOC_VERSION = 1;

export const PAGE_SIZES = { a4: { label: "A4", widthMm: 210, heightMm: 297 }, letter: { label: "US Letter", widthMm: 215.9, heightMm: 279.4 } } as const;
export type PageSize = keyof typeof PAGE_SIZES;

const mm = z.number().min(0).max(60);

export const pageSetupSchema = z.object({
  size: z.enum(["a4", "letter"]).default("a4"),
  orientation: z.enum(["portrait", "landscape"]).default("portrait"),
  margins: z.object({ top: mm, right: mm, bottom: mm, left: mm }).default({ top: 25, right: 25, bottom: 25, left: 25 }),
});
export type PageSetup = z.infer<typeof pageSetupSchema>;

const bandSchema = z.object({ text: z.string().max(500).default(""), align: z.enum(["left", "center", "right"]).default("center") });

export const headerFooterSchema = z.object({
  header: bandSchema.prefault({}),
  footer: bandSchema.prefault({}),
  pageNumbers: z
    .object({
      enabled: z.boolean().default(false),
      position: z.enum(["header", "footer"]).default("footer"),
      align: z.enum(["left", "center", "right"]).default("center"),
      format: z.enum(["{page}", "Page {page}", "Page {page} of {pages}", "{page} / {pages}"]).default("Page {page} of {pages}"),
    })
    .prefault({}),
  /** Leave headers/footers off the first page (title pages). */
  differentFirstPage: z.boolean().default(false),
});
export type HeaderFooter = z.infer<typeof headerFooterSchema>;

const contentSchema = z.unknown().transform((raw, ctx) => {
  try {
    return sanitizeContent(raw).doc;
  } catch (e) {
    ctx.addIssue({ code: "custom", message: e instanceof ContentError ? e.message : "Invalid document content" });
    return z.NEVER;
  }
});

export const writerDocumentSchema = z.object({
  id: z.string().min(1),
  kind: z.literal("document"),
  schemaVersion: z.literal(WRITER_DOC_VERSION),
  title: z.string().max(200).default("Untitled document"),
  createdAt: z.number(),
  updatedAt: z.number(),
  content: contentSchema,
  page: pageSetupSchema.prefault({}),
  layout: headerFooterSchema.prefault({}),
  source: z.object({ fileName: z.string(), format: z.enum(["docx", "txt"]) }).nullable().default(null),
});

export type WriterDocument = Omit<z.infer<typeof writerDocumentSchema>, "content"> & { content: PMNode };

export const writerRepository = new DocumentRepository<WriterDocument>({
  store: "documents",
  kind: "document",
  schema: writerDocumentSchema as unknown as z.ZodType<WriterDocument>,
  currentVersion: WRITER_DOC_VERSION,
});

export const DEFAULT_PAGE: PageSetup = { size: "a4", orientation: "portrait", margins: { top: 25, right: 25, bottom: 25, left: 25 } };
export const DEFAULT_LAYOUT: HeaderFooter = {
  header: { text: "", align: "center" },
  footer: { text: "", align: "center" },
  pageNumbers: { enabled: false, position: "footer", align: "center", format: "Page {page} of {pages}" },
  differentFirstPage: false,
};

export function createWriterDocument(title = "Untitled document", content: PMNode = EMPTY_DOC, source: WriterDocument["source"] = null): WriterDocument {
  const now = Date.now();
  return { id: createId("doc"), kind: "document", schemaVersion: WRITER_DOC_VERSION, title, createdAt: now, updatedAt: now, content, page: DEFAULT_PAGE, layout: DEFAULT_LAYOUT, source };
}

/** Page size in millimetres after orientation. */
export function pageDimensions(p: PageSetup): { widthMm: number; heightMm: number } {
  const s = PAGE_SIZES[p.size];
  return p.orientation === "landscape" ? { widthMm: s.heightMm, heightMm: s.widthMm } : { widthMm: s.widthMm, heightMm: s.heightMm };
}

export function pageLabel(fmt: HeaderFooter["pageNumbers"]["format"], page: number, pages: number): string {
  return fmt.replace("{page}", String(page)).replace("{pages}", String(pages));
}
