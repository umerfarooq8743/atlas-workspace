/*
 * Parsers and converters for developer and text tools. All pure functions,
 * no network access and no code execution.
 */

/* ------------------------------ JSON → TypeScript ----------------------------- */

type Json = string | number | boolean | null | Json[] | { [k: string]: Json };

export interface JsonToTsOptions {
  rootName: string;
  useType: boolean;
  optionalNulls: boolean;
  readonly: boolean;
}

const IDENT = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

function pascal(name: string): string {
  const cleaned = name
    .replace(/[^A-Za-z0-9]+/g, " ")
    .trim()
    .split(/\s+/)
    .map((w) => w[0]!.toUpperCase() + w.slice(1))
    .join("");
  const base = cleaned || "Item";
  return /^[0-9]/.test(base) ? `T${base}` : base;
}

function singular(name: string): string {
  if (/ies$/i.test(name)) return name.slice(0, -3) + "y";
  if (/(s|x|z|ch|sh)es$/i.test(name)) return name.slice(0, -2);
  if (/s$/i.test(name) && !/ss$/i.test(name)) return name.slice(0, -1);
  return `${name}Item`;
}

/**
 * Infers TypeScript declarations from a JSON sample. Arrays of objects are
 * merged so keys missing from some elements become optional.
 */
export function jsonToTypeScript(text: string, o: JsonToTsOptions): { output: string; error?: string } {
  let value: Json;
  try {
    value = JSON.parse(text) as Json;
  } catch (e) {
    return { output: "", error: e instanceof Error ? e.message : "Invalid JSON" };
  }
  const decls: string[] = [];
  const used = new Set<string>();
  const ro = o.readonly ? "readonly " : "";

  const uniqueName = (base: string) => {
    let name = pascal(base);
    let i = 2;
    while (used.has(name)) name = `${pascal(base)}${i++}`;
    used.add(name);
    return name;
  };

  const typeOf = (v: Json, nameHint: string): string => {
    if (v === null) return "null";
    if (Array.isArray(v)) return arrayType(v, nameHint);
    switch (typeof v) {
      case "string":
        return "string";
      case "number":
        return "number";
      case "boolean":
        return "boolean";
      default:
        return objectType([v], nameHint);
    }
  };

  const arrayType = (arr: Json[], nameHint: string): string => {
    if (arr.length === 0) return "unknown[]";
    const objects = arr.filter((x): x is { [k: string]: Json } => x !== null && typeof x === "object" && !Array.isArray(x));
    const others = arr.filter((x) => !(x !== null && typeof x === "object" && !Array.isArray(x)));
    const types = new Set(others.map((x) => typeOf(x, singular(nameHint))));
    if (objects.length) types.add(objectType(objects, singular(nameHint)));
    const inner = [...types].join(" | ");
    return types.size > 1 ? `Array<${inner}>` : `${inner}[]`;
  };

  const objectType = (samples: Array<{ [k: string]: Json }>, nameHint: string): string => {
    const name = uniqueName(nameHint);
    const keys = [...new Set(samples.flatMap((s) => Object.keys(s)))];
    const lines = keys.map((k) => {
      const present = samples.filter((s) => k in s);
      const types = new Set<string>();
      let sawNull = false;
      const nested = present.map((s) => s[k]!).filter((v) => v !== null && typeof v === "object" && !Array.isArray(v)) as Array<{ [k: string]: Json }>;
      for (const s of present) {
        const v = s[k]!;
        if (v === null) {
          sawNull = true;
          continue;
        }
        if (typeof v === "object" && !Array.isArray(v)) continue;
        types.add(typeOf(v, k));
      }
      if (nested.length) types.add(objectType(nested, k));
      if (sawNull && !o.optionalNulls) types.add("null");
      if (types.size === 0) types.add(sawNull ? "null" : "unknown");
      const optional = present.length < samples.length || (sawNull && o.optionalNulls);
      const key = IDENT.test(k) ? k : JSON.stringify(k);
      return `  ${ro}${key}${optional ? "?" : ""}: ${[...types].join(" | ")};`;
    });
    const body = lines.length ? `{\n${lines.join("\n")}\n}` : "Record<string, unknown>";
    decls.push(o.useType ? `export type ${name} = ${body};` : lines.length ? `export interface ${name} ${body}` : `export type ${name} = ${body};`);
    return name;
  };

  const root = o.rootName.trim() || "Root";
  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    objectType([value], root);
  } else {
    const t = typeOf(value, root);
    decls.push(`export type ${uniqueName(root)} = ${t};`);
  }
  // Nested declarations are pushed before their parents; show the root first.
  return { output: decls.reverse().join("\n\n") + "\n" };
}

/* ----------------------------------- Cron ------------------------------------ */

export interface CronField {
  name: string;
  min: number;
  max: number;
  values: number[];
  any: boolean;
}

const MONTHS = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
const DAYS = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
const MONTH_NAMES = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const DAY_NAMES = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const MACROS: Record<string, string> = {
  "@yearly": "0 0 1 1 *",
  "@annually": "0 0 1 1 *",
  "@monthly": "0 0 1 * *",
  "@weekly": "0 0 * * 0",
  "@daily": "0 0 * * *",
  "@midnight": "0 0 * * *",
  "@hourly": "0 * * * *",
};

function parseCronField(raw: string, name: string, min: number, max: number, names?: string[]): CronField {
  const values = new Set<number>();
  const toNum = (s: string) => {
    const upper = s.toUpperCase();
    const idx = names?.indexOf(upper) ?? -1;
    if (idx >= 0) return idx + (name === "month" ? 1 : 0);
    if (!/^\d+$/.test(s)) throw new Error(`Invalid value "${s}" in ${name}`);
    let n = Number(s);
    if (name === "day of week" && n === 7) n = 0;
    if (n < min || n > max) throw new Error(`${name} value ${s} is outside ${min}–${max}`);
    return n;
  };
  for (const part of raw.split(",")) {
    if (!part) throw new Error(`Empty list item in ${name}`);
    const [rangePart, stepPart] = part.split("/");
    if (stepPart !== undefined && !/^\d+$/.test(stepPart)) throw new Error(`Invalid step "${stepPart}" in ${name}`);
    const step = stepPart === undefined ? 1 : Number(stepPart);
    if (step < 1) throw new Error(`Step must be at least 1 in ${name}`);
    let start: number;
    let end: number;
    if (rangePart === "*" || rangePart === "?") {
      start = min;
      end = name === "day of week" ? 6 : max;
    } else if (rangePart!.includes("-")) {
      const [a, b] = rangePart!.split("-");
      start = toNum(a!);
      end = toNum(b!);
      if (end < start) throw new Error(`Range ${rangePart} in ${name} goes backwards`);
    } else {
      start = toNum(rangePart!);
      end = stepPart === undefined ? start : name === "day of week" ? 6 : max;
    }
    for (let v = start; v <= end; v += step) values.add(v);
  }
  const sorted = [...values].sort((a, b) => a - b);
  return { name, min, max, values: sorted, any: raw === "*" || raw === "?" };
}

export interface CronSchedule {
  expression: string;
  minute: CronField;
  hour: CronField;
  dayOfMonth: CronField;
  month: CronField;
  dayOfWeek: CronField;
}

export function parseCron(expression: string): CronSchedule {
  const trimmed = expression.trim();
  const expanded = MACROS[trimmed.toLowerCase()] ?? trimmed;
  const parts = expanded.split(/\s+/).filter(Boolean);
  if (parts.length !== 5) throw new Error(`Expected 5 fields (minute hour day-of-month month day-of-week), got ${parts.length}.`);
  return {
    expression: expanded,
    minute: parseCronField(parts[0]!, "minute", 0, 59),
    hour: parseCronField(parts[1]!, "hour", 0, 23),
    dayOfMonth: parseCronField(parts[2]!, "day of month", 1, 31),
    month: parseCronField(parts[3]!, "month", 1, 12, MONTHS),
    dayOfWeek: parseCronField(parts[4]!, "day of week", 0, 7, DAYS),
  };
}

function cronMatchesDay(s: CronSchedule, d: Date): boolean {
  const dom = s.dayOfMonth.values.includes(d.getDate());
  const dow = s.dayOfWeek.values.includes(d.getDay());
  // Standard cron: if both day fields are restricted, either may match.
  if (!s.dayOfMonth.any && !s.dayOfWeek.any) return dom || dow;
  if (!s.dayOfMonth.any) return dom;
  if (!s.dayOfWeek.any) return dow;
  return true;
}

/** Next `count` run times after `from` (local time), searching up to ~5 years. */
export function nextCronRuns(s: CronSchedule, from: Date, count = 5): Date[] {
  const out: Date[] = [];
  const d = new Date(from.getTime());
  d.setSeconds(0, 0);
  d.setMinutes(d.getMinutes() + 1);
  const limit = from.getTime() + 5 * 366 * 24 * 3600 * 1000;
  while (out.length < count && d.getTime() <= limit) {
    if (!s.month.values.includes(d.getMonth() + 1)) {
      d.setMonth(d.getMonth() + 1, 1);
      d.setHours(0, 0, 0, 0);
      continue;
    }
    if (!cronMatchesDay(s, d)) {
      d.setDate(d.getDate() + 1);
      d.setHours(0, 0, 0, 0);
      continue;
    }
    if (!s.hour.values.includes(d.getHours())) {
      d.setHours(d.getHours() + 1, 0, 0, 0);
      continue;
    }
    if (!s.minute.values.includes(d.getMinutes())) {
      d.setMinutes(d.getMinutes() + 1, 0, 0);
      continue;
    }
    out.push(new Date(d.getTime()));
    d.setMinutes(d.getMinutes() + 1, 0, 0);
  }
  return out;
}

const pad2 = (n: number) => String(n).padStart(2, "0");

function listWords(values: string[]): string {
  if (values.length <= 1) return values.join("");
  return `${values.slice(0, -1).join(", ")} and ${values[values.length - 1]}`;
}

/** Plain-English description of a cron schedule. */
export function describeCron(s: CronSchedule): string {
  const parts: string[] = [];
  const { minute, hour } = s;
  if (minute.any && hour.any) parts.push("Every minute");
  else if (hour.any && minute.values.length === 1) parts.push(`At minute ${minute.values[0]} of every hour`);
  else if (minute.values.length === 1 && hour.values.length <= 6 && !hour.any) parts.push(`At ${listWords(hour.values.map((h) => `${pad2(h)}:${pad2(minute.values[0]!)}`))}`);
  else {
    const m = minute.any ? "every minute" : stepPhrase(minute, "minute") ?? `at minute ${listWords(minute.values.map(String))}`;
    const h = hour.any ? "of every hour" : stepPhrase(hour, "hour") ? `during ${stepPhrase(hour, "hour")}` : `past hour ${listWords(hour.values.map(String))}`;
    parts.push(`${m[0]!.toUpperCase()}${m.slice(1)} ${h}`);
  }
  if (!s.dayOfMonth.any) parts.push(`on day ${listWords(s.dayOfMonth.values.map(String))} of the month`);
  if (!s.dayOfWeek.any) parts.push(`${s.dayOfMonth.any ? "on" : "or on"} ${listWords(s.dayOfWeek.values.map((d) => DAY_NAMES[d]!))}`);
  if (!s.month.any) parts.push(`in ${listWords(s.month.values.map((m) => MONTH_NAMES[m - 1]!))}`);
  return `${parts.join(", ")}.`;
}

function stepPhrase(f: CronField, unit: string): string | null {
  const v = f.values;
  if (v.length < 2) return null;
  const step = v[1]! - v[0]!;
  const regular = v.every((x, i) => i === 0 || x - v[i - 1]! === step);
  if (!regular || v[0] !== f.min) return null;
  if (step === 1) return null;
  return `every ${step} ${unit}s`;
}

/* ---------------------------------- SemVer ----------------------------------- */

export interface SemVer {
  major: number;
  minor: number;
  patch: number;
  prerelease: Array<string | number>;
  build: string[];
  raw: string;
}

const SEMVER_RE = /^v?(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)(?:-((?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*)(?:\.(?:0|[1-9]\d*|\d*[a-zA-Z-][0-9a-zA-Z-]*))*))?(?:\+([0-9a-zA-Z-]+(?:\.[0-9a-zA-Z-]+)*))?$/;

export function parseSemver(input: string): SemVer | null {
  const m = SEMVER_RE.exec(input.trim());
  if (!m) return null;
  return {
    major: Number(m[1]),
    minor: Number(m[2]),
    patch: Number(m[3]),
    prerelease: m[4] ? m[4].split(".").map((p) => (/^\d+$/.test(p) ? Number(p) : p)) : [],
    build: m[5] ? m[5].split(".") : [],
    raw: input.trim(),
  };
}

/** Compares two versions per SemVer 2.0.0 precedence (build metadata ignored). */
export function compareSemver(a: SemVer, b: SemVer): -1 | 0 | 1 {
  for (const k of ["major", "minor", "patch"] as const) {
    if (a[k] !== b[k]) return a[k] > b[k] ? 1 : -1;
  }
  if (!a.prerelease.length && !b.prerelease.length) return 0;
  if (!a.prerelease.length) return 1;
  if (!b.prerelease.length) return -1;
  const n = Math.max(a.prerelease.length, b.prerelease.length);
  for (let i = 0; i < n; i++) {
    const x = a.prerelease[i];
    const y = b.prerelease[i];
    if (x === undefined) return -1;
    if (y === undefined) return 1;
    if (x === y) continue;
    if (typeof x === "number" && typeof y === "number") return x > y ? 1 : -1;
    if (typeof x === "number") return -1;
    if (typeof y === "number") return 1;
    return x > y ? 1 : -1;
  }
  return 0;
}

export function semverDiff(a: SemVer, b: SemVer): "major" | "minor" | "patch" | "prerelease" | "none" {
  if (a.major !== b.major) return "major";
  if (a.minor !== b.minor) return "minor";
  if (a.patch !== b.patch) return "patch";
  return compareSemver(a, b) === 0 ? "none" : "prerelease";
}

/** Whether `v` satisfies a simple range: exact, ^, ~, >, >=, <, <=, x-ranges, or space-separated AND. */
export function satisfies(v: SemVer, range: string): boolean {
  const clauses = range.trim().split(/\s+/).filter(Boolean);
  if (clauses.length === 0 || range.trim() === "*") return true;
  return clauses.every((c) => satisfiesOne(v, c));
}

function satisfiesOne(v: SemVer, clause: string): boolean {
  const m = /^(\^|~|>=|<=|>|<|=)?(.+)$/.exec(clause);
  if (!m) return false;
  const op = m[1] ?? "=";
  const xr = /^v?(\d+|x|\*)(?:\.(\d+|x|\*))?(?:\.(\d+|x|\*))?$/i.exec(m[2]!);
  const full = parseSemver(m[2]!);
  if (!full && xr && op === "=") {
    const [, ma, mi, pa] = xr;
    const isX = (s?: string) => s === undefined || /^(x|\*)$/i.test(s);
    if (!isX(ma) && Number(ma) !== v.major) return false;
    if (!isX(mi) && Number(mi) !== v.minor) return false;
    if (!isX(pa) && Number(pa) !== v.patch) return false;
    return v.prerelease.length === 0;
  }
  const target = full ?? (xr ? parseSemver(`${xr[1]}.${xr[2] ?? 0}.${xr[3] ?? 0}`.replace(/[x*]/gi, "0")) : null);
  if (!target) return false;
  const cmp = compareSemver(v, target);
  switch (op) {
    case "=":
      return cmp === 0;
    case ">":
      return cmp > 0;
    case ">=":
      return cmp >= 0;
    case "<":
      return cmp < 0;
    case "<=":
      return cmp <= 0;
    case "~":
      return cmp >= 0 && v.major === target.major && v.minor === target.minor;
    case "^":
      if (cmp < 0) return false;
      if (target.major > 0) return v.major === target.major;
      if (target.minor > 0) return v.major === 0 && v.minor === target.minor;
      return v.major === 0 && v.minor === 0 && v.patch === target.patch;
    default:
      return false;
  }
}

/* -------------------------------- HTTP headers ------------------------------- */

export interface HeaderEntry {
  name: string;
  value: string;
  known?: string;
  warning?: string;
}

const HEADER_INFO: Record<string, string> = {
  "content-type": "Media type of the body.",
  "content-length": "Body size in bytes.",
  "content-encoding": "Compression applied to the body.",
  "cache-control": "Caching directives for browsers and proxies.",
  etag: "Version identifier used for conditional requests.",
  "last-modified": "When the resource last changed.",
  "set-cookie": "Sets a cookie in the client.",
  cookie: "Cookies sent by the client.",
  authorization: "Credentials for the request.",
  "strict-transport-security": "Forces HTTPS for future visits (HSTS).",
  "content-security-policy": "Restricts which resources the page may load.",
  "x-content-type-options": "nosniff prevents MIME-type sniffing.",
  "x-frame-options": "Controls whether the page can be framed.",
  "referrer-policy": "How much referrer information is sent.",
  "permissions-policy": "Enables or disables browser features.",
  "access-control-allow-origin": "CORS: which origins may read the response.",
  "access-control-allow-methods": "CORS: allowed methods for preflighted requests.",
  "access-control-allow-headers": "CORS: allowed request headers.",
  location: "Redirect target.",
  vary: "Request headers that change the response (caching).",
  "user-agent": "Client software identifier.",
  accept: "Media types the client accepts.",
  "accept-encoding": "Compression formats the client accepts.",
  "accept-language": "Preferred languages.",
  host: "Target host of the request.",
  origin: "Origin that initiated the request.",
  server: "Server software (often best hidden).",
  "x-powered-by": "Framework disclosure (usually best removed).",
  age: "Seconds the response has been in a proxy cache.",
  expires: "Legacy expiry date for caching.",
};

export const RECOMMENDED_SECURITY_HEADERS = ["strict-transport-security", "content-security-policy", "x-content-type-options", "referrer-policy", "x-frame-options", "permissions-policy"];

export interface ParsedHeaders {
  startLine?: string;
  headers: HeaderEntry[];
  errors: string[];
  missingSecurity: string[];
}

/** Parses raw HTTP headers (optionally with a request/status line) pasted by the user. */
export function parseHttpHeaders(raw: string): ParsedHeaders {
  const lines = raw.replace(/\r\n?/g, "\n").split("\n");
  const headers: HeaderEntry[] = [];
  const errors: string[] = [];
  let startLine: string | undefined;
  lines.forEach((line, i) => {
    if (!line.trim()) return;
    if (i === 0 && /^(HTTP\/\d(\.\d)?\s+\d{3}|[A-Z]+\s+\S+\s+HTTP\/\d)/.test(line.trim())) {
      startLine = line.trim();
      return;
    }
    if (/^[ \t]/.test(line) && headers.length) {
      headers[headers.length - 1]!.value += ` ${line.trim()}`;
      return;
    }
    const idx = line.indexOf(":");
    if (idx <= 0) {
      errors.push(`Line ${i + 1}: missing "name: value" separator`);
      return;
    }
    const name = line.slice(0, idx).trim();
    if (!/^[!#$%&'*+.^_`|~0-9A-Za-z-]+$/.test(name)) {
      errors.push(`Line ${i + 1}: "${name}" is not a valid header name`);
      return;
    }
    const value = line.slice(idx + 1).trim();
    const key = name.toLowerCase();
    const entry: HeaderEntry = { name, value, known: HEADER_INFO[key] };
    if (key === "x-powered-by" || key === "server") entry.warning = "Reveals implementation details.";
    if (key === "access-control-allow-origin" && value === "*") entry.warning = "Any origin can read this response.";
    if (key === "set-cookie" && !/;\s*secure/i.test(value)) entry.warning = "Cookie lacks the Secure attribute.";
    if (key === "set-cookie" && !/;\s*httponly/i.test(value)) entry.warning = (entry.warning ? `${entry.warning} ` : "") + "Cookie lacks HttpOnly.";
    headers.push(entry);
  });
  const isResponse = startLine?.startsWith("HTTP/") ?? headers.some((h) => /^(server|set-cookie|cache-control|content-type)$/i.test(h.name));
  const present = new Set(headers.map((h) => h.name.toLowerCase()));
  const missingSecurity = isResponse ? RECOMMENDED_SECURITY_HEADERS.filter((h) => !present.has(h)) : [];
  return { startLine, headers, errors, missingSecurity };
}

/* ----------------------------------- .env ------------------------------------ */

export interface EnvEntry {
  key: string;
  value: string;
  line: number;
}

export interface EnvParseResult {
  entries: EnvEntry[];
  errors: string[];
  duplicates: string[];
}

/** Parses dotenv syntax: comments, export prefix, quotes, escapes and multi-line double-quoted values. */
export function parseEnv(text: string): EnvParseResult {
  const entries: EnvEntry[] = [];
  const errors: string[] = [];
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  for (let i = 0; i < lines.length; i++) {
    const original = lines[i]!;
    const line = original.trim();
    if (!line || line.startsWith("#")) continue;
    const m = /^(?:export\s+)?([A-Za-z_][A-Za-z0-9_.-]*)\s*=\s*(.*)$/.exec(line);
    if (!m) {
      errors.push(`Line ${i + 1}: expected KEY=value`);
      continue;
    }
    const key = m[1]!;
    let rest = m[2]!;
    let value: string;
    const startLine = i + 1;
    if (rest.startsWith('"')) {
      let body = rest.slice(1);
      while (!/(^|[^\\])"(\s*(#.*)?)?$/.test(body) && i + 1 < lines.length) {
        i++;
        body += `\n${lines[i]}`;
      }
      const end = body.search(/(?<!\\)"(\s*(#.*)?)?$/);
      if (end < 0) {
        errors.push(`Line ${startLine}: unterminated double quote`);
        continue;
      }
      value = body
        .slice(0, end)
        .replace(/\\n/g, "\n")
        .replace(/\\t/g, "\t")
        .replace(/\\"/g, '"')
        .replace(/\\\\/g, "\\");
    } else if (rest.startsWith("'")) {
      const end = rest.indexOf("'", 1);
      if (end < 0) {
        errors.push(`Line ${startLine}: unterminated single quote`);
        continue;
      }
      value = rest.slice(1, end);
    } else {
      rest = rest.replace(/\s+#.*$/, "");
      value = rest.trim();
    }
    entries.push({ key, value, line: startLine });
  }
  const counts = new Map<string, number>();
  for (const e of entries) counts.set(e.key, (counts.get(e.key) ?? 0) + 1);
  const duplicates = [...counts].filter(([, n]) => n > 1).map(([k]) => k);
  return { entries, errors, duplicates };
}

export function envToJson(entries: EnvEntry[]): string {
  const obj: Record<string, string> = {};
  for (const e of entries) obj[e.key] = e.value;
  return JSON.stringify(obj, null, 2);
}

/** Looks like a secret, so it can be masked by default. */
export function looksSecret(key: string): boolean {
  return /(secret|token|password|passwd|pwd|api[_-]?key|private|credential|auth)/i.test(key);
}

/* --------------------------------- URL query --------------------------------- */

export interface QueryParam {
  key: string;
  value: string;
}

export function parseQueryString(input: string): QueryParam[] {
  let q = input.trim();
  const qi = q.indexOf("?");
  if (/^[a-z][a-z0-9+.-]*:\/\//i.test(q) || qi >= 0) q = qi >= 0 ? q.slice(qi + 1) : "";
  q = q.replace(/#.*$/, "");
  if (!q) return [];
  return [...new URLSearchParams(q)].map(([key, value]) => ({ key, value }));
}

export function buildQueryString(params: QueryParam[]): string {
  const sp = new URLSearchParams();
  for (const p of params) if (p.key) sp.append(p.key, p.value);
  return sp.toString();
}

/* ------------------------------ HTML → Markdown ------------------------------ */

/**
 * Converts HTML to Markdown with the browser's DOM parser. Scripts and
 * styles are dropped; nothing is executed because the document is inert.
 */
export function htmlToMarkdown(html: string, doc: Document = new DOMParser().parseFromString(html, "text/html")): string {
  const out = convertChildren(doc.body, { listDepth: 0, ordered: [], pre: false });
  return out
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .concat("\n");
}

interface Ctx {
  listDepth: number;
  ordered: boolean[];
  pre: boolean;
}

function convertChildren(node: Node, ctx: Ctx): string {
  let s = "";
  node.childNodes.forEach((c) => (s += convertNode(c, ctx)));
  return s;
}

function inlineText(text: string, ctx: Ctx): string {
  if (ctx.pre) return text;
  return text.replace(/\s+/g, " ").replace(/([\\`*_[\]])/g, "\\$1");
}

function convertNode(node: Node, ctx: Ctx): string {
  if (node.nodeType === 3) return inlineText(node.textContent ?? "", ctx);
  if (node.nodeType !== 1) return "";
  const el = node as Element;
  const tag = el.tagName.toLowerCase();
  const inner = () => convertChildren(el, ctx);
  switch (tag) {
    case "script":
    case "style":
    case "noscript":
    case "template":
    case "head":
      return "";
    case "h1":
    case "h2":
    case "h3":
    case "h4":
    case "h5":
    case "h6":
      return `\n\n${"#".repeat(Number(tag[1]))} ${inner().trim()}\n\n`;
    case "p":
    case "div":
    case "section":
    case "article":
    case "header":
    case "footer":
    case "main":
      return `\n\n${inner().trim()}\n\n`;
    case "br":
      return "  \n";
    case "hr":
      return "\n\n---\n\n";
    case "strong":
    case "b": {
      const t = inner().trim();
      return t ? `**${t}**` : "";
    }
    case "em":
    case "i": {
      const t = inner().trim();
      return t ? `_${t}_` : "";
    }
    case "del":
    case "s":
      return `~~${inner().trim()}~~`;
    case "code":
      return ctx.pre ? el.textContent ?? "" : `\`${(el.textContent ?? "").replace(/`/g, "\\`")}\``;
    case "pre": {
      const code = el.textContent ?? "";
      const lang = /language-(\w+)/.exec(el.querySelector("code")?.className ?? "")?.[1] ?? "";
      return `\n\n\`\`\`${lang}\n${code.replace(/\n$/, "")}\n\`\`\`\n\n`;
    }
    case "a": {
      const href = el.getAttribute("href") ?? "";
      const text = inner().trim() || href;
      if (!href || /^\s*javascript:/i.test(href)) return text;
      const title = el.getAttribute("title");
      return `[${text}](${href}${title ? ` "${title.replace(/"/g, '\\"')}"` : ""})`;
    }
    case "img": {
      const src = el.getAttribute("src") ?? "";
      if (!src) return "";
      return `![${el.getAttribute("alt") ?? ""}](${src})`;
    }
    case "blockquote":
      return `\n\n${inner()
        .trim()
        .split("\n")
        .map((l) => `> ${l}`.trimEnd())
        .join("\n")}\n\n`;
    case "ul":
    case "ol": {
      const next: Ctx = { ...ctx, listDepth: ctx.listDepth + 1, ordered: [...ctx.ordered, tag === "ol"] };
      let i = Number(el.getAttribute("start") ?? 1);
      let s = "";
      el.childNodes.forEach((c) => {
        if (c.nodeType === 1 && (c as Element).tagName.toLowerCase() === "li") {
          const marker = tag === "ol" ? `${i++}.` : "-";
          const indent = "  ".repeat(ctx.listDepth);
          const content = convertChildren(c, next).trim().replace(/\n/g, `\n${indent}  `);
          s += `${indent}${marker} ${content}\n`;
        }
      });
      return ctx.listDepth === 0 ? `\n\n${s}\n` : `\n${s}`;
    }
    case "table":
      return `\n\n${tableToMarkdown(el, ctx)}\n\n`;
    default:
      return inner();
  }
}

function tableToMarkdown(table: Element, ctx: Ctx): string {
  const rows = [...table.querySelectorAll("tr")].map((tr) => [...tr.children].map((c) => convertChildren(c, ctx).trim().replace(/\|/g, "\\|").replace(/\n+/g, " ")));
  if (!rows.length) return "";
  const width = Math.max(...rows.map((r) => r.length));
  const norm = rows.map((r) => [...r, ...Array(width - r.length).fill("")]);
  const line = (r: string[]) => `| ${r.join(" | ")} |`;
  return [line(norm[0]!), line(Array(width).fill("---")), ...norm.slice(1).map(line)].join("\n");
}

/* ------------------------------ Markdown → text ------------------------------ */

/** Strips Markdown syntax, keeping readable plain text. */
export function markdownToPlainText(md: string): string {
  return (
    md
      .replace(/\r\n?/g, "\n")
      // fenced code: keep content
      .replace(/^```[^\n]*\n([\s\S]*?)\n?```$/gm, "$1")
      .replace(/^~~~[^\n]*\n([\s\S]*?)\n?~~~$/gm, "$1")
      .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
      .replace(/\[([^\]]+)\]\[[^\]]*\]/g, "$1")
      .replace(/^\s*\[[^\]]+\]:\s+\S+.*$/gm, "")
      .replace(/^#{1,6}\s+(.*?)\s*#*\s*$/gm, "$1")
      .replace(/^(.+)\n[=-]{2,}\s*$/gm, "$1")
      .replace(/^\s*>\s?/gm, "")
      .replace(/^\s*([-*+]|\d+[.)])\s+\[[ xX]\]\s+/gm, "")
      .replace(/^(\s*)([-*+])\s+/gm, "$1• ")
      .replace(/^\s*(?:[-*_]\s*){3,}$/gm, "")
      .replace(/(\*\*|__)(.+?)\1/g, "$2")
      .replace(/(?<![\w*])([*_])(?!\s)(.+?)(?<!\s)\1(?![\w*])/g, "$2")
      .replace(/~~(.+?)~~/g, "$1")
      .replace(/`([^`]+)`/g, "$1")
      .replace(/<[^>\n]+>/g, "")
      .replace(/^\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)*\|?\s*$/gm, "")
      .replace(/^\|(.*)\|\s*$/gm, (_, row: string) => row.split("|").map((c) => c.trim()).join("\t"))
      .replace(/\\([\\`*_{}[\]()#+\-.!|])/g, "$1")
      .replace(/\n{3,}/g, "\n\n")
      .trim()
  );
}

/* -------------------------------- Text cleaner ------------------------------- */

export interface CleanOptions {
  smartQuotes: boolean;
  invisible: boolean;
  nbsp: boolean;
  dashes: boolean;
  ellipsis: boolean;
  normalize: boolean;
}

export function cleanText(input: string, o: CleanOptions): { output: string; changes: number } {
  let changes = 0;
  const rep = (s: string, re: RegExp, to: string) =>
    s.replace(re, () => {
      changes++;
      return to;
    });
  let s = input;
  if (o.normalize) {
    const n = s.normalize("NFC");
    if (n !== s) changes++;
    s = n;
  }
  if (o.invisible) s = rep(s, /[\u200B-\u200D\u2060\uFEFF\u00AD]/g, "");
  if (o.nbsp) s = rep(s, /[\u00A0\u2007\u202F\u2000-\u200A]/g, " ");
  if (o.smartQuotes) {
    s = rep(s, /[\u2018\u2019\u201A\u201B\u2032]/g, "'");
    s = rep(s, /[\u201C\u201D\u201E\u201F\u2033]/g, '"');
  }
  if (o.dashes) s = rep(s, /[\u2012\u2013\u2014\u2015\u2212]/g, "-");
  if (o.ellipsis) s = rep(s, /\u2026/g, "...");
  return { output: s, changes };
}

/** Converts a slug or identifier back into readable words. */
export function slugToText(input: string, mode: "sentence" | "title" | "lower"): string {
  return input
    .split("\n")
    .map((line) => {
      const words = line
        .trim()
        .replace(/\.[a-z0-9]{1,5}$/i, "")
        .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
        .split(/[-_\s.+]+/)
        .filter(Boolean)
        .map((w) => w.toLowerCase());
      if (mode === "lower") return words.join(" ");
      if (mode === "title") return words.map((w) => w[0]!.toUpperCase() + w.slice(1)).join(" ");
      const s = words.join(" ");
      return s ? s[0]!.toUpperCase() + s.slice(1) : s;
    })
    .join("\n");
}

/* ------------------------------- SVG optimiser ------------------------------- */

export interface SvgOptimizeResult {
  output: string;
  before: number;
  after: number;
  error?: string;
}

/**
 * Conservative SVG optimiser: removes comments, metadata, editor namespaces,
 * scripts and event handlers, and collapses whitespace. It never rewrites
 * path data, so the rendering is unchanged.
 */
export function optimizeSvg(svg: string, opts: { precision: number | null } = { precision: null }): SvgOptimizeResult {
  const before = new TextEncoder().encode(svg).length;
  const doc = new DOMParser().parseFromString(svg, "image/svg+xml");
  const root = doc.documentElement;
  if (doc.getElementsByTagName("parsererror").length || root.nodeName.toLowerCase() !== "svg") {
    return { output: "", before, after: 0, error: "This is not a valid SVG document." };
  }
  const remove: Node[] = [];
  const walker = doc.createTreeWalker(root, 0x80 | 0x1 | 0x4 | 0x8); // comments, elements, text, cdata
  for (let n: Node | null = walker.currentNode; n; n = walker.nextNode()) {
    if (n.nodeType === 8) remove.push(n);
    if (n.nodeType === 1) {
      const el = n as Element;
      const name = el.localName.toLowerCase();
      const ns = el.namespaceURI ?? "";
      if (["metadata", "script", "title-editor"].includes(name) || /inkscape|sodipodi|adobe|sketch|figma/i.test(ns)) {
        remove.push(el);
        continue;
      }
      for (const attr of [...el.attributes]) {
        const an = attr.name.toLowerCase();
        if (an.startsWith("on") || /^(inkscape|sodipodi|sketch|data-name):?/.test(an) || (an.startsWith("xmlns:") && /(inkscape|sodipodi|sketch|adobe)/.test(attr.value)) || ((an === "href" || an === "xlink:href") && /^\s*javascript:/i.test(attr.value))) {
          el.removeAttribute(attr.name);
        } else if (opts.precision !== null && /^-?\d*\.\d+$/.test(attr.value)) {
          el.setAttribute(attr.name, String(Number(Number(attr.value).toFixed(opts.precision))));
        }
      }
    }
  }
  for (const n of remove) n.parentNode?.removeChild(n);
  let out = new XMLSerializer().serializeToString(root);
  out = out
    .replace(/>\s+</g, "><")
    .replace(/\s{2,}/g, " ")
    .trim();
  return { output: out, before, after: new TextEncoder().encode(out).length };
}

/* ------------------------------ .gitignore builder ---------------------------- */

export const GITIGNORE_TEMPLATES: Record<string, { label: string; lines: string[] }> = {
  node: { label: "Node.js", lines: ["node_modules/", "npm-debug.log*", "yarn-debug.log*", "yarn-error.log*", "pnpm-debug.log*", ".npm/", ".pnpm-store/", "*.tsbuildinfo"] },
  next: { label: "Next.js", lines: [".next/", "out/", "next-env.d.ts", ".vercel/"] },
  vite: { label: "Vite", lines: ["dist/", "dist-ssr/", "*.local"] },
  python: { label: "Python", lines: ["__pycache__/", "*.py[cod]", ".venv/", "venv/", "env/", ".pytest_cache/", ".mypy_cache/", "*.egg-info/", "build/", "dist/"] },
  java: { label: "Java / Gradle / Maven", lines: ["*.class", "*.jar", "target/", ".gradle/", "build/", "out/"] },
  go: { label: "Go", lines: ["/bin/", "*.exe", "*.test", "*.out", "vendor/"] },
  rust: { label: "Rust", lines: ["target/", "**/*.rs.bk"] },
  dotnet: { label: ".NET", lines: ["bin/", "obj/", "*.user", "*.suo", ".vs/"] },
  php: { label: "PHP / Composer", lines: ["vendor/", ".phpunit.result.cache"] },
  ruby: { label: "Ruby / Rails", lines: ["/.bundle/", "/log/*", "/tmp/*", "/vendor/bundle/", "*.gem"] },
  flutter: { label: "Flutter / Dart", lines: [".dart_tool/", ".packages", "build/", ".flutter-plugins", ".flutter-plugins-dependencies"] },
  terraform: { label: "Terraform", lines: [".terraform/", "*.tfstate", "*.tfstate.*", "crash.log", "*.tfvars"] },
  env: { label: "Secrets & env files", lines: [".env", ".env.*", "!.env.example", "*.pem", "*.key"] },
  macos: { label: "macOS", lines: [".DS_Store", ".AppleDouble", ".LSOverride", "._*"] },
  windows: { label: "Windows", lines: ["Thumbs.db", "ehthumbs.db", "Desktop.ini", "$RECYCLE.BIN/"] },
  linux: { label: "Linux", lines: ["*~", ".directory", ".Trash-*"] },
  vscode: { label: "VS Code", lines: [".vscode/*", "!.vscode/settings.json", "!.vscode/extensions.json"] },
  jetbrains: { label: "JetBrains IDEs", lines: [".idea/", "*.iml"] },
  logs: { label: "Logs & coverage", lines: ["*.log", "logs/", "coverage/", ".nyc_output/"] },
  testing: { label: "Playwright / test output", lines: ["test-results/", "playwright-report/", "blob-report/"] },
};

export function buildGitignore(keys: string[], extra = ""): string {
  const seen = new Set<string>();
  const blocks: string[] = [];
  for (const k of keys) {
    const t = GITIGNORE_TEMPLATES[k];
    if (!t) continue;
    const lines = t.lines.filter((l) => !seen.has(l));
    lines.forEach((l) => seen.add(l));
    if (lines.length) blocks.push(`# ${t.label}\n${lines.join("\n")}`);
  }
  const custom = extra
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !seen.has(l));
  if (custom.length) blocks.push(`# Custom\n${custom.join("\n")}`);
  return blocks.length ? `${blocks.join("\n\n")}\n` : "";
}
