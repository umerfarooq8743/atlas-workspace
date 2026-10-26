"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import { Clock } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { isoWeek, parseTimestamp, relativeFrom, toRfc2822 } from "../../transformations/dev";
import { CopyField, Panel } from "./shared";

const subscribeClock = (onTick: () => void) => {
  const t = setInterval(onTick, 1000);
  return () => clearInterval(t);
};
// Rounded to the second so the snapshot is stable between ticks.
const readClock = () => Math.floor(Date.now() / 1000) * 1000;

/** Current time, updated every second; null during server rendering. */
function useNow(): number | null {
  return useSyncExternalStore(subscribeClock, readClock, () => null);
}

export default function TimestampConverterTool() {
  const now = useNow();
  const [ts, setTs] = useState("1700000000");
  const [dateInput, setDateInput] = useState("2026-01-15T09:30");
  const parsed = useMemo(() => parseTimestamp(ts), [ts]);
  const valid = parsed && !Number.isNaN(parsed.date.getTime());
  const fromDate = useMemo(() => {
    const d = new Date(dateInput);
    return Number.isNaN(d.getTime()) ? null : d;
  }, [dateInput]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-surface px-4 py-3 shadow-xs">
        <Clock className="size-4 text-primary" aria-hidden />
        <span className="text-sm text-muted-foreground">Now</span>
        <span className="font-mono text-lg font-semibold tabular-nums" aria-live="off">
          {now ? Math.floor(now / 1000) : "…"}
        </span>
        <Button size="sm" variant="secondary" className="ml-auto" onClick={() => now && setTs(String(Math.floor(now / 1000)))}>
          Use current time
        </Button>
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Timestamp → date">
          <label htmlFor="ts-input" className="text-[13px] font-medium">
            Unix timestamp
          </label>
          <Input id="ts-input" value={ts} onChange={(e) => setTs(e.target.value)} className="mt-1 font-mono" inputMode="numeric" aria-invalid={!valid || undefined} />
          <p className="mt-1.5 text-xs text-muted-foreground">{valid ? `Detected ${parsed.unit} (by magnitude)` : ts.trim() ? "Enter a whole or decimal number" : ""}</p>
          {valid && (
            <div className="mt-4 space-y-2">
              <CopyField label="UTC (ISO)" value={parsed.date.toISOString()} />
              <CopyField label="Local" value={parsed.date.toLocaleString(undefined, { dateStyle: "full", timeStyle: "long" })} mono={false} />
              <CopyField label="RFC 2822" value={toRfc2822(parsed.date)} />
              <CopyField label="Relative" value={now ? relativeFrom(parsed.date, now) : ""} mono={false} />
              <CopyField label="ISO week" value={`Week ${isoWeek(parsed.date)}, ${parsed.date.getUTCFullYear()}`} mono={false} />
              <CopyField label="Milliseconds" value={String(parsed.date.getTime())} />
            </div>
          )}
        </Panel>
        <Panel title="Date → timestamp">
          <label htmlFor="ts-date" className="text-[13px] font-medium">
            Date & time (your local time zone)
          </label>
          <Input id="ts-date" type="datetime-local" step={1} value={dateInput} onChange={(e) => setDateInput(e.target.value)} className="mt-1" />
          {fromDate && (
            <div className="mt-4 space-y-2">
              <CopyField label="Seconds" value={String(Math.floor(fromDate.getTime() / 1000))} />
              <CopyField label="Milliseconds" value={String(fromDate.getTime())} />
              <CopyField label="UTC (ISO)" value={fromDate.toISOString()} />
            </div>
          )}
          <p className="mt-4 text-xs text-muted-foreground">Time zone: {typeof Intl !== "undefined" ? Intl.DateTimeFormat().resolvedOptions().timeZone : ""}</p>
        </Panel>
      </div>
    </div>
  );
}
