"use client";

import { useMemo, useState } from "react";
import { Input } from "@/components/ui/input";
import { useHydrated } from "@/hooks/use-browser";
import { describeCron, nextCronRuns, parseCron } from "../../transformations/parsers";
import { ErrorText, PrivacyNote } from "./kit";
import { CopyField, Panel } from "./shared";

const EXAMPLES = [
  { expr: "*/15 * * * *", label: "Every 15 minutes" },
  { expr: "0 9 * * 1-5", label: "Weekdays at 09:00" },
  { expr: "30 2 * * 0", label: "Sundays at 02:30" },
  { expr: "0 0 1 * *", label: "First day of every month" },
  { expr: "0 */6 * * *", label: "Every 6 hours" },
  { expr: "@daily", label: "Once a day (macro)" },
];

const FIELDS = ["Minute", "Hour", "Day of month", "Month", "Day of week"];

export default function CronHelperTool() {
  const [expr, setExpr] = useState("0 9 * * 1-5");
  const hydrated = useHydrated();
  const result = useMemo(() => {
    try {
      const s = parseCron(expr);
      return { s, error: null as string | null };
    } catch (e) {
      return { s: null, error: e instanceof Error ? e.message : "Invalid expression" };
    }
  }, [expr]);
  const runs = useMemo(() => (result.s && hydrated ? nextCronRuns(result.s, new Date(), 8) : []), [result.s, hydrated]);
  const parts = expr.trim().split(/\s+/);

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
      <div className="space-y-4">
        <Panel title="Cron expression">
          <Input value={expr} onChange={(e) => setExpr(e.target.value)} className="h-12 font-mono text-lg" aria-label="Cron expression" spellCheck={false} />
          {!parts[0]?.startsWith("@") && (
            <div className="mt-3 grid grid-cols-5 gap-2 text-center text-[11px] text-muted-foreground">
              {FIELDS.map((f, i) => (
                <div key={f} className="rounded-md bg-muted px-1 py-1.5">
                  <span className="block font-mono text-sm text-foreground">{parts[i] ?? "—"}</span>
                  {f}
                </div>
              ))}
            </div>
          )}
          <div className="mt-4" aria-live="polite">
            {result.error ? <ErrorText>{result.error}</ErrorText> : result.s && <p className="text-lg font-medium text-pretty">{describeCron(result.s)}</p>}
          </div>
        </Panel>
        <Panel title="Next runs (your local time)">
          {runs.length ? (
            <ol className="divide-y divide-border text-sm">
              {runs.map((d) => (
                <li key={d.getTime()} className="flex justify-between gap-4 py-2 tabular-nums">
                  <span>{d.toLocaleString(undefined, { weekday: "short", year: "numeric", month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}</span>
                  <span className="text-muted-foreground">{d.toISOString().slice(0, 16).replace("T", " ")} UTC</span>
                </li>
              ))}
            </ol>
          ) : (
            <p className="text-sm text-muted-foreground">{result.error ? "Fix the expression to see upcoming runs." : "No runs in the next five years."}</p>
          )}
        </Panel>
      </div>
      <div className="space-y-4">
        <Panel title="Examples">
          <ul className="space-y-1.5">
            {EXAMPLES.map((ex) => (
              <li key={ex.expr}>
                <button type="button" onClick={() => setExpr(ex.expr)} className="flex w-full items-center justify-between gap-2 rounded-md px-2 py-1.5 text-left text-sm hover:bg-accent">
                  <span>{ex.label}</span>
                  <code className="font-mono text-xs text-muted-foreground">{ex.expr}</code>
                </button>
              </li>
            ))}
          </ul>
        </Panel>
        {result.s && <CopyField label="Expanded" value={result.s.expression} />}
        <PrivacyNote>Standard 5-field cron (minute, hour, day of month, month, day of week). Names like MON or JAN, ranges, lists and steps are supported. When both day fields are set, a run happens if either matches, as in Vixie cron.</PrivacyNote>
      </div>
    </div>
  );
}
