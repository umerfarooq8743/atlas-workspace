import { describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { bucketLabel, filterRows, groupBy, histogram, numericSummary, recommendCharts } from "@/features/data/domain/aggregate";
import { errorReportCsv, protectFormula, safeSheetName, toCsv, toJson, toXlsx } from "@/features/data/domain/export";
import { buildColumns, decodeText, guessHeaderRow, maxWidth, parseCsvText, readDataFile, sniffFormat, toTable } from "@/features/data/domain/parse";
import { duplicateGroups, inferType, profileColumn, qualityScore, suggestRole, surplusRows } from "@/features/data/domain/profile";
import { DEFAULT_CLEANING, defaultColumnConfigs, profileTable, recommendedColumnIds, runPipeline, validateConfigs, type CleaningConfig, type ColumnConfig } from "@/features/data/domain/transform";
import type { RawCell, SourceSheet } from "@/features/data/domain/types";
import { convertValue, parseBooleanValue, parseDateValue, parseNumberValue } from "@/features/data/domain/values";

const enc = (s: string) => new TextEncoder().encode(s);
const csvFile = (text: string, name = "data.csv") => ({ name, size: enc(text).length, bytes: enc(text) });
const sheet = (rows: RawCell[][], name = "Sheet1"): SourceSheet => ({ name, rows, formulaCells: 0 });

function xlsxBytes(build: (wb: XLSX.WorkBook) => void): Uint8Array {
  const wb = XLSX.utils.book_new();
  build(wb);
  return new Uint8Array(XLSX.write(wb, { type: "array", bookType: "xlsx" }) as ArrayBuffer);
}

const EMPLOYEES = [
  "Employee ID,Name,Department,Salary,Joined,Active,Email",
  "0001,Ana López,Sales,52000,2024-01-15,yes,ana@example.com",
  "0002,Bilal Ahmed,Engineering,88000,2023-06-01,yes,bilal@example.com",
  "0003,Chen Wei,Engineering,91000,2022-11-20,no,chen@example.com",
  "0004,Dana Okafor,Sales,,2024-03-02,yes,dana@example.com",
  ",,,,,,",
  "0002,Bilal Ahmed,Engineering,88000,2023-06-01,yes,bilal@example.com",
  "0006,Eve Martin,Support,not known,2025-02-10,yes,eve@example.com",
].join("\n");

describe("file sniffing and decoding", () => {
  it("identifies formats from bytes, not just extensions", () => {
    expect(sniffFormat(enc("a,b\n1,2"), "x.csv")).toBe("csv");
    expect(sniffFormat(new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0]), "x.xlsx")).toBe("xlsx");
    expect(sniffFormat(new Uint8Array([0x50, 0x4b, 0x03, 0x04, 0]), "x.csv")).toBe("unsupported");
    expect(sniffFormat(enc("a,b"), "x.xlsx")).toBe("unsupported");
    expect(sniffFormat(new Uint8Array([0xd0, 0xcf, 0x11, 0xe0, 0xa1, 0xb1, 0x1a, 0xe1]), "x.xls")).toBe("xls");
    expect(sniffFormat(new Uint8Array([65, 0, 66]), "x.csv")).toBe("unsupported");
    expect(sniffFormat(enc("a"), "x.pdf")).toBe("unsupported");
  });
  it("removes the BOM and falls back from invalid UTF-8", () => {
    expect(decodeText(enc("﻿name\nZoë")).text).toBe("name\nZoë");
    const latin = decodeText(new Uint8Array([0x63, 0x61, 0x66, 0xe9]));
    expect(latin.text).toBe("café");
    expect(latin.warning).toMatch(/Windows-1252/);
  });
  it("computes widths without overflowing on large inputs", () => {
    expect(maxWidth(Array.from({ length: 200_000 }, (_, i) => (i === 5 ? [1, 2, 3] : [1])))).toBe(3);
  });
});

describe("CSV parsing", () => {
  it("handles quotes, escaped quotes, commas, multiline fields and Unicode", () => {
    const r = parseCsvText('name,note\n"Lee, Ana","She said ""hi"""\n"Ali","line 1\nline 2"\nعلی,😀 ok\n');
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.rows).toEqual([
      ["name", "note"],
      ["Lee, Ana", 'She said "hi"'],
      ["Ali", "line 1\nline 2"],
      ["علی", "😀 ok"],
    ]);
  });
  it("detects semicolons and tabs, honours overrides and CRLF", () => {
    const semi = parseCsvText("a;b\r\n1;2\r\n");
    expect(semi.ok && semi.delimiter).toBe(";");
    expect(semi.ok && semi.rows).toEqual([["a", "b"], ["1", "2"]]);
    const tab = parseCsvText("a\tb\n1\t2");
    expect(tab.ok && tab.delimiter).toBe("\t");
    const forced = parseCsvText("a;b,c", ",");
    expect(forced.ok && forced.rows[0]).toEqual(["a;b", "c"]);
  });
  it("keeps interior empty rows, drops the trailing newline row, and warns about ragged rows", () => {
    const r = parseCsvText("a,b\n1,2\n\n3\n");
    expect(r.ok && r.rows).toEqual([["a", "b"], ["1", "2"], [""], ["3"]]);
    expect(r.ok && r.warnings.join()).toMatch(/different number of fields/);
  });
  it("rejects empty input and enforces row limits without truncating", () => {
    expect(parseCsvText("  \n").ok).toBe(false);
    const big = parseCsvText(["h", ...Array.from({ length: 12 }, (_, i) => String(i))].join("\n"), "auto", { maxBytes: 1e9, maxRows: 10, maxColumns: 10, maxCells: 1e9 });
    expect(big.ok).toBe(false);
    expect(!big.ok && big.error).toMatch(/more than 10 rows.*Split/);
  });
  it("warns about an unclosed quote", () => {
    const r = parseCsvText('a,b\n"open,1\n2,3');
    expect(r.ok && r.warnings.join()).toMatch(/not closed/);
  });
});

describe("readDataFile", () => {
  it("reads CSV files end to end", async () => {
    const r = await readDataFile(csvFile(EMPLOYEES));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.file.format).toBe("csv");
    expect(r.file.sheets[0]!.rows).toHaveLength(8);
  });
  it("rejects zero-byte, oversized, unsupported and disguised files with actionable messages", async () => {
    expect(await readDataFile({ name: "x.csv", size: 0, bytes: new Uint8Array() })).toMatchObject({ ok: false, error: expect.stringMatching(/empty/) });
    const big = await readDataFile({ name: "x.csv", size: 30 * 1024 * 1024, bytes: enc("a") });
    expect(!big.ok && big.error).toMatch(/limit is 25 MB/);
    expect(await readDataFile(csvFile("x", "notes.docx"))).toMatchObject({ ok: false, error: expect.stringMatching(/isn't a supported spreadsheet/) });
    expect(await readDataFile(csvFile("a,b", "fake.xlsx"))).toMatchObject({ ok: false });
    const corrupt = new Uint8Array([0x50, 0x4b, 0x03, 0x04, 1, 2, 3, 4, 5, 6]);
    const bad = await readDataFile({ name: "broken.xlsx", size: corrupt.length, bytes: corrupt });
    expect(bad.ok).toBe(false);
  });
  it("enforces column and cell limits", async () => {
    const wide = Array.from({ length: 6 }, (_, i) => `c${i}`).join(",");
    const r = await readDataFile(csvFile(`${wide}\n1,2,3,4,5,6`), "auto", { maxBytes: 1e9, maxRows: 100, maxColumns: 5, maxCells: 1e9 });
    expect(!r.ok && r.error).toMatch(/6 columns.*limit is 5/);
    const cells = await readDataFile(csvFile("a,b\n1,2\n3,4"), "auto", { maxBytes: 1e9, maxRows: 100, maxColumns: 50, maxCells: 4 });
    expect(!cells.ok && cells.error).toMatch(/cells/);
  });
});

describe("XLSX workbooks", () => {
  it("reads several sheets, typed cells and dates; never evaluates formulas", async () => {
    const bytes = xlsxBytes((wb) => {
      const ws = XLSX.utils.aoa_to_sheet([
        ["Region", "Units", "Price", "Total", "Shipped", "Date"],
        ["North", 3, 9.5, null, true, new Date(2026, 2, 4)],
        ["South", 5, 2, null, false, new Date(2026, 11, 31)],
      ], { cellDates: true });
      ws["D2"] = { t: "n", v: 28.5, f: "B2*C2" };
      ws["D3"] = { t: "n", v: 999, f: "B3*C3" }; // stale cached value: must be used as-is, not recalculated
      XLSX.utils.book_append_sheet(wb, ws, "Sales");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([["Name"], ["علی"], ["Zoë 😀"]]), "People");
      XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([]), "Empty");
    });
    const r = await readDataFile({ name: "book.xlsx", size: bytes.length, bytes });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.file.sheets.map((s) => s.name)).toEqual(["Sales", "People", "Empty"]);
    const sales = r.file.sheets[0]!;
    expect(sales.rows[1]).toEqual(["North", 3, 9.5, 28.5, true, "2026-03-04"]);
    expect(sales.rows[2]![3]).toBe(999);
    expect(sales.rows[2]![5]).toBe("2026-12-31");
    expect(sales.formulaCells).toBe(2);
    expect(r.file.warnings.join()).toMatch(/never runs formulas/);
    expect(r.file.sheets[1]!.rows.slice(1)).toEqual([["علی"], ["Zoë 😀"]]);
    expect(r.file.sheets[2]!.rows).toEqual([]);
  });
  it("rejects workbooks where every sheet is empty", async () => {
    const bytes = xlsxBytes((wb) => XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet([]), "S"));
    expect(await readDataFile({ name: "e.xlsx", size: bytes.length, bytes })).toMatchObject({ ok: false, error: expect.stringMatching(/empty/) });
  });
});

describe("headers and tables", () => {
  it("makes blank and duplicate headers unique without losing either column", () => {
    const cols = buildColumns(["Name", "", "name", "  Email  ", "Column 2"], 6);
    expect(cols.map((c) => c.label)).toEqual(["Name", "Column 2", "name (2)", "Email", "Column 2 (2)", "Column 6"]);
    // A real header "Column 2" collides with the generated label for the blank header, so it is flagged too.
    expect(cols.map((c) => c.headerIssue)).toEqual([undefined, "blank", "duplicate", undefined, "duplicate", "blank"]);
    expect(cols.map((c) => c.id)).toEqual(["c0", "c1", "c2", "c3", "c4", "c5"]);
    expect(cols[3]!.originalHeader).toBe("  Email  ");
  });
  it("builds tables from a chosen header row and pads short rows", () => {
    const s = sheet([["Report"], ["a", "b"], [1], [2, 3]]);
    const t = toTable(s, 1);
    expect(t.columns.map((c) => c.label)).toEqual(["a", "b"]);
    expect(t.rows).toEqual([[1, null], [2, 3]]);
    expect(t.skippedRows).toBe(1);
    expect(toTable(s, null).columns.map((c) => c.label)).toEqual(["Column 1", "Column 2"]);
    expect(s.rows[2]).toEqual([1]);
  });
  it("guesses the header row", () => {
    expect(guessHeaderRow(sheet([["Quarterly report", null, null], ["Name", "Dept", "Salary"], ["Ana", "Sales", 1]]))).toBe(1);
    expect(guessHeaderRow(sheet([[1, 2], [3, 4]]))).toBeNull();
  });
});

describe("value recognition", () => {
  it("parses numbers but keeps identifiers and phone numbers as text", () => {
    expect(parseNumberValue("1,234.50")).toBe(1234.5);
    expect(parseNumberValue("$1,200")).toBe(1200);
    expect(parseNumberValue("-12.5")).toBe(-12.5);
    expect(parseNumberValue("0.75")).toBe(0.75);
    expect(parseNumberValue("00123")).toBeNull();
    expect(parseNumberValue("+923001234567")).toBeNull();
    expect(parseNumberValue("12abc")).toBeNull();
    expect(parseNumberValue("1,23")).toBeNull();
    expect(parseNumberValue(Number.NaN)).toBeNull();
  });
  it("parses booleans", () => {
    expect(["yes", "TRUE", "y", true].map(parseBooleanValue)).toEqual([true, true, true, true]);
    expect(["No", "false", "n"].map(parseBooleanValue)).toEqual([false, false, false]);
    expect(parseBooleanValue("1")).toBeNull();
  });
  it("never guesses ambiguous dates", () => {
    expect(parseDateValue("2026-03-04")).toEqual({ iso: "2026-03-04", ambiguous: false });
    expect(parseDateValue("03/04/2026")).toEqual({ iso: null, ambiguous: true });
    expect(parseDateValue("03/04/2026", "DMY").iso).toBe("2026-04-03");
    expect(parseDateValue("03/04/2026", "MDY").iso).toBe("2026-03-04");
    expect(parseDateValue("25/03/2026").iso).toBe("2026-03-25");
    expect(parseDateValue("4 Mar 2026").iso).toBe("2026-03-04");
    expect(parseDateValue("March 4, 2026").iso).toBe("2026-03-04");
    expect(parseDateValue("2026-02-30").iso).toBeNull();
    expect(parseDateValue("2026-03-04T09:30").iso).toBe("2026-03-04T09:30:00");
    expect(parseDateValue("31/02/2026").iso).toBeNull();
    expect(parseDateValue("03.04.26").iso).toBeNull();
  });
  it("converts values strictly and reports problems", () => {
    expect(convertValue("  ", "integer")).toEqual({ value: null, valid: true });
    expect(convertValue("12.5", "integer")).toMatchObject({ valid: false, problem: /decimals/ });
    expect(convertValue("abc", "decimal")).toMatchObject({ valid: false, value: "abc" });
    expect(convertValue("03/04/2026", "date")).toMatchObject({ valid: false, problem: /Ambiguous/ });
    expect(convertValue("03/04/2026", "date", "DMY")).toEqual({ value: "2026-04-03", valid: true });
    expect(convertValue("maybe", "boolean").valid).toBe(false);
    expect(convertValue("007", "text")).toEqual({ value: "007", valid: true });
  });
});

describe("type inference and profiling", () => {
  it("infers types with a 90% threshold", () => {
    expect(inferType(["1", "2", "3", ""]).type).toBe("integer");
    expect(inferType(["1.5", "2", "3"]).type).toBe("decimal");
    expect(inferType(["yes", "no", "yes"]).type).toBe("boolean");
    expect(inferType(["2026-01-01", "2026-02-01"]).type).toBe("date");
    expect(inferType(["001", "002", "003"]).type).not.toBe("integer");
    expect(inferType(["1001", "1002", "1003", "1004"], "Employee ID").type).not.toBe("integer");
    expect(inferType(["1", "2", "x", "y", "z"]).type).toBe("mixed");
    expect(inferType(["Sales", "Sales", "Ops", "Ops", "Sales", "HR"]).type).toBe("categorical");
    expect(inferType(["Ana", "Ben", "Cy", "Di"]).type).toBe("text");
    expect(inferType([]).type).toBe("text");
    expect(inferType(["25/03/2026", "02/04/2026"]).dateOrderHint).toBe("DMY");
  });
  it("suggests semantic roles from headers", () => {
    expect(suggestRole("Email address", "text")).toBe("email");
    expect(suggestRole("Mobile", "text")).toBe("phone");
    expect(suggestRole("Department", "categorical")).toBe("category");
    expect(suggestRole("Total revenue", "decimal")).toBe("amount");
    expect(suggestRole("Notes", "text")).toBe("text");
  });
  it("profiles a column with counts, stats and warnings", async () => {
    const r = await readDataFile(csvFile(EMPLOYEES));
    if (!r.ok) throw new Error(r.error);
    const t = toTable(r.file.sheets[0]!, 0);
    const salary = profileColumn(t, t.columns[3]!);
    expect(salary.inferredType).toBe("mixed");
    const asDecimal = profileColumn(t, t.columns[3]!, { type: "decimal" });
    expect(asDecimal).toMatchObject({ nonEmpty: 5, missing: 2, invalid: 1 });
    expect(asDecimal.numeric).toEqual({ min: 52000, max: 91000, mean: (52000 + 88000 + 91000 + 88000) / 4, median: 88000, sum: 319000 });
    const id = profileColumn(t, t.columns[0]!);
    expect(id.inferredType).not.toBe("integer");
    expect(id.leadingZeros).toBe(6);
    const dept = profileColumn(t, t.columns[2]!);
    expect(dept.top[0]).toEqual({ value: "Engineering", count: 3 });
    expect(dept.distinct).toBe(3);
    const joined = profileColumn(t, t.columns[4]!);
    expect(joined.dateRange).toEqual({ min: "2022-11-20", max: "2025-02-10" });
  });
});

describe("duplicates and quality", () => {
  const rows: RawCell[][] = [
    ["1", "Ana", "ana@x.com"],
    ["2", "ana ", "ANA@x.com"],
    ["3", "Ben", "ben@x.com"],
    ["1", "Ana", "ana@x.com"],
    [null, null, null],
  ];
  it("distinguishes whole-row duplicates from key duplicates", () => {
    expect(duplicateGroups(rows, [0, 1, 2])).toEqual([[0, 3]]);
    expect(duplicateGroups(rows, [2])).toEqual([[0, 1, 3]]);
    expect(duplicateGroups(rows, [2], true)).toEqual([[0, 3]]);
    expect(duplicateGroups(rows, [])).toEqual([]);
    expect(surplusRows([[0, 1, 3], [5, 6]])).toBe(3);
  });
  it("computes the documented quality score", () => {
    expect(qualityScore({ cells: 100, filled: 80, valid: 72, rows: 10, duplicateSurplus: 1 })).toEqual({ score: Math.round(100 * (0.5 * 0.8 + 0.3 * 0.9 + 0.2 * 0.9)), completeness: 0.8, validity: 0.9, uniqueness: 0.9 });
    expect(qualityScore({ cells: 0, filled: 0, valid: 0, rows: 0, duplicateSurplus: 0 }).score).toBe(100);
  });
});

describe("cleaning pipeline", () => {
  async function setup() {
    const r = await readDataFile(csvFile(EMPLOYEES));
    if (!r.ok) throw new Error(r.error);
    const table = toTable(r.file.sheets[0]!, 0);
    const before = JSON.stringify(table);
    const profiles = profileTable(table);
    const columns = defaultColumnConfigs(profiles);
    return { table, before, profiles, columns };
  }
  const cfg = (columns: ColumnConfig[], id: string, patch: Partial<ColumnConfig>) => columns.map((c) => (c.id === id ? { ...c, ...patch } : c));

  it("removes empty rows by default and never mutates the source", async () => {
    const { table, before, columns } = await setup();
    const res = runPipeline(table, columns, DEFAULT_CLEANING);
    expect(res.counts).toMatchObject({ sourceRows: 7, emptyRemoved: 1, finalRows: 6, finalColumns: 7 });
    expect(res.emptyRows).toBe(1);
    expect(JSON.stringify(table)).toBe(before);
    expect(res.rows[0]!.cells[0]!.value).toBe("0001");
  });
  it("only keeps included columns, in source order, with new names", async () => {
    const { table, columns } = await setup();
    let next = columns.map((c) => ({ ...c, include: ["c1", "c2"].includes(c.id) }));
    next = cfg(next, "c2", { name: "Team" });
    const res = runPipeline(table, next, DEFAULT_CLEANING);
    expect(res.columns.map((c) => c.name)).toEqual(["Name", "Team"]);
    expect(res.rows[0]!.cells.map((c) => c.value)).toEqual(["Ana López", "Sales"]);
    expect(validateConfigs(next.map((c) => ({ ...c, include: false })))).toEqual(["Select at least one column to import."]);
    expect(validateConfigs(cfg(next, "c1", { name: "team" }))[0]).toMatch(/both called/);
  });
  it("removes exact duplicates or key duplicates, keeping first or last", async () => {
    const { table, columns } = await setup();
    const exact = runPipeline(table, columns, { ...DEFAULT_CLEANING, duplicates: { mode: "exact", keys: [], keep: "first" } });
    expect(exact.counts.duplicatesRemoved).toBe(1);
    expect(exact.rows.map((r) => r.source)).toEqual([0, 1, 2, 3, 6]);
    const byDept = runPipeline(table, columns, { ...DEFAULT_CLEANING, duplicates: { mode: "key", keys: ["c2"], keep: "last" } });
    // Keep last: Sales keeps row 3, Engineering keeps row 5; the result stays in file order.
    expect(byDept.rows.map((r) => [r.source, r.cells[2]!.value])).toEqual([[3, "Sales"], [5, "Engineering"], [6, "Support"]]);
    const keep = runPipeline(table, columns, DEFAULT_CLEANING);
    expect(keep.duplicateGroups).toEqual([[1, 5]]);
    expect(keep.counts.duplicatesRemoved).toBe(0);
  });
  it("flags, blanks or drops invalid values and missing required fields", async () => {
    const { table, columns } = await setup();
    const decimal = cfg(columns, "c3", { type: "decimal" });
    const flagged = runPipeline(table, decimal, DEFAULT_CLEANING);
    expect(flagged.issues).toEqual([{ source: 6, columnId: "c3", column: "Salary", value: "not known", problem: "Not a number" }]);
    expect(flagged.rows.find((r) => r.source === 1)!.cells[3]!.value).toBe(88000);
    const blanked = runPipeline(table, decimal, { ...DEFAULT_CLEANING, invalidValues: "blank" });
    expect(blanked.issues).toEqual([]);
    expect(blanked.counts.blankedInvalid).toBe(1);
    const dropped = runPipeline(table, decimal, { ...DEFAULT_CLEANING, invalidValues: "drop-row" });
    expect(dropped.counts).toMatchObject({ invalidRowsRemoved: 1, finalRows: 5 });
    const required = cfg(decimal, "c3", { type: "decimal", required: true });
    const req = runPipeline(table, required, { ...DEFAULT_CLEANING, missingRequired: "drop-row" } as CleaningConfig);
    expect(req.counts.missingRequiredRemoved).toBe(1);
  });
  it("applies cell edits and trimming reversibly", async () => {
    const { table, columns } = await setup();
    const res = runPipeline(table, cfg(columns, "c3", { type: "decimal" }), DEFAULT_CLEANING, { "6:c3": "61000" });
    expect(res.issues).toEqual([]);
    expect(res.rows.find((r) => r.source === 6)!.cells[3]).toMatchObject({ value: 61000, edited: true });
    expect(res.counts.editedCells).toBe(1);
    expect(table.rows[6]![3]).toBe("not known");
    const spaced = toTable(sheet([["a"], ["  x  y "]]), 0);
    expect(runPipeline(spaced, defaultColumnConfigs(profileTable(spaced)), DEFAULT_CLEANING).rows[0]!.cells[0]!.value).toBe("x y");
    expect(runPipeline(spaced, defaultColumnConfigs(profileTable(spaced)), { ...DEFAULT_CLEANING, trimWhitespace: false }).rows[0]!.cells[0]!.value).toBe("  x  y ");
  });
  it("is deterministic", async () => {
    const { table, columns } = await setup();
    expect(JSON.stringify(runPipeline(table, columns, DEFAULT_CLEANING))).toBe(JSON.stringify(runPipeline(table, columns, DEFAULT_CLEANING)));
  });
  it("recommends columns that aren't empty", () => {
    const t = toTable(sheet([["a", "b"], ["1", null], ["2", null]]), 0);
    expect(recommendedColumnIds(profileTable(t), t.rows.length)).toEqual(["c0"]);
  });
});

describe("aggregation", () => {
  const rows = [
    ["Sales", 10, "2026-01-05"],
    ["Sales", 20, "2026-01-20"],
    ["Ops", 5, "2026-02-01"],
    ["Ops", null, "2026-02-03"],
    [null, 7, null],
    ["HR", "n/a", "2026-03-01"],
  ];
  it("counts and aggregates per category, excluding blanks and non-numbers", () => {
    const count = groupBy(rows, { index: 0, type: "categorical" }, { aggregation: "count" });
    expect(count.groups.map((g) => [g.label, g.value])).toEqual([["Ops", 2], ["Sales", 2], ["HR", 1]]);
    expect(count.blankDimension).toBe(1);
    const sum = groupBy(rows, { index: 0, type: "categorical" }, { aggregation: "sum", index: 1 });
    expect(sum.groups.map((g) => [g.label, g.value])).toEqual([["Sales", 30], ["Ops", 5], ["HR", 0]]);
    const avg = groupBy(rows, { index: 0, type: "categorical" }, { aggregation: "avg", index: 1 });
    expect(avg.groups.map((g) => [g.label, g.value])).toEqual([["Sales", 15], ["Ops", 5]]);
    expect(groupBy(rows, { index: 0, type: "categorical" }, { aggregation: "max", index: 1 }).groups[0]).toMatchObject({ label: "Sales", value: 20 });
    expect(groupBy(rows, { index: 0, type: "categorical" }, { aggregation: "min", index: 1 }).groups.at(-1)).toMatchObject({ label: "Ops", value: 5 });
    expect(groupBy([["a", "x"]], { index: 0, type: "text" }, { aggregation: "sum", index: 1 }).noNumericValues).toBe(true);
  });
  it("buckets dates in time order", () => {
    const monthly = groupBy(rows, { index: 2, type: "date" }, { aggregation: "count" }, { dateBucket: "month" });
    expect(monthly.groups.map((g) => [g.label, g.value])).toEqual([["Jan 2026", 2], ["Feb 2026", 2], ["Mar 2026", 1]]);
    expect(bucketLabel("2026", "year")).toBe("2026");
  });
  it("folds long tails into Other", () => {
    const many = Array.from({ length: 30 }, (_, i) => [`c${i % 15}`]);
    const r = groupBy(many, { index: 0, type: "categorical" }, { aggregation: "count" }, { topN: 5 });
    expect(r.groups).toHaveLength(5);
    expect(r.groups[4]!.label).toBe("Other (11)");
    expect(r.groups.reduce((s, g) => s + g.value, 0)).toBe(30);
    expect(r.totalGroups).toBe(15);
  });
  it("builds histograms and summaries", () => {
    const bins = histogram([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 5);
    expect(bins.reduce((s, b) => s + b.count, 0)).toBe(10);
    expect(bins[0]!.from).toBeLessThanOrEqual(1);
    expect(bins.at(-1)!.to).toBeGreaterThanOrEqual(10);
    expect(histogram([])).toEqual([]);
    expect(histogram([4, 4])).toEqual([{ from: 4, to: 4, count: 2, label: "4" }]);
    expect(numericSummary([1, "x", null, 3])).toEqual({ count: 2, min: 1, max: 3, mean: 2, sum: 4 });
    expect(numericSummary(["a"])).toBeNull();
    const big = Array.from({ length: 150_000 }, (_, i) => i);
    expect(numericSummary(big)!.max).toBe(149_999);
    expect(histogram(big).reduce((s, b) => s + b.count, 0)).toBe(150_000);
  });
  it("filters rows and recommends chart forms", () => {
    expect(filterRows(rows, [{ index: 0, values: ["Ops"] }])).toHaveLength(2);
    expect(filterRows(rows, [{ index: 0, values: [] }])).toHaveLength(6);
    expect(recommendCharts("date", 10)[0]).toBe("line");
    expect(recommendCharts("decimal", 100)[0]).toBe("histogram");
    expect(recommendCharts("categorical", 4)).toEqual(["bar", "donut"]);
    expect(recommendCharts("text", 40)).toEqual(["bar"]);
  });
});

describe("exports", () => {
  const columns = [
    { name: "Name", type: "text" as const },
    { name: "Amount", type: "decimal" as const },
    { name: "Joined", type: "date" as const },
    { name: "Active", type: "boolean" as const },
  ];
  const rows = [
    ["Lee, Ana", -5, "2026-03-04", true],
    ['He said "hi"\nbye', 1.5, null, false],
    ["=HYPERLINK(\"http://evil\")", 0, "2026-01-01", null],
    ["@SUM(A1)", null, null, null],
    ["علی 😀", 2, null, true],
  ];
  it("writes CSV that parses back identically, with formula protection", () => {
    const csv = toCsv(columns, rows);
    const back = parseCsvText(csv);
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    expect(back.rows[0]).toEqual(["Name", "Amount", "Joined", "Active"]);
    expect(back.rows[1]).toEqual(["Lee, Ana", "-5", "2026-03-04", "TRUE"]);
    expect(back.rows[2]![0]).toBe('He said "hi"\nbye');
    expect(back.rows[3]![0]).toBe("'=HYPERLINK(\"http://evil\")");
    expect(back.rows[4]![0]).toBe("'@SUM(A1)");
    expect(back.rows[5]![0]).toBe("علی 😀");
    expect(toCsv(columns, rows, { protectFormulas: false })).toContain('"=HYPERLINK(""http://evil"")"');
    expect(toCsv(columns, rows, { bom: true }).startsWith("﻿")).toBe(true);
    expect(protectFormula("-urgent")).toBe("'-urgent");
    expect(protectFormula("normal")).toBe("normal");
  });
  it("writes JSON records", () => {
    expect(JSON.parse(toJson(columns, rows.slice(0, 1)))).toEqual([{ Name: "Lee, Ana", Amount: -5, Joined: "2026-03-04", Active: true }]);
  });
  it("writes XLSX that reads back with types, never as formulas", async () => {
    const bytes = await toXlsx(columns, rows, "Cleaned: data/2026");
    const back = await readDataFile({ name: "out.xlsx", size: bytes.length, bytes });
    expect(back.ok).toBe(true);
    if (!back.ok) return;
    const s = back.file.sheets[0]!;
    expect(s.name).toBe("Cleaned  data 2026");
    expect(s.rows[0]).toEqual(["Name", "Amount", "Joined", "Active"]);
    expect(s.rows[1]).toEqual(["Lee, Ana", -5, "2026-03-04", true]);
    expect(s.rows[3]![0]).toBe('=HYPERLINK("http://evil")');
    expect(s.formulaCells).toBe(0);
    expect(s.rows[5]![0]).toBe("علی 😀");
    expect(safeSheetName("")).toBe("Data");
    expect(safeSheetName("x".repeat(40))).toHaveLength(31);
  });
  it("writes error reports with original file row numbers", () => {
    const csv = errorReportCsv([{ source: 0, columnId: "c1", column: "Salary", value: "=1+1", problem: "Not a number" }], 3);
    const back = parseCsvText(csv);
    expect(back.ok && back.rows[1]).toEqual(["3", "Salary", "'=1+1", "Not a number"]);
  });
});
