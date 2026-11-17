import { describe, expect, it } from "vitest";
import { discoverPatterns } from "@/features/data/domain/patterns";
import type { InsightColumn } from "@/features/data/domain/insights";
import type { CellValue } from "@/features/data/domain/types";

const columns: InsightColumn[] = [
  { id: "x", name: "Spend", type: "decimal", role: "amount" },
  { id: "y", name: "Revenue", type: "decimal", role: "amount" },
];

describe("smart pattern discovery", () => {
  it("finds positive and inverse associations without mutating rows", () => {
    for (const direction of [1, -1]) {
      const rows = Array.from({ length: 20 }, (_, i) => [i, direction * i * 3]);
      const original = structuredClone(rows);
      const report = discoverPatterns(columns, rows);
      expect(report.relationships).toHaveLength(1);
      expect(report.relationships[0].correlation).toBeCloseTo(direction);
      expect(report.relationships[0].pairs).toBe(20);
      expect(report.relationships[0].finding).toContain(
        direction === 1 ? "together" : "opposite directions",
      );
      expect(rows).toEqual(original);
    }
  });

  it("rejects constants, insufficient pairs, sparse data and nonnumeric values", () => {
    expect(
      discoverPatterns(
        columns,
        Array.from({ length: 20 }, (_, i) => [1, i]),
      ).relationships,
    ).toEqual([]);
    expect(
      discoverPatterns(
        columns,
        Array.from({ length: 11 }, (_, i) => [i, i]),
      ).relationships,
    ).toEqual([]);
    const valid: CellValue[][] = Array.from({ length: 12 }, (_, i) => [i, i]);
    const missing: CellValue[][] = Array.from({ length: 20 }, () => [
      null,
      "3",
    ]);
    expect(
      discoverPatterns(columns, [...valid, ...missing]).relationships,
    ).toEqual([]);
    const report = discoverPatterns(columns, [
      ...valid,
      [Infinity, 1],
      [1, NaN],
      ["2", 2],
    ]);
    expect(report.relationships[0].pairs).toBe(12);
    expect(report.relationships[0].coverage).toBe(12 / 15);
  });

  it("excludes identifiers and contact columns and bounds work and previews", () => {
    const many = Array.from({ length: 10 }, (_, i) => ({
      ...columns[0],
      id: `${i}`,
      name: `${i}`,
    }));
    const report = discoverPatterns(
      many,
      Array.from({ length: 20001 }, (_, i) => Array(10).fill(i)),
    );
    expect(report).toMatchObject({
      sourceRows: 20001,
      sampledRows: 10000,
      eligibleColumns: 10,
      checkedColumns: 8,
      testedPairs: 28,
    });
    expect(report.relationships).toHaveLength(6);
    expect(report.relationships[0].points).toHaveLength(120);
    expect(report.relationships[0].points[119].x).toBeGreaterThan(19000);
    for (const role of ["id", "phone", "name", "email", "url"]) {
      expect(
        discoverPatterns(
          [{ ...columns[0], role }, columns[1]],
          Array.from({ length: 20 }, (_, i) => [i, i]),
        ).testedPairs,
      ).toBe(0);
    }
  });

  it("handles extreme finite numbers without overflowing and skips uncorrelated pairs", () => {
    const rows = Array.from({ length: 20 }, (_, i) => [
      (i - 10) * 1e306,
      (10 - i) * 1e306,
    ]);
    expect(
      discoverPatterns(columns, rows).relationships[0].correlation,
    ).toBeCloseTo(-1);
    expect(
      discoverPatterns(
        columns,
        Array.from({ length: 21 }, (_, i) => [i - 10, (i - 10) ** 2]),
      ).relationships,
    ).toEqual([]);
    expect(discoverPatterns(columns, []).sampledRows).toBe(0);
  });
});
