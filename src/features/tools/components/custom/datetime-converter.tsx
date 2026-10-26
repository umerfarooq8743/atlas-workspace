"use client";

import { useMemo, useState } from "react";
import { Plus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { formatInTimeZone, isoWeek, timeZoneOffset, toRfc2822, zonedTimeToUtc } from "../../transformations/dev";
import { CopyField, Panel } from "./shared";

const COMMON = ["UTC", "America/Los_Angeles", "America/New_York", "America/Sao_Paulo", "Europe/London", "Europe/Berlin", "Africa/Lagos", "Asia/Dubai", "Asia/Karachi", "Asia/Kolkata", "Asia/Singapore", "Asia/Tokyo", "Australia/Sydney"];

function allZones(): string[] {
  try {
    const list = (Intl as unknown as { supportedValuesOf?: (k: string) => string[] }).supportedValuesOf?.("timeZone");
    if (list?.length) return ["UTC", ...list.filter((z) => z !== "UTC")];
  } catch {
    /* older browsers */
  }
  return COMMON;
}

function localIso(d: Date) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export default function DateTimeConverterTool() {
  const zones = useMemo(() => allZones(), []);
  const localZone = useMemo(() => Intl.DateTimeFormat().resolvedOptions().timeZone, []);
  const [source, setSource] = useState(() => localIso(new Date()));
  const [sourceZone, setSourceZone] = useState(localZone);
  const [targets, setTargets] = useState<string[]>(["UTC", "America/New_York", "Europe/London", "Asia/Tokyo"]);
  const [adding, setAdding] = useState(zones[0] ?? "UTC");

  const instant = useMemo(() => {
    try {
      return zonedTimeToUtc(source, sourceZone);
    } catch {
      return null;
    }
  }, [source, sourceZone]);

  return (
    <div className="grid gap-4 lg:grid-cols-[22rem_1fr]">
      <Panel title="Source">
        <div className="space-y-3">
          <label className="block text-[13px] font-medium">
            Date & time
            <Input type="datetime-local" value={source} onChange={(e) => setSource(e.target.value)} className="mt-1" />
          </label>
          <label className="block text-[13px] font-medium">
            Time zone
            <NativeSelect value={sourceZone} onChange={(e) => setSourceZone(e.target.value)} className="mt-1">
              {zones.map((z) => (
                <option key={z}>{z}</option>
              ))}
            </NativeSelect>
          </label>
          {instant && (
            <div className="space-y-2 pt-2">
              <CopyField label="ISO 8601" value={instant.toISOString()} />
              <CopyField label="RFC 2822" value={toRfc2822(instant)} />
              <CopyField label="Unix" value={String(Math.floor(instant.getTime() / 1000))} />
              <CopyField label="ISO week" value={String(isoWeek(instant))} />
            </div>
          )}
          {!instant && <p className="text-sm text-destructive">Enter a valid date and time.</p>}
        </div>
      </Panel>
      <Panel title="In other time zones">
        {instant && (
          <ul className="divide-y divide-border">
            {targets.map((z) => (
              <li key={z} className="flex items-center gap-3 py-2.5">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium">{z.replace(/_/g, " ")}</p>
                  <p className="text-xs text-muted-foreground">UTC{timeZoneOffset(instant, z)}</p>
                </div>
                <span className="font-mono text-sm tabular-nums">{formatInTimeZone(instant, z)}</span>
                <Button size="icon-xs" variant="subtle" onClick={() => setTargets((t) => t.filter((x) => x !== z))} aria-label={`Remove ${z}`}>
                  <X />
                </Button>
              </li>
            ))}
          </ul>
        )}
        <div className="mt-4 flex gap-2">
          <NativeSelect value={adding} onChange={(e) => setAdding(e.target.value)} aria-label="Time zone to add" className="h-8 text-[13px]">
            {zones.map((z) => (
              <option key={z}>{z}</option>
            ))}
          </NativeSelect>
          <Button size="sm" variant="secondary" onClick={() => !targets.includes(adding) && setTargets((t) => [...t, adding])}>
            <Plus /> Add
          </Button>
        </div>
        <p className="mt-3 text-xs text-muted-foreground">Daylight-saving rules come from your browser&apos;s time-zone database.</p>
      </Panel>
    </div>
  );
}
