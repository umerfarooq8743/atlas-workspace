import { beforeEach, expect, it } from "vitest";
import { createMemoryAdapter } from "@/lib/storage/adapter";
import { createNote } from "@/features/notes/schemas/note";
import {
  createResume,
  createEntry,
} from "@/features/resume/services/operations";
import { createDataset } from "@/features/data/schemas/dataset";
import { parseCsvText, toTable } from "@/features/data/domain/parse";
import { profileColumn } from "@/features/data/domain/profile";
import {
  defaultColumnConfigs,
  runPipeline,
  DEFAULT_CLEANING,
} from "@/features/data/domain/transform";
import {
  previewAction,
  executeAction,
} from "@/features/intelligence/services/actions";
import { reviewDocument } from "@/features/intelligence/domain/reviewer";
import {
  scanWorkspace,
  clearReviewCache,
  type Processor,
} from "@/features/intelligence/services/scanner";

beforeEach(clearReviewCache);
it("does not claim exact resume content equality when dates or locations differ", () => {
  const a = createResume();
  a.sections.find((s) => s.type === "experience")!.items = [
    createEntry({
      title: "Engineer",
      location: "Lahore",
      startDate: "2020-01",
    }),
  ];
  const b = structuredClone(a);
  b.sections.find((s) => s.type === "experience")!.items[0].startDate =
    "2021-01";
  expect(reviewDocument(a, "resume", 1).normalized).not.toBe(
    reviewDocument(b, "resume", 1).normalized,
  );
});
const processor: Processor = async (raw, kind, now) =>
  reviewDocument(raw, kind, now);

it("uses content fingerprints to invalidate unchanged timestamps and does not conflate source code casing", async () => {
  const adapter = createMemoryAdapter();
  const a = createNote({
    id: "a",
    format: "code",
    content: "const Total = 10;",
    updatedAt: 1,
  });
  await adapter.putMany("notes", [
    a,
    { ...a, id: "b", content: "const total = 10;" },
  ]);
  const first = await scanWorkspace({ adapter, processor, now: 1 });
  expect(first.run.findings.some((f) => f.rule === "duplicate-content")).toBe(
    false,
  );
  await adapter.put("notes", { ...a, id: "b" });
  const second = await scanWorkspace({ adapter, processor, now: 1 });
  expect(second.run.findings.some((f) => f.rule === "duplicate-content")).toBe(
    true,
  );
});

it("routes real resume fixtures through existing quality checks and keeps organizer originals safe", async () => {
  const adapter = createMemoryAdapter();
  const resume = createResume({ title: "Engineering" });
  await adapter.put("resumes", resume);
  const report = reviewDocument(resume, "resume", Date.now());
  expect(report.findings.some((f) => f.rule === "resume-email")).toBe(true);
  expect(
    report.findings.some((f) => f.title === "Skills needs attention"),
  ).toBe(true);
  const preview = await previewAction(
    {
      kind: "resume",
      id: resume.id,
      action: "organize-copy",
      trim: false,
      empty: false,
      duplicates: false,
    },
    adapter,
  );
  const output = await executeAction(preview, true, adapter);
  expect(output.id).not.toBe(resume.id);
  expect(await adapter.get("resumes", resume.id)).toEqual(resume);
  expect((await adapter.getAll("resumes")).length).toBe(2);
});

it("reviews CSV-derived saved data and preserves source when writing a copy fails", async () => {
  const parsed = parseCsvText(
    "Region,Sales\nNorth,10\nNorth,10\nSouth,20\nWest,\n",
  );
  if (!parsed.ok) throw new Error(parsed.error);
  const table = toTable({ name: "CSV", rows: parsed.rows, formulaCells: 0 }, 0);
  const configs = defaultColumnConfigs(
    table.columns.map((c) => profileColumn(table, c)),
  );
  const cleaned = runPipeline(table, configs, DEFAULT_CLEANING);
  const doc = createDataset({
    title: "Sales",
    source: {
      fileName: "sales.csv",
      format: "csv",
      sheet: "CSV",
      fileSize: 50,
      sourceRows: table.rows.length,
      sourceColumns: 2,
    },
    columns: configs.map((c) => ({
      id: c.id,
      name: c.name,
      originalHeader: c.name,
      type: c.type,
      role: c.role,
      required: c.required,
      analyze: c.analyze,
    })),
    rows: cleaned.rows.map((r) => r.cells.map((c) => c.value)),
    summary: { steps: [], issues: 0, quality: 100, excludedColumns: [] },
  });
  const report = reviewDocument(doc, "dataset", Date.now());
  expect(report.findings.some((f) => f.rule.startsWith("missing-"))).toBe(true);
  expect(report.findings.some((f) => f.rule === "duplicate-rows")).toBe(true);
  const adapter = createMemoryAdapter();
  await adapter.put("datasets", doc);
  const preview = await previewAction(
    {
      kind: "dataset",
      id: doc.id,
      action: "clean-copy",
      trim: false,
      empty: false,
      duplicates: true,
    },
    adapter,
  );
  await expect(
    executeAction(preview, true, {
      ...adapter,
      put: async () => {
        throw new Error("quota");
      },
    }),
  ).rejects.toThrow();
  expect(await adapter.get("datasets", doc.id)).toEqual(doc);
  expect(await adapter.getAll("datasets")).toHaveLength(1);
});
