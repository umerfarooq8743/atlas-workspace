import { describe, expect, it } from "vitest";
import { createNote, noteSchema } from "@/features/notes/schemas/note";
import { applyLineOp, convertLineEndings, cursorPosition, detectLineEnding, languageFromFilename, LINE_OPS } from "@/features/notes/services/line-ops";
import { preferencesSchema, DEFAULT_PREFERENCES } from "@/lib/storage/preferences";

describe("notepad line operations", () => {
  const text = "banana\napple\n\nCherry\napple\nitem10\nitem2";
  it("sorts in several ways", () => {
    expect(applyLineOp("b\nA\nc", "sort-asc")).toBe("A\nb\nc");
    expect(applyLineOp("b\nA\nc", "sort-desc")).toBe("c\nb\nA");
    expect(applyLineOp("item10\nitem2\nitem1", "sort-natural")).toBe("item1\nitem2\nitem10");
    expect(applyLineOp("ccc\na\nbb", "sort-length")).toBe("a\nbb\nccc");
    expect(applyLineOp("1\n2\n3", "reverse")).toBe("3\n2\n1");
  });
  it("cleans up lines", () => {
    expect(applyLineOp(text, "dedupe")).toBe("banana\napple\n\nCherry\nitem10\nitem2");
    expect(applyLineOp(text, "remove-empty").split("\n")).toHaveLength(6);
    expect(applyLineOp("a  \n\tb\t", "trim-trailing")).toBe("a\n\tb");
    expect(applyLineOp("  a  \n b ", "trim-both")).toBe("a\nb");
    expect(applyLineOp(" a \n\n b", "join")).toBe("a b");
    expect(applyLineOp("\tx", "tabs-to-spaces", 2)).toBe("  x");
    expect(applyLineOp("      x", "spaces-to-tabs", 4)).toBe("\t  x");
  });
  it("changes case and numbers lines", () => {
    expect(applyLineOp("Hello World", "uppercase")).toBe("HELLO WORLD");
    expect(applyLineOp("Hello World", "lowercase")).toBe("hello world");
    expect(applyLineOp("hello wORLD-wide (web)", "titlecase")).toBe("Hello World-Wide (Web)");
    expect(applyLineOp("Hello", "invert-case")).toBe("hELLO");
    expect(applyLineOp(Array.from({ length: 10 }, (_, i) => `l${i}`).join("\n"), "number").split("\n")[0]).toBe(" 1. l0");
  });
  it("normalises CRLF input and exposes every operation", () => {
    expect(applyLineOp("b\r\na", "sort-asc")).toBe("a\nb");
    for (const op of LINE_OPS) expect(typeof applyLineOp("x\ny", op.id)).toBe("string");
  });
});

describe("line endings and cursor", () => {
  it("detects and converts line endings", () => {
    expect(detectLineEnding("a\r\nb\r\nc")).toBe("CRLF");
    expect(detectLineEnding("a\nb")).toBe("LF");
    expect(detectLineEnding("a\rb\rc")).toBe("CR");
    expect(detectLineEnding("single")).toBe("LF");
    expect(convertLineEndings("a\r\nb\rc\nd", "LF")).toBe("a\nb\nc\nd");
    expect(convertLineEndings("a\nb", "CRLF")).toBe("a\r\nb");
    expect(convertLineEndings("a\nb", "CR")).toBe("a\rb");
  });
  it("reports line and column, counting emoji as one column", () => {
    expect(cursorPosition("ab\ncd", 4)).toEqual({ line: 2, column: 2 });
    expect(cursorPosition("😀x", 2)).toEqual({ line: 1, column: 2 });
    expect(cursorPosition("abc", 99)).toEqual({ line: 1, column: 4 });
  });
  it("detects languages from file names", () => {
    expect(languageFromFilename("app.tsx")).toBe("typescript");
    expect(languageFromFilename("README.MD")).toBe("markdown");
    expect(languageFromFilename("icon.svg")).toBe("xml");
    expect(languageFromFilename("notes")).toBe("plain");
  });
});

describe("note schema compatibility", () => {
  it("defaults old notes to Markdown and plain text", () => {
    const legacy = { ...createNote({ content: "old" }) } as Record<string, unknown>;
    delete legacy.format;
    delete legacy.language;
    const parsed = noteSchema.parse(legacy);
    expect(parsed.format).toBe("markdown");
    expect(parsed.language).toBe("plain");
  });
  it("keeps code notes and recovers from unknown values", () => {
    expect(noteSchema.parse(createNote({ format: "code", language: "typescript" }))).toMatchObject({ format: "code", language: "typescript" });
    expect(noteSchema.parse({ ...createNote(), format: "rich", language: "cobol" })).toMatchObject({ format: "markdown", language: "plain" });
  });
  it("stores notepad view preferences with safe fallbacks", () => {
    expect(DEFAULT_PREFERENCES.notepad).toEqual({ wrap: false, whitespace: false, tabSize: 4, fontSize: 14, hideTips: false });
    const parsed = preferencesSchema.parse({ ...DEFAULT_PREFERENCES, notepad: { wrap: true, whitespace: false, tabSize: 99, fontSize: 16 }, openNoteTabs: ["a", "b"] });
    expect(parsed.notepad.tabSize).toBe(4);
    expect(parsed.notepad.fontSize).toBe(16);
    expect(parsed.openNoteTabs).toEqual(["a", "b"]);
  });
});
