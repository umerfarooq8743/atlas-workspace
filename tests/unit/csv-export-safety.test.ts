import Papa from "papaparse";
import { expect, it } from "vitest";
import { parseCsv, toCsv } from "../../src/features/tools/transformations/csv";

it("protects CSV header and text cells from spreadsheet formulas without mutating the table", () => {
  const table = { header: ["=HEADER", "name"], rows: [["=1+1", "\u6771\u4eac"], ["@SUM(A1)", "-2"], ["\tcmd", "+1"]], delimiter: ",", issues: [] };
  const original = JSON.stringify(table);
  const rows = Papa.parse<string[]>(toCsv(table)).data;
  expect(rows).toEqual([["'=HEADER", "name"], ["'=1+1", "\u6771\u4eac"], ["'@SUM(A1)", "'-2"], ["'\tcmd", "'+1"]]);
  expect(JSON.stringify(table)).toBe(original);
});

it("parses a large CSV without spreading all rows into Math.max arguments", () => {
  const result = parseCsv("a,b\n" + "1,2\n".repeat(150000), ",");
  expect(result.header).toEqual(["a", "b"]);
  expect(result.rows).toHaveLength(150000);
});
