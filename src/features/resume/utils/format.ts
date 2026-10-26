import type { DateFormat, ResumeEntry, ResumeProfile } from "../schemas/resume";

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const MONTHS_LONG = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

export function parseResumeDate(value: string): { year: number; month: number | null } | null {
  const match = /^(\d{4})(?:-(\d{2}))?$/.exec(value);
  if (!match) return null;
  const year = Number(match[1]);
  const month = match[2] ? Number(match[2]) : null;
  if (month !== null && (month < 1 || month > 12)) return null;
  return { year, month };
}

export function formatResumeDate(value: string, format: DateFormat): string {
  const parsed = parseResumeDate(value);
  if (!parsed) return "";
  const { year, month } = parsed;
  if (month === null || format === "YYYY") return String(year);
  switch (format) {
    case "MMM YYYY":
      return `${MONTHS_SHORT[month - 1]} ${year}`;
    case "MMMM YYYY":
      return `${MONTHS_LONG[month - 1]} ${year}`;
    case "MM/YYYY":
      return `${String(month).padStart(2, "0")}/${year}`;
  }
}

/** "Jan 2020 – Present", "2018 – 2022", "Mar 2021" … */
export function formatDateRange(entry: Pick<ResumeEntry, "startDate" | "endDate" | "current">, format: DateFormat, presentLabel = "Present"): string {
  const start = formatResumeDate(entry.startDate, format);
  const end = entry.current ? presentLabel : formatResumeDate(entry.endDate, format);
  if (start && end) return start === end ? start : `${start} – ${end}`;
  return start || end;
}

/** Returns an error message when the end date is before the start date. */
export function validateDateRange(entry: Pick<ResumeEntry, "startDate" | "endDate" | "current">): string | null {
  if (entry.current) return null;
  const start = parseResumeDate(entry.startDate);
  const end = parseResumeDate(entry.endDate);
  if (!start || !end) return null;
  const s = start.year * 12 + (start.month ?? 1);
  const e = end.year * 12 + (end.month ?? 12);
  return e < s ? "End date is before the start date." : null;
}

/** Strips protocol and trailing slash for display: "https://www.x.com/a/" → "x.com/a". */
export function displayUrl(url: string): string {
  return url
    .trim()
    .replace(/^https?:\/\//i, "")
    .replace(/^www\./i, "")
    .replace(/\/$/, "");
}

/** Adds https:// when the user typed a bare domain, so exported links work. */
export function normalizeUrl(url: string): string {
  const trimmed = url.trim();
  if (!trimmed) return "";
  if (/^(https?:|mailto:|tel:)/i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}

export interface ContactItem {
  key: keyof ResumeProfile;
  label: string;
  value: string;
  href?: string;
}

const CONTACT_LABELS: Partial<Record<keyof ResumeProfile, string>> = {
  email: "Email",
  phone: "Phone",
  location: "Location",
  website: "Website",
  linkedin: "LinkedIn",
  github: "GitHub",
  portfolio: "Portfolio",
};

export function contactItems(profile: ResumeProfile): ContactItem[] {
  const items: ContactItem[] = [];
  const push = (key: keyof ResumeProfile, href?: (v: string) => string) => {
    const value = profile[key].trim();
    if (!value) return;
    items.push({ key, label: CONTACT_LABELS[key] ?? key, value: key === "email" || key === "phone" || key === "location" ? value : displayUrl(value), href: href?.(value) });
  };
  push("email", (v) => `mailto:${v}`);
  push("phone", (v) => `tel:${v.replace(/[^\d+]/g, "")}`);
  push("location");
  push("website", normalizeUrl);
  push("linkedin", normalizeUrl);
  push("github", normalizeUrl);
  push("portfolio", normalizeUrl);
  return items;
}

export function resumeFileBaseName(fullName: string, title: string): string {
  const base = fullName.trim() ? `${fullName.trim()} Resume` : title.trim() || "Resume";
  return base;
}
