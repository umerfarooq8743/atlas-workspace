import { describe, expect, it } from "vitest";
import { parseRange, parseRef } from "@/features/sheets/domain/address";
import { Engine } from "@/features/sheets/domain/formula/evaluate";
import { createWorkbook, getCell, internStyle, styleOf, usedRange, validateSheetName, withCell, type Cell, type Workbook } from "@/features/sheets/domain/model";
import * as ops from "@/features/sheets/domain/ops";
import { dateToSerial, displayValue, editText, fixed, formatGeneral, parseInput, parsePlainNumber, valueText } from "@/features/sheets/domain/values";

function wbWith(cells: Record<string, string>, sheetName = "Sheet1"): Workbook {
  let wb = createWorkbook();
  wb = { ...wb, sheets: [{ ...wb.sheets[0]!, name: sheetName }] };
  for (const [addr, text] of Object.entries(cells)) {
    const ref = parseRef(addr)!;
    const res = ops.setCellInput(wb, 0, ref.row, ref.col, text);
    if (!res.wb) throw new Error(res.error);
    wb = res.wb;
  }
  return wb;
}

const cell = (wb: Workbook, addr: string, s = 0): Cell | undefined => {
  const r = parseRef(addr)!;
  return getCell(wb.sheets[s]!, r.row, r.col);
};
const val = (wb: Workbook, addr: string, s = 0) => {
  const r = parseRef(addr)!;
  return new Engine(wb).value(s, r.row, r.col);
};
const range = (t: string) => parseRange(t)!;

describe("typing values", () => {
  it("keeps identifiers, phone and long numbers as text", () => {
    expect(parseInput("007").cell).toEqual({ v: "007" });
    expect(parseInput("01234").cell).toEqual({ v: "01234" });
    expect(parseInput("+923001234567").cell).toEqual({ v: "+923001234567" });
    expect(parseInput("4111111111111111").cell).toEqual({ v: "4111111111111111" });
    expect(parseInput("1,234.5").cell).toEqual({ v: 1234.5 });
    expect(parseInput("0.5").cell).toEqual({ v: 0.5 });
    expect(parseInput("-3e2").cell).toEqual({ v: -300 });
    expect(parsePlainNumber("12,34")).toBeNull();
  });
  it("recognises percentages, currency, booleans and ISO dates only", () => {
    expect(parseInput("12.5%")).toEqual({ cell: { v: 0.125 }, numFmt: "percent" });
    expect(parseInput("$1,200")).toEqual({ cell: { v: 1200 }, numFmt: "currency", currency: "$" });
    expect(parseInput("Rs 500")).toEqual({ cell: { v: 500 }, numFmt: "currency", currency: "Rs" });
    expect(parseInput("true").cell).toEqual({ v: true });
    expect(parseInput("2026-03-04")).toEqual({ cell: { v: dateToSerial(2026, 3, 4) }, numFmt: "date" });
    expect(parseInput("2026-02-30").cell).toEqual({ v: "2026-02-30" });
    expect(parseInput("03/04/2026").cell).toEqual({ v: "03/04/2026" });
  });
  it("handles formulas, forced text and Text-formatted cells", () => {
    expect(parseInput("=A1+1").cell).toEqual({ f: "A1+1" });
    expect(parseInput("'=not a formula").cell).toEqual({ v: "=not a formula" });
    expect(parseInput("42", true).cell).toEqual({ v: "42" });
    expect(parseInput(" 42").cell).toEqual({ v: " 42" });
    expect(parseInput("=").cell).toEqual({ v: "=" });
  });
  it("shows text that looks like a number with an apostrophe when editing, so it round-trips", () => {
    expect(editText({ v: "123" })).toBe("'123");
    expect(editText({ v: "007" })).toBe("007");
    expect(editText({ v: "=x" })).toBe("'=x");
    expect(editText({ v: 0.125 }, { numFmt: "percent" })).toBe("12.5%");
    expect(editText({ v: dateToSerial(2026, 1, 2) }, { numFmt: "date" })).toBe("2026-01-02");
    expect(editText({ f: "SUM(A1:A2)" })).toBe("=SUM(A1:A2)");
  });
});

describe("number formats", () => {
  it("formats numbers, currency, percent and dates", () => {
    expect(displayValue(1234.5, { numFmt: "number" })).toBe("1,234.50");
    expect(displayValue(1234.5, { numFmt: "number", decimals: 0, thousands: false })).toBe("1235");
    expect(displayValue(-5, { numFmt: "currency" })).toBe("-$5.00");
    expect(displayValue(5, { numFmt: "currency", currency: "Rs" })).toBe("Rs 5.00");
    expect(displayValue(0.256, { numFmt: "percent", decimals: 1 })).toBe("25.6%");
    expect(displayValue(dateToSerial(2026, 12, 31), { numFmt: "date" })).toBe("2026-12-31");
    expect(displayValue(dateToSerial(2026, 1, 2, 9, 30), { numFmt: "datetime" })).toBe("2026-01-02 09:30");
    expect(displayValue(-1, { numFmt: "date" })).toBe("-1");
    expect(fixed(1.005, 2, false)).toBe("1.01");
    expect(fixed(-0.001, 2, false)).toBe("0.00");
  });
  it("uses a general format without float noise", () => {
    expect(formatGeneral(0.1 + 0.2)).toBe("0.3");
    expect(formatGeneral(1 / 3)).toBe("0.3333333333");
    expect(formatGeneral(123456789012)).toBe("1.23457E+11");
    expect(formatGeneral(0)).toBe("0");
    expect(valueText(0.1 + 0.2)).toBe("0.3");
    expect(valueText({ error: "#REF!" })).toBe("#REF!");
  });
});

describe("editing cells", () => {
  it("rejects formulas that can't be parsed instead of saving them", () => {
    const res = ops.setCellInput(createWorkbook(), 0, 0, 0, "=SUM(A1");
    expect(res.error).toMatch(/can't be read.*apostrophe/);
  });
  it("applies implied formats and keeps existing ones", () => {
    let wb = wbWith({ A1: "15%" });
    expect(styleOf(wb, cell(wb, "A1")).numFmt).toBe("percent");
    wb = ops.setCellInput(wb, 0, 0, 0, "0.3").wb!;
    expect(cell(wb, "A1")?.v).toBe(0.3);
    expect(styleOf(wb, cell(wb, "A1")).numFmt).toBe("percent");
  });
  it("respects Text-formatted cells", () => {
    let wb = createWorkbook();
    wb = ops.applyStyle(wb, 0, range("A1"), { numFmt: "text" }).wb!;
    wb = ops.setCellInput(wb, 0, 0, 0, "00123").wb!;
    wb = ops.setCellInput(wb, 0, 0, 0, "123").wb!;
    expect(cell(wb, "A1")?.v).toBe("123");
  });
  it("enforces the cell length and size limits", () => {
    expect(ops.setCellInput(createWorkbook(), 0, 0, 0, "x".repeat(40_000)).error).toMatch(/32,767/);
    expect(ops.setCellInput(createWorkbook(), 0, 100_000, 0, "x").error).toMatch(/100,000 rows/);
  });
  it("never mutates the input workbook", () => {
    const wb = wbWith({ A1: "1" });
    const frozen = JSON.stringify(wb);
    ops.setCellInput(wb, 0, 0, 0, "2");
    ops.insertRows(wb, 0, 0, 2);
    ops.applyStyle(wb, 0, range("A1:B2"), { bold: true });
    expect(JSON.stringify(wb)).toBe(frozen);
  });
  it("clears contents, formats or both", () => {
    let wb = wbWith({ A1: "1", B1: "2" });
    wb = ops.applyStyle(wb, 0, range("A1:B1"), { bold: true }).wb!;
    const contents = ops.clearRange(wb, 0, range("A1"), "contents");
    expect(cell(contents, "A1")).toEqual({ s: cell(wb, "A1")!.s });
    expect(cell(ops.clearRange(wb, 0, range("A1"), "formats"), "A1")).toEqual({ v: 1 });
    expect(cell(ops.clearRange(wb, 0, range("A:B".replace("A:B", "A1:B1")), "all"), "B1")).toBeUndefined();
  });
});

describe("styles", () => {
  it("interns identical styles once", () => {
    let wb = createWorkbook();
    const a = internStyle(wb, { bold: true, color: "#ff0000" });
    wb = a.wb;
    const b = internStyle(wb, { color: "#ff0000", bold: true, italic: false });
    expect(b.index).toBe(a.index);
    expect(b.wb.styles).toHaveLength(2);
    expect(internStyle(wb, { numFmt: "general" }).index).toBe(0);
  });
  it("formats a whole range and refuses absurdly large ones", () => {
    let wb = wbWith({ A1: "x" });
    wb = ops.applyStyle(wb, 0, range("A1:C3"), { fill: "#ffff00", bold: true }).wb!;
    expect(styleOf(wb, cell(wb, "C3"))).toEqual({ bold: true, fill: "#ffff00" });
    expect(cell(wb, "A1")?.v).toBe("x");
    wb = ops.applyStyle(wb, 0, range("A1"), { bold: false }).wb!;
    expect(styleOf(wb, cell(wb, "A1"))).toEqual({ fill: "#ffff00" });
    const big = { ...wb, sheets: [{ ...wb.sheets[0]!, rowCount: 100_000, colCount: 26 }] };
    expect(ops.applyStyle(big, 0, range("A1:Z100000"), { bold: true }).error).toMatch(/200,000/);
  });
});

describe("copy, paste and fill", () => {
  it("shifts relative references and keeps absolute ones", () => {
    expect(ops.shiftFormula("A1+$B$1+$C2+D$3", 2, 1)).toBe("B3+$B$1+$C4+E$3");
    expect(ops.shiftFormula("SUM(A1:A3)", 1, 0)).toBe("SUM(A2:A4)");
    expect(ops.shiftFormula("SUM(A:A)", 5, 1)).toBe("SUM(B:B)");
    expect(ops.shiftFormula("A1", -1, 0)).toBe("#REF!");
    expect(ops.shiftFormula("Sheet2!A1", 1, 0)).toBe("Sheet2!A2");
  });
  it("fills down formulas and values", () => {
    let wb = wbWith({ A1: "1", A2: "2", A3: "3", B1: "=A1*10" });
    wb = ops.fillDown(wb, 0, range("B1:B3")).wb!;
    expect(cell(wb, "B3")?.f).toBe("A3*10");
    expect(val(wb, "B3")).toBe(30);
    wb = ops.fillRight(wb, 0, range("A1:C1")).wb!;
    expect(cell(wb, "C1")?.v).toBe(1);
  });
  it("pastes copied cells with styles, or values only", () => {
    let wb = wbWith({ A1: "2", B1: "=A1*2" });
    wb = ops.applyStyle(wb, 0, range("B1"), { italic: true }).wb!;
    const clip = ops.copyRange(wb, 0, range("A1:B1"));
    const pasted = ops.pasteClip(wb, 0, 4, 2, clip).wb!;
    expect(cell(pasted, "D5")?.f).toBe("C5*2");
    expect(styleOf(pasted, cell(pasted, "D5")).italic).toBe(true);
    const values = ops.pasteClip(wb, 0, 4, 2, clip, { valuesOnly: true, engine: new Engine(wb), sourceSheet: 0 }).wb!;
    expect(cell(values, "D5")).toMatchObject({ v: 4 });
    expect(cell(values, "D5")?.f).toBeUndefined();
  });
  it("parses tab-separated clipboard text from spreadsheets", () => {
    expect(ops.parseTsv("a\tb\n1\t2\n")).toEqual([["a", "b"], ["1", "2"]]);
    expect(ops.parseTsv('"multi\nline"\t"say ""hi"""\r\nx\t')).toEqual([["multi\nline", 'say "hi"'], ["x", ""]]);
    expect(ops.parseTsv("")).toEqual([[""]]);
    expect(ops.parseTsv('"unclosed\tx')).toEqual([['"unclosed\tx']]);
  });
  it("pastes text, keeping IDs as text and unreadable formulas as text", () => {
    const res = ops.pasteText(createWorkbook(), 0, 0, 0, [["ID", "Amount", "Bad"], ["007", "1,500", "=SUM("]]);
    expect(res.note).toMatch(/1 value was kept as text/);
    expect(cell(res.wb!, "A2")?.v).toBe("007");
    expect(cell(res.wb!, "B2")?.v).toBe(1500);
    expect(cell(res.wb!, "C2")?.v).toBe("=SUM(");
  });
});

describe("rows and columns", () => {
  const base = () => wbWith({ A1: "1", A2: "2", A3: "3", A4: "=SUM(A1:A3)", B1: "=A3*2", C1: "=$A$2" });

  it("inserting rows moves cells and updates formulas", () => {
    const wb = ops.insertRows(base(), 0, 1, 2).wb!;
    expect(cell(wb, "A4")?.v).toBe(2);
    expect(cell(wb, "A6")?.f).toBe("SUM(A1:A5)");
    expect(cell(wb, "B1")?.f).toBe("A5*2");
    expect(cell(wb, "C1")?.f).toBe("$A$4");
    expect(val(wb, "A6")).toBe(6);
  });
  it("deleting rows shrinks ranges and turns lost references into #REF!", () => {
    const wb = ops.deleteRows(base(), 0, 2, 1).wb!;
    expect(cell(wb, "A3")?.f).toBe("SUM(A1:A2)");
    expect(cell(wb, "B1")?.f).toBe("#REF!*2");
    expect(val(wb, "A3")).toBe(3);
    const all = ops.deleteRows(base(), 0, 0, 3).wb!;
    expect(cell(all, "A1")?.f).toBe("SUM(#REF!)");
  });
  it("inserting and deleting columns updates formulas on other sheets", () => {
    let wb = wbWith({ A1: "1", B1: "2", C1: "=A1+B1" });
    wb = ops.addSheet(wb, "Other").wb!;
    wb = ops.setCellInput(wb, 1, 0, 0, "=Sheet1!B1+Sheet1!C1").wb!;
    wb = ops.insertCols(wb, 0, 1).wb!;
    expect(cell(wb, "D1")?.f).toBe("A1+C1");
    expect(cell(wb, "A1", 1)?.f).toBe("Sheet1!C1+Sheet1!D1");
    wb = ops.deleteCols(wb, 0, 2).wb!;
    expect(cell(wb, "A1", 1)?.f).toBe("#REF!+Sheet1!C1");
  });
  it("moves widths, hidden columns, frozen panes, filters and charts", () => {
    let wb = base();
    wb = ops.setColWidth(wb, 0, [2], 180);
    wb = ops.hideCols(wb, 0, [3], true);
    wb = ops.setFilter(wb, 0, range("A1:C3"));
    wb = { ...wb, sheets: [{ ...wb.sheets[0]!, charts: [{ id: "c", type: "bar", range: "A1:B3", title: "t" }] }] };
    wb = ops.insertCols(wb, 0, 0).wb!;
    const s = wb.sheets[0]!;
    expect(s.colWidths).toEqual({ 3: 180 });
    expect(s.hiddenCols).toEqual([4]);
    expect(s.filter?.range).toEqual(range("B1:D3"));
    expect(s.charts[0]!.range).toBe("B1:C3");
    const del = ops.deleteCols(wb, 0, 1, 2).wb!;
    expect(del.sheets[0]!.charts).toEqual([]);
  });
});

describe("sheets", () => {
  it("validates names", () => {
    const wb = createWorkbook();
    expect(validateSheetName(wb, "")).toMatch(/Enter/);
    expect(validateSheetName(wb, "a/b")).toMatch(/can't contain/);
    expect(validateSheetName(wb, "x".repeat(32))).toMatch(/31/);
    expect(validateSheetName(wb, "sheet1")).toMatch(/already exists/);
    expect(validateSheetName(wb, "Sheet1", 0)).toBeNull();
  });
  it("renaming updates references; deleting turns them into #REF!", () => {
    let wb = wbWith({ A1: "5" });
    wb = ops.addSheet(wb).wb!;
    wb = ops.setCellInput(wb, 1, 0, 0, "=Sheet1!A1*2").wb!;
    wb = ops.renameSheet(wb, 0, "Q1 Data").wb!;
    expect(cell(wb, "A1", 1)?.f).toBe("'Q1 Data'!A1*2");
    expect(val(wb, "A1", 1)).toBe(10);
    expect(ops.renameSheet(wb, 1, "q1 data").error).toMatch(/already exists/);
    const deleted = ops.deleteSheet(wb, 0).wb!;
    expect(deleted.sheets).toHaveLength(1);
    expect(cell(deleted, "A1", 0)?.f).toBe("#REF!*2");
    expect(ops.deleteSheet(deleted, 0).error).toMatch(/at least one/);
  });
  it("duplicates and reorders sheets", () => {
    let wb = wbWith({ A1: "x" });
    wb = ops.duplicateSheet(wb, 0).wb!;
    expect(wb.sheets.map((s) => s.name)).toEqual(["Sheet1", "Sheet1 copy"]);
    expect(wb.sheets[1]!.id).not.toBe(wb.sheets[0]!.id);
    expect(cell(wb, "A1", 1)?.v).toBe("x");
    wb = ops.moveSheet(wb, 1, 0);
    expect(wb.sheets.map((s) => s.name)).toEqual(["Sheet1 copy", "Sheet1"]);
    expect(wb.activeSheet).toBe(0);
  });
});

describe("sort and filter", () => {
  const data = () => wbWith({ A1: "Name", B1: "Score", A2: "Cara", B2: "30", A3: "ana", B3: "", A4: "Bob", B4: "10", A5: "Dan", B5: "x", C2: "=B2*2" });

  it("sorts rows by a column with blanks last and formulas shifted", () => {
    const asc = ops.sortRange(data(), 0, range("A1:C5"), 1, true, true);
    expect([2, 3, 4, 5].map((r) => cell(asc, `A${r}`)?.v)).toEqual(["Bob", "Cara", "Dan", "ana"]);
    expect(cell(asc, "C3")?.f).toBe("B3*2");
    expect(val(asc, "C3")).toBe(60);
    const byName = ops.sortRange(data(), 0, range("A1:B5"), 0, false, true);
    expect([2, 3, 4, 5].map((r) => cell(byName, `A${r}`)?.v)).toEqual(["Dan", "Cara", "Bob", "ana"]);
    expect(cell(byName, "A1")?.v).toBe("Name");
  });
  it("filters by values, blanks and type", () => {
    let wb = ops.setFilter(data(), 0, range("A1:B5"));
    const hidden = (w: Workbook) => [...ops.filteredRows(w, 0, new Engine(w))].sort();
    expect(hidden(wb)).toEqual([]);
    wb = ops.setFilterRule(wb, 0, 1, { kind: "type", type: "number" });
    expect(hidden(wb)).toEqual([2, 4]);
    wb = ops.setFilterRule(wb, 0, 1, { kind: "blank" });
    expect(hidden(wb)).toEqual([1, 3, 4]);
    wb = ops.setFilterRule(wb, 0, 1, { kind: "nonblank" });
    wb = ops.setFilterRule(wb, 0, 0, { kind: "values", values: ["Bob", "Dan"] });
    expect(hidden(wb)).toEqual([1, 2]);
    expect(ops.filterValues(wb, 0, 0, new Engine(wb)).values).toEqual(["ana", "Bob", "Cara", "Dan"]);
    wb = ops.setFilterRule(wb, 0, 0, null);
    wb = ops.setFilterRule(wb, 0, 1, null);
    expect(hidden(wb)).toEqual([]);
    expect(ops.setFilter(wb, 0, null).sheets[0]!.filter).toBeNull();
  });
});

describe("find, replace and go to", () => {
  const opts = { matchCase: false, wholeCell: false, inFormulas: false, allSheets: true };
  it("finds in values and formulas across sheets", () => {
    let wb = wbWith({ A1: "Apple pie", A2: "=\"apple\"&\"s\"", A3: "pineapple" });
    wb = ops.addSheet(wb).wb!;
    wb = ops.setCellInput(wb, 1, 4, 4, "APPLE").wb!;
    const e = new Engine(wb);
    expect(ops.findAll(wb, 0, "apple", opts, e).map((m) => `${m.sheet}:${m.row}:${m.col}`)).toEqual(["0:0:0", "0:1:0", "0:2:0", "1:4:4"]);
    expect(ops.findAll(wb, 0, "apple", { ...opts, matchCase: true, allSheets: false }, e)).toHaveLength(2);
    expect(ops.findAll(wb, 0, "apple", { ...opts, wholeCell: true }, e)).toHaveLength(1);
    expect(ops.findAll(wb, 0, "&", { ...opts, inFormulas: true }, e)).toHaveLength(1);
  });
  it("replaces in text cells only unless asked, never breaking formulas", () => {
    const wb = wbWith({ A1: "cat", A2: "concat", A3: "=\"cat\"", A4: "5" });
    const res = ops.replaceAll(wb, 0, "cat", "dog", opts);
    expect(res.count).toBe(2);
    expect(cell(res.wb, "A2")?.v).toBe("condog");
    expect(cell(res.wb, "A3")?.f).toBe('"cat"');
    const f = ops.replaceAll(wb, 0, "cat", "dog", { ...opts, inFormulas: true });
    expect(cell(f.wb, "A3")?.f).toBe('"dog"');
    const broken = ops.replaceAll(wbWith({ A1: "=SUM(A2)" }), 0, ")", "", { ...opts, inFormulas: true });
    expect(broken).toMatchObject({ count: 0, skipped: 1 });
  });
  it("parses go-to targets", () => {
    let wb = createWorkbook();
    wb = ops.addSheet(wb, "Q1 Sales").wb!;
    expect(ops.parseGoTo(wb, 0, "b12")).toEqual({ sheet: 0, range: range("B12") });
    expect(ops.parseGoTo(wb, 0, "'Q1 Sales'!C3:D9")).toEqual({ sheet: 1, range: range("C3:D9") });
    expect(ops.parseGoTo(wb, 0, "Nope!A1")).toBeNull();
    expect(ops.parseGoTo(wb, 0, "hello")).toBeNull();
  });
});

describe("model helpers", () => {
  it("finds the used range and drops empty cells", () => {
    let wb = wbWith({ B2: "x", D5: "y" });
    expect(usedRange(wb.sheets[0]!)).toEqual(range("B2:D5"));
    wb = { ...wb, sheets: [withCell(wb.sheets[0]!, 1, 1, {})] };
    expect(wb.sheets[0]!.cells[1]).toBeUndefined();
  });
});
