"use client";

import { useId, useState } from "react";
import { cn } from "@/lib/utils";

/*
 * Lightweight, dependency-free SVG charts for Smart Data Import.
 * - Colours come from a validated categorical palette (light + dark steps).
 * - Every chart has a hover/focus tooltip, a legend when it has more than
 *   one series, and a "Show table" alternative for screen readers and for
 *   anyone who prefers exact numbers.
 * - Values are always the ones passed in; nothing is smoothed or estimated.
 */

export interface Datum {
  label: string;
  value: number;
  /** Extra line in the tooltip and table (e.g. "12 rows, 2 skipped"). */
  detail?: string;
}

const fmt = (n: number) => (Number.isInteger(n) ? n.toLocaleString() : n.toLocaleString(undefined, { maximumFractionDigits: 2 }));

function ChartFrame({ title, description, data, valueLabel, children, plain = false }: { title: string; description?: string; data: Datum[]; valueLabel: string; children: React.ReactNode; plain?: boolean }) {
  const [table, setTable] = useState(false);
  const id = useId();
  return (
    <figure className={cn("viz-root", !plain && "rounded-xl border border-border bg-surface p-4 shadow-xs")} aria-labelledby={`${id}-t`}>
      <div className={cn("flex flex-wrap items-start gap-2", plain ? "justify-end" : "justify-between")}>
        <div className={cn(plain && "sr-only")}>
          <figcaption id={`${id}-t`} className="text-sm font-semibold">
            {title}
          </figcaption>
          {description && <p className="text-xs text-muted-foreground">{description}</p>}
        </div>
        <button type="button" onClick={() => setTable((t) => !t)} aria-pressed={table} className="rounded-md border border-border px-2 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-foreground">
          {table ? "Show chart" : "Show table"}
        </button>
      </div>
      <div className="mt-3">
        {table ? (
          <div className="scrollbar-thin max-h-80 overflow-auto">
            <table className="w-full text-left text-[13px]">
              <caption className="sr-only">{title}</caption>
              <thead className="text-xs text-muted-foreground">
                <tr>
                  <th scope="col" className="py-1 pr-3 font-medium">
                    Group
                  </th>
                  <th scope="col" className="py-1 pr-3 text-right font-medium">
                    {valueLabel}
                  </th>
                  {data.some((d) => d.detail) && (
                    <th scope="col" className="py-1 font-medium">
                      Details
                    </th>
                  )}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {data.map((d) => (
                  <tr key={d.label}>
                    <th scope="row" className="py-1.5 pr-3 font-normal">
                      {d.label}
                    </th>
                    <td className="py-1.5 pr-3 text-right tabular-nums">{fmt(d.value)}</td>
                    {data.some((x) => x.detail) && <td className="py-1.5 text-xs text-muted-foreground">{d.detail}</td>}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          children
        )}
      </div>
    </figure>
  );
}

function Tooltip({ datum, valueLabel }: { datum: Datum | null; valueLabel: string }) {
  return (
    <p className="mt-2 min-h-5 text-xs text-muted-foreground" aria-live="polite">
      {datum ? (
        <>
          <strong className="text-foreground">{datum.label}</strong>: {valueLabel} {fmt(datum.value)}
          {datum.detail ? ` · ${datum.detail}` : ""}
        </>
      ) : (
        "Hover or focus the chart for exact values."
      )}
    </p>
  );
}

/** Horizontal bar chart: best for comparing categories with long labels. */
export function BarChart({ title, description, data, valueLabel = "Value", plain }: { title: string; description?: string; data: Datum[]; valueLabel?: string; plain?: boolean }) {
  const [active, setActive] = useState<number | null>(null);
  const max = Math.max(0, ...data.map((d) => d.value));
  const min = Math.min(0, ...data.map((d) => d.value));
  const span = max - min || 1;
  return (
    <ChartFrame title={title} description={description} data={data} valueLabel={valueLabel} plain={plain}>
      <ul className="space-y-1.5" role="list">
        {data.map((d, i) => {
          const left = ((Math.min(0, d.value) - min) / span) * 100;
          const width = (Math.abs(d.value) / span) * 100;
          return (
            <li key={`${d.label}-${i}`} className="grid grid-cols-[minmax(0,9rem)_1fr_auto] items-center gap-2 text-xs sm:grid-cols-[minmax(0,12rem)_1fr_auto]">
              <span className="truncate text-muted-foreground" title={d.label}>
                {d.label}
              </span>
              <button
                type="button"
                className="relative block h-5 w-full rounded-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
                onMouseEnter={() => setActive(i)}
                onMouseLeave={() => setActive(null)}
                onFocus={() => setActive(i)}
                onBlur={() => setActive(null)}
                aria-label={`${d.label}: ${fmt(d.value)}`}
              >
                <span className="absolute inset-y-0 rounded-r-[4px] transition-[width] duration-300" style={{ left: `${left}%`, width: `${Math.max(width, d.value === 0 ? 0 : 0.6)}%`, background: "linear-gradient(90deg, color-mix(in oklab, var(--viz-1) 70%, transparent), var(--viz-1))", opacity: active === null || active === i ? 1 : 0.55 }} />
              </button>
              <span className="w-16 text-right tabular-nums text-foreground">{fmt(d.value)}</span>
            </li>
          );
        })}
      </ul>
      <Tooltip datum={active === null ? null : data[active]!} valueLabel={valueLabel} />
    </ChartFrame>
  );
}

/** Vertical columns, a line or a filled area: used for histograms and time series. */
export function ColumnChart({ title, description, data, valueLabel = "Value", line: lineProp = false, area = false, plain }: { title: string; description?: string; data: Datum[]; valueLabel?: string; line?: boolean; area?: boolean; plain?: boolean }) {
  const [active, setActive] = useState<number | null>(null);
  const gid = useId().replace(/:/g, "");
  const line = lineProp || area;
  const W = 640;
  const H = 220;
  const pad = { l: 44, r: 10, t: 10, b: 46 };
  const max = Math.max(0, ...data.map((d) => d.value)) || 1;
  const min = Math.min(0, ...data.map((d) => d.value));
  const iw = W - pad.l - pad.r;
  const ih = H - pad.t - pad.b;
  const y = (v: number) => pad.t + ih - ((v - min) / (max - min || 1)) * ih;
  const step = iw / Math.max(1, data.length);
  const bw = Math.max(2, step - 2);
  const ticks = [min, min + (max - min) / 2, max];
  const labelEvery = Math.max(1, Math.ceil(data.length / 8));
  const points = data.map((d, i) => `${pad.l + step * i + step / 2},${y(d.value)}`).join(" ");
  const areaPath = data.length ? `M ${pad.l + step / 2},${y(0)} L ${points.replace(/ /g, " L ")} L ${pad.l + step * (data.length - 1) + step / 2},${y(0)} Z` : "";
  return (
    <ChartFrame title={title} description={description} data={data} valueLabel={valueLabel} plain={plain}>
      <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full" role="img" aria-label={`${title}. ${data.length} points; use Show table for values.`}>
        <defs>
          <linearGradient id={`${gid}-fill`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--viz-1)" stopOpacity={0.35} />
            <stop offset="100%" stopColor="var(--viz-1)" stopOpacity={0.02} />
          </linearGradient>
          <linearGradient id={`${gid}-col`} x1="0" x2="0" y1="0" y2="1">
            <stop offset="0%" stopColor="var(--viz-1)" stopOpacity={1} />
            <stop offset="100%" stopColor="var(--viz-1)" stopOpacity={0.7} />
          </linearGradient>
        </defs>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={y(t)} y2={y(t)} stroke="var(--border)" strokeWidth={1} />
            <text x={pad.l - 6} y={y(t) + 4} textAnchor="end" fontSize={10} fill="var(--muted-foreground)">
              {fmt(Number(t.toPrecision(4)))}
            </text>
          </g>
        ))}
        {area && <path d={areaPath} fill={`url(#${gid}-fill)`} />}
        {line ? <polyline points={points} fill="none" stroke="var(--viz-1)" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" /> : null}
        {active !== null && <line x1={pad.l + step * active + step / 2} x2={pad.l + step * active + step / 2} y1={pad.t} y2={pad.t + ih} stroke="var(--muted-foreground)" strokeOpacity={0.4} strokeDasharray="3 3" />}
        {data.map((d, i) => {
          const x = pad.l + step * i + (step - bw) / 2;
          return (
            <g key={`${d.label}-${i}`} onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)}>
              {line ? (
                <circle cx={pad.l + step * i + step / 2} cy={y(d.value)} r={active === i ? 5 : 3.5} fill="var(--viz-1)" stroke="var(--surface)" strokeWidth={2} />
              ) : (
                <rect x={x} y={Math.min(y(d.value), y(0))} width={bw} height={Math.max(d.value === 0 ? 0 : 1, Math.abs(y(0) - y(d.value)))} rx={Math.min(4, bw / 2)} fill={`url(#${gid}-col)`} opacity={active === null || active === i ? 1 : 0.55} />
              )}
              <rect role="img" x={pad.l + step * i} y={pad.t} width={step} height={ih} fill="transparent" tabIndex={0} aria-label={`${d.label}: ${fmt(d.value)}`} onFocus={() => setActive(i)} onBlur={() => setActive(null)} />
              {i % labelEvery === 0 && (
                <text x={pad.l + step * i + step / 2} y={H - pad.b + 14} textAnchor="end" fontSize={10} fill="var(--muted-foreground)" transform={`rotate(-30 ${pad.l + step * i + step / 2} ${H - pad.b + 14})`}>
                  {d.label.length > 14 ? `${d.label.slice(0, 13)}…` : d.label}
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <Tooltip datum={active === null ? null : data[active]!} valueLabel={valueLabel} />
    </ChartFrame>
  );
}

/** Donut for a small number of parts of a whole (≤ 8 slices including "Other"). */
export function DonutChart({ title, description, data, valueLabel = "Count", plain }: { title: string; description?: string; data: Datum[]; valueLabel?: string; plain?: boolean }) {
  const [active, setActive] = useState<number | null>(null);
  const slices = data.filter((d) => d.value > 0).slice(0, 8);
  const total = slices.reduce((s, d) => s + d.value, 0) || 1;
  const R = 70;
  const r = 44;
  let angle = -Math.PI / 2;
  const arc = (a0: number, a1: number) => {
    const large = a1 - a0 > Math.PI ? 1 : 0;
    const p = (rad: number, a: number) => `${100 + rad * Math.cos(a)} ${100 + rad * Math.sin(a)}`;
    return `M ${p(R, a0)} A ${R} ${R} 0 ${large} 1 ${p(R, a1)} L ${p(r, a1)} A ${r} ${r} 0 ${large} 0 ${p(r, a0)} Z`;
  };
  return (
    <ChartFrame title={title} description={description} data={data} valueLabel={valueLabel} plain={plain}>
      <div className="flex flex-col items-center gap-4 sm:flex-row">
        <svg viewBox="0 0 200 200" className="size-44 shrink-0" role="img" aria-label={`${title}: ${slices.map((s) => `${s.label} ${Math.round((s.value / total) * 100)}%`).join(", ")}`}>
          {slices.length === 1 ? (
            <circle cx={100} cy={100} r={(R + r) / 2} fill="none" stroke="var(--viz-1)" strokeWidth={R - r} />
          ) : (
            slices.map((s, i) => {
              const a0 = angle;
              const a1 = angle + (s.value / total) * Math.PI * 2;
              angle = a1;
              return <path key={s.label} d={arc(a0, a1)} fill={`var(--viz-${(i % 8) + 1})`} stroke="var(--surface)" strokeWidth={2} opacity={active === null || active === i ? 1 : 0.6} onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)} />;
            })
          )}
          <text x={100} y={98} textAnchor="middle" fontSize={fmt(total).length > 9 ? 13 : fmt(total).length > 6 ? 16 : 20} fontWeight={600} fill="var(--foreground)">
            {fmt(total)}
          </text>
          <text x={100} y={116} textAnchor="middle" fontSize={10} fill="var(--muted-foreground)">
            total
          </text>
        </svg>
        <ul className="w-full space-y-1 text-xs">
          {slices.map((s, i) => (
            <li key={s.label}>
              <button type="button" className={cn("flex w-full items-center gap-2 rounded px-1.5 py-1 text-left hover:bg-accent", active === i && "bg-accent")} onMouseEnter={() => setActive(i)} onMouseLeave={() => setActive(null)} onFocus={() => setActive(i)} onBlur={() => setActive(null)}>
                <span className="size-3 shrink-0 rounded-sm" style={{ background: `var(--viz-${(i % 8) + 1})` }} aria-hidden />
                <span className="min-w-0 flex-1 truncate">{s.label}</span>
                <span className="tabular-nums text-muted-foreground">
                  {fmt(s.value)} · {Math.round((s.value / total) * 100)}%
                </span>
              </button>
            </li>
          ))}
        </ul>
      </div>
    </ChartFrame>
  );
}
