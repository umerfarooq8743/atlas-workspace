import { resumeRepository } from "@/features/resume/services/resume-repository";
import { noteRepository } from "@/features/notes/schemas/note";
import { bannerRepository } from "@/features/banners/schemas/banner";
import { snippetRepository } from "@/features/documents/services/snippets";
import { datasetRepository } from "@/features/data/schemas/dataset";
import { workbookRepository } from "@/features/sheets/schemas/workbook";
import { writerRepository } from "@/features/writer/schemas/document";
import type { ReviewableKind as DocumentKind } from "../schemas/state";
import type { RecordRef } from "../schemas/state";

export const repositories = {
  resume: resumeRepository,
  note: noteRepository,
  banner: bannerRepository,
  snippet: snippetRepository,
  dataset: datasetRepository,
  workbook: workbookRepository,
  document: writerRepository,
};
export type WorkspaceDocument = NonNullable<
  Awaited<ReturnType<(typeof repositories)[DocumentKind]["get"]>>
>;
export const kinds = Object.keys(repositories) as DocumentKind[];
export const recordKey = (r: Pick<RecordRef, "id" | "kind">) =>
  `${r.kind}:${r.id}`;
export function recordRef(doc: WorkspaceDocument): RecordRef {
  return {
    id: doc.id,
    kind: doc.kind,
    title: doc.title || "Untitled",
    updatedAt: doc.updatedAt,
    createdAt: doc.createdAt,
    bytes: JSON.stringify(doc).length * 2,
  };
}
export function recordHref(r: Pick<RecordRef, "id" | "kind">): string {
  const paths = {
    resume: "/resume/edit/",
    note: "/notes/",
    banner: "/banners/edit/",
    snippet: "/documents/",
    dataset: "/data-import/",
    workbook: "/sheets/",
    document: "/writer/",
  };
  return `${paths[r.kind]}?id=${encodeURIComponent(r.id)}`;
}
