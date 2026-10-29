import type { CellValue, ColumnType, DateOrder, RawCell } from "./types";

/*
 * Value recognition and conversion. Conversion is strict: anything that
 * doesn't clearly match a type is reported as invalid instead of guessed.
 * Values with leading zeros (IDs, postcodes, phone numbers) are never
 * treated as numbers.
 */

export function isBlank(v: RawCell): boolean {
  return v === null || (typeof v === "string" && v.trim() === "");
}

export function rawToText(v: RawCell): string {
  if (v === null) return "";
  if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
  return String(v);
}

const TRUE_WORDS = new Set(["true", "yes", "y"]);
const FALSE_WORDS = new Set(["false", "no", "n"]);

export function parseBooleanValue(v: RawCell): boolean | null {
  if (typeof v === "boolean") return v;
  if (typeof v !== "string") return null;
  const s = v.trim().toLowerCase();
  if (TRUE_WORDS.has(s)) return true;
  if (FALSE_WORDS.has(s)) return false;
  return null;
}

/** Numbers like 1234, -12.5, 1,234.56, $1,200, 3e5. Leading-zero values ("007", "01234") are NOT numbers. */
const NUMBER_RE = /^[+-]?(?:[$€£¥₹]\s?)?(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?(?:[eE][+-]?\d+)?$/;

export function parseNumberValue(v: RawCell): number | null {
  if (typeof v === "number") return Number.isFinite(v) ? v : null;
  if (typeof v !== "string") return null;
  const s = v.trim();
  if (!s || !NUMBER_RE.test(s)) return null;
  const digits = s.replace(/^[+-]/, "").replace(/^[$€£¥₹]\s?/, "");
  // Leading zeros mean an identifier, unless it's "0" or "0.x".
  if (/^0\d/.test(digits)) return null;
  // "+923001234567" is an international phone number, not a quantity.
  if (/^\+\d{8,}$/.test(s)) return null;
  const n = Number(s.replace(/[$€£¥₹,\s]/g, ""));
  return Number.isFinite(n) ? n : null;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];

function validYmd(y: number, m: number, d: number): boolean {
  if (y < 1000 || y > 9999 || m < 1 || m > 12 || d < 1) return false;
  return d <= new Date(Date.UTC(y, m, 0)).getUTCDate();
}

const ymd = (y: number, m: number, d: number) => `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;

export interface DateParse {
  iso: string | null;
  /** True when the value fits more than one day/month order and none was chosen. */
  ambiguous: boolean;
}

/**
 * Parses a date. ISO dates (2026-03-04, with optional time) and dates with
 * month names (4 Mar 2026, March 4, 2026) are unambiguous. Numeric dates
 * like 03/04/2026 need a day/month order: with "auto" they are only
 * accepted when one part is greater than 12; otherwise they are reported
 * as ambiguous, never guessed.
 */
export function parseDateValue(v: RawCell, order: DateOrder = "auto"): DateParse {
  if (typeof v !== "string") return { iso: null, ambiguous: false };
  const s = v.trim();
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2}))?(?:\.\d+)?(Z|[+-]\d{2}:?\d{2})?)?$/.exec(s);
  if (m) {
    const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
    if (!validYmd(y, mo, d)) return { iso: null, ambiguous: false };
    if (m[4] === undefined) return { iso: ymd(y, mo, d), ambiguous: false };
    const h = Number(m[4]);
    const mi = Number(m[5]);
    const sec = Number(m[6] ?? 0);
    if (h > 23 || mi > 59 || sec > 59) return { iso: null, ambiguous: false };
    return { iso: `${ymd(y, mo, d)}T${String(h).padStart(2, "0")}:${m[5]}:${String(sec).padStart(2, "0")}${m[7] ?? ""}`, ambiguous: false };
  }
  // 4 Mar 2026 / 4-March-2026
  m = /^(\d{1,2})[\s\-/.]+([A-Za-z]{3,9})\.?[\s\-/.,]+(\d{4})$/.exec(s);
  if (m) {
    const mo = MONTHS.indexOf(m[2]!.slice(0, 3).toLowerCase()) + 1;
    const [y, d] = [Number(m[3]), Number(m[1])];
    return mo && validYmd(y, mo, d) ? { iso: ymd(y, mo, d), ambiguous: false } : { iso: null, ambiguous: false };
  }
  // March 4, 2026 / Mar 4 2026
  m = /^([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})$/.exec(s);
  if (m) {
    const mo = MONTHS.indexOf(m[1]!.slice(0, 3).toLowerCase()) + 1;
    const [y, d] = [Number(m[3]), Number(m[2])];
    return mo && validYmd(y, mo, d) ? { iso: ymd(y, mo, d), ambiguous: false } : { iso: null, ambiguous: false };
  }
  // 2026/03/04 (year first) — only valid as YMD.
  m = /^(\d{4})[/.](\d{1,2})[/.](\d{1,2})$/.exec(s);
  if (m) {
    const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
    return validYmd(y, mo, d) ? { iso: ymd(y, mo, d), ambiguous: false } : { iso: null, ambiguous: false };
  }
  // 03/04/2026, 3-4-2026, 03.04.26 is not accepted (2-digit years are too ambiguous).
  m = /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/.exec(s);
  if (m) {
    const a = Number(m[1]);
    const b = Number(m[2]);
    const y = Number(m[3]);
    const asDmy = validYmd(y, b, a) ? ymd(y, b, a) : null;
    const asMdy = validYmd(y, a, b) ? ymd(y, a, b) : null;
    if (order === "DMY") return { iso: asDmy, ambiguous: false };
    if (order === "MDY") return { iso: asMdy, ambiguous: false };
    if (order === "YMD") return { iso: null, ambiguous: false };
    if (asDmy && asMdy && asDmy !== asMdy) return { iso: null, ambiguous: true };
    return { iso: asDmy ?? asMdy, ambiguous: false };
  }
  return { iso: null, ambiguous: false };
}

export interface Converted {
  value: CellValue;
  valid: boolean;
  /** Why a non-empty value could not be converted. */
  problem?: string;
}

/** Converts a raw cell to a column type. Blank cells become null and are valid (missing, not invalid). */
export function convertValue(v: RawCell, type: ColumnType, dateOrder: DateOrder = "auto"): Converted {
  if (isBlank(v)) return { value: null, valid: true };
  switch (type) {
    case "integer": {
      const n = parseNumberValue(v);
      if (n === null) return { value: rawToText(v), valid: false, problem: "Not a whole number" };
      if (!Number.isInteger(n)) return { value: rawToText(v), valid: false, problem: "Has decimals but the column is whole numbers" };
      return { value: n, valid: true };
    }
    case "decimal": {
      const n = parseNumberValue(v);
      return n === null ? { value: rawToText(v), valid: false, problem: "Not a number" } : { value: n, valid: true };
    }
    case "boolean": {
      const b = parseBooleanValue(v);
      return b === null ? { value: rawToText(v), valid: false, problem: "Not yes/no or true/false" } : { value: b, valid: true };
    }
    case "date": {
      const d = parseDateValue(typeof v === "string" ? v : rawToText(v), dateOrder);
      if (d.iso) return { value: d.iso, valid: true };
      return { value: rawToText(v), valid: false, problem: d.ambiguous ? "Ambiguous date: choose the day/month order" : "Not a recognised date" };
    }
    default:
      return { value: typeof v === "string" ? v : rawToText(v), valid: true };
  }
}

/** Display text for a typed value. */
export function displayValue(v: CellValue): string {
  if (v === null) return "";
  if (typeof v === "boolean") return v ? "Yes" : "No";
  if (typeof v === "number") return Number.isInteger(v) ? String(v) : String(Number(v.toPrecision(12)));
  return v;
}
