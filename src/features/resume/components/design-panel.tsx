"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { Check, Search } from "lucide-react";
import { Badge } from "@/components/ui/display";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect } from "@/components/ui/input";
import { Segmented, Select, Slider } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import { DATE_FORMATS, type ResumeDocument, type ResumeSettings, type TemplateId } from "../schemas/resume";
import { ACCENT_SWATCHES, FONT_PAIRINGS, PAGE_SIZES, TEMPLATE_CATEGORIES, TEMPLATE_LIST, TEMPLATES, templateMatches, type TemplateCategory } from "../templates/registry";
import { LazyResumeThumbnail } from "./template-thumbnail";

export function DesignPanel({
  doc,
  onChange,
}: {
  doc: ResumeDocument;
  onChange: (patch: Partial<ResumeSettings>, group?: string) => void;
}) {
  const s = doc.settings;
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<TemplateCategory | "all">("all");
  // Thumbnails re-render with every edit; deferring keeps typing responsive.
  const previewDoc = useDeferredValue(doc);
  const visible = useMemo(() => TEMPLATE_LIST.filter((t) => t.id === s.templateId || templateMatches(t, query, category)), [query, category, s.templateId]);

  const chooseTemplate = (id: TemplateId) => {
    // Adopt the template's signature accent only if the user hasn't customised it.
    const usingDefaultAccent = ACCENT_SWATCHES.includes(s.accentColor) || s.accentColor === TEMPLATES[s.templateId].defaultAccent;
    onChange({ templateId: id, ...(usingDefaultAccent ? { accentColor: TEMPLATES[id].defaultAccent } : {}) });
  };

  return (
    <div className="space-y-8">
      <section aria-labelledby="design-template">
        <div className="mb-3 flex items-baseline justify-between">
          <h2 id="design-template" className="text-lg font-semibold tracking-tight">
            Template
          </h2>
          <span className="text-xs text-muted-foreground">{TEMPLATE_LIST.length} templates · switching keeps all your content</span>
        </div>
        <div className="mb-3 flex flex-col gap-2 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search templates or roles…" aria-label="Search templates" className="h-9 pl-8" />
          </div>
          <NativeSelect value={category} onChange={(e) => setCategory(e.target.value as TemplateCategory | "all")} aria-label="Template category" className="h-9 sm:w-48">
            <option value="all">All styles</option>
            {TEMPLATE_CATEGORIES.map((c) => (
              <option key={c.id} value={c.id}>
                {c.label}
              </option>
            ))}
          </NativeSelect>
        </div>
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4" role="radiogroup" aria-label="Resume template">
          {visible.map((t) => {
            const selected = t.id === s.templateId;
            return (
              <button
                key={t.id}
                type="button"
                role="radio"
                aria-checked={selected}
                onClick={() => chooseTemplate(t.id)}
                className={cn(
                  "group relative overflow-hidden rounded-lg border bg-surface text-left shadow-xs transition-all [contain-intrinsic-block-size:auto_260px] [content-visibility:auto] hover:-translate-y-0.5 hover:shadow-md",
                  selected ? "border-primary ring-2 ring-primary/30" : "border-border",
                )}
              >
                <LazyResumeThumbnail rootMargin="300px" doc={{ ...previewDoc, settings: { ...previewDoc.settings, templateId: t.id, accentColor: selected ? s.accentColor : t.defaultAccent, fontPairing: "template" } }} />
                <div className="border-t border-border px-2.5 py-2">
                  <p className="truncate text-[13px] font-medium">{t.name}</p>
                  <p className="truncate text-[11px] text-muted-foreground">{t.atsFriendly ? "ATS-friendly" : "Visual layout"}</p>
                </div>
                {selected && (
                  <span className="absolute right-2 top-2 flex size-5 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
                    <Check className="size-3" strokeWidth={3} />
                  </span>
                )}
              </button>
            );
          })}
        </div>
        {!TEMPLATES[s.templateId].atsFriendly && (
          <p className="mt-3 text-xs text-muted-foreground">
            <Badge tone="warning" className="mr-1.5">
              Note
            </Badge>
            Two-column layouts look great to people but some applicant tracking systems read them less reliably. Prefer a single-column template for online applications.
          </p>
        )}
      </section>

      <section aria-labelledby="design-colour" className="space-y-3">
        <h2 id="design-colour" className="text-sm font-semibold">
          Accent colour
        </h2>
        <div className="flex flex-wrap items-center gap-2" role="radiogroup" aria-label="Accent colour">
          {ACCENT_SWATCHES.map((c) => (
            <button
              key={c}
              type="button"
              role="radio"
              aria-checked={s.accentColor.toLowerCase() === c}
              aria-label={c}
              onClick={() => onChange({ accentColor: c })}
              className={cn("size-8 rounded-full border-2 border-white shadow-sm ring-1 ring-border transition-transform hover:scale-110", s.accentColor.toLowerCase() === c && "ring-2 ring-foreground")}
              style={{ background: c }}
            />
          ))}
          <label className="relative flex size-8 cursor-pointer items-center justify-center overflow-hidden rounded-full border border-dashed border-border-strong text-xs text-muted-foreground" title="Custom colour">
            <span className="sr-only">Custom accent colour</span>
            <input type="color" value={s.accentColor} onChange={(e) => onChange({ accentColor: e.target.value }, "accent")} className="absolute inset-0 size-full cursor-pointer opacity-0" />
            <span aria-hidden>+</span>
          </label>
          <Input
            aria-label="Accent hex value"
            value={s.accentColor}
            onChange={(e) => /^#[0-9a-fA-F]{6}$/.test(e.target.value) && onChange({ accentColor: e.target.value }, "accent")}
            className="h-8 w-24 font-mono text-xs"
            maxLength={7}
          />
        </div>
      </section>

      <section aria-labelledby="design-type" className="grid gap-5 sm:grid-cols-2">
        <h2 id="design-type" className="text-sm font-semibold sm:col-span-2">
          Typography & spacing
        </h2>
        <Field label="Font pairing" htmlFor="font-pairing">
          <Select id="font-pairing" value={s.fontPairing} onValueChange={(v) => onChange({ fontPairing: v as ResumeSettings["fontPairing"] })} options={FONT_PAIRINGS.map((f) => ({ value: f.id, label: f.label }))} />
        </Field>
        <Field label={`Text size · ${Math.round(s.fontScale * 100)}%`} htmlFor="font-scale">
          <Slider id="font-scale" thumbLabel="Text size" min={0.85} max={1.15} step={0.01} value={[s.fontScale]} onValueChange={([v]) => onChange({ fontScale: Number((v ?? 1).toFixed(2)) }, "font-scale")} className="mt-2" />
        </Field>
        <Field label="Line spacing" htmlFor="line-height">
          <Segmented
            label="Line spacing"
            value={s.lineHeight}
            onValueChange={(v) => onChange({ lineHeight: v })}
            options={[
              { value: "tight", label: "Tight" },
              { value: "normal", label: "Normal" },
              { value: "relaxed", label: "Relaxed" },
            ]}
          />
        </Field>
        <Field label="Page margins" htmlFor="margins">
          <Segmented
            label="Page margins"
            value={s.margin}
            onValueChange={(v) => onChange({ margin: v })}
            options={[
              { value: "compact", label: "Narrow" },
              { value: "normal", label: "Normal" },
              { value: "spacious", label: "Wide" },
            ]}
          />
        </Field>
      </section>

      <section aria-labelledby="design-page" className="grid gap-5 sm:grid-cols-2">
        <h2 id="design-page" className="text-sm font-semibold sm:col-span-2">
          Page & dates
        </h2>
        <Field label="Page size" htmlFor="page-size">
          <Select
            id="page-size"
            value={s.pageSize}
            onValueChange={(v) => onChange({ pageSize: v as ResumeSettings["pageSize"] })}
            options={(Object.keys(PAGE_SIZES) as Array<keyof typeof PAGE_SIZES>).map((k) => ({ value: k, label: PAGE_SIZES[k].label }))}
          />
        </Field>
        <Field label="Date format" htmlFor="date-format">
          <Select
            id="date-format"
            value={s.dateFormat}
            onValueChange={(v) => onChange({ dateFormat: v as ResumeSettings["dateFormat"] })}
            options={DATE_FORMATS.map((f) => ({
              value: f,
              label: { "MMM YYYY": "Mar 2024", "MMMM YYYY": "March 2024", "MM/YYYY": "03/2024", YYYY: "2024" }[f],
            }))}
          />
        </Field>
      </section>
    </div>
  );
}
