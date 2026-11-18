import type { FontId } from "@/config/fonts";
import type { EventContent } from "../domain/content";
import { COUPLE_LAYER, type OrnamentSpec } from "../domain/ornaments";
import { BISMILLAH, invitation, type CardCategory, type CardTemplate, type InviteTheme } from "./engine";
import { curatedPairs, ISLAMIC_PALETTES, PARTY_PALETTES, PASTEL_PALETTES, WEDDING_PALETTES, type EventPalette } from "./palettes";

/*
 * Event card families. A family = layouts × palettes × occasions, walked in
 * a curated order (see `curatedPairs`) so each category has 50+ distinct,
 * legible designs. Layouts own the ornament art and text box; palettes own
 * colour; occasions own wording, Arabic/Urdu headings and defaults.
 */

const FULL = { x: 0, y: 0, w: 1, h: 1 };

export interface EventLayout {
  id: string;
  name: string;
  ornaments: (p: EventPalette, seed: number) => OrnamentSpec[];
  box: InviteTheme["box"];
  photo?: InviteTheme["photo"];
  serif?: FontId;
  names?: InviteTheme["names"];
}

export interface Occasion {
  id: string;
  label: string;
  defaults: Partial<EventContent>;
  top?: InviteTheme["top"];
  headline?: InviteTheme["headline"];
  names?: InviteTheme["names"];
  bigDate?: boolean;
  hero?: InviteTheme["hero"];
  serif?: FontId;
  presetId?: string;
}

export function buildFamily(opts: { category: CardCategory; prefix: string; layouts: EventLayout[]; palettes: EventPalette[]; occasions: Occasion[]; count: number }): CardTemplate[] {
  const pairs = curatedPairs(opts.layouts.length, opts.palettes.length, opts.count);
  return pairs.map(([l, p], i) => {
    const layout = opts.layouts[l]!;
    const palette = opts.palettes[p]!;
    const occasion = opts.occasions[i % opts.occasions.length]!;
    const theme: InviteTheme = {
      background: palette.background,
      ink: palette.ink,
      accent: palette.accent,
      muted: palette.muted,
      serif: occasion.serif ?? layout.serif ?? "cormorant",
      script: "great-vibes",
      top: occasion.top,
      names: occasion.names ?? layout.names ?? "script",
      headline: occasion.headline ?? "caps",
      box: layout.box,
      bigDate: occasion.bigDate,
      qrPanel: palette.dark,
      divider: !occasion.bigDate,
      photo: layout.photo,
      hero: occasion.hero,
    };
    return {
      id: `${opts.prefix}-${layout.id}-${palette.id}-${occasion.id}`,
      name: `${palette.name} ${layout.name}`,
      description: `${occasion.label} · ${layout.name.toLowerCase()} in ${palette.name.toLowerCase()}`,
      category: opts.category,
      subcategory: occasion.label,
      kind: "event",
      presetId: occasion.presetId ?? "card-invite-5x7",
      swatch: palette.swatch,
      ornaments: layout.ornaments(palette, i * 7 + 3),
      defaults: occasion.defaults,
      photoSlot: layout.photo ? "photo" : undefined,
      build: invitation(theme),
    } satisfies CardTemplate;
  });
}

/* ----------------------------------- Wedding --------------------------------- */

const floral = (p: EventPalette) => [...p.floral];

const WEDDING_LAYOUTS: EventLayout[] = [
  { id: "arch", name: "Mihrab", box: { x: 0.16, y: 0.2, w: 0.68, h: 0.72 }, ornaments: (p) => [{ kind: "stars", color: p.metal, ...FULL, opacity: p.dark ? 0.08 : 0.06, name: "Star lattice" }, { kind: "arch", color: p.metal, x: 0.07, y: 0.045, w: 0.86, h: 0.91, name: "Mihrab arch" }] },
  { id: "rose-garden", name: "Rose Garden", box: { x: 0.15, y: 0.15, w: 0.7, h: 0.72 }, ornaments: (p, seed) => [{ kind: "frame", color: p.metal, ...FULL, opacity: 0.55, name: "Fine frame" }, { kind: "roses", color: p.metal, palette: floral(p), ...FULL, seed, name: "Rose clusters" }] },
  { id: "garland", name: "Floral Garland", box: { x: 0.13, y: 0.25, w: 0.74, h: 0.68 }, ornaments: (p, seed) => [{ kind: "garland", color: p.metal, palette: floral(p), x: -0.04, y: -0.02, w: 1.08, h: 0.24, seed, name: "Flower garland" }, { kind: "divider", color: p.metal, x: 0.3, y: 0.94, w: 0.4, h: 0.025, name: "Bottom flourish" }] },
  { id: "drapes", name: "Royal Drapes", box: { x: 0.24, y: 0.26, w: 0.52, h: 0.68 }, ornaments: (p) => [{ kind: "drapes", color: p.metal, color2: p.fabric, ...FULL, name: "Drapes" }, { kind: "chandelier", color: p.metal, color2: "#fff7d6", x: 0.32, y: 0, w: 0.36, h: 0.24, name: "Chandelier" }] },
  { id: "floral-arch", name: "Floral Arch", box: { x: 0.18, y: 0.24, w: 0.64, h: 0.64 }, ornaments: (p, seed) => [{ kind: "floralArch", color: p.metal, palette: floral(p), x: 0.05, y: 0.03, w: 0.9, h: 0.94, seed, name: "Floral arch" }] },
  { id: "mughal", name: "Mughal Frame", box: { x: 0.14, y: 0.23, w: 0.72, h: 0.7 }, ornaments: (p) => [{ kind: "ornate", color: p.metal, ...FULL, name: "Ornate frame" }, { kind: "mandala", color: p.metal, color2: p.accent, x: 0.38, y: 0.045, w: 0.24, h: 0.17, opacity: 0.9, name: "Mandala" }] },
  {
    id: "portrait",
    name: "Portrait Garland",
    box: { x: 0.12, y: 0.22, w: 0.76, h: 0.72 },
    photo: { x: 0.27, y: 0.6, w: 0.46, h: 0.36, shape: "capsule", box: { x: 0.12, y: 0.17, w: 0.76, h: 0.42 } },
    ornaments: (p, seed) => [
      { kind: "garland", color: p.metal, palette: floral(p), x: -0.04, y: -0.02, w: 1.08, h: 0.2, seed, name: "Flower garland" },
      { kind: "frame", color: p.metal, ...FULL, opacity: 0.5, name: "Fine frame" },
      { kind: "couple", pose: seed % 2 ? "front" : "back", color: p.metal, color2: p.dark ? "#efe4cf" : "#f4ecdc", palette: [p.floral[0], p.floral[1]], x: 0.22, y: 0.6, w: 0.56, h: 0.37, seed, name: COUPLE_LAYER },
    ],
  },
  { id: "watercolor", name: "Watercolour", box: { x: 0.15, y: 0.13, w: 0.7, h: 0.76 }, ornaments: (p, seed) => [{ kind: "wash", color: p.metal, palette: [p.floral[0], p.floral[2], p.floral[1]], ...FULL, opacity: 0.85, seed, name: "Watercolour wash" }, { kind: "roses", color: p.metal, palette: floral(p), ...FULL, seed: seed + 2, name: "Rose clusters" }] },
  { id: "eucalyptus", name: "Eucalyptus", box: { x: 0.19, y: 0.1, w: 0.62, h: 0.8 }, ornaments: (p) => [{ kind: "leaves", color: p.metal, palette: floral(p), ...FULL, name: "Eucalyptus" }, { kind: "frame", color: p.metal, ...FULL, opacity: 0.45, name: "Fine frame" }] },
  { id: "night-skyline", name: "Night Skyline", box: { x: 0.14, y: 0.07, w: 0.72, h: 0.64 }, ornaments: (p, seed) => [{ kind: "sparkles", color: p.metal, x: 0, y: 0, w: 1, h: 0.55, opacity: 0.8, seed, name: "Sparkles" }, { kind: "skyline", color: p.metal, x: 0, y: 0.74, w: 1, h: 0.26, opacity: p.dark ? 0.55 : 0.3, name: "Mosque skyline" }] },
  {
    id: "cameo",
    name: "Cameo Roses",
    box: { x: 0.14, y: 0.15, w: 0.72, h: 0.72 },
    photo: { x: 0.32, y: 0.07, w: 0.36, h: 0, shape: "circle", box: { x: 0.14, y: 0.36, w: 0.72, h: 0.58 } },
    ornaments: (p, seed) => [{ kind: "roses", color: p.metal, palette: floral(p), ...FULL, seed, name: "Rose clusters" }],
  },
];

const URDU_NIKAH = { text: "دعوتِ نکاح", font: "nastaliq" as const, scale: 1.15 };
const BISM = { text: BISMILLAH, font: "amiri" as const };

const WEDDING_OCCASIONS: Occasion[] = [
  { id: "nikkah", label: "Nikkah", top: BISM, defaults: { headline: "Nikah Ceremony", intro: "Together with their families" } },
  { id: "shaadi", label: "Shaadi", defaults: { headline: "Wedding Invitation", intro: "With the blessings of the Almighty" } },
  { id: "mehndi", label: "Mehndi", headline: "script", names: "serif", defaults: { headline: "Mehndi Night", intro: "Join us for an evening of colour, dholki and dance", time: "8:00 PM onwards" } },
  { id: "barat", label: "Barat", top: BISM, defaults: { headline: "Barat", intro: "We request the honour of your presence at the Barat of" } },
  { id: "walima", label: "Walima", top: BISM, defaults: { headline: "Walima Reception", intro: "The families request the pleasure of your company" } },
  { id: "nikkah-urdu", label: "Nikkah", top: URDU_NIKAH, names: "serif", defaults: { headline: "Nikah Ceremony", intro: "Together with their families" } },
  { id: "engagement", label: "Engagement", defaults: { headline: "Engagement Ceremony", intro: "Join us as we celebrate the Mangni of" } },
  { id: "save-date", label: "Save the Date", headline: "script", names: "serif", bigDate: true, defaults: { headline: "Save the Date", intro: "", familyA: "", familyB: "", message: "Formal invitation to follow", rsvp: "" } },
  { id: "dholki", label: "Dholki", headline: "script", names: "serif", defaults: { headline: "Dholki Night", intro: "Songs, dholak and lots of love for", time: "9:00 PM" } },
  { id: "reception", label: "Reception", defaults: { headline: "Wedding Reception", intro: "Please join us to celebrate" } },
];

/* ----------------------------------- Islamic --------------------------------- */

const ISLAMIC_LAYOUTS: EventLayout[] = [
  { id: "lantern-night", name: "Lantern Night", box: { x: 0.12, y: 0.3, w: 0.76, h: 0.64 }, ornaments: (p) => [{ kind: "lanterns", color: p.metal, color2: "#fde68a", x: 0.05, y: 0, w: 0.9, h: 0.34, name: "Lanterns" }, { kind: "crescent", color: p.metal, x: 0.74, y: 0.05, w: 0.2, h: 0.14, name: "Crescent" }, { kind: "stars", color: p.metal, ...FULL, opacity: 0.05, name: "Star lattice" }] },
  { id: "skyline", name: "Masjid Skyline", box: { x: 0.12, y: 0.16, w: 0.76, h: 0.56 }, ornaments: (p, seed) => [{ kind: "crescent", color: p.metal, x: 0.08, y: 0.05, w: 0.16, h: 0.11, name: "Crescent" }, { kind: "sparkles", color: p.metal, x: 0, y: 0, w: 1, h: 0.6, opacity: 0.8, seed, name: "Stars" }, { kind: "skyline", color: p.metal, x: 0, y: 0.72, w: 1, h: 0.28, opacity: p.dark ? 0.6 : 0.3, name: "Mosque skyline" }] },
  { id: "arch", name: "Mihrab", box: { x: 0.16, y: 0.22, w: 0.68, h: 0.7 }, ornaments: (p) => [{ kind: "stars", color: p.metal, ...FULL, opacity: 0.08, name: "Star lattice" }, { kind: "arch", color: p.metal, x: 0.07, y: 0.045, w: 0.86, h: 0.91, name: "Mihrab arch" }] },
  { id: "mandala", name: "Golden Mandala", box: { x: 0.14, y: 0.3, w: 0.72, h: 0.64 }, ornaments: (p) => [{ kind: "ornate", color: p.metal, ...FULL, name: "Ornate frame" }, { kind: "mandala", color: p.metal, color2: p.accent, x: 0.33, y: 0.05, w: 0.34, h: 0.24, name: "Mandala" }] },
  { id: "glow", name: "Glow", box: { x: 0.12, y: 0.24, w: 0.76, h: 0.68 }, ornaments: (p, seed) => [{ kind: "bokeh", color: p.metal, palette: [p.metal, "#ffffff"], ...FULL, opacity: 0.7, seed, name: "Bokeh" }, { kind: "crescent", color: p.metal, x: 0.4, y: 0.05, w: 0.2, h: 0.14, name: "Crescent" }] },
  { id: "arabesque", name: "Floral Arabesque", box: { x: 0.18, y: 0.24, w: 0.64, h: 0.64 }, ornaments: (p, seed) => [{ kind: "floralArch", color: p.metal, palette: floral(p), x: 0.05, y: 0.03, w: 0.9, h: 0.94, seed, name: "Floral arch" }] },
  { id: "lattice", name: "Geometric", box: { x: 0.13, y: 0.14, w: 0.74, h: 0.74 }, ornaments: (p) => [{ kind: "stars", color: p.metal, ...FULL, opacity: 0.14, name: "Star lattice" }, { kind: "frame", color: p.metal, ...FULL, name: "Frame" }] },
];

const GREETING: Partial<EventContent> = { intro: "", hostB: "", familyA: "", familyB: "", date: "", time: "", venue: "", address: "", rsvp: "", mapLink: "" };

const ISLAMIC_OCCASIONS: Occasion[] = [
  { id: "eid", label: "Eid ul Fitr", presetId: "card-invite-square", top: { text: "عيد مبارك", font: "amiri", scale: 1.4 }, headline: "script", names: "serif", defaults: { ...GREETING, headline: "Eid Mubarak", hostA: "From the Siddiqui Family", message: "May this Eid bring peace, joy and countless blessings to you and your loved ones." } },
  { id: "ramadan", label: "Ramadan", presetId: "card-invite-square", top: { text: "رمضان كريم", font: "amiri", scale: 1.3 }, headline: "script", names: "serif", defaults: { ...GREETING, headline: "Ramadan Kareem", hostA: "With love, the Malik Family", message: "Wishing you a blessed month of fasting, prayer and reflection." } },
  { id: "iftar", label: "Iftar", top: { text: "رمضان كريم", font: "amiri" }, headline: "script", names: "serif", defaults: { headline: "Iftar Dinner", intro: "You are warmly invited to break your fast with us", hostA: "The Malik Family", hostB: "", familyA: "", familyB: "", time: "At Maghrib", message: "Ramadan Kareem" } },
  { id: "eid-adha", label: "Eid ul Adha", presetId: "card-invite-square", top: { text: "عيد الأضحى مبارك", font: "amiri", scale: 1.15 }, headline: "script", names: "serif", defaults: { ...GREETING, headline: "Eid ul Adha Mubarak", hostA: "From our family to yours", message: "May Allah accept your sacrifices and shower you with His blessings." } },
  { id: "aqiqah", label: "Aqiqah", top: BISM, headline: "script", names: "serif", defaults: { headline: "Aqiqah Ceremony", intro: "With gratitude to Allah, we invite you to celebrate", hostA: "Baby Zainab", hostB: "", familyA: "Daughter of Ayesha & Hamza", familyB: "", time: "1:00 PM, followed by lunch" } },
  { id: "quran-khwani", label: "Quran Khwani", top: BISM, names: "serif", defaults: { headline: "Quran Khwani", intro: "You are invited to join us for", hostA: "The Rashid Family", hostB: "", familyA: "", familyB: "", time: "After Asr", message: "Your presence and prayers are requested." } },
  { id: "milad", label: "Milad", top: { text: "صَلَّى ٱللَّٰهُ عَلَيْهِ وَسَلَّمَ", font: "amiri" }, headline: "script", names: "serif", defaults: { headline: "Mehfil-e-Milad", intro: "Join us in celebrating the blessed birth of the Prophet ﷺ", hostA: "Hosted by the Siddiqui Family", hostB: "", familyA: "", familyB: "", time: "After Isha" } },
  { id: "hajj", label: "Hajj Mubarak", presetId: "card-invite-square", top: { text: "حج مبرور", font: "amiri", scale: 1.3 }, headline: "script", names: "serif", defaults: { ...GREETING, headline: "Hajj Mubarak", hostA: "To our dear Uncle Imran", message: "May Allah accept your Hajj and grant you a safe return home." } },
];

/* ---------------------------------- Birthday --------------------------------- */

const PARTY_LAYOUTS: EventLayout[] = [
  { id: "confetti", name: "Confetti", serif: "space-grotesk", names: "serif", box: { x: 0.12, y: 0.12, w: 0.76, h: 0.78 }, ornaments: (p, seed) => [{ kind: "confetti", color: p.accent, palette: floral(p), ...FULL, seed, name: "Confetti" }] },
  { id: "balloons", name: "Balloon Bunch", serif: "manrope", names: "serif", box: { x: 0.12, y: 0.4, w: 0.76, h: 0.56 }, ornaments: (p, seed) => [{ kind: "balloons", color: p.accent, palette: floral(p), x: 0, y: -0.02, w: 1, h: 0.42, seed, name: "Balloons" }] },
  { id: "glam", name: "Glam Bokeh", serif: "cormorant", names: "serif", box: { x: 0.12, y: 0.12, w: 0.76, h: 0.76 }, ornaments: (p, seed) => [{ kind: "bokeh", color: p.metal, palette: [p.metal, p.floral[1]], ...FULL, opacity: 0.85, seed, name: "Bokeh" }, { kind: "frame", color: p.metal, ...FULL, opacity: 0.7, name: "Frame" }] },
  { id: "sparkle", name: "Sparkle", serif: "space-grotesk", names: "serif", box: { x: 0.12, y: 0.12, w: 0.76, h: 0.76 }, ornaments: (p, seed) => [{ kind: "sparkles", color: p.metal, ...FULL, seed, name: "Sparkles" }] },
  { id: "bunting", name: "Bunting", serif: "manrope", names: "serif", box: { x: 0.12, y: 0.24, w: 0.76, h: 0.7 }, ornaments: (p, seed) => [{ kind: "bunting", color: p.accent, palette: floral(p), x: 0, y: 0, w: 1, h: 0.2, name: "Bunting" }, { kind: "confetti", color: p.accent, palette: floral(p), x: 0, y: 0.75, w: 1, h: 0.25, opacity: 0.8, seed, name: "Confetti" }] },
  { id: "blooms", name: "Blooms", serif: "cormorant", box: { x: 0.15, y: 0.15, w: 0.7, h: 0.72 }, ornaments: (p, seed) => [{ kind: "roses", color: p.metal, palette: floral(p), ...FULL, seed, name: "Blooms" }] },
  { id: "photo-party", name: "Photo Party", serif: "manrope", names: "serif", box: { x: 0.12, y: 0.14, w: 0.76, h: 0.76 }, photo: { x: 0.28, y: 0.07, w: 0.44, h: 0, shape: "circle", box: { x: 0.12, y: 0.42, w: 0.76, h: 0.54 } }, ornaments: (p, seed) => [{ kind: "confetti", color: p.accent, palette: floral(p), ...FULL, opacity: 0.85, seed, name: "Confetti" }] },
];

const BDAY = (age: string | null, label: string, headline: string, host: string, extra: Partial<EventContent> = {}): Occasion => ({
  id: label.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
  label,
  headline: "script",
  names: "serif",
  hero: age ? { text: age, font: "space-grotesk" } : undefined,
  defaults: { headline, intro: "You're invited to celebrate", hostA: host, hostB: "", familyA: "", familyB: "", time: "7:00 PM", message: "Food, music and lots of cake!", rsvp: "RSVP · +92 300 1234567", ...extra },
});

const BIRTHDAY_OCCASIONS: Occasion[] = [
  BDAY(null, "Birthday Party", "Birthday Party", "Ayesha"),
  BDAY("1", "1st Birthday", "First Birthday", "Little Zainab", { intro: "Our little one is turning one!", time: "4:00 PM", message: "Join us for cake, balloons and giggles." }),
  BDAY("16", "Sweet 16", "Sweet Sixteen", "Hania"),
  BDAY("18", "18th Birthday", "Eighteenth Birthday", "Ali"),
  BDAY("21", "21st Birthday", "Twenty-First", "Sara"),
  BDAY("30", "30th Birthday", "Dirty Thirty", "Ayesha", { message: "Cheers to thirty years!" }),
  BDAY("40", "40th Birthday", "Fabulous Forty", "Imran"),
  BDAY("50", "50th Birthday", "Golden Fifty", "Mrs. Rashid", { message: "Half a century of love and laughter." }),
  BDAY(null, "Kids Party", "Kids Party", "Musa turns 5", { intro: "Let's party!", time: "3:00 PM", message: "Games, magic show and cake!" }),
  BDAY(null, "Surprise Party", "Surprise Party", "Hamza", { intro: "Shhh… it's a surprise!", message: "Please arrive by 7:30 PM sharp." }),
];

/* -------------------------------- Celebrations ------------------------------- */

const CELEBRATION_LAYOUTS: EventLayout[] = [
  { id: "botanical", name: "Botanical", box: { x: 0.14, y: 0.15, w: 0.72, h: 0.72 }, ornaments: (p) => [{ kind: "florals", color: p.floral[2], color2: p.floral[0], ...FULL, name: "Botanical corners" }] },
  { id: "roses", name: "Roses", box: { x: 0.15, y: 0.15, w: 0.7, h: 0.72 }, ornaments: (p, seed) => [{ kind: "roses", color: p.metal, palette: floral(p), ...FULL, seed, name: "Rose clusters" }] },
  { id: "wash", name: "Watercolour", box: { x: 0.14, y: 0.12, w: 0.72, h: 0.76 }, ornaments: (p, seed) => [{ kind: "wash", color: p.metal, palette: [p.floral[0], p.floral[2], p.floral[1]], ...FULL, opacity: 0.85, seed, name: "Watercolour wash" }] },
  { id: "eucalyptus", name: "Eucalyptus", box: { x: 0.19, y: 0.1, w: 0.62, h: 0.8 }, ornaments: (p) => [{ kind: "leaves", color: p.metal, palette: floral(p), ...FULL, name: "Eucalyptus" }] },
  { id: "garland", name: "Garland", box: { x: 0.13, y: 0.25, w: 0.74, h: 0.68 }, ornaments: (p, seed) => [{ kind: "garland", color: p.metal, palette: floral(p), x: -0.04, y: -0.02, w: 1.08, h: 0.24, seed, name: "Flower garland" }] },
  { id: "sparkle", name: "Sparkle", box: { x: 0.12, y: 0.12, w: 0.76, h: 0.76 }, ornaments: (p, seed) => [{ kind: "sparkles", color: p.metal, ...FULL, seed, name: "Sparkles" }, { kind: "frame", color: p.metal, ...FULL, opacity: 0.6, name: "Frame" }] },
  { id: "portrait", name: "Portrait", box: { x: 0.12, y: 0.2, w: 0.76, h: 0.72 }, photo: { x: 0.27, y: 0.58, w: 0.46, h: 0.37, shape: "capsule", box: { x: 0.12, y: 0.14, w: 0.76, h: 0.44 } }, ornaments: (p, seed) => [{ kind: "garland", color: p.metal, palette: floral(p), x: -0.04, y: -0.02, w: 1.08, h: 0.18, seed, name: "Flower garland" }] },
];

const CELEBRATION_OCCASIONS: Occasion[] = [
  { id: "baby-shower", label: "Baby Shower", headline: "script", names: "serif", defaults: { headline: "Baby Shower", intro: "Oh baby! Join us to celebrate", hostA: "Sara & Ali", hostB: "", familyA: "", familyB: "", time: "4:00 PM", message: "Little feet, big love." } },
  { id: "gender-reveal", label: "Gender Reveal", headline: "script", names: "serif", defaults: { headline: "Boy or Girl?", intro: "Join us for a sweet gender reveal", hostA: "Ayesha & Hamza", hostB: "", familyA: "", familyB: "", time: "5:00 PM", message: "Wear pink or blue and cast your vote!" } },
  { id: "anniversary", label: "Anniversary", headline: "script", defaults: { headline: "25th Anniversary", intro: "Celebrating twenty-five years of love", hostA: "Rashid", hostB: "Nadia", familyA: "", familyB: "", time: "8:00 PM" } },
  { id: "graduation", label: "Graduation", headline: "caps", names: "serif", defaults: { headline: "Graduation Party", intro: "Class of 2026", hostA: "Hania Rashid", hostB: "", familyA: "BS Computer Science", familyB: "", time: "7:00 PM", message: "Join us to celebrate this milestone." } },
  { id: "thank-you", label: "Thank You", presetId: "card-invite-square", headline: "script", names: "serif", defaults: { headline: "Thank You", intro: "", hostA: "Ayesha & Hamza", hostB: "", familyA: "", familyB: "", date: "", time: "", venue: "", address: "", rsvp: "", mapLink: "", message: "for celebrating with us and making our day unforgettable." } },
  { id: "housewarming", label: "Housewarming", headline: "script", names: "serif", defaults: { headline: "Housewarming", intro: "We've moved! Come celebrate our new home", hostA: "The Malik Family", hostB: "", familyA: "", familyB: "", time: "6:00 PM" } },
  { id: "bridal-shower", label: "Bridal Shower", headline: "script", names: "serif", defaults: { headline: "Bridal Shower", intro: "Showering the bride-to-be with love", hostA: "Ayesha", hostB: "", familyA: "", familyB: "", time: "3:00 PM" } },
  { id: "dinner", label: "Dinner Invitation", headline: "caps", names: "serif", defaults: { headline: "Dinner Invitation", intro: "You are cordially invited to", hostA: "An Evening with the Siddiquis", hostB: "", familyA: "", familyB: "", time: "8:30 PM", message: "Dress code: smart casual" } },
  { id: "retirement", label: "Retirement", headline: "script", names: "serif", defaults: { headline: "Happy Retirement", intro: "Join us to honour thirty years of service", hostA: "Mr. Imran Siddiqui", hostB: "", familyA: "", familyB: "", time: "6:00 PM" } },
  { id: "farewell", label: "Farewell", headline: "script", names: "serif", defaults: { headline: "Farewell Party", intro: "Let's give a warm send-off to", hostA: "Sara Ahmed", hostB: "", familyA: "", familyB: "", time: "5:00 PM" } },
];

export const WEDDING_TEMPLATES = buildFamily({ category: "wedding", prefix: "wed", layouts: WEDDING_LAYOUTS, palettes: WEDDING_PALETTES, occasions: WEDDING_OCCASIONS, count: 60 });
export const ISLAMIC_TEMPLATES = buildFamily({ category: "islamic", prefix: "isl", layouts: ISLAMIC_LAYOUTS, palettes: ISLAMIC_PALETTES, occasions: ISLAMIC_OCCASIONS, count: 52 });
export const BIRTHDAY_TEMPLATES = buildFamily({ category: "birthday", prefix: "bday", layouts: PARTY_LAYOUTS, palettes: PARTY_PALETTES, occasions: BIRTHDAY_OCCASIONS, count: 55 });
export const CELEBRATION_TEMPLATES = buildFamily({ category: "celebration", prefix: "cel", layouts: CELEBRATION_LAYOUTS, palettes: PASTEL_PALETTES, occasions: CELEBRATION_OCCASIONS, count: 52 });
