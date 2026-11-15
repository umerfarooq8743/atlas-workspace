import fs from "node:fs";
import path from "node:path";
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import * as XLSX from "xlsx";
import { strToU8, unzipSync, zipSync } from "fflate";
import * as legacyPdfjs from "pdfjs-dist/legacy/build/pdf.mjs";
import { parseRef } from "@/features/sheets/domain/address";
import { Engine } from "@/features/sheets/domain/formula/evaluate";
import { csvCell, exportCsv, exportPdf, exportXlsx, importFile, numFmtFromExcel, excelNumFmt, workbookFromDataset } from "@/features/sheets/domain/io";
import { createWorkbook, getCell, styleOf, type Workbook } from "@/features/sheets/domain/model";
import * as ops from "@/features/sheets/domain/ops";
import { dateToSerial, isError } from "@/features/sheets/domain/values";
import { createWorkbookDocument, workbookRepository } from "@/features/sheets/schemas/workbook";
import { setFontLoader } from "@/features/convert/domain/pdf-layout";
import { buildLines, extractPdfText, setPdfjsLoader } from "@/features/convert/domain/pdf-text";
import { DEFAULT_SHEET_PDF } from "@/features/convert/domain/sheets";
import { buildBackup, parseImport } from "@/features/documents/services/library";
import { createMemoryAdapter, openDatabase, type StorageAdapter } from "@/lib/storage/adapter";
import { __setStorageForTesting } from "@/lib/storage/database";
import { listQuarantine } from "@/lib/storage/repository";

const FONT_DIR = path.resolve("node_modules/pdfjs-dist/standard_fonts");
const font = (n: string) => new Uint8Array(fs.readFileSync(path.join(FONT_DIR, `LiberationSans-${n}.ttf`)));
beforeAll(() => {
  setPdfjsLoader(async () => legacyPdfjs as unknown as typeof import("pdfjs-dist"));
  setFontLoader(async () => ({ regular: font("Regular"), bold: font("Bold"), italic: font("Italic"), boldItalic: font("BoldItalic") }));
});

let adapter: StorageAdapter;
beforeEach(() => {
  adapter = createMemoryAdapter();
  __setStorageForTesting(adapter);
});

function build(cells: Record<string, string>, wb: Workbook = createWorkbook(), s = 0): Workbook {
  let next = wb;
  for (const [addr, text] of Object.entries(cells)) {
    const r = parseRef(addr)!;
    const res = ops.setCellInput(next, s, r.row, r.col, text);
    if (!res.wb) throw new Error(`${addr}: ${res.error}`);
    next = res.wb;
  }
  return next;
}
const at = (wb: Workbook, addr: string, s = 0) => {
  const r = parseRef(addr)!;
  return getCell(wb.sheets[s]!, r.row, r.col);
};
const value = (wb: Workbook, addr: string, s = 0) => {
  const r = parseRef(addr)!;
  return new Engine(wb).value(s, r.row, r.col);
};

function richWorkbook(): Workbook {
  let wb = build({ A1: "ID", B1: "Name", C1: "Amount", D1: "Joined", E1: "Active", F1: "Share", A2: "007", B2: "Zoë Ångström", C2: "1200.5", D2: "2026-03-04", E2: "TRUE", F2: "25%", A3: "008", B3: "علی 😀", C3: "-3", D3: "2025-12-31", E3: "FALSE", F3: "0.5", C4: "=SUM(C2:C3)", B4: "line1\nline2" });
  wb = ops.applyStyle(wb, 0, { r0: 1, c0: 2, r1: 3, c1: 2 }, { numFmt: "currency", currency: "€", decimals: 2 }).wb!;
  wb = ops.setColWidth(wb, 0, [1], 180);
  wb = ops.hideCols(wb, 0, [5], true);
  wb = ops.addSheet(wb, "Q1 Sales").wb!;
  wb = build({ A1: "Total", B1: "=Sheet1!C4*2", C1: "=ROUND(B1/3,2)" }, wb, 1);
  return wb;
}

describe("XLSX round trip", () => {
  it("keeps sheets, values, IDs, Unicode, formulas, number formats, widths and hidden columns", async () => {
    const original = richWorkbook();
    const bytes = await exportXlsx(original);
    const back = (await importFile({ name: "round.xlsx", bytes })).workbook;
    expect(back.sheets.map((s) => s.name)).toEqual(["Sheet1", "Q1 Sales"]);
    expect(at(back, "A2")?.v).toBe("007");
    expect(at(back, "B2")?.v).toBe("Zoë Ångström");
    expect(at(back, "B3")?.v).toBe("علی 😀");
    expect(at(back, "B4")?.v).toBe("line1\nline2");
    expect(at(back, "C2")?.v).toBe(1200.5);
    expect(styleOf(back, at(back, "C2"))).toMatchObject({ numFmt: "currency", currency: "€", decimals: 2 });
    expect(at(back, "D2")?.v).toBe(dateToSerial(2026, 3, 4));
    expect(styleOf(back, at(back, "D2")).numFmt).toBe("date");
    expect(at(back, "E2")?.v).toBe(true);
    expect(styleOf(back, at(back, "F2")).numFmt).toBe("percent");
    expect(at(back, "C4")?.f).toBe("SUM(C2:C3)");
    expect(value(back, "C4")).toBe(1197.5);
    expect(at(back, "B1", 1)?.f).toBe("Sheet1!C4*2");
    expect(value(back, "C1", 1)).toBe(798.33);
    expect(back.sheets[0]!.colWidths[1]).toBe(180);
    expect(back.sheets[0]!.hiddenCols).toEqual([5]);
  });

  it("writes computed results next to formulas so other apps show values", async () => {
    const bytes = await exportXlsx(richWorkbook());
    const ws = XLSX.read(bytes, { type: "array", cellFormula: true }).Sheets.Sheet1!;
    expect(ws.C4).toMatchObject({ f: "SUM(C2:C3)", v: 1197.5, t: "n" });
    const err = await exportXlsx(build({ A1: "=1/0" }));
    expect(XLSX.read(err, { type: "array" }).Sheets.Sheet1!.A1).toMatchObject({ t: "e" });
  });

  it("keeps formulas Atlas can't calculate, with the value saved in the file", async () => {
    const book = XLSX.utils.book_new();
    const ws = XLSX.utils.aoa_to_sheet([["key", "found"], ["a", 42]]);
    ws.C1 = { t: "n", v: 42, f: "VLOOKUP(\"a\",A1:B2,2,FALSE)" };
    ws.D1 = { t: "n", v: 7, f: "Table1[[#This Row],[x]]" };
    ws["!ref"] = "A1:D2";
    ws["!merges"] = [{ s: { r: 3, c: 0 }, e: { r: 3, c: 1 } }];
    XLSX.utils.book_append_sheet(book, ws, "Data");
    const res = await importFile({ name: "lookup.xlsx", bytes: new Uint8Array(XLSX.write(book, { type: "array", bookType: "xlsx" }) as ArrayBuffer) });
    expect(at(res.workbook, "C1")).toEqual({ f: 'VLOOKUP("a",A1:B2,2,FALSE)', c: 42 });
    expect(value(res.workbook, "C1")).toBe(42);
    expect(value(res.workbook, "D1")).toBe(7);
    expect(res.warnings.join(" ")).toMatch(/1 formula uses functions Toolnest can't calculate \(VLOOKUP\)/);
    expect(res.warnings.join(" ")).toMatch(/1 formula uses syntax Toolnest can't read/);
    expect(res.warnings.join(" ")).toMatch(/1 merged cell area was unmerged/);
    expect(res.warnings.join(" ")).toMatch(/styles.*not imported/);
  });

  it("maps Excel number formats both ways", () => {
    expect(numFmtFromExcel("0.00%")).toEqual({ numFmt: "percent", decimals: 2 });
    expect(numFmtFromExcel("yyyy-mm-dd")).toEqual({ numFmt: "date" });
    expect(numFmtFromExcel("m/d/yy h:mm")).toEqual({ numFmt: "datetime" });
    expect(numFmtFromExcel('"$"#,##0.00')).toMatchObject({ numFmt: "currency", currency: "$", decimals: 2 });
    expect(numFmtFromExcel("[$€-407]#,##0")).toMatchObject({ numFmt: "currency", currency: "€" });
    expect(numFmtFromExcel("#,##0.0")).toEqual({ numFmt: "number", decimals: 1, thousands: true });
    expect(numFmtFromExcel("@")).toEqual({ numFmt: "text" });
    expect(numFmtFromExcel("General")).toEqual({});
    expect(excelNumFmt({ numFmt: "currency", currency: "Rs", decimals: 0 })).toBe('"Rs "#,##0');
    expect(excelNumFmt({ numFmt: "number", decimals: 3, thousands: false })).toBe("0.000");
  });

  it("refuses ZIP bombs, oversized sheets and fake files, and reports macros", { timeout: 90_000 }, async () => {
    const files = unzipSync(await exportXlsx(build({ A1: "x" })));
    files["xl/vbaProject.bin"] = strToU8("Sub AutoOpen()");
    const macro = await importFile({ name: "m.xlsx", bytes: zipSync(files) });
    expect(macro.warnings[0]).toMatch(/macros.*never run/);
    files["xl/media/huge.bin"] = new Uint8Array(160 * 1024 * 1024);
    await expect(importFile({ name: "bomb.xlsx", bytes: zipSync(files, { level: 9 }) })).rejects.toThrow(/ZIP bomb/);
    // Only the last row needs to exist for the sheet to be too tall.
    const tall = XLSX.utils.book_new();
    const tallSheet = XLSX.utils.aoa_to_sheet([["first"]]);
    tallSheet.A100002 = { t: "s", v: "last" };
    tallSheet["!ref"] = "A1:A100002";
    XLSX.utils.book_append_sheet(tall, tallSheet, "Tall");
    await expect(importFile({ name: "tall.xlsx", bytes: new Uint8Array(XLSX.write(tall, { type: "array", bookType: "xlsx" }) as ArrayBuffer) })).rejects.toThrow(/more than 100,000 rows/);
    await expect(importFile({ name: "fake.xlsx", bytes: strToU8("%PDF-1.7") })).rejects.toThrow();
    await expect(importFile({ name: "empty.csv", bytes: new Uint8Array() })).rejects.toThrow(/empty/);
  });
});

describe("CSV round trip", () => {
  it("exports computed values with formula-injection protection and re-imports them", async () => {
    let wb = richWorkbook();
    wb = build({ A6: "=cmd|' /C calc'!A0".replace(/^/, "'"), B6: "-urgent" }, wb);
    const csv = exportCsv(wb, 0);
    expect(csv.startsWith("﻿")).toBe(true);
    expect(csv).toContain(`"line1\nline2"`);
    expect(csv).toContain("'=cmd|' /C calc'!A0");
    expect(csv).toContain(",'-urgent");
    expect(csv).toContain("1197.5");
    expect(csv).toContain("2026-03-04");
    const back = (await importFile({ name: "people.csv", bytes: new TextEncoder().encode(csv.replace(/^﻿/, "")) })).workbook;
    expect(at(back, "A2")?.v).toBe("007");
    expect(at(back, "B3")?.v).toBe("علی 😀");
    expect(at(back, "C4")?.v).toBe(1197.5);
    expect(at(back, "D2")?.v).toBe(dateToSerial(2026, 3, 4));
    // A formula-looking value from a file is never a formula.
    expect(at(back, "A6")).toEqual({ v: "'=cmd|' /C calc'!A0" });
  });

  it("imports values from CSV as text when they start with = or '", () => {
    expect(csvCell("=1+1")).toEqual({ cell: { v: "=1+1" } });
    expect(csvCell("'007")).toEqual({ cell: { v: "'007" } });
    expect(csvCell("42").cell).toEqual({ v: 42 });
  });
});

describe("PDF export", () => {
  it("prints what is shown: formatted values, hidden columns and filtered rows left out", async () => {
    let wb = richWorkbook();
    wb = ops.setFilter(wb, 0, { r0: 0, c0: 0, r1: 3, c1: 5 });
    wb = ops.setFilterRule(wb, 0, 0, { kind: "values", values: ["007"] });
    const res = await exportPdf(wb, [0], DEFAULT_SHEET_PDF);
    const text = (await extractPdfText({ name: "x.pdf", bytes: res.bytes })).pages.flatMap((p) => buildLines(p.items).map((l) => l.text)).join("\n");
    expect(text).toContain("Zoë Ångström");
    expect(text).toContain("€1,200.50");
    expect(text).not.toContain("008");
    expect(text).not.toContain("Share");
  });
});

describe("datasets from Smart Data Import", () => {
  it("become workbooks with a header row and real dates", () => {
    const wb = workbookFromDataset({ title: "Staff", columns: [{ name: "ID", type: "text" }, { name: "Joined", type: "date" }, { name: "Salary", type: "integer" }], rows: [["0001", "2024-01-15", 52000], ["0002", null, 88000]] });
    expect(at(wb, "A1")?.v).toBe("ID");
    expect(styleOf(wb, at(wb, "A1")).bold).toBe(true);
    expect(at(wb, "A2")?.v).toBe("0001");
    expect(at(wb, "B2")?.v).toBe(dateToSerial(2024, 1, 15));
    expect(styleOf(wb, at(wb, "B2")).numFmt).toBe("date");
    expect(at(wb, "B3")).toBeUndefined();
    expect(wb.sheets[0]!.frozenRows).toBe(1);
  });
});

describe("workbook storage", () => {
  it("saves, reloads and validates workbooks", async () => {
    const doc = await workbookRepository.create(createWorkbookDocument("Budget", richWorkbook()));
    const back = await workbookRepository.getOrThrow(doc.id);
    expect(back.workbook).toEqual(doc.workbook);
    expect(value(back.workbook, "C4")).toBe(1197.5);
    const bad = { ...doc, workbook: { ...doc.workbook, sheets: [{ ...doc.workbook.sheets[0]!, cells: { 0: { 0: { v: "x", f: "1" } } } }] } };
    await expect(workbookRepository.save(bad)).rejects.toThrow(/both a value and a formula/);
  });

  it("moves corrupt stored workbooks to recovery instead of losing them", async () => {
    await adapter.put("workbooks", { id: "w1", kind: "workbook", schemaVersion: 1, title: "Broken", createdAt: 1, updatedAt: 1, workbook: { sheets: [], styles: [{}], activeSheet: 0 } });
    await adapter.put("workbooks", { id: "w2", kind: "workbook", schemaVersion: 1, title: "Bad style", createdAt: 1, updatedAt: 1, workbook: { ...createWorkbook(), sheets: [{ ...createWorkbook().sheets[0]!, cells: { 0: { 0: { v: 1, s: 9 } } } }] } });
    expect(await workbookRepository.list()).toEqual([]);
    const q = await listQuarantine(async () => adapter);
    expect(q.map((x) => x.originalId).sort()).toEqual(["w1", "w2"]);
    expect(q.find((x) => x.originalId === "w2")!.reason).toMatch(/missing style/);
  });

  it("includes workbooks in backups, and old backups without them still import", async () => {
    await workbookRepository.create(createWorkbookDocument("Budget", richWorkbook()));
    const backup = await buildBackup();
    expect(backup.documents.workbooks).toHaveLength(1);
    const parsed = parseImport(JSON.stringify(backup), "backup.json");
    expect(parsed.workbooks).toHaveLength(1);
    expect(parsed.invalid).toEqual([]);
    const old = parseImport(JSON.stringify({ format: "atlas-workspace-backup", version: 1, documents: { resumes: [], notes: [], banners: [], snippets: [] }, assets: [] }), "old.json");
    expect(old.workbooks).toEqual([]);
    expect(old.invalid).toEqual([]);
  });

  it("upgrades the IndexedDB database from v2 to v3 without touching existing data", async () => {
    const name = `upgrade-test-${Math.random()}`;
    // A database created by the previous release: version 2, without the "workbooks" store.
    const v2 = await new Promise<IDBDatabase>((resolve, reject) => {
      const req = indexedDB.open(name, 2);
      req.onupgradeneeded = () => {
        for (const store of ["resumes", "notes", "banners", "snippets", "assets", "quarantine", "datasets"]) req.result.createObjectStore(store, { keyPath: "id" });
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
    await new Promise<void>((resolve, reject) => {
      const tx = v2.transaction("datasets", "readwrite");
      tx.objectStore("datasets").put({ id: "d1", title: "kept" });
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    expect(v2.objectStoreNames.contains("workbooks")).toBe(false);
    v2.close();
    const v3 = await openDatabase(indexedDB, name, 3);
    expect(v3.objectStoreNames.contains("workbooks")).toBe(true);
    const kept = await new Promise((resolve) => {
      const req = v3.transaction("datasets").objectStore("datasets").get("d1");
      req.onsuccess = () => resolve(req.result);
    });
    expect(kept).toEqual({ id: "d1", title: "kept" });
    v3.close();
  });

  it("errors stay errors after a round trip, not numbers", async () => {
    const wb = build({ A1: "=1/0", B1: "=A1+1" });
    const back = (await importFile({ name: "e.xlsx", bytes: await exportXlsx(wb) })).workbook;
    expect(isError(value(back, "B1"))).toBe(true);
  });
});
