"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider, Switch } from "@/components/ui/primitives";
import { createId } from "@/lib/id";
import { cn } from "@/lib/utils";
import { boxShadowCss, type ShadowLayer } from "../../transformations/web";
import { CopyField, Panel } from "./shared";

const layer = (p: Partial<ShadowLayer> = {}): ShadowLayer => ({ id: createId(), x: 0, y: 8, blur: 24, spread: -4, color: "#0f172a", opacity: 0.18, inset: false, ...p });

const PRESETS: Record<string, ShadowLayer[]> = {
  Soft: [layer({ y: 1, blur: 2, spread: 0, opacity: 0.06 }), layer({ y: 8, blur: 24, spread: -4, opacity: 0.16 })],
  Elevated: [layer({ y: 4, blur: 8, spread: 0, opacity: 0.05 }), layer({ y: 24, blur: 48, spread: -12, opacity: 0.28 })],
  Sharp: [layer({ x: 6, y: 6, blur: 0, spread: 0, opacity: 1, color: "#111827" })],
  Inset: [layer({ y: 2, blur: 6, spread: 0, opacity: 0.2, inset: true })],
};

const FIELDS: Array<{ key: "x" | "y" | "blur" | "spread"; label: string; min: number; max: number }> = [
  { key: "x", label: "Offset X", min: -100, max: 100 },
  { key: "y", label: "Offset Y", min: -100, max: 100 },
  { key: "blur", label: "Blur", min: 0, max: 200 },
  { key: "spread", label: "Spread", min: -100, max: 100 },
];

export default function BoxShadowGeneratorTool() {
  const [layers, setLayers] = useState<ShadowLayer[]>(PRESETS.Soft!);
  const [activeId, setActiveId] = useState(layers[0]!.id);
  const [radius, setRadius] = useState(16);
  const [bg, setBg] = useState("#f4f4f5");
  const active = layers.find((l) => l.id === activeId) ?? layers[0]!;
  const css = boxShadowCss(layers);
  const update = (patch: Partial<ShadowLayer>) => setLayers((ls) => ls.map((l) => (l.id === active.id ? { ...l, ...patch } : l)));

  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <div className="min-w-0 space-y-4">
        <div className="flex h-80 items-center justify-center rounded-xl border border-border sm:h-96" style={{ background: bg }}>
          <div className="size-40 bg-white sm:size-48" style={{ boxShadow: css, borderRadius: radius }} />
        </div>
        <CopyField label="CSS" value={`box-shadow: ${css};`} />
        <div className="flex flex-wrap gap-2">
          {Object.entries(PRESETS).map(([name, ls]) => (
            <Button
              key={name}
              size="sm"
              variant="secondary"
              onClick={() => {
                const fresh = ls.map((l) => ({ ...l, id: createId() }));
                setLayers(fresh);
                setActiveId(fresh[0]!.id);
              }}
            >
              {name}
            </Button>
          ))}
        </div>
      </div>
      <Panel title="Layers">
        <div className="flex flex-wrap gap-1.5">
          {layers.map((l, i) => (
            <button key={l.id} type="button" aria-pressed={l.id === active.id} onClick={() => setActiveId(l.id)} className={cn("h-8 rounded-md border px-3 text-xs font-medium", l.id === active.id ? "border-primary bg-primary-soft text-primary-soft-foreground" : "border-border hover:bg-accent")}>
              Layer {i + 1}
            </button>
          ))}
          <Button size="sm" variant="ghost" className="text-primary" disabled={layers.length >= 6} onClick={() => {
            const l = layer();
            setLayers((ls) => [...ls, l]);
            setActiveId(l.id);
          }}>
            <Plus /> Add
          </Button>
        </div>
        <div className="mt-5 space-y-4">
          {FIELDS.map((f) => (
            <div key={f.key}>
              <div className="flex justify-between text-[13px]">
                <span id={`bs-${f.key}`} className="font-medium">
                  {f.label}
                </span>
                <span className="tabular-nums text-muted-foreground">{active[f.key]}px</span>
              </div>
              <Slider aria-labelledby={`bs-${f.key}`} thumbLabel={f.label} min={f.min} max={f.max} value={[active[f.key]]} onValueChange={([v]) => update({ [f.key]: v ?? 0 })} className="mt-1.5" />
            </div>
          ))}
          <div>
            <div className="flex justify-between text-[13px]">
              <span id="bs-opacity" className="font-medium">
                Opacity
              </span>
              <span className="tabular-nums text-muted-foreground">{Math.round(active.opacity * 100)}%</span>
            </div>
            <Slider aria-labelledby="bs-opacity" thumbLabel="Opacity" min={0} max={1} step={0.01} value={[active.opacity]} onValueChange={([v]) => update({ opacity: v ?? 0 })} className="mt-1.5" />
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex items-center gap-2 text-[13px]">
              <span className="relative size-8 overflow-hidden rounded-md border border-border" style={{ background: active.color }}>
                <input type="color" value={active.color} onChange={(e) => update({ color: e.target.value })} className="absolute inset-0 cursor-pointer opacity-0" aria-label="Shadow colour" />
              </span>
              Colour
            </label>
            <label className="flex items-center gap-2 text-[13px]">
              <Switch checked={active.inset} onCheckedChange={(v) => update({ inset: v })} /> Inset
            </label>
            <Button size="sm" variant="destructive-ghost" className="ml-auto" disabled={layers.length <= 1} onClick={() => {
              const rest = layers.filter((l) => l.id !== active.id);
              setLayers(rest);
              setActiveId(rest[0]!.id);
            }}>
              <Trash2 /> Remove layer
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-3 border-t border-border pt-4">
            <div>
              <span id="bs-radius" className="text-[13px] font-medium">
                Corner radius · {radius}px
              </span>
              <Slider aria-labelledby="bs-radius" thumbLabel="Corner radius" min={0} max={96} value={[radius]} onValueChange={([v]) => setRadius(v ?? 0)} className="mt-1.5" />
            </div>
            <label className="text-[13px] font-medium">
              Background
              <Input value={bg} onChange={(e) => setBg(e.target.value)} className="mt-1 h-8 font-mono text-xs" />
            </label>
          </div>
        </div>
      </Panel>
    </div>
  );
}
