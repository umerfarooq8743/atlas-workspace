import { describe, expect, it } from "vitest";
import { assessColumns, computeSpec, describeGroups, describeHistogram, headlineStats, suggestCharts, type InsightColumn } from "@/features/data/domain/insights";
import type { CellValue } from "@/features/data/domain/types";

const COLUMNS: InsightColumn[] = [
  { id: "c0", name: "Order ID", type: "text", role: "id" },
  { id: "c1", name: "Date", type: "date", role: "date" },
  { id: "c2", name: "Region", type: "categorical", role: "location" },
  { id: "c3", name: "Rep email", type: "text", role: "email" },
  { id: "c4", name: "Total", type: "decimal", role: "amount" },
  { id: "c5", name: "Paid", type: "boolean", role: "category" },
  { id: "c6", name: "Notes", type: "text", role: "text" },
  { id: "c7", name: "Empty", type: "text", role: "text" },
];

// 12 orders across Jan–Mar 2026 with known totals.
const ROWS: CellValue[][] = [
  ["SO-1", "2026-01-05", "North", "a@x.com", 100, true, "n1", null],
  ["SO-2", "2026-01-20", "South", "b@x.com", 200, true, "n2", null],
  ["SO-3", "2026-01-28", "North", "a@x.com", 50, false, "n3", null],
  ["SO-4", "2026-02-02", "East", "c@x.com", 300, true, "n4", null],
  ["SO-5", "2026-02-14", "North", "a@x.com", 150, true, "n5", null],
  ["SO-6", "2026-02-20", "South", "b@x.com", 100, false, "n6", null],
  ["SO-7", "2026-03-01", "North", "a@x.com", 400, true, "n7", null],
  ["SO-8", "2026-03-09", "East", "c@x.com", 50, true, "n8", null],
  ["SO-9", "2026-03-15", "South", "b@x.com", 250, true, "n9", null],
  ["SO-10", "2026-03-22", "North", "a@x.com", 100, true, "n10", null],
  ["SO-11", "2026-03-25", "West", "d@x.com", 75, false, "n11", null],
  ["SO-12", "2026-03-30", "North", "a@x.com", 25, true, "n12", null],
];

describe("column assessment", () => {
  it("skips identifiers, contact details, free text and empty columns, with reasons", () => {
    const a = assessColumns(COLUMNS, ROWS);
    const use = Object.fromEntries(a.map((x) => [x.name, x.use]));
    expect(use).toEqual({ "Order ID": "skip", Date: "date", Region: "dimension", "Rep email": "skip", Total: "measure", Paid: "dimension", Notes: "skip", Empty: "skip" });
    expect(a.find((x) => x.name === "Order ID")!.note).toMatch(/identifier/);
    expect(a.find((x) => x.name === "Notes")!.note).toMatch(/Almost every row is different/);
    expect(a.find((x) => x.name === "Empty")!.note).toMatch(/Empty/);
    expect(a.find((x) => x.name === "Region")).toMatchObject({ distinct: 4, filledShare: 1 });
  });
  it("skips constant columns and very high-cardinality categories", () => {
    const cols: InsightColumn[] = [
      { id: "a", name: "Same", type: "categorical", role: "category" },
      { id: "b", name: "Many", type: "categorical", role: "category" },
      { id: "c", name: "Fixed", type: "integer", role: "quantity" },
    ];
    const rows = Array.from({ length: 120 }, (_, i) => ["x", `g${i % 60}`, 5]);
    expect(assessColumns(cols, rows).map((x) => x.use)).toEqual(["skip", "skip", "skip"]);
  });
});

describe("chart suggestions", () => {
  it("ranks a trend of the amount first, then amount by category, then counts", () => {
    const { charts } = suggestCharts(COLUMNS, ROWS);
    expect(charts.map((c) => c.id)).toEqual(["trend-c1-c4", "sum-c2-c4", "sum-c5-c4", "count-c2", "count-c1", "count-c5"]);
    // Jan 5 → Mar 30 is 84 days, so totals are grouped by month.
    expect(charts[0]).toMatchObject({ kind: "line", bucket: "month", aggregation: "sum", dimIndex: 1, measureIndex: 4, title: "Total over time" });
    expect(charts.find((c) => c.id === "count-c2")!.kind).toBe("donut");
    charts.forEach((c) => expect(c.reason.length).toBeGreaterThan(10));
  });
  it("buckets by month or year depending on the date span", () => {
    const long = ROWS.map((r, i) => r.map((v, j) => (j === 1 ? `20${10 + i}-01-01` : v)));
    expect(suggestCharts(COLUMNS, long).charts[0]!.bucket).toBe("year");
    const months = ROWS.map((r, i) => r.map((v, j) => (j === 1 ? `2026-${String((i % 12) + 1).padStart(2, "0")}-01` : v)));
    expect(suggestCharts(COLUMNS, months).charts[0]!.bucket).toBe("month");
  });
  it("respects the user's column choice and the limit", () => {
    const onlyRegion = suggestCharts(COLUMNS, ROWS, { include: new Set(["c2"]) }).charts;
    expect(onlyRegion.map((c) => c.id)).toEqual(["count-c2"]);
    expect(suggestCharts(COLUMNS, ROWS, { limit: 2 }).charts).toHaveLength(2);
    expect(suggestCharts(COLUMNS, ROWS, { include: new Set() }).charts).toEqual([]);
  });
  it("adds distributions for numbers when there is no category or date", () => {
    const cols: InsightColumn[] = [{ id: "a", name: "Age", type: "integer", role: "quantity" }];
    const rows = [[21], [25], [30], [34], [41], [52]];
    expect(suggestCharts(cols, rows).charts.map((c) => c.kind)).toEqual(["histogram"]);
  });
  it("produces nothing for an empty dataset", () => {
    expect(suggestCharts(COLUMNS, []).charts).toEqual([]);
  });
});

describe("findings are computed from the data", () => {
  it("describes a monthly trend with the peak and change", () => {
    const spec = { ...suggestCharts(COLUMNS, ROWS).charts[0]!, bucket: "month" as const };
    const r = computeSpec(spec, ROWS, "date");
    if (r.kind !== "groups") throw new Error("expected groups");
    expect(r.res.groups.map((g) => [g.label, g.value])).toEqual([["Jan 2026", 350], ["Feb 2026", 550], ["Mar 2026", 900]]);
    expect(describeGroups(spec, r.res, "Total")).toBe("Highest in Mar 2026 (900). Mar 2026: 900, 157% higher than Jan 2026 (350).");
  });
  it("describes category totals and shares", () => {
    const spec = suggestCharts(COLUMNS, ROWS).charts.find((c) => c.id === "sum-c2-c4")!;
    const r = computeSpec(spec, ROWS, "categorical");
    if (r.kind !== "groups") throw new Error("expected groups");
    // North 100+50+150+400+100+25 = 825 of 1800.
    expect(describeGroups(spec, r.res, "Total")).toBe("North leads with 825 Total (46% of the total), followed by South (550).");
    const counts = suggestCharts(COLUMNS, ROWS).charts.find((c) => c.id === "count-c2")!;
    const rc = computeSpec(counts, ROWS, "categorical");
    if (rc.kind !== "groups") throw new Error("expected groups");
    expect(describeGroups(counts, rc.res)).toBe("North leads with 6 rows (50% of the total), followed by South (3).");
  });
  it("describes averages and distributions", () => {
    const spec = { id: "x", kind: "bar" as const, title: "", reason: "", dimIndex: 2, measureIndex: 4, aggregation: "avg" as const, score: 0 };
    const r = computeSpec(spec, ROWS, "categorical");
    if (r.kind !== "groups") throw new Error("expected groups");
    // South: (200 + 100 + 250) / 3 = 183.33; East: (300 + 50) / 2 = 175.
    expect(describeGroups(spec, r.res, "Total")).toBe("South has the highest average Total: 183.33.");
    expect(describeHistogram([10, 12, 14, 30], "Age")).toBe("Age ranges from 10 to 30 (average 16.5); the most common range is 10–12 with 1 row.");
    expect(describeHistogram([1, 1, 1, 9], "Score")).toBe("Score ranges from 1 to 9 (average 3); the most common range is 1–2 with 3 rows.");
    expect(describeHistogram([], "Age")).toBe("Age has no numbers to describe.");
  });
  it("handles single-bucket trends and empty groups", () => {
    const spec = { id: "t", kind: "line" as const, title: "", reason: "", dimIndex: 1, aggregation: "count" as const, bucket: "year" as const, score: 0 };
    const r = computeSpec(spec, ROWS, "date");
    if (r.kind !== "groups") throw new Error("expected groups");
    expect(describeGroups(spec, r.res)).toBe("All rows fall in 2026.");
    expect(describeGroups(spec, { groups: [], totalGroups: 0, blankDimension: 0, noNumericValues: false })).toBe("No values to compare.");
  });
});

describe("headline stats", () => {
  it("shows rows, totals, averages and the largest group", () => {
    const stats = headlineStats(COLUMNS, ROWS, assessColumns(COLUMNS, ROWS));
    expect(stats).toEqual([
      { label: "Rows", value: "12", hint: "8 columns" },
      { label: "Total Total", value: "1,800", hint: "12 values" },
      { label: "Average Total", value: "150", hint: "25 – 400" },
      { label: "Largest Region", value: "North", hint: "6 rows (50%)" },
    ]);
  });
});
