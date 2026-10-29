"use client";

import { useMemo, useState } from "react";
import { BarChart3, Filter, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/display";
import { NativeSelect } from "@/components/ui/input";
import { Checkbox, Popover, PopoverContent, PopoverTrigger, Segmented } from "@/components/ui/primitives";
import { filterRows, groupBy, histogram, numericSummary, recommendCharts, type Aggregation, type ChartKind, type DateBucket } from "../domain/aggregate";
import type { CellValue, ColumnType } from "../domain/types";
import { displayValue } from "../domain/values";
import { BarChart, ColumnChart, DonutChart, type Datum } from "./charts";

/*
 * Insights for a cleaned dataset. Every number is computed from `rows`
 * (after the optional filter) by the pure functions in domain/aggregate.
 */

export interface AnalyzeColumn {
  id: string;
  name: string;
  type: ColumnType;
  analyze: boolean;
  role?: string;
}

/** Starting settings, e.g. when opening an auto-insight in the builder. */
export interface BuilderPreset {
  dimId: string;
  measureId?: string;
  aggregation?: Aggregation;
  chart?: ChartKind;
  bucket?: DateBucket;
}

const fmt = (n: number) => (Number.isInteger(n) ? n.toLocaleString() : n.toLocaleString(undefined, { maximumFractionDigits: 2 }));
const isNumeric = (t: ColumnType) => t === "integer" || t === "decimal";

function Stat({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return (
    <div className="rounded-xl border border-border bg-surface px-4 py-3 shadow-xs">
      <p className="text-xs text-muted-foreground">{label}</p>
      <p className="mt-1 text-xl font-semibold tabular-nums tracking-tight">{value}</p>
      {hint && <p className="text-[11px] text-muted-foreground">{hint}</p>}
    </div>
  );
}

export function AnalyzePanel({ columns, rows, preset, showMissing = true }: { columns: AnalyzeColumn[]; rows: CellValue[][]; preset?: BuilderPreset; showMissing?: boolean }) {
  const usable = columns.map((c, index) => ({ ...c, index })).filter((c) => c.analyze);
  const dims = usable;
  const measures = usable.filter((c) => isNumeric(c.type));
  const firstDim = dims.find((c) => c.type === "categorical" || c.type === "boolean") ?? dims.find((c) => c.type === "date") ?? dims[0];
  const [dimId, setDimId] = useState(preset?.dimId ?? firstDim?.id ?? "");
  const [measureId, setMeasureId] = useState<string>(preset?.measureId ?? "__count");
  const [agg, setAgg] = useState<Exclude<Aggregation, "count">>(preset?.aggregation && preset.aggregation !== "count" ? preset.aggregation : "sum");
  const [bucket, setBucket] = useState<DateBucket>(preset?.bucket ?? "month");
  const [chartChoice, setChartChoice] = useState<ChartKind | "auto">(preset?.chart ?? "auto");
  const [filter, setFilter] = useState<{ id: string; values: string[] }>({ id: "", values: [] });

  const dim = dims.find((c) => c.id === dimId) ?? firstDim;
  const measure = measures.find((c) => c.id === measureId);
  const filterCol = usable.find((c) => c.id === filter.id);

  // Memo dependencies are primitives (indexes and types), not the column objects rebuilt on every render.
  const filterIndex = filterCol?.index ?? -1;
  const dimIndex = dim?.index ?? -1;
  const dimType = dim?.type ?? "text";
  const measureIndex = measure?.index ?? -1;

  const filtered = useMemo(() => (filterIndex >= 0 ? filterRows(rows, [{ index: filterIndex, values: filter.values }]) : rows), [rows, filterIndex, filter.values]);

  const filterOptions = useMemo(() => {
    if (filterIndex < 0) return [];
    const counts = new Map<string, number>();
    for (const r of rows) {
      const v = displayValue(r[filterIndex] ?? null);
      counts.set(v, (counts.get(v) ?? 0) + 1);
    }
    return [...counts].sort((a, b) => b[1] - a[1]).slice(0, 50);
  }, [rows, filterIndex]);

  const distinct = useMemo(() => (dimIndex >= 0 ? new Set(filtered.map((r) => displayValue(r[dimIndex] ?? null))).size : 0), [filtered, dimIndex]);
  const recommended = dim ? recommendCharts(dim.type, distinct) : [];
  const chart: ChartKind = chartChoice !== "auto" && (recommended.includes(chartChoice) || chartChoice === "bar") ? chartChoice : (recommended[0] ?? "bar");

  const result = useMemo(() => {
    if (dimIndex < 0) return null;
    if (chart === "histogram") {
      const values = filtered.map((r) => r[dimIndex]).filter((v): v is number => typeof v === "number");
      return { kind: "histogram" as const, bins: histogram(values) };
    }
    const m = measureIndex >= 0 ? { aggregation: agg as Aggregation, index: measureIndex } : { aggregation: "count" as const };
    return { kind: "groups" as const, res: groupBy(filtered, { index: dimIndex, type: dimType }, m, { topN: chart === "donut" ? 7 : 12, dateBucket: bucket }) };
  }, [dimIndex, dimType, chart, filtered, measureIndex, agg, bucket]);

  const measureSummary = useMemo(() => (measureIndex >= 0 ? numericSummary(filtered.map((r) => r[measureIndex] ?? null)) : null), [filtered, measureIndex]);
  const missingPct = useMemo(() => {
    const width = rows[0]?.length ?? 0;
    const empty = new Array<number>(width).fill(0);
    for (const r of rows) for (let i = 0; i < width; i++) if (r[i] === null || r[i] === "") empty[i]!++;
    return empty.map((n) => (rows.length ? Math.round((n / rows.length) * 1000) / 10 : 0));
  }, [rows]);
  const missing = columns.map((c, i) => ({ label: c.name, value: missingPct[i] ?? 0 }));

  if (!rows.length) return <Callout tone="info" title="Nothing to analyse">There are no rows left after cleaning. Go back and relax a cleaning option.</Callout>;
  if (!dims.length || !dim) return <Callout tone="info" title="No columns selected for analysis">Turn on “Analyse” for at least one column in Map columns.</Callout>;

  const valueLabel = measure ? `${agg === "avg" ? "Average" : agg[0]!.toUpperCase() + agg.slice(1)} of ${measure.name}` : "Rows";
  const chartTitle = chart === "histogram" ? `Distribution of ${dim.name}` : `${valueLabel} by ${dim.name}`;
  let data: Datum[] = [];
  let empty: string | null = null;
  if (result?.kind === "histogram") {
    data = result.bins.map((b) => ({ label: b.label, value: b.count, detail: `${b.count} rows` }));
    if (!data.length) empty = `${dim.name} has no numeric values to plot.`;
  } else if (result) {
    data = result.res.groups.map((g) => ({ label: g.label, value: g.value, detail: `${g.rows.toLocaleString()} rows${g.skipped ? `, ${g.skipped} without a number` : ""}` }));
    if (result.res.noNumericValues) empty = `${measure?.name} has no numeric values in these rows, so there is nothing to ${agg}.`;
    else if (!data.length) empty = `${dim.name} is empty in these rows.`;
  }
  const notes: string[] = [];
  if (result?.kind === "groups") {
    if (result.res.blankDimension) notes.push(`${result.res.blankDimension.toLocaleString()} rows with no ${dim.name} are not shown.`);
    if (result.res.totalGroups > data.length && dim.type !== "date") notes.push(`${result.res.totalGroups} groups in total; smaller ones are combined into “Other”.`);
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end gap-3 rounded-xl border border-border bg-surface p-3 shadow-xs" role="group" aria-label="Chart settings">
        <label className="flex min-w-40 flex-col gap-1 text-xs font-medium">
          Group by (dimension)
          <NativeSelect value={dim.id} onChange={(e) => { setDimId(e.target.value); setChartChoice("auto"); }} className="h-9">
            {dims.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name} ({c.type})
              </option>
            ))}
          </NativeSelect>
        </label>
        <label className="flex min-w-40 flex-col gap-1 text-xs font-medium">
          Measure
          <NativeSelect value={measure ? measure.id : "__count"} onChange={(e) => setMeasureId(e.target.value)} className="h-9" disabled={chart === "histogram"}>
            <option value="__count">Number of rows</option>
            {measures.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </NativeSelect>
        </label>
        {measure && chart !== "histogram" && (
          <label className="flex flex-col gap-1 text-xs font-medium">
            Aggregation
            <NativeSelect value={agg} onChange={(e) => setAgg(e.target.value as typeof agg)} className="h-9 w-32">
              <option value="sum">Sum</option>
              <option value="avg">Average</option>
              <option value="min">Minimum</option>
              <option value="max">Maximum</option>
            </NativeSelect>
          </label>
        )}
        {dim.type === "date" && (
          <Segmented label="Date grouping" value={bucket} onValueChange={setBucket} options={[{ value: "day", label: "Day" }, { value: "month", label: "Month" }, { value: "year", label: "Year" }]} />
        )}
        <label className="flex flex-col gap-1 text-xs font-medium">
          Chart
          <NativeSelect value={chartChoice} onChange={(e) => setChartChoice(e.target.value as ChartKind | "auto")} className="h-9 w-52">
            <option value="auto">Recommended ({recommended[0] ?? "bar"})</option>
            {recommended.map((k) => (
              <option key={k} value={k}>
                {k[0]!.toUpperCase() + k.slice(1)}
              </option>
            ))}
          </NativeSelect>
        </label>
        <Popover>
          <PopoverTrigger asChild>
            <Button size="sm" variant={filter.values.length ? "primary" : "secondary"} className="h-9">
              <Filter /> Filter{filter.values.length ? ` (${filter.values.length})` : ""}
            </Button>
          </PopoverTrigger>
          <PopoverContent className="w-72 p-3">
            <label className="flex flex-col gap-1 text-xs font-medium">
              Filter column
              <NativeSelect value={filter.id} onChange={(e) => setFilter({ id: e.target.value, values: [] })} className="h-9">
                <option value="">No filter</option>
                {usable.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </NativeSelect>
            </label>
            {filterCol && (
              <div className="scrollbar-thin mt-2 max-h-56 space-y-1 overflow-auto">
                {filterOptions.map(([v, n]) => (
                  <label key={v} className="flex items-center gap-2 text-sm">
                    <Checkbox checked={filter.values.includes(v)} onCheckedChange={(on) => setFilter((f) => ({ ...f, values: on === true ? [...f.values, v] : f.values.filter((x) => x !== v) }))} />
                    <span className="min-w-0 flex-1 truncate">{v || "(blank)"}</span>
                    <span className="text-xs text-muted-foreground">{n}</span>
                  </label>
                ))}
              </div>
            )}
          </PopoverContent>
        </Popover>
        {filter.values.length > 0 && (
          <Button size="sm" variant="subtle" className="h-9" onClick={() => setFilter({ id: "", values: [] })}>
            <X /> Clear filter
          </Button>
        )}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Rows in view" value={filtered.length.toLocaleString()} hint={filter.values.length ? `of ${rows.length.toLocaleString()} (filtered)` : "all rows"} />
        <Stat label={`Distinct ${dim.name}`} value={distinct.toLocaleString()} />
        {measure && measureSummary ? (
          <>
            <Stat label={`Total ${measure.name}`} value={fmt(measureSummary.sum)} hint={`${measureSummary.count.toLocaleString()} numeric values`} />
            <Stat label={`Average ${measure.name}`} value={fmt(measureSummary.mean)} hint={`range ${fmt(measureSummary.min)} – ${fmt(measureSummary.max)}`} />
          </>
        ) : (
          <Stat label="Columns analysed" value={String(usable.length)} hint={`${measures.length} numeric`} />
        )}
      </div>

      {empty ? (
        <Callout tone="info" icon={<BarChart3 />} title="No chart for this selection">
          {empty}
        </Callout>
      ) : chart === "donut" ? (
        <DonutChart title={chartTitle} data={data} valueLabel={valueLabel} />
      ) : chart === "bar" ? (
        <BarChart title={chartTitle} data={data} valueLabel={valueLabel} />
      ) : (
        <ColumnChart title={chartTitle} data={data} valueLabel={chart === "histogram" ? "Rows" : valueLabel} line={chart === "line"} />
      )}
      {notes.length > 0 && <p className="text-xs text-muted-foreground">{notes.join(" ")}</p>}

      {showMissing && <BarChart title="Missing values by column" description="Share of empty cells in each imported column (all rows)." data={missing} valueLabel="% missing" />}
      {showMissing && <p className="text-xs text-muted-foreground">Charts describe this dataset only. A pattern here shows association, not cause.</p>}
    </div>
  );
}
