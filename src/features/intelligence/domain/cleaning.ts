import { z } from "zod";
import type { Dataset } from "@/features/data/schemas/dataset";
import {
  runPipeline,
  DEFAULT_CLEANING,
  type ColumnConfig,
} from "@/features/data/domain/transform";
import { kindSchema } from "../schemas/state";

export const actionInputSchema = z.object({
  kind: kindSchema,
  id: z.string().min(1),
  action: z.enum(["clean-copy", "organize-copy"]),
  trim: z.boolean(),
  duplicates: z.boolean(),
  empty: z.boolean(),
});
export type ActionInput = z.infer<typeof actionInputSchema>;
export function cleanDataset(doc: Dataset, input: ActionInput) {
  const table = {
    sheetName: doc.source.sheet,
    headerRow: 0,
    skippedRows: 0,
    rows: doc.rows,
    columns: doc.columns.map((c, index) => ({
      id: c.id,
      index,
      label: c.name,
      originalHeader: c.originalHeader,
    })),
  };
  const columns: ColumnConfig[] = doc.columns.map((c) => ({
    ...c,
    include: true,
    role: c.role as ColumnConfig["role"],
    dateOrder: "auto",
  }));
  const result = runPipeline(table, columns, {
    ...DEFAULT_CLEANING,
    trimWhitespace: input.trim,
    removeEmptyRows: input.empty,
    duplicates: {
      mode: input.duplicates ? "exact" : "keep",
      keys: [],
      keep: "first",
    },
    invalidValues: "flag",
  });
  if (result.issues.length)
    throw new Error(
      "Some values do not match their saved types. Resolve them in Data Import before making a cleaned copy; invalid data will not be silently blanked.",
    );
  return result;
}
