import { describe, expect, it } from "vitest";
import {
  addLineNumbers,
  convertCase,
  decodeHtmlEntities,
  detectLineEndings,
  encodeHtmlEntities,
  findReplace,
  graphemes,
  inspectCodePoints,
  lorem,
  normalizeLineEndings,
  prefixSuffix,
  removeDuplicateLines,
  removeEmptyLines,
  reverseText,
  slugify,
  sortLines,
  spacesToTabs,
  splitWords,
  tabsToSpaces,
  textStatistics,
  toSentenceCase,
  toTitleCase,
  trimWhitespace,
  uniqueWords,
} from "@/features/tools/transformations/text";

describe("splitWords", () => {
  it("splits camelCase, PascalCase and acronyms", () => {
    expect(splitWords("XMLHttpRequest")).toEqual(["XML", "Http", "Request"]);
    expect(splitWords("getHTTPResponseCode")).toEqual(["get", "HTTP", "Response", "Code"]);
    expect(splitWords("fooBarBaz")).toEqual(["foo", "Bar", "Baz"]);
  });
  it("handles separators, punctuation and digits", () => {
    expect(splitWords("hello_world-foo.bar/baz qux")).toEqual(["hello", "world", "foo", "bar", "baz", "qux"]);
    expect(splitWords("version2Beta")).toEqual(["version2", "Beta"]);
    expect(splitWords("  multiple   spaces!!  ")).toEqual(["multiple", "spaces"]);
  });
  it("keeps Unicode letters", () => {
    expect(splitWords("Zoë Łukasiewicz")).toEqual(["Zoë", "Łukasiewicz"]);
    expect(splitWords("crème brûlée")).toEqual(["crème", "brûlée"]);
  });
  it("drops apostrophes inside words", () => {
    expect(splitWords("don't stop")).toEqual(["dont", "stop"]);
  });
});

describe("convertCase", () => {
  const input = "The quick brown fox";
  it.each([
    ["upper", "THE QUICK BROWN FOX"],
    ["lower", "the quick brown fox"],
    ["camel", "theQuickBrownFox"],
    ["pascal", "TheQuickBrownFox"],
    ["snake", "the_quick_brown_fox"],
    ["kebab", "the-quick-brown-fox"],
    ["constant", "THE_QUICK_BROWN_FOX"],
    ["dot", "the.quick.brown.fox"],
    ["path", "the/quick/brown/fox"],
    ["train", "The-Quick-Brown-Fox"],
    ["capitalized", "The Quick Brown Fox"],
    ["inverse", "tHE QUICK BROWN FOX"],
    ["toggle", "tHE qUICK bROWN fOX"],
  ] as const)("%s", (mode, expected) => {
    expect(convertCase(input, mode)).toBe(expected);
  });

  it("alternates only letters", () => {
    expect(convertCase("ab cd!", "alternating")).toBe("aB cD!");
  });

  it("converts between programming cases", () => {
    expect(convertCase("user_id", "camel")).toBe("userId");
    expect(convertCase("XMLHttpRequest", "snake")).toBe("xml_http_request");
    expect(convertCase("some-kebab-value", "constant")).toBe("SOME_KEBAB_VALUE");
  });

  it("Header-Case keeps acronyms while Train-Case normalises them", () => {
    expect(convertCase("x API key", "header")).toBe("X-API-Key");
    expect(convertCase("x API key", "train")).toBe("X-Api-Key");
  });

  it("keeps lines separate for programming cases", () => {
    expect(convertCase("first name\nlast name", "snake")).toBe("first_name\nlast_name");
  });

  it("handles Unicode upper/lower", () => {
    expect(convertCase("straße", "upper")).toBe("STRASSE");
    expect(convertCase("ÉCOLE", "lower")).toBe("école");
  });
});

describe("toTitleCase", () => {
  it("lowercases small words except at the edges", () => {
    expect(toTitleCase("the lord of the rings")).toBe("The Lord of the Rings");
    expect(toTitleCase("what are you looking at")).toBe("What Are You Looking At");
  });
  it("preserves acronyms and mixed-case brands", () => {
    expect(toTitleCase("working at NASA with iPhone apps")).toBe("Working at NASA with iPhone Apps");
  });
  it("capitalises hyphenated parts", () => {
    expect(toTitleCase("state-of-the-art design")).toBe("State-Of-The-Art Design");
  });
});

describe("toSentenceCase", () => {
  it("capitalises the start of sentences and the pronoun I", () => {
    expect(toSentenceCase("HELLO WORLD. this is i. WHAT? yes!")).toBe("Hello world. This is I. What? Yes!");
  });
});

describe("line utilities", () => {
  it("trims whitespace", () => {
    expect(trimWhitespace("  a   b  \n\t c ", { lines: true, collapse: true, tabs: true, whole: true })).toBe("a b\nc");
  });
  it("removes duplicate lines, optionally ignoring case", () => {
    expect(removeDuplicateLines("a\nb\nA\na", { caseSensitive: true, trim: false, keepEmpty: false })).toEqual({ output: "a\nb\nA", removed: 1 });
    expect(removeDuplicateLines("a\nb\nA\na", { caseSensitive: false, trim: false, keepEmpty: false }).output).toBe("a\nb");
  });
  it("sorts naturally and by length", () => {
    expect(sortLines("item10\nitem2\nitem1", { mode: "natural", descending: false, caseSensitive: false, removeEmpty: false })).toBe("item1\nitem2\nitem10");
    expect(sortLines("ccc\na\nbb", { mode: "length", descending: true, caseSensitive: false, removeEmpty: false })).toBe("ccc\nbb\na");
  });
  it("shuffles deterministically with a seeded random", () => {
    const seq = [0.1, 0.9, 0.5];
    let i = 0;
    const out = sortLines("a\nb\nc\nd", { mode: "shuffle", descending: false, caseSensitive: false, removeEmpty: false }, () => seq[i++ % seq.length] as number);
    expect(out.split("\n").sort()).toEqual(["a", "b", "c", "d"]);
  });
  it("removes or collapses empty lines", () => {
    expect(removeEmptyLines("a\n\n\nb\n \nc", { mode: "all", whitespaceOnly: true })).toBe("a\nb\nc");
    expect(removeEmptyLines("a\n\n\nb", { mode: "collapse", whitespaceOnly: true })).toBe("a\n\nb");
  });
  it("normalises and detects line endings", () => {
    const mixed = "a\r\nb\nc\rd";
    expect(detectLineEndings(mixed)).toEqual({ lf: 1, crlf: 1, cr: 1 });
    expect(normalizeLineEndings(mixed, "lf")).toBe("a\nb\nc\nd");
    expect(normalizeLineEndings("a\nb", "crlf")).toBe("a\r\nb");
  });
  it("adds padded line numbers", () => {
    const text = Array.from({ length: 10 }, (_, i) => `l${i}`).join("\n");
    expect(addLineNumbers(text, { start: 1, separator: ". ", pad: true, skipEmpty: false }).split("\n")[0]).toBe(" 1. l0");
  });
  it("adds prefix and suffix", () => {
    expect(prefixSuffix("a\n\nb", { prefix: "'", suffix: "',", skipEmpty: true })).toBe("'a',\n\n'b',");
  });
  it("converts tabs and spaces with tab stops", () => {
    expect(tabsToSpaces("a\tb", 4)).toBe("a   b");
    expect(spacesToTabs("        x  y", 4)).toBe("\t\tx  y");
  });
  it("extracts unique words with counts", () => {
    expect(uniqueWords("The cat and THE dog", { caseSensitive: false, sort: "frequency", withCounts: true, minLength: 1 }).output.split("\n")[0]).toBe("the\t2");
  });
});

describe("reverseText", () => {
  it("reverses graphemes without breaking emoji or accents", () => {
    expect(reverseText("ab👍🏽é", "characters")).toBe("é👍🏽ba");
    expect(graphemes("👨‍👩‍👧")).toHaveLength(1);
  });
  it("reverses words and lines", () => {
    expect(reverseText("one two three", "words")).toBe("three two one");
    expect(reverseText("1\n2\n3", "lines")).toBe("3\n2\n1");
  });
});

describe("slugify", () => {
  it("transliterates and strips accents", () => {
    expect(slugify("Crème Brûlée & Straße – Łódź!")).toBe("creme-brulee-and-strasse-lodz");
  });
  it("supports separators and max length on word boundaries", () => {
    expect(slugify("Hello World Again", { separator: "_" })).toBe("hello_world_again");
    expect(slugify("one two three four five", { maxLength: 12 })).toBe("one-two");
  });
});

describe("HTML entities", () => {
  it("encodes minimal set and round-trips", () => {
    const raw = `<a href="x">Tom & "Jerry" ©</a>`;
    const encoded = encodeHtmlEntities(raw, { mode: "minimal", quotes: true });
    expect(encoded).toBe("&lt;a href=&quot;x&quot;&gt;Tom &amp; &quot;Jerry&quot; ©&lt;/a&gt;");
    expect(decodeHtmlEntities(encoded)).toBe(raw);
  });
  it("encodes non-ASCII as numeric entities", () => {
    expect(encodeHtmlEntities("é😀", { mode: "non-ascii", quotes: false })).toBe("&#233;&#128512;");
  });
  it("decodes numeric, hex and named entities and leaves unknown ones", () => {
    expect(decodeHtmlEntities("&#x1F600; &#169; &hellip; &unknown;")).toBe("😀 © … &unknown;");
  });
});

describe("findReplace", () => {
  it("replaces plain text literally (no $ expansion)", () => {
    expect(findReplace("price: 5", { find: "5", replace: "$1.00", regex: false, caseSensitive: true, wholeWord: false, multiline: false })).toEqual({ output: "price: $1.00", count: 1 });
  });
  it("supports regex groups and named groups", () => {
    expect(findReplace("2024-03-15", { find: "(?<y>\\d{4})-(\\d{2})-(\\d{2})", replace: "$3/$2/$<y>", regex: true, caseSensitive: true, wholeWord: false, multiline: false }).output).toBe("15/03/2024");
  });
  it("respects whole word and case options", () => {
    expect(findReplace("cat Cat concat", { find: "cat", replace: "dog", regex: false, caseSensitive: false, wholeWord: true, multiline: false })).toEqual({ output: "dog dog concat", count: 2 });
  });
  it("reports invalid patterns", () => {
    expect(findReplace("x", { find: "(", replace: "", regex: true, caseSensitive: true, wholeWord: false, multiline: false }).error).toBeTruthy();
  });
});

describe("textStatistics", () => {
  it("counts words, sentences, paragraphs and graphemes", () => {
    const s = textStatistics("Hello world. How are you?\n\nNew paragraph 👍🏽 here!");
    expect(s.words).toBe(8);
    expect(s.sentences).toBe(3);
    expect(s.paragraphs).toBe(2);
    expect(s.lines).toBe(3);
    expect(s.characters).toBe(Array.from(new Intl.Segmenter().segment("Hello world. How are you?\n\nNew paragraph 👍🏽 here!")).length);
  });
  it("handles empty input", () => {
    expect(textStatistics("")).toMatchObject({ words: 0, sentences: 0, paragraphs: 0, lines: 0, characters: 0 });
  });
});

describe("inspectCodePoints", () => {
  it("reports code points and encodings", () => {
    const [e, smile] = inspectCodePoints("é😀");
    expect(e).toMatchObject({ hex: "U+00E9", utf8: "C3 A9", utf16: "00E9", category: "Lowercase letter" });
    expect(smile).toMatchObject({ hex: "U+1F600", utf8: "F0 9F 98 80", utf16: "D83D DE00", category: "Other symbol", jsEscape: "\\u{1F600}" });
  });
});

describe("lorem", () => {
  it("is deterministic for a seed and respects counts", () => {
    const a = lorem({ unit: "words", count: 12, startWithLorem: false, seed: 7 });
    expect(a).toBe(lorem({ unit: "words", count: 12, startWithLorem: false, seed: 7 }));
    expect(a.split(" ")).toHaveLength(12);
    expect(lorem({ unit: "paragraphs", count: 3, startWithLorem: true, seed: 1 }).startsWith("Lorem ipsum dolor sit amet")).toBe(true);
    expect(lorem({ unit: "paragraphs", count: 3, startWithLorem: false, seed: 1 }).split("\n\n")).toHaveLength(3);
  });
});
