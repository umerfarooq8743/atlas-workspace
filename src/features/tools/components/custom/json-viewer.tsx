"use client";

import { useDeferredValue, useMemo } from "react";
import { formatBytes } from "@/lib/utils";
import { describeParseError, jsonStats, parseJson } from "../../transformations/json";
import { Pane, PaneGrid } from "../pane";
import { useToolInput } from "../tool-context";
import { StatGrid } from "./shared";
import { TREE_SAMPLE } from "./json-tree";

export default function JsonViewerTool() {
  const [input, setInput] = useToolInput(JSON.stringify(JSON.parse(TREE_SAMPLE)));
  const deferred = useDeferredValue(input);
  const parsed = useMemo(() => parseJson(deferred), [deferred]);
  const pretty = useMemo(() => (parsed.ok ? JSON.stringify(parsed.value, null, 2) : ""), [parsed]);
  const stats = useMemo(() => (parsed.ok ? jsonStats(parsed.value, deferred) : null), [parsed, deferred]);

  return (
    <div className="space-y-4">
      {stats && (
        <StatGrid
          className="lg:grid-cols-6"
          stats={[
            { label: "Root", value: stats.rootType },
            { label: "Keys", value: stats.keys.toLocaleString() },
            { label: "Objects / arrays", value: `${stats.objects} / ${stats.arrays}` },
            { label: "Values", value: (stats.strings + stats.numbers + stats.booleans + stats.nulls).toLocaleString() },
            { label: "Depth", value: stats.maxDepth },
            { label: "Size", value: formatBytes(stats.bytes) },
          ]}
        />
      )}
      <PaneGrid>
        <Pane
          id="jview-input"
          label="Raw JSON"
          value={input}
          onChange={setInput}
          language="json"
          onClear={() => setInput("")}
          upload=".json,application/json"
          onPaste
          error={!parsed.ok && input.trim() ? { message: describeParseError(parsed.error), line: parsed.error.line } : null}
        />
        <Pane id="jview-output" label="Readable view" value={pretty} language="json" readOnly copy download={{ filename: "data", format: "json" }} />
      </PaneGrid>
    </div>
  );
}
