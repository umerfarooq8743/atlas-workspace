import { z } from "zod";
import { bannerRepository, referencedAssetIds, type BannerDesign } from "@/features/banners/schemas/banner";
import { deleteImageAssets, listImageAssets, putImageAsset, type ImageAsset } from "@/features/banners/services/assets";
import { noteDisplayTitle, noteRepository, type Note } from "@/features/notes/schemas/note";
import type { ResumeDocument } from "@/features/resume/schemas/resume";
import { resumeRepository } from "@/features/resume/services/resume-repository";
import { blobToDataUrl, dataUrlToBlob } from "@/lib/export/download";
import type { DocumentKind } from "@/lib/storage/repository";
import { datasetRepository, type Dataset } from "@/features/data/schemas/dataset";
import { workbookRepository, type WorkbookDocument } from "@/features/sheets/schemas/workbook";
import { writerRepository, type WriterDocument } from "@/features/writer/schemas/document";
import { invoiceRepository, DOC_TYPES, type InvoiceDocument } from "@/features/invoices/schemas/invoice";
import { computeTotals, formatMoney } from "@/features/invoices/domain/calc";
import { countWords, docToText } from "@/features/writer/domain/content";
import { snippetRepository, type Snippet } from "./snippets";

/* ------------------------------ Unified listing ------------------------------ */

export interface LibraryItem {
  id: string;
  kind: DocumentKind;
  title: string;
  updatedAt: number;
  createdAt: number;
  href: string;
  subtitle: string;
  thumbnail?: string;
  trashed?: boolean;
}

export const KIND_LABELS: Record<DocumentKind, string> = {
  resume: "Resume",
  note: "Note",
  banner: "Banner",
  snippet: "Snippet",
  dataset: "Dataset",
  workbook: "Workbook",
  document: "Document",
  invoice: "Invoice",
};

export function resumeToItem(r: ResumeDocument): LibraryItem {
  return {
    id: r.id,
    kind: "resume",
    title: r.title,
    updatedAt: r.updatedAt,
    createdAt: r.createdAt,
    href: `/resume/edit/?id=${encodeURIComponent(r.id)}`,
    subtitle: [r.profile.fullName, r.profile.headline].filter(Boolean).join(" · ") || "Empty resume",
  };
}

export function noteToItem(n: Note): LibraryItem {
  return {
    id: n.id,
    kind: "note",
    title: noteDisplayTitle(n),
    updatedAt: n.updatedAt,
    createdAt: n.createdAt,
    href: `/notes/?id=${encodeURIComponent(n.id)}`,
    subtitle: n.tags.length ? n.tags.map((t) => `#${t}`).join(" ") : `${n.content.length.toLocaleString()} characters`,
    trashed: n.trashedAt !== null,
  };
}

export function bannerToItem(b: BannerDesign): LibraryItem {
  return {
    id: b.id,
    kind: "banner",
    title: b.title,
    updatedAt: b.updatedAt,
    createdAt: b.createdAt,
    href: `/banners/edit/?id=${encodeURIComponent(b.id)}`,
    subtitle: `${b.width} × ${b.height}px · ${b.elements.length} layers`,
    thumbnail: b.thumbnail || undefined,
  };
}

export function snippetToItem(s: Snippet, toolHref: (slug: string) => string | null): LibraryItem {
  const href = toolHref(s.toolSlug);
  return {
    id: s.id,
    kind: "snippet",
    title: s.title,
    updatedAt: s.updatedAt,
    createdAt: s.createdAt,
    href: href ? `${href}?snippet=${encodeURIComponent(s.id)}` : "/documents/",
    subtitle: `${s.toolSlug} · ${s.input.length.toLocaleString()} characters`,
  };
}

export function datasetToItem(d: Dataset): LibraryItem {
  return {
    id: d.id,
    kind: "dataset",
    title: d.title,
    updatedAt: d.updatedAt,
    createdAt: d.createdAt,
    href: `/data-import/?id=${encodeURIComponent(d.id)}`,
    subtitle: `${d.rows.length.toLocaleString()} rows · ${d.columns.length} columns · from ${d.source.fileName}`,
  };
}

export function workbookToItem(w: WorkbookDocument): LibraryItem {
  const cells = w.workbook.sheets.reduce((n, s) => n + Object.values(s.cells).reduce((m, r) => m + Object.keys(r).length, 0), 0);
  return {
    id: w.id,
    kind: "workbook",
    title: w.title,
    updatedAt: w.updatedAt,
    createdAt: w.createdAt,
    href: `/sheets/?id=${encodeURIComponent(w.id)}`,
    subtitle: `${w.workbook.sheets.length} sheet${w.workbook.sheets.length === 1 ? "" : "s"} · ${cells.toLocaleString()} filled cells${w.source ? ` · from ${w.source.fileName}` : ""}`,
  };
}

export function writerToItem(d: WriterDocument): LibraryItem {
  const words = countWords(docToText(d.content));
  return {
    id: d.id,
    kind: "document",
    title: d.title,
    updatedAt: d.updatedAt,
    createdAt: d.createdAt,
    href: `/writer/?id=${encodeURIComponent(d.id)}`,
    subtitle: `${words.toLocaleString()} word${words === 1 ? "" : "s"}${d.source ? ` · from ${d.source.fileName}` : ""}`,
  };
}

export function invoiceToItem(d: InvoiceDocument): LibraryItem {
  const totals = computeTotals(d);
  return {
    id: d.id,
    kind: "invoice",
    title: d.title,
    updatedAt: d.updatedAt,
    createdAt: d.createdAt,
    href: `/invoices/?id=${encodeURIComponent(d.id)}`,
    subtitle: `${DOC_TYPES[d.docType].label} · ${formatMoney(totals.total, d.currency)}${d.client.name ? ` · ${d.client.name}` : ""}`,
  };
}

/* ---------------------------------- Backup ----------------------------------- */

export const BACKUP_FORMAT = "atlas-workspace-backup";
export const BACKUP_VERSION = 1;

interface SerializedAsset extends Omit<ImageAsset, "blob"> {
  dataUrl: string;
}

export interface WorkspaceBackup {
  format: typeof BACKUP_FORMAT;
  version: number;
  app: string;
  exportedAt: string;
  documents: {
    resumes: unknown[];
    notes: unknown[];
    banners: unknown[];
    snippets: unknown[];
    datasets: unknown[];
    workbooks: unknown[];
    documents: unknown[];
    invoices: unknown[];
  };
  assets: SerializedAsset[];
}

export interface BackupSelection {
  resumes?: ResumeDocument[];
  notes?: Note[];
  banners?: BannerDesign[];
  snippets?: Snippet[];
  datasets?: Dataset[];
  workbooks?: WorkbookDocument[];
  documents?: WriterDocument[];
  invoices?: InvoiceDocument[];
}

/** Builds a portable JSON backup. Images used by banners are embedded as data URLs. */
export async function buildBackup(selection?: BackupSelection): Promise<WorkspaceBackup> {
  const resumes = selection ? (selection.resumes ?? []) : await resumeRepository.list();
  const notes = selection ? (selection.notes ?? []) : await noteRepository.list();
  const banners = selection ? (selection.banners ?? []) : await bannerRepository.list();
  const snippets = selection ? (selection.snippets ?? []) : await snippetRepository.list();
  const datasets = selection ? (selection.datasets ?? []) : await datasetRepository.list();
  const workbooks = selection ? (selection.workbooks ?? []) : await workbookRepository.list();
  const documents = selection ? (selection.documents ?? []) : await writerRepository.list();
  const invoices = selection ? (selection.invoices ?? []) : await invoiceRepository.list();
  const needed = new Set(banners.flatMap(referencedAssetIds));
  const assets: SerializedAsset[] = [];
  if (needed.size) {
    for (const asset of await listImageAssets()) {
      if (!needed.has(asset.id)) continue;
      const { blob, ...rest } = asset;
      assets.push({ ...rest, dataUrl: await blobToDataUrl(blob) });
    }
  }
  return {
    format: BACKUP_FORMAT,
    version: BACKUP_VERSION,
    app: "Toolnest",
    exportedAt: new Date().toISOString(),
    documents: { resumes, notes, banners, snippets, datasets, workbooks, documents, invoices },
    assets,
  };
}

const backupEnvelopeSchema = z.object({
  format: z.literal(BACKUP_FORMAT),
  version: z.number().int().min(1),
  documents: z.object({
    resumes: z.array(z.unknown()).default([]),
    notes: z.array(z.unknown()).default([]),
    banners: z.array(z.unknown()).default([]),
    snippets: z.array(z.unknown()).default([]),
    // Added in 2026.10; older backups simply have none.
    datasets: z.array(z.unknown()).default([]),
    // Added with Sheets (2026.10); older backups have none.
    workbooks: z.array(z.unknown()).default([]),
    // Added with Writer; older backups have none.
    documents: z.array(z.unknown()).default([]),
    // Added with Invoice Studio; older backups have none.
    invoices: z.array(z.unknown()).default([]),
  }),
  assets: z
    .array(
      z.object({
        id: z.string(),
        name: z.string().default("image"),
        mime: z.string(),
        size: z.number().default(0),
        width: z.number().default(0),
        height: z.number().default(0),
        createdAt: z.number().default(0),
        dataUrl: z.string().startsWith("data:image/"),
      }),
    )
    .default([]),
});

export interface ParsedImport {
  resumes: ResumeDocument[];
  notes: Note[];
  banners: BannerDesign[];
  snippets: Snippet[];
  datasets: Dataset[];
  workbooks: WorkbookDocument[];
  documents: WriterDocument[];
  invoices: InvoiceDocument[];
  assets: Array<z.infer<typeof backupEnvelopeSchema>["assets"][number]>;
  invalid: Array<{ kind: DocumentKind | "file"; title: string; reason: string }>;
}

export function emptyImport(): ParsedImport {
  return { resumes: [], notes: [], banners: [], snippets: [], datasets: [], workbooks: [], documents: [], invoices: [], assets: [], invalid: [] };
}

function titleOf(raw: unknown): string {
  if (raw && typeof raw === "object" && typeof (raw as { title?: unknown }).title === "string") return (raw as { title: string }).title || "Untitled";
  return "Untitled";
}

/**
 * Parses an imported file. Accepts:
 * - a full workspace backup,
 * - a single document (resume/note/banner/snippet) or an Toolnest resume export,
 * - Markdown / plain text, imported as a note.
 * Every document is validated; invalid ones are reported, never imported.
 */
export function parseImport(text: string, fileName = "import"): ParsedImport {
  const result = emptyImport();
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".md") || lower.endsWith(".markdown") || lower.endsWith(".txt")) {
    const now = Date.now();
    const title = fileName.replace(/\.(md|markdown|txt)$/i, "");
    const outcome = noteRepository.validate({
      id: `note_import_${now}`,
      kind: "note",
      schemaVersion: 1,
      title,
      content: text,
      createdAt: now,
      updatedAt: now,
    });
    if (outcome.ok && outcome.value) result.notes.push(outcome.value);
    return result;
  }

  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch (error) {
    result.invalid.push({ kind: "file", title: fileName, reason: `Not valid JSON: ${error instanceof Error ? error.message : String(error)}` });
    return result;
  }

  const envelope = backupEnvelopeSchema.safeParse(data);
  const add = <K extends "resumes" | "notes" | "banners" | "snippets" | "datasets" | "workbooks" | "documents" | "invoices">(key: K, raw: unknown) => {
    const repo = { resumes: resumeRepository, notes: noteRepository, banners: bannerRepository, snippets: snippetRepository, datasets: datasetRepository, workbooks: workbookRepository, documents: writerRepository, invoices: invoiceRepository }[key];
    const outcome = repo.validate(raw);
    if (outcome.ok && outcome.value) (result[key] as unknown[]).push(outcome.value);
    else result.invalid.push({ kind: repo.kind, title: titleOf(raw), reason: outcome.reason ?? "Invalid document" });
  };

  if (envelope.success) {
    envelope.data.documents.resumes.forEach((r) => add("resumes", r));
    envelope.data.documents.notes.forEach((r) => add("notes", r));
    envelope.data.documents.banners.forEach((r) => add("banners", r));
    envelope.data.documents.snippets.forEach((r) => add("snippets", r));
    envelope.data.documents.datasets.forEach((r) => add("datasets", r));
    envelope.data.documents.workbooks.forEach((r) => add("workbooks", r));
    envelope.data.documents.documents.forEach((r) => add("documents", r));
    envelope.data.documents.invoices.forEach((r) => add("invoices", r));
    result.assets = envelope.data.assets;
    return result;
  }

  if (data && typeof data === "object" && (data as { format?: unknown }).format === BACKUP_FORMAT) {
    result.invalid.push({ kind: "file", title: fileName, reason: "The backup file is damaged or incomplete." });
    return result;
  }

  // Single-document files.
  const doc = data && typeof data === "object" && "document" in data && typeof (data as { format?: unknown }).format === "string" ? (data as { document: unknown }).document : data;
  const kind = doc && typeof doc === "object" ? (doc as { kind?: unknown }).kind : undefined;
  if (kind === "resume") add("resumes", doc);
  else if (kind === "note") add("notes", doc);
  else if (kind === "banner") {
    add("banners", doc);
    const assets = (data as { assets?: unknown }).assets;
    if (Array.isArray(assets)) {
      const parsed = backupEnvelopeSchema.shape.assets.safeParse(assets);
      if (parsed.success) result.assets = parsed.data;
    }
  } else if (kind === "snippet") add("snippets", doc);
  else if (kind === "dataset") add("datasets", doc);
  else if (kind === "workbook") add("workbooks", doc);
  else if (kind === "document") add("documents", doc);
  else if (kind === "invoice") add("invoices", doc);
  else result.invalid.push({ kind: "file", title: fileName, reason: "This file isn't a Toolnest backup or document." });
  return result;
}

export function importCounts(parsed: ParsedImport) {
  return {
    resumes: parsed.resumes.length,
    notes: parsed.notes.length,
    banners: parsed.banners.length,
    snippets: parsed.snippets.length,
    datasets: parsed.datasets.length,
    workbooks: parsed.workbooks.length,
    documents: parsed.documents.length,
    invoices: parsed.invoices.length,
    total: parsed.resumes.length + parsed.notes.length + parsed.banners.length + parsed.snippets.length + parsed.datasets.length + parsed.workbooks.length + parsed.documents.length + parsed.invoices.length,
    invalid: parsed.invalid.length,
  };
}

export type ImportStrategy = "keep-both" | "replace" | "skip";

export async function applyImport(parsed: ParsedImport, strategy: ImportStrategy = "keep-both") {
  // Assets first so banners never reference missing images.
  for (const a of parsed.assets) {
    const blob = await dataUrlToBlob(a.dataUrl);
    await putImageAsset({ id: a.id, name: a.name, mime: a.mime, size: a.size || blob.size, width: a.width, height: a.height, createdAt: a.createdAt || Date.now(), blob });
  }
  const [resumes, notes, banners, snippets, datasets, workbooks, documents, invoices] = await Promise.all([
    resumeRepository.importMany(parsed.resumes, strategy),
    noteRepository.importMany(parsed.notes, strategy),
    bannerRepository.importMany(parsed.banners, strategy),
    snippetRepository.importMany(parsed.snippets, strategy),
    datasetRepository.importMany(parsed.datasets, strategy),
    workbookRepository.importMany(parsed.workbooks, strategy),
    writerRepository.importMany(parsed.documents, strategy),
    invoiceRepository.importMany(parsed.invoices, strategy),
  ]);
  return { resumes, notes, banners, snippets, datasets, workbooks, documents, invoices };
}

/** Deletes a banner and any images no other design uses. */
export async function deleteBannerWithAssets(id: string) {
  const design = await bannerRepository.get(id).catch(() => undefined);
  await bannerRepository.delete(id);
  if (!design) return;
  const others = await bannerRepository.list();
  const stillUsed = new Set(others.flatMap(referencedAssetIds));
  await deleteImageAssets(referencedAssetIds(design).filter((a) => !stillUsed.has(a)));
}

export async function clearAllData() {
  await Promise.all([resumeRepository.clear(), noteRepository.clear(), bannerRepository.clear(), snippetRepository.clear(), datasetRepository.clear(), workbookRepository.clear(), writerRepository.clear(), invoiceRepository.clear()]);
  const assets = await listImageAssets();
  await deleteImageAssets(assets.map((a) => a.id));
  const { getStorage } = await import("@/lib/storage/database");
  await (await getStorage()).clear("intelligence");
}
