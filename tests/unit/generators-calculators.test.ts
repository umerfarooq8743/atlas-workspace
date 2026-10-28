import { describe, expect, it } from "vitest";
import {
  CHARSETS,
  entropyBits,
  generatePassphrase,
  generatePassword,
  idsForOnePercentCollision,
  nanoid,
  passwordAlphabet,
  pickRandom,
  randomIndex,
  randomIntegers,
  shuffle,
  strengthLabel,
  ulid,
  ulidTimestamp,
  type RandomBytes,
} from "@/features/tools/transformations/generators";
import {
  addToDate,
  ageOn,
  convertUnit,
  dateDiff,
  discount,
  formatDateOnly,
  formatDuration,
  formatNumber,
  formatOffset,
  loan,
  nextPomodoroPhase,
  parseDateOnly,
  percent,
  phaseMinutes,
  round,
  tipSplit,
  transferSeconds,
  zoneDifferenceHours,
  zoneOffsetMinutes,
} from "@/features/tools/transformations/calculators";

/** Deterministic byte source cycling through a fixed sequence. */
function seqBytes(values: number[]): RandomBytes {
  let i = 0;
  return (n) => Uint8Array.from({ length: n }, () => values[i++ % values.length]!);
}

const d = (s: string) => parseDateOnly(s)!;

describe("randomIndex", () => {
  it("returns values in range and rejects biased samples", () => {
    // 0xFFFFFFFF is above the largest multiple of 3 below 2^32, so it must be rejected.
    const bytes = seqBytes([0xff, 0xff, 0xff, 0xff, 0, 0, 0, 5]);
    expect(randomIndex(3, bytes)).toBe(5 % 3);
  });
  it("handles max = 1 and validates input", () => {
    expect(randomIndex(1)).toBe(0);
    expect(() => randomIndex(0)).toThrow();
    expect(() => randomIndex(2.5)).toThrow();
  });
  it("is roughly uniform with the real CSPRNG", () => {
    const counts = [0, 0, 0, 0];
    for (let i = 0; i < 4000; i++) counts[randomIndex(4)]!++;
    counts.forEach((c) => expect(c).toBeGreaterThan(800));
  });
});

describe("passwords", () => {
  const all = { lower: true, upper: true, digits: true, symbols: true, excludeAmbiguous: false };
  it("contains every selected character set and has the right length", () => {
    for (let i = 0; i < 50; i++) {
      const pw = generatePassword({ ...all, length: 12 });
      expect(pw).toHaveLength(12);
      expect(pw).toMatch(/[a-z]/);
      expect(pw).toMatch(/[A-Z]/);
      expect(pw).toMatch(/\d/);
      expect([...pw].some((c) => CHARSETS.symbols.includes(c))).toBe(true);
    }
  });
  it("only uses selected sets and can exclude look-alikes", () => {
    const pw = generatePassword({ lower: false, upper: false, digits: true, symbols: false, excludeAmbiguous: true, length: 200 });
    expect(pw).toMatch(/^[2-9]+$/);
  });
  it("validates options", () => {
    expect(() => generatePassword({ lower: false, upper: false, digits: false, symbols: false, excludeAmbiguous: false, length: 10 })).toThrow(/at least one/);
    expect(() => generatePassword({ ...all, length: 3 })).toThrow(/at least 4/);
    expect(() => generatePassword({ ...all, length: 2000 })).toThrow(/1024/);
  });
  it("computes alphabet, entropy and strength", () => {
    expect(passwordAlphabet(all).join("").length).toBe(26 + 26 + 10 + CHARSETS.symbols.length);
    expect(entropyBits(10, 2)).toBe(10);
    expect(entropyBits(0, 64)).toBe(0);
    expect(entropyBits(5, 1)).toBe(0);
    expect(strengthLabel(20).score).toBe(0);
    expect(strengthLabel(30).score).toBe(1);
    expect(strengthLabel(50).score).toBe(2);
    expect(strengthLabel(100).score).toBe(3);
    expect(strengthLabel(128).score).toBe(4);
  });
  it("creates passphrases", () => {
    const p = generatePassphrase(4, "-", true);
    const words = p.split("-");
    expect(words).toHaveLength(4);
    words.forEach((w) => expect(w).toMatch(/^[A-Z][a-z]+$/));
    expect(generatePassphrase(3, " ", false)).toMatch(/^[a-z]+ [a-z]+ [a-z]+$/);
    expect(() => generatePassphrase(1, "-", false)).toThrow();
  });
});

describe("ULID and Nano ID", () => {
  it("encodes the timestamp and round-trips it", () => {
    const t = 1_700_000_000_000;
    const id = ulid(t, seqBytes([7]));
    expect(id).toHaveLength(26);
    expect(id).toMatch(/^[0-9A-HJKMNP-TV-Z]{26}$/);
    expect(ulidTimestamp(id)).toBe(t);
    expect(ulidTimestamp(id.toLowerCase())).toBe(t);
  });
  it("sorts lexicographically by time", () => {
    expect(ulid(1000) < ulid(2000)).toBe(true);
  });
  it("rejects invalid ULIDs and timestamps", () => {
    expect(ulidTimestamp("not-a-ulid")).toBeNull();
    expect(ulidTimestamp("8ZZZZZZZZZZZZZZZZZZZZZZZZZ")).toBeNull();
    expect(() => ulid(-1)).toThrow();
  });
  it("generates Nano IDs from the alphabet", () => {
    expect(nanoid(21)).toHaveLength(21);
    expect(nanoid(30, "ab")).toMatch(/^[ab]{30}$/);
    expect(() => nanoid(1)).toThrow();
    expect(() => nanoid(10, "aaaa")).toThrow(/two distinct/);
  });
  it("estimates collision bounds that grow with size", () => {
    expect(idsForOnePercentCollision(21, 64)).toBeGreaterThan(idsForOnePercentCollision(10, 64));
  });
});

describe("random numbers and picks", () => {
  it("respects range, uniqueness and sorting", () => {
    const list = randomIntegers({ min: 1, max: 10, count: 10, unique: true, sort: true });
    expect(list).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    const many = randomIntegers({ min: -5, max: 5, count: 200, unique: false, sort: false });
    many.forEach((n) => expect(n >= -5 && n <= 5).toBe(true));
  });
  it("validates input", () => {
    expect(() => randomIntegers({ min: 5, max: 1, count: 1, unique: false, sort: false })).toThrow(/less than/);
    expect(() => randomIntegers({ min: 1, max: 3, count: 4, unique: true, sort: false })).toThrow(/Only 3/);
    expect(() => randomIntegers({ min: 1, max: 3, count: 0, unique: false, sort: false })).toThrow();
    expect(() => randomIntegers({ min: 1.5, max: 3, count: 1, unique: false, sort: false })).toThrow(/whole/);
  });
  it("picks distinct items and shuffles without losing any", () => {
    const items = ["a", "b", "c", "d", "e"];
    const picked = pickRandom(items, 3);
    expect(new Set(picked).size).toBe(3);
    picked.forEach((p) => expect(items).toContain(p));
    expect(pickRandom(items, 10)).toHaveLength(5);
    expect(shuffle(items).sort()).toEqual(items);
    expect(items).toEqual(["a", "b", "c", "d", "e"]);
  });
});

describe("percentages, discounts and tips", () => {
  it("computes every percentage mode", () => {
    expect(percent("of", 15, 200)).toEqual({ ok: true, value: 30 });
    expect(percent("is-what-percent", 30, 200)).toEqual({ ok: true, value: 15 });
    expect(percent("change", 80, 100)).toEqual({ ok: true, value: 25 });
    expect(percent("change", -50, -25)).toEqual({ ok: true, value: 50 });
    expect(percent("increase", 200, 10)).toEqual({ ok: true, value: 220.00000000000003 });
    expect(round((percent("decrease", 200, 10) as { value: number }).value)).toBe(180);
    expect(percent("is-what-percent", 1, 0).ok).toBe(false);
    expect(percent("change", 0, 5).ok).toBe(false);
    expect(percent("of", Number.NaN, 5).ok).toBe(false);
  });
  it("stacks discounts multiplicatively and adds tax", () => {
    const r = discount(100, 20, 10, 5);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(round(r.value.finalPrice)).toBe(75.6);
    expect(round(r.value.saved)).toBe(28);
    expect(round(r.value.taxAmount)).toBe(3.6);
    expect(round(r.value.effectivePercent)).toBe(28);
    expect(discount(-1, 10).ok).toBe(false);
    expect(discount(10, 101).ok).toBe(false);
    expect(discount(10, 10, 0, -1).ok).toBe(false);
    expect(discount(0, 50)).toMatchObject({ ok: true, value: { effectivePercent: 0 } });
  });
  it("splits a bill and rounds shares up", () => {
    const r = tipSplit(100, 15, 3, 1);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.value.total).toBe(115);
    expect(round(r.value.perPerson)).toBe(38.33);
    expect(r.value.roundedPerPerson).toBe(39);
    expect(round(r.value.roundingExtra)).toBe(2);
    const exact = tipSplit(90, 0, 3, 1);
    expect(exact.ok && exact.value.roundedPerPerson).toBe(30);
    expect(tipSplit(10, 10, 0).ok).toBe(false);
    expect(tipSplit(10, 10, 1.5).ok).toBe(false);
    expect(tipSplit(-1, 10, 2).ok).toBe(false);
  });
});

describe("loans", () => {
  it("matches the standard amortisation formula", () => {
    const r = loan(10_000, 6, 12);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(round(r.value.payment)).toBe(860.66);
    expect(r.value.schedule).toHaveLength(12);
    expect(r.value.schedule.at(-1)!.balance).toBe(0);
    expect(round(r.value.totalInterest)).toBe(327.97);
    const principalSum = r.value.schedule.reduce((s, p) => s + p.principal, 0);
    expect(round(principalSum)).toBe(10_000);
  });
  it("handles zero interest and invalid input", () => {
    const r = loan(1200, 0, 12);
    expect(r.ok && r.value.payment).toBe(100);
    expect(r.ok && r.value.totalInterest).toBe(0);
    expect(loan(0, 5, 12).ok).toBe(false);
    expect(loan(100, -1, 12).ok).toBe(false);
    expect(loan(100, 5, 0).ok).toBe(false);
    expect(loan(100, 5, 1.5).ok).toBe(false);
  });
});

describe("dates", () => {
  it("parses calendar dates strictly", () => {
    expect(formatDateOnly(d("2024-02-29"))).toBe("2024-02-29");
    expect(parseDateOnly("2023-02-29")).toBeNull();
    expect(parseDateOnly("2024-13-01")).toBeNull();
    expect(parseDateOnly("yesterday")).toBeNull();
  });
  it("computes differences with Y/M/D and business days", () => {
    const r = dateDiff(d("2024-01-01"), d("2024-03-15"));
    expect(r.days).toBe(74);
    expect([r.years, r.months, r.monthDays]).toEqual([0, 2, 14]);
    expect(r.weeks).toBe(10);
    expect(r.remainderDays).toBe(4);
    // Mon 2024-01-01 → Mon 2024-01-08: five weekdays.
    expect(dateDiff(d("2024-01-01"), d("2024-01-08")).businessDays).toBe(5);
    expect(dateDiff(d("2024-01-06"), d("2024-01-08")).businessDays).toBe(0);
    expect(dateDiff(d("2024-01-01"), d("2024-01-01"), true).days).toBe(1);
    const neg = dateDiff(d("2024-03-01"), d("2024-02-01"));
    expect(neg.negative).toBe(true);
    expect(neg.days).toBe(29);
  });
  it("borrows days across month ends", () => {
    const r = dateDiff(d("2024-01-31"), d("2024-03-01"));
    expect([r.months, r.monthDays]).toEqual([1, 1]);
  });
  it("adds time with month clamping and business days", () => {
    expect(formatDateOnly(addToDate(d("2024-01-31"), { months: 1 }))).toBe("2024-02-29");
    expect(formatDateOnly(addToDate(d("2024-01-01"), { years: 1, days: -1 }))).toBe("2024-12-31");
    expect(formatDateOnly(addToDate(d("2024-01-05"), { days: 1 }, true))).toBe("2024-01-08");
    expect(formatDateOnly(addToDate(d("2024-01-08"), { days: -1 }, true))).toBe("2024-01-05");
    expect(formatDateOnly(addToDate(d("2024-01-01"), { weeks: 2 }))).toBe("2024-01-15");
  });
  it("calculates age", () => {
    const r = ageOn(d("1990-06-15"), d("2024-06-14"));
    expect(r.ok && r.value.years).toBe(33);
    const r2 = ageOn(d("1990-06-15"), d("2024-06-15"));
    expect(r2.ok && r2.value.years).toBe(34);
    expect(ageOn(d("2024-01-02"), d("2024-01-01")).ok).toBe(false);
  });
});

describe("units", () => {
  it("converts linear units", () => {
    expect(convertUnit("length", 1, "mi", "km")).toEqual({ ok: true, value: 1.609344 });
    expect(round((convertUnit("mass", 1, "kg", "lb") as { value: number }).value, 4)).toBe(2.2046);
    expect(convertUnit("data", 1, "GiB", "MiB")).toEqual({ ok: true, value: 1024 });
    expect(convertUnit("data", 1, "GB", "MB")).toEqual({ ok: true, value: 1000 });
    expect(convertUnit("data", 8, "bit", "B")).toEqual({ ok: true, value: 1 });
  });
  it("converts temperature with offsets", () => {
    expect(convertUnit("temperature", 100, "c", "f")).toEqual({ ok: true, value: 212 });
    expect(round((convertUnit("temperature", 32, "f", "c") as { value: number }).value)).toBe(0);
    expect(round((convertUnit("temperature", 0, "k", "c") as { value: number }).value, 2)).toBe(-273.15);
    expect(convertUnit("temperature", -300, "c", "k").ok).toBe(false);
  });
  it("rejects unknown units and groups", () => {
    expect(convertUnit("length", 1, "parsec", "m").ok).toBe(false);
    expect(convertUnit("nope", 1, "m", "m").ok).toBe(false);
    expect(convertUnit("length", Number.NaN, "m", "km").ok).toBe(false);
  });
  it("formats numbers readably", () => {
    expect(formatNumber(1234.5)).toBe("1,234.5");
    expect(formatNumber(0.1 + 0.2)).toBe("0.3");
    expect(formatNumber(1e20)).toMatch(/e\+20$/);
    expect(formatNumber(Number.POSITIVE_INFINITY)).toBe("—");
  });
  it("estimates transfer time", () => {
    expect(transferSeconds(1_000_000, 8)).toEqual({ ok: true, value: 1 });
    expect(transferSeconds(1, 0).ok).toBe(false);
  });
});

describe("time zones and timers", () => {
  it("computes offsets independent of the machine's zone", () => {
    const winter = new Date(Date.UTC(2024, 0, 15, 12));
    const summer = new Date(Date.UTC(2024, 6, 15, 12));
    expect(zoneOffsetMinutes("UTC", winter)).toBe(0);
    expect(zoneOffsetMinutes("Asia/Karachi", winter)).toBe(300);
    expect(zoneOffsetMinutes("Asia/Kolkata", winter)).toBe(330);
    expect(zoneOffsetMinutes("America/New_York", winter)).toBe(-300);
    expect(zoneOffsetMinutes("America/New_York", summer)).toBe(-240);
    expect(zoneDifferenceHours("Europe/London", "Asia/Tokyo", winter)).toBe(9);
    expect(formatOffset(330)).toBe("UTC+05:30");
    expect(formatOffset(-300)).toBe("UTC−05:00");
  });
  it("formats durations", () => {
    expect(formatDuration(0)).toBe("00:00");
    expect(formatDuration(65_000)).toBe("01:05");
    expect(formatDuration(3_725_000)).toBe("1:02:05");
    expect(formatDuration(1234, true)).toBe("00:01.23");
    expect(formatDuration(-5000)).toBe("-00:05");
  });
  it("cycles Pomodoro phases", () => {
    const cfg = { focus: 25, shortBreak: 5, longBreak: 15, cyclesBeforeLong: 4 };
    expect(nextPomodoroPhase("focus", 1, cfg)).toBe("short");
    expect(nextPomodoroPhase("focus", 4, cfg)).toBe("long");
    expect(nextPomodoroPhase("short", 1, cfg)).toBe("focus");
    expect(nextPomodoroPhase("long", 4, cfg)).toBe("focus");
    expect(phaseMinutes("long", cfg)).toBe(15);
    expect(phaseMinutes("short", cfg)).toBe(5);
    expect(phaseMinutes("focus", cfg)).toBe(25);
  });
});
