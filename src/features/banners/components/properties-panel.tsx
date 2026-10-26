"use client";

import { forwardRef, type ReactNode } from "react";
import { AlignCenterHorizontal, AlignCenterVertical, AlignEndHorizontal, AlignEndVertical, AlignHorizontalJustifyStart, AlignStartVertical, AlignCenter, AlignLeft, AlignRight, Italic, CaseUpper } from "lucide-react";
import { FONTS, FONT_IDS, type FontId } from "@/config/fonts";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect, Textarea } from "@/components/ui/input";
import { Segmented, Slider, Switch, Tooltip } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import type { AlignMode } from "../canvas/elements";
import type { BannerElement, TextElement } from "../schemas/banner";

export function Section({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <section className={cn("space-y-3 border-b border-border px-4 py-4", className)}>
      <h3 className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">{title}</h3>
      {children}
    </section>
  );
}

export function NumberInput({ label, value, onChange, min, max, step = 1, suffix }: { label: string; value: number; onChange: (n: number) => void; min?: number; max?: number; step?: number; suffix?: string }) {
  return (
    <label className="flex min-w-0 items-center gap-1.5 rounded-md border border-input bg-surface pl-2 text-xs focus-within:border-ring focus-within:ring-3 focus-within:ring-ring/20">
      <span className="shrink-0 font-medium text-muted-foreground">{label}</span>
      <input
        type="number"
        value={Number.isFinite(value) ? Math.round(value * 100) / 100 : 0}
        min={min}
        max={max}
        step={step}
        onChange={(e) => {
          const n = Number(e.target.value);
          if (e.target.value !== "" && Number.isFinite(n)) onChange(Math.min(max ?? Infinity, Math.max(min ?? -Infinity, n)));
        }}
        className="h-8 w-full min-w-0 bg-transparent pr-1 text-right tabular-nums outline-none"
      />
      {suffix && <span className="pr-2 text-muted-foreground">{suffix}</span>}
    </label>
  );
}

export function ColorInput({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  const hex6 = value.slice(0, 7);
  return (
    <div className="flex items-center gap-2">
      <label className="relative size-8 shrink-0 cursor-pointer overflow-hidden rounded-md border border-border shadow-xs" style={{ background: value }}>
        <span className="sr-only">{label}</span>
        <input type="color" value={/^#[0-9a-f]{6}$/i.test(hex6) ? hex6 : "#000000"} onChange={(e) => onChange(e.target.value + value.slice(7))} className="absolute inset-0 cursor-pointer opacity-0" />
      </label>
      <Input aria-label={`${label} hex`} value={value} onChange={(e) => /^#[0-9a-f]{6}([0-9a-f]{2})?$/i.test(e.target.value) && onChange(e.target.value)} className="h-8 font-mono text-xs" maxLength={9} />
    </div>
  );
}

const ALIGN_BUTTONS: Array<{ mode: AlignMode; label: string; icon: typeof AlignStartVertical }> = [
  { mode: "left", label: "Align left", icon: AlignStartVertical },
  { mode: "center", label: "Centre horizontally", icon: AlignCenterVertical },
  { mode: "right", label: "Align right", icon: AlignEndVertical },
  { mode: "top", label: "Align top", icon: AlignHorizontalJustifyStart },
  { mode: "middle", label: "Centre vertically", icon: AlignCenterHorizontal },
  { mode: "bottom", label: "Align bottom", icon: AlignEndHorizontal },
];

export const ElementProperties = forwardRef<HTMLTextAreaElement, { el: BannerElement; onChange: (patch: Partial<BannerElement>, group?: string) => void; onAlign: (mode: AlignMode) => void }>(function ElementProperties({ el, onChange, onAlign }, textRef) {
  const set = (patch: Partial<BannerElement>, group?: string) => onChange(patch, group ?? `${el.id}-${Object.keys(patch).join(",")}`);

  return (
    <div>
      <Section title="Arrange">
        <div className="flex flex-wrap gap-1">
          {ALIGN_BUTTONS.map((a) => (
            <Tooltip key={a.mode} content={a.label}>
              <Button size="icon-sm" variant="secondary" onClick={() => onAlign(a.mode)} aria-label={a.label} disabled={el.locked}>
                <a.icon />
              </Button>
            </Tooltip>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-2">
          <NumberInput label="X" value={el.x} onChange={(x) => set({ x })} />
          <NumberInput label="Y" value={el.y} onChange={(y) => set({ y })} />
          <NumberInput label="W" value={el.width} min={1} onChange={(width) => set({ width })} />
          {el.type !== "text" && el.type !== "line" && <NumberInput label="H" value={el.height} min={1} onChange={(height) => set({ height })} />}
        </div>
        <div>
          <span className="flex justify-between text-xs">
            <span id={`op-${el.id}`} className="font-medium">
              Opacity
            </span>
            <span className="tabular-nums text-muted-foreground">{Math.round(el.opacity * 100)}%</span>
          </span>
          <Slider aria-labelledby={`op-${el.id}`} thumbLabel="Opacity" min={0} max={1} step={0.01} value={[el.opacity]} onValueChange={([v]) => set({ opacity: v ?? 1 }, `${el.id}-opacity`)} className="mt-1.5" />
        </div>
      </Section>

      {el.type === "text" && <TextProperties el={el} set={set} ref={textRef} />}

      {(el.type === "rect" || el.type === "ellipse") && (
        <Section title="Fill">
          <ColorInput label="Fill colour" value={el.fill} onChange={(fill) => set({ fill }, `${el.id}-fill`)} />
          {el.type === "rect" && <NumberInput label="Corner radius" value={el.radius} min={0} max={2000} onChange={(radius) => set({ radius })} suffix="px" />}
        </Section>
      )}

      {el.type === "line" && (
        <Section title="Stroke">
          <ColorInput label="Stroke colour" value={el.stroke} onChange={(stroke) => set({ stroke }, `${el.id}-stroke`)} />
          <NumberInput label="Thickness" value={el.strokeWidth} min={1} max={200} onChange={(strokeWidth) => set({ strokeWidth, height: strokeWidth })} suffix="px" />
        </Section>
      )}

      {el.type === "image" && (
        <Section title="Image & crop">
          <Segmented label="Fit" value={el.fit} onValueChange={(fit) => set({ fit })} options={[{ value: "cover", label: "Fill & crop" }, { value: "contain", label: "Fit" }, { value: "fill", label: "Stretch" }]} />
          {el.fit !== "fill" && (
            <>
              {[
                { key: "zoom" as const, label: "Zoom", min: 1, max: 5, step: 0.01, fmt: (v: number) => `${v.toFixed(2)}×` },
                { key: "offsetX" as const, label: "Horizontal position", min: -1, max: 1, step: 0.01, fmt: (v: number) => `${Math.round(v * 100)}` },
                { key: "offsetY" as const, label: "Vertical position", min: -1, max: 1, step: 0.01, fmt: (v: number) => `${Math.round(v * 100)}` },
              ].map((s) => (
                <div key={s.key}>
                  <span className="flex justify-between text-xs">
                    <span id={`${s.key}-${el.id}`} className="font-medium">
                      {s.label}
                    </span>
                    <span className="tabular-nums text-muted-foreground">{s.fmt(el[s.key])}</span>
                  </span>
                  <Slider aria-labelledby={`${s.key}-${el.id}`} thumbLabel={s.label} min={s.min} max={s.max} step={s.step} value={[el[s.key]]} onValueChange={([v]) => set({ [s.key]: v ?? 0 }, `${el.id}-${s.key}`)} className="mt-1.5" />
                </div>
              ))}
            </>
          )}
          <NumberInput label="Corner radius" value={el.radius} min={0} max={2000} onChange={(radius) => set({ radius })} suffix="px" />
        </Section>
      )}

      <Section title="Effects">
        <label className="flex items-center justify-between text-xs font-medium">
          {el.type === "text" ? "Outline" : "Border"}
          <Switch checked={Boolean(el.border)} onCheckedChange={(v) => set({ border: v ? { color: "#ffffff", width: Math.max(2, Math.round(Math.min(el.width, el.height) * 0.02)) } : null })} />
        </label>
        {el.border && (
          <div className="grid grid-cols-[1fr_6rem] gap-2">
            <ColorInput label="Border colour" value={el.border.color} onChange={(color) => set({ border: { ...el.border!, color } }, `${el.id}-border-color`)} />
            <NumberInput label="W" value={el.border.width} min={0} max={200} onChange={(width) => set({ border: { ...el.border!, width } })} />
          </div>
        )}
        <label className="flex items-center justify-between text-xs font-medium">
          Shadow
          <Switch checked={Boolean(el.shadow)} onCheckedChange={(v) => set({ shadow: v ? { color: "#00000059", blur: 24, offsetX: 0, offsetY: 8 } : null })} />
        </label>
        {el.shadow && (
          <div className="space-y-2">
            <ColorInput label="Shadow colour" value={el.shadow.color} onChange={(color) => set({ shadow: { ...el.shadow!, color } }, `${el.id}-shadow-color`)} />
            <div className="grid grid-cols-3 gap-2">
              <NumberInput label="Blur" value={el.shadow.blur} min={0} max={200} onChange={(blur) => set({ shadow: { ...el.shadow!, blur } })} />
              <NumberInput label="X" value={el.shadow.offsetX} min={-500} max={500} onChange={(offsetX) => set({ shadow: { ...el.shadow!, offsetX } })} />
              <NumberInput label="Y" value={el.shadow.offsetY} min={-500} max={500} onChange={(offsetY) => set({ shadow: { ...el.shadow!, offsetY } })} />
            </div>
          </div>
        )}
      </Section>
    </div>
  );
});

const TextProperties = forwardRef<HTMLTextAreaElement, { el: TextElement; set: (patch: Partial<TextElement>, group?: string) => void }>(function TextProperties({ el, set }, ref) {
  const weights = FONTS[el.fontId].weights;
  return (
    <Section title="Text">
      <Textarea ref={ref} aria-label="Text content" value={el.text} onChange={(e) => set({ text: e.target.value }, `${el.id}-text`)} rows={3} className="min-h-16 text-sm" />
      <NativeSelect
        aria-label="Font family"
        value={el.fontId}
        onChange={(e) => {
          const fontId = e.target.value as FontId;
          const available = FONTS[fontId].weights;
          const fontWeight = available.reduce((best, w) => (Math.abs(w - el.fontWeight) < Math.abs(best - el.fontWeight) ? w : best), available[0]!);
          set({ fontId, fontWeight });
        }}
        className="h-8 text-xs"
      >
        {FONT_IDS.map((id) => (
          <option key={id} value={id}>
            {FONTS[id].label}
          </option>
        ))}
      </NativeSelect>
      <div className="grid grid-cols-2 gap-2">
        <NumberInput label="Size" value={el.fontSize} min={4} max={800} onChange={(fontSize) => set({ fontSize })} suffix="px" />
        <NativeSelect aria-label="Font weight" value={String(el.fontWeight)} onChange={(e) => set({ fontWeight: Number(e.target.value) })} className="h-8 text-xs">
          {weights.map((w) => (
            <option key={w} value={w}>
              {{ 300: "Light", 400: "Regular", 500: "Medium", 600: "Semibold", 700: "Bold", 800: "Extra bold", 900: "Black" }[w] ?? w}
            </option>
          ))}
        </NativeSelect>
        <NumberInput label="Line" value={el.lineHeight} min={0.6} max={3} step={0.05} onChange={(lineHeight) => set({ lineHeight })} />
        <NumberInput label="Spacing" value={el.letterSpacing} min={-20} max={100} step={0.5} onChange={(letterSpacing) => set({ letterSpacing })} suffix="px" />
      </div>
      <div className="flex items-center gap-2">
        <Segmented
          size="xs"
          label="Text alignment"
          value={el.align}
          onValueChange={(align) => set({ align })}
          options={[
            { value: "left", label: "", icon: <AlignLeft />, title: "Align left" },
            { value: "center", label: "", icon: <AlignCenter />, title: "Centre" },
            { value: "right", label: "", icon: <AlignRight />, title: "Align right" },
          ]}
        />
        <Tooltip content="Italic">
          <Button size="icon-xs" variant={el.italic ? "soft" : "subtle"} aria-pressed={el.italic} aria-label="Italic" onClick={() => set({ italic: !el.italic })}>
            <Italic />
          </Button>
        </Tooltip>
        <Tooltip content="Uppercase">
          <Button size="icon-xs" variant={el.uppercase ? "soft" : "subtle"} aria-pressed={el.uppercase} aria-label="Uppercase" onClick={() => set({ uppercase: !el.uppercase })}>
            <CaseUpper />
          </Button>
        </Tooltip>
      </div>
      <ColorInput label="Text colour" value={el.color} onChange={(color) => set({ color }, `${el.id}-color`)} />
    </Section>
  );
});
