"use client";

import { useState } from "react";
import { Plus, Shuffle, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Segmented, Slider } from "@/components/ui/primitives";
import { createId } from "@/lib/id";
import { gradientCss, type GradientStop } from "../../transformations/web";
import { CopyField, Panel } from "./shared";

const PRESETS: Array<{ name: string; stops: Array<[string, number]>; angle: number }> = [
  { name: "Meridian", stops: [["#0f6e78", 0], ["#14b8a6", 100]], angle: 135 },
  { name: "Sunrise", stops: [["#f97316", 0], ["#facc15", 100]], angle: 90 },
  { name: "Aurora", stops: [["#22d3ee", 0], ["#a855f7", 50], ["#ec4899", 100]], angle: 120 },
  { name: "Ink", stops: [["#0f172a", 0], ["#334155", 100]], angle: 180 },
  { name: "Mint", stops: [["#d1fae5", 0], ["#a7f3d0", 40], ["#34d399", 100]], angle: 45 },
];

const makeStops = (list: Array<[string, number]>): GradientStop[] => list.map(([color, position]) => ({ id: createId(), color, position }));

export default function GradientGeneratorTool() {
  const [kind, setKind] = useState<"linear" | "radial" | "conic">("linear");
  const [angle, setAngle] = useState(135);
  const [stops, setStops] = useState<GradientStop[]>(() => makeStops(PRESETS[0]!.stops));
  const css = gradientCss(kind, angle, stops);

  const update = (id: string, patch: Partial<GradientStop>) => setStops((s) => s.map((x) => (x.id === id ? { ...x, ...patch } : x)));

  return (
    <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
      <div className="min-w-0 space-y-4">
        <div className="h-72 rounded-xl border border-border shadow-sm sm:h-96" style={{ background: css }} role="img" aria-label="Gradient preview" />
        <CopyField label="CSS" value={`background: ${css};`} />
        <div className="flex flex-wrap gap-2">
          {PRESETS.map((p) => (
            <button
              key={p.name}
              type="button"
              onClick={() => {
                setStops(makeStops(p.stops));
                setAngle(p.angle);
              }}
              className="flex items-center gap-2 rounded-full border border-border bg-surface py-1 pl-1 pr-3 text-xs font-medium hover:bg-accent"
            >
              <span className="size-5 rounded-full" style={{ background: gradientCss("linear", p.angle, makeStops(p.stops)) }} aria-hidden />
              {p.name}
            </button>
          ))}
        </div>
      </div>
      <Panel
        title="Settings"
        actions={
          <Button
            size="xs"
            variant="subtle"
            onClick={() => {
              const rand = () => `#${Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, "0")}`;
              setStops(makeStops([[rand(), 0], [rand(), 100]]));
              setAngle(Math.floor(Math.random() * 360));
            }}
          >
            <Shuffle /> Random
          </Button>
        }
      >
        <div className="space-y-5">
          <Segmented label="Gradient type" value={kind} onValueChange={setKind} options={[{ value: "linear", label: "Linear" }, { value: "radial", label: "Radial" }, { value: "conic", label: "Conic" }]} />
          {kind !== "radial" && (
            <div>
              <label className="text-[13px] font-medium" id="grad-angle">
                Angle · {angle}°
              </label>
              <Slider aria-labelledby="grad-angle" thumbLabel="Angle" min={0} max={360} value={[angle]} onValueChange={([v]) => setAngle(v ?? 0)} className="mt-2" />
            </div>
          )}
          <div className="space-y-2">
            <p className="text-[13px] font-medium">Colour stops</p>
            {stops.map((s, i) => (
              <div key={s.id} className="flex items-center gap-2">
                <label className="relative size-8 shrink-0 cursor-pointer overflow-hidden rounded-md border border-border" style={{ background: s.color }}>
                  <span className="sr-only">Stop {i + 1} colour</span>
                  <input type="color" value={s.color} onChange={(e) => update(s.id, { color: e.target.value })} className="absolute inset-0 cursor-pointer opacity-0" />
                </label>
                <Input value={s.color} onChange={(e) => update(s.id, { color: e.target.value })} className="h-8 w-24 font-mono text-xs" aria-label={`Stop ${i + 1} hex`} />
                <Slider thumbLabel={`Stop ${i + 1} position`} min={0} max={100} value={[s.position]} onValueChange={([v]) => update(s.id, { position: v ?? 0 })} className="flex-1" />
                <span className="w-9 text-right text-xs tabular-nums text-muted-foreground">{Math.round(s.position)}%</span>
                <Button size="icon-xs" variant="subtle" disabled={stops.length <= 2} onClick={() => setStops((st) => st.filter((x) => x.id !== s.id))} aria-label={`Remove stop ${i + 1}`}>
                  <Trash2 />
                </Button>
              </div>
            ))}
            <Button size="sm" variant="ghost" className="text-primary" disabled={stops.length >= 8} onClick={() => setStops((st) => [...st, { id: createId(), color: "#ffffff", position: 50 }])}>
              <Plus /> Add stop
            </Button>
          </div>
        </div>
      </Panel>
    </div>
  );
}
