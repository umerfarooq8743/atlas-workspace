"use client";

import { Input, NativeSelect } from "@/components/ui/input";
import { Segmented, Switch } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import type { OptionSpec, OptionValues } from "../registry/transform-definitions";

export function OptionsBar({ options, values, onChange, idPrefix, className }: { options: OptionSpec[]; values: OptionValues; onChange: (key: string, value: string | number | boolean) => void; idPrefix: string; className?: string }) {
  if (!options.length) return null;
  return (
    <div role="group" aria-label="Options" className={cn("flex flex-wrap items-center gap-x-5 gap-y-3 rounded-xl border border-border bg-surface px-4 py-3 shadow-xs", className)}>
      {options.map((o) => {
        const id = `${idPrefix}-${o.key}`;
        switch (o.type) {
          case "boolean":
            return (
              <label key={o.key} htmlFor={id} className="flex cursor-pointer items-center gap-2 text-[13px]">
                <Switch id={id} checked={Boolean(values[o.key])} onCheckedChange={(v) => onChange(o.key, v)} />
                {o.label}
              </label>
            );
          case "segmented":
            return (
              <div key={o.key} className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
                <span className="text-[13px] text-muted-foreground">{o.label}</span>
                <Segmented label={o.label} value={String(values[o.key])} onValueChange={(v) => onChange(o.key, v)} options={o.options} />
              </div>
            );
          case "select":
            return (
              <div key={o.key} className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
                <label htmlFor={id} className="text-[13px] text-muted-foreground">
                  {o.label}
                </label>
                <NativeSelect id={id} value={String(values[o.key])} onChange={(e) => onChange(o.key, e.target.value)} className="h-8 w-auto min-w-36 text-[13px]">
                  {o.options.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </NativeSelect>
              </div>
            );
          case "number":
            return (
              <div key={o.key} className="flex items-center gap-2">
                <label htmlFor={id} className="text-[13px] text-muted-foreground">
                  {o.label}
                </label>
                <Input
                  id={id}
                  type="number"
                  inputMode="numeric"
                  value={String(values[o.key])}
                  min={o.min}
                  max={o.max}
                  step={o.step ?? 1}
                  onChange={(e) => {
                    const n = Number(e.target.value);
                    if (e.target.value === "" || Number.isNaN(n)) return;
                    onChange(o.key, Math.min(o.max ?? Infinity, Math.max(o.min ?? -Infinity, n)));
                  }}
                  className="h-8 w-20 text-[13px]"
                />
              </div>
            );
          case "text":
            return (
              <div key={o.key} className="flex items-center gap-2">
                <label htmlFor={id} className="text-[13px] text-muted-foreground">
                  {o.label}
                </label>
                <Input id={id} value={String(values[o.key])} placeholder={o.placeholder} onChange={(e) => onChange(o.key, e.target.value)} className={cn("h-8 font-mono text-[13px]", o.width ?? "w-32")} />
              </div>
            );
        }
      })}
    </div>
  );
}
