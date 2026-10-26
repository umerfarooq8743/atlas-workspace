import { describe, expect, it } from "vitest";
import {
  convertArrayObject,
  csvToJson,
  diffJson,
  escapeJsonString,
  formatJson,
  jsonStats,
  jsonToCsv,
  jsonToYaml,
  minifyJson,
  parseJson,
  queryJsonPath,
  unescapeJsonString,
  yamlToJson,
  type JsonValue,
} from "@/features/tools/transformations/json";

describe("parseJson", () => {
  it("parses valid JSON", () => {
    expect(parseJson('{"a":1}')).toEqual({ ok: true, value: { a: 1 } });
  });
  it("reports line and column for syntax errors", () => {
    const result = parseJson('{\n  "a": 1,\n  "b": }');
    expect(result.ok).toBe(false);
    if (!result.ok) {
      expect(result.error.line).toBe(3);
      expect(result.error.column).toBeGreaterThan(1);
    }
  });
  it("locates errors precisely with the fallback scanner", async () => {
    const { locateJsonError } = await import("@/features/tools/transformations/json");
    expect(locateJsonError('{"a":1}')).toBe(-1);
    expect(locateJsonError('[1, 2, ]')).toBe(7);
    expect(locateJsonError('{"a" 1}')).toBe(5);
    expect(locateJsonError('{"a":1,}')).toBe(7);
    expect(locateJsonError('{"a":tru}')).toBe(5);
    expect(locateJsonError('[{"a":[1,{"b":2}]}] x')).toBe(20);
    expect(locateJsonError('"unterminated')).toBe(13);
    expect(locateJsonError('{"a":{"b":[1,2,{"c":"\\x"}]}}')).toBe(22);
  });
  it("handles empty and truncated input", () => {
    expect(parseJson("   ").ok).toBe(false);
    const r = parseJson('{"a": [1, 2');
    expect(r.ok).toBe(false);
  });
  it("never evaluates code", () => {
    expect(parseJson("(() => { throw new Error('x') })()").ok).toBe(false);
  });
});

describe("format & minify", () => {
  it("formats with indentation and sorted keys", () => {
    expect(formatJson('{"b":1,"a":{"d":2,"c":3}}', { indent: "2", sortKeys: true }).output).toBe('{\n  "a": {\n    "c": 3,\n    "d": 2\n  },\n  "b": 1\n}');
    expect(formatJson("[1]", { indent: "tab", sortKeys: false }).output).toBe("[\n\t1\n]");
  });
  it("minifies and reports savings", () => {
    const r = minifyJson('{ "a" : [ 1 , 2 ] }');
    expect(r.output).toBe('{"a":[1,2]}');
    expect(r.saved).toBeGreaterThan(0);
  });
  it("returns errors instead of throwing", () => {
    expect(formatJson("{bad}", { indent: "2", sortKeys: false }).error).toBeDefined();
  });
});

describe("jsonStats", () => {
  it("counts types and depth", () => {
    const src = '{"a":[1,"x",null,{"b":true}]}';
    const s = jsonStats(JSON.parse(src) as JsonValue, src);
    expect(s).toMatchObject({ objects: 2, arrays: 1, keys: 2, numbers: 1, strings: 1, nulls: 1, booleans: 1, maxDepth: 4, rootType: "object" });
  });
  it("handles very deep nesting without recursion errors", () => {
    let src = "1";
    for (let i = 0; i < 5000; i++) src = `[${src}]`;
    const s = jsonStats(JSON.parse(src) as JsonValue, src);
    expect(s.maxDepth).toBe(5001);
  });
});

describe("CSV conversion", () => {
  it("flattens nested objects and unions columns", () => {
    const r = jsonToCsv('[{"name":"Ann","address":{"city":"Oslo"}},{"name":"Bo, Jr.","age":4}]', { delimiter: ",", flatten: true, arrays: "json", header: true });
    expect(r.output).toBe('name,address.city,age\nAnn,Oslo,\n"Bo, Jr.",,4');
    expect(r).toMatchObject({ rows: 2, columns: 3 });
  });
  it("parses CSV with headers and types", () => {
    const r = csvToJson('id,name,active\n1,"Smith, J",true\n2,Ana,false', { header: true, delimiter: "auto", dynamicTyping: true, indent: 0 });
    expect(JSON.parse(r.output)).toEqual([
      { id: 1, name: "Smith, J", active: true },
      { id: 2, name: "Ana", active: false },
    ]);
  });
  it("round-trips simple data", () => {
    const data = [{ a: "x", b: 2 }];
    const csv = jsonToCsv(JSON.stringify(data), { delimiter: ";", flatten: true, arrays: "json", header: true }).output;
    expect(JSON.parse(csvToJson(csv, { header: true, delimiter: ";", dynamicTyping: true, indent: 0 }).output)).toEqual(data);
  });
});

describe("YAML conversion", () => {
  it("converts JSON to YAML and back", () => {
    const yaml = jsonToYaml('{"name":"Atlas","tags":["a","b"],"nested":{"ok":true}}', { indent: 2, sortKeys: false }).output;
    expect(yaml).toContain("name: Atlas");
    expect(yaml).toContain("- a");
    expect(JSON.parse(yamlToJson(yaml, { indent: 2 }).output)).toEqual({ name: "Atlas", tags: ["a", "b"], nested: { ok: true } });
  });
  it("reports YAML errors with a location", () => {
    const r = yamlToJson("a: [1, 2\nb: 3", { indent: 2 });
    expect(r.error).toMatch(/Line \d+/);
  });
});

describe("escape/unescape", () => {
  it("escapes quotes, newlines and Unicode safely", () => {
    expect(escapeJsonString('He said "hi"\n', false)).toBe('He said \\"hi\\"\\n');
    expect(unescapeJsonString('He said \\"hi\\"\\n').output).toBe('He said "hi"\n');
    expect(unescapeJsonString('"\\u00e9"').output).toBe("é");
  });
});

describe("array/object conversion", () => {
  it("keys an array of objects by a field", () => {
    const r = convertArrayObject('[{"id":"a","v":1},{"id":"b","v":2}]', "array-to-object", "id");
    expect(JSON.parse(r.output)).toEqual({ a: { v: 1 }, b: { v: 2 } });
  });
  it("detects duplicate keys", () => {
    expect(convertArrayObject('[{"id":1},{"id":1}]', "array-to-object", "id").error).toMatch(/Duplicate/);
  });
  it("converts objects to entries and back", () => {
    const entries = convertArrayObject('{"x":1,"y":2}', "object-to-entries", "key").output;
    expect(JSON.parse(convertArrayObject(entries, "entries-to-object", "key").output)).toEqual({ x: 1, y: 2 });
  });
});

describe("diffJson", () => {
  it("lists added, removed and changed paths", () => {
    const changes = diffJson({ a: 1, b: { c: [1, 2] }, d: "x" }, { a: 2, b: { c: [1] }, e: true });
    expect(changes).toEqual([
      { path: "$.a", kind: "changed", left: 1, right: 2 },
      { path: "$.b.c[1]", kind: "removed", left: 2 },
      { path: "$.d", kind: "removed", left: "x" },
      { path: "$.e", kind: "added", right: true },
    ]);
  });
  it("reports type changes and quotes unusual keys", () => {
    expect(diffJson({ "a b": 1 }, { "a b": "1" })).toEqual([{ path: '$["a b"]', kind: "changed", left: 1, right: "1" }]);
  });
});

describe("queryJsonPath", () => {
  const store = {
    store: {
      book: [
        { category: "reference", author: "Nigel Rees", title: "Sayings", price: 8.95 },
        { category: "fiction", author: "Evelyn Waugh", title: "Sword", price: 12.99 },
        { category: "fiction", author: "Herman Melville", title: "Moby Dick", isbn: "0-553", price: 8.99 },
      ],
      bicycle: { color: "red", price: 19.95 },
    },
  } as JsonValue;

  it("selects keys, indices and wildcards", () => {
    expect(queryJsonPath(store, "$.store.book[0].author").map((m) => m.value)).toEqual(["Nigel Rees"]);
    expect(queryJsonPath(store, "$.store.book[*].author")).toHaveLength(3);
    expect(queryJsonPath(store, "$.store.book[-1].title")[0]?.value).toBe("Moby Dick");
  });
  it("supports recursive descent and slices", () => {
    expect(queryJsonPath(store, "$..price").map((m) => m.value)).toEqual([8.95, 12.99, 8.99, 19.95]);
    expect(queryJsonPath(store, "$.store.book[0:2].title").map((m) => m.value)).toEqual(["Sayings", "Sword"]);
  });
  it("supports filters without evaluating code", () => {
    expect(queryJsonPath(store, "$.store.book[?(@.price < 10)].title").map((m) => m.value)).toEqual(["Sayings", "Moby Dick"]);
    expect(queryJsonPath(store, "$.store.book[?(@.isbn)].title").map((m) => m.value)).toEqual(["Moby Dick"]);
    expect(queryJsonPath(store, "$.store.book[?(@.category == 'fiction')]")).toHaveLength(2);
    expect(() => queryJsonPath(store, "$.store.book[?(alert(1))]")).toThrow();
  });
  it("returns paths for matches", () => {
    expect(queryJsonPath(store, "$.store.bicycle.color")[0]?.path).toBe("$.store.bicycle.color");
  });
  it("rejects expressions without $", () => {
    expect(() => queryJsonPath(store, "store.book")).toThrow();
  });
});
