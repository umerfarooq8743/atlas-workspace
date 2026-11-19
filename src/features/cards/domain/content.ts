/*
 * What people type into Card Studio's quick-fill form. Templates turn this
 * into editable design layers; nothing here touches the DOM.
 */

export type CardKind = "business" | "event" | "certificate" | "menu" | "promo";

export interface BusinessContent {
  name: string;
  title: string;
  company: string;
  phone: string;
  email: string;
  website: string;
  address: string;
  tagline: string;
}

export interface EventContent {
  /** Small line above the names, e.g. "Together with their families". */
  intro: string;
  /** "Nikah Ceremony", "Mehndi Night", "Ayesha turns 30". */
  headline: string;
  /** First person or the bride / birthday person. */
  hostA: string;
  /** Second person or the groom (optional for single-host events). */
  hostB: string;
  familyA: string;
  familyB: string;
  /** ISO date (YYYY-MM-DD) and free-text time, e.g. "7:00 PM". */
  date: string;
  time: string;
  venue: string;
  address: string;
  rsvp: string;
  message: string;
  /** Google Maps (or any) link encoded as a "scan for directions" QR. */
  mapLink: string;
}

export interface CertificateContent {
  /** "Certificate" / "Certificate of Completion" / "Award". */
  title: string;
  subtitle: string;
  /** "This certificate is proudly presented to". */
  preamble: string;
  recipient: string;
  /** "for successfully completing". */
  reason: string;
  achievement: string;
  description: string;
  /** The organisation issuing it (the user's own company). */
  issuer: string;
  date: string;
  certificateId: string;
  signer1: string;
  signer1Title: string;
  signer2: string;
  signer2Title: string;
  /** Verification page; `{id}` is replaced by the certificate ID. */
  verifyUrl: string;
}

export interface MenuItem {
  name: string;
  description: string;
  price: string;
}

export interface MenuSection {
  title: string;
  items: MenuItem[];
}

export interface MenuContent {
  restaurant: string;
  tagline: string;
  sections: MenuSection[];
  /** Address, phone, opening hours. */
  footer: string;
  /** Small print, e.g. "All prices include tax". */
  note: string;
  /** Online menu / ordering link for the QR. */
  website: string;
}

export interface PromoContent {
  brand: string;
  /** Small line above the headline, e.g. "Limited time". */
  eyebrow: string;
  headline: string;
  subheadline: string;
  /** The big number or badge, e.g. "50% OFF". */
  offer: string;
  details: string;
  /** Button text, e.g. "Order now". */
  cta: string;
  date: string;
  contact: string;
  website: string;
}

export interface CardContent {
  business: BusinessContent;
  event: EventContent;
  certificate: CertificateContent;
  menu: MenuContent;
  promo: PromoContent;
  /** Add a QR code (vCard, map, verification, menu or website link). */
  qr: boolean;
}

export const SAMPLE_BUSINESS: BusinessContent = {
  name: "Ayaan Malik",
  title: "Creative Director",
  company: "Northwind Studio",
  phone: "+92 300 1234567",
  email: "ayaan@northwind.studio",
  website: "northwind.studio",
  address: "Clifton Block 5, Karachi",
  tagline: "Brands people remember",
};

export const SAMPLE_EVENT: EventContent = {
  intro: "Together with their families",
  headline: "Nikah Ceremony",
  hostA: "Ayesha",
  hostB: "Hamza",
  familyA: "Daughter of Mr. & Mrs. Rashid Ahmed",
  familyB: "Son of Mr. & Mrs. Imran Siddiqui",
  date: "2026-12-18",
  time: "After Maghrib prayer",
  venue: "Pearl Continental, Crystal Hall",
  address: "Club Road, Karachi",
  rsvp: "RSVP · Rashid Ahmed · +92 300 7654321",
  message: "Your presence and prayers will be our greatest blessing.",
  mapLink: "https://maps.google.com/?q=Pearl+Continental+Karachi",
};

export const SAMPLE_CERTIFICATE: CertificateContent = {
  title: "Certificate",
  subtitle: "of Completion",
  preamble: "This certificate is proudly presented to",
  recipient: "Ayesha Rahman",
  reason: "for successfully completing the course",
  achievement: "Advanced Web Development",
  description: "A 40-hour programme covering modern JavaScript, React, accessibility and performance.",
  issuer: "Northwind Academy",
  date: "2026-11-20",
  certificateId: "NWA-2026-0001",
  signer1: "Imran Siddiqui",
  signer1Title: "Programme Director",
  signer2: "Sara Ahmed",
  signer2Title: "Lead Instructor",
  verifyUrl: "https://northwind.academy/verify/{id}",
};

export const SAMPLE_MENU: MenuContent = {
  restaurant: "Saffron House",
  tagline: "Desi kitchen · Since 1998",
  sections: [
    {
      title: "Starters",
      items: [
        { name: "Chicken Samosa", description: "Crisp pastry, spiced chicken, mint chutney", price: "350" },
        { name: "Dahi Bhallay", description: "Lentil dumplings, sweet yoghurt, tamarind", price: "420" },
        { name: "Seekh Kebab", description: "Charcoal-grilled minced beef, onion salad", price: "690" },
      ],
    },
    {
      title: "Mains",
      items: [
        { name: "Chicken Karahi", description: "Tomato, ginger, green chilli, served sizzling", price: "1,650" },
        { name: "Mutton Biryani", description: "Aged basmati, slow-cooked mutton, raita", price: "1,450" },
        { name: "Daal Makhni", description: "Black lentils, butter, cream", price: "790" },
        { name: "Palak Paneer", description: "Spinach, cottage cheese, garlic tadka", price: "890" },
      ],
    },
    {
      title: "Breads",
      items: [
        { name: "Garlic Naan", description: "", price: "180" },
        { name: "Roghni Naan", description: "", price: "150" },
      ],
    },
    {
      title: "Desserts & Drinks",
      items: [
        { name: "Gulab Jamun", description: "Warm, with pistachio", price: "390" },
        { name: "Kheer", description: "Rice pudding, cardamom, almonds", price: "420" },
        { name: "Mint Margarita", description: "", price: "450" },
      ],
    },
  ],
  footer: "MM Alam Road, Lahore · 0300 1234567 · Open daily 12 pm – 12 am",
  note: "Prices in PKR, inclusive of tax.",
  website: "https://saffronhouse.pk/menu",
};

export const SAMPLE_PROMO: PromoContent = {
  brand: "Northwind Studio",
  eyebrow: "Limited time",
  headline: "Big Winter Sale",
  subheadline: "Fresh styles for the season, up to half price.",
  offer: "50% OFF",
  details: "On all jackets, knitwear and boots. In store and online.",
  cta: "Shop now",
  date: "2026-12-01",
  contact: "0300 1234567",
  website: "northwind.studio",
};

export function defaultContent(): CardContent {
  return {
    business: { ...SAMPLE_BUSINESS },
    event: { ...SAMPLE_EVENT },
    certificate: { ...SAMPLE_CERTIFICATE },
    menu: { ...SAMPLE_MENU, sections: SAMPLE_MENU.sections.map((sec) => ({ ...sec, items: sec.items.map((i) => ({ ...i })) })) },
    promo: { ...SAMPLE_PROMO },
    qr: true,
  };
}

/** Verification link for one certificate (`{id}` → its ID); only http(s) is allowed. */
export function verifyLink(c: Pick<CertificateContent, "verifyUrl" | "certificateId">): string | null {
  const url = c.verifyUrl.replace(/\{id\}/g, encodeURIComponent(c.certificateId.trim()));
  return safeMapLink(url);
}

/**
 * Certificate IDs for a bulk run: keeps the base ID's prefix and numbering
 * width and counts up from it ("NWA-2026-0009" → "NWA-2026-0009", "…-0010", …).
 */
export function sequenceIds(base: string, count: number): string[] {
  const m = /^(.*?)(\d+)$/.exec(base.trim());
  if (!m) return Array.from({ length: count }, (_, i) => `${base.trim() || "CERT"}-${String(i + 1).padStart(4, "0")}`);
  const prefix = m[1]!;
  const width = m[2]!.length;
  const start = Number(m[2]);
  return Array.from({ length: count }, (_, i) => `${prefix}${String(start + i).padStart(width, "0")}`);
}

/** Recipients from pasted text or a CSV column: one per line, first column, de-duplicated, blanks and a "name" header skipped. */
export function parseRecipients(text: string, max = 500): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    const first = raw.split(/[,;\t]/)[0]!.replace(/^["']|["']$/g, "").trim();
    if (!first || /^(name|full name|recipient)$/i.test(first)) continue;
    const key = first.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(first);
    if (out.length >= max) break;
  }
  return out;
}

/* ---------------------------------- Dates ------------------------------------ */

function parseIso(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.getUTCMonth() === Number(m[2]) - 1 ? d : null;
}

/** "Friday, 18 December 2026" (empty string for a missing or invalid date). */
export function formatEventDate(iso: string): string {
  const d = parseIso(iso);
  return d ? new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(d) : "";
}

/** Big "save the date" parts: { day: "18", month: "DECEMBER", year: "2026", weekday: "FRIDAY" }. */
export function dateParts(iso: string): { day: string; month: string; year: string; weekday: string } | null {
  const d = parseIso(iso);
  if (!d) return null;
  const f = (o: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-GB", { ...o, timeZone: "UTC" }).format(d).toUpperCase();
  return { day: String(d.getUTCDate()).padStart(2, "0"), month: f({ month: "long" }), year: String(d.getUTCFullYear()), weekday: f({ weekday: "long" }) };
}

/** "18 · 12 · 2026" */
export function compactDate(iso: string): string {
  const p = dateParts(iso);
  return p ? `${p.day} · ${String((parseIso(iso)?.getUTCMonth() ?? 0) + 1).padStart(2, "0")} · ${p.year}` : "";
}

/* ---------------------------------- vCard ------------------------------------ */

/** RFC 6350 text escaping. */
function esc(v: string): string {
  return v.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/([,;])/g, "\\$1");
}

/**
 * vCard 3.0 (the version phone cameras read most reliably). Scanning the
 * QR on a business card offers to save the contact.
 */
export function buildVCard(b: BusinessContent): string {
  const name = b.name.trim();
  const parts = name.split(/\s+/);
  const last = parts.length > 1 ? parts.pop()! : "";
  const first = parts.join(" ");
  const website = b.website.trim();
  const lines = [
    "BEGIN:VCARD",
    "VERSION:3.0",
    `N:${esc(last)};${esc(first)};;;`,
    `FN:${esc(name || b.company.trim() || "Contact")}`,
    b.company.trim() && `ORG:${esc(b.company.trim())}`,
    b.title.trim() && `TITLE:${esc(b.title.trim())}`,
    b.phone.trim() && `TEL;TYPE=CELL:${b.phone.replace(/[^\d+]/g, "")}`,
    b.email.trim() && `EMAIL;TYPE=INTERNET:${esc(b.email.trim())}`,
    website && `URL:${esc(/^https?:\/\//i.test(website) ? website : `https://${website}`)}`,
    b.address.trim() && `ADR;TYPE=WORK:;;${esc(b.address.trim())};;;;`,
    "END:VCARD",
  ].filter(Boolean);
  return lines.join("\r\n");
}

/** Only http(s) links become map QR codes (no javascript:, data:, etc.). */
export function safeMapLink(link: string): string | null {
  const v = link.trim();
  if (!v) return null;
  try {
    const url = new URL(/^[a-z][a-z0-9+.-]*:/i.test(v) ? v : `https://${v}`);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export function initials(name: string): string {
  return (
    name
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => Array.from(w)[0]!.toUpperCase())
      .join("") || "•"
  );
}
