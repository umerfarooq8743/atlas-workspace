"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { ArrowRight, BadgeCheck, Cake, CreditCard, Heart, ImagePlus, Languages, MoonStar, PartyPopper, Printer, QrCode, Search, ShieldCheck, Sparkles, WandSparkles, X } from "lucide-react";
import { PRESET_BY_ID, presetFor } from "@/config/banner-presets";
import { PageContainer } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/display";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { Switch } from "@/components/ui/primitives";
import { bannerRepository } from "@/features/banners/schemas/banner";
import { validateImageFile } from "@/features/banners/services/assets";
import { pickFiles } from "@/lib/export/download";
import { useCollection } from "@/hooks/use-repository";
import { describeStorageError } from "@/lib/storage/errors";
import { cn, formatRelativeTime } from "@/lib/utils";
import { defaultContent, safeMapLink, type BusinessContent, type CardContent, type EventContent } from "../domain/content";
import { createCardDesign } from "../services/build";
import { CARD_CATEGORIES, CARD_TEMPLATES, contentForTemplate, subcategoriesOf, type CardCategory, type CardTemplate } from "../templates";
import { CardPreview } from "./card-preview";

const CATEGORY_ICON: Record<CardCategory, typeof CreditCard> = { business: CreditCard, wedding: Heart, islamic: MoonStar, birthday: Cake, celebration: PartyPopper };
const PAGE = 30;

/** Card designs live in Banner Studio's store; these presets mark them as cards. */
export function isCardPreset(id: string) {
  return id.startsWith("card-");
}

export function CardStudio() {
  const [category, setCategory] = useState<CardCategory | "all">("all");
  const [occasion, setOccasion] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const [active, setActive] = useState<CardTemplate | null>(null);
  const designs = useCollection(bannerRepository);
  const myCards = useMemo(() => designs.items.filter((d) => isCardPreset(d.presetId)).slice(0, 8), [designs.items]);
  const occasions = useMemo(() => (category === "all" ? [] : subcategoriesOf(category)), [category]);
  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return CARD_TEMPLATES.filter((t) => (category === "all" || t.category === category) && (!occasion || t.subcategory === occasion) && (!q || `${t.name} ${t.description} ${t.subcategory ?? ""} ${t.category}`.toLowerCase().includes(q)));
  }, [category, occasion, query]);
  const choose = (c: CardCategory | "all") => {
    setCategory(c);
    setOccasion(null);
    setLimit(PAGE);
  };
  const base = useMemo(() => defaultContent(), []);

  return (
    <PageContainer width="wide">
      <section className="card-studio-hero relative overflow-hidden rounded-3xl border border-border bg-surface px-6 py-9 shadow-sm sm:px-10">
        <div aria-hidden className="bg-glow pointer-events-none absolute inset-0 opacity-70" />
        <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 size-80 rounded-full bg-[radial-gradient(closest-side,color-mix(in_oklch,#d4af37_35%,transparent),transparent)]" />
        <div className="relative max-w-3xl">
          <Badge tone="primary" className="h-7 px-3 text-xs">
            <Sparkles /> {CARD_TEMPLATES.length} templates · Print-ready PDF · Urdu & Arabic
          </Badge>
          <h1 className="mt-5 font-display text-4xl leading-[1.05] tracking-tight text-balance sm:text-5xl">
            Cards people <span className="text-accent-gradient">keep.</span>
          </h1>
          <p className="mt-4 max-w-2xl text-muted-foreground text-pretty">Business cards, Nikkah and wedding invitations, Mehndi, Walima, Eid greetings and party invites. Type your details once, pick a design, and get a print-ready PDF or a WhatsApp-ready image. Free, private, no sign-up.</p>
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
            {[
              { icon: WandSparkles, label: "Auto-filled from your details" },
              { icon: QrCode, label: "Contact & map QR codes" },
              { icon: Languages, label: "بسم الله · دعوتِ نکاح" },
              { icon: Printer, label: "10-up print sheets with crop marks" },
            ].map((f) => (
              <li key={f.label} className="flex items-center gap-2">
                <f.icon className="size-4 text-primary" aria-hidden /> {f.label}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <div className="mt-8 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Card category">
        {[{ id: "all" as const, label: "All designs" }, ...CARD_CATEGORIES].map((c) => {
          const Icon = c.id === "all" ? Sparkles : CATEGORY_ICON[c.id];
          const count = c.id === "all" ? CARD_TEMPLATES.length : CARD_TEMPLATES.filter((t) => t.category === c.id).length;
          return (
            <button
              key={c.id}
              type="button"
              aria-pressed={category === c.id}
              onClick={() => choose(c.id)}
              className={cn("inline-flex h-9 items-center gap-2 rounded-full border px-4 text-sm font-medium transition-colors", category === c.id ? "border-primary bg-primary text-primary-foreground shadow-glow" : "border-border bg-surface text-muted-foreground hover:text-foreground")}
            >
              <Icon className="size-4" aria-hidden /> {c.label} <span className="tabular-nums opacity-60">{count}</span>
            </button>
          );
        })}
      </div>
        <div className="relative lg:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            aria-label="Search card designs"
            placeholder="Search: nikkah, gold, mehndi, 30th…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setLimit(PAGE);
            }}
            className="pl-9"
          />
        </div>
      </div>

      {occasions.length > 1 && (
        <div className="mt-4 flex flex-wrap gap-1.5" role="group" aria-label="Occasion">
          {[{ label: "All occasions", count: CARD_TEMPLATES.filter((t) => t.category === category).length }, ...occasions].map((o) => {
            const value = o.label === "All occasions" ? null : o.label;
            return (
              <button
                key={o.label}
                type="button"
                aria-pressed={occasion === value}
                onClick={() => {
                  setOccasion(value);
                  setLimit(PAGE);
                }}
                className={cn("h-7 rounded-full border px-3 text-xs font-medium transition-colors", occasion === value ? "border-foreground bg-foreground text-background" : "border-border bg-surface text-muted-foreground hover:text-foreground")}
              >
                {o.label} <span className="tabular-nums opacity-60">{o.count}</span>
              </button>
            );
          })}
        </div>
      )}

      <p className="mt-5 text-xs text-muted-foreground">
        {list.length} design{list.length === 1 ? "" : "s"}
        {occasion ? ` for ${occasion}` : ""}
      </p>
      <ul className="mt-3 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
        {list.slice(0, limit).map((t) => (
          <li key={t.id}>
            <button type="button" onClick={() => setActive(t)} className="card-template group flex h-full w-full flex-col overflow-hidden rounded-2xl border border-border bg-surface text-left shadow-xs transition-all hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg">
              <span className="checkerboard flex h-56 items-center justify-center p-4">
                <CardPreview template={t} content={contentForTemplate(t, base)} maxWidth={200} maxHeight={190} lazy />
              </span>
              <span className="flex flex-1 flex-col border-t border-border p-3">
                <span className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold">{t.name}</span>
                  <span className="flex -space-x-1" aria-hidden>
                    {t.swatch.map((c) => (
                      <span key={c} className="size-3.5 rounded-full border border-surface" style={{ background: c }} />
                    ))}
                  </span>
                </span>
                <span className="mt-0.5 text-xs text-muted-foreground">{t.description}</span>
                <span className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground/80">
                  {t.subcategory && <span className="rounded-full bg-muted px-2 py-0.5 font-medium text-foreground/80">{t.subcategory}</span>}
                  {t.photoSlot && <span className="rounded-full bg-primary-soft px-2 py-0.5 font-medium text-primary-soft-foreground">{t.photoSlot === "logo" ? "Logo" : "Photo"}</span>}
                  <span>{presetFor(t.presetId)?.label}</span>
                </span>
                <span className="mt-auto flex items-center gap-1 pt-3 text-xs font-semibold text-primary">
                  Use this design <ArrowRight className="size-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden />
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {list.length > limit && (
        <div className="mt-6 flex justify-center">
          <Button variant="secondary" onClick={() => setLimit((l) => l + PAGE)}>
            Show {Math.min(PAGE, list.length - limit)} more designs
          </Button>
        </div>
      )}
      {list.length === 0 && <p className="mt-6 rounded-2xl border border-dashed border-border p-10 text-center text-sm text-muted-foreground">No designs match. Try another word or category.</p>}

      {myCards.length > 0 && (
        <section aria-labelledby="my-cards" className="mt-12">
          <div className="mb-4 flex items-end justify-between gap-3">
            <h2 id="my-cards" className="font-display text-lg">
              Your cards
            </h2>
            <Link href="/banners/" className="text-[13px] font-medium text-primary hover:underline">
              All designs →
            </Link>
          </div>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {myCards.map((d) => (
              <li key={d.id}>
                <Link href={`/banners/edit/?id=${encodeURIComponent(d.id)}`} className="group block overflow-hidden rounded-xl border border-border bg-surface shadow-xs transition-shadow hover:shadow-md">
                  <span className="checkerboard flex h-32 items-center justify-center p-2">
                    {d.thumbnail ? (
                      <img src={d.thumbnail} alt="" className="max-h-full max-w-full rounded-sm shadow-sm" />
                    ) : (
                      <CreditCard className="size-6 text-muted-foreground" aria-hidden />
                    )}
                  </span>
                  <span className="block truncate border-t border-border px-3 py-2 text-xs">
                    <span className="font-medium">{d.title}</span>
                    <span className="block text-muted-foreground">
                      {PRESET_BY_ID.get(d.presetId)?.label ?? "Card"} · {formatRelativeTime(d.updatedAt)}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="mt-10 flex items-center gap-2 text-xs text-muted-foreground">
        <ShieldCheck className="size-3.5 text-success" aria-hidden /> Names, numbers and addresses stay in this browser. Nothing is uploaded.
      </p>

      {active && <QuickFill key={active.id} template={active} base={base} onClose={() => setActive(null)} />}
    </PageContainer>
  );
}

/* -------------------------------- Quick fill -------------------------------- */

const BUSINESS_FIELDS: Array<{ key: keyof BusinessContent; label: string; placeholder?: string; wide?: boolean }> = [
  { key: "name", label: "Full name" },
  { key: "title", label: "Job title" },
  { key: "company", label: "Company" },
  { key: "tagline", label: "Tagline", placeholder: "Optional" },
  { key: "phone", label: "Phone" },
  { key: "email", label: "Email" },
  { key: "website", label: "Website" },
  { key: "address", label: "Address", wide: true },
];

const EVENT_FIELDS: Array<{ key: keyof EventContent; label: string; type?: "date" | "area"; hint?: string; wide?: boolean }> = [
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
  { key: "mapLink", label: "Google Maps link", hint: "Turns into a 'scan for directions' QR" },
];

function QuickFill({ template, base, onClose }: { template: CardTemplate; base: CardContent; onClose: () => void }) {
  const router = useRouter();
  const [content, setContent] = useState<CardContent>(() => contentForTemplate(template, base));
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [photo, setPhoto] = useState<File | null>(null);
  const photoUrl = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo]);
  useEffect(() => () => {
    if (photoUrl) URL.revokeObjectURL(photoUrl);
  }, [photoUrl]);
  const addPhoto = async () => {
    const [file] = await pickFiles("image/png,image/jpeg,image/webp,image/svg+xml");
    if (!file) return;
    const problem = validateImageFile(file);
    if (problem) toast.error(problem);
    else setPhoto(file);
  };
  const preset = presetFor(template.presetId);
  const isBusiness = template.kind === "business";
  const mapInvalid = !isBusiness && content.qr && content.event.mapLink.trim() !== "" && !safeMapLink(content.event.mapLink);

  const setBiz = (key: keyof BusinessContent, value: string) => setContent((c) => ({ ...c, business: { ...c.business, [key]: value } }));
  const setEv = (key: keyof EventContent, value: string) => setContent((c) => ({ ...c, event: { ...c.event, [key]: value } }));

  const create = async () => {
    setBusy(true);
    try {
      const name = title.trim() || (isBusiness ? `${content.business.name || "Business"} · card` : `${[content.event.hostA, content.event.hostB].filter(Boolean).join(" & ") || template.name} · ${content.event.headline || template.name}`);
      const saved = await createCardDesign(template, content, name, photo);
      toast.success("Card created", { description: "Fine-tune anything, then export a print-ready PDF." });
      router.push(`/banners/edit/?id=${encodeURIComponent(saved.id)}`);
    } catch (e) {
      toast.error(describeStorageError(e));
      setBusy(false);
    }
  };

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <WandSparkles className="size-4 text-primary" /> {template.name}
          </DialogTitle>
          <DialogDescription>
            Fill in your details and watch the card update. {preset?.label}. You can edit every layer afterwards.
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="grid gap-6 md:grid-cols-[1fr_minmax(0,0.95fr)]">
          <div className="grid content-start gap-3 sm:grid-cols-2">
            {isBusiness
              ? BUSINESS_FIELDS.map((f) => (
                  <Field key={f.key} label={f.label} htmlFor={`cf-${f.key}`} className={f.wide ? "sm:col-span-2" : undefined}>
                    <Input id={`cf-${f.key}`} value={content.business[f.key]} placeholder={f.placeholder} maxLength={160} onChange={(e) => setBiz(f.key, e.target.value)} />
                  </Field>
                ))
              : EVENT_FIELDS.map((f) => (
                  <Field key={f.key} label={f.label} htmlFor={`cf-${f.key}`} hint={f.hint} className={f.wide ? "sm:col-span-2" : undefined} error={f.key === "mapLink" && mapInvalid ? "Use a web link (https://…)" : undefined}>
                    {f.type === "area" ? (
                      <Textarea id={`cf-${f.key}`} rows={2} value={content.event[f.key]} maxLength={400} onChange={(e) => setEv(f.key, e.target.value)} />
                    ) : (
                      <Input id={`cf-${f.key}`} type={f.type === "date" ? "date" : "text"} value={content.event[f.key]} maxLength={200} onChange={(e) => setEv(f.key, e.target.value)} />
                    )}
                  </Field>
                ))}
            {template.photoSlot && (
              <div className="flex items-center gap-3 rounded-xl border border-dashed border-border p-3 sm:col-span-2">
                {photoUrl ? (
                  <img src={photoUrl} alt="" className="size-14 rounded-lg border border-border bg-white object-contain" />
                ) : (
                  <span className="flex size-14 items-center justify-center rounded-lg bg-primary-soft text-primary">
                    <ImagePlus className="size-5" />
                  </span>
                )}
                <span className="min-w-0 flex-1 text-sm">
                  <span className="block font-medium">{template.photoSlot === "logo" ? "Company logo" : "Your photo or couple illustration"}</span>
                  <span className="block text-xs text-muted-foreground">{template.photoSlot === "logo" ? "Replaces the monogram. PNG with transparency looks best." : "Fills the framed slot on this design. Stays on your device."}</span>
                </span>
                {photo ? (
                  <Button variant="ghost" size="icon-sm" aria-label="Remove image" onClick={() => setPhoto(null)}>
                    <X />
                  </Button>
                ) : (
                  <Button variant="secondary" size="sm" onClick={() => void addPhoto()}>
                    Upload
                  </Button>
                )}
              </div>
            )}
            <label className="flex items-center justify-between gap-3 rounded-xl border border-border p-3 text-sm sm:col-span-2">
              <span>
                <span className="flex items-center gap-2 font-medium">
                  <QrCode className="size-4 text-primary" /> {isBusiness ? "Scan-to-save contact QR" : "Directions QR"}
                </span>
                <span className="text-xs text-muted-foreground">{isBusiness ? "Phones offer to save your contact when they scan it." : "Guests scan it to open the venue in Google Maps."}</span>
              </span>
              <Switch checked={content.qr} onCheckedChange={(qr) => setContent((c) => ({ ...c, qr }))} aria-label="Include QR code" />
            </label>
            <Field label="Save as" htmlFor="cf-title" optional className="sm:col-span-2">
              <Input id="cf-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Name in your library" />
            </Field>
          </div>
          <div className="order-first md:order-none">
            <div className="checkerboard sticky top-0 flex min-h-[320px] items-center justify-center rounded-2xl border border-border p-5">
              <CardPreview template={template} content={content} photo={photo} maxWidth={360} maxHeight={460} debounce={220} />
            </div>
            <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
              <BadgeCheck className="size-3.5 text-success" /> {preset?.print ? `${preset.print.widthMm} × ${preset.print.heightMm} mm at 300 DPI` : `${preset?.width} × ${preset?.height}px`}
            </p>
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={() => void create()} loading={busy} disabled={mapInvalid}>
            Create card <ArrowRight />
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
