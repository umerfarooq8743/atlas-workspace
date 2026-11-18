import type { BannerElement } from "@/features/banners/schemas/banner";
import { dateParts, formatEventDate, type CardContent, type EventContent } from "../domain/content";
import { COUPLE_LAYER, type OrnamentSpec } from "../domain/ornaments";
import { BISMILLAH, E, estimateLines, L, R, T, type BuildAssets, type CardTemplate, type Size } from "./engine";
import { WEDDING_PALETTES, type EventPalette } from "./palettes";

/*
 * "Nikah Classic": the structure of the most-loved South Asian invitation
 * cards. Bismillah, an invitation line, a large ceremony title, the
 * bride's and groom's names side by side with an "&" medallion and their
 * parents beneath, a date | time row, venue and city, florals, hanging
 * lanterns, a faint masjid skyline, and an optional couple illustration
 * along the bottom (the user's own artwork or photo).
 */

interface Block {
  h: number;
  make: (y: number) => BannerElement[];
}

export interface ClassicTheme {
  palette: EventPalette;
  /** Small line under the title, e.g. "of our beloved children". */
  subline: string;
  ornaments: OrnamentSpec[];
  /** Couple slot: fractions of the card. Text sits above it when a photo is used. */
  photo: { x: number; y: number; w: number; h: number; radius: number };
  textTop: number;
  /**
   * classic: title + names side by side + date | time row.
   * stacked: names one above the other + weekday | date | time cells.
   * compact: title + "A & B" on one line + date.
   */
  variant?: "classic" | "stacked" | "compact";
  /** Text column (fractions of width) for framed layouts. */
  column?: { x: number; w: number };
}

export function classicInvite(theme: ClassicTheme) {
  return (s: Size, content: CardContent, assets: BuildAssets): { background: EventPalette["background"]; elements: BannerElement[] } => {
    const ev = content.event;
    const p = theme.palette;
    const { width: W, height: H } = s;
    const u = W / 100;
    const els: BannerElement[] = [];
    const photo = assets.photo(W * theme.photo.x, H * theme.photo.y, W * theme.photo.w, H * theme.photo.h, theme.photo.radius * u);
    let couple = false;
    for (let i = 0; i < assets.ornamentCount; i++) {
      const o = assets.ornament(i);
      if (!o) continue;
      // The user's own photo replaces the illustrated couple.
      if (o.name === COUPLE_LAYER) {
        if (photo) continue;
        couple = true;
      }
      els.push(o);
    }
    if (photo) els.push(photo);

    const left = { x: W * 0.11, w: W * 0.36 };
    const right = { x: W * 0.53, w: W * 0.36 };
    const full = theme.column ? { x: W * theme.column.x, w: W * theme.column.w } : { x: W * 0.12, w: W * 0.76 };
    const serif = "cormorant" as const;
    const blocks: Block[] = [];
    const line = (text: string, p2: Partial<Parameters<typeof T>[1]>, gap: number, box = full) => {
      if (!text.trim()) return;
      const fs = p2.fontSize ?? 3 * u;
      const lh = p2.lineHeight ?? 1.3;
      // Script faces are much narrower per character than caps or text serifs.
      const rows = estimateLines(p2.uppercase ? text.toUpperCase() : text, fs, box.w, p2.fontId === "great-vibes" ? 0.4 : p2.uppercase ? 0.66 : 0.5);
      blocks.push({ h: rows * fs * lh + gap, make: (y) => [T(s, { text, x: box.x, y, width: box.w, align: "center", fontId: serif, color: p.ink, fontWeight: 500, lineHeight: lh, ...p2 })] });
    };
    const label = (text: string, x: number, w: number, y: number) => T(s, { name: `${text} label`, text, x, y, width: w, align: "center", fontId: serif, fontSize: 2 * u, fontWeight: 700, color: p.muted, uppercase: true, letterSpacing: 0.3 * u });

    const divider = (gap = 3 * u) =>
      blocks.push({
        h: gap,
        make: (y) => [
          L(s, { name: "Divider left", x: W / 2 - 18 * u, y: y + 0.8 * u, width: 14 * u, stroke: p.metal, strokeWidth: Math.max(2, 0.18 * u) }),
          R(s, { name: "Divider jewel", x: W / 2 - 0.9 * u, y, width: 1.8 * u, height: 1.8 * u, fill: p.metal, radius: 0.3 * u }),
          L(s, { name: "Divider right", x: W / 2 + 4 * u, y: y + 0.8 * u, width: 14 * u, stroke: p.metal, strokeWidth: Math.max(2, 0.18 * u) }),
        ],
      });
    /** "…invite you to the" + "Nikah" + "of" → one flowing invitation line. */
    const invitation = () => {
      const intro = ev.intro.replace(/\s*\n\s*/g, ", ").trim();
      return /\bthe$/i.test(intro) && ev.headline.trim() ? `${intro} ${ev.headline} ceremony of` : intro;
    };

    if (theme.variant === "stacked") {
      line(BISMILLAH, { fontId: "amiri", fontSize: 4.4 * u, color: p.accent, lineHeight: 1.6, fontWeight: 400 }, 1.2 * u);
      line(invitation(), { fontSize: 2.2 * u, color: p.ink, uppercase: true, letterSpacing: 0.18 * u, lineHeight: 1.5, fontWeight: 600 }, 1.6 * u);
      const script = { fontId: "great-vibes" as const, color: p.accent, lineHeight: 1.05, fontWeight: 400 };
      line(ev.hostA, { ...script, name: "Bride", fontSize: 10 * u }, 0);
      if (ev.hostB.trim()) {
        line("&", { ...script, name: "Ampersand", fontSize: 6.5 * u }, 0);
        line(ev.hostB, { ...script, name: "Groom", fontSize: 10 * u }, 1.2 * u);
      }
      line(ev.message, { fontSize: 2.1 * u, color: p.ink, uppercase: true, letterSpacing: 0.15 * u, lineHeight: 1.5, fontWeight: 600 }, 1.4 * u);
      divider(3.4 * u);
      const parts = dateParts(ev.date);
      if (parts || ev.time.trim()) {
        blocks.push({
          h: 12 * u,
          make: (y) => {
            const cellW = full.w / 3;
            const cx = (i: number) => full.x + cellW * i;
            const cell = (name: string, text: string, i: number, dy: number, size: number, color: string) => T(s, { name, text, x: cx(i), y: y + dy, width: cellW, align: "center", fontId: serif, fontSize: size, color, fontWeight: 700, uppercase: true, letterSpacing: 0.2 * u });
            const out: BannerElement[] = [];
            out.push(L(s, { name: "Cell rule top", x: full.x + 2 * u, y: y + 1.2 * u, width: full.w - 4 * u, stroke: p.metal, strokeWidth: Math.max(1, 0.12 * u) }));
            out.push(L(s, { name: "Cell rule bottom", x: full.x + 2 * u, y: y + 10.6 * u, width: full.w - 4 * u, stroke: p.metal, strokeWidth: Math.max(1, 0.12 * u) }));
            if (parts) out.push(cell("Weekday", parts.weekday, 0, 4.4 * u, 2.6 * u, p.ink));
            if (parts) out.push(cell("Day", String(Number(parts.day)), 1, 2 * u, 6.2 * u, p.accent));
            if (parts) out.push(cell("Month", `${parts.month}, ${parts.year}`, 1, 8.2 * u, 1.9 * u, p.ink));
            out.push(cell("Time", ev.time.trim() ? (/^\d/.test(ev.time.trim()) ? `At ${ev.time}` : ev.time) : "", 2, 4.4 * u, 2.6 * u, p.ink));
            out.push(R(s, { name: "Cell divider left", x: cx(1) - 0.1 * u, y: y + 2.4 * u, width: 0.2 * u, height: 7 * u, fill: p.metal }));
            out.push(R(s, { name: "Cell divider right", x: cx(2) - 0.1 * u, y: y + 2.4 * u, width: 0.2 * u, height: 7 * u, fill: p.metal }));
            return out;
          },
        });
      }
      line("Address:", { fontId: "great-vibes", name: "Address heading", fontSize: 4.4 * u, color: p.accent, lineHeight: 1.1, fontWeight: 400 }, 0.4 * u);
      line(ev.venue, { name: "Venue", fontSize: 2.8 * u, color: p.ink, fontWeight: 700, lineHeight: 1.3 }, 0.2 * u);
      line(ev.address, { name: "Address", fontSize: 2.5 * u, color: p.ink, fontWeight: 600, lineHeight: 1.35 }, 1 * u);
      line(ev.rsvp, { fontSize: 2 * u, color: p.muted, uppercase: true, letterSpacing: 0.2 * u, fontWeight: 600 }, 0);
    } else if (theme.variant === "compact") {
      line(BISMILLAH, { fontId: "amiri", fontSize: 4 * u, color: p.accent, lineHeight: 1.6, fontWeight: 400 }, 0.8 * u);
      divider(3 * u);
      line(ev.intro.replace(/\s*\n\s*/g, " "), { fontSize: 2.1 * u, color: p.ink, uppercase: true, letterSpacing: 0.25 * u, lineHeight: 1.6, fontWeight: 600 }, 1 * u);
      line(`${ev.headline}${/ceremony|reception|night/i.test(ev.headline) ? "" : " Ceremony"}`, { name: "Headline", fontSize: 4.6 * u, color: p.ink, uppercase: true, letterSpacing: 0.6 * u, lineHeight: 1.2, fontWeight: 600 }, 1.2 * u);
      divider(3 * u);
      line([ev.hostA, ev.hostB].filter((v) => v.trim()).join(" & "), { name: "Names", fontId: "great-vibes", fontSize: 9.5 * u, color: p.accent, lineHeight: 1.1, fontWeight: 400 }, 1.2 * u);
      divider(3 * u);
      line(formatEventDate(ev.date).replace(/^\w+, /, ""), { name: "Date", fontSize: 3.2 * u, color: p.ink, uppercase: true, letterSpacing: 0.5 * u, fontWeight: 700 }, 0.8 * u);
      line([ev.time, ev.venue].filter((v) => v.trim()).join("  ·  "), { name: "Venue", fontSize: 2.4 * u, color: p.muted, fontWeight: 600 }, 0.4 * u);
      line(ev.address, { name: "Address", fontSize: 2.2 * u, color: p.muted, fontWeight: 500 }, 0.6 * u);
    } else {
      line(BISMILLAH, { fontId: "amiri", fontSize: 4.4 * u, color: p.accent, lineHeight: 1.6, fontWeight: 400 }, 1.4 * u);
      line(ev.intro, { fontSize: 2.6 * u, color: p.ink, lineHeight: 1.45, fontWeight: 500 }, 1 * u);
      line(ev.headline, { fontSize: 9.5 * u, color: p.accent, uppercase: true, letterSpacing: 0.9 * u, lineHeight: 1.05, fontWeight: 600 }, 0.6 * u);
      line(theme.subline, { fontSize: 2.4 * u, color: p.muted, italic: true }, 1.6 * u);

      // Names side by side with an "&" medallion.
      const nameSize = 8.4 * u;
      const nameRows = Math.max(estimateLines(ev.hostA, nameSize, left.w, 0.42), estimateLines(ev.hostB, nameSize, right.w, 0.42), 1);
      blocks.push({
        h: nameRows * nameSize * 1.1 + 1.6 * u,
        make: (y) => {
          const out: BannerElement[] = [];
          const nameStyle = { fontId: "great-vibes" as const, fontSize: nameSize, color: p.accent, lineHeight: 1.1, fontWeight: 400, align: "center" as const };
          if (ev.hostB.trim()) {
            out.push(T(s, { name: "Bride", text: ev.hostA, x: left.x, y, width: left.w, ...nameStyle }));
            out.push(T(s, { name: "Groom", text: ev.hostB, x: right.x, y, width: right.w, ...nameStyle }));
            const m = 6.4 * u;
            const cy = y + (nameRows * nameSize * 1.1) / 2 - m / 2;
            out.push(E(s, { name: "Ampersand medallion", x: W / 2 - m / 2, y: cy, width: m, height: m, fill: p.dark ? "#00000000" : "#ffffff00", border: { color: p.metal, width: Math.max(2, 0.25 * u) } }));
            out.push(T(s, { name: "Ampersand", text: "&", x: W / 2 - m / 2, y: cy + m * 0.12, width: m, align: "center", fontId: serif, fontSize: m * 0.62, color: p.accent, fontWeight: 600, lineHeight: 1.1 }));
          } else out.push(T(s, { name: "Name", text: ev.hostA, x: full.x, y, width: full.w, ...nameStyle }));
          return out;
        },
      });
      const famRows = Math.max(estimateLines(ev.familyA, 2.4 * u, left.w), estimateLines(ev.familyB, 2.4 * u, right.w));
      if (famRows) {
        blocks.push({
          h: famRows * 2.4 * u * 1.4 + 1.8 * u,
          make: (y) => [
            T(s, { name: "Bride's family", text: ev.familyA, x: left.x, y, width: left.w, align: "center", fontId: serif, fontSize: 2.4 * u, color: p.ink, italic: true, lineHeight: 1.4, fontWeight: 500 }),
            T(s, { name: "Groom's family", text: ev.familyB, x: right.x, y, width: right.w, align: "center", fontId: serif, fontSize: 2.4 * u, color: p.ink, italic: true, lineHeight: 1.4, fontWeight: 500 }),
          ],
        });
      }
      blocks.push({
        h: 3 * u,
        make: (y) => [
          L(s, { name: "Divider left", x: W / 2 - 18 * u, y: y + 0.8 * u, width: 14 * u, stroke: p.metal, strokeWidth: Math.max(2, 0.18 * u) }),
          R(s, { name: "Divider jewel", x: W / 2 - 0.9 * u, y, width: 1.8 * u, height: 1.8 * u, fill: p.metal, radius: 0.3 * u }),
          L(s, { name: "Divider right", x: W / 2 + 4 * u, y: y + 0.8 * u, width: 14 * u, stroke: p.metal, strokeWidth: Math.max(2, 0.18 * u) }),
        ],
      });

      // Date | time row.
      const date = formatEventDate(ev.date);
      if (date || ev.time.trim()) {
        blocks.push({
          h: 8.6 * u,
          make: (y) => {
            const out: BannerElement[] = [];
            const lx = W * 0.14;
            const lw = W * 0.34;
            const rx = W * 0.52;
            out.push(label(`${ev.headline.split(" ")[0] || "Event"} date`, lx, lw, y));
            out.push(T(s, { name: "Date", text: date.replace(/^\w+, /, ""), x: lx, y: y + 3 * u, width: lw, align: "center", fontId: serif, fontSize: 3.1 * u, color: p.ink, fontWeight: 700 }));
            out.push(R(s, { name: "Row rule", x: W / 2 - 0.12 * u, y, width: 0.24 * u, height: 7 * u, fill: p.metal }));
            out.push(label("Time", rx, lw, y));
            out.push(T(s, { name: "Time", text: ev.time || "—", x: rx, y: y + 3 * u, width: lw, align: "center", fontId: serif, fontSize: 3.1 * u, color: p.ink, fontWeight: 700 }));
            return out;
          },
        });
      }
      if (ev.venue.trim()) {
        blocks.push({ h: 7.4 * u, make: (y) => [label("Venue", full.x, full.w, y), T(s, { name: "Venue", text: ev.venue, x: full.x, y: y + 2.8 * u, width: full.w, align: "center", fontId: serif, fontSize: 3.3 * u, color: p.accent, fontWeight: 700 })] });
      }
      if (ev.address.trim()) {
        blocks.push({ h: 6.8 * u, make: (y) => [label("City", full.x, full.w, y), T(s, { name: "Address", text: ev.address, x: full.x, y: y + 2.8 * u, width: full.w, align: "center", fontId: serif, fontSize: 2.8 * u, color: p.ink, fontWeight: 600 })] });
      }
      line(ev.message, { fontSize: 2.4 * u, color: p.muted, italic: true, lineHeight: 1.4 }, 1 * u);
      line(ev.rsvp, { fontSize: 2 * u, color: p.muted, uppercase: true, letterSpacing: 0.2 * u, fontWeight: 600 }, 0);
    }
    if (!photo && !couple && content.qr) {
      const size = Math.round(Math.min(W, H) * 0.11);
      const q = assets.qr(0, 0, size);
      if (q)
        blocks.push({
          h: size + 3 * u,
          make: (y) => [...(p.dark ? [R(s, { name: "QR panel", x: W / 2 - size / 2 - u, y: y + u, width: size + 2 * u, height: size + 2 * u, fill: "#ffffff", radius: u })] : []), { ...q, x: Math.round(W / 2 - size / 2), y: Math.round(y + 2 * u), width: size, height: size }],
        });
    }

    // Stack inside the text area; shrink uniformly if it doesn't fit.
    const top = H * theme.textTop;
    const bottom = photo || couple ? H * theme.photo.y - 1.5 * u : H * 0.93;
    const total = blocks.reduce((a, b) => a + b.h, 0);
    const avail = bottom - top;
    const squeeze = total > avail ? avail / total : 1;
    let y = top + Math.max(0, (avail - total) / 2);
    for (const b of blocks) {
      const made = b.make(y);
      if (squeeze < 1) {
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
    return { background: p.background, elements: els };
  };
}

/* ---------------------------------- Family ----------------------------------- */

const FULL = { x: 0, y: 0, w: 1, h: 1 };
const fl = (p: EventPalette) => [...p.floral];

/** The illustrated bride and groom standing in the photo slot. */
const coupleIn = (p: EventPalette, slot: ClassicTheme["photo"], pose: "front" | "back", seed: number): OrnamentSpec => ({
  kind: "couple",
  pose,
  color: p.metal,
  color2: p.dark ? "#efe4cf" : "#f4ecdc",
  palette: [p.floral[0], p.floral[1]],
  x: slot.x,
  y: slot.y,
  w: slot.w,
  h: slot.h,
  seed,
  name: COUPLE_LAYER,
});

const CLASSIC_LAYOUTS: Array<{ id: string; name: string; textTop: number; photo: ClassicTheme["photo"]; variant?: ClassicTheme["variant"]; column?: ClassicTheme["column"]; ornaments: (p: EventPalette, seed: number) => OrnamentSpec[] }> = [
  {
    id: "rose-border",
    name: "Rose Border Nikah",
    textTop: 0.05,
    variant: "stacked",
    column: { x: 0.2, w: 0.6 },
    photo: { x: 0.36, y: 0.63, w: 0.6, h: 0.36, radius: 2 },
    ornaments: (p, seed) => [
      { kind: "floralBorder", color: p.metal, palette: fl(p), ...FULL, seed, name: "Rose border" },
      { kind: "floorCandles", color: p.metal, color2: "#fde68a", x: 0, y: 0.8, w: 1, h: 0.2, name: "Floor candles" },
      coupleIn(p, { x: 0.36, y: 0.63, w: 0.6, h: 0.36, radius: 2 }, "back", seed),
    ],
  },
  {
    id: "floral-palace",
    name: "Floral Palace",
    textTop: 0.15,
    variant: "compact",
    column: { x: 0.22, w: 0.56 },
    photo: { x: 0.2, y: 0.6, w: 0.6, h: 0.385, radius: 2 },
    ornaments: (p, seed) => [
      { kind: "drapes", color: p.metal, color2: p.fabric, ...FULL, opacity: 0.85, name: "Drapes" },
      { kind: "archBand", color: p.metal, palette: fl(p), x: 0.12, y: 0.035, w: 0.76, h: 0.94, seed, name: "Flowered arch" },
      { kind: "floralBorder", color: p.metal, palette: fl(p), ...FULL, from: 0.47, seed: seed + 5, name: "Floral pillars" },
      { kind: "sideLanterns", color: p.metal, color2: "#fde68a", ...FULL, name: "Hanging lanterns" },
      { kind: "floorCandles", color: p.metal, color2: "#fde68a", x: 0, y: 0.84, w: 1, h: 0.16, name: "Floor candles" },
      coupleIn(p, { x: 0.2, y: 0.6, w: 0.6, h: 0.385, radius: 2 }, "back", seed),
    ],
  },
  {
    id: "blooms",
    name: "Nikah Classic",
    textTop: 0.07,
    photo: { x: 0.1, y: 0.6, w: 0.8, h: 0.385, radius: 2 },
    ornaments: (p, seed) => [
      { kind: "skyline", color: p.metal, x: 0, y: 0.5, w: 1, h: 0.3, opacity: 0.12, name: "Masjid skyline" },
      { kind: "arch", color: p.metal, x: 0.05, y: 0.025, w: 0.9, h: 0.95, opacity: 0.55, name: "Arch" },
      { kind: "sideLanterns", color: p.metal, color2: "#fde68a", ...FULL, name: "Hanging lanterns" },
      { kind: "cornerBlooms", color: p.metal, palette: fl(p), ...FULL, seed, name: "Corner roses" },
      coupleIn(p, { x: 0.1, y: 0.6, w: 0.8, h: 0.385, radius: 2 }, "front", seed),
    ],
  },
  {
    id: "garland-arch",
    name: "Rose Arch Nikah",
    textTop: 0.155,
    photo: { x: 0.14, y: 0.61, w: 0.72, h: 0.375, radius: 2 },
    ornaments: (p, seed) => [
      { kind: "skyline", color: p.metal, x: 0, y: 0.5, w: 1, h: 0.28, opacity: 0.1, name: "Masjid skyline" },
      { kind: "floralArch", color: p.metal, palette: fl(p), x: 0.04, y: 0.02, w: 0.92, h: 0.96, seed, name: "Floral arch" },
      { kind: "sideLanterns", color: p.metal, color2: "#fde68a", ...FULL, name: "Hanging lanterns" },
      coupleIn(p, { x: 0.14, y: 0.61, w: 0.72, h: 0.375, radius: 2 }, "back", seed),
    ],
  },
  {
    id: "drapes",
    name: "Palace Nikah",
    textTop: 0.13,
    photo: { x: 0.18, y: 0.6, w: 0.64, h: 0.385, radius: 2 },
    ornaments: (p, seed) => [
      { kind: "drapes", color: p.metal, color2: p.fabric, ...FULL, opacity: 0.9, name: "Drapes" },
      { kind: "arch", color: p.metal, x: 0.16, y: 0.03, w: 0.68, h: 0.95, opacity: 0.8, name: "Arch" },
      { kind: "chandelier", color: p.metal, color2: "#fff7d6", x: 0.38, y: 0, w: 0.24, h: 0.13, name: "Chandelier" },
      { kind: "cornerBlooms", color: p.metal, palette: fl(p), ...FULL, corners: "bottom", seed, name: "Floral urns" },
      coupleIn(p, { x: 0.18, y: 0.6, w: 0.64, h: 0.385, radius: 2 }, "back", seed),
    ],
  },
];

const CLASSIC_OCCASIONS: Array<{ id: string; label: string; subline: string; defaults: Partial<EventContent> }> = [
  { id: "nikkah", label: "Nikkah", subline: "of our beloved children", defaults: { intro: "By the Grace of Allah\nWe are pleased to invite you to the", headline: "Nikah", familyA: "Daughter of\nAmeena & Irfan", familyB: "Son of\nNadia & Imran", time: "7:00 PM", venue: "Moghal Garden Function Hall", address: "Karachi", message: "", rsvp: "" } },
  { id: "walima", label: "Walima", subline: "celebrating the marriage of", defaults: { intro: "With the blessings of Allah\nWe joyfully invite you to the", headline: "Walima", familyA: "Daughter of\nAmeena & Irfan", familyB: "Son of\nNadia & Imran", time: "8:00 PM", venue: "Pearl Continental, Crystal Hall", address: "Lahore", message: "", rsvp: "" } },
  { id: "barat", label: "Barat", subline: "of our beloved son", defaults: { intro: "In the name of Allah\nWe request your gracious presence at the", headline: "Barat", familyA: "Daughter of\nAmeena & Irfan", familyB: "Son of\nNadia & Imran", time: "8:30 PM", venue: "Royal Palm Marquee", address: "Islamabad", message: "", rsvp: "" } },
  { id: "shaadi", label: "Shaadi", subline: "as they begin their journey together", defaults: { intro: "Together with their families\nWe cordially invite you to the", headline: "Wedding", familyA: "Daughter of\nAmeena & Irfan", familyB: "Son of\nNadia & Imran", time: "7:30 PM", venue: "Moghal Garden Function Hall", address: "Hyderabad", message: "", rsvp: "" } },
];

/** 5 layouts × 12 palettes, each with an occasion: 60 classic designs. */
export const CLASSIC_TEMPLATES: CardTemplate[] = WEDDING_PALETTES.flatMap((palette, pi) =>
  CLASSIC_LAYOUTS.map((layout, li) => {
    const occasion = CLASSIC_OCCASIONS[(pi + li) % CLASSIC_OCCASIONS.length]!;
    return {
      id: `classic-${layout.id}-${palette.id}-${occasion.id}`,
      name: `${palette.name} ${layout.name}`,
      description: `${occasion.label} · names side by side, date & time row, couple illustration slot`,
      category: "wedding",
      subcategory: occasion.label,
      kind: "event",
      presetId: "card-invite-5x7",
      swatch: palette.swatch,
      ornaments: layout.ornaments(palette, pi * 11 + li * 3 + 1),
      defaults: occasion.defaults,
      photoSlot: "photo",
      build: classicInvite({ palette, subline: occasion.subline, ornaments: [], photo: layout.photo, textTop: layout.textTop, variant: layout.variant, column: layout.column }),
    } satisfies CardTemplate;
  }),
);
