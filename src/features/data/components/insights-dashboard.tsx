"use client";

import { useMemo, useRef, useState } from "react";
import { AreaChart, BarChart3, BarChartHorizontal, ChevronDown, Download, EyeOff, LineChart, PieChart, RotateCcw, SlidersHorizontal, Sparkles, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/display";
import { Checkbox } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import { downloadText } from "@/lib/export/download";
import { filterSegment, segmentOptions } from "../domain/exploration";
import { InsightExplorer, OutlierSignals, type DataSegment } from "./insight-explorer";
import { useOutlierReview } from "./use-outlier-review";
import { PatternDiscovery } from "./pattern-discovery";
import { computeSpec, describeGroups, describeHistogram, headlineStats, suggestCharts, type ChartSpec, type InsightColumn } from "../domain/insights";
import type { CellValue, ColumnType } from "../domain/types";
import { AnalyzePanel, type AnalyzeColumn, type BuilderPreset } from "./analyze-panel";
import { BarChart, ColumnChart, DonutChart, type Datum } from "./charts";

/*
 * Insights dashboard: Toolnest looks at the data, decides which columns are
 * worth charting and how, and shows the result as a dashboard. The user
 * stays in control: they choose which columns may be charted, can hide any
 * chart, open it in the builder to change it, or build their own.
 */

const KIND_ICON = { line: LineChart, bar: BarChart3, donut: PieChart, histogram: BarChart3 } as const;
const KIND_LABEL = { line: "Trend", bar: "Comparison", donut: "Share", histogram: "Distribution" } as const;
type View = "bar" | "column" | "line" | "area" | "donut";
const VIEW_META: Record<View, { label: string; icon: typeof BarChart3 }> = {
  bar: { label: "Bar", icon: BarChartHorizontal },
  column: { label: "Column", icon: BarChart3 },
  line: { label: "Line", icon: LineChart },
  area: { label: "Area", icon: AreaChart },
  donut: { label: "Donut", icon: PieChart },
};
const USE_LABEL ={ dimension: "Category", measure: "Number", date: "Date", skip: "Not charted" } as const;

function InsightCard({ spec, columns, rows, onHide, onCustomize }: { spec: ChartSpec; columns: InsightColumn[]; rows: CellValue[][]; onHide: () => void; onCustomize: () => void }) {
  const dimType = columns[spec.dimIndex]!.type as ColumnType;
  const measureName = spec.measureIndex !== undefined ? columns[spec.measureIndex]!.name : undefined;
  const result = useMemo(() => computeSpec(spec, rows, dimType), [spec, rows, dimType]);
  let data: Datum[];
  let finding: string;
  if (result.kind === "histogram") {
    data = result.bins.map((b) => ({ label: b.label, value: b.count, detail: `${b.count} rows` }));
    finding = describeHistogram(result.values, columns[spec.dimIndex]!.name);
  } else {
    data = result.res.groups.map((g) => ({ label: g.label, value: g.value, detail: `${g.rows.toLocaleString()} rows` }));
    finding = describeGroups(spec, result.res, measureName);
  }
  const valueLabel = spec.aggregation === "count" ? "Rows" : `${spec.aggregation === "avg" ? "Average" : "Total"} ${measureName ?? ""}`.trim();
  // Only offer views that are honest for this data: a share (donut) needs a
  // few non-negative parts of a whole; time stays in order (line/area/column).
  const canDonut = spec.aggregation !== "avg" && data.length >= 2 && data.length <= 8 && data.every((d) => d.value >= 0);
  const views: View[] = spec.kind === "histogram" ? ["column"] : spec.bucket ? ["line", "area", "column"] : canDonut ? ["bar", "column", "donut"] : ["bar", "column"];
  // Vary the default style by shape: few parts → donut, a handful → columns,
  // long lists → horizontal bars (labels stay readable).
  const defaultView: View = spec.kind === "histogram" ? "column" : spec.bucket ? "area" : canDonut && (spec.kind === "donut" || data.length <= 3) ? "donut" : data.length <= 6 ? "column" : "bar";
  const [picked, setPicked] = useState<View | null>(null);
  const view = picked && views.includes(picked) ? picked : defaultView;
  const Icon = KIND_ICON[spec.kind];
  return (
    <article className="group/card flex flex-col overflow-hidden rounded-2xl border border-border bg-surface shadow-xs transition-shadow hover:shadow-md" aria-label={spec.title}>
      <header className="flex items-start gap-3 border-b border-border bg-[linear-gradient(135deg,var(--primary-soft),transparent_70%)] px-4 py-3">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-surface text-primary shadow-xs">
          <Icon className="size-4" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-sm font-semibold" title={spec.title}>
            {spec.title}
          </h3>
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">{KIND_LABEL[spec.kind]}</p>
        </div>
        <div className="flex shrink-0 gap-1">
          <Button size="icon-xs" variant="subtle" onClick={onCustomize} aria-label={`Change “${spec.title}” in the chart builder`} title="Change this chart">
            <SlidersHorizontal />
          </Button>
          <Button size="icon-xs" variant="subtle" onClick={onHide} aria-label={`Hide “${spec.title}”`} title="Hide this chart">
            <EyeOff />
          </Button>
        </div>
      </header>
      <div className="flex-1 space-y-3 p-4">
        <p className="flex items-start gap-2 rounded-lg bg-primary-soft/60 px-3 py-2 text-sm text-primary-soft-foreground">
          <Sparkles className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>{finding}</span>
        </p>
        {views.length > 1 && data.length > 0 && (
          <div role="radiogroup" aria-label={`Chart style for ${spec.title}`} className="inline-flex rounded-lg border border-border bg-muted/60 p-0.5">
            {views.map((v) => {
              const VIcon = VIEW_META[v].icon;
              return (
                <button
                  key={v}
                  type="button"
                  role="radio"
                  aria-checked={view === v}
                  onClick={() => setPicked(v)}
                  className={cn("inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs font-medium text-muted-foreground transition-colors hover:text-foreground", view === v && "bg-surface text-foreground shadow-xs")}
                >
                  <VIcon className="size-3.5" aria-hidden /> {VIEW_META[v].label}
                </button>
              );
            })}
          </div>
        )}
        {data.length === 0 ? (
          <p className="text-sm text-muted-foreground">No values to plot.</p>
        ) : view === "donut" ? (
          <DonutChart plain title={spec.title} data={data} valueLabel={valueLabel} />
        ) : view === "bar" ? (
          <BarChart plain title={spec.title} data={data} valueLabel={valueLabel} />
        ) : (
          <ColumnChart plain title={spec.title} data={data} valueLabel={spec.kind === "histogram" ? "Rows" : valueLabel} line={view === "line"} area={view === "area"} />
        )}
      </div>
      <footer className="border-t border-border px-4 py-2 text-xs text-muted-foreground">
        <strong className="font-medium text-foreground">Why this chart?</strong> {spec.reason}
      </footer>
    </article>
  );
}

export function InsightsDashboard({ columns, rows }: { columns: AnalyzeColumn[]; rows: CellValue[][] }) {
  const insightCols: InsightColumn[] = useMemo(() => columns.map((c) => ({ id: c.id, name: c.name, type: c.type, role: c.role ?? "none" })), [columns]);
  const base = useMemo(() => suggestCharts(insightCols, rows, { limit: 50 }), [insightCols, rows]);
  const [segment, setSegment] = useState<DataSegment>({ columnId: "", value: "all" });
  const segmentColumns = base.assessments.filter((a) => a.use === "dimension").map((a) => ({ id: a.id, name: a.name }));
  const segmentIndex = columns.findIndex((c) => c.id === segment.columnId);
  const options = useMemo(() => segmentIndex < 0 ? [] : segmentOptions(rows, segmentIndex), [rows, segmentIndex]);
  const analysisRows = useMemo(() => filterSegment(rows, segmentIndex, segment.value), [rows, segmentIndex, segment.value]);
  const analysis = useMemo(() => analysisRows === rows ? base : suggestCharts(insightCols, analysisRows, { limit: 50 }), [analysisRows, rows, base, insightCols]);
  const outlierState = useOutlierReview(insightCols, analysisRows);
  const outliers = outlierState.review;
  const usable = base.assessments.filter((a) => a.use !== "skip");
  const [chosen, setChosen] = useState<Set<string>>(() => new Set(usable.filter((a) => columns[a.index]?.analyze !== false).map((a) => a.id)));
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [limit, setLimit] = useState(6);
  const [preset, setPreset] = useState<{ key: number; value?: BuilderPreset }>({ key: 0 });
  const [showColumns, setShowColumns] = useState(true);
  const builderRef = useRef<HTMLElement>(null);

  const suggested = useMemo(() => suggestCharts(insightCols, analysisRows, { include: chosen, limit: 50 }).charts, [insightCols, analysisRows, chosen]);
  const visible = suggested.filter((c) => !hidden.has(c.id));
  const shown = visible.slice(0, limit);
  const stats = useMemo(() => headlineStats(insightCols, analysisRows, analysis.assessments), [insightCols, analysisRows, analysis.assessments]);
  const exportInsights = () => {
    const findings = shown.map((spec) => {
      const computed = computeSpec(spec, analysisRows, insightCols[spec.dimIndex]!.type);
      const summary = computed.kind === "histogram" ? describeHistogram(computed.values, insightCols[spec.dimIndex]!.name) : describeGroups(spec, computed.res, spec.measureIndex === undefined ? undefined : insightCols[spec.measureIndex]!.name);
      return { title: spec.title, reason: spec.reason, summary };
    });
    downloadText(JSON.stringify({ format: "toolnest-insight-report", version: 1, generatedAt: new Date().toISOString(), sourceRows: rows.length, analysedRows: analysisRows.length, segment: segmentIndex < 0 || segment.value === "all" ? null : { column: columns[segmentIndex]!.name, value: options.find((o) => o.key === segment.value)?.value ?? null }, statistics: stats, findings, outlierReview: outliers, outlierError: outlierState.error, note: "Calculated from the current view. Findings describe association, not cause. Unusual values are review signals and are not automatically removed. The report includes the charts currently shown." }, null, 2), "data-insight-report", "json");
  };

  const toggle = (id: string, on: boolean) =>
    setChosen((s) => {
      const n = new Set(s);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });

  const customize = (spec: ChartSpec) => {
    const dimId = columns[spec.dimIndex]!.id;
    setPreset((p) => ({
      key: p.key + 1,
      value: { dimId, measureId: spec.measureIndex !== undefined ? columns[spec.measureIndex]!.id : undefined, aggregation: spec.aggregation, chart: spec.kind, bucket: spec.bucket },
    }));
    requestAnimationFrame(() => builderRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
  };

  if (!rows.length) return <Callout tone="info" title="Nothing to analyse">There are no rows left after cleaning. Go back and relax a cleaning option.</Callout>;

  return (
    <div className="space-y-6">
      <InsightExplorer columns={segmentColumns} segment={segment} options={options} onChange={setSegment} total={rows.length} visible={analysisRows.length} />
      <PatternDiscovery columns={insightCols} rows={analysisRows} />
      <section aria-labelledby="insights-title" className="overflow-hidden rounded-2xl border border-border bg-[linear-gradient(120deg,var(--cat-career-soft),var(--primary-soft)_55%,var(--cat-dev-soft))] p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-2xl">
            <h2 id="insights-title" className="flex items-center gap-2 text-lg font-semibold tracking-tight">
              <Wand2 className="size-5 text-primary" aria-hidden /> Auto insights
            </h2>
            <p className="mt-1 text-sm text-muted-foreground text-pretty">
              Your data, explained. These charts and findings are calculated from the current view. Choose your columns, change a chart or download a report to keep the findings.
            </p>
          </div>
          <div className="flex flex-wrap gap-2"><Button size="sm" variant="secondary" disabled={outlierState.busy} onClick={exportInsights}><Download /> Download insight report</Button><Button size="sm" variant="secondary" onClick={() => setShowColumns((s) => !s)} aria-expanded={showColumns} aria-controls="insight-columns">
            <ChevronDown className={cn("transition-transform", showColumns && "rotate-180")} /> Columns to chart ({chosen.size})
          </Button></div>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {stats.map((s) => (
            <div key={s.label} className="rounded-xl border border-border/70 bg-surface/90 px-4 py-3 shadow-xs backdrop-blur-sm">
              <dt className="break-words text-xs text-muted-foreground">{s.label}</dt>
              <dd className="mt-1 truncate text-xl font-semibold tabular-nums tracking-tight" title={s.value}>
                {s.value}
              </dd>
              {s.hint && <dd className="truncate text-[11px] text-muted-foreground">{s.hint}</dd>}
            </div>
          ))}
        </dl>
      </section>
      {outliers ? <OutlierSignals review={outliers} /> : <section aria-label="Unusual values to review" aria-busy={outlierState.busy} className="rounded-2xl border border-border bg-surface p-5"><p role={outlierState.error ? "alert" : "status"} className="text-sm text-muted-foreground">{outlierState.error ?? "Checking numeric ranges on your device… You can keep exploring while this runs."}</p></section>}

      {showColumns && (
        <section id="insight-columns" aria-labelledby="insight-columns-title" className="rounded-2xl border border-border bg-surface p-4 shadow-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 id="insight-columns-title" className="text-sm font-semibold">
              Which columns should be charted?
            </h3>
            <div className="flex gap-2">
              <Button size="xs" variant="subtle" onClick={() => setChosen(new Set(usable.map((a) => a.id)))}>
                Select all
              </Button>
              <Button size="xs" variant="subtle" onClick={() => setChosen(new Set())}>
                Clear
              </Button>
              <Button size="xs" variant="subtle" onClick={() => { setChosen(new Set(usable.filter((a) => columns[a.index]?.analyze !== false).map((a) => a.id))); setHidden(new Set()); }}>
                <RotateCcw /> Reset
              </Button>
            </div>
          </div>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
            {base.assessments.map((a) => {
              const skip = a.use === "skip";
              return (
                <li key={a.id} className={cn("rounded-lg border border-border px-3 py-2", skip && "bg-muted/50")}>
                  <label className={cn("flex items-start gap-2 text-sm", skip && "cursor-not-allowed")}>
                    <Checkbox className="mt-0.5" checked={!skip && chosen.has(a.id)} disabled={skip} onCheckedChange={(v) => toggle(a.id, v === true)} aria-label={`Chart ${a.name}`} />
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center gap-2">
                        <span className={cn("truncate font-medium", skip && "text-muted-foreground")}>{a.name}</span>
                        <span className={cn("shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium", skip ? "bg-muted text-muted-foreground" : "bg-primary-soft text-primary-soft-foreground")}>{USE_LABEL[a.use]}</span>
                      </span>
                      <span className="block text-xs text-muted-foreground">{a.note}</span>
                    </span>
                  </label>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {shown.length === 0 ? (
        <Callout tone="info" icon={<BarChart3 />} title="No charts to show">
          {chosen.size === 0 ? "Select at least one column above to see charts." : hidden.size ? "All suggested charts are hidden. Use “Show hidden charts” below." : "The selected columns don't have values that can be charted. Try other columns or build a chart yourself below."}
        </Callout>
      ) : (
        <div className="grid gap-4 lg:grid-cols-2" aria-live="polite">
          {shown.map((spec) => (
            <InsightCard key={spec.id} spec={spec} columns={insightCols} rows={analysisRows} onHide={() => setHidden((h) => new Set(h).add(spec.id))} onCustomize={() => customize(spec)} />
          ))}
        </div>
      )}
      <div className="flex flex-wrap items-center gap-2 text-sm">
        {visible.length > limit && (
          <Button variant="secondary" size="sm" onClick={() => setLimit((l) => l + 4)}>
            Show more charts ({visible.length - limit} more)
          </Button>
        )}
        {hidden.size > 0 && (
          <Button variant="subtle" size="sm" onClick={() => setHidden(new Set())}>
            Show hidden charts ({hidden.size})
          </Button>
        )}
        <span className="text-xs text-muted-foreground">Charts describe this dataset only. A pattern shows association, not cause.</span>
      </div>

      <section ref={builderRef} aria-labelledby="builder-title" className="scroll-mt-24 space-y-3 border-t border-border pt-6">
        <div>
          <h2 id="builder-title" className="flex items-center gap-2 text-lg font-semibold tracking-tight">
            <SlidersHorizontal className="size-5 text-primary" aria-hidden /> Build your own chart
          </h2>
          <p className="text-sm text-muted-foreground">Pick any column to group by, a number to measure and how to combine it.</p>
        </div>
        <AnalyzePanel key={preset.key} columns={columns} rows={analysisRows} preset={preset.value} />
      </section>
    </div>
  );
}
