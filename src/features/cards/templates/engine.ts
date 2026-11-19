import type { FontId } from "@/config/fonts";
import { createEllipse, createLine, createRect, createText } from "@/features/banners/canvas/elements";
import type { BannerBackground, BannerElement, ImageElement, TextElement } from "@/features/banners/schemas/banner";
import { dateParts, formatEventDate, type CardContent, type CardKind, type CertificateContent, type EventContent, type MenuContent, type PromoContent } from "../domain/content";
import { COUPLE_LAYER, type OrnamentSpec } from "../domain/ornaments";

/*
 * Card Studio templates. Every template produces ordinary Banner Studio
 * layers (text, shapes, lines, images), so after "Create" everything stays
 * editable in the existing canvas editor. Invitations share one layout
 * engine driven by a theme; business cards each have their own layout.
 */

export type Size = { width: number; height: number };
export type TextStyle = Pick<TextElement, "fontId" | "fontSize" | "fontWeight"> & Partial<Pick<TextElement, "italic" | "uppercase" | "letterSpacing">>;

/** Line count for wrapping: exact when the build has a measurer, estimated otherwise. */
export function countLines(assets: Pick<BuildAssets, "lines">, text: string, style: TextStyle, width: number, charWidth: number): number {
  if (!text.trim()) return 0;
  return assets.lines ? assets.lines(text, style, width) : estimateLines(style.uppercase ? text.toUpperCase() : text, style.fontSize, width, charWidth);
}

export type CardCategory = "business" | "wedding" | "islamic" | "birthday" | "celebration" | "certificate" | "menu" | "post" | "poster";
export const CARD_CATEGORIES: Array<{ id: CardCategory; label: string; description: string }> = [
  { id: "business", label: "Business cards", description: "Print-ready with a scan-to-save QR" },
  { id: "wedding", label: "Wedding & Shaadi", description: "Nikkah, Shaadi, Mehndi, Walima" },
  { id: "islamic", label: "Eid & Ramadan", description: "Eid, Ramadan, Iftar, Aqiqah, Milad" },
  { id: "birthday", label: "Birthdays", description: "Kids, milestones and surprise parties" },
  { id: "celebration", label: "Celebrations", description: "Baby showers, anniversaries, graduations" },
  { id: "certificate", label: "Certificates", description: "Completion, achievement, training and awards" },
  { id: "menu", label: "Restaurant menus", description: "Print and digital menus with prices" },
  { id: "post", label: "Social posts", description: "Instagram, Facebook and WhatsApp marketing" },
  { id: "poster", label: "Posters & flyers", description: "Sales, events, openings and announcements" },
];

/** Layer factories handed to `build`; images exist only when their asset was created. */
export interface BuildAssets {
  /** Number of ornament layers the template declared (indexes 0 … count-1). */
  ornamentCount: number;
  /**
   * Exact wrapped line count using the real renderer and loaded fonts
   * (browser only). Templates fall back to `estimateLines` when absent.
   */
  lines?: (text: string, style: TextStyle, width: number) => number;
  ornament: (index: number) => ImageElement | null;
  qr: (x: number, y: number, size: number) => ImageElement | null;
  /** The user's photo, couple illustration or logo (null when none was added). */
  photo: (x: number, y: number, width: number, height: number, radius: number, fit?: "cover" | "contain") => ImageElement | null;
}

export interface CardTemplate {
  id: string;
  name: string;
  description: string;
  category: CardCategory;
  kind: CardKind;
  presetId: string;
  /** Swatch colours for the gallery chip. */
  swatch: [string, string];
  ornaments: OrnamentSpec[];
  /** Pre-fill for the quick-fill form when this template is chosen. */
  defaults?: Partial<EventContent>;
  /** Finer grouping inside a category (Nikkah, Mehndi, Eid, 30th…). */
  subcategory?: string;
  /** Template has a photo / illustration / logo slot. */
  photoSlot?: "photo" | "logo";
  /** Sample content for certificates, menus and promos, merged into the quick-fill form. */
  prefill?: { certificate?: Partial<CertificateContent>; menu?: Partial<MenuContent>; promo?: Partial<PromoContent> };
  /** Other sizes this design adapts to (preset ids); the first is `presetId`. */
  sizes?: string[];
  build: (size: Size, content: CardContent, assets: BuildAssets) => { background: BannerBackground; elements: BannerElement[] };
}

/* ---------------------------------- Helpers ---------------------------------- */

export const T = (s: Size, p: Partial<TextElement>): TextElement => createText(s, { lineHeight: 1.2, letterSpacing: 0, ...p, x: Math.round(p.x ?? 0), y: Math.round(p.y ?? 0), width: Math.round(p.width ?? s.width), fontSize: Math.round(p.fontSize ?? 24) });
export const R = (s: Size, p: Parameters<typeof createRect>[1]) => createRect(s, { ...p, x: Math.round(p?.x ?? 0), y: Math.round(p?.y ?? 0), width: Math.max(1, Math.round(p?.width ?? 1)), height: Math.max(1, Math.round(p?.height ?? 1)) });
export const E = (s: Size, p: Parameters<typeof createEllipse>[1]) => createEllipse(s, { ...p, x: Math.round(p?.x ?? 0), y: Math.round(p?.y ?? 0), width: Math.max(1, Math.round(p?.width ?? 1)), height: Math.max(1, Math.round(p?.height ?? 1)) });
export const L = (s: Size, p: Parameters<typeof createLine>[1]) => createLine(s, { ...p, x: Math.round(p?.x ?? 0), y: Math.round(p?.y ?? 0), width: Math.max(1, Math.round(p?.width ?? 1)) });
export const push = <T,>(list: T[], item: T | null | undefined) => {
  if (item) list.push(item);
};

/** Rough line count for stacking (the editor reflows exactly once fonts load). */
export function estimateLines(text: string, fontSize: number, width: number, charWidth = 0.52): number {
  if (!text.trim()) return 0;
  return text.split("\n").reduce((sum, para) => sum + Math.max(1, Math.ceil((Array.from(para).length * fontSize * charWidth) / Math.max(1, width))), 0);
}

/* ---------------------------- Invitation engine ------------------------------ */

export interface InviteTheme {
  background: BannerBackground;
  ink: string;
  accent: string;
  muted: string;
  serif: FontId;
  script: FontId;
  /** Optional heading in Arabic or Urdu at the top. */
  top?: { text: string; font: FontId; scale?: number };
  names: "script" | "serif";
  headline: "caps" | "script";
  /** Text box inside ornaments, as fractions of the card. */
  box: { x: number; y: number; w: number; h: number };
  /** Big date layout (save the date) instead of a line. */
  bigDate?: boolean;
  /** White panel behind the QR on dark cards. */
  qrPanel?: boolean;
  divider?: boolean;
  /** Photo / couple illustration slot; `box` replaces the text box when a photo is used. */
  photo?: { x: number; y: number; w: number; h: number; shape: "capsule" | "circle" | "rounded"; box: { x: number; y: number; w: number; h: number } };
  /** Huge display text (e.g. a birthday age) shown above the names. */
  hero?: { text: string; font: FontId };
}

export const BISMILLAH = "بِسْمِ ٱللَّٰهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ";

export function invitation(theme: InviteTheme) {
  return (s: Size, content: CardContent, assets: BuildAssets) => {
    const ev = content.event;
    const { width: W, height: H } = s;
    const u = W / 100;
    const els: BannerElement[] = [];
    // Photo first so florals and frames overlap its edges. An uploaded photo
    // replaces the illustrated couple; either one moves the text above the slot.
    let box = theme.box;
    let photo: ImageElement | null = null;
    if (theme.photo) {
      const p = theme.photo;
      const pw = W * p.w;
      const ph = p.shape === "circle" ? pw : H * p.h;
      photo = assets.photo(W * p.x, H * p.y, pw, ph, p.shape === "rounded" ? 2 * u : pw / 2);
      if (photo) els.push(photo);
    }
    const ornaments: BannerElement[] = [];
    for (let i = 0; i < assets.ornamentCount; i++) {
      const o = assets.ornament(i);
      if (o && !(photo && o.name === COUPLE_LAYER)) ornaments.push(o);
    }
    els.push(...ornaments);
    if (theme.photo && (photo || ornaments.some((o) => o.name === COUPLE_LAYER))) box = theme.photo.box;
    const bx = W * box.x;
    const bw = W * box.w;

    type Block = { h: number; make: (y: number) => BannerElement[] };
    const blocks: Block[] = [];
    const text = (value: string, p: Partial<TextElement>, gapAfter: number) => {
      if (!value.trim()) return;
      const fs = p.fontSize ?? 3 * u;
      const lh = p.lineHeight ?? 1.25;
      const lines = estimateLines(p.uppercase ? value.toUpperCase() : value, fs, bw, p.fontId === theme.script ? 0.42 : p.uppercase ? 0.66 : 0.5);
      blocks.push({ h: lines * fs * lh + gapAfter, make: (y) => [T(s, { text: value, x: bx, y, width: bw, align: "center", fontId: theme.serif, color: theme.ink, fontWeight: 400, lineHeight: lh, ...p })] });
    };
    const space = (h: number) => blocks.push({ h, make: () => [] });

    if (theme.top) text(theme.top.text, { fontId: theme.top.font, fontSize: 4.4 * u * (theme.top.scale ?? 1), color: theme.accent, lineHeight: theme.top.font === "nastaliq" ? 2.1 : 1.6 }, 2.5 * u);
    text(ev.intro, { fontSize: 2.5 * u, color: theme.muted, uppercase: true, letterSpacing: 0.3 * u, fontWeight: 500 }, 2.2 * u);
    if (theme.hero) text(theme.hero.text, { fontId: theme.hero.font, fontSize: 24 * u, color: theme.accent, lineHeight: 1, fontWeight: 700 }, 1.5 * u);
    if (theme.headline === "script") text(ev.headline, { fontId: theme.script, fontSize: 9 * u, color: theme.accent, lineHeight: 1.15 }, 2 * u);

    const namesFont = theme.names === "script" ? theme.script : theme.serif;
    const nameSize = theme.names === "script" ? 10.5 * u : 7.4 * u;
    const nameStyle: Partial<TextElement> = { fontId: namesFont, fontSize: nameSize, color: theme.names === "script" ? theme.accent : theme.ink, italic: theme.names === "serif", fontWeight: theme.names === "serif" ? 500 : 400, lineHeight: 1.1 };
    if (ev.hostA.trim() && ev.hostB.trim()) {
      text(ev.hostA, nameStyle, 0.3 * u);
      text("&", { ...nameStyle, fontSize: nameSize * 0.55, color: theme.muted, italic: true, fontId: theme.serif }, 0.3 * u);
      text(ev.hostB, nameStyle, 2.4 * u);
    } else text(ev.hostA || ev.hostB, nameStyle, 2.4 * u);

    if (theme.headline === "caps") text(ev.headline, { fontSize: 3.3 * u, color: theme.ink, uppercase: true, letterSpacing: 0.55 * u, fontWeight: 600 }, 2.2 * u);
    if (theme.divider !== false) {
      blocks.push({
        h: 3.2 * u,
        make: (y) => [
          L(s, { name: "Divider left", x: W / 2 - 16 * u, y: y + 0.9 * u, width: 12 * u, stroke: theme.accent, strokeWidth: Math.max(2, 0.18 * u) }),
          E(s, { name: "Divider jewel", x: W / 2 - 0.9 * u, y: y, width: 1.8 * u, height: 1.8 * u, fill: theme.accent }),
          L(s, { name: "Divider right", x: W / 2 + 4 * u, y: y + 0.9 * u, width: 12 * u, stroke: theme.accent, strokeWidth: Math.max(2, 0.18 * u) }),
        ],
      });
    }
    const families = [ev.familyA, ev.familyB].filter((f) => f.trim()).join("\n");
    text(families, { fontSize: 2.5 * u, color: theme.muted, italic: true, lineHeight: 1.5 }, 2.6 * u);

    const parts = dateParts(ev.date);
    if (theme.bigDate && parts) {
      text(parts.month, { fontSize: 3.2 * u, color: theme.ink, uppercase: true, letterSpacing: 0.7 * u, fontWeight: 600 }, 0.6 * u);
      text(parts.day, { fontId: theme.serif, fontSize: 17 * u, color: theme.accent, lineHeight: 1, fontWeight: 500 }, 0.6 * u);
      text(`${parts.weekday} · ${parts.year}`, { fontSize: 2.4 * u, color: theme.muted, letterSpacing: 0.4 * u }, 2.2 * u);
    } else {
      text(formatEventDate(ev.date), { fontSize: 3.2 * u, color: theme.ink, fontWeight: 600 }, 0.8 * u);
    }
    text(ev.time, { fontSize: 2.6 * u, color: theme.muted }, 2.4 * u);
    text(ev.venue, { fontSize: 3.2 * u, color: theme.ink, fontWeight: 600 }, 0.6 * u);
    text(ev.address, { fontSize: 2.4 * u, color: theme.muted }, 2.6 * u);
    text(ev.message, { fontSize: 2.6 * u, color: theme.ink, italic: true, lineHeight: 1.45 }, 2.4 * u);
    text(ev.rsvp, { fontSize: 2.2 * u, color: theme.muted, uppercase: true, letterSpacing: 0.2 * u, fontWeight: 500 }, 1 * u);

    const qrSize = Math.round(Math.min(W, H) * 0.12);
    const qr = content.qr ? assets.qr(0, 0, qrSize) : null;
    if (qr) {
      space(1.5 * u);
      blocks.push({
        h: qrSize + 4.4 * u,
        make: (y) => {
          const out: BannerElement[] = [];
          const x = Math.round(W / 2 - qrSize / 2);
          if (theme.qrPanel) out.push(R(s, { name: "QR panel", x: x - 1.2 * u, y: y - 1.2 * u, width: qrSize + 2.4 * u, height: qrSize + 2.4 * u, fill: "#ffffff", radius: 1.2 * u }));
          out.push({ ...qr, x, y: Math.round(y), width: qrSize, height: qrSize });
          out.push(T(s, { name: "QR label", text: "Scan for directions", x: bx, y: y + qrSize + 1.6 * u, width: bw, align: "center", fontId: theme.serif, fontSize: 1.9 * u, color: theme.muted, uppercase: true, letterSpacing: 0.25 * u, fontWeight: 600 }));
          return out;
        },
      });
    }

    // Stack centred inside the box; shrink gently if content is long.
    const total = blocks.reduce((a, b) => a + b.h, 0);
    const boxTop = H * box.y;
    const boxH = H * box.h;
    let y = boxTop + Math.max(0, (boxH - total) / 2);
    const squeeze = total > boxH ? boxH / total : 1;
    for (const b of blocks) {
      const made = b.make(y);
      if (squeeze < 1) {
        // Shrink the whole block uniformly: offsets inside it, type and
        // shapes (QR, panels, dividers), keeping each element centred.
        for (const el of made) {
          el.y = Math.round(y + (el.y - y) * squeeze);
          if (el.type === "text") el.fontSize = Math.max(10, Math.round(el.fontSize * squeeze));
          else {
            const cx = el.x + el.width / 2;
            el.width = Math.max(1, Math.round(el.width * squeeze));
            if (el.type !== "line") el.height = Math.max(1, Math.round(el.height * squeeze));
            el.x = Math.round(cx - el.width / 2);
          }
        }
      }
      els.push(...made);
      y += b.h * squeeze;
    }
    return { background: theme.background, elements: els };
  };
}
