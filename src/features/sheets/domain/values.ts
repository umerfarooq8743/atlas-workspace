import type { Cell, NumberFormat, Scalar, Style } from "./model";
import type { FormulaError } from "./formula/parser";

/*
 * Turning what people type into cell values, and values into display text.
 *
 * Deliberate differences from desktop spreadsheets, to protect data:
 *  - Identifiers keep their leading zeros: "007" and "01234" stay text.
 *  - Numbers with more than 15 significant digits (card or account
 *    numbers) stay text, because a number would lose digits.
 *  - "+923001234567" (phone numbers) stays text.
 *  - Only unambiguous ISO dates (2026-03-04) become dates; 03/04/2026 stays
 *    text because it could be 3 April or 4 March.
 */

export type ErrorValue = { error: FormulaError; message?: string };
export type Value = Scalar | null | ErrorValue;

export const isError = (v: unknown): v is ErrorValue => typeof v === "object" && v !== null && "error" in v;

/* ------------------------------- Date serials ------------------------------- */

const EPOCH = Date.UTC(1899, 11, 30);
const DAY = 86_400_000;

export function dateToSerial(y: number, m: number, d: number, hh = 0, mm = 0, ss = 0): number {
  return (Date.UTC(y, m - 1, d, hh, mm, ss) - EPOCH) / DAY;
}

export function serialToDate(serial: number): Date {
  return new Date(EPOCH + Math.round(serial * DAY));
}

export function serialToIso(serial: number, withTime = false): string {
  const d = serialToDate(serial);
  const pad = (n: number) => String(n).padStart(2, "0");
  const date = `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
  if (!withTime) return date;
  return `${date} ${pad(d.getUTCHours())}:${pad(d.getUTCMinutes())}`;
}

/** Valid calendar date? */
export function validYmd(y: number, m: number, d: number): boolean {
  if (y < 1900 || y > 9999 || m < 1 || m > 12 || d < 1) return false;
  return d <= new Date(Date.UTC(y, m, 0)).getUTCDate();
}

/* ------------------------------- Input parsing ------------------------------ */

export interface ParsedInput {
  cell: Cell;
  /** A number format implied by what was typed ("12%", "$5", "2026-01-02"). */
  numFmt?: NumberFormat;
  currency?: string;
}

const CURRENCIES = ["$", "€", "£", "¥", "₹", "Rs"];

/**
 * Interprets typed text. `asText` (cells formatted as Text) keeps
 * everything as typed. A leading apostrophe forces text and is removed.
 */
export function parseInput(raw: string, asText = false): ParsedInput {
  if (raw === "") return { cell: {} };
  if (asText) return { cell: { v: raw } };
  if (raw.startsWith("'")) return { cell: { v: raw.slice(1) } };
  if (raw.startsWith("=") && raw.length > 1) return { cell: { f: raw.slice(1) } };
  const s = raw.trim();
  if (s !== raw) return { cell: { v: raw } };
  const upper = s.toUpperCase();
  if (upper === "TRUE" || upper === "FALSE") return { cell: { v: upper === "TRUE" } };

  const n = parsePlainNumber(s);
  if (n !== null) return { cell: { v: n } };

  const pct = /^([+-]?[\d,]*\.?\d+)\s?%$/.exec(s);
  if (pct) {
    const p = parsePlainNumber(pct[1]!);
    if (p !== null) return { cell: { v: p / 100 }, numFmt: "percent" };
  }
  for (const sym of CURRENCIES) {
    const m = new RegExp(`^(-?)${sym.replace(/[$]/g, "\\$")}\\s?([\\d,]*\\.?\\d+)$`).exec(s);
    if (m) {
      const p = parsePlainNumber(m[2]!);
      if (p !== null) return { cell: { v: m[1] ? -p : p }, numFmt: "currency", currency: sym };
    }
  }
  const iso = /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(s);
  if (iso) {
    const [y, m, d] = [Number(iso[1]), Number(iso[2]), Number(iso[3])];
    if (validYmd(y, m, d)) {
      if (iso[4] === undefined) return { cell: { v: dateToSerial(y, m, d) }, numFmt: "date" };
      const [hh, mi, ss] = [Number(iso[4]), Number(iso[5]), Number(iso[6] ?? 0)];
      if (hh < 24 && mi < 60 && ss < 60) return { cell: { v: dateToSerial(y, m, d, hh, mi, ss) }, numFmt: "datetime" };
    }
  }
  return { cell: { v: raw } };
}

/**
 * "1234", "-12.5", "1,234.5", "1e3". Not numbers: leading zeros ("007"),
 * more than 15 significant digits, phone numbers ("+92…"), odd grouping.
 */
export function parsePlainNumber(s: string): number | null {
  if (!/^[+-]?(\d{1,3}(,\d{3})+|\d+)?(\.\d+)?([eE][+-]?\d+)?$/.test(s) || !/\d/.test(s)) return null;
  const digits = s.replace(/^[+-]/, "");
  if (/^0\d/.test(digits)) return null;
  if (/^\+\d{7,}$/.test(s)) return null;
  const significant = digits.replace(/[eE].*$/, "").replace(/[,.]/g, "").replace(/^0+/, "");
  if (significant.length > 15) return null;
  const n = Number(s.replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
}

/** Text shown in the editor / formula bar for a cell. */
export function editText(cell: Cell | undefined, style: Style = {}): string {
  if (!cell) return "";
  if (cell.f !== undefined) return `=${cell.f}`;
  const v = cell.v;
  if (v === undefined) return "";
  if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
  if (typeof v === "number") {
    if (style.numFmt === "date") return serialToIso(v);
    if (style.numFmt === "datetime") return serialToIso(v, true);
    if (style.numFmt === "percent") return `${roundForDisplay(v * 100)}%`;
    return String(roundForDisplay(v));
  }
  // Text that would be read as something else gets an apostrophe so it round-trips.
  if (style.numFmt !== "text" && v !== "" && (v.startsWith("=") || v.startsWith("'") || parseInput(v).cell.v !== v)) return `'${v}`;
  return v;
}

/** Removes binary floating-point noise (0.1+0.2 → 0.3) for display, keeping 15 significant digits. */
export function roundForDisplay(n: number): number {
  return Number.isFinite(n) ? Number(n.toPrecision(15)) : n;
}

/* ------------------------------- Display text ------------------------------- */

function groupThousands(intPart: string): string {
  return intPart.replace(/\B(?=(\d{3})+(?!\d))/g, ",");
}

export function fixed(n: number, decimals: number, thousands: boolean): string {
  const neg = n < 0;
  const abs = Math.abs(n);
  // Round half away from zero, avoiding 1.005 → "1.00".
  const rounded = Number(`${Math.round(Number(`${abs}e${decimals}`))}e-${decimals}`);
  const [whole, f = ""] = rounded.toFixed(decimals).split(".");
  const i = thousands ? groupThousands(whole!) : whole!;
  return `${neg && rounded !== 0 ? "-" : ""}${i}${decimals ? `.${f}` : ""}`;
}

/** General format: up to 11 significant characters like spreadsheets, scientific beyond. */
export function formatGeneral(n: number): string {
  if (!Number.isFinite(n)) return "#NUM!";
  if (n === 0) return "0";
  const abs = Math.abs(n);
  if (abs >= 1e11 || abs < 1e-9) return n.toExponential(5).replace(/\.?0+e/, "e").replace("e+", "E+").replace("e-", "E-");
  return String(Number(n.toPrecision(10)));
}

/** The text a cell shows for its (computed) value. */
export function displayValue(value: Value, style: Style = {}): string {
  if (value === null || value === undefined) return "";
  if (isError(value)) return value.error;
  if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
  if (typeof value === "string") return value;
  const d = style.decimals ?? 2;
  switch (style.numFmt) {
    case "number":
      return fixed(value, style.decimals ?? 2, style.thousands ?? true);
    case "currency": {
      const sym = style.currency ?? "$";
      const body = fixed(Math.abs(value), d, true);
      const sep = sym.length > 1 ? " " : "";
      return `${value < 0 ? "-" : ""}${sym}${sep}${body}`;
    }
    case "percent":
      return `${fixed(value * 100, style.decimals ?? 0, true)}%`;
    case "date":
      return value >= 1 && value < 2_958_466 ? serialToIso(value) : formatGeneral(value);
    case "datetime":
      return value >= 1 && value < 2_958_466 ? serialToIso(value, true) : formatGeneral(value);
    default:
      return formatGeneral(value);
  }
}

/** Plain text of a value for copy, CSV and search (numbers unformatted unless dates). */
export function valueText(value: Value, style: Style = {}): string {
  if (value === null || value === undefined) return "";
  if (isError(value)) return value.error;
  if (typeof value === "boolean") return value ? "TRUE" : "FALSE";
  if (typeof value === "number") {
    if (style.numFmt === "date" || style.numFmt === "datetime") return displayValue(value, style);
    return String(roundForDisplay(value));
  }
  return value;
}
