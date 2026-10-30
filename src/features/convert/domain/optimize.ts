import { PDFDict, PDFDocument, PDFName } from "pdf-lib";
import { loadPdf, PdfError } from "@/features/tools/transformations/pdf";
import { ConversionError } from "./errors";
import { requirePdf, type InputFile } from "./detect";

/*
 * Lossless PDF optimisation with pdf-lib. Two levels:
 *  - "safe": re-save with compressed object streams. Keeps everything.
 *  - "rebuild": copy only the pages into a fresh file, which drops objects
 *    nothing uses (old revisions, orphaned images, duplicate fonts left by
 *    editors). It also drops document-level extras; which ones the file has
 *    is reported BEFORE the person chooses this level.
 * Images are never re-compressed, so quality never changes. Files that are
 * already compact may not get smaller; that is reported honestly and the
 * larger result is not offered as an "optimised" file.
 */

export type OptimizeLevel = "safe" | "rebuild";

export interface DocumentExtras {
  bookmarks: boolean;
  formFields: boolean;
  attachments: boolean;
  javascript: boolean;
  namedDestinations: boolean;
}

async function open(file: InputFile): Promise<PDFDocument> {
  requirePdf(file);
  try {
    return await loadPdf(file.bytes);
  } catch (e) {
    if (e instanceof PdfError) throw new ConversionError(/password/i.test(e.message) ? "encrypted" : "corrupt", e.message);
    throw e;
  }
}

/** What document-level features the "rebuild" level would remove. */
export function documentExtras(doc: PDFDocument): DocumentExtras {
  const catalog = doc.catalog;
  const names = catalog.lookupMaybe(PDFName.of("Names"), PDFDict);
  return {
    bookmarks: catalog.has(PDFName.of("Outlines")),
    formFields: catalog.has(PDFName.of("AcroForm")),
    attachments: Boolean(names?.has(PDFName.of("EmbeddedFiles"))),
    javascript: Boolean(names?.has(PDFName.of("JavaScript"))) || catalog.has(PDFName.of("OpenAction")),
    namedDestinations: Boolean(names?.has(PDFName.of("Dests"))) || catalog.has(PDFName.of("Dests")),
  };
}

export function describeExtras(x: DocumentExtras): string[] {
  const out: string[] = [];
  if (x.bookmarks) out.push("bookmarks (outline)");
  if (x.formFields) out.push("fillable form fields");
  if (x.attachments) out.push("attached files");
  if (x.namedDestinations) out.push("internal link targets");
  if (x.javascript) out.push("document JavaScript / open actions");
  return out;
}

export async function inspectForOptimize(file: InputFile): Promise<{ pageCount: number; extras: DocumentExtras }> {
  const doc = await open(file);
  return { pageCount: doc.getPageCount(), extras: documentExtras(doc) };
}

export interface OptimizeResult {
  bytes: Uint8Array;
  before: number;
  after: number;
  /** True when the output is smaller than the input. */
  smaller: boolean;
  removed: string[];
}

export async function optimizePdf(file: InputFile, level: OptimizeLevel, options: { removeMetadata: boolean } = { removeMetadata: false }): Promise<OptimizeResult> {
  const src = await open(file);
  let out: PDFDocument;
  let removed: string[] = [];
  if (level === "rebuild") {
    removed = describeExtras(documentExtras(src));
    out = await PDFDocument.create({ updateMetadata: false });
    const pages = await out.copyPages(src, src.getPageIndices());
    pages.forEach((p) => out.addPage(p));
    if (!options.removeMetadata) {
      const copy = <T>(v: T | undefined, set: (x: T) => void) => v !== undefined && set(v);
      copy(src.getTitle(), (v) => out.setTitle(v));
      copy(src.getAuthor(), (v) => out.setAuthor(v));
      copy(src.getSubject(), (v) => out.setSubject(v));
      copy(src.getKeywords(), (v) => out.setKeywords([v]));
      copy(src.getCreator(), (v) => out.setCreator(v));
      copy(src.getProducer(), (v) => out.setProducer(v));
      copy(src.getCreationDate(), (v) => out.setCreationDate(v));
      copy(src.getModificationDate(), (v) => out.setModificationDate(v));
    }
  } else {
    out = src;
  }
  if (options.removeMetadata) {
    out.setTitle("");
    out.setAuthor("");
    out.setSubject("");
    out.setKeywords([]);
    out.setCreator("");
    out.setProducer("");
    out.catalog.delete(PDFName.of("Metadata"));
    removed.push("document properties (title, author…)");
  }
  const bytes = await out.save({ useObjectStreams: true, addDefaultPage: false });
  return { bytes, before: file.bytes.length, after: bytes.length, smaller: bytes.length < file.bytes.length, removed };
}
