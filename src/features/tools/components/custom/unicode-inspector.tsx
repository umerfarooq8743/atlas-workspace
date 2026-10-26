"use client";

import { useDeferredValue, useMemo } from "react";
import { Textarea } from "@/components/ui/input";
import { graphemes, inspectCodePoints } from "../../transformations/text";
import { useToolInput } from "../tool-context";
import { StatGrid } from "./shared";

const SAMPLE = "Zoë 👋🏽 café — “quotes” ﬁ​";
const LIMIT = 1000;

export default function UnicodeInspectorTool() {
  const [input, setInput] = useToolInput(SAMPLE);
  const deferred = useDeferredValue(input);
  const rows = useMemo(() => inspectCodePoints(deferred, LIMIT), [deferred]);
  const codePoints = useMemo(() => Array.from(deferred).length, [deferred]);
  const invisible = rows.filter((r) => /Format|Control|separator/i.test(r.category) && r.char !== " ").length;

  return (
    <div className="space-y-4">
      <label htmlFor="ui-input" className="text-[13px] font-medium">
        Text to inspect
      </label>
      <Textarea id="ui-input" value={input} onChange={(e) => setInput(e.target.value)} rows={3} className="font-mono text-base" />
      <StatGrid
        stats={[
          { label: "Graphemes (visible characters)", value: graphemes(deferred).length },
          { label: "Code points", value: codePoints },
          { label: "UTF-16 units (JS length)", value: deferred.length },
          { label: "Invisible / control chars", value: invisible, hint: invisible ? "Zero-width or control characters found" : undefined },
        ]}
      />
      <div className="scrollbar-thin overflow-x-auto rounded-xl border border-border bg-surface shadow-xs">
        <table className="w-full min-w-[44rem] text-left text-[13px]">
          <caption className="sr-only">Code point details</caption>
          <thead className="border-b border-border bg-surface-sunken/60 text-xs text-muted-foreground">
            <tr>
              <th scope="col" className="px-3 py-2 font-medium">
                Char
              </th>
              <th scope="col" className="px-3 py-2 font-medium">
                Code point
              </th>
              <th scope="col" className="px-3 py-2 font-medium">
                Category
              </th>
              <th scope="col" className="px-3 py-2 font-medium">
                UTF-8 bytes
              </th>
              <th scope="col" className="px-3 py-2 font-medium">
                UTF-16
              </th>
              <th scope="col" className="px-3 py-2 font-medium">
                HTML
              </th>
              <th scope="col" className="px-3 py-2 font-medium">
                JS escape
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border font-mono">
            {rows.map((r, i) => (
              <tr key={i} className="hover:bg-accent/50">
                <td className="px-3 py-1.5 text-lg">{/\p{C}|\p{Z}/u.test(r.char) ? <span className="text-xs text-warning">[{r.char === " " ? "space" : "invisible"}]</span> : r.char}</td>
                <td className="px-3 py-1.5">{r.hex}</td>
                <td className="px-3 py-1.5 font-sans text-muted-foreground">{r.category}</td>
                <td className="px-3 py-1.5">{r.utf8}</td>
                <td className="px-3 py-1.5">{r.utf16}</td>
                <td className="px-3 py-1.5">{r.htmlEntity}</td>
                <td className="px-3 py-1.5">{r.jsEscape}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {codePoints > LIMIT && <p className="border-t border-border px-3 py-2 text-xs text-muted-foreground">Showing the first {LIMIT} of {codePoints.toLocaleString()} code points.</p>}
      </div>
    </div>
  );
}
