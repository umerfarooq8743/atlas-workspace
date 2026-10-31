"use client";

import { PenLine, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { BarChart, ColumnChart, DonutChart } from "@/features/data/components/charts";
import { chartData, MAX_CHART_POINTS } from "../domain/charts";
import type { Engine } from "../domain/formula/evaluate";
import type { Chart, Workbook } from "../domain/model";

/* Live charts for the active sheet, drawn with Smart Data Import's SVG charts. */
export function ChartsPanel({ wb, s, engine, onEdit, onDelete, onClose }: { wb: Workbook; s: number; engine: Engine; onEdit: (c: Chart) => void; onDelete: (c: Chart) => void; onClose: () => void }) {
  const charts = wb.sheets[s]!.charts;
  return (
    <aside aria-label="Charts" className="scrollbar-thin flex w-full shrink-0 flex-col gap-3 overflow-y-auto border-l border-border bg-surface-sunken/40 p-3 md:w-96">
      <div className="flex items-center justify-between">
        <h2 className="text-[13px] font-semibold">Charts on this sheet</h2>
        <Button size="icon-xs" variant="subtle" aria-label="Close charts" onClick={onClose}>
          <X />
        </Button>
      </div>
      {!charts.length && <p className="text-xs text-muted-foreground">Select a label column and a number column, then choose “Chart from selection” in the toolbar.</p>}
      {charts.map((c) => {
        const d = chartData(wb, s, c.range, engine);
        const title = c.title || `${c.range}`;
        return (
          <div key={c.id} className="space-y-1.5">
            <div className="flex items-center gap-1">
              <span className="min-w-0 flex-1 truncate text-xs text-muted-foreground">
                {c.range}
                {d && d.skipped ? ` · ${d.skipped} non-numeric row${d.skipped === 1 ? "" : "s"} skipped` : ""}
                {d && d.data.length >= MAX_CHART_POINTS ? ` · first ${MAX_CHART_POINTS} rows` : ""}
              </span>
              <Button size="icon-xs" variant="subtle" aria-label={`Edit chart ${title}`} onClick={() => onEdit(c)}>
                <PenLine />
              </Button>
              <Button size="icon-xs" variant="subtle" aria-label={`Delete chart ${title}`} onClick={() => onDelete(c)}>
                <Trash2 />
              </Button>
            </div>
            {!d || !d.data.length ? (
              <p className="rounded-lg border border-dashed border-border p-4 text-xs text-muted-foreground">No numbers in {c.range} to chart.</p>
            ) : c.type === "donut" && d.hasNegative ? (
              <p className="rounded-lg border border-dashed border-border p-4 text-xs text-muted-foreground">A donut chart can&apos;t show negative values. Edit the chart and choose Column or Bar.</p>
            ) : c.type === "bar" ? (
              <BarChart title={title} data={d.data} valueLabel={d.valueLabel} />
            ) : c.type === "donut" ? (
              <DonutChart title={title} data={d.data} valueLabel={d.valueLabel} />
            ) : (
              <ColumnChart title={title} data={d.data} valueLabel={d.valueLabel} line={c.type === "line"} />
            )}
          </div>
        );
      })}
    </aside>
  );
}
