import { colIndex, colName, MAX_ROWS, quoteSheetName, type CellRef } from "../address";

/*
 * Formula lexer and parser with an explicit grammar. Formulas are never
 * run as JavaScript (no eval/Function): they are parsed into a small AST
 * and interpreted by evaluate.ts.
 *
 *   formula    := expr
 *   expr       := compare
 *   compare    := concat (("=" | "<>" | "<" | ">" | "<=" | ">=") concat)*
 *   concat     := additive ("&" additive)*
 *   additive   := term (("+" | "-") term)*
 *   term       := power (("*" | "/") power)*
 *   power      := unary ("^" unary)*
 *   unary      := ("-" | "+") unary | postfix
 *   postfix    := primary "%"*
 *   primary    := NUMBER | STRING | TRUE | FALSE | ERROR
 *               | reference | range | NAME "(" args? ")" | "(" expr ")"
 *   reference  := [sheet "!"] ["$"] COL ["$"] ROW
 *   range      := reference ":" reference | [sheet "!"] COL ":" COL
 *   sheet      := NAME | "'" quoted name "'"
 *
 * As in spreadsheets, unary minus binds tighter than "^" (=-2^2 is 4).
 */

export type FormulaError = "#DIV/0!" | "#VALUE!" | "#REF!" | "#NAME?" | "#N/A" | "#NUM!" | "#NULL!" | "#CIRC!";
export const ERROR_CODES: FormulaError[] = ["#DIV/0!", "#VALUE!", "#REF!", "#NAME?", "#N/A", "#NUM!", "#NULL!", "#CIRC!"];

export type Node =
  | { type: "num"; value: number }
  | { type: "str"; value: string }
  | { type: "bool"; value: boolean }
  | { type: "err"; value: FormulaError }
  | { type: "ref"; sheet?: string; ref: CellRef }
  | { type: "range"; sheet?: string; start: CellRef; end: CellRef; wholeCols?: boolean }
  | { type: "call"; name: string; args: Node[] }
  | { type: "bin"; op: string; left: Node; right: Node }
  | { type: "unary"; op: "-" | "+"; arg: Node }
  | { type: "percent"; arg: Node }
  | { type: "paren"; arg: Node }
  | { type: "name"; name: string };

export class FormulaSyntaxError extends Error {}

type Token =
  | { t: "num"; v: number; text: string }
  | { t: "str"; v: string }
  | { t: "bool"; v: boolean }
  | { t: "err"; v: FormulaError }
  | { t: "ref"; sheet?: string; text: string }
  | { t: "colrange"; sheet?: string; a: string; b: string }
  | { t: "name"; v: string }
  | { t: "op"; v: string }
  | { t: "("; }
  | { t: ")"; }
  | { t: ","; }
  | { t: ":"; };

const REF_TEXT = /^\$?[A-Za-z]{1,3}\$?\d{1,7}/;
const COLRANGE_TEXT = /^(\$?[A-Za-z]{1,3}):(\$?[A-Za-z]{1,3})(?![A-Za-z0-9_])/;

function readSheetPrefix(src: string, i: number): { sheet: string; next: number } | null {
  if (src[i] === "'") {
    let j = i + 1;
    let name = "";
    while (j < src.length) {
      if (src[j] === "'") {
        if (src[j + 1] === "'") {
          name += "'";
          j += 2;
          continue;
        }
        break;
      }
      name += src[j];
      j++;
    }
    if (src[j] !== "'" || src[j + 1] !== "!") return null;
    return { sheet: name, next: j + 2 };
  }
  const m = /^([A-Za-z_][A-Za-z0-9_.]*)!/.exec(src.slice(i));
  return m ? { sheet: m[1]!, next: i + m[0].length } : null;
}

export function tokenize(src: string): Token[] {
  const out: Token[] = [];
  let i = 0;
  while (i < src.length) {
    const ch = src[i]!;
    if (/\s/.test(ch)) {
      i++;
      continue;
    }
    if (ch === '"') {
      let j = i + 1;
      let s = "";
      for (;;) {
        if (j >= src.length) throw new FormulaSyntaxError("A text value in quotes is not closed.");
        if (src[j] === '"') {
          if (src[j + 1] === '"') {
            s += '"';
            j += 2;
            continue;
          }
          break;
        }
        s += src[j];
        j++;
      }
      out.push({ t: "str", v: s });
      i = j + 1;
      continue;
    }
    if (ch === "#") {
      const err = ERROR_CODES.find((e) => src.slice(i, i + e.length).toUpperCase() === e);
      if (!err) throw new FormulaSyntaxError(`Unknown error value at “${src.slice(i, i + 8)}”.`);
      out.push({ t: "err", v: err });
      i += err.length;
      continue;
    }
    const num = /^(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?/.exec(src.slice(i));
    if (num) {
      // "2A" lexes as 2 then a name, which the parser rejects.
      out.push({ t: "num", v: Number(num[0]), text: num[0] });
      i += num[0].length;
      continue;
    }
    if (ch === "'" || /[A-Za-z_$]/.test(ch)) {
      const prefix = readSheetPrefix(src, i);
      const start = prefix ? prefix.next : i;
      if (ch === "'" && !prefix) throw new FormulaSyntaxError("A quoted sheet name must be followed by “!”.");
      const rest = src.slice(start);
      const colRange = COLRANGE_TEXT.exec(rest);
      if (colRange && colIndex(colRange[1]!.replace("$", "")) >= 0 && colIndex(colRange[2]!.replace("$", "")) >= 0) {
        out.push({ t: "colrange", sheet: prefix?.sheet, a: colRange[1]!, b: colRange[2]! });
        i = start + colRange[0].length;
        continue;
      }
      const ref = REF_TEXT.exec(rest);
      if (ref && !/^[A-Za-z0-9_(]/.test(rest.slice(ref[0].length))) {
        out.push({ t: "ref", sheet: prefix?.sheet, text: ref[0] });
        i = start + ref[0].length;
        continue;
      }
      if (prefix) throw new FormulaSyntaxError(`Expected a cell reference after “${prefix.sheet}!”.`);
      const name = /^[A-Za-z_][A-Za-z0-9_.]*/.exec(rest);
      if (!name) throw new FormulaSyntaxError(`Unexpected “${ch}”.`);
      const upper = name[0].toUpperCase();
      if (upper === "TRUE" || upper === "FALSE") {
        // TRUE( / FALSE( are functions; bare TRUE/FALSE are literals.
        const after = rest.slice(name[0].length).trimStart();
        if (after[0] !== "(") {
          out.push({ t: "bool", v: upper === "TRUE" });
          i = start + name[0].length;
          continue;
        }
      }
      out.push({ t: "name", v: name[0] });
      i = start + name[0].length;
      continue;
    }
    const two = src.slice(i, i + 2);
    if (two === "<>" || two === "<=" || two === ">=") {
      out.push({ t: "op", v: two });
      i += 2;
      continue;
    }
    if ("+-*/^&=<>%".includes(ch)) {
      out.push({ t: "op", v: ch });
      i++;
      continue;
    }
    if (ch === "(" || ch === ")" || ch === "," || ch === ":") {
      out.push({ t: ch } as Token);
      i++;
      continue;
    }
    if (ch === ";") {
      // Some locales separate arguments with semicolons.
      out.push({ t: "," });
      i++;
      continue;
    }
    throw new FormulaSyntaxError(`Unexpected “${ch}”.`);
  }
  return out;
}

function toRef(text: string): CellRef {
  const m = /^(\$?)([A-Za-z]{1,3})(\$?)(\d{1,7})$/.exec(text)!;
  const col = colIndex(m[2]!);
  const row = Number(m[4]) - 1;
  if (col < 0 || row < 0 || row >= MAX_ROWS) throw new FormulaSyntaxError(`“${text}” is outside the sheet.`);
  return { row, col, absCol: m[1] === "$", absRow: m[3] === "$" };
}

const BINARY: Record<string, number> = { "=": 1, "<>": 1, "<": 1, ">": 1, "<=": 1, ">=": 1, "&": 2, "+": 3, "-": 3, "*": 4, "/": 4, "^": 5 };

export const MAX_FORMULA_LENGTH = 8192;
const MAX_DEPTH = 100;

/** Parses formula text (without "="). Throws FormulaSyntaxError. */
export function parseFormula(text: string): Node {
  if (text.length > MAX_FORMULA_LENGTH) throw new FormulaSyntaxError(`Formulas can be at most ${MAX_FORMULA_LENGTH} characters.`);
  const tokens = tokenize(text);
  let pos = 0;
  let depth = 0;
  const peek = () => tokens[pos];
  const next = () => tokens[pos++];
  const expect = (t: Token["t"], what: string) => {
    const tok = next();
    if (!tok || tok.t !== t) throw new FormulaSyntaxError(`Expected ${what}.`);
    return tok;
  };

  const binary = (minPrec: number): Node => {
    let left = unary();
    for (;;) {
      const tok = peek();
      if (!tok || tok.t !== "op" || !(tok.v in BINARY)) break;
      const prec = BINARY[tok.v]!;
      if (prec < minPrec) break;
      next();
      // "^" is left-associative in spreadsheets (2^3^2 = 64).
      const right = binary(prec + 1);
      left = { type: "bin", op: tok.v, left, right };
    }
    return left;
  };

  const unary = (): Node => {
    const tok = peek();
    if (tok && tok.t === "op" && (tok.v === "-" || tok.v === "+")) {
      next();
      if (++depth > MAX_DEPTH) throw new FormulaSyntaxError("The formula is nested too deeply.");
      const arg = unary();
      depth--;
      return { type: "unary", op: tok.v, arg };
    }
    let node = primary();
    while (peek()?.t === "op" && (peek() as { v: string }).v === "%") {
      next();
      node = { type: "percent", arg: node };
    }
    return node;
  };

  const primary = (): Node => {
    const tok = next();
    if (!tok) throw new FormulaSyntaxError("The formula ends too early.");
    switch (tok.t) {
      case "num":
        return { type: "num", value: tok.v };
      case "str":
        return { type: "str", value: tok.v };
      case "bool":
        return { type: "bool", value: tok.v };
      case "err":
        return { type: "err", value: tok.v };
      case "colrange": {
        const a = colIndex(tok.a.replace("$", ""));
        const b = colIndex(tok.b.replace("$", ""));
        return {
          type: "range",
          sheet: tok.sheet,
          wholeCols: true,
          start: { row: 0, col: Math.min(a, b), absRow: true, absCol: tok.a.startsWith("$") },
          end: { row: MAX_ROWS - 1, col: Math.max(a, b), absRow: true, absCol: tok.b.startsWith("$") },
        };
      }
      case "ref": {
        const start = toRef(tok.text);
        if (peek()?.t === ":") {
          next();
          const endTok = next();
          if (!endTok || endTok.t !== "ref") throw new FormulaSyntaxError("Expected a cell reference after “:”.");
          if (endTok.sheet && endTok.sheet !== tok.sheet) throw new FormulaSyntaxError("A range must stay on one sheet.");
          const end = toRef(endTok.text);
          return { type: "range", sheet: tok.sheet, start, end };
        }
        return { type: "ref", sheet: tok.sheet, ref: start };
      }
      case "name": {
        if (peek()?.t === "(") {
          next();
          if (++depth > MAX_DEPTH) throw new FormulaSyntaxError("The formula is nested too deeply.");
          const args: Node[] = [];
          if (peek()?.t !== ")") {
            for (;;) {
              // Empty arguments like IF(A1,,1) count as blank.
              if (peek()?.t === "," || peek()?.t === ")") args.push({ type: "str", value: "" });
              else args.push(binary(1));
              if (peek()?.t === ",") {
                next();
                continue;
              }
              break;
            }
          }
          expect(")", "“)” to close the function");
          depth--;
          return { type: "call", name: tok.v.toUpperCase(), args };
        }
        return { type: "name", name: tok.v };
      }
      case "(": {
        if (++depth > MAX_DEPTH) throw new FormulaSyntaxError("The formula is nested too deeply.");
        const inner = binary(1);
        expect(")", "a closing “)”");
        depth--;
        return { type: "paren", arg: inner };
      }
      default:
        throw new FormulaSyntaxError(`Unexpected ${tok.t === "op" ? `“${tok.v}”` : `“${tok.t}”`}.`);
    }
  };

  if (!tokens.length) throw new FormulaSyntaxError("The formula is empty.");
  const ast = binary(1);
  if (pos < tokens.length) {
    const tok = tokens[pos]!;
    throw new FormulaSyntaxError(`Unexpected ${"v" in tok ? `“${String(tok.v)}”` : `“${tok.t}”`} in the formula.`);
  }
  return ast;
}

/* ------------------------------ Printing back ------------------------------ */

function refText(r: CellRef): string {
  return `${r.absCol ? "$" : ""}${colName(r.col)}${r.absRow ? "$" : ""}${r.row + 1}`;
}

const sheetText = (s?: string) => (s === undefined ? "" : `${quoteSheetName(s)}!`);

function numText(n: number): string {
  return Number.isInteger(n) || Math.abs(n) >= 1e-6 ? String(n) : n.toExponential();
}

/** Prints an AST back to formula text (without "="). */
export function printFormula(node: Node): string {
  switch (node.type) {
    case "num":
      return numText(node.value);
    case "str":
      return `"${node.value.replace(/"/g, '""')}"`;
    case "bool":
      return node.value ? "TRUE" : "FALSE";
    case "err":
      return node.value;
    case "ref":
      return `${sheetText(node.sheet)}${refText(node.ref)}`;
    case "range":
      if (node.wholeCols) return `${sheetText(node.sheet)}${node.start.absCol ? "$" : ""}${colName(node.start.col)}:${node.end.absCol ? "$" : ""}${colName(node.end.col)}`;
      return `${sheetText(node.sheet)}${refText(node.start)}:${refText(node.end)}`;
    case "call":
      return `${node.name}(${node.args.map(printFormula).join(",")})`;
    case "bin":
      return `${printFormula(node.left)}${node.op}${printFormula(node.right)}`;
    case "unary":
      return `${node.op}${printFormula(node.arg)}`;
    case "percent":
      return `${printFormula(node.arg)}%`;
    case "paren":
      return `(${printFormula(node.arg)})`;
    case "name":
      return node.name;
  }
}

/** Rewrites every reference in a formula. Returning null turns it into #REF!. */
export function mapRefs(node: Node, fn: (ref: CellRef, sheet: string | undefined, part: "cell" | "start" | "end") => CellRef | null, sheetFn?: (sheet: string | undefined) => string | undefined | null): Node {
  const walk = (n: Node): Node => {
    switch (n.type) {
      case "ref": {
        const sheet = sheetFn ? sheetFn(n.sheet) : n.sheet;
        if (sheet === null) return { type: "err", value: "#REF!" };
        const ref = fn(n.ref, n.sheet, "cell");
        return ref ? { ...n, sheet, ref } : { type: "err", value: "#REF!" };
      }
      case "range": {
        const sheet = sheetFn ? sheetFn(n.sheet) : n.sheet;
        if (sheet === null) return { type: "err", value: "#REF!" };
        if (n.wholeCols) {
          const s = fn({ ...n.start, row: 0 }, n.sheet, "start");
          const e = fn({ ...n.end, row: 0 }, n.sheet, "end");
          if (!s || !e) return { type: "err", value: "#REF!" };
          return { ...n, sheet, start: { ...s, row: 0 }, end: { ...e, row: MAX_ROWS - 1 } };
        }
        const s = fn(n.start, n.sheet, "start");
        const e = fn(n.end, n.sheet, "end");
        if (!s || !e) return { type: "err", value: "#REF!" };
        return { ...n, sheet, start: s, end: e };
      }
      case "call":
        return { ...n, args: n.args.map(walk) };
      case "bin":
        return { ...n, left: walk(n.left), right: walk(n.right) };
      case "unary":
      case "percent":
      case "paren":
        return { ...n, arg: walk(n.arg) } as Node;
      default:
        return n;
    }
  };
  return walk(node);
}

/** Collects function names used in a formula (upper case). */
export function functionNames(node: Node, out = new Set<string>()): Set<string> {
  if (node.type === "call") {
    out.add(node.name);
    node.args.forEach((a) => functionNames(a, out));
  } else if (node.type === "bin") {
    functionNames(node.left, out);
    functionNames(node.right, out);
  } else if (node.type === "unary" || node.type === "percent" || node.type === "paren") functionNames(node.arg, out);
  return out;
}
