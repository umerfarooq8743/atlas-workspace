/*
 * Everyday calculators. Pure functions with explicit validation so the UI can
 * show a helpful message instead of NaN or Infinity.
 */

export type CalcResult<T> = { ok: true; value: T } | { ok: false; error: string };

const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });
const finite = (...n: number[]) => n.every((x) => Number.isFinite(x));

/** Rounds to `digits` decimals without floating-point artefacts like 0.30000000000000004. */
export function round(n: number, digits = 2): number {
  const f = 10 ** digits;
  return Math.round((n + Number.EPSILON) * f) / f;
}

/* -------------------------------- Percentages -------------------------------- */

export type PercentMode = "of" | "is-what-percent" | "change" | "increase" | "decrease";

export function percent(mode: PercentMode, a: number, b: number): CalcResult<number> {
  if (!finite(a, b)) return fail("Enter two numbers.");
  switch (mode) {
    case "of":
      return { ok: true, value: (a / 100) * b };
    case "is-what-percent":
      if (b === 0) return fail("Cannot divide by zero.");
      return { ok: true, value: (a / b) * 100 };
    case "change":
      if (a === 0) return fail("The starting value cannot be zero.");
      return { ok: true, value: ((b - a) / Math.abs(a)) * 100 };
    case "increase":
      return { ok: true, value: a * (1 + b / 100) };
    case "decrease":
      return { ok: true, value: a * (1 - b / 100) };
  }
}

/* ---------------------------------- Discount --------------------------------- */

export interface DiscountResult {
  finalPrice: number;
  saved: number;
  taxAmount: number;
  effectivePercent: number;
}

/** Applies a discount, optionally stacked with a second one, then sales tax. */
export function discount(price: number, percentOff: number, extraPercentOff = 0, taxPercent = 0): CalcResult<DiscountResult> {
  if (!finite(price, percentOff, extraPercentOff, taxPercent)) return fail("Enter valid numbers.");
  if (price < 0) return fail("Price cannot be negative.");
  if ([percentOff, extraPercentOff].some((p) => p < 0 || p > 100)) return fail("Discounts must be between 0 and 100%.");
  if (taxPercent < 0) return fail("Tax cannot be negative.");
  const afterDiscount = price * (1 - percentOff / 100) * (1 - extraPercentOff / 100);
  const taxAmount = afterDiscount * (taxPercent / 100);
  return {
    ok: true,
    value: {
      finalPrice: afterDiscount + taxAmount,
      saved: price - afterDiscount,
      taxAmount,
      effectivePercent: price === 0 ? 0 : ((price - afterDiscount) / price) * 100,
    },
  };
}

/* -------------------------------- Tip & split -------------------------------- */

export interface SplitResult {
  tip: number;
  total: number;
  perPerson: number;
  /** Per-person amount rounded up to `roundTo`, and the extra it adds overall. */
  roundedPerPerson: number;
  roundingExtra: number;
}

export function tipSplit(bill: number, tipPercent: number, people: number, roundTo = 0): CalcResult<SplitResult> {
  if (!finite(bill, tipPercent, people, roundTo)) return fail("Enter valid numbers.");
  if (bill < 0) return fail("The bill cannot be negative.");
  if (tipPercent < 0 || tipPercent > 100) return fail("Tip must be between 0 and 100%.");
  if (!Number.isInteger(people) || people < 1) return fail("Split between at least one person.");
  const tip = bill * (tipPercent / 100);
  const total = bill + tip;
  const perPerson = total / people;
  const roundedPerPerson = roundTo > 0 ? Math.ceil(round(perPerson / roundTo, 6)) * roundTo : perPerson;
  return { ok: true, value: { tip, total, perPerson, roundedPerPerson, roundingExtra: roundedPerPerson * people - total } };
}

/* ----------------------------------- Loans ----------------------------------- */

export interface LoanResult {
  payment: number;
  totalPaid: number;
  totalInterest: number;
  schedule: Array<{ period: number; payment: number; principal: number; interest: number; balance: number }>;
}

/** Fixed-rate amortising loan. `annualRate` in percent, `months` payment count. */
export function loan(principal: number, annualRate: number, months: number): CalcResult<LoanResult> {
  if (!finite(principal, annualRate, months)) return fail("Enter valid numbers.");
  if (principal <= 0) return fail("Loan amount must be greater than zero.");
  if (annualRate < 0 || annualRate > 100) return fail("Interest rate must be between 0 and 100%.");
  if (!Number.isInteger(months) || months < 1 || months > 1200) return fail("Term must be between 1 and 1,200 months.");
  const r = annualRate / 100 / 12;
  const payment = r === 0 ? principal / months : (principal * r) / (1 - (1 + r) ** -months);
  const schedule: LoanResult["schedule"] = [];
  let balance = principal;
  for (let p = 1; p <= months; p++) {
    const interest = balance * r;
    let principalPart = payment - interest;
    if (p === months) principalPart = balance;
    balance = Math.max(0, balance - principalPart);
    schedule.push({ period: p, payment: principalPart + interest, principal: principalPart, interest, balance });
  }
  const totalPaid = schedule.reduce((s, x) => s + x.payment, 0);
  return { ok: true, value: { payment, totalPaid, totalInterest: totalPaid - principal, schedule } };
}

/* ----------------------------------- Dates ----------------------------------- */

const DAY_MS = 86_400_000;

/** Parses "YYYY-MM-DD" as a UTC calendar date (no time-zone drift). */
export function parseDateOnly(s: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s.trim());
  if (!m) return null;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.getUTCMonth() === Number(m[2]) - 1 && d.getUTCDate() === Number(m[3]) ? d : null;
}

export function formatDateOnly(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export interface DateDiff {
  days: number;
  weeks: number;
  remainderDays: number;
  years: number;
  months: number;
  monthDays: number;
  businessDays: number;
  negative: boolean;
}

/** Difference between two calendar dates, with Y/M/D breakdown and Mon–Fri business days. */
export function dateDiff(a: Date, b: Date, includeEnd = false): DateDiff {
  const negative = b.getTime() < a.getTime();
  const [start, end] = negative ? [b, a] : [a, b];
  let days = Math.round((end.getTime() - start.getTime()) / DAY_MS);
  if (includeEnd) days += 1;

  // Whole months first (with end-of-month clamping, so Jan 31 + 1 month = Feb 29),
  // then the remaining days from that anchor.
  let totalMonths = (end.getUTCFullYear() - start.getUTCFullYear()) * 12 + (end.getUTCMonth() - start.getUTCMonth());
  if (addToDate(start, { months: totalMonths }).getTime() > end.getTime()) totalMonths -= 1;
  const anchor = addToDate(start, { months: totalMonths });
  const years = Math.floor(totalMonths / 12);
  const months = totalMonths % 12;
  const monthDays = Math.round((end.getTime() - anchor.getTime()) / DAY_MS) + (includeEnd ? 1 : 0);

  let businessDays = 0;
  const total = days;
  const startDow = start.getUTCDay();
  const fullWeeks = Math.floor(total / 7);
  businessDays = fullWeeks * 5;
  for (let i = 0; i < total % 7; i++) {
    const dow = (startDow + fullWeeks * 7 + i) % 7;
    if (dow !== 0 && dow !== 6) businessDays++;
  }
  return { days, weeks: Math.floor(days / 7), remainderDays: days % 7, years, months, monthDays, businessDays, negative };
}

/** Adds years, months and days to a date; month overflow clamps to the month's last day. */
export function addToDate(d: Date, amount: { years?: number; months?: number; weeks?: number; days?: number }, businessDaysOnly = false): Date {
  const y = d.getUTCFullYear() + (amount.years ?? 0);
  const m = d.getUTCMonth() + (amount.months ?? 0);
  const lastDay = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const out = new Date(Date.UTC(y, m, Math.min(d.getUTCDate(), lastDay)));
  const days = (amount.days ?? 0) + (amount.weeks ?? 0) * 7;
  if (!businessDaysOnly) return new Date(out.getTime() + days * DAY_MS);
  const step = days < 0 ? -1 : 1;
  let left = Math.abs(days);
  let t = out.getTime();
  while (left > 0) {
    t += step * DAY_MS;
    const dow = new Date(t).getUTCDay();
    if (dow !== 0 && dow !== 6) left--;
  }
  return new Date(t);
}

/** Age in completed years/months/days on a given date. */
export function ageOn(birth: Date, on: Date): CalcResult<{ years: number; months: number; days: number; totalDays: number }> {
  if (on.getTime() < birth.getTime()) return fail("The date is before the birth date.");
  const d = dateDiff(birth, on);
  return { ok: true, value: { years: d.years, months: d.months, days: d.monthDays, totalDays: d.days } };
}

/* ------------------------------- Unit conversion ------------------------------ */

export interface UnitDef {
  id: string;
  label: string;
  /** Multiply to convert to the base unit (ignored for temperature). */
  factor: number;
}

export const UNIT_GROUPS: Record<string, { label: string; units: UnitDef[] }> = {
  length: {
    label: "Length",
    units: [
      { id: "mm", label: "Millimetres (mm)", factor: 0.001 },
      { id: "cm", label: "Centimetres (cm)", factor: 0.01 },
      { id: "m", label: "Metres (m)", factor: 1 },
      { id: "km", label: "Kilometres (km)", factor: 1000 },
      { id: "in", label: "Inches (in)", factor: 0.0254 },
      { id: "ft", label: "Feet (ft)", factor: 0.3048 },
      { id: "yd", label: "Yards (yd)", factor: 0.9144 },
      { id: "mi", label: "Miles (mi)", factor: 1609.344 },
      { id: "nmi", label: "Nautical miles", factor: 1852 },
    ],
  },
  mass: {
    label: "Weight",
    units: [
      { id: "mg", label: "Milligrams (mg)", factor: 1e-6 },
      { id: "g", label: "Grams (g)", factor: 0.001 },
      { id: "kg", label: "Kilograms (kg)", factor: 1 },
      { id: "t", label: "Tonnes (t)", factor: 1000 },
      { id: "oz", label: "Ounces (oz)", factor: 0.028349523125 },
      { id: "lb", label: "Pounds (lb)", factor: 0.45359237 },
      { id: "st", label: "Stone (st)", factor: 6.35029318 },
    ],
  },
  temperature: {
    label: "Temperature",
    units: [
      { id: "c", label: "Celsius (°C)", factor: 1 },
      { id: "f", label: "Fahrenheit (°F)", factor: 1 },
      { id: "k", label: "Kelvin (K)", factor: 1 },
    ],
  },
  volume: {
    label: "Volume",
    units: [
      { id: "ml", label: "Millilitres (ml)", factor: 0.001 },
      { id: "l", label: "Litres (l)", factor: 1 },
      { id: "m3", label: "Cubic metres (m³)", factor: 1000 },
      { id: "tsp", label: "US teaspoons", factor: 0.00492892159375 },
      { id: "tbsp", label: "US tablespoons", factor: 0.01478676478125 },
      { id: "cup", label: "US cups", factor: 0.2365882365 },
      { id: "floz", label: "US fluid ounces", factor: 0.0295735295625 },
      { id: "gal", label: "US gallons", factor: 3.785411784 },
      { id: "ukgal", label: "Imperial gallons", factor: 4.54609 },
    ],
  },
  area: {
    label: "Area",
    units: [
      { id: "cm2", label: "Square centimetres", factor: 0.0001 },
      { id: "m2", label: "Square metres", factor: 1 },
      { id: "km2", label: "Square kilometres", factor: 1e6 },
      { id: "ha", label: "Hectares", factor: 10_000 },
      { id: "ft2", label: "Square feet", factor: 0.09290304 },
      { id: "ac", label: "Acres", factor: 4046.8564224 },
      { id: "mi2", label: "Square miles", factor: 2_589_988.110336 },
    ],
  },
  speed: {
    label: "Speed",
    units: [
      { id: "mps", label: "Metres per second", factor: 1 },
      { id: "kph", label: "Kilometres per hour", factor: 1 / 3.6 },
      { id: "mph", label: "Miles per hour", factor: 0.44704 },
      { id: "kn", label: "Knots", factor: 1852 / 3600 },
    ],
  },
  time: {
    label: "Time",
    units: [
      { id: "ms", label: "Milliseconds", factor: 0.001 },
      { id: "s", label: "Seconds", factor: 1 },
      { id: "min", label: "Minutes", factor: 60 },
      { id: "h", label: "Hours", factor: 3600 },
      { id: "d", label: "Days", factor: 86_400 },
      { id: "wk", label: "Weeks", factor: 604_800 },
      { id: "yr", label: "Years (365.25 d)", factor: 31_557_600 },
    ],
  },
  data: {
    label: "Data storage",
    units: [
      { id: "bit", label: "Bits", factor: 1 / 8 },
      { id: "B", label: "Bytes (B)", factor: 1 },
      { id: "KB", label: "Kilobytes (KB, 1000)", factor: 1e3 },
      { id: "MB", label: "Megabytes (MB)", factor: 1e6 },
      { id: "GB", label: "Gigabytes (GB)", factor: 1e9 },
      { id: "TB", label: "Terabytes (TB)", factor: 1e12 },
      { id: "KiB", label: "Kibibytes (KiB, 1024)", factor: 1024 },
      { id: "MiB", label: "Mebibytes (MiB)", factor: 1024 ** 2 },
      { id: "GiB", label: "Gibibytes (GiB)", factor: 1024 ** 3 },
      { id: "TiB", label: "Tebibytes (TiB)", factor: 1024 ** 4 },
    ],
  },
};

function toCelsius(v: number, unit: string): number {
  if (unit === "f") return ((v - 32) * 5) / 9;
  if (unit === "k") return v - 273.15;
  return v;
}

function fromCelsius(c: number, unit: string): number {
  if (unit === "f") return (c * 9) / 5 + 32;
  if (unit === "k") return c + 273.15;
  return c;
}

export function convertUnit(group: string, value: number, from: string, to: string): CalcResult<number> {
  const g = UNIT_GROUPS[group];
  if (!g) return fail("Unknown unit group.");
  if (!Number.isFinite(value)) return fail("Enter a number.");
  const a = g.units.find((u) => u.id === from);
  const b = g.units.find((u) => u.id === to);
  if (!a || !b) return fail("Unknown unit.");
  if (group === "temperature") {
    const c = toCelsius(value, from);
    if (c < -273.15 - 1e-9) return fail("That is below absolute zero.");
    return { ok: true, value: fromCelsius(c, to) };
  }
  return { ok: true, value: (value * a.factor) / b.factor };
}

/** Readable number: up to `significant` significant digits, no exponent for everyday ranges. */
export function formatNumber(n: number, significant = 10): string {
  if (!Number.isFinite(n)) return "—";
  if (n !== 0 && (Math.abs(n) >= 1e15 || Math.abs(n) < 1e-6)) return n.toExponential(6).replace(/\.?0+e/, "e");
  const v = Number(n.toPrecision(significant));
  return v.toLocaleString("en-US", { maximumFractionDigits: 10 });
}

/* --------------------------------- World clock -------------------------------- */

export const WORLD_CITIES: Array<{ city: string; zone: string }> = [
  { city: "Los Angeles", zone: "America/Los_Angeles" },
  { city: "New York", zone: "America/New_York" },
  { city: "São Paulo", zone: "America/Sao_Paulo" },
  { city: "London", zone: "Europe/London" },
  { city: "Berlin", zone: "Europe/Berlin" },
  { city: "Lagos", zone: "Africa/Lagos" },
  { city: "Cairo", zone: "Africa/Cairo" },
  { city: "Istanbul", zone: "Europe/Istanbul" },
  { city: "Dubai", zone: "Asia/Dubai" },
  { city: "Karachi", zone: "Asia/Karachi" },
  { city: "Kolkata", zone: "Asia/Kolkata" },
  { city: "Dhaka", zone: "Asia/Dhaka" },
  { city: "Singapore", zone: "Asia/Singapore" },
  { city: "Shanghai", zone: "Asia/Shanghai" },
  { city: "Tokyo", zone: "Asia/Tokyo" },
  { city: "Sydney", zone: "Australia/Sydney" },
  { city: "Auckland", zone: "Pacific/Auckland" },
  { city: "UTC", zone: "UTC" },
];

/** Offset of a time zone from UTC in minutes at the given instant. */
export function zoneOffsetMinutes(zone: string, at: Date): number {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone: zone, hourCycle: "h23", year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit" }).formatToParts(at);
  const get = (t: string) => Number(parts.find((p) => p.type === t)?.value);
  const asUtc = Date.UTC(get("year"), get("month") - 1, get("day"), get("hour"), get("minute"), get("second"));
  return Math.round((asUtc - Math.floor(at.getTime() / 1000) * 1000) / 60_000);
}

export function formatOffset(minutes: number): string {
  const sign = minutes < 0 ? "−" : "+";
  const m = Math.abs(minutes);
  return `UTC${sign}${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
}

/** Hours between two zones at the given instant (b minus a). */
export function zoneDifferenceHours(a: string, b: string, at: Date): number {
  return (zoneOffsetMinutes(b, at) - zoneOffsetMinutes(a, at)) / 60;
}

/* ----------------------------------- Timers ----------------------------------- */

/** Formats a duration in ms as H:MM:SS(.cs). */
export function formatDuration(ms: number, withCentiseconds = false): string {
  const neg = ms < 0;
  const total = Math.abs(ms);
  const h = Math.floor(total / 3_600_000);
  const m = Math.floor((total % 3_600_000) / 60_000);
  const s = Math.floor((total % 60_000) / 1000);
  const cs = Math.floor((total % 1000) / 10);
  const core = `${h > 0 ? `${h}:${String(m).padStart(2, "0")}` : String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  return `${neg ? "-" : ""}${core}${withCentiseconds ? `.${String(cs).padStart(2, "0")}` : ""}`;
}

export interface PomodoroConfig {
  focus: number;
  shortBreak: number;
  longBreak: number;
  cyclesBeforeLong: number;
}

export type PomodoroPhase = "focus" | "short" | "long";

/** Phase that follows `phase` after `completedFocus` focus sessions. */
export function nextPomodoroPhase(phase: PomodoroPhase, completedFocus: number, cfg: PomodoroConfig): PomodoroPhase {
  if (phase !== "focus") return "focus";
  return completedFocus > 0 && completedFocus % cfg.cyclesBeforeLong === 0 ? "long" : "short";
}

export function phaseMinutes(phase: PomodoroPhase, cfg: PomodoroConfig): number {
  return phase === "focus" ? cfg.focus : phase === "short" ? cfg.shortBreak : cfg.longBreak;
}

/* ---------------------------------- File sizes -------------------------------- */

/** Estimated transfer time in seconds for `bytes` at `mbps` megabits per second. */
export function transferSeconds(bytes: number, mbps: number): CalcResult<number> {
  if (!finite(bytes, mbps) || bytes < 0) return fail("Enter a valid size.");
  if (mbps <= 0) return fail("Speed must be greater than zero.");
  return { ok: true, value: (bytes * 8) / (mbps * 1e6) };
}
