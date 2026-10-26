/* Encoders, decoders and generators for the developer tools. */

/* ---------------------------------- Base64 ----------------------------------- */

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  return btoa(binary);
}

export function base64ToBytes(b64: string): Uint8Array {
  const binary = atob(b64);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) out[i] = binary.charCodeAt(i);
  return out;
}

/** UTF-8 safe Base64 encoding (btoa alone breaks on non-Latin-1 text). */
export function encodeBase64(text: string, urlSafe = false): string {
  const b64 = bytesToBase64(new TextEncoder().encode(text));
  return urlSafe ? b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") : b64;
}

export function normalizeBase64(input: string): string {
  let s = input.trim().replace(/\s+/g, "").replace(/-/g, "+").replace(/_/g, "/");
  if (s.startsWith("data:")) s = s.slice(s.indexOf(",") + 1);
  const pad = s.length % 4;
  if (pad === 2) s += "==";
  else if (pad === 3) s += "=";
  else if (pad === 1) throw new Error("Invalid Base64 length.");
  if (/[^A-Za-z0-9+/=]/.test(s)) throw new Error("Input contains characters that are not valid Base64.");
  return s;
}

export function decodeBase64(input: string): { text: string; bytes: Uint8Array; isText: boolean } {
  const bytes = base64ToBytes(normalizeBase64(input));
  try {
    const text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    const isText = !/[\u0000-\u0008\u000E-\u001F]/.test(text);
    return { text, bytes, isText };
  } catch {
    return { text: "", bytes, isText: false };
  }
}

/* ------------------------------------ URL ------------------------------------ */

export function encodeUrl(text: string, mode: "component" | "uri" | "form"): string {
  if (mode === "uri") return encodeURI(text);
  const encoded = encodeURIComponent(text);
  return mode === "form" ? encoded.replace(/%20/g, "+") : encoded;
}

export function decodeUrl(text: string, mode: "component" | "uri" | "form"): string {
  const input = mode === "form" ? text.replace(/\+/g, " ") : text;
  return mode === "uri" ? decodeURI(input) : decodeURIComponent(input);
}

export interface UrlParts {
  protocol: string;
  username: string;
  host: string;
  port: string;
  pathname: string;
  hash: string;
  params: Array<[string, string]>;
}

export function parseUrl(text: string): UrlParts | null {
  try {
    const u = new URL(text.trim());
    return {
      protocol: u.protocol,
      username: u.username,
      host: u.hostname,
      port: u.port,
      pathname: decodeURIComponent(u.pathname),
      hash: u.hash,
      params: [...u.searchParams.entries()],
    };
  } catch {
    return null;
  }
}

/* ------------------------------------ JWT ------------------------------------ */

export interface DecodedJwt {
  header: Record<string, unknown>;
  payload: Record<string, unknown>;
  signature: string;
  claims: Array<{ claim: string; label: string; value: string; status?: "ok" | "expired" | "not-yet-valid" }>;
}

const CLAIM_LABELS: Record<string, string> = {
  iss: "Issuer",
  sub: "Subject",
  aud: "Audience",
  exp: "Expires",
  nbf: "Not before",
  iat: "Issued at",
  jti: "JWT ID",
};

function decodeSegment(segment: string, name: string): Record<string, unknown> {
  let text: string;
  try {
    text = decodeBase64(segment).text;
  } catch {
    throw new Error(`The ${name} is not valid Base64URL.`);
  }
  try {
    const value = JSON.parse(text);
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error("not an object");
    return value as Record<string, unknown>;
  } catch {
    throw new Error(`The ${name} is not a JSON object.`);
  }
}

/** Decodes (does NOT verify) a JWT. Timestamps are evaluated against `now`. */
export function decodeJwt(token: string, now = Date.now()): DecodedJwt {
  const trimmed = token.trim().replace(/^Bearer\s+/i, "");
  const parts = trimmed.split(".");
  if (parts.length !== 3) {
    throw new Error(parts.length === 5 ? "This looks like an encrypted JWE token (5 parts); its payload can't be read without the key." : "A JWT has three parts separated by dots: header.payload.signature.");
  }
  const header = decodeSegment(parts[0]!, "header");
  const payload = decodeSegment(parts[1]!, "payload");
  const claims: DecodedJwt["claims"] = [];
  for (const [claim, label] of Object.entries(CLAIM_LABELS)) {
    if (!(claim in payload)) continue;
    const raw = payload[claim];
    if (["exp", "nbf", "iat"].includes(claim) && typeof raw === "number") {
      const date = new Date(raw * 1000);
      let status: "ok" | "expired" | "not-yet-valid" | undefined;
      if (claim === "exp") status = raw * 1000 < now ? "expired" : "ok";
      if (claim === "nbf") status = raw * 1000 > now ? "not-yet-valid" : "ok";
      claims.push({ claim, label, value: `${date.toISOString()} (${raw})`, status });
    } else {
      claims.push({ claim, label, value: typeof raw === "string" ? raw : JSON.stringify(raw) });
    }
  }
  return { header, payload, signature: parts[2]!, claims };
}

/* ------------------------------------ UUID ----------------------------------- */

export function uuidV4(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6]! & 0x0f) | 0x40;
  b[8] = (b[8]! & 0x3f) | 0x80;
  return formatUuidBytes(b);
}

/** RFC 9562 UUIDv7: 48-bit Unix ms timestamp + random bits; sorts by creation time. */
export function uuidV7(now = Date.now()): string {
  const b = crypto.getRandomValues(new Uint8Array(16));
  const ts = BigInt(now);
  for (let i = 0; i < 6; i++) b[i] = Number((ts >> BigInt(8 * (5 - i))) & 0xffn);
  b[6] = (b[6]! & 0x0f) | 0x70;
  b[8] = (b[8]! & 0x3f) | 0x80;
  return formatUuidBytes(b);
}

function formatUuidBytes(b: Uint8Array): string {
  const hex = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

export function uuidVersion(uuid: string): number | null {
  const m = /^[0-9a-f]{8}-[0-9a-f]{4}-([0-9a-f])[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.exec(uuid.trim());
  return m ? parseInt(m[1]!, 16) : null;
}

/* ------------------------------------ Hash ----------------------------------- */

export type HashAlgorithm = "MD5" | "SHA-1" | "SHA-256" | "SHA-384" | "SHA-512";

export function toHex(buffer: ArrayBuffer | Uint8Array): string {
  return Array.from(buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer), (b) => b.toString(16).padStart(2, "0")).join("");
}

/** Compact MD5 (RFC 1321). Provided only for legacy checksums; never for security. */
export function md5(data: Uint8Array): string {
  const s = [7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 7, 12, 17, 22, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 5, 9, 14, 20, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 4, 11, 16, 23, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21, 6, 10, 15, 21];
  const K = Array.from({ length: 64 }, (_, i) => Math.floor(Math.abs(Math.sin(i + 1)) * 2 ** 32) >>> 0);
  const len = data.length;
  const paddedLen = (((len + 8) >> 6) + 1) << 6;
  const buf = new Uint8Array(paddedLen);
  buf.set(data);
  buf[len] = 0x80;
  const bitLen = len * 8;
  const view = new DataView(buf.buffer);
  view.setUint32(paddedLen - 8, bitLen >>> 0, true);
  view.setUint32(paddedLen - 4, Math.floor(bitLen / 2 ** 32), true);
  let a0 = 0x67452301;
  let b0 = 0xefcdab89;
  let c0 = 0x98badcfe;
  let d0 = 0x10325476;
  for (let off = 0; off < paddedLen; off += 64) {
    const M = Array.from({ length: 16 }, (_, i) => view.getUint32(off + i * 4, true));
    let A = a0;
    let B = b0;
    let C = c0;
    let D = d0;
    for (let i = 0; i < 64; i++) {
      let F: number;
      let g: number;
      if (i < 16) {
        F = (B & C) | (~B & D);
        g = i;
      } else if (i < 32) {
        F = (D & B) | (~D & C);
        g = (5 * i + 1) % 16;
      } else if (i < 48) {
        F = B ^ C ^ D;
        g = (3 * i + 5) % 16;
      } else {
        F = C ^ (B | ~D);
        g = (7 * i) % 16;
      }
      F = (F + A + K[i]! + M[g]!) >>> 0;
      A = D;
      D = C;
      C = B;
      B = (B + ((F << s[i]!) | (F >>> (32 - s[i]!)))) >>> 0;
    }
    a0 = (a0 + A) >>> 0;
    b0 = (b0 + B) >>> 0;
    c0 = (c0 + C) >>> 0;
    d0 = (d0 + D) >>> 0;
  }
  const out = new DataView(new ArrayBuffer(16));
  [a0, b0, c0, d0].forEach((v, i) => out.setUint32(i * 4, v, true));
  return toHex(out.buffer);
}

export async function hashBytes(data: Uint8Array, algorithm: HashAlgorithm): Promise<string> {
  if (algorithm === "MD5") return md5(data);
  const digest = await crypto.subtle.digest(algorithm, data as BufferSource);
  return toHex(digest);
}

export async function hmac(data: Uint8Array, key: string, algorithm: Exclude<HashAlgorithm, "MD5">): Promise<string> {
  const cryptoKey = await crypto.subtle.importKey("raw", new TextEncoder().encode(key), { name: "HMAC", hash: algorithm }, false, ["sign"]);
  return toHex(await crypto.subtle.sign("HMAC", cryptoKey, data as BufferSource));
}

/* ---------------------------------- Time ------------------------------------- */

export function parseTimestamp(input: string): { date: Date; unit: "seconds" | "milliseconds" | "microseconds" | "nanoseconds" } | null {
  const s = input.trim();
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  const abs = Math.abs(n);
  // Heuristic by magnitude (documented in the UI).
  if (abs < 1e11) return { date: new Date(n * 1000), unit: "seconds" };
  if (abs < 1e14) return { date: new Date(n), unit: "milliseconds" };
  if (abs < 1e17) return { date: new Date(n / 1000), unit: "microseconds" };
  return { date: new Date(n / 1e6), unit: "nanoseconds" };
}

export function relativeFrom(date: Date, now = Date.now()): string {
  const diff = Math.round((date.getTime() - now) / 1000);
  const rtf = new Intl.RelativeTimeFormat("en", { numeric: "auto" });
  const abs = Math.abs(diff);
  if (abs < 60) return rtf.format(diff, "second");
  if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  if (abs < 86400 * 30) return rtf.format(Math.round(diff / 86400), "day");
  if (abs < 86400 * 365) return rtf.format(Math.round(diff / (86400 * 30)), "month");
  return rtf.format(Math.round(diff / (86400 * 365)), "year");
}

export function formatInTimeZone(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone,
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
    timeZoneName: "short",
  }).format(date);
}

/** Offset of a time zone at a given instant, e.g. "+05:30". */
export function timeZoneOffset(date: Date, timeZone: string): string {
  const parts = new Intl.DateTimeFormat("en-US", { timeZone, timeZoneName: "longOffset" }).formatToParts(date);
  const name = parts.find((p) => p.type === "timeZoneName")?.value ?? "GMT";
  return name === "GMT" ? "+00:00" : name.replace("GMT", "");
}

/** Interprets a wall-clock time in a time zone as an absolute instant. */
export function zonedTimeToUtc(isoLocal: string, timeZone: string): Date {
  const m = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::(\d{2}))?$/.exec(isoLocal);
  if (!m) throw new Error("Use the format YYYY-MM-DDTHH:mm.");
  const [, y, mo, d, h, mi, s] = m;
  const guess = Date.UTC(Number(y), Number(mo) - 1, Number(d), Number(h), Number(mi), Number(s ?? 0));
  // Two-pass correction handles DST transitions.
  let ts = guess;
  for (let i = 0; i < 2; i++) {
    const offset = timeZoneOffset(new Date(ts), timeZone);
    const om = /([+-])(\d{2}):(\d{2})/.exec(offset);
    const minutes = om ? (om[1] === "-" ? -1 : 1) * (Number(om[2]) * 60 + Number(om[3])) : 0;
    ts = guess - minutes * 60_000;
  }
  return new Date(ts);
}

export function toRfc2822(date: Date): string {
  return date.toUTCString().replace("GMT", "+0000");
}

export function isoWeek(date: Date): number {
  const d = new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate()));
  const day = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  return Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
}

/* ------------------------------------ XML ------------------------------------ */

export function validateXml(text: string): { ok: true; doc: Document } | { ok: false; error: string } {
  if (!text.trim()) return { ok: false, error: "Input is empty." };
  const doc = new DOMParser().parseFromString(text, "application/xml");
  const err = doc.getElementsByTagName("parsererror")[0];
  if (err) {
    const msg = (err.textContent ?? "Invalid XML").replace(/\s+/g, " ").replace(/^This page contains the following errors:\s*/i, "").replace(/Below is a rendering.*$/i, "").trim();
    return { ok: false, error: msg };
  }
  return { ok: true, doc };
}

function escapeXmlText(s: string) {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
}
function escapeXmlAttr(s: string) {
  return escapeXmlText(s).replace(/"/g, "&quot;");
}

export function formatXml(text: string, indent = "  "): { output: string; error?: string } {
  const result = validateXml(text);
  if (!result.ok) return { output: "", error: result.error };
  const declaration = /^\s*<\?xml[^?]*\?>/.exec(text)?.[0].trim();
  const lines: string[] = declaration ? [declaration] : [];
  const walk = (node: Node, depth: number) => {
    const pad = indent.repeat(depth);
    switch (node.nodeType) {
      case Node.ELEMENT_NODE: {
        const el = node as Element;
        const attrs = Array.from(el.attributes).map((a) => ` ${a.name}="${escapeXmlAttr(a.value)}"`).join("");
        const children = Array.from(el.childNodes).filter((c) => !(c.nodeType === Node.TEXT_NODE && !c.textContent?.trim()));
        if (children.length === 0) lines.push(`${pad}<${el.tagName}${attrs}/>`);
        else if (children.length === 1 && children[0]!.nodeType === Node.TEXT_NODE) lines.push(`${pad}<${el.tagName}${attrs}>${escapeXmlText(children[0]!.textContent!.trim())}</${el.tagName}>`);
        else {
          lines.push(`${pad}<${el.tagName}${attrs}>`);
          children.forEach((c) => walk(c, depth + 1));
          lines.push(`${pad}</${el.tagName}>`);
        }
        break;
      }
      case Node.TEXT_NODE:
        if (node.textContent?.trim()) lines.push(`${pad}${escapeXmlText(node.textContent.trim())}`);
        break;
      case Node.CDATA_SECTION_NODE:
        lines.push(`${pad}<![CDATA[${node.textContent}]]>`);
        break;
      case Node.COMMENT_NODE:
        lines.push(`${pad}<!--${node.textContent}-->`);
        break;
      case Node.PROCESSING_INSTRUCTION_NODE: {
        const pi = node as ProcessingInstruction;
        lines.push(`${pad}<?${pi.target} ${pi.data}?>`);
        break;
      }
    }
  };
  Array.from(result.doc.childNodes).forEach((n) => walk(n, 0));
  return { output: lines.join("\n") };
}

export function minifyXml(text: string): { output: string; error?: string } {
  const r = formatXml(text, "");
  return r.error ? r : { output: r.output.split("\n").join("") };
}
