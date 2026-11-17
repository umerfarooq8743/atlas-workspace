import { beforeEach, expect, it } from "vitest";
import { createMemoryAdapter } from "@/lib/storage/adapter";
import { createNote } from "@/features/notes/schemas/note";
import { createDataset } from "@/features/data/schemas/dataset";
import {
  scanWorkspace,
  clearReviewCache,
  type Processor,
} from "@/features/intelligence/services/scanner";
import { reviewDocument } from "@/features/intelligence/domain/reviewer";
import {
  executeAction,
  previewAction,
} from "@/features/intelligence/services/actions";
import {
  loadHistory,
  updateHistory,
} from "@/features/intelligence/repositories/history";

beforeEach(clearReviewCache);
const processor: Processor = async (raw, kind, now) =>
  reviewDocument(raw, kind, now);
it("scans actual adapter records without migrating, modifying or quarantining them", async () => {
  const adapter = createMemoryAdapter();
  const a = createNote({
    id: "a",
    title: "A",
    content: "This is identical saved content.",
  });
  await adapter.putMany("notes", [
    a,
    { ...a, id: "b", title: "B" },
    { id: "bad", kind: "note", schemaVersion: 999 },
  ]);
  const before = await adapter.getAll("notes");
  const { run, records } = await scanWorkspace({ adapter, processor });
  expect(records).toHaveLength(2);
  expect(run.findings.some((f) => f.rule === "duplicate-content")).toBe(true);
  expect(run.notChecked.some((s) => s.includes("bad: Not checked"))).toBe(true);
  expect(await adapter.getAll("notes")).toEqual(before);
  expect(await adapter.getAll("quarantine")).toEqual([]);
  const selected = await scanWorkspace({
    adapter,
    processor,
    selected: ["note:a"],
  });
  expect(selected.records).toHaveLength(1);
  const abort = new AbortController();
  abort.abort();
  expect(
    (await scanWorkspace({ adapter, processor, signal: abort.signal })).run
      .status,
  ).toBe("cancelled");
});
it("previews and verifies a cleaned copy only after approval; preserves original and detects stale previews", async () => {
  const adapter = createMemoryAdapter();
  const doc = createDataset({
    title: "Sales",
    source: {
      fileName: "sales.csv",
      format: "csv",
      sheet: "",
      fileSize: 10,
      sourceRows: 3,
      sourceColumns: 1,
    },
    columns: [
      {
        id: "x",
        name: "Amount",
        type: "decimal",
        role: "amount",
        originalHeader: "Amount",
        required: false,
        analyze: true,
      },
    ],
    rows: [[10], [10], [20]],
    summary: { steps: [], issues: 0, quality: 100, excludedColumns: [] },
  });
  await adapter.put("datasets", doc);
  const input = {
    kind: "dataset",
    id: doc.id,
    action: "clean-copy",
    trim: false,
    empty: false,
    duplicates: true,
  };
  const preview = await previewAction(input, adapter);
  expect(preview).toMatchObject({ beforeRows: 3, afterRows: 2 });
  await expect(executeAction(preview, false, adapter)).rejects.toThrow(
    "approval",
  );
  const output = await executeAction(preview, true, adapter);
  expect(
    ((await adapter.get("datasets", output.id)) as typeof doc).rows,
  ).toEqual([[10], [20]]);
  expect(await adapter.get("datasets", doc.id)).toEqual(doc);
  await adapter.put("datasets", { ...doc, title: "Changed" });
  await expect(executeAction(preview, true, adapter)).rejects.toThrow(
    "changed",
  );
});
it("persists bounded history and exposes failures without silently overwriting corrupted history", async () => {
  const adapter = createMemoryAdapter();
  await updateHistory(
    (s) => ({
      ...s,
      conversations: [
        { id: "c", at: 1, command: "check resume", response: "Choose an item" },
      ],
    }),
    adapter,
  );
  expect((await loadHistory(adapter)).conversations[0].command).toBe(
    "check resume",
  );
  await expect(
    updateHistory((s) => s, {
      ...adapter,
      put: async () => {
        throw new Error("quota");
      },
    }),
  ).rejects.toThrow("quota");
  await adapter.put("intelligence", {
    id: "workspace-intelligence",
    schemaVersion: 999,
  });
  await expect(loadHistory(adapter)).rejects.toThrow("damaged");
  expect(
    (
      (await adapter.get("intelligence", "workspace-intelligence")) as {
        schemaVersion: number;
      }
    ).schemaVersion,
  ).toBe(999);
});
