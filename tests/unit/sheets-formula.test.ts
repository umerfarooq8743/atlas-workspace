import { describe, expect, it } from "vitest";
import { colIndex, colName, parseRange, parseRef, quoteSheetName, rangeName } from "@/features/sheets/domain/address";
import { Engine, compareValues, makeCriteria, SUPPORTED_FUNCTIONS, unsupportedFunctions } from "@/features/sheets/domain/formula/evaluate";
import { FormulaSyntaxError, parseFormula, printFormula } from "@/features/sheets/domain/formula/parser";
import { createSheet, createWorkbook, withCell, type Cell, type Workbook } from "@/features/sheets/domain/model";
import { dateToSerial, isError, type Value } from "@/features/sheets/domain/values";

/** Builds a workbook from { "A1": 5, "B1": "=A1*2" } maps per sheet. */
function book(sheets: Record<string, Record<string, string | number | boolean>>): Workbook {
  const wb = createWorkbook();
  wb.sheets = Object.entries(sheets).map(([name, cells]) => {
    let s = createSheet(name);
    for (const [addr, raw] of Object.entries(cells)) {
      const ref = parseRef(addr)!;
      const cell: Cell = typeof raw === "string" && raw.startsWith("=") ? { f: raw.slice(1) } : { v: raw };
      s = withCell(s, ref.row, ref.col, cell);
    }
    return s;
  });
  return wb;
}

function calc(cells: Record<string, string | number | boolean>, formula: string, extra: Record<string, Record<string, string | number | boolean>> = {}): Value {
  const wb = book({ Sheet1: { ...cells, Z100: `=${formula}` }, ...extra });
  return new Engine(wb, { now: () => dateToSerial(2026, 10, 31, 12) }).value(0, 99, 25);
}

const errorOf = (v: Value) => (isError(v) ? v.error : null);

describe("addresses", () => {
  it("converts column letters both ways", () => {
    expect([0, 25, 26, 701, 702, 16383].map(colName)).toEqual(["A", "Z", "AA", "ZZ", "AAA", "XFD"]);
    expect(["A", "z", "AA", "XFD"].map(colIndex)).toEqual([0, 25, 26, 16383]);
    expect(colIndex("XFE")).toBe(-1);
    expect(colIndex("A1")).toBe(-1);
  });
  it("parses references and ranges", () => {
    expect(parseRef("$B$3")).toEqual({ row: 2, col: 1, absCol: true, absRow: true });
    expect(parseRef("b3")).toEqual({ row: 2, col: 1, absCol: false, absRow: false });
    expect(parseRef("A0")).toBeNull();
    expect(parseRange("C3:A1")).toEqual({ r0: 0, c0: 0, r1: 2, c1: 2 });
    expect(rangeName({ r0: 0, c0: 0, r1: 0, c1: 0 })).toBe("A1");
    expect(quoteSheetName("Sheet1")).toBe("Sheet1");
    expect(quoteSheetName("Q1 Sales")).toBe("'Q1 Sales'");
    expect(quoteSheetName("Bob's")).toBe("'Bob''s'");
    expect(quoteSheetName("AB12")).toBe("'AB12'");
  });
});

describe("parser", () => {
  it("round-trips formulas through the AST", () => {
    for (const f of ["SUM(A1:B2)*2", "IF(A1>=10,\"big\",\"small\")", "-2^2", "'My Sheet'!$A$1+Sheet2!B2", "SUM(A:A)", "A1&\" \"&B1", "50%", "ROUND(1.005,2)", "#REF!+1"]) {
      expect(printFormula(parseFormula(f))).toBe(f);
    }
  });
  it("normalises function names and accepts semicolons", () => {
    expect(printFormula(parseFormula("sum(a1; 2)"))).toBe("SUM(A1,2)");
  });
  it("rejects malformed formulas with a clear error", () => {
    for (const f of ["SUM(A1", "1+", "\"open", "A1 B1", "(1))", "Sheet1!", "'x'1", "#BOGUS!", "1 $ 2"]) {
      expect(() => parseFormula(f), f).toThrow(FormulaSyntaxError);
    }
    expect(() => parseFormula("(".repeat(200) + "1" + ")".repeat(200))).toThrow(/nested too deeply/);
    expect(() => parseFormula("1+".repeat(5000) + "1")).toThrow(/at most/);
  });
});

describe("arithmetic and operators", () => {
  const cases: Array<[string, Value]> = [
    ["1+2*3", 7],
    ["(1+2)*3", 9],
    ["2^3^2", 64],
    ["-2^2", 4],
    ["10/4", 2.5],
    ["7-10", -3],
    ["50%", 0.5],
    ["200*10%", 20],
    ["\"a\"&\"b\"&1", "ab1"],
    ["1=1", true],
    ["\"abc\"=\"ABC\"", true],
    ["2<>3", true],
    ["\"b\">\"a\"", true],
    ["1<\"a\"", true],
    ["\"z\"<TRUE", true],
    ["0.1+0.2=0.3", false],
    ["ROUND(0.1+0.2,10)=0.3", true],
    ["\"3\"+4", 7],
    ["TRUE+1", 2],
  ];
  for (const [f, expected] of cases) it(`=${f}`, () => expect(calc({}, f)).toBe(expected));

  it("returns spreadsheet errors", () => {
    expect(errorOf(calc({}, "1/0"))).toBe("#DIV/0!");
    expect(errorOf(calc({}, "\"x\"+1"))).toBe("#VALUE!");
    expect(errorOf(calc({}, "FOO(1)"))).toBe("#NAME?");
    expect(errorOf(calc({}, "foo"))).toBe("#NAME?");
    expect(errorOf(calc({}, "Nope!A1"))).toBe("#REF!");
    expect(errorOf(calc({}, "#REF!+1"))).toBe("#REF!");
    expect(errorOf(calc({}, "(-8)^0.5"))).toBe("#NUM!");
    expect(errorOf(calc({}, "10^400"))).toBe("#NUM!");
    expect(errorOf(calc({}, "SUM(1,"))).toBe("#NAME?"); // unreadable formula
  });
});

describe("references", () => {
  it("treats blank cells as 0 or empty text", () => {
    expect(calc({ A1: 5 }, "A1+B1")).toBe(5);
    expect(calc({}, "A1&\"x\"")).toBe("x");
    expect(calc({}, "A1")).toBe(0);
    expect(calc({}, "A1=0")).toBe(true);
    expect(calc({}, "A1=\"\"")).toBe(true);
  });
  it("follows chains, other sheets and quoted sheet names", () => {
    expect(calc({ A1: 2, A2: "=A1*10", A3: "=A2+1" }, "A3")).toBe(21);
    expect(calc({}, "'Q1 Sales'!B2*2", { "Q1 Sales": { B2: 21 } })).toBe(42);
    expect(calc({}, "q1_data!A1", { Q1_Data: { A1: "case-insensitive" } })).toBe("case-insensitive");
  });
  it("detects circular references, direct and indirect", () => {
    const wb = book({ Sheet1: { A1: "=A1+1", B1: "=C1", C1: "=B1", D1: "=SUM(D1:D2)", E1: "=B1+1" } });
    const e = new Engine(wb);
    for (const col of [0, 1, 2, 3, 4]) expect(errorOf(e.value(0, 0, col))).toBe("#CIRC!");
  });
  it("shows a bare multi-cell range as an error, not a guess", () => {
    expect(errorOf(calc({ A1: 1, A2: 2 }, "A1:A2"))).toBe("#VALUE!");
    expect(calc({ A1: 7 }, "A1:A1")).toBe(7);
  });
});

describe("functions", () => {
  const data = { A1: 10, A2: 20, A3: "text", A4: true, A6: 30, B1: "x", B2: "", C1: "apple", C2: "banana", C3: "apricot", D1: 1, D2: 2, D3: 3 };
  const cases: Array<[string, Value]> = [
    ["SUM(A1:A6)", 60],
    ["SUM(A1:A6,5,\"5\")", 70],
    ["SUM(A:A)", 60],
    ["AVERAGE(A1:A6)", 20],
    ["MIN(A1:A6)", 10],
    ["MAX(A1:A6)", 30],
    ["MIN(B1:B2)", 0],
    ["COUNT(A1:A6)", 3],
    ["COUNT(1,\"2\",\"x\")", 2],
    ["COUNTA(A1:A6)", 5],
    ["COUNTA(B1:B2)", 1],
    ["COUNTBLANK(A1:A6)", 1],
    ["COUNTBLANK(B1:B3)", 2],
    ["PRODUCT(D1:D3)", 6],
    ["MEDIAN(D1:D3,10)", 2.5],
    ["IF(A1>5,\"big\",\"small\")", "big"],
    ["IF(A1>50,\"big\")", false],
    ["IF(FALSE,1/0,\"lazy\")", "lazy"],
    ["IFERROR(1/0,\"oops\")", "oops"],
    ["IFERROR(5,\"oops\")", 5],
    ["ROUND(2.5,0)", 3],
    ["ROUND(-2.5,0)", -3],
    ["ROUND(1.005,2)", 1.01],
    ["ROUND(1234.5678,-2)", 1200],
    ["ROUNDUP(1.21,1)", 1.3],
    ["ROUNDDOWN(-1.29,1)", -1.2],
    ["INT(-1.5)", -2],
    ["ABS(-3)", 3],
    ["MOD(-3,2)", 1],
    ["POWER(2,10)", 1024],
    ["SQRT(16)", 4],
    ["AND(TRUE,1)", true],
    ["OR(FALSE,0)", false],
    ["NOT(A1>5)", false],
    ["SUMIF(A1:A6,\">15\")", 50],
    ["SUMIF(C1:C3,\"ap*\",D1:D3)", 4],
    ["COUNTIF(C1:C3,\"a?ple\")", 1],
    ["COUNTIF(C1:C3,\"<>apple\")", 2],
    ["COUNTIF(A1:A6,\"\")", 1],
    ["AVERAGEIF(C1:C3,\"ap*\",D1:D3)", 2],
    ["LEN(\"héllo😀\")", 6],
    ["UPPER(\"ümlaut\")", "ÜMLAUT"],
    ["PROPER(\"o'brien de la cruz\")", "O'Brien De La Cruz"],
    ["TRIM(\"  a   b  \")", "a b"],
    ["LEFT(\"Atlas\",2)", "At"],
    ["RIGHT(\"Atlas\",3)", "las"],
    ["RIGHT(\"Atlas\",0)", ""],
    ["MID(\"Atlas\",2,3)", "tla"],
    ["CONCAT(C1,\"-\",D1)", "apple-1"],
    ["CONCATENATE(\"a\",\"b\")", "ab"],
    ["VALUE(\"1,200.5\")", 1200.5],
    ["ISBLANK(A5)", true],
    ["ISNUMBER(A1)", true],
    ["ISTEXT(A3)", true],
    ["ISERROR(1/0)", true],
    ["YEAR(DATE(2026,13,1))", 2027],
    ["DATE(2026,3,4)", 46085],
    ["MONTH(\"2026-03-04\")", 3],
    ["DAY(46085)", 4],
    ["TODAY()", 46326],
  ];
  for (const [f, expected] of cases) it(`=${f}`, () => expect(calc(data, f)).toBe(expected));

  it("propagates errors from ranges and arguments", () => {
    expect(errorOf(calc({ A1: 1, A2: "=1/0" }, "SUM(A1:A2)"))).toBe("#DIV/0!");
    expect(errorOf(calc({}, "AVERAGE(B1:B3)"))).toBe("#DIV/0!");
    expect(errorOf(calc({}, "ROUND()"))).toBe("#VALUE!");
    expect(errorOf(calc({}, "SQRT(-1)"))).toBe("#NUM!");
    expect(errorOf(calc({}, "MOD(1,0)"))).toBe("#DIV/0!");
    expect(errorOf(calc({}, "SUMIF(1,1)"))).toBe("#VALUE!");
    expect(errorOf(calc({}, "LEFT(\"a\",-1)"))).toBe("#VALUE!");
    expect(calc({ A1: "=1/0" }, "ISERROR(A1)")).toBe(true);
  });

  it("lists supported functions and finds unsupported ones", () => {
    for (const f of ["SUM", "AVERAGE", "MIN", "MAX", "COUNT", "COUNTA", "IF", "ROUND"]) expect(SUPPORTED_FUNCTIONS).toContain(f);
    expect(unsupportedFunctions("VLOOKUP(A1,B:C,2,FALSE)+SUM(A1)")).toEqual(["VLOOKUP"]);
    expect(unsupportedFunctions("SUM(A1)")).toEqual([]);
  });

  it("keeps the value an imported file saved for unsupported formulas", () => {
    const wb = book({ Sheet1: { A1: 3 } });
    wb.sheets[0] = withCell(wb.sheets[0]!, 0, 1, { f: "XLOOKUP(A1,C:C,D:D)", c: "found it" });
    wb.sheets[0] = withCell(wb.sheets[0]!, 0, 2, { f: "XLOOKUP(A1,C:C,D:D)" });
    const e = new Engine(wb);
    expect(e.value(0, 0, 1)).toBe("found it");
    expect(errorOf(e.value(0, 0, 2))).toBe("#NAME?");
  });
});

describe("comparison and criteria helpers", () => {
  it("orders values like a spreadsheet", () => {
    const vals: Value[] = [true, "b", 3, "A", 1, false];
    expect([...vals].sort(compareValues)).toEqual([1, 3, "A", "b", false, true]);
  });
  it("matches criteria", () => {
    expect([1, 5, 10].filter(makeCriteria(">=5"))).toEqual([5, 10]);
    expect(["a*b", "axb"].filter(makeCriteria("a~*b"))).toEqual(["a*b"]);
    expect(["Yes", "no"].filter(makeCriteria("yes"))).toEqual(["Yes"]);
    expect([5, "5"].filter(makeCriteria(5))).toEqual([5]);
  });
});

describe("recalculation on large sheets", () => {
  it("computes 20,000 dependent formulas quickly and correctly", () => {
    let s = createSheet("Big", 20_001, 3);
    for (let r = 0; r < 20_000; r++) {
      s = { ...s, cells: { ...s.cells, [r]: { 0: { v: r + 1 }, 1: { f: `A${r + 1}*2` }, ...(r > 0 ? { 2: { f: `C${r}+B${r + 1}` } } : { 2: { f: "B1" } }) } } };
    }
    const wb = { ...createWorkbook(), sheets: [s] };
    const t0 = performance.now();
    const e = new Engine(wb);
    // Deep chains are evaluated without overflowing the stack when computed top-down.
    for (let r = 0; r < 20_000; r++) e.value(0, r, 2);
    const total = e.evaluateFormula("SUM(B:B)", 0);
    const ms = performance.now() - t0;
    expect(e.value(0, 19_999, 2)).toBe(20_000 * 20_001);
    expect(total).toBe(20_000 * 20_001);
    expect(ms).toBeLessThan(3000);
  });
});
