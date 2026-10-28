"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { Segmented } from "@/components/ui/primitives";
import { formatBytes } from "@/lib/utils";
import { optimizeSvg } from "../../transformations/parsers";
import { Pane } from "../pane";
import { ErrorText, PrivacyNote } from "./kit";
import { StatGrid } from "./shared";

const SAMPLE = `<?xml version="1.0" encoding="UTF-8"?>
<!-- Generator: Some Editor 1.0 -->
<svg xmlns="http://www.w3.org/2000/svg" xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape" width="120" height="120" viewBox="0 0 120 120" inkscape:version="1.3">
  <metadata>Editor metadata that browsers ignore</metadata>
  <title>Badge</title>
  <circle cx="60.000000" cy="60.000000" r="54.123456" fill="#0f6e78" onclick="alert(1)"/>
  <path d="M38 62 L54 78 L84 44" fill="none" stroke="#ffffff" stroke-width="10.500000" stroke-linecap="round" stroke-linejoin="round"/>
</svg>`;

export default function SvgOptimizerTool() {
  const [input, setInput] = useState(SAMPLE);
  const [precision, setPrecision] = useState<"keep" | "3" | "2" | "1">("2");
  const deferred = useDeferredValue(input);
  const result = useMemo(() => (deferred.trim() ? optimizeSvg(deferred, { precision: precision === "keep" ? null : Number(precision) }) : null), [deferred, precision]);
  // Rendered through <img> with a data URL, so scripts inside the SVG can never run.
  const preview = result && !result.error ? `data:image/svg+xml;charset=utf-8,${encodeURIComponent(result.output)}` : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-4 rounded-xl border border-border bg-surface px-4 py-3 shadow-xs">
        <Segmented label="Decimal precision" value={precision} onValueChange={setPrecision} options={[{ value: "keep", label: "Keep numbers" }, { value: "3", label: "3 dp" }, { value: "2", label: "2 dp" }, { value: "1", label: "1 dp" }]} />
        <PrivacyNote>Removes comments, metadata, editor data, scripts and event handlers. Path data is never rewritten.</PrivacyNote>
      </div>
      {result?.error && <ErrorText>{result.error}</ErrorText>}
      {result && !result.error && (
        <StatGrid
          stats={[
            { label: "Original", value: formatBytes(result.before) },
            { label: "Optimised", value: formatBytes(result.after) },
            { label: "Saved", value: `${result.before ? Math.max(0, Math.round((1 - result.after / result.before) * 100)) : 0}%` },
          ]}
          className="lg:grid-cols-3"
        />
      )}
      <div className="grid gap-4 lg:grid-cols-3">
        <Pane id="svg-input" label="SVG input" value={input} onChange={setInput} language="xml" upload=".svg,image/svg+xml" onClear={() => setInput("")} onSample={() => setInput(SAMPLE)} className="h-96" />
        <Pane id="svg-output" label="Optimised SVG" value={result?.output ?? ""} readOnly language="xml" copy download={{ filename: "optimized", format: "svg" }} className="h-96" />
        <div className="checkerboard flex h-96 items-center justify-center overflow-hidden rounded-xl border border-border" role="img" aria-label="Preview of the optimised SVG">
          {preview ? (
            <img src={preview} alt="" className="max-h-[80%] max-w-[80%]" />
          ) : (
            <span className="text-sm text-muted-foreground">Preview</span>
          )}
        </div>
      </div>
    </div>
  );
}
