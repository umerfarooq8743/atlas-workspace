"use client";

import { useDeferredValue, useMemo } from "react";
import { Textarea } from "@/components/ui/input";
import { formatBytes } from "@/lib/utils";
import { textStatistics } from "../../transformations/text";
import { useToolInput } from "../tool-context";
import { Panel, StatGrid } from "./shared";

const SAMPLE = `Atlas Workspace keeps your documents in your browser. Nothing is uploaded, and every tool works offline once the page has loaded.

Paste any text here to see live statistics: words, characters, sentences, reading time and the most frequent keywords.`;

function duration(seconds: number) {
  if (seconds < 60) return `${seconds}s`;
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return s ? `${m}m ${s}s` : `${m}m`;
}

export default function WordCounterTool() {
  const [input, setInput] = useToolInput(SAMPLE);
  const deferred = useDeferredValue(input);
  const s = useMemo(() => textStatistics(deferred), [deferred]);

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
      <div className="space-y-4">
        <StatGrid
          stats={[
            { label: "Words", value: s.words.toLocaleString() },
            { label: "Characters", value: s.characters.toLocaleString(), hint: `${s.charactersNoSpaces.toLocaleString()} without spaces` },
            { label: "Sentences", value: s.sentences.toLocaleString() },
            { label: "Paragraphs", value: s.paragraphs.toLocaleString() },
            { label: "Lines", value: s.lines.toLocaleString() },
            { label: "Reading time", value: duration(s.readingSeconds), hint: "at 230 words/min" },
            { label: "Speaking time", value: duration(s.speakingSeconds), hint: "at 130 words/min" },
            { label: "Size", value: formatBytes(s.bytesUtf8), hint: "UTF-8" },
          ]}
        />
        <label htmlFor="wc-input" className="sr-only">
          Text to analyse
        </label>
        <Textarea id="wc-input" value={input} onChange={(e) => setInput(e.target.value)} rows={16} className="min-h-80 font-sans text-[15px] leading-relaxed" placeholder="Start typing or paste text…" />
      </div>
      <div className="space-y-4">
        <Panel title="Top keywords">
          {s.topWords.length === 0 ? (
            <p className="text-sm text-muted-foreground">Keywords appear here as you type. Common words like “the” are ignored.</p>
          ) : (
            <ol className="space-y-2">
              {s.topWords.map((w) => (
                <li key={w.word} className="text-sm">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="truncate font-medium">{w.word}</span>
                    <span className="shrink-0 tabular-nums text-xs text-muted-foreground">
                      {w.count} · {(w.density * 100).toFixed(1)}%
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${Math.min(100, (w.count / (s.topWords[0]?.count || 1)) * 100)}%` }} />
                  </div>
                </li>
              ))}
            </ol>
          )}
        </Panel>
        <Panel title="Details">
          <dl className="grid grid-cols-2 gap-y-2 text-sm">
            <dt className="text-muted-foreground">Unique words</dt>
            <dd className="text-right tabular-nums">{s.uniqueWords.toLocaleString()}</dd>
            <dt className="text-muted-foreground">Avg. word length</dt>
            <dd className="text-right tabular-nums">{s.avgWordLength.toFixed(1)} chars</dd>
            <dt className="text-muted-foreground">Words / sentence</dt>
            <dd className="text-right tabular-nums">{s.sentences ? (s.words / s.sentences).toFixed(1) : "—"}</dd>
          </dl>
          <p className="mt-3 text-xs text-muted-foreground">Characters are counted as user-perceived characters, so an emoji with a skin tone counts as one.</p>
        </Panel>
      </div>
    </div>
  );
}
