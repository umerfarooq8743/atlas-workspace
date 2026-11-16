import Papa from "papaparse";
import { dump as yamlDump, load as yamlLoad } from "js-yaml";

/*
 * JSON processing helpers. All parsing uses JSON.parse (never eval).
 */

export type JsonValue = string | number | boolean | null | JsonValue[] | { [key: string]: JsonValue };

export interface ParseError {
  message: string;
  line?: number;
  column?: number;
  position?: number;
}

export type ParseResult = { ok: true; value: JsonValue } | { ok: false; error: ParseError };

export function positionToLineColumn(text: string, position: number): { line: number; column: number } {
  let line = 1;
  let column = 1;
  for (let i = 0; i < position && i < text.length; i++) {
    if (text[i] === "\n") {
      line++;
      column = 1;
    } else column++;
  }
  return { line, column };
}

/**
 * Finds the offset of the first syntax error with a small strict scanner.
 * Used when the engine's error message doesn't include a position
 * (recent V8 versions omit it for many errors).
 */
export function locateJsonError(text: string): number {
  let i = 0;
  const ws = () => {
    while (i < text.length && " \t\n\r".includes(text[i]!)) i++;
  };
  const fail = (): never => {
    throw i;
  };
  const literal = (word: string) => {
    if (text.startsWith(word, i)) i += word.length;
    else fail();
  };
  const string = () => {
    i++; // opening quote
    while (i < text.length) {
      const ch = text[i]!;
      if (ch === '"') {
        i++;
        return;
      }
      if (ch === "\\") {
        const esc = text[i + 1];
        if (esc === "u") {
          if (!/^[0-9a-fA-F]{4}$/.test(text.slice(i + 2, i + 6))) {
            i += 2;
            fail();
          }
          i += 6;
        } else if (esc !== undefined && '"\\/bfnrt'.includes(esc)) i += 2;
        else {
          i++;
          fail();
        }
      } else if (ch.charCodeAt(0) < 0x20) fail();
      else i++;
    }
    fail();
  };
  const number = () => {
    const m = /^-?(0|[1-9]\d*)(\.\d+)?([eE][+-]?\d+)?/.exec(text.slice(i));
    if (!m || !m[0] || m[0] === "-") fail();
    i += m![0].length;
  };
  // Iterative value parser with an explicit container stack.
  const stack: Array<"obj" | "arr"> = [];
  const value = (): void => {
    ws();
    const ch = text[i];
    if (ch === "{") {
      i++;
      ws();
      if (text[i] === "}") {
        i++;
        return;
      }
      stack.push("obj");
      return;
    }
    if (ch === "[") {
      i++;
      ws();
      if (text[i] === "]") {
        i++;
        return;
      }
      stack.push("arr");
      return;
    }
    if (ch === '"') return string();
    if (ch === "t") return literal("true");
    if (ch === "f") return literal("false");
    if (ch === "n") return literal("null");
    if (ch === "-" || (ch !== undefined && ch >= "0" && ch <= "9")) return number();
    fail();
  };
  const key = () => {
    ws();
    if (text[i] !== '"') fail();
    string();
    ws();
    if (text[i] !== ":") fail();
    i++;
  };
  try {
    ws();
    if (text[i] === "{") {
      value();
      if (stack.length) key();
    } else value();
    while (stack.length) {
      const depth = stack.length;
      value();
      // If value() opened a new container, continue into it.
      if (stack.length > depth) {
        if (stack[stack.length - 1] === "obj") key();
        continue;
      }
      // Close or separate.
      for (;;) {
        ws();
        const top = stack[stack.length - 1];
        const ch = text[i];
        if (ch === ",") {
          i++;
          if (top === "obj") key();
          break;
        }
        if ((top === "obj" && ch === "}") || (top === "arr" && ch === "]")) {
          i++;
          stack.pop();
          if (!stack.length) break;
          continue;
        }
        fail();
      }
    }
    ws();
    if (i < text.length) fail();
    return -1;
  } catch (pos) {
    return typeof pos === "number" ? Math.min(pos, text.length) : -1;
  }
}

/** Parses JSON and extracts a line/column from engine-specific error messages. */
export function parseJson(text: string): ParseResult {
  if (!text.trim()) return { ok: false, error: { message: "Input is empty." } };
  try {
    return { ok: true, value: JSON.parse(text) as JsonValue };
  } catch (error) {
    const raw = error instanceof Error ? error.message : String(error);
    const lc = /line (\d+) column (\d+)/i.exec(raw);
    const pos = /position (\d+)/i.exec(raw);
    let line: number | undefined;
    let column: number | undefined;
    let position: number | undefined;
    if (lc) {
      line = Number(lc[1]);
      column = Number(lc[2]);
    } else if (pos) {
      position = Number(pos[1]);
      ({ line, column } = positionToLineColumn(text, position));
    } else {
      const located = locateJsonError(text);
      position = located >= 0 ? located : /end of (JSON )?input|Unexpected end/i.test(raw) ? text.length : undefined;
      if (position !== undefined) ({ line, column } = positionToLineColumn(text, position));
    }
    const message = raw
      .replace(/^JSON\.parse: /, "")
      .replace(/ in JSON at position \d+.*$/, "")
      .replace(/ at line \d+ column \d+ of the JSON data$/, "")
      .replace(/^SyntaxError: /, "");
    return { ok: false, error: { message: message.charAt(0).toUpperCase() + message.slice(1), line, column, position } };
  }
}

export function describeParseError(e: ParseError): string {
  return e.line ? `Line ${e.line}, column ${e.column}: ${e.message}` : e.message;
}

export function sortKeysDeep(value: JsonValue): JsonValue {
  if (Array.isArray(value)) return value.map(sortKeysDeep);
  if (value && typeof value === "object") {
    return Object.fromEntries(
      Object.keys(value)
        .sort((a, b) => a.localeCompare(b))
        .map((k) => [k, sortKeysDeep((value as Record<string, JsonValue>)[k] as JsonValue)]),
    );
  }
  return value;
}

export function formatJson(text: string, opts: { indent: "2" | "4" | "tab"; sortKeys: boolean }): { output: string; error?: ParseError } {
  const parsed = parseJson(text);
  if (!parsed.ok) return { output: "", error: parsed.error };
  const value = opts.sortKeys ? sortKeysDeep(parsed.value) : parsed.value;
  return { output: JSON.stringify(value, null, opts.indent === "tab" ? "\t" : Number(opts.indent)) };
}

export function minifyJson(text: string): { output: string; error?: ParseError; saved?: number } {
  const parsed = parseJson(text);
  if (!parsed.ok) return { output: "", error: parsed.error };
  const output = JSON.stringify(parsed.value);
  return { output, saved: text.length - output.length };
}

/* ---------------------------------- Stats ------------------------------------ */

export interface JsonStats {
  objects: number;
  arrays: number;
  keys: number;
  strings: number;
  numbers: number;
  booleans: number;
  nulls: number;
  maxDepth: number;
  bytes: number;
  rootType: string;
}

export function jsonType(value: JsonValue): "object" | "array" | "string" | "number" | "boolean" | "null" {
  if (value === null) return "null";
  if (Array.isArray(value)) return "array";
  return typeof value as "object" | "string" | "number" | "boolean";
}

export function jsonStats(value: JsonValue, source: string): JsonStats {
  const stats: JsonStats = { objects: 0, arrays: 0, keys: 0, strings: 0, numbers: 0, booleans: 0, nulls: 0, maxDepth: 0, bytes: new TextEncoder().encode(source).length, rootType: jsonType(value) };
  // Iterative walk: safe for deeply nested documents (no recursion limit).
  const stack: Array<[JsonValue, number]> = [[value, 1]];
  while (stack.length) {
    const [v, depth] = stack.pop()!;
    stats.maxDepth = Math.max(stats.maxDepth, depth);
    switch (jsonType(v)) {
      case "object": {
        stats.objects++;
        const entries = Object.values(v as Record<string, JsonValue>);
        stats.keys += entries.length;
        for (const child of entries) stack.push([child, depth + 1]);
        break;
      }
      case "array":
        stats.arrays++;
        for (const child of v as JsonValue[]) stack.push([child, depth + 1]);
        break;
      case "string":
        stats.strings++;
        break;
      case "number":
        stats.numbers++;
        break;
      case "boolean":
        stats.booleans++;
        break;
      case "null":
        stats.nulls++;
        break;
    }
  }
  return stats;
}

/* ----------------------------------- CSV ------------------------------------- */

function flatten(value: JsonValue, prefix: string, out: Record<string, string | number | boolean | null>, arrays: "json" | "join") {
  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    const keys = Object.keys(value);
    if (keys.length === 0 && prefix) out[prefix] = "";
    for (const k of keys) flatten((value as Record<string, JsonValue>)[k] as JsonValue, prefix ? `${prefix}.${k}` : k, out, arrays);
    return;
  }
  if (Array.isArray(value)) {
    out[prefix || "value"] = arrays === "join" && value.every((v) => v === null || typeof v !== "object") ? value.join("; ") : JSON.stringify(value);
    return;
  }
  out[prefix || "value"] = value;
}

export function jsonToCsv(text: string, opts: { delimiter: "," | ";" | "\t" | "|"; flatten: boolean; arrays: "json" | "join"; header: boolean }): { output: string; error?: string; rows?: number; columns?: number } {
  const parsed = parseJson(text);
  if (!parsed.ok) return { output: "", error: describeParseError(parsed.error) };
  const rows = Array.isArray(parsed.value) ? parsed.value : [parsed.value];
  if (rows.length === 0) return { output: "", error: "The JSON array is empty." };
  const records = rows.map((row) => {
    if (row === null || typeof row !== "object" || Array.isArray(row)) return { value: Array.isArray(row) ? JSON.stringify(row) : row };
    if (!opts.flatten) return Object.fromEntries(Object.entries(row).map(([k, v]) => [k, v !== null && typeof v === "object" ? JSON.stringify(v) : v]));
    const out: Record<string, string | number | boolean | null> = {};
    flatten(row, "", out, opts.arrays);
    return out;
  });
  const columns: string[] = [];
  const seen = new Set<string>();
  for (const r of records) {
    for (const k of Object.keys(r)) {
      if (seen.has(k)) continue;
      seen.add(k);
      columns.push(k);
    }
  }
  const output = Papa.unparse(
    { fields: columns, data: records.map((r) => columns.map((c) => (r as Record<string, unknown>)[c] ?? "")) },
    { delimiter: opts.delimiter, header: opts.header, newline: "\n" },
  );
  return { output, rows: records.length, columns: columns.length };
}

export function csvToJson(text: string, opts: { header: boolean; delimiter: "auto" | "," | ";" | "\t" | "|"; dynamicTyping: boolean; indent: number }): { output: string; error?: string; warnings?: string[]; rows?: number } {
  if (!text.trim()) return { output: "", error: "Input is empty." };
  const result = Papa.parse<Record<string, unknown> | unknown[]>(text.trim(), {
    header: opts.header,
    delimiter: opts.delimiter === "auto" ? "" : opts.delimiter,
    dynamicTyping: opts.dynamicTyping,
    skipEmptyLines: "greedy",
  });
  const warnings = result.errors.slice(0, 5).map((e) => `Row ${(e.row ?? 0) + 1}: ${e.message}`);
  return { output: JSON.stringify(result.data, null, opts.indent), warnings, rows: result.data.length };
}

/* ----------------------------------- YAML ------------------------------------ */

export function jsonToYaml(text: string, opts: { indent: number; sortKeys: boolean }): { output: string; error?: string } {
  const parsed = parseJson(text);
  if (!parsed.ok) return { output: "", error: describeParseError(parsed.error) };
  try {
    return { output: yamlDump(parsed.value, { indent: opts.indent, sortKeys: opts.sortKeys, lineWidth: 120, noRefs: true } as Parameters<typeof yamlDump>[1]) };
  } catch (error) {
    return { output: "", error: error instanceof Error ? error.message : String(error) };
  }
}

export function yamlToJson(text: string, opts: { indent: number }): { output: string; error?: string } {
  if (!text.trim()) return { output: "", error: "Input is empty." };
  try {
    const value = yamlLoad(text);
    return { output: JSON.stringify(value, (_k, v) => (v instanceof Date ? v.toISOString() : typeof v === "bigint" ? v.toString() : v), opts.indent) ?? "null" };
  } catch (error) {
    const e = error as { message?: string; mark?: { line?: number; column?: number } };
    const where = e.mark && typeof e.mark.line === "number" ? `Line ${e.mark.line + 1}, column ${(e.mark.column ?? 0) + 1}: ` : "";
    return { output: "", error: `${where}${(e.message ?? String(error)).split("\n")[0]}` };
  }
}

/* --------------------------------- Escaping ---------------------------------- */

export function escapeJsonString(text: string, wrapInQuotes: boolean): string {
  const s = JSON.stringify(text);
  return wrapInQuotes ? s : s.slice(1, -1);
}

export function unescapeJsonString(text: string): { output: string; error?: string } {
  const trimmed = text.trim();
  const quoted = trimmed.startsWith('"') && trimmed.endsWith('"') && trimmed.length >= 2 ? trimmed : `"${text.replace(/(?<!\\)"/g, '\\"')}"`;
  try {
    const v = JSON.parse(quoted);
    return { output: typeof v === "string" ? v : JSON.stringify(v) };
  } catch (error) {
    return { output: "", error: `Not a valid JSON string literal: ${error instanceof Error ? error.message : String(error)}` };
  }
}

/* ----------------------------- Array ↔ object --------------------------------- */

export type ArrayObjectMode = "array-to-object" | "object-to-entries" | "entries-to-object" | "object-to-values" | "object-to-keys" | "array-to-indexed";

export function convertArrayObject(text: string, mode: ArrayObjectMode, keyField: string): { output: string; error?: string } {
  const parsed = parseJson(text);
  if (!parsed.ok) return { output: "", error: describeParseError(parsed.error) };
  const v = parsed.value;
  const isObj = (x: JsonValue): x is Record<string, JsonValue> => x !== null && typeof x === "object" && !Array.isArray(x);
  try {
    switch (mode) {
      case "array-to-object": {
        if (!Array.isArray(v)) throw new Error("Input must be an array of objects.");
        const out: Record<string, JsonValue> = {};
        v.forEach((item, i) => {
          if (!isObj(item)) throw new Error(`Item ${i} is not an object.`);
          const key = item[keyField];
          if (key === undefined || key === null || typeof key === "object") throw new Error(`Item ${i} has no usable "${keyField}" value.`);
          const { [keyField]: _omit, ...rest } = item;
          void _omit;
          if (String(key) in out) throw new Error(`Duplicate key "${String(key)}" at item ${i}.`);
          out[String(key)] = rest;
        });
        return { output: JSON.stringify(out, null, 2) };
      }
      case "object-to-entries":
        if (!isObj(v)) throw new Error("Input must be an object.");
        return { output: JSON.stringify(Object.entries(v).map(([key, value]) => ({ [keyField || "key"]: key, value })), null, 2) };
      case "entries-to-object": {
        if (!Array.isArray(v)) throw new Error("Input must be an array of [key, value] pairs or {key, value} objects.");
        const out: Record<string, JsonValue> = {};
        v.forEach((item, i) => {
          if (Array.isArray(item) && item.length === 2) out[String(item[0])] = item[1] as JsonValue;
          else if (isObj(item) && (keyField || "key") in item) out[String(item[keyField || "key"])] = (item.value ?? null) as JsonValue;
          else throw new Error(`Item ${i} is not a [key, value] pair or {${keyField || "key"}, value} object.`);
        });
        return { output: JSON.stringify(out, null, 2) };
      }
      case "object-to-values":
        if (!isObj(v)) throw new Error("Input must be an object.");
        return { output: JSON.stringify(Object.values(v), null, 2) };
      case "object-to-keys":
        if (!isObj(v)) throw new Error("Input must be an object.");
        return { output: JSON.stringify(Object.keys(v), null, 2) };
      case "array-to-indexed":
        if (!Array.isArray(v)) throw new Error("Input must be an array.");
        return { output: JSON.stringify(Object.fromEntries(v.map((x, i) => [String(i), x])), null, 2) };
    }
  } catch (error) {
    return { output: "", error: error instanceof Error ? error.message : String(error) };
  }
}

/* --------------------------------- JSON diff --------------------------------- */

export interface JsonChange {
  path: string;
  kind: "added" | "removed" | "changed";
  left?: JsonValue;
  right?: JsonValue;
}

export function formatPath(segments: Array<string | number>): string {
  return segments.reduce<string>((acc, s) => (typeof s === "number" ? `${acc}[${s}]` : /^[A-Za-z_$][\w$]*$/.test(s) ? `${acc}.${s}` : `${acc}[${JSON.stringify(s)}]`), "$");
}

export function diffJson(left: JsonValue, right: JsonValue, limit = 5000): JsonChange[] {
  const changes: JsonChange[] = [];
  const walk = (a: JsonValue, b: JsonValue, path: Array<string | number>) => {
    if (changes.length >= limit) return;
    const ta = jsonType(a);
    const tb = jsonType(b);
    if (ta !== tb) {
      changes.push({ path: formatPath(path), kind: "changed", left: a, right: b });
      return;
    }
    if (ta === "object") {
      const ao = a as Record<string, JsonValue>;
      const bo = b as Record<string, JsonValue>;
      for (const k of Object.keys(ao)) {
        if (!(k in bo)) changes.push({ path: formatPath([...path, k]), kind: "removed", left: ao[k] });
        else walk(ao[k] as JsonValue, bo[k] as JsonValue, [...path, k]);
      }
      for (const k of Object.keys(bo)) if (!(k in ao)) changes.push({ path: formatPath([...path, k]), kind: "added", right: bo[k] });
      return;
    }
    if (ta === "array") {
      const aa = a as JsonValue[];
      const ba = b as JsonValue[];
      const n = Math.max(aa.length, ba.length);
      for (let i = 0; i < n; i++) {
        if (i >= aa.length) changes.push({ path: formatPath([...path, i]), kind: "added", right: ba[i] });
        else if (i >= ba.length) changes.push({ path: formatPath([...path, i]), kind: "removed", left: aa[i] });
        else walk(aa[i] as JsonValue, ba[i] as JsonValue, [...path, i]);
      }
      return;
    }
    if (a !== b) changes.push({ path: formatPath(path), kind: "changed", left: a, right: b });
  };
  walk(left, right, []);
  return changes;
}

/* -------------------------------- JSONPath ----------------------------------- */

/*
 * A safe JSONPath subset (no script evaluation):
 *   $  .key  ['key']  [0]  [-1]  [*]  .*  ..key  ..*  [0,2]  [1:5]  [::2]
 *   [?(@.price < 10)]  [?(@.tag == 'x')]  [?(@.isbn)]  [?(@.a.b != null)]
 */

type Segment =
  | { type: "key"; key: string; recursive: boolean }
  | { type: "wildcard"; recursive: boolean }
  | { type: "index"; indices: number[] }
  | { type: "slice"; start?: number; end?: number; step?: number }
  | { type: "filter"; path: string[]; op?: string; value?: unknown };

export interface PathMatch {
  path: string;
  value: JsonValue;
}

function parseFilter(expr: string): Segment {
  const m = /^\s*@((?:\.[A-Za-z_$][\w$-]*|\[['"][^'"]+['"]\])*)\s*(?:(==|!=|<=|>=|<|>|=~)\s*(.+?))?\s*$/.exec(expr);
  if (!m) throw new Error(`Unsupported filter: ${expr}. Use comparisons like @.price < 10.`);
  const path = (m[1]?.match(/\.([A-Za-z_$][\w$-]*)|\[['"]([^'"]+)['"]\]/g) ?? []).map((p) => p.replace(/^\.|^\[['"]|['"]\]$/g, ""));
  let value: unknown;
  if (m[3] !== undefined) {
    const raw = m[3].trim();
    if (/^['"].*['"]$/.test(raw)) value = raw.slice(1, -1);
    else if (raw === "true" || raw === "false") value = raw === "true";
    else if (raw === "null") value = null;
    else if (/^\/.*\/[a-z]*$/.test(raw) && m[2] === "=~") {
      const last = raw.lastIndexOf("/");
      value = new RegExp(raw.slice(1, last), raw.slice(last + 1));
    } else if (!Number.isNaN(Number(raw))) value = Number(raw);
    else throw new Error(`Can't understand the value “${raw}” in the filter.`);
  }
  return { type: "filter", path, op: m[2], value };
}

export function parseJsonPath(expression: string): Segment[] {
  const expr = expression.trim();
  if (!expr.startsWith("$")) throw new Error("A JSONPath expression must start with $.");
  const segments: Segment[] = [];
  let i = 1;
  while (i < expr.length) {
    const rest = expr.slice(i);
    let m: RegExpExecArray | null;
    if ((m = /^\.\.\*/.exec(rest))) {
      segments.push({ type: "wildcard", recursive: true });
    } else if ((m = /^\.\.([A-Za-z_$][\w$-]*)/.exec(rest))) {
      segments.push({ type: "key", key: m[1]!, recursive: true });
    } else if ((m = /^\.\*/.exec(rest)) || (m = /^\[\*\]/.exec(rest))) {
      segments.push({ type: "wildcard", recursive: false });
    } else if ((m = /^\.([A-Za-z_$][\w$-]*)/.exec(rest))) {
      segments.push({ type: "key", key: m[1]!, recursive: false });
    } else if ((m = /^\[\s*(['"])(.*?)\1\s*\]/.exec(rest))) {
      segments.push({ type: "key", key: m[2]!, recursive: false });
    } else if ((m = /^\[\?\((.*?)\)\]/.exec(rest))) {
      segments.push(parseFilter(m[1]!));
    } else if ((m = /^\[\s*(-?\d*)\s*:\s*(-?\d*)\s*(?::\s*(-?\d+)\s*)?\]/.exec(rest))) {
      segments.push({ type: "slice", start: m[1] ? Number(m[1]) : undefined, end: m[2] ? Number(m[2]) : undefined, step: m[3] ? Number(m[3]) : undefined });
    } else if ((m = /^\[\s*(-?\d+(?:\s*,\s*-?\d+)*)\s*\]/.exec(rest))) {
      segments.push({ type: "index", indices: m[1]!.split(",").map((n) => Number(n.trim())) });
    } else {
      throw new Error(`Unexpected syntax at “${rest.slice(0, 20)}”.`);
    }
    i += m[0].length;
  }
  return segments;
}

function childrenOf(value: JsonValue, path: Array<string | number>): Array<{ value: JsonValue; path: Array<string | number> }> {
  if (Array.isArray(value)) return value.map((v, i) => ({ value: v, path: [...path, i] }));
  if (value && typeof value === "object") return Object.entries(value).map(([k, v]) => ({ value: v, path: [...path, k] }));
  return [];
}

/** Pre-order (document order) traversal, iterative to handle deep nesting. */
function descendants(value: JsonValue, path: Array<string | number>): Array<{ value: JsonValue; path: Array<string | number> }> {
  const out: Array<{ value: JsonValue; path: Array<string | number> }> = [];
  const stack = [{ value, path }];
  while (stack.length) {
    const node = stack.pop()!;
    out.push(node);
    const kids = childrenOf(node.value, node.path);
    for (let k = kids.length - 1; k >= 0; k--) stack.push(kids[k]!);
  }
  return out;
}

function compare(a: unknown, op: string | undefined, b: unknown): boolean {
  if (op === undefined) return a !== undefined;
  switch (op) {
    case "==":
      return a === b;
    case "!=":
      return a !== b;
    case "<":
      return typeof a === typeof b && (a as number) < (b as number);
    case ">":
      return typeof a === typeof b && (a as number) > (b as number);
    case "<=":
      return typeof a === typeof b && (a as number) <= (b as number);
    case ">=":
      return typeof a === typeof b && (a as number) >= (b as number);
    case "=~":
      if (typeof a !== "string" || !(b instanceof RegExp)) return false;
      b.lastIndex = 0;
      return b.test(a);
    default:
      return false;
  }
}

export function queryJsonPath(root: JsonValue, expression: string, limit = 10000): PathMatch[] {
  const segments = parseJsonPath(expression);
  let nodes: Array<{ value: JsonValue; path: Array<string | number> }> = [{ value: root, path: [] }];
  for (const seg of segments) {
    const next: typeof nodes = [];
    for (const node of nodes) {
      const scope = "recursive" in seg && seg.recursive ? descendants(node.value, node.path) : [node];
      for (const s of scope) {
        switch (seg.type) {
          case "key":
            if (s.value && typeof s.value === "object" && !Array.isArray(s.value) && Object.hasOwn(s.value, seg.key)) next.push({ value: (s.value as Record<string, JsonValue>)[seg.key] as JsonValue, path: [...s.path, seg.key] });
            break;
          case "wildcard":
            next.push(...childrenOf(s.value, s.path));
            break;
          case "index":
            if (Array.isArray(s.value)) {
              for (const raw of seg.indices) {
                const idx = raw < 0 ? s.value.length + raw : raw;
                if (idx >= 0 && idx < s.value.length) next.push({ value: s.value[idx] as JsonValue, path: [...s.path, idx] });
              }
            }
            break;
          case "slice":
            if (Array.isArray(s.value)) {
              const len = s.value.length;
              const step = seg.step ?? 1;
              if (step === 0) throw new Error("Slice step cannot be 0.");
              const norm = (n: number | undefined, d: number) => (n === undefined ? d : n < 0 ? Math.max(0, len + n) : Math.min(n, len));
              if (step > 0) for (let i = norm(seg.start, 0); i < norm(seg.end, len); i += step) next.push({ value: s.value[i] as JsonValue, path: [...s.path, i] });
              else for (let i = seg.start === undefined ? len - 1 : norm(seg.start, len - 1); i > (seg.end === undefined ? -1 : norm(seg.end, -1)); i += step) next.push({ value: s.value[i] as JsonValue, path: [...s.path, i] });
            }
            break;
          case "filter":
            for (const child of childrenOf(s.value, s.path)) {
              let target: unknown = child.value;
              for (const p of seg.path) target = target && typeof target === "object" && !Array.isArray(target) && Object.hasOwn(target, p) ? (target as Record<string, unknown>)[p] : undefined;
              if (compare(target, seg.op, seg.value)) next.push(child);
            }
            break;
        }
        if (next.length > limit) break;
      }
    }
    nodes = next.slice(0, limit);
  }
  return nodes.map((n) => ({ path: formatPath(n.path), value: n.value }));
}
