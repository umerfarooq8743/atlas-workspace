"use client";

import { useMemo, useState } from "react";
import { Check, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { colorScale, contrastRatio, formatColor, parseColor, rgbToHex, wcagRating, type RGBA } from "../../transformations/color";
import { CopyField, Panel } from "./shared";

function ColorInput({ id, label, value, onChange, rgba }: { id: string; label: string; value: string; onChange: (v: string) => void; rgba: RGBA | null }) {
  return (
    <div className="space-y-1.5">
      <label htmlFor={id} className="text-[13px] font-medium">
        {label}
      </label>
      <div className="flex gap-2">
        <label className="relative size-9 shrink-0 cursor-pointer overflow-hidden rounded-md border border-border shadow-xs" style={{ background: rgba ? rgbToHex(rgba) : "transparent" }}>
          <span className="sr-only">Pick {label.toLowerCase()}</span>
          <input type="color" className="absolute inset-0 cursor-pointer opacity-0" value={rgba ? rgbToHex({ ...rgba, a: 1 }, false) : "#000000"} onChange={(e) => onChange(e.target.value)} />
        </label>
        <Input id={id} value={value} onChange={(e) => onChange(e.target.value)} className="font-mono" aria-invalid={!rgba || undefined} placeholder="#0f6e78, rgb(…), hsl(…), tomato" />
      </div>
      {!rgba && value.trim() && <p className="text-xs text-destructive">Not a recognised colour.</p>}
    </div>
  );
}

function Rating({ ok, label }: { ok: boolean; label: string }) {
  return (
    <li className={cn("flex items-center justify-between rounded-md px-2.5 py-1.5 text-[13px]", ok ? "bg-success-soft" : "bg-destructive-soft")}>
      {label}
      <span className={cn("flex items-center gap-1 text-xs font-semibold", ok ? "text-success" : "text-destructive")}>
        {ok ? <Check className="size-3.5" /> : <X className="size-3.5" />}
        {ok ? "Pass" : "Fail"}
      </span>
    </li>
  );
}

export default function ColorConverterTool() {
  const [fg, setFg] = useState("#0f6e78");
  const [bg, setBg] = useState("#ffffff");
  const fgRgba = useMemo(() => parseColor(fg), [fg]);
  const bgRgba = useMemo(() => parseColor(bg), [bg]);
  const formats = fgRgba ? formatColor(fgRgba) : null;
  const ratio = fgRgba && bgRgba ? contrastRatio(fgRgba, bgRgba) : null;
  const rating = ratio ? wcagRating(ratio) : null;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel title="Convert">
        <ColorInput id="cc-color" label="Colour" value={fg} onChange={setFg} rgba={fgRgba} />
        {formats && (
          <div className="mt-4 space-y-2">
            <CopyField label="HEX" value={formats.hex} />
            <CopyField label="RGB" value={formats.rgb} />
            <CopyField label="RGB (legacy)" value={formats.rgbLegacy} />
            <CopyField label="HSL" value={formats.hsl} />
            <CopyField label="HSV" value={formats.hsv} />
            <CopyField label="CMYK" value={formats.cmyk} />
          </div>
        )}
        {fgRgba && (
          <div className="mt-5">
            <p className="mb-2 text-xs font-medium text-muted-foreground">Tints & shades</p>
            <div className="flex overflow-hidden rounded-lg border border-border">
              {colorScale(fgRgba).map((c) => (
                <button key={c} type="button" title={c} onClick={() => setFg(c)} className="h-10 flex-1 transition-transform hover:scale-y-110" style={{ background: c }} aria-label={`Use ${c}`} />
              ))}
            </div>
          </div>
        )}
      </Panel>
      <Panel title="Contrast checker (WCAG 2.2)">
        <ColorInput id="cc-bg" label="Background" value={bg} onChange={setBg} rgba={bgRgba} />
        <div className="mt-4 overflow-hidden rounded-lg border border-border" style={{ background: bgRgba ? rgbToHex(bgRgba) : "#fff", color: fgRgba ? rgbToHex(fgRgba) : "#000" }}>
          <div className="p-5">
            <p className="text-2xl font-semibold">Large heading text</p>
            <p className="mt-1 text-sm">Normal body text should be easy to read for everyone.</p>
          </div>
        </div>
        {ratio && rating && (
          <>
            <p className="mt-4 text-3xl font-semibold tabular-nums">
              {ratio.toFixed(2)}
              <span className="text-lg text-muted-foreground">:1</span>
            </p>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              <Rating ok={rating.aaNormal} label="AA · normal text (4.5:1)" />
              <Rating ok={rating.aaLarge} label="AA · large text (3:1)" />
              <Rating ok={rating.aaaNormal} label="AAA · normal text (7:1)" />
              <Rating ok={rating.aaaLarge} label="AAA · large text (4.5:1)" />
            </ul>
            <p className="mt-3 text-xs text-muted-foreground">Contrast uses the WCAG relative-luminance formula; alpha is ignored.</p>
          </>
        )}
      </Panel>
    </div>
  );
}
