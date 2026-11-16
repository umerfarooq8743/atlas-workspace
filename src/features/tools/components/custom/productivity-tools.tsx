"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Flag, Pause, Play, RotateCcw, Shuffle, SkipForward, Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Segmented, Switch } from "@/components/ui/primitives";
import { downloadText } from "@/lib/export/download";
import { cn } from "@/lib/utils";
import {
  addToDate,
  ageOn,
  convertUnit,
  dateDiff,
  discount,
  formatDateOnly,
  formatDuration,
  formatNumber,
  formatOffset,
  loan,
  nextPomodoroPhase,
  parseDateOnly,
  percent,
  phaseMinutes,
  tipSplit,
  UNIT_GROUPS,
  WORLD_CITIES,
  zoneOffsetMinutes,
  type PercentMode,
  type PomodoroConfig,
  type PomodoroPhase,
} from "../../transformations/calculators";
import { pickRandom, randomIntegers, shuffle } from "../../transformations/generators";
import { BigResult, ErrorText, NumberField, PrivacyNote, SelectField, ToolBar } from "./kit";
import { CopyField, Panel, StatGrid } from "./shared";

const n = (v: number | "") => (v === "" ? NaN : v);
const money = (v: number) => v.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/* --------------------------------- Percentage --------------------------------- */

const PERCENT_MODES: Array<{ id: PercentMode; a: string; b: string; render: (a: number, b: number, r: number) => string; unit?: string }> = [
  { id: "of", a: "Percent", b: "Of value", render: (a, b, r) => `${formatNumber(a)}% of ${formatNumber(b)} = ${formatNumber(r)}` },
  { id: "is-what-percent", a: "Value", b: "Of total", render: (a, b, r) => `${formatNumber(a)} is ${formatNumber(r)}% of ${formatNumber(b)}`, unit: "%" },
  { id: "change", a: "From", b: "To", render: (a, b, r) => `${formatNumber(a)} → ${formatNumber(b)} is a ${r >= 0 ? "+" : ""}${formatNumber(r)}% change`, unit: "%" },
  { id: "increase", a: "Value", b: "Increase by %", render: (a, b, r) => `${formatNumber(a)} + ${formatNumber(b)}% = ${formatNumber(r)}` },
  { id: "decrease", a: "Value", b: "Decrease by %", render: (a, b, r) => `${formatNumber(a)} − ${formatNumber(b)}% = ${formatNumber(r)}` },
];

const PERCENT_LABELS: Record<PercentMode, string> = { of: "X% of Y", "is-what-percent": "X is what % of Y", change: "% change", increase: "Increase", decrease: "Decrease" };

export function PercentageCalculatorTool() {
  const [values, setValues] = useState<Record<PercentMode, [number | "", number | ""]>>({ of: [15, 240], "is-what-percent": [36, 240], change: [80, 100], increase: [250, 12], decrease: [250, 12] });
  return (
    <div className="grid gap-4 md:grid-cols-2">
      {PERCENT_MODES.map((m) => {
        const [a, b] = values[m.id];
        const r = percent(m.id, n(a), n(b));
        const set = (i: 0 | 1, v: number | "") => setValues((s) => ({ ...s, [m.id]: (i === 0 ? [v, s[m.id][1]] : [s[m.id][0], v]) as [number | "", number | ""] }));
        return (
          <Panel key={m.id} title={PERCENT_LABELS[m.id]}>
            <div className="grid grid-cols-2 gap-3">
              <NumberField label={m.a} value={a} onChange={(v) => set(0, v)} />
              <NumberField label={m.b} value={b} onChange={(v) => set(1, v)} />
            </div>
            <div className="mt-3" aria-live="polite">
              {r.ok ? (
                <CopyField label="Result" value={`${formatNumber(r.value)}${m.unit ?? ""}`} />
              ) : (
                <ErrorText>{r.error}</ErrorText>
              )}
              {r.ok && <p className="mt-2 text-sm text-muted-foreground">{m.render(n(a), n(b), r.value)}</p>}
            </div>
          </Panel>
        );
      })}
    </div>
  );
}

/* ---------------------------------- Discount ---------------------------------- */

export function DiscountCalculatorTool() {
  const [price, setPrice] = useState<number | "">(120);
  const [off, setOff] = useState<number | "">(25);
  const [extra, setExtra] = useState<number | "">(0);
  const [tax, setTax] = useState<number | "">(0);
  const r = discount(n(price), n(off), Number(extra) || 0, Number(tax) || 0);
  return (
    <div className="grid gap-4 lg:grid-cols-[22rem_1fr]">
      <Panel title="Price">
        <div className="space-y-3">
          <NumberField label="Original price" value={price} min={0} onChange={setPrice} />
          <NumberField label="Discount" value={off} min={0} max={100} onChange={setOff} suffix="%" />
          <NumberField label="Extra discount (stacked)" value={extra} min={0} max={100} onChange={setExtra} suffix="%" hint="Applied after the first discount, e.g. an extra 10% at checkout." />
          <NumberField label="Sales tax / VAT" value={tax} min={0} onChange={setTax} suffix="%" />
        </div>
      </Panel>
      <div className="space-y-4" aria-live="polite">
        {r.ok ? (
          <>
            <BigResult label="You pay" value={money(r.value.finalPrice)} copyValue={r.value.finalPrice.toFixed(2)} sub={`You save ${money(r.value.saved)} (${formatNumber(r.value.effectivePercent, 4)}% overall)`} />
            <StatGrid
              stats={[
                { label: "Original", value: money(n(price)) },
                { label: "Savings", value: money(r.value.saved) },
                { label: "Tax", value: money(r.value.taxAmount) },
              ]}
              className="lg:grid-cols-3"
            />
            {Number(extra) > 0 && <p className="text-sm text-muted-foreground">Stacked discounts multiply: {off}% then {extra}% is {formatNumber(r.value.effectivePercent, 4)}% off, not {Number(off) + Number(extra)}%.</p>}
          </>
        ) : (
          <ErrorText>{r.error}</ErrorText>
        )}
      </div>
    </div>
  );
}

/* --------------------------------- Tip & split -------------------------------- */

export function TipSplitTool() {
  const [bill, setBill] = useState<number | "">(86.4);
  const [tip, setTip] = useState<number | "">(15);
  const [people, setPeople] = useState<number | "">(3);
  const [roundUp, setRoundUp] = useState(false);
  const r = tipSplit(n(bill), n(tip), n(people), roundUp ? 1 : 0);
  return (
    <div className="grid gap-4 lg:grid-cols-[22rem_1fr]">
      <Panel title="Bill">
        <div className="space-y-3">
          <NumberField label="Bill amount" value={bill} min={0} onChange={setBill} />
          <div>
            <NumberField label="Tip" value={tip} min={0} max={100} onChange={setTip} suffix="%" />
            <div className="mt-2 flex flex-wrap gap-1.5">
              {[0, 10, 12.5, 15, 18, 20].map((t) => (
                <Button key={t} size="xs" variant={tip === t ? "primary" : "secondary"} onClick={() => setTip(t)} aria-pressed={tip === t}>
                  {t}%
                </Button>
              ))}
            </div>
          </div>
          <NumberField label="People" value={people} min={1} step={1} onChange={setPeople} />
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={roundUp} onCheckedChange={setRoundUp} /> Round each share up to a whole amount
          </label>
        </div>
      </Panel>
      <div className="space-y-4" aria-live="polite">
        {r.ok ? (
          <>
            <BigResult label="Each person pays" value={money(r.value.roundedPerPerson)} copyValue={r.value.roundedPerPerson.toFixed(2)} sub={roundUp && r.value.roundingExtra > 0.004 ? `Rounding adds ${money(r.value.roundingExtra)} to the tip` : undefined} />
            <StatGrid
              stats={[
                { label: "Tip", value: money(r.value.tip) },
                { label: "Total", value: money(r.value.total) },
                { label: "Exact share", value: money(r.value.perPerson) },
              ]}
              className="lg:grid-cols-3"
            />
          </>
        ) : (
          <ErrorText>{r.error}</ErrorText>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------ Loan ------------------------------------ */

export function LoanCalculatorTool() {
  const [amount, setAmount] = useState<number | "">(25000);
  const [rate, setRate] = useState<number | "">(7.5);
  const [term, setTerm] = useState<number | "">(5);
  const [unit, setUnit] = useState<"years" | "months">("years");
  const months = unit === "years" ? Math.round(n(term) * 12) : n(term);
  const r = useMemo(() => loan(n(amount), n(rate), months), [amount, rate, months]);
  const yearly = useMemo(() => {
    if (!r.ok) return [];
    const rows: Array<{ year: number; principal: number; interest: number; balance: number }> = [];
    for (const p of r.value.schedule) {
      const y = Math.ceil(p.period / 12);
      const row = rows[y - 1] ?? (rows[y - 1] = { year: y, principal: 0, interest: 0, balance: 0 });
      row.principal += p.principal;
      row.interest += p.interest;
      row.balance = p.balance;
    }
    return rows;
  }, [r]);

  return (
    <div className="grid gap-4 lg:grid-cols-[22rem_1fr]">
      <Panel title="Loan">
        <div className="space-y-3">
          <NumberField label="Amount" value={amount} min={0} onChange={setAmount} />
          <NumberField label="Annual interest rate" value={rate} min={0} max={100} onChange={setRate} suffix="%" />
          <div className="flex items-end gap-2">
            <NumberField label="Term" value={term} min={1} onChange={setTerm} className="flex-1" />
            <Segmented label="Term unit" value={unit} onValueChange={setUnit} options={[{ value: "years", label: "Years" }, { value: "months", label: "Months" }]} />
          </div>
        </div>
        <PrivacyNote>
          <span className="mt-4 block">Fixed-rate loan with monthly payments. Real offers may include fees, insurance or variable rates.</span>
        </PrivacyNote>
      </Panel>
      <div className="space-y-4" aria-live="polite">
        {r.ok ? (
          <>
            <BigResult label="Monthly payment" value={money(r.value.payment)} copyValue={r.value.payment.toFixed(2)} />
            <StatGrid
              stats={[
                { label: "Total paid", value: money(r.value.totalPaid) },
                { label: "Total interest", value: money(r.value.totalInterest) },
                { label: "Payments", value: r.value.schedule.length },
              ]}
              className="lg:grid-cols-3"
            />
            <Panel
              title="Amortisation by year"
              actions={
                <Button size="xs" variant="subtle" onClick={() => downloadText(["Period,Payment,Principal,Interest,Balance", ...r.value.schedule.map((p) => [p.period, p.payment, p.principal, p.interest, p.balance].map((x) => x.toFixed(2)).join(","))].join("\n"), "amortisation", "csv")}>
                  Download CSV
                </Button>
              }
            >
              <div className="scrollbar-thin max-h-72 overflow-auto">
                <table className="w-full text-right text-[13px] tabular-nums">
                  <thead className="sticky top-0 bg-surface text-xs text-muted-foreground">
                    <tr>
                      <th scope="col" className="py-1.5 text-left font-medium">Year</th>
                      <th scope="col" className="py-1.5 font-medium">Principal</th>
                      <th scope="col" className="py-1.5 font-medium">Interest</th>
                      <th scope="col" className="py-1.5 font-medium">Balance</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {yearly.map((y) => (
                      <tr key={y.year}>
                        <td className="py-1.5 text-left">{y.year}</td>
                        <td className="py-1.5">{money(y.principal)}</td>
                        <td className="py-1.5">{money(y.interest)}</td>
                        <td className="py-1.5">{money(y.balance)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Panel>
          </>
        ) : (
          <ErrorText>{r.error}</ErrorText>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------ Dates ----------------------------------- */

function todayIso() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

const subscribeNever = () => () => {};

export function DateCalculatorTool() {
  // Today differs between the build and the browser, so read it after hydration.
  const today = useSyncExternalStore(subscribeNever, todayIso, () => "2026-01-01");
  const [mode, setMode] = useState<"between" | "add" | "age">("between");
  const [a, setA] = useState("");
  const [b, setB] = useState("2026-12-31");
  const [includeEnd, setIncludeEnd] = useState(false);
  const [amount, setAmount] = useState({ years: 0, months: 0, weeks: 0, days: 30 });
  const [sign, setSign] = useState<"add" | "subtract">("add");
  const [business, setBusiness] = useState(false);
  const [birth, setBirth] = useState("1995-06-15");

  const start = parseDateOnly(a || today);
  const end = parseDateOnly(b);
  const diff = start && end ? dateDiff(start, end, includeEnd) : null;
  const k = sign === "add" ? 1 : -1;
  const added = start ? addToDate(start, { years: k * amount.years, months: k * amount.months, weeks: k * amount.weeks, days: k * amount.days }, business) : null;
  const birthDate = parseDateOnly(birth);
  const age = birthDate && start ? ageOn(birthDate, start) : null;
  const long = (d: Date) => d.toLocaleDateString(undefined, { weekday: "long", year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });

  const dateInput = (label: string, value: string, set: (v: string) => void) => (
    <label className="flex flex-col gap-1.5 text-[13px] font-medium">
      {label}
      <Input type="date" value={value} onChange={(e) => set(e.target.value)} />
    </label>
  );

  return (
    <div className="space-y-4">
      <Segmented label="Calculation" value={mode} onValueChange={setMode} options={[{ value: "between", label: "Days between" }, { value: "add", label: "Add / subtract" }, { value: "age", label: "Age" }]} />
      {mode === "between" && (
        <div className="grid gap-4 lg:grid-cols-[22rem_1fr]">
          <Panel title="Dates">
            <div className="space-y-3">
              {dateInput("Start date", a || today, setA)}
              {dateInput("End date", b, setB)}
              <label className="flex items-center gap-2 text-sm">
                <Switch checked={includeEnd} onCheckedChange={setIncludeEnd} /> Include the end date
              </label>
            </div>
          </Panel>
          <div aria-live="polite" className="space-y-4">
            {diff ? (
              <>
                <BigResult label={diff.negative ? "Days (end is before start)" : "Days"} value={diff.days.toLocaleString()} copyValue={String(diff.days)} sub={`${diff.years} years, ${diff.months} months, ${diff.monthDays} days`} />
                <StatGrid
                  stats={[
                    { label: "Weeks", value: `${diff.weeks} wk ${diff.remainderDays} d` },
                    { label: "Business days", value: diff.businessDays, hint: "Mon–Fri, no holidays" },
                    { label: "Hours", value: (diff.days * 24).toLocaleString() },
                  ]}
                  className="lg:grid-cols-3"
                />
              </>
            ) : (
              <ErrorText>Enter two valid dates.</ErrorText>
            )}
          </div>
        </div>
      )}
      {mode === "add" && (
        <div className="grid gap-4 lg:grid-cols-[22rem_1fr]">
          <Panel title="Start and amount">
            <div className="space-y-3">
              {dateInput("Start date", a || today, setA)}
              <Segmented label="Direction" value={sign} onValueChange={setSign} options={[{ value: "add", label: "Add" }, { value: "subtract", label: "Subtract" }]} />
              <div className="grid grid-cols-2 gap-3">
                {(["years", "months", "weeks", "days"] as const).map((key) => (
                  <NumberField key={key} label={key[0]!.toUpperCase() + key.slice(1)} value={amount[key]} min={0} step={1} onChange={(v) => setAmount((s) => ({ ...s, [key]: Math.max(0, Math.round(Number(v) || 0)) }))} />
                ))}
              </div>
              <label className="flex items-center gap-2 text-sm">
                <Switch checked={business} onCheckedChange={setBusiness} /> Count days as business days
              </label>
            </div>
          </Panel>
          <div aria-live="polite">{added ? <BigResult label="Result" value={formatDateOnly(added)} copyValue={formatDateOnly(added)} sub={long(added)} /> : <ErrorText>Enter a valid start date.</ErrorText>}</div>
        </div>
      )}
      {mode === "age" && (
        <div className="grid gap-4 lg:grid-cols-[22rem_1fr]">
          <Panel title="Birth date">
            <div className="space-y-3">
              {dateInput("Date of birth", birth, setBirth)}
              {dateInput("Age on", a || today, setA)}
            </div>
          </Panel>
          <div aria-live="polite">
            {age?.ok ? <BigResult label="Age" value={`${age.value.years} years`} sub={`${age.value.months} months and ${age.value.days} days · ${age.value.totalDays.toLocaleString()} days in total`} /> : <ErrorText>{age && !age.ok ? age.error : "Enter valid dates."}</ErrorText>}
          </div>
        </div>
      )}
    </div>
  );
}

/* -------------------------------- Unit converter ------------------------------- */

export function UnitConverterTool({ initialGroup = "length" }: { initialGroup?: string }) {
  const [group, setGroup] = useState(initialGroup);
  const units = UNIT_GROUPS[group]!.units;
  const [from, setFrom] = useState(units[2]?.id ?? units[0]!.id);
  const [value, setValue] = useState<number | "">(1);
  const fromUnit = units.some((u) => u.id === from) ? from : units[0]!.id;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Unit type">
        {Object.entries(UNIT_GROUPS).map(([id, g]) => (
          <Button
            key={id}
            role="tab"
            aria-selected={group === id}
            size="sm"
            variant={group === id ? "primary" : "secondary"}
            onClick={() => {
              setGroup(id);
              setFrom(UNIT_GROUPS[id]!.units[Math.min(2, UNIT_GROUPS[id]!.units.length - 1)]!.id);
            }}
          >
            {g.label}
          </Button>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-[22rem_1fr]">
        <Panel title="Convert">
          <div className="space-y-3">
            <NumberField label="Value" value={value} onChange={setValue} />
            <SelectField label="From" value={fromUnit} onChange={setFrom} options={units.map((u) => ({ value: u.id, label: u.label }))} />
          </div>
        </Panel>
        <Panel title="Results">
          <ul className="divide-y divide-border" aria-live="polite">
            {units
              .filter((u) => u.id !== fromUnit)
              .map((u) => {
                const r = convertUnit(group, n(value), fromUnit, u.id);
                return (
                  <li key={u.id} className="flex items-center justify-between gap-4 py-2">
                    <span className="text-sm text-muted-foreground">{u.label}</span>
                    <span className={cn("font-mono text-sm tabular-nums", !r.ok && "text-destructive")}>{r.ok ? formatNumber(r.value) : r.error}</span>
                  </li>
                );
              })}
          </ul>
        </Panel>
      </div>
    </div>
  );
}

export function DataSizeConverterTool() {
  return <UnitConverterTool initialGroup="data" />;
}

/* --------------------------------- World clock -------------------------------- */

function useNow(intervalMs: number) {
  return useSyncExternalStore(
    (cb) => {
      const id = setInterval(cb, intervalMs);
      return () => clearInterval(id);
    },
    () => Math.floor(Date.now() / intervalMs) * intervalMs,
    () => 0,
  );
}

const ALL_ZONES: string[] = (() => {
  try {
    return (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.("timeZone") ?? WORLD_CITIES.map((c) => c.zone);
  } catch {
    return WORLD_CITIES.map((c) => c.zone);
  }
})();

export function WorldClockTool() {
  const now = useNow(1000);
  const [zones, setZones] = useState<string[]>(["America/New_York", "Europe/London", "Asia/Dubai", "Asia/Karachi", "Asia/Singapore", "Asia/Tokyo"]);
  const [adding, setAdding] = useState("Australia/Sydney");
  const [offsetHours, setOffsetHours] = useState(0);
  const local = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const at = new Date(now + offsetHours * 3_600_000);

  return (
    <div className="space-y-4">
      <ToolBar>
        <label className="flex min-w-60 flex-1 flex-col gap-2 text-[13px]">
          Plan a time: {offsetHours === 0 ? "now" : `${offsetHours > 0 ? "+" : ""}${offsetHours} h from now`}
          <input type="range" min={-24} max={24} step={0.5} value={offsetHours} onChange={(e) => setOffsetHours(Number(e.target.value))} aria-label="Hours from now" className="accent-[var(--primary)]" />
        </label>
        <div className="flex w-full flex-wrap items-end gap-2 sm:w-auto">
          <SelectField label="Add a time zone" value={adding} onChange={setAdding} options={ALL_ZONES.map((z) => ({ value: z, label: z.replace(/_/g, " ") }))} className="w-full min-w-0 sm:w-64" />
          <Button variant="secondary" onClick={() => setZones((z) => (z.includes(adding) ? z : [...z, adding]))}>
            <Plus /> Add
          </Button>
        </div>
      </ToolBar>
      {now === 0 ? (
        <div className="h-40 animate-pulse rounded-xl bg-muted" aria-busy="true" />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {[local, ...zones.filter((z) => z !== local)].map((zone) => {
            const hour = Number(new Intl.DateTimeFormat("en-US", { timeZone: zone, hour: "numeric", hourCycle: "h23" }).format(at));
            const working = hour >= 9 && hour < 18;
            const night = hour < 7 || hour >= 22;
            const offset = zoneOffsetMinutes(zone, at);
            const rel = (offset - zoneOffsetMinutes(local, at)) / 60;
            return (
              <li key={zone} className="relative rounded-xl border border-border bg-surface p-4 shadow-xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-semibold">
                      {zone.split("/").pop()!.replace(/_/g, " ")} {zone === local && <span className="text-xs font-normal text-primary">· you</span>}
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {formatOffset(offset)}
                      {zone !== local && ` · ${rel === 0 ? "same time" : `${rel > 0 ? "+" : ""}${rel} h`}`}
                    </p>
                  </div>
                  {zone !== local && (
                    <Button size="icon-xs" variant="subtle" aria-label={`Remove ${zone}`} onClick={() => setZones((z) => z.filter((x) => x !== zone))}>
                      <X />
                    </Button>
                  )}
                </div>
                <p className="mt-3 font-display text-4xl tabular-nums tracking-tight">{at.toLocaleTimeString(undefined, { timeZone: zone, hour: "2-digit", minute: "2-digit" })}</p>
                <p className="mt-1 flex items-center gap-2 text-xs text-muted-foreground">
                  {at.toLocaleDateString(undefined, { timeZone: zone, weekday: "short", month: "short", day: "numeric" })}
                  <span className={cn("rounded-full px-2 py-0.5", working ? "bg-success-soft text-success" : night ? "bg-muted" : "bg-warning-soft")}>{working ? "Working hours" : night ? "Night" : "Outside hours"}</span>
                </p>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/* ----------------------------------- Timers ----------------------------------- */

/** Current high-resolution time, refreshed every animation frame while `running`. */
function useFrameClock(running: boolean): number {
  const [now, setNow] = useState(0);
  useEffect(() => {
    if (!running) return;
    let raf = 0;
    const loop = () => {
      setNow(performance.now());
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [running]);
  return now;
}

function beep() {
  try {
    const ctx = new AudioContext();
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.frequency.value = 880;
    g.gain.setValueAtTime(0.2, ctx.currentTime);
    g.gain.exponentialRampToValueAtTime(0.0001, ctx.currentTime + 0.6);
    o.connect(g).connect(ctx.destination);
    o.start();
    o.stop(ctx.currentTime + 0.6);
  } catch {
    /* audio unavailable */
  }
}

/** Elapsed-time clock based on timestamps, so it stays accurate in background tabs. */
function useStopwatch() {
  const [startedAt, setStartedAt] = useState<number | null>(null);
  const [accumulated, setAccumulated] = useState(0);
  const now = useFrameClock(startedAt !== null);
  const elapsed = accumulated + (startedAt !== null ? Math.max(0, now - startedAt) : 0);
  return {
    running: startedAt !== null,
    elapsed,
    start: () => setStartedAt(performance.now()),
    pause: () => {
      if (startedAt === null) return;
      setAccumulated((a) => a + performance.now() - startedAt);
      setStartedAt(null);
    },
    reset: () => {
      setStartedAt(null);
      setAccumulated(0);
    },
  };
}

export function StopwatchTimerTool() {
  const [mode, setMode] = useState<"stopwatch" | "countdown">("stopwatch");
  return (
    <div className="space-y-4">
      <Segmented label="Mode" value={mode} onValueChange={setMode} options={[{ value: "stopwatch", label: "Stopwatch" }, { value: "countdown", label: "Countdown" }]} />
      {mode === "stopwatch" ? <Stopwatch /> : <Countdown />}
    </div>
  );
}

function Stopwatch() {
  const sw = useStopwatch();
  const [laps, setLaps] = useState<number[]>([]);
  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
      <div className="flex flex-col items-center justify-center rounded-2xl border border-border bg-surface px-6 py-14 shadow-xs">
        <p className="font-mono text-5xl tabular-nums tracking-tight sm:text-7xl" aria-live="off">
          {formatDuration(sw.elapsed, true)}
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-2">
          <Button size="lg" variant="primary" onClick={sw.running ? sw.pause : sw.start}>
            {sw.running ? <Pause /> : <Play />} {sw.running ? "Pause" : sw.elapsed ? "Resume" : "Start"}
          </Button>
          <Button size="lg" variant="secondary" disabled={!sw.running} onClick={() => setLaps((l) => [...l, sw.elapsed])}>
            <Flag /> Lap
          </Button>
          <Button
            size="lg"
            variant="secondary"
            onClick={() => {
              sw.reset();
              setLaps([]);
            }}
          >
            <RotateCcw /> Reset
          </Button>
        </div>
      </div>
      <Panel title={`Laps (${laps.length})`}>
        {laps.length === 0 ? (
          <p className="text-sm text-muted-foreground">Press Lap while running.</p>
        ) : (
          <ol className="scrollbar-thin max-h-72 divide-y divide-border overflow-auto font-mono text-sm tabular-nums">
            {laps
              .map((t, i) => ({ i, t, split: t - (laps[i - 1] ?? 0) }))
              .reverse()
              .map((l) => (
                <li key={l.i} className="flex justify-between py-1.5">
                  <span className="text-muted-foreground">#{l.i + 1}</span>
                  <span>+{formatDuration(l.split, true)}</span>
                  <span>{formatDuration(l.t, true)}</span>
                </li>
              ))}
          </ol>
        )}
      </Panel>
    </div>
  );
}

function Countdown() {
  const [minutes, setMinutes] = useState<number | "">(5);
  const [seconds, setSeconds] = useState<number | "">(0);
  const total = ((Number(minutes) || 0) * 60 + (Number(seconds) || 0)) * 1000;
  const sw = useStopwatch();
  const remaining = Math.max(0, total - sw.elapsed);
  const done = sw.elapsed > 0 && remaining === 0;
  const fired = useRef(false);
  useEffect(() => {
    if (done && !fired.current) {
      fired.current = true;
      sw.pause();
      beep();
      if (typeof Notification !== "undefined" && Notification.permission === "granted") new Notification("Timer finished");
    }
    if (!done) fired.current = false;
  }, [done, sw]);
  const pct = total ? (remaining / total) * 100 : 0;

  return (
    <div className="flex flex-col items-center rounded-2xl border border-border bg-surface px-6 py-12 shadow-xs">
      <div className="relative grid size-52 place-items-center rounded-full sm:size-64" style={{ background: `conic-gradient(var(--primary) ${pct}%, var(--muted) 0)` }}>
        <div className="grid size-44 place-items-center rounded-full bg-surface sm:size-56">
          <p className={cn("font-mono text-5xl tabular-nums", done && "text-primary")} role="timer" aria-live={done ? "assertive" : "off"}>
            {done ? "Done" : formatDuration(remaining)}
          </p>
        </div>
      </div>
      {!sw.running && sw.elapsed === 0 && (
        <div className="mt-6 flex items-end gap-3">
          <NumberField label="Minutes" value={minutes} min={0} max={1440} onChange={setMinutes} className="w-24" />
          <NumberField label="Seconds" value={seconds} min={0} max={59} onChange={setSeconds} className="w-24" />
          <div className="flex gap-1.5">
            {[1, 5, 10, 25].map((m) => (
              <Button
                key={m}
                size="sm"
                variant="secondary"
                onClick={() => {
                  setMinutes(m);
                  setSeconds(0);
                }}
              >
                {m}m
              </Button>
            ))}
          </div>
        </div>
      )}
      <div className="mt-6 flex flex-wrap justify-center gap-2">
        <Button size="lg" variant="primary" disabled={!total || done} onClick={sw.running ? sw.pause : sw.start}>
          {sw.running ? <Pause /> : <Play />} {sw.running ? "Pause" : sw.elapsed ? "Resume" : "Start"}
        </Button>
        <Button size="lg" variant="secondary" onClick={sw.reset}>
          <RotateCcw /> Reset
        </Button>
      </div>
      <p className="mt-4 text-xs text-muted-foreground">A short tone plays when the timer ends. Keep this tab open.</p>
    </div>
  );
}

const PHASE_LABEL: Record<PomodoroPhase, string> = { focus: "Focus", short: "Short break", long: "Long break" };

export function PomodoroTool() {
  const [cfg, setCfg] = useState<PomodoroConfig>({ focus: 25, shortBreak: 5, longBreak: 15, cyclesBeforeLong: 4 });
  const [phase, setPhase] = useState<PomodoroPhase>("focus");
  const [completed, setCompleted] = useState(0);
  const sw = useStopwatch();
  const total = phaseMinutes(phase, cfg) * 60_000;
  const remaining = Math.max(0, total - sw.elapsed);
  const advance = (finishedFocus: boolean) => {
    const done = finishedFocus && phase === "focus" ? completed + 1 : completed;
    setCompleted(done);
    setPhase(nextPomodoroPhase(phase, done, cfg));
    sw.reset();
  };
  const fired = useRef(false);
  useEffect(() => {
    if (sw.running && remaining === 0 && !fired.current) {
      fired.current = true;
      beep();
      advance(true);
    }
    if (remaining > 0) fired.current = false;
  });
  const pct = total ? (remaining / total) * 100 : 0;

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
      <div className="flex flex-col items-center rounded-2xl border border-border bg-surface px-6 py-10 shadow-xs" data-tone={phase === "focus" ? "career" : "writing"}>
        <p className="tone-text text-sm font-semibold uppercase tracking-widest">{PHASE_LABEL[phase]}</p>
        <div className="relative mt-4 grid size-52 place-items-center rounded-full sm:size-64" style={{ background: `conic-gradient(var(--tone) ${pct}%, var(--muted) 0)` }}>
          <div className="grid size-44 place-items-center rounded-full bg-surface sm:size-56">
            <p className="font-mono text-5xl tabular-nums" role="timer">
              {formatDuration(remaining)}
            </p>
          </div>
        </div>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button size="lg" variant="primary" onClick={sw.running ? sw.pause : sw.start}>
            {sw.running ? <Pause /> : <Play />} {sw.running ? "Pause" : "Start"}
          </Button>
          <Button size="lg" variant="secondary" onClick={() => advance(false)}>
            <SkipForward /> Skip
          </Button>
          <Button
            size="lg"
            variant="secondary"
            onClick={() => {
              sw.reset();
              setPhase("focus");
              setCompleted(0);
            }}
          >
            <RotateCcw /> Reset
          </Button>
        </div>
        <p className="mt-4 text-sm text-muted-foreground" aria-live="polite">
          {completed} focus session{completed === 1 ? "" : "s"} completed
        </p>
      </div>
      <Panel title="Durations (minutes)">
        <div className="grid grid-cols-2 gap-3">
          <NumberField label="Focus" value={cfg.focus} min={1} max={180} onChange={(v) => setCfg((c) => ({ ...c, focus: Math.max(1, Number(v) || 25) }))} />
          <NumberField label="Short break" value={cfg.shortBreak} min={1} max={60} onChange={(v) => setCfg((c) => ({ ...c, shortBreak: Math.max(1, Number(v) || 5) }))} />
          <NumberField label="Long break" value={cfg.longBreak} min={1} max={90} onChange={(v) => setCfg((c) => ({ ...c, longBreak: Math.max(1, Number(v) || 15) }))} />
          <NumberField label="Long break every" value={cfg.cyclesBeforeLong} min={2} max={12} onChange={(v) => setCfg((c) => ({ ...c, cyclesBeforeLong: Math.max(2, Number(v) || 4) }))} suffix="focus" />
        </div>
        <PrivacyNote>
          <span className="mt-4 block">Timing uses timestamps, so it stays accurate even if the browser slows down background tabs.</span>
        </PrivacyNote>
      </Panel>
    </div>
  );
}

/* --------------------------------- Randomiser --------------------------------- */

export function RandomPickerTool() {
  const [mode, setMode] = useState<"numbers" | "list">("numbers");
  const [min, setMin] = useState<number | "">(1);
  const [max, setMax] = useState<number | "">(100);
  const [count, setCount] = useState<number | "">(5);
  const [unique, setUnique] = useState(true);
  const [sorted, setSorted] = useState(false);
  const [list, setList] = useState("Alice\nBashir\nChen\nDaniela\nEmeka\nFatima");
  const [pick, setPick] = useState<number | "">(1);
  const [out, setOut] = useState<{ text: string; error?: string }>({ text: "" });

  const run = () => {
    try {
      if (mode === "numbers") setOut({ text: randomIntegers({ min: n(min), max: n(max), count: n(count), unique, sort: sorted }).join(", ") });
      else {
        const items = list
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean);
        if (items.length === 0) throw new Error("Add at least one item.");
        setOut({ text: pickRandom(items, Number(pick) || 1).join("\n") });
      }
    } catch (e) {
      setOut({ text: "", error: e instanceof Error ? e.message : "Could not generate" });
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[24rem_1fr]">
      <Panel title="Options">
        <Segmented label="Mode" value={mode} onValueChange={(m) => { setMode(m); setOut({ text: "" }); }} options={[{ value: "numbers", label: "Numbers" }, { value: "list", label: "Pick from a list" }]} />
        <div className="mt-4 space-y-3">
          {mode === "numbers" ? (
            <>
              <div className="grid grid-cols-3 gap-3">
                <NumberField label="Min" value={min} step={1} onChange={setMin} />
                <NumberField label="Max" value={max} step={1} onChange={setMax} />
                <NumberField label="How many" value={count} min={1} max={10000} step={1} onChange={setCount} />
              </div>
              <label className="flex items-center gap-2 text-sm">
                <Switch checked={unique} onCheckedChange={setUnique} /> No repeats
              </label>
              <label className="flex items-center gap-2 text-sm">
                <Switch checked={sorted} onCheckedChange={setSorted} /> Sort ascending
              </label>
            </>
          ) : (
            <>
              <label htmlFor="rp-list" className="text-[13px] font-medium">
                Items (one per line)
              </label>
              <Textarea id="rp-list" value={list} onChange={(e) => setList(e.target.value)} rows={8} />
              <div className="flex items-end gap-3">
                <NumberField label="Pick" value={pick} min={1} step={1} onChange={setPick} className="w-24" />
                <Button variant="secondary" onClick={() => setList(shuffle(list.split("\n").filter((s) => s.trim())).join("\n"))}>
                  <Shuffle /> Shuffle list
                </Button>
              </div>
            </>
          )}
          <Button variant="primary" className="w-full" onClick={run}>
            <Shuffle /> {mode === "numbers" ? "Generate" : "Pick"}
          </Button>
        </div>
      </Panel>
      <div className="space-y-3" aria-live="polite">
        <ErrorText>{out.error}</ErrorText>
        {out.text ? (
          <BigResult label={mode === "numbers" ? "Result" : "Picked"} value={<span className="whitespace-pre-line text-3xl">{out.text}</span>} copyValue={out.text} />
        ) : (
          !out.error && <p className="rounded-xl border border-dashed border-border px-6 py-16 text-center text-sm text-muted-foreground">Results appear here.</p>
        )}
        <PrivacyNote>Uses the browser&apos;s cryptographically secure random generator with unbiased sampling.</PrivacyNote>
      </div>
    </div>
  );
}
