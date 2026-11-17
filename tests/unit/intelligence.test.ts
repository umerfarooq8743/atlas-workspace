import { describe, expect, it } from "vitest";
import {
  normalizeText,
  tokenize,
  tokenSimilarity,
} from "@/features/intelligence/domain/similarity";
import { parseCommand } from "@/features/intelligence/domain/commands";
import { reviewDocument } from "@/features/intelligence/domain/reviewer";
import { createNote } from "@/features/notes/schemas/note";
import {
  stateSchema,
  emptyState,
  type RecordRef,
} from "@/features/intelligence/schemas/state";
import { createWorkbookDocument } from "@/features/sheets/schemas/workbook";

const records: RecordRef[] = [1, 2].map((i) => ({
  id: `${i}`,
  kind: "resume",
  title: `CV ${i}`,
  updatedAt: i,
  createdAt: i,
  bytes: 50,
}));
describe("intelligence foundation", () => {
  it("normalizes Unicode and whitespace and measures explainable token overlap", () => {
    expect(normalizeText("  ＨELLO\n World ")).toBe("hello world");
    expect(tokenize("Hello, دنیا! 42")).toEqual(["hello", "دنیا", "42"]);
    expect(tokenSimilarity(["a", "a", "b"], ["b", "c"])).toBeCloseTo(1 / 3);
    expect(tokenSimilarity([], [])).toBe(0);
  });
  it("recognizes synonyms, asks for selection and resolves latest, IDs and follow-ups", () => {
    expect(parseCommand("Check my CV", records)).toMatchObject({
      intent: "review",
      confidence: 0.95,
      candidates: records,
    });
    expect(parseCommand("Check my latest resume", records).record?.id).toBe(
      "2",
    );
    expect(parseCommand('Check resume "CV 1"', records).record?.id).toBe("1");
    expect(
      parseCommand('Review "Resume workbook"', [
        { ...records[0], title: "Resume workbook" },
      ]).record?.id,
    ).toBe("1");
    expect(parseCommand("Review resume id:2", records).record?.id).toBe("2");
    expect(parseCommand("Review it", records, records[0]).record?.id).toBe("1");
    expect(parseCommand("show all my resumes", records).intent).toBe("list");
    expect(parseCommand("find incomplete documents", records).intent).toBe(
      "incomplete",
    );
    expect(parseCommand("compare datasets", records).intent).toBeNull();
    expect(
      parseCommand("execute javascript alert(1)", records).intent,
    ).toBeNull();
    expect(
      parseCommand("check resume and workbook", records).intent,
    ).toBeNull();
    expect(parseCommand("clean my spreadsheet", records).intent).toBeNull();
    expect(parseCommand("", records).confidence).toBe(0);
    expect(parseCommand("do not clean my dataset", records).intent).toBeNull();
    expect(
      parseCommand("clean dataset and generate report", records).intent,
    ).toBeNull();
    expect(
      parseCommand(
        "review latest resume",
        records.map((r) => ({ ...r, updatedAt: 1 })),
      ).candidates,
    ).toHaveLength(2);
  });
  it("derives findings from actual content, skips code prose and rejects invalid records", () => {
    const note = createNote({
      content: "Hello hello there.   This is a short note.",
      updatedAt: 1,
    });
    const report = reviewDocument(note, "note", 400 * 86400000);
    expect(report.findings.map((f) => f.rule)).toEqual(
      expect.arrayContaining(["repeated-words", "whitespace", "short", "old"]),
    );
    expect(
      report.findings.every(
        (f) => f.evidence && f.recommendation && f.fingerprint,
      ),
    ).toBe(true);
    expect(
      reviewDocument({ ...note, format: "code" }, "note", 1).findings.some(
        (f) => f.rule === "whitespace",
      ),
    ).toBe(false);
    expect(() =>
      reviewDocument({ id: "bad", schemaVersion: 999 }, "note", 1),
    ).toThrow();
  });
  it("reuses spreadsheet calculation and reports real formula errors", () => {
    const workbook = createWorkbookDocument();
    workbook.workbook.sheets[0].cells = { "0": { "0": { f: "1/0" } } };
    const report = reviewDocument(workbook, "workbook", Date.now());
    expect(
      report.findings.some(
        (f) => f.rule === "formula-0-0-0" && f.evidence.includes("#DIV/0!"),
      ),
    ).toBe(true);
  });
  it("validates persistence versions and bounded records", () => {
    expect(stateSchema.parse(emptyState()).schemaVersion).toBe(1);
    expect(
      stateSchema.safeParse({ ...emptyState(), schemaVersion: 2 }).success,
    ).toBe(false);
    expect(
      stateSchema.safeParse({ ...emptyState(), runs: Array(21).fill({}) })
        .success,
    ).toBe(false);
  });
});
