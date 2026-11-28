import { describe, expect, it } from "vitest";
import {
  applyToSelection,
  caseWorkspaceReducer,
  changedRange,
  describeChange,
  initCaseWorkspace,
  isEdited,
  isStale,
  OUTPUT_OPERATIONS,
  outputOf,
  replaceInText,
  TYPING_COALESCE_MS,
  workspaceStatus,
  type CaseWorkspaceAction,
  type CaseWorkspaceState,
} from "@/features/tools/transformations/case-workspace";
import { CASE_GROUPS, CASE_MODES, caseModeLabel, convertCase, countWords, joinLines, sentencesToLines, textCounts, toSentenceCase, toTitleCase, type CaseMode } from "@/features/tools/transformations/text";

const run = (state: CaseWorkspaceState, ...actions: CaseWorkspaceAction[]) => actions.reduce(caseWorkspaceReducer, state);

describe("case styles", () => {
  it("lists every style once, with the requested names available as labels or aliases", () => {
    expect(CASE_MODES).toHaveLength(18);
    expect(new Set(CASE_MODES.map((m) => m.id)).size).toBe(CASE_MODES.length);
    expect(new Set(CASE_MODES.map((m) => m.label)).size).toBe(CASE_MODES.length);
    const names = CASE_MODES.flatMap((m) => [m.label, ...m.aliases]);
    for (const wanted of ["UPPERCASE", "lowercase", "Title Case", "Sentence case", "camelCase", "PascalCase", "snake_case", "SCREAMING_SNAKE_CASE", "kebab-case", "SCREAMING-KEBAB-CASE", "CONSTANT_CASE", "dot.case", "path/case", "Header-Case", "Alternating Case", "aLtErNaTiNg cAsE"]) {
      expect(names).toContain(wanted);
    }
    expect(names.some((n) => /inverse/i.test(n))).toBe(true);
    for (const m of CASE_MODES) expect(CASE_GROUPS.map((g) => g.id)).toContain(m.group);
    expect(caseModeLabel("constant")).toBe("CONSTANT_CASE");
  });

  const sample = "Hello wonderful World";
  it.each<[CaseMode, string]>([
    ["upper", "HELLO WONDERFUL WORLD"],
    ["lower", "hello wonderful world"],
    ["title", "Hello Wonderful World"],
    ["sentence", "Hello wonderful world"],
    ["capitalized", "Hello Wonderful World"],
    ["camel", "helloWonderfulWorld"],
    ["pascal", "HelloWonderfulWorld"],
    ["snake", "hello_wonderful_world"],
    ["constant", "HELLO_WONDERFUL_WORLD"],
    ["kebab", "hello-wonderful-world"],
    ["screaming-kebab", "HELLO-WONDERFUL-WORLD"],
    ["dot", "hello.wonderful.world"],
    ["path", "hello/wonderful/world"],
    ["train", "Hello-Wonderful-World"],
    ["header", "Hello-Wonderful-World"],
    ["alternating", "hElLo WoNdErFuL wOrLd"],
    ["inverse", "hELLO WONDERFUL wORLD"],
    ["toggle", "hELLO wONDERFUL wORLD"],
  ])("%s", (mode, expected) => {
    expect(convertCase(sample, mode)).toBe(expected);
  });

  it("returns empty output for empty and whitespace-only input in every style", () => {
    for (const m of CASE_MODES) {
      expect(convertCase("", m.id)).toBe("");
      expect(convertCase("   ", m.id).trim()).toBe("");
    }
  });

  it("handles single words", () => {
    expect(convertCase("hello", "pascal")).toBe("Hello");
    expect(convertCase("HELLO", "camel")).toBe("hello");
    expect(convertCase("word", "title")).toBe("Word");
  });

  it("keeps lines separate", () => {
    expect(convertCase("first name\nlast name", "screaming-kebab")).toBe("FIRST-NAME\nLAST-NAME");
    expect(convertCase("first line\n\nthird line", "camel")).toBe("firstLine\n\nthirdLine");
    expect(toTitleCase("one\ntwo words")).toBe("One\nTwo Words");
  });

  it("handles numbers", () => {
    expect(convertCase("version 2 beta", "camel")).toBe("version2Beta");
    expect(convertCase("top 10 tips", "kebab")).toBe("top-10-tips");
    expect(toTitleCase("the 1st and 3rd place")).toBe("The 1st and 3rd Place");
    expect(convertCase("Pi is 3.14 today", "sentence")).toBe("Pi is 3.14 today");
  });

  it("handles punctuation and special characters", () => {
    expect(convertCase("hello, world! (draft) #1", "snake")).toBe("hello_world_draft_1");
    expect(convertCase("don't stop", "kebab")).toBe("dont-stop");
    expect(toTitleCase("“hello” said the (old) man")).toBe("“Hello” Said the (Old) Man");
    expect(convertCase("@user & #tag", "upper")).toBe("@USER & #TAG");
  });

  it("handles Unicode", () => {
    expect(convertCase("crème brûlée recipe", "pascal")).toBe("CrèmeBrûléeRecipe");
    expect(convertCase("straße", "screaming-kebab")).toBe("STRASSE");
    expect(convertCase("ÉCOLE NORMALE", "title")).toBe("École Normale");
    expect(convertCase("emoji 🎉 party", "kebab")).toBe("emoji-party");
    expect(convertCase("ab 🎉 cd", "alternating")).toBe("aB 🎉 cD");
  });

  it("collapses repeated whitespace in programming cases and keeps it in writing cases", () => {
    expect(convertCase("  hello    big   world  ", "snake")).toBe("hello_big_world");
    expect(convertCase("hello    world", "upper")).toBe("HELLO    WORLD");
    expect(toTitleCase("hello    world")).toBe("Hello    World");
  });

  it("keeps acronyms together and respects mixed-case input", () => {
    expect(convertCase("XMLHttpRequest", "camel")).toBe("xmlHttpRequest");
    expect(convertCase("getHTTPResponse", "snake")).toBe("get_http_response");
    expect(convertCase("userID", "kebab")).toBe("user-id");
    expect(convertCase("some-mixed_Input value", "pascal")).toBe("SomeMixedInputValue");
    expect(convertCase("x API key", "header")).toBe("X-API-Key");
  });

  it("does not treat a shouted line as acronyms in Title Case and Header-Case", () => {
    expect(toTitleCase("THE LORD OF THE RINGS")).toBe("The Lord of the Rings");
    expect(toTitleCase("working at NASA")).toBe("Working at NASA");
    expect(convertCase("X API KEY", "header")).toBe("X-Api-Key");
  });

  it("Title Case lowercases small words but capitalises after a colon and at the edges", () => {
    expect(toTitleCase("a tale of two cities: the end of an era")).toBe("A Tale of Two Cities: The End of an Era");
    expect(toTitleCase("what it is for")).toBe("What It Is For");
  });

  it("Sentence case only capitalises sentence starts", () => {
    expect(toSentenceCase("THIS IS ONE. AND ANOTHER! really? yes")).toBe("This is one. And another! Really? Yes");
    expect(toSentenceCase("visit example.com today. it works")).toBe("Visit example.com today. It works");
    expect(toSentenceCase('he said "stop." then left')).toBe('He said "stop." Then left');
    expect(toSentenceCase("i think i'm right, i.e., correct")).toBe("I think I'm right, i.e., correct");
    expect(toSentenceCase("wait… what\nnew line")).toBe("Wait… What\nNew line");
  });
});

describe("text counts and line helpers", () => {
  it("counts user-perceived characters, words and lines", () => {
    expect(textCounts("")).toEqual({ characters: 0, words: 0, lines: 0 });
    expect(textCounts("hi 👍🏽\nthere")).toEqual({ characters: 10, words: 2, lines: 2 });
    expect(countWords("state-of-the-art don't stop")).toBe(3);
    // Combining marks (Hindi) do not split words.
    expect(countWords("नमस्ते दुनिया")).toBe(2);
  });

  it("joins lines and splits sentences", () => {
    expect(joinLines("one  \n  two\r\n\nthree")).toBe("one two three");
    expect(sentencesToLines('One. Two! "Three?" Four… five')).toBe('One.\nTwo!\n"Three?"\nFour…\nfive');
    expect(sentencesToLines("3.14 is pi")).toBe("3.14 is pi");
  });
});

describe("case workspace state", () => {
  const start = () => initCaseWorkspace("hello world", "upper");

  it("starts live with the converted output", () => {
    const s = start();
    expect(outputOf(s)).toBe("HELLO WORLD");
    expect(workspaceStatus(s)).toBe("live");
    expect(s.history.past).toHaveLength(0);
  });

  it("converts automatically while the output is untouched, without adding undo steps", () => {
    const s = run(start(), { type: "source", value: "hello there" }, { type: "mode", mode: "snake" });
    expect(outputOf(s)).toBe("hello_there");
    expect(workspaceStatus(s)).toBe("live");
    expect(s.history.past).toHaveLength(0);
  });

  it("keeps manual edits when the original text or case changes", () => {
    let s = run(start(), { type: "edit", value: "HELLO WORLD!!", now: 1000 });
    expect(workspaceStatus(s)).toBe("edited");
    s = run(s, { type: "source", value: "goodbye" }, { type: "mode", mode: "lower" });
    expect(outputOf(s)).toBe("HELLO WORLD!!");
    expect(isEdited(s)).toBe(true);
    expect(isStale(s)).toBe(true);
    expect(workspaceStatus(s)).toBe("stale");
  });

  it("regenerates on request, and the regeneration can be undone and redone", () => {
    let s = run(start(), { type: "edit", value: "MY EDIT", now: 1000 }, { type: "source", value: "new text" }, { type: "regenerate", now: 5000 });
    expect(outputOf(s)).toBe("NEW TEXT");
    expect(workspaceStatus(s)).toBe("live");
    s = run(s, { type: "undo" });
    expect(outputOf(s)).toBe("MY EDIT");
    expect(workspaceStatus(s)).toBe("edited");
    s = run(s, { type: "redo" });
    expect(outputOf(s)).toBe("NEW TEXT");
  });

  it("follows the source again after regenerating", () => {
    const s = run(start(), { type: "edit", value: "X", now: 1 }, { type: "regenerate", now: 5000 }, { type: "source", value: "abc" });
    expect(outputOf(s)).toBe("ABC");
  });

  it("groups continuous typing into one undo step and starts a new one after a pause", () => {
    let s = run(
      start(),
      { type: "edit", value: "HELLO WORLD a", now: 1000 },
      { type: "edit", value: "HELLO WORLD ab", now: 1200 },
      { type: "edit", value: "HELLO WORLD abc", now: 1400 },
    );
    expect(s.history.past).toHaveLength(1);
    s = run(s, { type: "edit", value: "HELLO WORLD abcd", now: 1400 + TYPING_COALESCE_MS + 1 });
    expect(s.history.past).toHaveLength(2);
    s = run(s, { type: "undo" });
    expect(outputOf(s)).toBe("HELLO WORLD abc");
    s = run(s, { type: "undo" });
    expect(outputOf(s)).toBe("HELLO WORLD");
    expect(workspaceStatus(s)).toBe("live");
  });

  it("records toolbar operations as separate undo steps", () => {
    const s = run(start(), { type: "edit", value: "HELLO  WORLD", now: 1000 }, { type: "replace", value: "HELLO WORLD!", now: 1100 });
    expect(s.history.past).toHaveLength(2);
    expect(run(s, { type: "undo" }).history.present).toBe("HELLO  WORLD");
  });

  it("returns to live mode when an edit restores the converted text", () => {
    const s = run(start(), { type: "edit", value: "HELLO", now: 1 }, { type: "edit", value: "HELLO WORLD", now: 2 }, { type: "source", value: "bye" });
    expect(outputOf(s)).toBe("BYE");
  });

  it("brings an undone, untouched conversion up to date with the current source", () => {
    let s = run(start(), { type: "edit", value: "EDITED", now: 1 }, { type: "source", value: "later" });
    expect(outputOf(s)).toBe("EDITED");
    s = run(s, { type: "undo" });
    expect(outputOf(s)).toBe("LATER");
    expect(workspaceStatus(s)).toBe("live");
  });

  it("ignores no-op actions", () => {
    const s = start();
    expect(run(s, { type: "source", value: "hello world" })).toBe(s);
    expect(run(s, { type: "mode", mode: "upper" })).toBe(s);
    expect(run(s, { type: "edit", value: "HELLO WORLD", now: 1 })).toBe(s);
    expect(run(s, { type: "replace", value: "HELLO WORLD", now: 1 })).toBe(s);
    expect(run(s, { type: "undo" })).toBe(s);
    expect(run(s, { type: "redo" })).toBe(s);
    const regenerated = run(s, { type: "regenerate", now: 1 });
    expect(regenerated.history.past).toHaveLength(0);
  });

  it("clearing the output is an edit that survives source changes", () => {
    const s = run(start(), { type: "replace", value: "", now: 1 }, { type: "source", value: "more" });
    expect(outputOf(s)).toBe("");
    expect(workspaceStatus(s)).toBe("stale");
  });
});

describe("selection editing", () => {
  it("applies to the selection and keeps the result selected", () => {
    expect(applyToSelection("hello big world", { start: 6, end: 9 }, (v) => v.toUpperCase())).toEqual({ text: "hello BIG world", selection: { start: 6, end: 9 }, changed: true });
    expect(applyToSelection("hello big world", { start: 9, end: 6 }, (v) => `[${v}]`)).toEqual({ text: "hello [big] world", selection: { start: 6, end: 11 }, changed: true });
  });

  it("applies to everything without a selection and clamps the caret", () => {
    expect(applyToSelection("a  b", { start: 4, end: 4 }, (v) => v.replace(/ +/g, " "))).toEqual({ text: "a b", selection: { start: 3, end: 3 }, changed: true });
    expect(applyToSelection("abc", { start: -5, end: 99 }, (v) => v)).toEqual({ text: "abc", selection: { start: 0, end: 3 }, changed: false });
    expect(applyToSelection("abc", { start: Number.NaN, end: Number.NaN }, (v) => v.toUpperCase()).text).toBe("ABC");
  });

  it("finds the changed range for caret placement", () => {
    expect(changedRange("hello world", "hello brave world")).toEqual({ start: 6, end: 12 });
    expect(changedRange("hello brave world", "hello world")).toEqual({ start: 6, end: 6 });
    expect(changedRange("same", "same")).toEqual({ start: 4, end: 4 });
    expect(changedRange("aaa", "aaaa")).toEqual({ start: 3, end: 4 });
  });

  it("runs each output operation", () => {
    const op = (id: string) => OUTPUT_OPERATIONS.find((o) => o.id === id)!.run;
    expect(op("trim")("  a  \n  b  ")).toBe("a\nb");
    expect(op("collapse-spaces")("a   b\t\tc\nd")).toBe("a b c\nd");
    expect(op("remove-empty-lines")("a\n\n  \nb")).toBe("a\nb");
    expect(op("remove-duplicate-lines")("a\nb\na\n\n\nb")).toBe("a\nb\n\n");
    expect(op("join-lines")("a\nb")).toBe("a b");
    expect(op("sentence-lines")("A. B.")).toBe("A.\nB.");
    expect(new Set(OUTPUT_OPERATIONS.map((o) => o.id)).size).toBe(OUTPUT_OPERATIONS.length);
  });

  it("describes changes for feedback", () => {
    expect(describeChange("a", "a")).toBe("Nothing to change");
    expect(describeChange("a\nb\nc", "a")).toBe("Removed 2 lines");
    expect(describeChange("a\nb", "a")).toBe("Removed 1 line");
    expect(describeChange("a. b.", "a.\nb.")).toBe("Split into 2 lines");
    expect(describeChange("a  b", "a b")).toBe("Removed 1 character");
    expect(describeChange("ab", "abcd")).toBe("Added 2 characters");
    expect(describeChange("ab", "AB")).toBe("Updated");
  });

  it("replaces plain text in the selection only, with case and whole-word options", () => {
    const text = "cat Cat category cat";
    expect(replaceInText(text, { start: 0, end: 0 }, { find: "cat", replace: "dog", caseSensitive: false, wholeWord: true })).toMatchObject({ count: 3, result: { text: "dog dog category dog" } });
    expect(replaceInText(text, { start: 0, end: 0 }, { find: "cat", replace: "dog", caseSensitive: true, wholeWord: false }).result.text).toBe("dog Cat dogegory dog");
    expect(replaceInText(text, { start: 4, end: 16 }, { find: "cat", replace: "dog", caseSensitive: false, wholeWord: false })).toMatchObject({ count: 2, result: { text: "cat dog dogegory cat" } });
    // Regex characters are literal here.
    expect(replaceInText("a.b a+b", { start: 0, end: 0 }, { find: "a.b", replace: "x", caseSensitive: true, wholeWord: false }).result.text).toBe("x a+b");
    expect(replaceInText("abc", { start: 0, end: 0 }, { find: "", replace: "x", caseSensitive: true, wholeWord: false }).count).toBe(0);
  });
});
