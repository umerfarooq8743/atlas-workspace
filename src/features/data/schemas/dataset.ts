import { z } from "zod";
import { createId } from "@/lib/id";
import { DocumentRepository } from "@/lib/storage/repository";
import type { CellValue } from "../domain/types";

/*
 * A dataset imported with Smart Data Import. Stored in the "datasets"
 * IndexedDB store and listed in My Documents like every other document.
 * Rows hold cleaned, typed values (dates as ISO strings).
 */

export const DATASET_SCHEMA_VERSION = 1;

export const COLUMN_TYPES = ["text", "integer", "decimal", "date", "boolean", "categorical", "mixed"] as const;

export const datasetColumnSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1),
  originalHeader: z.string().default(""),
  type: z.enum(COLUMN_TYPES),
  role: z.string().default("none"),
  required: z.boolean().default(false),
  analyze: z.boolean().default(true),
});
export type DatasetColumn = z.infer<typeof datasetColumnSchema>;

/**
 * Rows are validated with a loop rather than a nested Zod array: checking
 * millions of cells through Zod unions would make My Documents slow.
 */
const rowsSchema = z.custom<CellValue[][]>(
  (v) => {
    if (!Array.isArray(v)) return false;
    for (const row of v) {
      if (!Array.isArray(row)) return false;
      for (const c of row) {
        if (c !== null && typeof c !== "string" && typeof c !== "boolean" && !(typeof c === "number" && Number.isFinite(c))) return false;
      }
    }
    return true;
  },
  { message: "Rows must be arrays of text, numbers, booleans or empty values" },
);

export const datasetSchema = z
  .object({
    id: z.string().min(1),
    kind: z.literal("dataset"),
    schemaVersion: z.literal(DATASET_SCHEMA_VERSION),
    title: z.string().default("Untitled dataset"),
    createdAt: z.number(),
    updatedAt: z.number(),
    source: z.object({
      fileName: z.string(),
      format: z.enum(["csv", "xlsx", "xls"]),
      sheet: z.string().default(""),
      fileSize: z.number().min(0).default(0),
      sourceRows: z.number().int().min(0),
      sourceColumns: z.number().int().min(0),
    }),
    columns: z.array(datasetColumnSchema).min(1),
    rows: rowsSchema,
    summary: z
      .object({
        steps: z.array(z.string()).default([]),
        issues: z.number().int().min(0).default(0),
        quality: z.number().min(0).max(100).default(0),
        excludedColumns: z.array(z.string()).default([]),
      })
      .prefault({}),
  })
  .superRefine((doc, ctx) => {
    const width = doc.columns.length;
    const bad = doc.rows.findIndex((r) => r.length !== width);
    if (bad >= 0) ctx.addIssue({ code: "custom", path: ["rows", bad], message: `Row ${bad + 1} has ${doc.rows[bad]!.length} values but there are ${width} columns` });
    const names = new Set<string>();
    doc.columns.forEach((c, i) => {
      const k = c.name.trim().toLowerCase();
      if (names.has(k)) ctx.addIssue({ code: "custom", path: ["columns", i, "name"], message: `Duplicate column name “${c.name}”` });
      names.add(k);
    });
  });

export type Dataset = z.infer<typeof datasetSchema>;

export const datasetRepository = new DocumentRepository<Dataset>({
  store: "datasets",
  kind: "dataset",
  schema: datasetSchema,
  currentVersion: DATASET_SCHEMA_VERSION,
});

export function createDataset(partial: Omit<Dataset, "id" | "kind" | "schemaVersion" | "createdAt" | "updatedAt"> & Partial<Pick<Dataset, "id">>): Dataset {
  const now = Date.now();
  return { id: createId("dataset"), kind: "dataset", schemaVersion: DATASET_SCHEMA_VERSION, createdAt: now, updatedAt: now, ...partial };
}

/** Rough in-memory/storage size of a dataset, for the confirmation step. */
export function estimateDatasetBytes(doc: Pick<Dataset, "rows" | "columns">): number {
  let bytes = 200 + JSON.stringify(doc.columns).length;
  for (const r of doc.rows) for (const c of r) bytes += c === null ? 4 : typeof c === "string" ? c.length * 2 + 2 : 8;
  return bytes;
}
