import { DocumentRepository } from "@/lib/storage/repository";
import { RESUME_SCHEMA_VERSION, resumeDocumentSchema, type ResumeDocument } from "../schemas/resume";

export const resumeRepository = new DocumentRepository<ResumeDocument>({
  store: "resumes",
  kind: "resume",
  schema: resumeDocumentSchema,
  currentVersion: RESUME_SCHEMA_VERSION,
  // Version 1 is the first schema. Add `1: (doc) => ({ ...doc, newField: … })` when introducing v2.
  migrations: {},
});

export const RESUME_EXPORT_FORMAT = "atlas-resume";

/** Single-resume export envelope (distinct from the full workspace backup). */
export function serializeResume(doc: ResumeDocument) {
  return {
    format: RESUME_EXPORT_FORMAT,
    app: "Atlas Workspace",
    exportedAt: new Date().toISOString(),
    document: doc,
  };
}

/** Accepts either the envelope or a bare resume object. */
export function extractResumePayload(value: unknown): unknown {
  if (value && typeof value === "object" && "document" in value && (value as { format?: unknown }).format === RESUME_EXPORT_FORMAT) {
    return (value as { document: unknown }).document;
  }
  return value;
}
