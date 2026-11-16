"use client";

import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Segmented, Slider } from "@/components/ui/primitives";
import { CopyField, Panel } from "./shared";

type Mode = "flex" | "grid";

const FLEX_OPTIONS = {
  flexDirection: ["row", "row-reverse", "column", "column-reverse"],
  flexWrap: ["nowrap", "wrap", "wrap-reverse"],
  justifyContent: ["flex-start", "center", "flex-end", "space-between", "space-around", "space-evenly"],
  alignItems: ["stretch", "flex-start", "center", "flex-end", "baseline"],
} as const;

const GRID_OPTIONS = {
  justifyItems: ["stretch", "start", "center", "end"],
  alignItems: ["stretch", "start", "center", "end"],
  gridAutoFlow: ["row", "column", "row dense", "column dense"],
} as const;

const kebab = (s: string) => s.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`);

function Choice({ id, label, value, options, onChange }: { id: string; label: string; value: string; options: readonly string[]; onChange: (v: string) => void }) {
  return (
    <label htmlFor={id} className="block text-[13px] font-medium">
      {label}
      <NativeSelect id={id} value={value} onChange={(e) => onChange(e.target.value)} className="mt-1 h-8 font-mono text-xs">
        {options.map((o) => (
          <option key={o}>{o}</option>
        ))}
      </NativeSelect>
    </label>
  );
}

export default function FlexGridHelperTool() {
  const [mode, setMode] = useState<Mode>("flex");
  const [items, setItems] = useState(5);
  const [gap, setGap] = useState(12);
  const [flex, setFlex] = useState({ flexDirection: "row", flexWrap: "wrap", justifyContent: "flex-start", alignItems: "stretch" });
  const [grid, setGrid] = useState({ gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gridTemplateRows: "auto", justifyItems: "stretch", alignItems: "stretch", gridAutoFlow: "row" });

  const style: React.CSSProperties = mode === "flex" ? { display: "flex", gap, ...flex } as React.CSSProperties : { display: "grid", gap, ...grid } as React.CSSProperties;
  const cssText = Object.entries(style)
    .map(([k, v]) => `  ${kebab(k)}: ${typeof v === "number" ? `${v}px` : v};`)
    .join("\n");
  const css = `.container {\n${cssText}\n}`;

  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
      <div className="min-w-0 space-y-4">
        <div className="bg-dots min-h-80 overflow-auto rounded-xl border border-border bg-surface p-4" style={style}>
          {Array.from({ length: items }, (_, i) => (
            <div key={i} className="flex min-h-14 min-w-14 items-center justify-center rounded-lg bg-primary font-semibold text-primary-foreground shadow-sm" style={{ padding: i % 3 === 1 ? "24px 16px" : "12px 16px" }}>
              {i + 1}
            </div>
          ))}
        </div>
        <CopyField label="CSS" value={css.replace(/\n/g, " ")} />
        <pre tabIndex={0} className="overflow-x-auto rounded-xl border border-border bg-code-bg p-4 font-mono text-[13px]">{css}</pre>
      </div>
      <Panel title="Container">
        <div className="space-y-4">
          <Segmented label="Layout" value={mode} onValueChange={setMode} options={[{ value: "flex", label: "Flexbox" }, { value: "grid", label: "Grid" }]} />
          <div className="flex items-center gap-3">
            <span className="text-[13px] font-medium">Items</span>
            <Button size="icon-xs" variant="secondary" onClick={() => setItems((n) => Math.max(1, n - 1))} aria-label="Remove item">
              <Minus />
            </Button>
            <span className="w-6 text-center tabular-nums">{items}</span>
            <Button size="icon-xs" variant="secondary" onClick={() => setItems((n) => Math.min(24, n + 1))} aria-label="Add item">
              <Plus />
            </Button>
          </div>
          <div>
            <span id="fg-gap" className="text-[13px] font-medium">
              Gap · {gap}px
            </span>
            <Slider aria-labelledby="fg-gap" thumbLabel="Gap" min={0} max={64} value={[gap]} onValueChange={([v]) => setGap(v ?? 0)} className="mt-1.5" />
          </div>
          {mode === "flex" ? (
            <div className="grid grid-cols-2 gap-3">
              {(Object.keys(FLEX_OPTIONS) as Array<keyof typeof FLEX_OPTIONS>).map((k) => (
                <Choice key={k} id={`fx-${k}`} label={kebab(k)} value={flex[k]} options={FLEX_OPTIONS[k]} onChange={(v) => setFlex((f) => ({ ...f, [k]: v }))} />
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <label className="col-span-2 block text-[13px] font-medium">
                grid-template-columns
                <Input value={grid.gridTemplateColumns} onChange={(e) => setGrid((g) => ({ ...g, gridTemplateColumns: e.target.value }))} className="mt-1 h-8 font-mono text-xs" />
              </label>
              <label className="col-span-2 block text-[13px] font-medium">
                grid-template-rows
                <Input value={grid.gridTemplateRows} onChange={(e) => setGrid((g) => ({ ...g, gridTemplateRows: e.target.value }))} className="mt-1 h-8 font-mono text-xs" />
              </label>
              {(Object.keys(GRID_OPTIONS) as Array<keyof typeof GRID_OPTIONS>).map((k) => (
                <Choice key={k} id={`gr-${k}`} label={kebab(k)} value={grid[k]} options={GRID_OPTIONS[k]} onChange={(v) => setGrid((g) => ({ ...g, [k]: v }))} />
              ))}
              <div className="col-span-2 flex flex-wrap gap-1.5">
                {["repeat(3, minmax(0, 1fr))", "repeat(auto-fill, minmax(120px, 1fr))", "200px 1fr", "1fr 2fr 1fr"].map((t) => (
                  <button key={t} type="button" onClick={() => setGrid((g) => ({ ...g, gridTemplateColumns: t }))} className="rounded-md border border-border px-2 py-0.5 font-mono text-[11px] text-muted-foreground hover:text-foreground">
                    {t}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </Panel>
    </div>
  );
}
