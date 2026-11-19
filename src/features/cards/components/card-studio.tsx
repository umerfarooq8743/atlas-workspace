"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { ArrowRight, Award, BadgeCheck, Cake, CreditCard, Heart, ImagePlus, Languages, Layers, Megaphone, MoonStar, PartyPopper, Presentation, Printer, QrCode, Search, ShieldCheck, Sparkles, Users, UtensilsCrossed, WandSparkles, X } from "lucide-react";
import { PRESET_BY_ID, presetFor } from "@/config/banner-presets";
import { PageContainer } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/display";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Segmented, Switch } from "@/components/ui/primitives";
import { bannerRepository } from "@/features/banners/schemas/banner";
import { validateImageFile } from "@/features/banners/services/assets";
import { pickFiles } from "@/lib/export/download";
import { useCollection } from "@/hooks/use-repository";
import { describeStorageError } from "@/lib/storage/errors";
import { cn, formatRelativeTime } from "@/lib/utils";
import { defaultContent, safeMapLink, verifyLink, type CardContent } from "../domain/content";
import { createCardDesign } from "../services/build";
import { CARD_CATEGORIES, CARD_TEMPLATES, contentForTemplate, subcategoriesOf, type CardCategory, type CardTemplate } from "../templates";
import { CardPreview } from "./card-preview";
import { BulkCertificates, BusinessForm, CertificateForm, EventForm, MenuForm, PromoForm } from "./studio-forms";

const CATEGORY_ICON: Record<CardCategory, typeof CreditCard> = {
  business: CreditCard,
  wedding: Heart,
  islamic: MoonStar,
  birthday: Cake,
  celebration: PartyPopper,
  certificate: Award,
  menu: UtensilsCrossed,
  post: Megaphone,
  poster: Presentation,
};
const PAGE = 30;

/** Every size a Studio template can be created at (used to list "your designs"). */
const STUDIO_PRESETS = new Set(CARD_TEMPLATES.flatMap((t) => [t.presetId, ...(t.sizes ?? [])]));

export interface StudioHero {
  badge: string;
  title: ReactNode;
  description: string;
  features: Array<{ icon: typeof Sparkles; label: string }>;
  /** Accent glow colour behind the hero. */
  glow: string;
}

export const STUDIO_HEROES = {
  cards: {
    badge: "Print-ready PDF · Urdu & Arabic",
    title: (
      <>
        Cards people <span className="text-accent-gradient">keep.</span>
      </>
    ),
    description: "Business cards, Nikkah and wedding invitations, Mehndi, Walima, Eid greetings and party invites. Type your details once, pick a design, and get a print-ready PDF or a WhatsApp-ready image. Free, private, no sign-up.",
    features: [
      { icon: WandSparkles, label: "Auto-filled from your details" },
      { icon: QrCode, label: "Contact & map QR codes" },
      { icon: Languages, label: "بسم الله · دعوتِ نکاح" },
      { icon: Printer, label: "10-up print sheets with crop marks" },
    ],
    glow: "#d4af37",
  },
  certificates: {
    badge: "Bulk create · Verification QR · Print-ready",
    title: (
      <>
        Certificates that look <span className="text-accent-gradient">official.</span>
      </>
    ),
    description: "Course completion, achievement, training, appreciation and awards for your organisation. Add your logo and signatures, then create one, or a hundred from a list of names, each with its own ID and verification QR.",
    features: [
      { icon: Users, label: "Bulk: paste names or import CSV" },
      { icon: QrCode, label: "Scan-to-verify with unique IDs" },
      { icon: Award, label: "Seals, guilloché borders, badges" },
      { icon: Printer, label: "A4 and US Letter PDF" },
    ],
    glow: "#c9a35a",
  },
  menus: {
    badge: "Print & TV menu boards · QR to order",
    title: (
      <>
        Menus that make people <span className="text-accent-gradient">hungry.</span>
      </>
    ),
    description: "Restaurant, café and street-food menus with your dishes, prices and logo. Sections balance across columns automatically, and the same menu prints on A4, a slim table card or a TV above the counter.",
    features: [
      { icon: UtensilsCrossed, label: "Add sections, dishes and prices" },
      { icon: Layers, label: "Auto-balanced columns" },
      { icon: QrCode, label: "Online menu QR" },
      { icon: Printer, label: "A4, DL and 1080p sizes" },
    ],
    glow: "#ea580c",
  },
  marketing: {
    badge: "Instagram · WhatsApp · Print posters",
    title: (
      <>
        Marketing that <span className="text-accent-gradient">stops the scroll.</span>
      </>
    ),
    description: "Sale posts, grand openings, events, webinars, hiring and Eid offers, written and designed for you. One design adapts to square, portrait and story posts, A4 flyers and large posters.",
    features: [
      { icon: Megaphone, label: "Ready-written campaigns" },
      { icon: Layers, label: "Post, story, flyer and poster sizes" },
      { icon: ImagePlus, label: "Add your product photo" },
      { icon: QrCode, label: "Website QR code" },
    ],
    glow: "#db2777",
  },
} satisfies Record<string, StudioHero>;

/** `studio` picks the hero copy; `scope` limits the categories (both are plain data, so server pages can pass them). */
export function CardStudio({ scope, studio = "cards" }: { scope?: CardCategory[]; studio?: keyof typeof STUDIO_HEROES }) {
  const hero: StudioHero = STUDIO_HEROES[studio];
  const categories = useMemo(() => (scope ? CARD_CATEGORIES.filter((c) => scope.includes(c.id)) : CARD_CATEGORIES), [scope]);
  const pool = useMemo(() => (scope ? CARD_TEMPLATES.filter((t) => scope.includes(t.category)) : CARD_TEMPLATES), [scope]);
  const [category, setCategory] = useState<CardCategory | "all">(scope?.length === 1 ? scope[0]! : "all");
  const [occasion, setOccasion] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const [active, setActive] = useState<CardTemplate | null>(null);
  const designs = useCollection(bannerRepository);
  const scopePresets = useMemo(() => new Set(pool.flatMap((t) => [t.presetId, ...(t.sizes ?? [])])), [pool]);
  const mine = useMemo(() => designs.items.filter((d) => STUDIO_PRESETS.has(d.presetId) && scopePresets.has(d.presetId)).slice(0, 8), [designs.items, scopePresets]);
  const occasions = useMemo(() => (category === "all" ? [] : subcategoriesOf(category)), [category]);
  const list = useMemo(() => {
    const q = query.trim().toLowerCase();
    return pool.filter((t) => (category === "all" || t.category === category) && (!occasion || t.subcategory === occasion) && (!q || `${t.name} ${t.description} ${t.subcategory ?? ""} ${t.category}`.toLowerCase().includes(q)));
  }, [pool, category, occasion, query]);
  const choose = (c: CardCategory | "all") => {
    setCategory(c);
    setOccasion(null);
    setLimit(PAGE);
  };
  const base = useMemo(() => defaultContent(), []);

  return (
    <PageContainer width="wide">
      <section className="studio-hero relative overflow-hidden rounded-3xl border border-border bg-surface px-6 py-9 shadow-sm sm:px-10">
        <div aria-hidden className="bg-glow pointer-events-none absolute inset-0 opacity-70" />
        <div aria-hidden className="pointer-events-none absolute -right-20 -top-24 size-96 rounded-full" style={{ background: `radial-gradient(closest-side, color-mix(in oklch, ${hero.glow} 38%, transparent), transparent)` }} />
        <div aria-hidden className="bg-grid-fade pointer-events-none absolute inset-0 opacity-30 [mask-image:radial-gradient(ellipse_at_top_right,black_15%,transparent_65%)]" />
        <div className="relative max-w-3xl">
          <Badge tone="primary" className="h-7 px-3 text-xs">
            <Sparkles /> {pool.length} templates · {hero.badge}
          </Badge>
          <h1 className="mt-5 font-display text-4xl leading-[1.05] tracking-tight text-balance sm:text-5xl">{hero.title}</h1>
          <p className="mt-4 max-w-2xl text-muted-foreground text-pretty">{hero.description}</p>
          <ul className="mt-6 flex flex-wrap gap-x-6 gap-y-2 text-sm text-muted-foreground">
            {hero.features.map((f) => (
              <li key={f.label} className="flex items-center gap-2">
                <f.icon className="size-4 text-primary" aria-hidden /> {f.label}
              </li>
            ))}
          </ul>
        </div>
      </section>

      <div className="mt-8 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        {categories.length > 1 ? (
          <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Design category">
            {[{ id: "all" as const, label: "All designs" }, ...categories].map((c) => {
              const Icon = c.id === "all" ? Sparkles : CATEGORY_ICON[c.id];
              const count = c.id === "all" ? pool.length : pool.filter((t) => t.category === c.id).length;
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
        ) : (
          <span />
        )}
        <div className="relative lg:w-80">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            aria-label="Search card designs"
            placeholder="Search by name, colour or occasion…"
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
          {[{ label: "All occasions", count: pool.filter((t) => t.category === category).length }, ...occasions].map((o) => {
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
            <button type="button" onClick={() => setActive(t)} className="studio-template group flex h-full w-full flex-col overflow-hidden rounded-2xl border border-border bg-surface text-left shadow-xs transition-all hover:-translate-y-1 hover:border-primary/40 hover:shadow-lg">
              <span className="checkerboard relative flex h-56 items-center justify-center overflow-hidden p-4">
                <CardPreview template={t} content={contentForTemplate(t, base)} maxWidth={210} maxHeight={190} lazy className="transition-transform duration-500 group-hover:scale-[1.04]" />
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

      {mine.length > 0 && (
        <section aria-labelledby="my-designs" className="mt-12">
          <div className="mb-4 flex items-end justify-between gap-3">
            <h2 id="my-designs" className="font-display text-lg">
              Your designs
            </h2>
            <Link href="/banners/" className="text-[13px] font-medium text-primary hover:underline">
              All designs →
            </Link>
          </div>
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {mine.map((d) => (
              <li key={d.id}>
                <Link href={`/banners/edit/?id=${encodeURIComponent(d.id)}`} className="group block overflow-hidden rounded-xl border border-border bg-surface shadow-xs transition-shadow hover:shadow-md">
                  <span className="checkerboard flex h-32 items-center justify-center p-2">
                    {d.thumbnail ? <img src={d.thumbnail} alt="" className="max-h-full max-w-full rounded-sm shadow-sm" /> : <CreditCard className="size-6 text-muted-foreground" aria-hidden />}
                  </span>
                  <span className="block truncate border-t border-border px-3 py-2 text-xs">
                    <span className="font-medium">{d.title}</span>
                    <span className="block text-muted-foreground">
                      {PRESET_BY_ID.get(d.presetId)?.label ?? "Design"} · {formatRelativeTime(d.updatedAt)}
                    </span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="mt-10 flex items-center gap-2 text-xs text-muted-foreground">
        <ShieldCheck className="size-3.5 text-success" aria-hidden /> Names, prices, logos and photos stay in this browser. Nothing is uploaded.
      </p>

      {active && <QuickFill key={active.id} template={active} base={base} onClose={() => setActive(null)} />}
    </PageContainer>
  );
}

/* -------------------------------- Quick fill -------------------------------- */

const QR_COPY: Record<CardTemplate["kind"], { title: string; body: string }> = {
  business: { title: "Scan-to-save contact QR", body: "Phones offer to save your contact when they scan it." },
  event: { title: "Directions QR", body: "Guests scan it to open the venue in Google Maps." },
  certificate: { title: "Verification QR", body: "Links to your verification page with this certificate's ID." },
  menu: { title: "Online menu QR", body: "Guests scan to open your online menu or ordering page." },
  promo: { title: "Website QR", body: "People scan to open your website or offer page." },
};

function suggestedTitle(template: CardTemplate, c: CardContent): string {
  switch (template.kind) {
    case "business":
      return `${c.business.name || "Business"} · card`;
    case "certificate":
      return `${c.certificate.recipient || "Certificate"} · ${c.certificate.achievement || template.name}`;
    case "menu":
      return `${c.menu.restaurant || "Menu"} · menu`;
    case "promo":
      return `${c.promo.headline || template.name}`;
    default:
      return `${[c.event.hostA, c.event.hostB].filter(Boolean).join(" & ") || template.name} · ${c.event.headline || template.name}`;
  }
}

function QuickFill({ template, base, onClose }: { template: CardTemplate; base: CardContent; onClose: () => void }) {
  const router = useRouter();
  const [content, setContent] = useState<CardContent>(() => contentForTemplate(template, base));
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const [photo, setPhoto] = useState<File | null>(null);
  const sizes = template.sizes ?? [template.presetId];
  const [presetId, setPresetId] = useState(template.presetId);
  const photoUrl = useMemo(() => (photo ? URL.createObjectURL(photo) : null), [photo]);
  useEffect(
    () => () => {
      if (photoUrl) URL.revokeObjectURL(photoUrl);
    },
    [photoUrl],
  );
  const addPhoto = async () => {
    const [file] = await pickFiles("image/png,image/jpeg,image/webp,image/svg+xml");
    if (!file) return;
    const problem = validateImageFile(file);
    if (problem) toast.error(problem);
    else setPhoto(file);
  };
  const preset = presetFor(presetId);
  const kind = template.kind;

  // Links become QR codes; flag ones that can't be used before creating.
  const linkError = (link: string) => (content.qr && link.trim() !== "" && !safeMapLink(link) ? "Use a web link (https://…)" : undefined);
  const mapError = kind === "event" ? linkError(content.event.mapLink) : undefined;
  const verifyError = kind === "certificate" && content.qr && content.certificate.verifyUrl.trim() !== "" && !verifyLink(content.certificate) ? "Use a web link (https://…)" : undefined;
  const promoError = kind === "promo" ? linkError(content.promo.website) : undefined;
  const menuError = kind === "menu" ? linkError(content.menu.website) : undefined;
  const invalid = Boolean(mapError || verifyError || promoError || menuError);

  const patch =
    <K extends "business" | "event" | "certificate" | "promo">(part: K) =>
    <F extends keyof CardContent[K]>(key: F, value: CardContent[K][F]) =>
      setContent((c) => ({ ...c, [part]: { ...c[part], [key]: value } }));

  const create = async () => {
    setBusy(true);
    try {
      const saved = await createCardDesign(template, content, title.trim() || suggestedTitle(template, content), photo, presetId);
      toast.success("Design created", { description: "Select several layers with Shift-click to edit them together, then export." });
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
          <DialogDescription>Change anything and watch it update. Everything stays editable in the designer afterwards.</DialogDescription>
        </DialogHeader>
        <DialogBody className="grid gap-6 md:grid-cols-[1fr_minmax(0,0.95fr)]">
          <div className="grid content-start gap-3 sm:grid-cols-2">
            {sizes.length > 1 && (
              <div className="sm:col-span-2">
                <p className="mb-1.5 text-[13px] font-medium">Size</p>
                <Segmented label="Size" value={presetId} onValueChange={setPresetId} options={sizes.map((id) => ({ value: id, label: (presetFor(id)?.label ?? id).replace(/\s*\(.*\)$/, "").replace(/^Instagram post /, "") || id, title: presetFor(id)?.label }))} />
                <p className="mt-1 text-[11px] text-muted-foreground">{preset?.label}</p>
              </div>
            )}
            {kind === "business" && <BusinessForm value={content.business} set={patch("business")} />}
            {kind === "event" && <EventForm value={content.event} set={patch("event")} mapError={mapError} />}
            {kind === "certificate" && <CertificateForm value={content.certificate} set={patch("certificate")} verifyError={verifyError} />}
            {kind === "promo" && <PromoForm value={content.promo} set={patch("promo")} linkError={promoError} />}
            {kind === "menu" && (
              <>
                <MenuForm value={content.menu} onChange={(menu) => setContent((c) => ({ ...c, menu }))} />
                {menuError && <p className="text-xs font-medium text-destructive sm:col-span-2">Online menu link: {menuError}</p>}
              </>
            )}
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
                  <span className="block font-medium">{template.photoSlot === "logo" ? "Your logo" : kind === "promo" ? "Product or campaign photo" : "Your photo or couple illustration"}</span>
                  <span className="block text-xs text-muted-foreground">{template.photoSlot === "logo" ? "PNG with transparency looks best." : "Fills the framed slot on this design. Stays on your device."}</span>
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
                  <QrCode className="size-4 text-primary" /> {QR_COPY[kind].title}
                </span>
                <span className="text-xs text-muted-foreground">{QR_COPY[kind].body}</span>
              </span>
              <Switch checked={content.qr} onCheckedChange={(qr) => setContent((c) => ({ ...c, qr }))} aria-label="Include QR code" />
            </label>
            {kind === "certificate" && <BulkCertificates template={template} content={content} presetId={presetId} photo={photo} />}
            <Field label="Save as" htmlFor="cf-title" optional className="sm:col-span-2">
              <Input id="cf-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={suggestedTitle(template, content)} />
            </Field>
          </div>
          <div className="order-first md:order-none">
            <div className="checkerboard sticky top-0 flex min-h-[320px] items-center justify-center rounded-2xl border border-border p-5">
              <CardPreview template={template} content={content} photo={photo} presetId={presetId} maxWidth={380} maxHeight={470} debounce={220} />
            </div>
            <p className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
              <BadgeCheck className="size-3.5 text-success" /> {preset?.print ? `${preset.print.widthMm} × ${preset.print.heightMm} mm, print-ready` : `${preset?.width} × ${preset?.height}px`}
            </p>
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" onClick={() => void create()} loading={busy} disabled={invalid}>
            Open in designer <ArrowRight />
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
