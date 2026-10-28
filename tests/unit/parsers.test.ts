import { describe, expect, it } from "vitest";
import {
  buildGitignore,
  buildQueryString,
  cleanText,
  compareSemver,
  describeCron,
  envToJson,
  htmlToMarkdown,
  jsonToTypeScript,
  looksSecret,
  markdownToPlainText,
  nextCronRuns,
  optimizeSvg,
  parseCron,
  parseEnv,
  parseHttpHeaders,
  parseQueryString,
  parseSemver,
  satisfies,
  semverDiff,
  slugToText,
} from "@/features/tools/transformations/parsers";
import { cleanCsv, columnType, parseCsv, sortRows, toCsv } from "@/features/tools/transformations/csv";
import { applyAspect, aspectLabel, buildIco, centeredCrop, clampCrop, compressionSummary, readIcoHeader, svgIntrinsicSize } from "@/features/tools/transformations/images";

const ts = (json: unknown, o: Partial<Parameters<typeof jsonToTypeScript>[1]> = {}) => jsonToTypeScript(JSON.stringify(json), { rootName: "Root", useType: false, optionalNulls: false, readonly: false, ...o });
const v = (s: string) => parseSemver(s)!;

describe("JSON to TypeScript", () => {
  it("infers nested interfaces and primitive types", () => {
    const r = ts({ id: 1, name: "Ana", active: true, address: { city: "Madrid" } });
    expect(r.error).toBeUndefined();
    expect(r.output).toContain("export interface Root {");
    expect(r.output).toContain("  id: number;");
    expect(r.output).toContain("  name: string;");
    expect(r.output).toContain("  active: boolean;");
    expect(r.output).toContain("  address: Address;");
    expect(r.output).toContain("export interface Address {");
    expect(r.output.indexOf("interface Root")).toBeLessThan(r.output.indexOf("interface Address"));
  });
  it("merges array elements and marks missing keys optional", () => {
    const r = ts({ users: [{ id: 1, email: "a@x" }, { id: 2 }] });
    expect(r.output).toContain("users: User[];");
    expect(r.output).toContain("  email?: string;");
    expect(r.output).toContain("  id: number;");
  });
  it("handles nulls, unions, empty arrays and odd keys", () => {
    const r = ts({ a: null, b: [1, "x"], c: [], "first-name": "z" });
    expect(r.output).toContain("a: null;");
    expect(r.output).toContain("b: Array<number | string>;");
    expect(r.output).toContain("c: unknown[];");
    expect(r.output).toContain('"first-name": string;');
    expect(ts({ a: null }, { optionalNulls: true }).output).toContain("a?: null;");
  });
  it("supports type aliases, readonly, root arrays and invalid JSON", () => {
    expect(ts({ a: 1 }, { useType: true }).output).toContain("export type Root = {");
    expect(ts({ a: 1 }, { readonly: true }).output).toContain("readonly a: number;");
    expect(ts([{ a: 1 }]).output).toContain("export type Root = RootItem[];");
    expect(ts(42).output).toContain("export type Root = number;");
    expect(jsonToTypeScript("{bad", { rootName: "Root", useType: false, optionalNulls: false, readonly: false }).error).toBeTruthy();
  });
});

describe("cron", () => {
  it("parses fields, names, ranges and steps", () => {
    const s = parseCron("*/15 9-17 * JAN,MAR mon-fri");
    expect(s.minute.values).toEqual([0, 15, 30, 45]);
    expect(s.hour.values).toEqual([9, 10, 11, 12, 13, 14, 15, 16, 17]);
    expect(s.month.values).toEqual([1, 3]);
    expect(s.dayOfWeek.values).toEqual([1, 2, 3, 4, 5]);
    expect(parseCron("0 0 * * 7").dayOfWeek.values).toEqual([0]);
    expect(parseCron("@daily").expression).toBe("0 0 * * *");
  });
  it("reports errors clearly", () => {
    expect(() => parseCron("* * *")).toThrow(/5 fields/);
    expect(() => parseCron("60 * * * *")).toThrow(/outside/);
    expect(() => parseCron("5-1 * * * *")).toThrow(/backwards/);
    expect(() => parseCron("*/0 * * * *")).toThrow(/at least 1/);
    expect(() => parseCron("x * * * *")).toThrow(/Invalid value/);
  });
  it("describes schedules in English", () => {
    expect(describeCron(parseCron("* * * * *"))).toBe("Every minute.");
    expect(describeCron(parseCron("0 9 * * 1-5"))).toBe("At 09:00, on Monday, Tuesday, Wednesday, Thursday and Friday.");
    expect(describeCron(parseCron("30 * * * *"))).toBe("At minute 30 of every hour.");
    expect(describeCron(parseCron("0 0 1 1 *"))).toContain("in January");
    expect(describeCron(parseCron("*/10 * * * *"))).toContain("Every 10 minutes");
  });
  it("finds the next runs, honouring day-of-month OR day-of-week", () => {
    const from = new Date(2024, 0, 1, 8, 30); // Monday
    const runs = nextCronRuns(parseCron("0 9 * * 1-5"), from, 3);
    expect(runs.map((r) => [r.getDate(), r.getHours(), r.getMinutes()])).toEqual([
      [1, 9, 0],
      [2, 9, 0],
      [3, 9, 0],
    ]);
    const either = nextCronRuns(parseCron("0 0 15 * 0"), new Date(2024, 0, 1), 2);
    expect(either.map((r) => r.getDate())).toEqual([7, 14]);
    expect(nextCronRuns(parseCron("0 0 30 2 *"), new Date(2024, 0, 1), 1)).toEqual([]);
  });
});

describe("semantic versions", () => {
  it("parses and compares with pre-release precedence", () => {
    expect(parseSemver("v1.2.3-beta.1+build.5")).toMatchObject({ major: 1, minor: 2, patch: 3, prerelease: ["beta", 1], build: ["build", "5"] });
    expect(parseSemver("1.2")).toBeNull();
    expect(parseSemver("01.2.3")).toBeNull();
    const sorted = ["1.0.0", "1.0.0-alpha", "1.0.0-alpha.1", "1.0.0-beta", "1.0.0-alpha.beta", "1.0.0-rc.1", "1.0.0-beta.11", "1.0.0-beta.2"].map(v).sort(compareSemver).map((x) => x.raw);
    expect(sorted).toEqual(["1.0.0-alpha", "1.0.0-alpha.1", "1.0.0-alpha.beta", "1.0.0-beta", "1.0.0-beta.2", "1.0.0-beta.11", "1.0.0-rc.1", "1.0.0"]);
    expect(compareSemver(v("1.0.0+a"), v("1.0.0+b"))).toBe(0);
    expect(compareSemver(v("2.0.0"), v("10.0.0"))).toBe(-1);
  });
  it("classifies differences", () => {
    expect(semverDiff(v("1.0.0"), v("2.0.0"))).toBe("major");
    expect(semverDiff(v("1.0.0"), v("1.1.0"))).toBe("minor");
    expect(semverDiff(v("1.0.0"), v("1.0.1"))).toBe("patch");
    expect(semverDiff(v("1.0.0-a"), v("1.0.0"))).toBe("prerelease");
    expect(semverDiff(v("1.0.0"), v("1.0.0"))).toBe("none");
  });
  it("evaluates ranges", () => {
    expect(satisfies(v("1.4.2"), "^1.2.0")).toBe(true);
    expect(satisfies(v("2.0.0"), "^1.2.0")).toBe(false);
    expect(satisfies(v("0.2.5"), "^0.2.1")).toBe(true);
    expect(satisfies(v("0.3.0"), "^0.2.1")).toBe(false);
    expect(satisfies(v("0.0.3"), "^0.0.3")).toBe(true);
    expect(satisfies(v("0.0.4"), "^0.0.3")).toBe(false);
    expect(satisfies(v("1.2.9"), "~1.2.3")).toBe(true);
    expect(satisfies(v("1.3.0"), "~1.2.3")).toBe(false);
    expect(satisfies(v("1.5.0"), ">=1.2.0 <2.0.0")).toBe(true);
    expect(satisfies(v("2.0.0"), ">=1.2.0 <2.0.0")).toBe(false);
    expect(satisfies(v("1.9.9"), "1.x")).toBe(true);
    expect(satisfies(v("2.1.0"), "1.x")).toBe(false);
    expect(satisfies(v("3.0.0"), "*")).toBe(true);
    expect(satisfies(v("1.0.0"), ">1.0.0")).toBe(false);
    expect(satisfies(v("1.0.0"), "<=1.0.0")).toBe(true);
  });
});

describe("HTTP headers", () => {
  it("parses headers, status line, continuations and warnings", () => {
    const r = parseHttpHeaders("HTTP/1.1 200 OK\r\nContent-Type: text/html\r\nX-Powered-By: Express\r\nSet-Cookie: a=1; Path=/\r\nX-Long: one\r\n  two\r\nAccess-Control-Allow-Origin: *");
    expect(r.startLine).toBe("HTTP/1.1 200 OK");
    expect(r.headers.map((h) => h.name)).toEqual(["Content-Type", "X-Powered-By", "Set-Cookie", "X-Long", "Access-Control-Allow-Origin"]);
    expect(r.headers[3]!.value).toBe("one two");
    expect(r.headers[0]!.known).toMatch(/Media type/);
    expect(r.headers[1]!.warning).toMatch(/implementation/);
    expect(r.headers[2]!.warning).toMatch(/Secure/);
    expect(r.headers[2]!.warning).toMatch(/HttpOnly/);
    expect(r.headers[4]!.warning).toMatch(/Any origin/);
    expect(r.missingSecurity).toContain("strict-transport-security");
  });
  it("reports malformed lines and skips security checks for requests", () => {
    const r = parseHttpHeaders("GET / HTTP/1.1\nHost: example.com\nnot a header\nBad Name: x");
    expect(r.errors).toHaveLength(2);
    expect(r.missingSecurity).toEqual([]);
  });
});

describe(".env parsing", () => {
  it("handles comments, export, quotes, escapes and duplicates", () => {
    const r = parseEnv('# c\nexport A=1\nB="x\\ny" # note\nC=\'raw $X\'\nD=plain # comment\nE=\nA=2\nbad line\nM="multi\nline"');
    expect(Object.fromEntries(r.entries.map((e) => [e.key, e.value]))).toEqual({ A: "2", B: "x\ny", C: "raw $X", D: "plain", E: "", M: "multi\nline" });
    expect(r.duplicates).toEqual(["A"]);
    expect(r.errors).toEqual(["Line 8: expected KEY=value"]);
    expect(JSON.parse(envToJson(r.entries))).toMatchObject({ A: "2", D: "plain" });
  });
  it("reports unterminated quotes and detects secrets", () => {
    expect(parseEnv("A='open").errors[0]).toMatch(/unterminated single/);
    expect(parseEnv('A="open').errors[0]).toMatch(/unterminated double/);
    expect(looksSecret("STRIPE_API_KEY")).toBe(true);
    expect(looksSecret("DB_PASSWORD")).toBe(true);
    expect(looksSecret("PORT")).toBe(false);
  });
});

describe("query strings", () => {
  it("parses from URLs or bare strings and rebuilds with encoding", () => {
    expect(parseQueryString("https://x.dev/p?a=1&b=two+words&a=3#frag")).toEqual([
      { key: "a", value: "1" },
      { key: "b", value: "two words" },
      { key: "a", value: "3" },
    ]);
    expect(parseQueryString("q=%C3%A9t%C3%A9")).toEqual([{ key: "q", value: "été" }]);
    expect(parseQueryString("https://x.dev/")).toEqual([]);
    expect(buildQueryString([{ key: "q", value: "a&b" }, { key: "", value: "skip" }])).toBe("q=a%26b");
  });
});

describe("HTML ↔ Markdown ↔ text", () => {
  it("converts HTML structure to Markdown and drops unsafe content", () => {
    const md = htmlToMarkdown('<h2>Title</h2><p>Hello <strong>bold</strong> and <em>it</em> <a href="https://a.dev">link</a> <a href="javascript:alert(1)">bad</a></p><ul><li>One</li><li>Two<ol><li>Sub</li></ol></li></ul><script>alert(1)</script><pre><code class="language-js">x = 1;</code></pre><blockquote>Quote</blockquote><table><tr><th>A</th><th>B</th></tr><tr><td>1</td><td>2</td></tr></table><img src="a.png" alt="pic">');
    expect(md).toContain("## Title");
    expect(md).toContain("**bold**");
    expect(md).toContain("_it_");
    expect(md).toContain("[link](https://a.dev)");
    expect(md).not.toContain("javascript:");
    expect(md).toContain("bad");
    expect(md).toContain("- One");
    expect(md).toContain("  1. Sub");
    expect(md).not.toContain("alert");
    expect(md).toContain("```js\nx = 1;\n```");
    expect(md).toContain("> Quote");
    expect(md).toContain("| A | B |\n| --- | --- |\n| 1 | 2 |");
    expect(md).toContain("![pic](a.png)");
  });
  it("escapes Markdown characters in text", () => {
    expect(htmlToMarkdown("<p>2*3 = 6_x</p>")).toBe("2\\*3 = 6\\_x\n");
  });
  it("strips Markdown to plain text", () => {
    const out = markdownToPlainText("# Title\n\nSome **bold**, _italic_ and `code` with [a link](https://x).\n\n- item\n- [x] done\n\n> quote\n\n```js\nconst a = 1;\n```\n\n| A | B |\n| --- | --- |\n| 1 | 2 |");
    expect(out).toContain("Title");
    expect(out).not.toContain("#");
    expect(out).toContain("Some bold, italic and code with a link.");
    expect(out).toContain("• item");
    expect(out).toContain("done");
    expect(out).toContain("quote");
    expect(out).toContain("const a = 1;");
    expect(out).toContain("A\tB");
    expect(out).not.toContain("---");
  });
});

describe("text cleaning", () => {
  it("normalises typography and counts changes", () => {
    const r = cleanText("“Hi” — it’s… a b​", { smartQuotes: true, invisible: true, nbsp: true, dashes: true, ellipsis: true, normalize: true });
    expect(r.output).toBe('"Hi" - it\'s... a b');
    expect(r.changes).toBe(7);
    expect(cleanText("“x”", { smartQuotes: false, invisible: true, nbsp: true, dashes: true, ellipsis: true, normalize: false }).output).toBe("“x”");
    expect(cleanText("é", { smartQuotes: false, invisible: false, nbsp: false, dashes: false, ellipsis: false, normalize: true }).output).toBe("é");
  });
  it("turns slugs back into words", () => {
    expect(slugToText("my-first_post\ngetUserById\nreport-2026.pdf", "sentence")).toBe("My first post\nGet user by id\nReport 2026");
    expect(slugToText("hello-world", "title")).toBe("Hello World");
    expect(slugToText("Hello-World", "lower")).toBe("hello world");
  });
});

describe("SVG optimiser", () => {
  it("removes comments, metadata, scripts and handlers but keeps drawing", () => {
    const r = optimizeSvg('<!-- c --><svg xmlns="http://www.w3.org/2000/svg" width="10" height="10"><metadata>m</metadata><script>alert(1)</script><rect width="10.123456" height="5" onclick="x()"/>\n  <a href="javascript:alert(1)">x</a></svg>', { precision: 2 });
    expect(r.error).toBeUndefined();
    expect(r.output).not.toMatch(/metadata|script|onclick|<!--|javascript:/);
    expect(r.output).toContain('width="10.12"');
    expect(r.after).toBeLessThan(r.before);
  });
  it("rejects non-SVG input", () => {
    expect(optimizeSvg("<html></html>").error).toBeTruthy();
    expect(optimizeSvg("not xml").error).toBeTruthy();
  });
});

describe(".gitignore builder", () => {
  it("combines templates without duplicates and adds custom lines", () => {
    const out = buildGitignore(["node", "logs", "unknown"], "*.log\nsecret.txt\n");
    expect(out).toContain("# Node.js\nnode_modules/");
    expect(out).toContain("# Logs & coverage");
    expect(out.match(/^\*\.log$/gm)).toHaveLength(1);
    expect(out).toContain("# Custom\nsecret.txt");
    expect(buildGitignore([])).toBe("");
  });
});

describe("CSV", () => {
  const sample = "name,age,city\n Ana ,31,Madrid\nBo,28\n\nAna,31,Madrid\n";
  it("parses, pads short rows and reports issues", () => {
    const t = parseCsv(sample);
    expect(t.header).toEqual(["name", "age", "city"]);
    expect(t.rows[1]).toEqual(["Bo", "28", ""]);
    expect(t.issues.some((i) => /expected 3/.test(i))).toBe(true);
    expect(parseCsv("a;b\n1;2").delimiter).toBe(";");
    expect(parseCsv("x,x\n1,2").issues.some((i) => /Duplicate/.test(i))).toBe(true);
    expect(parseCsv("1,2", "auto", false).header).toEqual(["Column 1", "Column 2"]);
  });
  it("cleans rows and columns", () => {
    const t = parseCsv(sample);
    const r = cleanCsv(t, { trimCells: true, removeEmptyRows: true, removeDuplicateRows: true, removeEmptyColumns: false });
    expect(r.table.rows).toEqual([
      ["Ana", "31", "Madrid"],
      ["Bo", "28", ""],
    ]);
    const cols = cleanCsv(parseCsv("a,b\n1,\n2,"), { trimCells: true, removeEmptyRows: true, removeDuplicateRows: false, removeEmptyColumns: true });
    expect(cols.table.header).toEqual(["a"]);
    expect(cols.removedColumns).toBe(1);
    expect(toCsv(cols.table)).toBe("a\r\n1\r\n2");
  });
  it("detects column types and sorts numerically", () => {
    expect(columnType(["1", "2,000", "3.5"])).toBe("number");
    expect(columnType(["2024-01-01", "2024-02-03 10:00"])).toBe("date");
    expect(columnType(["yes", "No"])).toBe("boolean");
    expect(columnType(["", " "])).toBe("empty");
    expect(columnType(["a", "1"])).toBe("text");
    expect(sortRows([["10"], ["9"], ["100"]], 0, "asc", "number").map((r) => r[0])).toEqual(["9", "10", "100"]);
    expect(sortRows([["b"], ["a"]], 0, "desc", "text").map((r) => r[0])).toEqual(["b", "a"]);
  });
});

describe("image helpers", () => {
  it("computes centred crops and clamps them", () => {
    expect(centeredCrop(400, 200, 1)).toEqual({ x: 100, y: 0, width: 200, height: 200 });
    expect(centeredCrop(200, 400, 16 / 9)).toEqual({ x: 0, y: 144, width: 200, height: 113 });
    expect(centeredCrop(300, 100, null)).toEqual({ x: 0, y: 0, width: 300, height: 100 });
    expect(clampCrop({ x: -10, y: 90, width: 500, height: 50 }, 300, 100)).toEqual({ x: 0, y: 50, width: 300, height: 50 });
    const a = applyAspect({ x: 0, y: 0, width: 300, height: 100 }, 1, 300, 100);
    expect(a.width).toBe(a.height);
    expect(a.width).toBeLessThanOrEqual(100);
  });
  it("builds ICO files that read back correctly", () => {
    const ico = buildIco([
      { size: 16, data: new Uint8Array([1, 2, 3]) },
      { size: 256, data: new Uint8Array([4, 5]) },
    ]);
    const header = readIcoHeader(ico);
    expect(header).toEqual([
      { size: 16, length: 3, offset: 38 },
      { size: 256, length: 2, offset: 41 },
    ]);
    expect([...ico.slice(38)]).toEqual([1, 2, 3, 4, 5]);
    expect(() => readIcoHeader(new Uint8Array(6).fill(9))).toThrow();
  });
  it("summarises compression and reads SVG sizes", () => {
    expect(compressionSummary(1000, 250)).toEqual({ savedBytes: 750, savedPercent: 75, larger: false });
    expect(compressionSummary(100, 150).larger).toBe(true);
    expect(compressionSummary(0, 0).savedPercent).toBe(0);
    expect(svgIntrinsicSize('<svg width="120" height="80">')).toEqual({ width: 120, height: 80 });
    expect(svgIntrinsicSize('<svg viewBox="0 0 64 32">')).toEqual({ width: 64, height: 32 });
    expect(svgIntrinsicSize('<svg width="128" viewBox="0 0 64 32">')).toEqual({ width: 128, height: 64 });
    expect(svgIntrinsicSize("<svg>")).toEqual({ width: 512, height: 512 });
    expect(aspectLabel(1920, 1080)).toBe("16:9");
    expect(aspectLabel(1584, 396)).toBe("4:1");
  });
});
