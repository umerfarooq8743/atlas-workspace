import { describe, expect, it } from "vitest";
import { analyzeJson } from "@/features/tools/transformations/json-analysis";
import { queryJsonPath } from "@/features/tools/transformations/json";

describe("bounded JSON analysis", () => {
  it("resets stateful regexes between JSONPath matches", () => {
    expect(queryJsonPath([{ name: "a" }, { name: "a" }, { name: "a" }], "$[?(@.name =~ /a/g)]")).toHaveLength(3);
  });
  it("does not read inherited properties but keeps literal JSON keys", () => {
    expect(queryJsonPath({}, "$.constructor")).toEqual([]);
    expect(queryJsonPath([{}], "$[?(@.constructor)]")).toEqual([]);
    expect(queryJsonPath(JSON.parse('{"__proto__":"literal"}'), "$['__proto__']")[0]?.value).toBe("literal");
  });
  it("returns real matches and rejects invalid expressions and JSON", async () => {
    expect(await analyzeJson({ kind: "path", data: '[{"n":2},{"n":4}]', expression: "$[?(@.n > 2)].n" })).toEqual({ ok: true, kind: "path", matches: [{ path: "$[1].n", value: 4 }] });
    expect(await analyzeJson({ kind: "path", data: "{", expression: "$" })).toMatchObject({ ok: false, error: expect.stringContaining("Data:") });
    expect(await analyzeJson({ kind: "path", data: "{}", expression: "bad" })).toMatchObject({ ok: false });
  });
  it("caps input, expression, schema and repeated output", async () => {
    expect(await analyzeJson({ kind: "path", data: "x".repeat(250001), expression: "$" })).toMatchObject({ ok: false, error: expect.stringContaining("250,000") });
    expect(await analyzeJson({ kind: "path", data: "{}", expression: "x".repeat(1001) })).toMatchObject({ ok: false, error: expect.stringContaining("1,000") });
    expect(await analyzeJson({ kind: "schema", data: "{}", schema: "x".repeat(100001) })).toMatchObject({ ok: false, error: expect.stringContaining("100,000") });
    const nested = JSON.stringify(Array.from({ length: 100 }, (_, n) => ({ name: "x".repeat(1000), n })));
    const repeated = "$[" + Array(25).fill("0").join(",") + "]";
    expect(await analyzeJson({ kind: "path", data: `[${nested}]`, expression: repeated })).toMatchObject({ ok: false, error: expect.stringContaining("Matches are too large") });
  });
  it("validates schemas, checks formats and handles invalid schemas", async () => {
    expect(await analyzeJson({ kind: "schema", data: "3", schema: '{"type":"number"}' })).toMatchObject({ ok: true, kind: "schema", valid: true, issues: [] });
    expect(await analyzeJson({ kind: "schema", data: '"bad"', schema: '{"type":"string","format":"email"}' })).toMatchObject({ ok: true, kind: "schema", valid: false, issues: [{ path: "(root)", message: expect.stringContaining("format") }] });
    expect(await analyzeJson({ kind: "schema", data: "{}", schema: "{" })).toMatchObject({ ok: false, error: expect.stringContaining("Schema:") });
    expect(await analyzeJson({ kind: "schema", data: "{}", schema: '{"type":"made-up"}' })).toMatchObject({ ok: false });
  });
});
