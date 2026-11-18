import { z } from "zod";

export const kindSchema = z.enum([
  "resume",
  "note",
  "banner",
  "snippet",
  "dataset",
  "workbook",
  "document",
]);
export const recordRefSchema = z.object({
  id: z.string().min(1),
  kind: kindSchema,
  title: z.string(),
  updatedAt: z.number(),
  createdAt: z.number(),
  bytes: z.number().nonnegative(),
});
export const findingSchema = z.object({
  id: z.string(),
  rule: z.string(),
  version: z.literal(1),
  title: z.string(),
  description: z.string(),
  severity: z.enum(["error", "warning", "info"]),
  record: recordRefSchema,
  evidence: z.string(),
  reason: z.string(),
  recommendation: z.string(),
  certainty: z.string(),
  related: recordRefSchema.optional(),
  fingerprint: z.string(),
});
export const reviewSchema = z.object({
  record: recordRefSchema,
  fingerprint: z.string(),
  findings: z.array(findingSchema).max(300),
  notChecked: z.array(z.string()),
  metrics: z.record(z.string(), z.union([z.string(), z.number().finite()])),
  normalized: z.string().max(200000),
  tokens: z.array(z.string()).max(2000),
});
export const runSchema = z.object({
  id: z.string(),
  at: z.number(),
  status: z.enum(["completed", "cancelled", "failed"]),
  label: z.string(),
  scanned: z.number().int().nonnegative(),
  datasets: z.number().int().nonnegative(),
  findings: z.array(findingSchema).max(1500),
  notChecked: z.array(z.string()),
  duration: z.number().nonnegative(),
});
export const automationSchema = z.object({
  id: z.string(),
  at: z.number(),
  recipe: z.string(),
  status: z.enum(["completed", "failed", "cancelled"]),
  summary: z.string(),
  source: recordRefSchema.optional(),
  output: recordRefSchema.optional(),
});
export const stateSchema = z.object({
  id: z.literal("workspace-intelligence"),
  schemaVersion: z.literal(1),
  runs: z.array(runSchema).max(20),
  decisions: z.record(
    z.string(),
    z.object({
      fingerprint: z.string(),
      status: z.enum(["ignored", "resolved"]),
      at: z.number(),
    }),
  ),
  conversations: z
    .array(
      z.object({
        id: z.string(),
        at: z.number(),
        command: z.string().max(500),
        response: z.string().max(4000),
      }),
    )
    .max(50),
  automations: z.array(automationSchema).max(50),
});
/** Document kinds the reviewer understands (a subset of storage kinds; invoices are not scanned yet). */
export type ReviewableKind = z.infer<typeof kindSchema>;
export type RecordRef = z.infer<typeof recordRefSchema>;
export type Finding = z.infer<typeof findingSchema>;
export type Review = z.infer<typeof reviewSchema>;
export type ScanRun = z.infer<typeof runSchema>;
export type IntelligenceState = z.infer<typeof stateSchema>;
export const emptyState = (): IntelligenceState => ({
  id: "workspace-intelligence",
  schemaVersion: 1,
  runs: [],
  decisions: {},
  conversations: [],
  automations: [],
});
