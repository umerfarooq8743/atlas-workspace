"use client";

import { useRef, useState } from "react";
import { toast } from "sonner";
import { ArrowDown, ArrowUp, FileDown, ListPlus, Plus, Trash2, Upload, Users } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { downloadBlob, pickFiles, readFileAsText, safeFilename } from "@/lib/export/download";
import { moveItem } from "@/lib/utils";
import { parseRecipients, type BusinessContent, type CardContent, type CertificateContent, type EventContent, type MenuContent, type MenuSection, type PromoContent } from "../domain/content";
import type { CardTemplate } from "../templates";

/*
 * Quick-fill forms for each kind of design. Every field is optional and
 * pre-filled with the template's sample content, so a design looks complete
 * immediately and people only change what they need.
 */

type Setter<T> = <K extends keyof T>(key: K, value: T[K]) => void;

function Fields<T extends object>({ value, set, fields, idPrefix }: { value: T; set: Setter<T>; idPrefix: string; fields: Array<{ key: keyof T & string; label: string; type?: "date" | "area" | "url"; hint?: string; wide?: boolean; placeholder?: string; error?: string }> }) {
  return (
    <>
      {fields.map((f) => (
        <Field key={f.key} label={f.label} htmlFor={`${idPrefix}-${f.key}`} hint={f.hint} error={f.error} className={f.wide ? "sm:col-span-2" : undefined}>
          {f.type === "area" ? (
            <Textarea id={`${idPrefix}-${f.key}`} rows={2} value={String(value[f.key] ?? "")} maxLength={500} placeholder={f.placeholder} onChange={(e) => set(f.key, e.target.value as T[typeof f.key])} />
          ) : (
            <Input id={`${idPrefix}-${f.key}`} type={f.type === "date" ? "date" : "text"} value={String(value[f.key] ?? "")} maxLength={240} placeholder={f.placeholder} onChange={(e) => set(f.key, e.target.value as T[typeof f.key])} />
          )}
        </Field>
      ))}
    </>
  );
}

export function BusinessForm({ value, set }: { value: BusinessContent; set: Setter<BusinessContent> }) {
  return (
    <Fields
      value={value}
      set={set}
      idPrefix="biz"
      fields={[
        { key: "name", label: "Full name" },
        { key: "title", label: "Job title" },
        { key: "company", label: "Company" },
        { key: "tagline", label: "Tagline", placeholder: "Optional" },
        { key: "phone", label: "Phone" },
        { key: "email", label: "Email" },
        { key: "website", label: "Website" },
        { key: "address", label: "Address", wide: true },
      ]}
    />
  );
}

export function EventForm({ value, set, mapError }: { value: EventContent; set: Setter<EventContent>; mapError?: string }) {
  return (
    <Fields
      value={value}
      set={set}
      idPrefix="ev"
      fields={[
        { key: "headline", label: "Event", hint: "e.g. Nikah Ceremony, Mehndi Night, Walima" },
        { key: "intro", label: "Opening line" },
        { key: "hostA", label: "Bride / name" },
        { key: "hostB", label: "Groom / second name", hint: "Leave empty for a single host" },
        { key: "familyA", label: "Bride's family" },
        { key: "familyB", label: "Groom's family" },
        { key: "date", label: "Date", type: "date" },
        { key: "time", label: "Time" },
        { key: "venue", label: "Venue" },
        { key: "address", label: "Venue address" },
        { key: "message", label: "Message or dua", type: "area", wide: true },
        { key: "rsvp", label: "RSVP" },
        { key: "mapLink", label: "Google Maps link", hint: "Turns into a 'scan for directions' QR", error: mapError },
      ]}
    />
  );
}

export function CertificateForm({ value, set, verifyError }: { value: CertificateContent; set: Setter<CertificateContent>; verifyError?: string }) {
  return (
    <Fields
      value={value}
      set={set}
      idPrefix="cert"
      fields={[
        { key: "title", label: "Title", hint: "Certificate, Award, Diploma…" },
        { key: "subtitle", label: "Subtitle", hint: "of Completion, of Excellence…" },
        { key: "recipient", label: "Recipient name", wide: true },
        { key: "preamble", label: "Presentation line", wide: true },
        { key: "reason", label: "For…", wide: true },
        { key: "achievement", label: "Course or achievement", wide: true },
        { key: "description", label: "Details", type: "area", wide: true },
        { key: "issuer", label: "Issued by (your organisation)" },
        { key: "date", label: "Date", type: "date" },
        { key: "signer1", label: "Signatory 1" },
        { key: "signer1Title", label: "Signatory 1 title" },
        { key: "signer2", label: "Signatory 2" },
        { key: "signer2Title", label: "Signatory 2 title" },
        { key: "certificateId", label: "Certificate ID", hint: "Bulk export counts up from this" },
        { key: "verifyUrl", label: "Verification link", hint: "{id} is replaced by the certificate ID", error: verifyError },
      ]}
    />
  );
}

export function PromoForm({ value, set, linkError }: { value: PromoContent; set: Setter<PromoContent>; linkError?: string }) {
  return (
    <Fields
      value={value}
      set={set}
      idPrefix="promo"
      fields={[
        { key: "brand", label: "Brand" },
        { key: "eyebrow", label: "Small label", hint: "Limited time, New, Join us…" },
        { key: "headline", label: "Headline", wide: true },
        { key: "subheadline", label: "Subheadline", wide: true },
        { key: "offer", label: "Offer or badge", hint: "50% OFF, FREE, Rs 999" },
        { key: "cta", label: "Button text" },
        { key: "details", label: "Details", type: "area", wide: true },
        { key: "date", label: "Date", type: "date" },
        { key: "contact", label: "Phone / contact" },
        { key: "website", label: "Website", hint: "Becomes a QR code", error: linkError },
      ]}
    />
  );
}

/* ------------------------------- Menu editor -------------------------------- */

export function MenuForm({ value, onChange }: { value: MenuContent; onChange: (m: MenuContent) => void }) {
  const setSection = (i: number, sec: MenuSection) => onChange({ ...value, sections: value.sections.map((s, k) => (k === i ? sec : s)) });
  return (
    <>
      <Field label="Restaurant" htmlFor="menu-name">
        <Input id="menu-name" value={value.restaurant} maxLength={80} onChange={(e) => onChange({ ...value, restaurant: e.target.value })} />
      </Field>
      <Field label="Tagline" htmlFor="menu-tag">
        <Input id="menu-tag" value={value.tagline} maxLength={120} onChange={(e) => onChange({ ...value, tagline: e.target.value })} />
      </Field>
      <div className="space-y-3 sm:col-span-2">
        {value.sections.map((sec, si) => (
          <fieldset key={si} className="rounded-xl border border-border bg-background/60 p-3">
            <legend className="sr-only">Section {si + 1}</legend>
            <div className="flex items-center gap-1.5">
              <Input aria-label={`Section ${si + 1} title`} value={sec.title} maxLength={60} onChange={(e) => setSection(si, { ...sec, title: e.target.value })} className="h-8 font-semibold" />
              <Button size="icon-xs" variant="ghost" aria-label="Move section up" disabled={si === 0} onClick={() => onChange({ ...value, sections: moveItem(value.sections, si, si - 1) })}>
                <ArrowUp />
              </Button>
              <Button size="icon-xs" variant="ghost" aria-label="Move section down" disabled={si === value.sections.length - 1} onClick={() => onChange({ ...value, sections: moveItem(value.sections, si, si + 1) })}>
                <ArrowDown />
              </Button>
              <Button size="icon-xs" variant="destructive-ghost" aria-label="Remove section" onClick={() => onChange({ ...value, sections: value.sections.filter((_, k) => k !== si) })}>
                <Trash2 />
              </Button>
            </div>
            <ul className="mt-2 space-y-1.5">
              {sec.items.map((it, ii) => (
                <li key={ii} className="grid grid-cols-[1fr_5.5rem_auto] gap-1.5">
                  <Input aria-label={`${sec.title} item ${ii + 1} name`} value={it.name} maxLength={80} placeholder="Dish" onChange={(e) => setSection(si, { ...sec, items: sec.items.map((x, k) => (k === ii ? { ...x, name: e.target.value } : x)) })} className="h-8 text-[13px]" />
                  <Input aria-label={`${sec.title} item ${ii + 1} price`} value={it.price} maxLength={20} placeholder="Price" onChange={(e) => setSection(si, { ...sec, items: sec.items.map((x, k) => (k === ii ? { ...x, price: e.target.value } : x)) })} className="h-8 text-right text-[13px] tabular-nums" />
                  <Button size="icon-xs" variant="ghost" aria-label="Remove dish" onClick={() => setSection(si, { ...sec, items: sec.items.filter((_, k) => k !== ii) })}>
                    <Trash2 />
                  </Button>
                  <Input aria-label={`${sec.title} item ${ii + 1} description`} value={it.description} maxLength={140} placeholder="Description (optional)" onChange={(e) => setSection(si, { ...sec, items: sec.items.map((x, k) => (k === ii ? { ...x, description: e.target.value } : x)) })} className="col-span-2 h-7 text-xs" />
                </li>
              ))}
            </ul>
            <Button size="xs" variant="ghost" className="mt-1.5" disabled={sec.items.length >= 20} onClick={() => setSection(si, { ...sec, items: [...sec.items, { name: "", description: "", price: "" }] })}>
              <Plus /> Add dish
            </Button>
          </fieldset>
        ))}
        <Button size="sm" variant="secondary" className="w-full border-dashed" disabled={value.sections.length >= 10} onClick={() => onChange({ ...value, sections: [...value.sections, { title: "New section", items: [{ name: "", description: "", price: "" }] }] })}>
          <ListPlus /> Add section
        </Button>
      </div>
      <Field label="Address, phone, hours" htmlFor="menu-foot" className="sm:col-span-2">
        <Input id="menu-foot" value={value.footer} maxLength={200} onChange={(e) => onChange({ ...value, footer: e.target.value })} />
      </Field>
      <Field label="Small print" htmlFor="menu-note">
        <Input id="menu-note" value={value.note} maxLength={120} onChange={(e) => onChange({ ...value, note: e.target.value })} />
      </Field>
      <Field label="Online menu link" htmlFor="menu-web" hint="Becomes a QR code">
        <Input id="menu-web" value={value.website} maxLength={240} onChange={(e) => onChange({ ...value, website: e.target.value })} />
      </Field>
    </>
  );
}

/* ---------------------------- Bulk certificates ----------------------------- */

export function BulkCertificates({ template, content, presetId, photo }: { template: CardTemplate; content: CardContent; presetId: string; photo: Blob | null }) {
  const [text, setText] = useState("");
  const [progress, setProgress] = useState<{ done: number; total: number } | null>(null);
  const abort = useRef<AbortController | null>(null);
  const names = parseRecipients(text);

  const importCsv = async () => {
    const [file] = await pickFiles(".csv,.txt,text/csv,text/plain");
    if (!file) return;
    try {
      setText(await readFileAsText(file, 2 * 1024 * 1024));
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't read the file");
    }
  };

  const run = async () => {
    const { bulkCertificatesPdf, MAX_BULK } = await import("../services/bulk");
    if (names.length > MAX_BULK) return toast.error(`Up to ${MAX_BULK} names at a time.`);
    abort.current = new AbortController();
    setProgress({ done: 0, total: names.length });
    try {
      const bytes = await bulkCertificatesPdf(template, content, names, { presetId, photo, signal: abort.current.signal, onProgress: (done, total) => setProgress({ done, total }) });
      downloadBlob(new Blob([bytes.slice().buffer], { type: "application/pdf" }), `${safeFilename(`${content.certificate.achievement || "certificates"} ${names.length}`, "certificates")}.pdf`);
      toast.success(`${names.length} certificates ready`, { description: "One page per person, with unique IDs and QR codes." });
    } catch (e) {
      if ((e as Error).name !== "AbortError") toast.error(e instanceof Error ? e.message : "Bulk export failed");
    } finally {
      setProgress(null);
      abort.current = null;
    }
  };

  return (
    <div className="rounded-xl border border-primary/25 bg-primary-soft/40 p-3 sm:col-span-2">
      <p className="flex items-center gap-2 text-sm font-semibold">
        <Users className="size-4 text-primary" /> Bulk certificates
      </p>
      <p className="mt-0.5 text-xs text-muted-foreground">One name per line, or import a CSV (first column). Each person gets their own page, an ID counting up from “{content.certificate.certificateId || "CERT-0001"}” and a matching verification QR.</p>
      <Textarea aria-label="Recipient names" rows={4} className="mt-2 text-[13px]" value={text} placeholder={"Ayesha Rahman\nHamza Ali\nSara Ahmed"} onChange={(e) => setText(e.target.value)} />
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <Button size="xs" variant="secondary" onClick={() => void importCsv()}>
          <Upload /> Import CSV
        </Button>
        <span className="text-xs text-muted-foreground">{names.length} unique name{names.length === 1 ? "" : "s"}</span>
        <span className="flex-1" />
        {progress ? (
          <>
            <span className="text-xs tabular-nums">
              {progress.done} / {progress.total}
            </span>
            <div className="h-1.5 w-24 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuemin={0} aria-valuemax={progress.total} aria-valuenow={progress.done} aria-label="Bulk export progress">
              <div className="h-full bg-primary transition-[width]" style={{ width: `${(progress.done / progress.total) * 100}%` }} />
            </div>
            <Button size="xs" variant="ghost" onClick={() => abort.current?.abort()}>
              Cancel
            </Button>
          </>
        ) : (
          <Button size="xs" variant="primary" disabled={!names.length} onClick={() => void run()}>
            <FileDown /> Download {names.length || ""} as PDF
          </Button>
        )}
      </div>
    </div>
  );
}
