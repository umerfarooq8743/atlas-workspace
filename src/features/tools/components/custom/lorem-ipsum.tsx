"use client";

import { useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Segmented, Switch } from "@/components/ui/primitives";
import { lorem } from "../../transformations/text";
import { Pane } from "../pane";

export default function LoremIpsumTool() {
  const [unit, setUnit] = useState<"paragraphs" | "sentences" | "words">("paragraphs");
  const [count, setCount] = useState(3);
  const [startWithLorem, setStartWithLorem] = useState(true);
  const [html, setHtml] = useState(false);
  const [seed, setSeed] = useState(42);
  const text = useMemo(() => lorem({ unit, count, startWithLorem, seed }), [unit, count, startWithLorem, seed]);
  const output = html && unit === "paragraphs" ? text.split("\n\n").map((p) => `<p>${p}</p>`).join("\n") : text;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-xl border border-border bg-surface px-4 py-3 shadow-xs">
        <div className="flex items-center gap-2">
          <label htmlFor="lorem-count" className="text-[13px] text-muted-foreground">
            Generate
          </label>
          <Input id="lorem-count" type="number" min={1} max={500} value={count} onChange={(e) => setCount(Math.max(1, Math.min(500, Number(e.target.value) || 1)))} className="h-8 w-20" />
        </div>
        <Segmented label="Unit" value={unit} onValueChange={setUnit} options={[{ value: "paragraphs", label: "Paragraphs" }, { value: "sentences", label: "Sentences" }, { value: "words", label: "Words" }]} />
        <label className="flex items-center gap-2 text-[13px]">
          <Switch checked={startWithLorem} onCheckedChange={setStartWithLorem} /> Start with “Lorem ipsum”
        </label>
        {unit === "paragraphs" && (
          <label className="flex items-center gap-2 text-[13px]">
            <Switch checked={html} onCheckedChange={setHtml} /> Wrap in &lt;p&gt;
          </label>
        )}
        <Button size="sm" variant="secondary" className="ml-auto" onClick={() => setSeed(Math.floor(Math.random() * 1e9))}>
          <RefreshCw /> Regenerate
        </Button>
      </div>
      <Pane id="lorem-output" label="Placeholder text" value={output} readOnly copy download={{ filename: "lorem-ipsum", format: html ? "html" : "txt" }} language={html ? "html" : "plain"} className="h-[28rem]" />
    </div>
  );
}
