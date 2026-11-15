import { MAX_ROWS } from "../address";
import type { Cell, Scalar, Workbook } from "../model";
import { dateToSerial, isError, parsePlainNumber, roundForDisplay, serialToDate, validYmd, type ErrorValue, type Value } from "../values";
import { FormulaSyntaxError, functionNames, parseFormula, type FormulaError, type Node } from "./parser";

/*
 * Formula interpreter. Values are numbers, text, booleans, blanks (null) or
 * errors. Every cell is computed at most once per Engine (memoised), and a
 * cell that depends on itself, directly or through others, is #CIRC!.
 * Formulas are parsed once and cached by their text.
 */

type RangeArg = { range: Value[][] };
type Arg = Value | RangeArg;
const isRange = (a: Arg): a is RangeArg => typeof a === "object" && a !== null && "range" in a;

const err = (error: FormulaError, message?: string): ErrorValue => ({ error, message });

/* ------------------------------ Parse cache ------------------------------ */

const parseCache = new Map<string, Node | FormulaSyntaxError>();

export function parseCached(text: string): Node | FormulaSyntaxError {
  let hit = parseCache.get(text);
  if (hit) return hit;
  try {
    hit = parseFormula(text);
  } catch (e) {
    hit = e instanceof FormulaSyntaxError ? e : new FormulaSyntaxError(String(e));
  }
  if (parseCache.size > 20_000) parseCache.clear();
  parseCache.set(text, hit);
  return hit;
}

/* -------------------------------- Coercion -------------------------------- */

export function toNumber(v: Value): number | ErrorValue {
  if (v === null) return 0;
  if (isError(v)) return v;
  if (typeof v === "boolean") return v ? 1 : 0;
  if (typeof v === "number") return v;
  const s = v.trim();
  if (!s) return err("#VALUE!", "Text can't be used as a number.");
  const n = parsePlainNumber(s) ?? (/^[+-]?\d+(\.\d+)?$/.test(s) ? Number(s) : null);
  if (n !== null) return n;
  const pct = /^([+-]?\d*\.?\d+)%$/.exec(s);
  if (pct) return Number(pct[1]) / 100;
  const iso = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (iso && validYmd(+iso[1]!, +iso[2]!, +iso[3]!)) return dateToSerial(+iso[1]!, +iso[2]!, +iso[3]!);
  return err("#VALUE!", `“${s.length > 20 ? `${s.slice(0, 20)}…` : s}” is not a number.`);
}

export function toText(v: Value): string | ErrorValue {
  if (v === null) return "";
  if (isError(v)) return v;
  if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
  if (typeof v === "number") return String(roundForDisplay(v));
  return v;
}

export function toBool(v: Value): boolean | ErrorValue {
  if (v === null) return false;
  if (isError(v)) return v;
  if (typeof v === "boolean") return v;
  if (typeof v === "number") return v !== 0;
  const s = v.trim().toUpperCase();
  if (s === "TRUE") return true;
  if (s === "FALSE") return false;
  return err("#VALUE!", "Expected TRUE or FALSE.");
}

const typeRank = (v: Scalar) => (typeof v === "number" ? 0 : typeof v === "string" ? 1 : 2);

/** Spreadsheet comparison: numbers < text < booleans; text is case-insensitive; blank equals 0 / "" / FALSE. */
export function compareValues(a: Value, b: Value): number {
  if (a === null && b === null) return 0;
  if (a === null) a = typeof b === "string" ? "" : typeof b === "boolean" ? false : 0;
  if (b === null) b = typeof a === "string" ? "" : typeof a === "boolean" ? false : 0;
  const x = a as Scalar;
  const y = b as Scalar;
  const rx = typeRank(x);
  const ry = typeRank(y);
  if (rx !== ry) return rx - ry;
  if (typeof x === "string") {
    const l = x.toLowerCase();
    const r = (y as string).toLowerCase();
    return l < r ? -1 : l > r ? 1 : 0;
  }
  return x === y ? 0 : (x as number) < (y as number) ? -1 : 1;
}

/* --------------------------------- Criteria -------------------------------- */

/** Criteria like ">5", "<>x", "=", "ap*", 10 for COUNTIF/SUMIF/AVERAGEIF. */
export function makeCriteria(c: Value): (v: Value) => boolean {
  if (c === null) return (v) => v === null || v === "";
  if (typeof c === "number" || typeof c === "boolean") return (v) => v !== null && !isError(v) && compareValues(v, c) === 0 && typeof v === typeof c;
  if (isError(c)) return (v) => isError(v) && v.error === c.error;
  const m = /^(<=|>=|<>|<|>|=)?(.*)$/s.exec(c)!;
  const op = m[1] ?? "=";
  const rest = m[2]!;
  const num = rest.trim() === "" ? null : (parsePlainNumber(rest.trim()) ?? (/^[+-]?\d+(\.\d+)?$/.test(rest.trim()) ? Number(rest.trim()) : null));
  if (num !== null) {
    return (v) => {
      if (typeof v !== "number") return op === "<>" ? true : false;
      const d = v - num;
      return op === "=" ? d === 0 : op === "<>" ? d !== 0 : op === "<" ? d < 0 : op === ">" ? d > 0 : op === "<=" ? d <= 0 : d >= 0;
    };
  }
  if (rest === "") {
    if (op === "=") return (v) => v === null || v === "";
    if (op === "<>") return (v) => v !== null && v !== "";
  }
  const hasWild = /[*?]/.test(rest);
  const pattern = hasWild
    ? new RegExp(`^${rest.replace(/~([*?~])|([.+^${}()|[\]\\])|(\*)|(\?)/g, (_, esc, special, star, q) => (esc ? `\\${esc}` : special ? `\\${special}` : star ? "[\\s\\S]*" : q ? "[\\s\\S]" : ""))}$`, "i")
    : null;
  const eq = (v: Value) => {
    if (v === null || isError(v)) return false;
    const t = typeof v === "boolean" ? (v ? "TRUE" : "FALSE") : String(v);
    return pattern ? pattern.test(t) : t.toLowerCase() === rest.toLowerCase();
  };
  if (op === "=") return eq;
  if (op === "<>") return (v) => !eq(v);
  return (v) => {
    if (typeof v !== "string") return false;
    const r = compareValues(v, rest);
    return op === "<" ? r < 0 : op === ">" ? r > 0 : op === "<=" ? r <= 0 : r >= 0;
  };
}

/* --------------------------------- Helpers --------------------------------- */

/** Numbers to aggregate: from ranges only numbers count; direct arguments are coerced. */
function collectNumbers(args: Arg[]): number[] | ErrorValue {
  const out: number[] = [];
  for (const a of args) {
    if (isRange(a)) {
      for (const row of a.range)
        for (const v of row) {
          if (isError(v)) return v;
          if (typeof v === "number") out.push(v);
        }
    } else {
      if (a === null) continue;
      const n = toNumber(a);
      if (isError(n)) return n;
      out.push(n);
    }
  }
  return out;
}

function flat(a: Arg): Value[] {
  return isRange(a) ? a.range.flat() : [a];
}

function scalar(a: Arg | undefined): Value {
  if (a === undefined) return null;
  if (!isRange(a)) return a;
  // A range used where one value is expected: only a single cell is allowed.
  if (a.range.length === 1 && a.range[0]!.length === 1) return a.range[0]![0]!;
  return err("#VALUE!", "A range was used where one value is expected.");
}

function num(a: Arg | undefined): number | ErrorValue {
  return toNumber(scalar(a));
}

function finite(n: number): Value {
  return Number.isFinite(n) ? n : err("#NUM!", "The result is too large or not a number.");
}

function roundHalfAway(x: number, digits: number): number {
  const d = Math.trunc(digits);
  const sign = x < 0 ? -1 : 1;
  const r = Number(`${Math.round(Number(`${Math.abs(x)}e${d}`))}e${-d}`);
  return Number.isFinite(r) ? sign * r : sign * Math.round(Math.abs(x) * 10 ** d) / 10 ** d;
}

function roundDir(x: number, digits: number, up: boolean): number {
  const f = 10 ** Math.trunc(digits);
  const scaled = Number((Math.abs(x) * f).toPrecision(15));
  const r = (up ? Math.ceil(scaled) : Math.floor(scaled)) / f;
  return x < 0 ? -r : r;
}

type Fn = (args: Arg[], engine: Engine) => Value;

function argCount(name: string, args: Arg[], min: number, max = min): ErrorValue | null {
  if (args.length < min || args.length > max) {
    const range = min === max ? `${min}` : max === Infinity ? `at least ${min}` : `${min}–${max}`;
    return err("#VALUE!", `${name} needs ${range} argument${max === 1 && min === 1 ? "" : "s"}.`);
  }
  return null;
}

function textFn(name: string, min: number, max: number, fn: (texts: string[], nums: (i: number) => number | ErrorValue) => Value): Fn {
  return (args) => {
    const bad = argCount(name, args, min, max);
    if (bad) return bad;
    const texts: string[] = [];
    for (const a of args) {
      const t = toText(scalar(a));
      if (isError(t)) return t;
      texts.push(t);
    }
    return fn(texts, (i) => num(args[i]));
  };
}

function ifAggregate(name: string, kind: "sum" | "count" | "avg"): Fn {
  return (args) => {
    const bad = argCount(name, args, 2, kind === "count" ? 2 : 3);
    if (bad) return bad;
    const range = args[0]!;
    if (!isRange(range)) return err("#VALUE!", `${name} needs a range as its first argument.`);
    const crit = scalar(args[1]);
    if (isError(crit)) return crit;
    const test = makeCriteria(crit);
    const target = args[2] !== undefined ? args[2] : range;
    if (!isRange(target)) return err("#VALUE!", `${name} needs a range to add up.`);
    let matched = 0;
    let sum = 0;
    let numbers = 0;
    range.range.forEach((row, r) =>
      row.forEach((v, c) => {
        if (!test(v)) return;
        matched++;
        // The value to add sits at the same position in the sum range; only numbers count.
        const t = target.range[r]?.[c];
        if (typeof t === "number") {
          sum += t;
          numbers++;
        }
      }),
    );
    if (kind === "count") return matched;
    if (kind === "sum") return finite(sum);
    return numbers ? sum / numbers : err("#DIV/0!", "No numbers matched, so there is nothing to average.");
  };
}

const FUNCTIONS: Record<string, Fn> = {
  SUM: (args) => {
    const ns = collectNumbers(args);
    return isError(ns) ? ns : finite(ns.reduce((a, b) => a + b, 0));
  },
  AVERAGE: (args) => {
    const ns = collectNumbers(args);
    if (isError(ns)) return ns;
    return ns.length ? finite(ns.reduce((a, b) => a + b, 0) / ns.length) : err("#DIV/0!", "There are no numbers to average.");
  },
  MIN: (args) => {
    const ns = collectNumbers(args);
    return isError(ns) ? ns : ns.length ? Math.min(...ns) : 0;
  },
  MAX: (args) => {
    const ns = collectNumbers(args);
    return isError(ns) ? ns : ns.length ? Math.max(...ns) : 0;
  },
  PRODUCT: (args) => {
    const ns = collectNumbers(args);
    return isError(ns) ? ns : ns.length ? finite(ns.reduce((a, b) => a * b, 1)) : 0;
  },
  MEDIAN: (args) => {
    const ns = collectNumbers(args);
    if (isError(ns)) return ns;
    if (!ns.length) return err("#NUM!", "There are no numbers.");
    const s = [...ns].sort((a, b) => a - b);
    const m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2;
  },
  COUNT: (args) => {
    let n = 0;
    for (const a of args) {
      if (isRange(a)) n += a.range.flat().filter((v) => typeof v === "number").length;
      else if (a !== null && !isError(toNumber(a))) n++;
    }
    return n;
  },
  COUNTA: (args) => args.flatMap(flat).filter((v) => v !== null && v !== "").length,
  COUNTBLANK: (args) => {
    const bad = argCount("COUNTBLANK", args, 1);
    if (bad) return bad;
    return flat(args[0]!).filter((v) => v === null || v === "").length;
  },
  ROUND: (args) => {
    const bad = argCount("ROUND", args, 1, 2);
    if (bad) return bad;
    const x = num(args[0]);
    const d = args[1] === undefined ? 0 : num(args[1]);
    if (isError(x)) return x;
    if (isError(d)) return d;
    return finite(roundHalfAway(x, d));
  },
  ROUNDUP: (args) => {
    const bad = argCount("ROUNDUP", args, 1, 2);
    if (bad) return bad;
    const x = num(args[0]);
    const d = args[1] === undefined ? 0 : num(args[1]);
    if (isError(x)) return x;
    if (isError(d)) return d;
    return finite(roundDir(x, d, true));
  },
  ROUNDDOWN: (args) => {
    const bad = argCount("ROUNDDOWN", args, 1, 2);
    if (bad) return bad;
    const x = num(args[0]);
    const d = args[1] === undefined ? 0 : num(args[1]);
    if (isError(x)) return x;
    if (isError(d)) return d;
    return finite(roundDir(x, d, false));
  },
  INT: (args) => {
    const bad = argCount("INT", args, 1);
    if (bad) return bad;
    const x = num(args[0]);
    return isError(x) ? x : Math.floor(x);
  },
  ABS: (args) => {
    const bad = argCount("ABS", args, 1);
    if (bad) return bad;
    const x = num(args[0]);
    return isError(x) ? x : Math.abs(x);
  },
  MOD: (args) => {
    const bad = argCount("MOD", args, 2);
    if (bad) return bad;
    const x = num(args[0]);
    const y = num(args[1]);
    if (isError(x)) return x;
    if (isError(y)) return y;
    if (y === 0) return err("#DIV/0!", "MOD can't divide by zero.");
    return finite(x - y * Math.floor(x / y));
  },
  POWER: (args) => {
    const bad = argCount("POWER", args, 2);
    if (bad) return bad;
    const x = num(args[0]);
    const y = num(args[1]);
    if (isError(x)) return x;
    if (isError(y)) return y;
    return power(x, y);
  },
  SQRT: (args) => {
    const bad = argCount("SQRT", args, 1);
    if (bad) return bad;
    const x = num(args[0]);
    if (isError(x)) return x;
    return x < 0 ? err("#NUM!", "SQRT of a negative number.") : Math.sqrt(x);
  },
  AND: (args) => logical("AND", args, (a, b) => a && b, true),
  OR: (args) => logical("OR", args, (a, b) => a || b, false),
  NOT: (args) => {
    const bad = argCount("NOT", args, 1);
    if (bad) return bad;
    const b = toBool(scalar(args[0]));
    return isError(b) ? b : !b;
  },
  TRUE: () => true,
  FALSE: () => false,
  SUMIF: ifAggregate("SUMIF", "sum"),
  COUNTIF: ifAggregate("COUNTIF", "count"),
  AVERAGEIF: ifAggregate("AVERAGEIF", "avg"),
  LEN: textFn("LEN", 1, 1, ([t]) => [...t!].length),
  UPPER: textFn("UPPER", 1, 1, ([t]) => t!.toUpperCase()),
  LOWER: textFn("LOWER", 1, 1, ([t]) => t!.toLowerCase()),
  PROPER: textFn("PROPER", 1, 1, ([t]) => t!.toLowerCase().replace(/(^|[^\p{L}])(\p{L})/gu, (_, a: string, b: string) => a + b.toUpperCase())),
  TRIM: textFn("TRIM", 1, 1, ([t]) => t!.trim().replace(/ {2,}/g, " ")),
  LEFT: textFn("LEFT", 1, 2, (t, n) => {
    const k = t.length > 1 ? n(1) : 1;
    if (isError(k)) return k;
    return k < 0 ? err("#VALUE!", "LEFT can't take a negative count.") : [...t[0]!].slice(0, Math.floor(k)).join("");
  }),
  RIGHT: textFn("RIGHT", 1, 2, (t, n) => {
    const k = t.length > 1 ? n(1) : 1;
    if (isError(k)) return k;
    if (k < 0) return err("#VALUE!", "RIGHT can't take a negative count.");
    const chars = [...t[0]!];
    return Math.floor(k) === 0 ? "" : chars.slice(-Math.floor(k)).join("");
  }),
  MID: textFn("MID", 3, 3, (t, n) => {
    const start = n(1);
    const len = n(2);
    if (isError(start)) return start;
    if (isError(len)) return len;
    if (start < 1 || len < 0) return err("#VALUE!", "MID needs a start of at least 1 and a length of at least 0.");
    return [...t[0]!].slice(Math.floor(start) - 1, Math.floor(start) - 1 + Math.floor(len)).join("");
  }),
  CONCAT: (args) => {
    let out = "";
    for (const v of args.flatMap(flat)) {
      const t = toText(v);
      if (isError(t)) return t;
      out += t;
    }
    return out.length > 32_767 ? err("#VALUE!", "The text is longer than 32,767 characters.") : out;
  },
  CONCATENATE: (args, e) => FUNCTIONS.CONCAT!(args.map(scalar), e),
  VALUE: (args) => {
    const bad = argCount("VALUE", args, 1);
    if (bad) return bad;
    return toNumber(scalar(args[0]));
  },
  ISBLANK: (args) => (argCount("ISBLANK", args, 1) ?? scalar(args[0]) === null),
  ISNUMBER: (args) => (argCount("ISNUMBER", args, 1) ?? typeof scalar(args[0]) === "number"),
  ISTEXT: (args) => (argCount("ISTEXT", args, 1) ?? typeof scalar(args[0]) === "string"),
  ISERROR: (args) => (argCount("ISERROR", args, 1) ?? isError(scalar(args[0]))),
  DATE: (args) => {
    const bad = argCount("DATE", args, 3);
    if (bad) return bad;
    const [y, m, d] = [num(args[0]), num(args[1]), num(args[2])];
    if (isError(y)) return y;
    if (isError(m)) return m;
    if (isError(d)) return d;
    // Months and days may overflow (DATE(2026,13,1) = 2027-01-01), as in spreadsheets.
    const t = Date.UTC(Math.trunc(y), Math.trunc(m) - 1, Math.trunc(d));
    const serial = (t - Date.UTC(1899, 11, 30)) / 86_400_000;
    return serial < 1 ? err("#NUM!", "The date is before 1900.") : serial;
  },
  YEAR: (args) => datePart("YEAR", args, (d) => d.getUTCFullYear()),
  MONTH: (args) => datePart("MONTH", args, (d) => d.getUTCMonth() + 1),
  DAY: (args) => datePart("DAY", args, (d) => d.getUTCDate()),
  TODAY: (args, e) => (argCount("TODAY", args, 0) ?? Math.floor(e.nowSerial())),
  NOW: (args, e) => (argCount("NOW", args, 0) ?? e.nowSerial()),
};

function datePart(name: string, args: Arg[], fn: (d: Date) => number): Value {
  const bad = argCount(name, args, 1);
  if (bad) return bad;
  const x = num(args[0]);
  if (isError(x)) return x;
  if (x < 0) return err("#NUM!", "Dates can't be negative.");
  return fn(serialToDate(x));
}

function logical(name: string, args: Arg[], op: (a: boolean, b: boolean) => boolean, start: boolean): Value {
  if (!args.length) return err("#VALUE!", `${name} needs at least one argument.`);
  let acc = start;
  let seen = false;
  for (const v of args.flatMap(flat)) {
    if (isError(v)) return v;
    if (v === null || typeof v === "string") continue; // text and blanks in ranges are ignored
    acc = op(acc, typeof v === "boolean" ? v : v !== 0);
    seen = true;
  }
  return seen ? acc : err("#VALUE!", `${name} found no TRUE/FALSE values.`);
}

function power(x: number, y: number): Value {
  if (x === 0 && y < 0) return err("#DIV/0!", "Zero can't be raised to a negative power.");
  const r = x ** y;
  return Number.isNaN(r) ? err("#NUM!", "The power has no real result.") : finite(r);
}

export const SUPPORTED_FUNCTIONS = [...Object.keys(FUNCTIONS), "IF", "IFERROR"].sort();
const SUPPORTED = new Set(SUPPORTED_FUNCTIONS);

/** Functions in a formula that Toolnest can't evaluate (empty when all are supported or it doesn't parse). */
export function unsupportedFunctions(formula: string): string[] {
  const ast = parseCached(formula);
  if (ast instanceof FormulaSyntaxError) return [];
  return [...functionNames(ast)].filter((n) => !SUPPORTED.has(n));
}

/* --------------------------------- Engine --------------------------------- */

export interface EngineOptions {
  /** Current time as a spreadsheet serial (for TODAY/NOW). */
  now?: () => number;
}

/** Computes cell values for one version of a workbook. Create a new Engine after every change. */
export class Engine {
  private readonly memo = new Map<string, Value>();
  private readonly stack = new Set<string>();
  private readonly sheetIndex = new Map<string, number>();
  private readonly options: EngineOptions;

  constructor(
    readonly wb: Workbook,
    options: EngineOptions = {},
  ) {
    wb.sheets.forEach((s, i) => this.sheetIndex.set(s.name.toLowerCase(), i));
    this.options = options;
  }

  nowSerial(): number {
    if (this.options.now) return this.options.now();
    const d = new Date();
    // Local wall-clock time, like a desktop spreadsheet.
    return dateToSerial(d.getFullYear(), d.getMonth() + 1, d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds());
  }

  private cell(s: number, r: number, c: number): Cell | undefined {
    return this.wb.sheets[s]?.cells[r]?.[c];
  }

  private readonly lastRows = new Map<number, number>();

  /** Last row index that exists on a sheet (grid size or furthest cell). */
  private lastRow(s: number): number {
    let last = this.lastRows.get(s);
    if (last === undefined) {
      const sh = this.wb.sheets[s]!;
      last = sh.rowCount - 1;
      for (const k in sh.cells) if (Number(k) > last) last = Number(k);
      this.lastRows.set(s, last);
    }
    return last;
  }

  /** The value of a cell (constants as stored, formulas computed). */
  value(s: number, r: number, c: number): Value {
    const cell = this.cell(s, r, c);
    if (!cell) return null;
    if (cell.f === undefined) return cell.v ?? null;
    const key = `${s}:${r}:${c}`;
    const hit = this.memo.get(key);
    if (hit !== undefined) return hit;
    if (this.stack.has(key)) return err("#CIRC!", "This formula refers to itself (circular reference).");
    this.stack.add(key);
    let v: Value;
    try {
      v = this.evaluateFormula(cell.f, s);
    } catch (e) {
      // A chain of thousands of formulas, each using the next, can exhaust the call stack.
      if (!(e instanceof RangeError)) throw e;
      v = err("#NUM!", "This chain of formulas is too long to calculate. Split it into smaller steps.");
    } finally {
      this.stack.delete(key);
    }
    // Formulas Toolnest can't evaluate keep the value the file was saved with.
    if (isError(v) && v.error === "#NAME?" && cell.c !== undefined && (parseCached(cell.f) instanceof FormulaSyntaxError || unsupportedFunctions(cell.f).length)) v = cell.c;
    if (isError(v) && v.error === "#CIRC!") {
      // Every cell on the cycle reports the circular reference.
      this.memo.set(key, v);
      return v;
    }
    this.memo.set(key, v);
    return v;
  }

  /** Evaluates formula text in the context of sheet `s`. */
  evaluateFormula(formula: string, s: number): Value {
    const ast = parseCached(formula);
    if (ast instanceof FormulaSyntaxError) return err("#NAME?", `The formula can't be read: ${ast.message}`);
    const v = this.eval(ast, s);
    if (isRange(v)) {
      // A bare range like =A1:A3 shows its first value (no array spilling).
      return v.range.length === 1 && v.range[0]!.length === 1 ? v.range[0]![0]! : err("#VALUE!", "A range can't be shown in one cell. Wrap it in a function such as SUM.");
    }
    return v === null ? 0 : v;
  }

  private sheetFor(name: string | undefined, current: number): number | ErrorValue {
    if (name === undefined) return current;
    const i = this.sheetIndex.get(name.toLowerCase());
    return i === undefined ? err("#REF!", `There is no sheet called “${name}”.`) : i;
  }

  private eval(node: Node, s: number): Arg {
    switch (node.type) {
      case "num":
        return node.value;
      case "str":
        return node.value;
      case "bool":
        return node.value;
      case "err":
        return err(node.value);
      case "name":
        return err("#NAME?", `“${node.name}” is not a known name or function.`);
      case "paren":
        return this.eval(node.arg, s);
      case "ref": {
        const sheet = this.sheetFor(node.sheet, s);
        if (isError(sheet)) return sheet;
        return this.value(sheet, node.ref.row, node.ref.col);
      }
      case "range": {
        const sheet = this.sheetFor(node.sheet, s);
        if (isError(sheet)) return sheet;
        let r1 = Math.max(node.start.row, node.end.row);
        const r0 = Math.min(node.start.row, node.end.row);
        const c0 = Math.min(node.start.col, node.end.col);
        const c1 = Math.max(node.start.col, node.end.col);
        // Whole columns (A:A, or ranges to the last row) only read rows the sheet has.
        if (node.wholeCols || r1 >= MAX_ROWS - 1) r1 = Math.min(r1, this.lastRow(sheet));
        if (r1 < r0) return { range: [] };
        if ((r1 - r0 + 1) * (c1 - c0 + 1) > 2_000_000) return err("#VALUE!", "The range is too large to calculate in the browser.");
        const range: Value[][] = [];
        for (let r = r0; r <= r1; r++) {
          const row: Value[] = [];
          for (let c = c0; c <= c1; c++) row.push(this.value(sheet, r, c));
          range.push(row);
        }
        return { range };
      }
      case "unary": {
        const v = toNumber(this.single(node.arg, s));
        if (isError(v)) return v;
        return node.op === "-" ? -v : v;
      }
      case "percent": {
        const v = toNumber(this.single(node.arg, s));
        return isError(v) ? v : v / 100;
      }
      case "bin":
        return this.binary(node.op, this.single(node.left, s), this.single(node.right, s));
      case "call":
        return this.call(node, s);
    }
  }

  private single(node: Node, s: number): Value {
    return scalar(this.eval(node, s));
  }

  private binary(op: string, l: Value, r: Value): Value {
    if (op === "&") {
      const a = toText(l);
      if (isError(a)) return a;
      const b = toText(r);
      if (isError(b)) return b;
      return a + b;
    }
    if (["=", "<>", "<", ">", "<=", ">="].includes(op)) {
      if (isError(l)) return l;
      if (isError(r)) return r;
      const c = compareValues(l, r);
      return op === "=" ? c === 0 : op === "<>" ? c !== 0 : op === "<" ? c < 0 : op === ">" ? c > 0 : op === "<=" ? c <= 0 : c >= 0;
    }
    const a = toNumber(l);
    if (isError(a)) return a;
    const b = toNumber(r);
    if (isError(b)) return b;
    switch (op) {
      case "+":
        return finite(a + b);
      case "-":
        return finite(a - b);
      case "*":
        return finite(a * b);
      case "/":
        return b === 0 ? err("#DIV/0!", "Division by zero.") : finite(a / b);
      case "^":
        return power(a, b);
    }
    return err("#VALUE!");
  }

  private call(node: Extract<Node, { type: "call" }>, s: number): Arg {
    const name = node.name;
    if (name === "IF") {
      if (node.args.length < 2 || node.args.length > 3) return err("#VALUE!", "IF needs 2 or 3 arguments.");
      const cond = toBool(this.single(node.args[0]!, s));
      if (isError(cond)) return cond;
      if (cond) return this.single(node.args[1]!, s) ?? 0;
      return node.args[2] ? (this.single(node.args[2], s) ?? 0) : false;
    }
    if (name === "IFERROR") {
      if (node.args.length !== 2) return err("#VALUE!", "IFERROR needs 2 arguments.");
      const v = this.single(node.args[0]!, s);
      return isError(v) ? (this.single(node.args[1]!, s) ?? 0) : (v ?? 0);
    }
    const fn = FUNCTIONS[name];
    if (!fn) return err("#NAME?", `Toolnest doesn't support the function ${name}.`);
    const args = node.args.map((a) => this.eval(a, s));
    // Errors in direct (non-range) arguments propagate, except for IS* checks.
    if (!name.startsWith("IS")) {
      for (const a of args) if (!isRange(a) && isError(a)) return a;
    }
    return fn(args, this);
  }
}
