import { describe, expect, it } from "vitest";
import {
  filterSegment,
  reviewOutliers,
  segmentOptions,
} from "@/features/data/domain/exploration";
import type { InsightColumn } from "@/features/data/domain/insights";
import type { CellValue } from "@/features/data/domain/types";

const amount: InsightColumn = {
  id: "amount",
  name: "Revenue",
  type: "decimal",
  role: "amount",
};
describe("data segment exploration", () => {
  it("keeps typed groups distinct and counts missing values together", () => {
    const rows: CellValue[][] = [["1"], [1], [null], [""], [false], ["all"]];
    expect(
      segmentOptions(rows, 0).find((o) => o.key === "missing")?.count,
    ).toBe(2);
    expect(filterSegment(rows, 0, '"1"')).toEqual([["1"]]);
    expect(filterSegment(rows, 0, "1")).toEqual([[1]]);
    expect(filterSegment(rows, 0, "missing")).toEqual([[null], [""]]);
    expect(filterSegment(rows, 0, '"all"')).toEqual([["all"]]);
    expect(filterSegment(rows, 0, "all")).toBe(rows);
    expect(filterSegment(rows, -1, "missing")).toBe(rows);
    expect(filterSegment(rows, 0, '"absent"')).toEqual([]);
  });
});
describe("unusual value review", () => {
  it("finds both tails, reports one-based view rows and never edits the source", () => {
    const rows = [
      [-1000],
      [10],
      [11],
      [12],
      [13],
      [14],
      [15],
      [16],
      [17],
      [1000],
    ];
    const original = JSON.stringify(rows);
    const r = reviewOutliers([amount], rows);
    expect(r.checkedColumns).toBe(1);
    expect(r.flaggedRows).toBe(2);
    expect(r.columns[0]).toMatchObject({
      id: "amount",
      count: 2,
      samples: [
        { row: 1, value: -1000 },
        { row: 10, value: 1000 },
      ],
    });
    expect(JSON.stringify(rows)).toBe(original);
  });
  it("requires eight finite values and ignores IDs and numeric strings", () => {
    const rows: CellValue[][] = [
      [1],
      [2],
      [3],
      [4],
      [5],
      [6],
      [1000],
      ["2000"],
      [null],
      [Infinity],
    ];
    expect(reviewOutliers([amount], rows)).toMatchObject({
      checkedColumns: 0,
      skippedSmallColumns: 1,
      flaggedRows: 0,
    });
    expect(
      reviewOutliers([{ ...amount, role: "id" }], Array(8).fill([9999]))
        .eligibleColumns,
    ).toBe(0);
    expect(reviewOutliers([], [])).toMatchObject({
      checkedColumns: 0,
      flaggedRows: 0,
    });
  });
  it("handles constant values, zero IQR and valid negative amounts", () => {
    expect(reviewOutliers([amount], Array(8).fill([10])).flaggedRows).toBe(0);
    expect(
      reviewOutliers([amount], [...Array(8).fill([10]), [9999]]).flaggedRows,
    ).toBe(1);
    expect(
      reviewOutliers(
        [amount],
        Array.from({ length: 10 }, (_, i) => [-i]),
      ).flaggedRows,
    ).toBe(0);
  });
  it("bounds checks to eight columns and examples to three, counts rows once", () => {
    const columns = Array.from({ length: 10 }, (_, i) => ({
      ...amount,
      id: `${i}`,
    }));
    const rows = [
      ...Array.from({ length: 20 }, () => Array(10).fill(10)),
      ...Array.from({ length: 4 }, () => Array(10).fill(9999)),
    ];
    const report = reviewOutliers(columns, rows);
    expect(report).toMatchObject({
      checkedColumns: 8,
      eligibleColumns: 10,
      flaggedRows: 4,
    });
    expect(report.columns).toHaveLength(8);
    expect(report.columns[0]?.samples).toHaveLength(3);
  });
  it("does not invent findings for numeric ranges that overflow", () => {
    expect(
      reviewOutliers(
        [amount],
        [-1, -1, -1, -1, 1, 1, 1, 1].map((n) => [n * Number.MAX_VALUE]),
      ).flaggedRows,
    ).toBe(0);
  });
});
