import { z } from "zod";
import { createId } from "@/lib/id";
import { DocumentRepository } from "@/lib/storage/repository";
import { parseRange } from "../domain/address";
import { createWorkbook, SHEET_LIMITS, type Workbook } from "../domain/model";

/*
 * A spreadsheet workbook document, stored in the "workbooks" IndexedDB
 * store, listed in My Documents and included in backups.
 *
 * Validation is strict but fast: the structure is checked with Zod, and
 * cells (possibly hundreds of thousands) with a single loop. A stored
 * workbook that fails validation is moved to recovery by the repository,
 * never silently dropped.
 */

export const WORKBOOK_DOC_VERSION = 1;

const styleSchema = z
  .object({
    bold: z.boolean().optional(),
    italic: z.boolean().optional(),
    underline: z.boolean().optional(),
    strike: z.boolean().optional(),
    color: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
    fill: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
    align: z.enum(["left", "center", "right"]).optional(),
    valign: z.enum(["top", "middle", "bottom"]).optional(),
    wrap: z.boolean().optional(),
    border: z.object({ top: z.boolean().optional(), right: z.boolean().optional(), bottom: z.boolean().optional(), left: z.boolean().optional() }).optional(),
    numFmt: z.enum(["general", "number", "currency", "percent", "date", "datetime", "text"]).optional(),
    decimals: z.number().int().min(0).max(10).optional(),
    currency: z.string().max(4).optional(),
    thousands: z.boolean().optional(),
  })
  .strict();

const rangeSchema = z.object({ r0: z.number().int().min(0), c0: z.number().int().min(0), r1: z.number().int().min(0), c1: z.number().int().min(0) });

const filterRuleSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("values"), values: z.array(z.string()) }),
  z.object({ kind: z.literal("blank") }),
  z.object({ kind: z.literal("nonblank") }),
  z.object({ kind: z.literal("type"), type: z.enum(["number", "text", "boolean", "date"]) }),
]);

const numKeyed = <T extends z.ZodTypeAny>(value: T) => z.record(z.string().regex(/^\d+$/), value);

const sheetSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(31),
  rowCount: z.number().int().min(1).max(SHEET_LIMITS.maxRows),
  colCount: z.number().int().min(1).max(SHEET_LIMITS.maxCols),
  cells: z.record(z.string(), z.record(z.string(), z.unknown())),
  colWidths: numKeyed(z.number().min(1).max(2000)).default({}),
  rowHeights: numKeyed(z.number().min(1).max(2000)).default({}),
  hiddenCols: z.array(z.number().int().min(0)).default([]),
  frozenRows: z.number().int().min(0).max(100).default(0),
  frozenCols: z.number().int().min(0).max(100).default(0),
  filter: z.object({ range: rangeSchema, rules: numKeyed(filterRuleSchema) }).nullable().default(null),
  charts: z
    .array(
      z.object({
        id: z.string().min(1),
        type: z.enum(["bar", "column", "line", "donut"]),
        range: z.string().refine((r) => parseRange(r) !== null, "Invalid chart range"),
        title: z.string().max(200),
      }),
    )
    .default([]),
});

const workbookSchema = z
  .object({
    sheets: z.array(sheetSchema).min(1).max(SHEET_LIMITS.maxSheets),
    styles: z.array(styleSchema).min(1),
    activeSheet: z.number().int().min(0).default(0),
  })
  .superRefine((wb, ctx) => {
    const names = new Set<string>();
    let total = 0;
    wb.sheets.forEach((sheet, si) => {
      const key = sheet.name.toLowerCase();
      if (names.has(key)) ctx.addIssue({ code: "custom", path: ["sheets", si, "name"], message: `Duplicate sheet name “${sheet.name}”` });
      names.add(key);
      for (const [rk, row] of Object.entries(sheet.cells)) {
        const r = Number(rk);
        if (!/^\d+$/.test(rk) || r >= SHEET_LIMITS.maxRows) {
          ctx.addIssue({ code: "custom", path: ["sheets", si, "cells", rk], message: "Invalid row index" });
          return;
        }
        for (const [ck, cell] of Object.entries(row)) {
          total++;
          const problem = cellProblem(ck, cell, wb.styles.length);
          if (problem) {
            ctx.addIssue({ code: "custom", path: ["sheets", si, "cells", rk, ck], message: problem });
            return;
          }
        }
      }
    });
    if (total > SHEET_LIMITS.maxCells) ctx.addIssue({ code: "custom", path: ["sheets"], message: `More than ${SHEET_LIMITS.maxCells} cells` });
    if (wb.activeSheet >= wb.sheets.length) ctx.addIssue({ code: "custom", path: ["activeSheet"], message: "Active sheet does not exist" });
  });

function cellProblem(key: string, cell: unknown, styleCount: number): string | null {
  if (!/^\d+$/.test(key) || Number(key) >= SHEET_LIMITS.maxCols) return "Invalid column index";
  if (!cell || typeof cell !== "object" || Array.isArray(cell)) return "Cell is not an object";
  const c = cell as Record<string, unknown>;
  for (const k of Object.keys(c)) if (!["v", "f", "c", "s"].includes(k)) return `Unknown cell field “${k}”`;
  const scalar = (x: unknown) => x === undefined || typeof x === "string" || typeof x === "boolean" || (typeof x === "number" && Number.isFinite(x));
  if (!scalar(c.v) || !scalar(c.c)) return "Cell value must be text, a finite number or TRUE/FALSE";
  if (c.f !== undefined && (typeof c.f !== "string" || c.f.length > 8192)) return "Formula must be text";
  if (c.f !== undefined && c.v !== undefined) return "A cell can't have both a value and a formula";
  if (typeof c.v === "string" && c.v.length > SHEET_LIMITS.maxCellChars) return "Text is longer than a cell can hold";
  if (c.s !== undefined && (typeof c.s !== "number" || !Number.isInteger(c.s) || c.s < 0 || c.s >= styleCount)) return "Cell refers to a missing style";
  return null;
}

export const workbookDocumentSchema = z.object({
  id: z.string().min(1),
  kind: z.literal("workbook"),
  schemaVersion: z.literal(WORKBOOK_DOC_VERSION),
  title: z.string().default("Untitled workbook"),
  createdAt: z.number(),
  updatedAt: z.number(),
  /** Where the workbook came from, if it was imported. */
  source: z.object({ fileName: z.string(), format: z.enum(["csv", "xlsx", "xls", "dataset"]) }).nullable().default(null),
  workbook: workbookSchema,
});

export type WorkbookDocument = z.infer<typeof workbookDocumentSchema> & { workbook: Workbook };

export const workbookRepository = new DocumentRepository<WorkbookDocument>({
  store: "workbooks",
  kind: "workbook",
  schema: workbookDocumentSchema as unknown as z.ZodType<WorkbookDocument>,
  currentVersion: WORKBOOK_DOC_VERSION,
});

export function createWorkbookDocument(title = "Untitled workbook", workbook: Workbook = createWorkbook(), source: WorkbookDocument["source"] = null): WorkbookDocument {
  const now = Date.now();
  return { id: createId("workbook"), kind: "workbook", schemaVersion: WORKBOOK_DOC_VERSION, title, createdAt: now, updatedAt: now, source, workbook };
}

/** Approximate storage size, shown in the status bar and checked before saving huge imports. */
export function estimateWorkbookBytes(wb: Workbook): number {
  let bytes = 500;
  for (const s of wb.sheets) {
    for (const row of Object.values(s.cells)) {
      for (const c of Object.values(row)) {
        bytes += 24;
        if (typeof c.v === "string") bytes += c.v.length * 2;
        else if (c.v !== undefined) bytes += 8;
        if (c.f) bytes += c.f.length * 2;
      }
    }
  }
  return bytes;
}
