"use client";

import { useState } from "react";
import { Input, NativeSelect } from "@/components/ui/input";
import { convertCssUnit, CSS_UNITS, type CssUnit } from "../../transformations/web";
import { CopyField, Panel } from "./shared";

function NumberField({ id, label, value, onChange }: { id: string; label: string; value: number; onChange: (n: number) => void }) {
  return (
    <label htmlFor={id} className="block text-[13px] font-medium">
      {label}
      <Input id={id} type="number" min={1} value={value} onChange={(e) => onChange(Math.max(0.0001, Number(e.target.value) || 0))} className="mt-1 h-8" />
    </label>
  );
}

const fmt = (n: number) => (Number.isFinite(n) ? String(Math.round(n * 10000) / 10000) : "—");

export default function CssUnitConverterTool() {
  const [value, setValue] = useState(24);
  const [from, setFrom] = useState<CssUnit>("px");
  const [ctx, setCtx] = useState({ rootFontSize: 16, parentFontSize: 16, viewportWidth: 1440, viewportHeight: 900, percentBase: 1200 });

  return (
    <div className="grid gap-4 lg:grid-cols-[1.3fr_1fr]">
      <Panel title="Convert">
        <div className="flex gap-2">
          <label htmlFor="cu-value" className="sr-only">
            Value
          </label>
          <Input id="cu-value" type="number" value={value} onChange={(e) => setValue(Number(e.target.value) || 0)} className="h-11 text-lg" />
          <label htmlFor="cu-from" className="sr-only">
            Unit
          </label>
          <NativeSelect id="cu-from" value={from} onChange={(e) => setFrom(e.target.value as CssUnit)} className="h-11 w-28">
            {CSS_UNITS.map((u) => (
              <option key={u}>{u}</option>
            ))}
          </NativeSelect>
        </div>
        <div className="mt-4 grid gap-2 sm:grid-cols-2">
          {CSS_UNITS.filter((u) => u !== from).map((u) => (
            <CopyField key={u} label={u} value={`${fmt(convertCssUnit(value, from, u, ctx))}${u}`} />
          ))}
        </div>
      </Panel>
      <Panel title="Context">
        <p className="mb-4 text-xs text-muted-foreground">Relative units depend on context. 1in = 96px = 72pt by CSS definition.</p>
        <div className="grid grid-cols-2 gap-3">
          <NumberField id="cu-root" label="Root font size (rem)" value={ctx.rootFontSize} onChange={(n) => setCtx((c) => ({ ...c, rootFontSize: n }))} />
          <NumberField id="cu-parent" label="Parent font size (em)" value={ctx.parentFontSize} onChange={(n) => setCtx((c) => ({ ...c, parentFontSize: n }))} />
          <NumberField id="cu-vw" label="Viewport width" value={ctx.viewportWidth} onChange={(n) => setCtx((c) => ({ ...c, viewportWidth: n }))} />
          <NumberField id="cu-vh" label="Viewport height" value={ctx.viewportHeight} onChange={(n) => setCtx((c) => ({ ...c, viewportHeight: n }))} />
          <NumberField id="cu-pct" label="Reference size for %" value={ctx.percentBase} onChange={(n) => setCtx((c) => ({ ...c, percentBase: n }))} />
        </div>
      </Panel>
    </div>
  );
}
