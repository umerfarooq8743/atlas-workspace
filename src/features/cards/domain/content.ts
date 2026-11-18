/*
 * What people type into Card Studio's quick-fill form. Templates turn this
 * into editable design layers; nothing here touches the DOM.
 */

export type CardKind = "business" | "event";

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

export interface CardContent {
  business: BusinessContent;
  event: EventContent;
  /** Add a QR code (vCard for business cards, map link for events). */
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

export function defaultContent(): CardContent {
  return { business: { ...SAMPLE_BUSINESS }, event: { ...SAMPLE_EVENT }, qr: true };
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
