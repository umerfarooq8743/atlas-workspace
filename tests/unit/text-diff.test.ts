import { describe, expect, it } from "vitest";
import {
  align,
  compareTexts,
  comparisonSummary,
  DEFAULT_DIFF_OPTIONS,
  DIFF_LIMITS,
  diffReport,
  DiffInputError,
  formatSimilarity,
  refineLine,
  similarityDetail,
  tokenizeWords,
  unifiedDiff,
  viewItems,
  type DiffBlock,
  type DiffOptions,
  type Segment,
} from "@/features/tools/transformations/text-diff";
import { graphemes, mulberry32, WORD_PATTERN } from "@/features/tools/transformations/text";

const opts = (patch: Partial<DiffOptions> = {}): DiffOptions => ({ ...DEFAULT_DIFF_OPTIONS, ...patch });
const changes = (blocks: DiffBlock[]) => blocks.filter((b): b is Extract<DiffBlock, { type: "change" }> => b.type === "change");
const texts = (segments: Segment[] | undefined, type: Segment["type"]) => (segments ?? []).filter((s) => s.type === type).map((s) => s.text);

/** Reference longest common subsequence length (O(n·m) dynamic programming). */
function lcs(a: string[], b: string[]): number {
  const row = new Array<number>(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    let prev = 0;
    for (let j = 1; j <= b.length; j++) {
      const tmp = row[j]!;
      row[j] = a[i - 1] === b[j - 1] ? prev + 1 : Math.max(row[j]!, row[j - 1]!);
      prev = tmp;
    }
  }
  return row[b.length]!;
}

describe("compareTexts: line mode", () => {
  it("reports identical texts", () => {
    const r = compareTexts("a\nb", "a\nb");
    expect(r.stats.identical).toBe(true);
    expect(r.stats.changedSections).toBe(0);
    expect(r.stats.similarity).toEqual({ exact: true, ratio: 1, matched: 2, total: 4 });
    expect(formatSimilarity(r.stats.similarity)).toBe("100%");
    expect(r.blocks).toEqual([{ type: "equal", lines: [{ left: { no: 1, text: "a" }, right: { no: 1, text: "a" } }, { left: { no: 2, text: "b" }, right: { no: 2, text: "b" } }] }]);
  });

  it("handles empty inputs", () => {
    const both = compareTexts("", "");
    expect(both.stats.identical).toBe(true);
    expect(both.blocks).toEqual([]);
    expect(formatSimilarity(both.stats.similarity)).toBe("100%");
    const added = compareTexts("", "one\ntwo");
    expect(added.stats).toMatchObject({ addedLines: 2, removedLines: 0, changedSections: 1, identical: false });
    expect(added.stats.similarity).toMatchObject({ exact: true, ratio: 0 });
    expect(compareTexts("gone", "").stats).toMatchObject({ addedLines: 0, removedLines: 1 });
  });

  it("reports completely different texts", () => {
    const r = compareTexts("alpha\nbeta", "gamma\ndelta\nepsilon");
    expect(r.stats).toMatchObject({ addedLines: 3, removedLines: 2, changedSections: 1 });
    expect(r.stats.similarity).toMatchObject({ exact: true, ratio: 0 });
    expect(formatSimilarity(r.stats.similarity)).toBe("0.0%");
  });

  it("finds added, removed and changed lines with their line numbers", () => {
    const r = compareTexts("one\ntwo\nthree\nfour", "one\n2\nthree\nfour\nfive");
    const [changed, added] = changes(r.blocks);
    expect(changed).toMatchObject({ removed: [{ no: 2, text: "two" }], added: [{ no: 2, text: "2" }] });
    expect(added).toMatchObject({ removed: [], added: [{ no: 5, text: "five" }] });
    expect(r.stats).toMatchObject({ addedLines: 2, removedLines: 1, changedSections: 2 });
    // 3 common lines of 4 + 5.
    expect(r.stats.similarity).toMatchObject({ exact: true, matched: 3, total: 9 });
    expect(formatSimilarity(r.stats.similarity)).toBe("66.6%");
  });

  it("keeps CRLF and LF texts comparable", () => {
    expect(compareTexts("a\r\nb", "a\nb").stats.identical).toBe(true);
  });

  it("counts both sides", () => {
    const r = compareTexts("Hello world 👍🏽", "Hello\nbrave world");
    expect(r.stats.original).toEqual({ characters: 13, words: 2, lines: 1 });
    expect(r.stats.modified).toEqual({ characters: 17, words: 3, lines: 2 });
  });
});

describe("compareTexts: options never change the displayed text", () => {
  it("ignores case only when asked", () => {
    expect(compareTexts("Hello", "hello").stats.identical).toBe(false);
    const r = compareTexts("Hello", "hello", opts({ ignoreCase: true }));
    expect(r.stats.identical).toBe(true);
    expect(r.blocks[0]).toEqual({ type: "equal", lines: [{ left: { no: 1, text: "Hello" }, right: { no: 1, text: "hello" } }] });
  });

  it("ignores all whitespace, or only leading and trailing whitespace", () => {
    expect(compareTexts("a  b", "ab", opts({ ignoreWhitespace: true })).stats.identical).toBe(true);
    expect(compareTexts("  a b  ", "a b", opts({ trimWhitespace: true })).stats.identical).toBe(true);
    expect(compareTexts("a  b", "a b", opts({ trimWhitespace: true })).stats.identical).toBe(false);
    expect(compareTexts("  x", "x").stats.identical).toBe(false);
  });

  it("ignores blank lines, keeping the real line numbers", () => {
    const r = compareTexts("a\n\nb", "a\nb\n   \n", opts({ ignoreBlankLines: true }));
    expect(r.stats.identical).toBe(true);
    expect(r.blocks[0]).toMatchObject({ type: "equal", lines: [{ left: { no: 1 } }, { left: { no: 3, text: "b" }, right: { no: 2, text: "b" } }] });
    expect(compareTexts("a\n\nb", "a\nb").stats.identical).toBe(false);
  });
});

describe("compareTexts: word and character modes", () => {
  it("refines a changed line into words", () => {
    const r = compareTexts("The quick brown fox", "The slow brown fox jumps", opts({ mode: "words" }));
    const block = changes(r.blocks)[0]!;
    expect(texts(block.refined[0]?.left, "removed")).toEqual(["quick"]);
    expect(texts(block.refined[0]?.right, "added")).toEqual(["slow", " jumps"]);
    expect(block.refined[0]?.right.map((s) => s.text).join("")).toBe("The slow brown fox jumps");
    expect(r.stats).toMatchObject({ addedWords: 2, removedWords: 1 });
    // Words: 3 common of 4 + 5.
    expect(r.stats.similarity).toMatchObject({ exact: true, matched: 3, total: 9 });
  });

  it("refines a changed line into characters", () => {
    const r = compareTexts("colour", "color", opts({ mode: "chars" }));
    const pair = changes(r.blocks)[0]!.refined[0]!;
    expect(pair.left).toEqual([
      { type: "equal", text: "colo" },
      { type: "removed", text: "u" },
      { type: "equal", text: "r" },
    ]);
    expect(pair.right).toEqual([{ type: "equal", text: "color" }]);
    expect(r.stats.similarity).toMatchObject({ exact: true, matched: 5, total: 11 });
  });

  it("keeps emoji, accents and punctuation intact", () => {
    const pair = refineLine("Great 👍🏽 job, café!", "Great 👍🏿 job; cafe!", opts({ mode: "chars" }))!;
    expect(texts(pair.left, "removed")).toEqual(["👍🏽", ",", "é"]);
    expect(texts(pair.right, "added")).toEqual(["👍🏿", ";", "e"]);
    expect(tokenizeWords("Hi, don't stop—now 🎉🎉")).toEqual(["Hi", ",", " ", "don't", " ", "stop", "—", "now", " ", "🎉", "🎉"]);
    const words = refineLine("Hello, world", "Hello; world", opts({ mode: "words" }))!;
    expect(texts(words.left, "removed")).toEqual([","]);
    expect(texts(words.right, "added")).toEqual([";"]);
  });

  it("applies case and whitespace options inside lines", () => {
    const pair = refineLine("Hello  World x", "hello World y", opts({ mode: "words", ignoreCase: true, ignoreWhitespace: true }))!;
    expect(texts(pair.left, "removed")).toEqual(["x"]);
    expect(texts(pair.right, "added")).toEqual(["y"]);
    const r = compareTexts("A  b", "a b", opts({ mode: "chars", ignoreCase: true, ignoreWhitespace: true }));
    expect(r.stats.identical).toBe(true);
    expect(r.stats.similarity).toMatchObject({ exact: true, ratio: 1 });
  });

  it("counts words across re-wrapped lines", () => {
    const r = compareTexts("one two\nthree four", "one two three\nfour", opts({ mode: "words" }));
    expect(r.stats).toMatchObject({ addedWords: 0, removedWords: 0, addedLines: 2, removedLines: 2 });
    expect(r.stats.similarity).toMatchObject({ exact: true, ratio: 1 });
  });

  it("skips refinement for very long line pairs", () => {
    const long = "x".repeat(DIFF_LIMITS.maxRefineChars);
    expect(refineLine(long, `${long}y`, opts({ mode: "chars" }))).toBeNull();
  });

  it("does not refine in line mode", () => {
    expect(changes(compareTexts("a", "b").blocks)[0]!.refined).toEqual([null]);
  });
});

describe("similarity is exact", () => {
  it("matches a reference LCS for random texts in every mode", () => {
    const rand = mulberry32(7);
    const pick = (alphabet: string[], n: number) => Array.from({ length: n }, () => alphabet[Math.floor(rand() * alphabet.length)]!);
    for (let t = 0; t < 40; t++) {
      const lineA = pick(["a", "b", "c", "d"], 1 + Math.floor(rand() * 12));
      const lineB = pick(["a", "b", "c", "d"], 1 + Math.floor(rand() * 12));
      const lines = compareTexts(lineA.join("\n"), lineB.join("\n"));
      expect(lines.stats.similarity).toEqual({ exact: true, ratio: (2 * lcs(lineA, lineB)) / (lineA.length + lineB.length), matched: lcs(lineA, lineB), total: lineA.length + lineB.length });

      const a = pick(["ab", "cd", "ef", "g", "h"], 1 + Math.floor(rand() * 15)).join(" ");
      const b = pick(["ab", "cd", "ef", "g", "h"], 1 + Math.floor(rand() * 15)).join(" ");
      const wa = a.match(WORD_PATTERN)!;
      const wb = b.match(WORD_PATTERN)!;
      expect(compareTexts(a, b, opts({ mode: "words" })).stats.similarity).toMatchObject({ exact: true, matched: lcs(wa, wb), total: wa.length + wb.length });
      const ca = graphemes(a);
      const cb = graphemes(b);
      expect(compareTexts(a, b, opts({ mode: "chars" })).stats.similarity).toMatchObject({ exact: true, matched: lcs(ca, cb), total: ca.length + cb.length });
    }
  });

  it("never rounds a non-identical result up to 100%", () => {
    expect(formatSimilarity({ exact: true, ratio: 0.99996, matched: 1, total: 2 })).toBe("99.9%");
    expect(formatSimilarity({ exact: true, ratio: 0.5, matched: 1, total: 4 })).toBe("50.0%");
    expect(formatSimilarity({ exact: false, below: 0.123, total: 10 })).toBe("below 12.3%");
  });
});

describe("large inputs", () => {
  it("aligns 20,000 lines with a few changes", () => {
    const base = Array.from({ length: 20_000 }, (_, i) => `line ${i}`);
    const changed = [...base];
    changed[100] = "changed";
    changed.splice(15_000, 1);
    changed.push("tail");
    const started = performance.now();
    const r = compareTexts(base.join("\n"), changed.join("\n"));
    expect(performance.now() - started).toBeLessThan(5_000);
    expect(r.stats).toMatchObject({ addedLines: 2, removedLines: 2, changedSections: 3, identical: false });
    expect(r.stats.similarity).toMatchObject({ exact: true, matched: 19_998 });
  });

  it("stops at the edit limit and gives an honest upper bound", () => {
    const a = Array.from({ length: 60 }, (_, i) => `a${i}`).join("\n");
    const b = Array.from({ length: 60 }, (_, i) => `b${i}`).join("\n");
    const r = compareTexts(a, b, DEFAULT_DIFF_OPTIONS, { maxEdits: 50 });
    expect(r.maxEdits).toBe(50);
    expect(r.lineAlignmentLimited).toBe(true);
    expect(r.stats).toMatchObject({ addedLines: 60, removedLines: 60, changedSections: 1, addedWords: null, removedWords: null });
    expect(r.stats.similarity).toEqual({ exact: false, below: 1 - 50 / 120, total: 120 });
    expect(similarityDetail(r)).toBe("below 58.3%: more than 50 lines differ, so the texts were not aligned exactly");
    expect(diffReport(r)).toContain("more than 50 lines differ, so all lines are shown as replaced");
    // The same texts align exactly when the limit allows it; the default limit applies otherwise.
    expect(compareTexts(a, b, DEFAULT_DIFF_OPTIONS, { maxEdits: 120 }).stats.similarity).toMatchObject({ exact: true, ratio: 0 });
    expect(compareTexts(a, b).maxEdits).toBe(DIFF_LIMITS.maxEdits);
    expect(align(["a"], ["b"], 1)).toBeNull();
    expect(align(["a"], ["b"], 2)).toMatchObject({ matched: 0 });
  });

  it("rejects inputs over the limits instead of truncating them", () => {
    expect(() => compareTexts("x".repeat(DIFF_LIMITS.maxChars + 1), "")).toThrow(DiffInputError);
    expect(() => compareTexts("", "\n".repeat(DIFF_LIMITS.maxLines))).toThrow(/lines/);
  });
});

describe("display and report helpers", () => {
  const ten = Array.from({ length: 10 }, (_, i) => `l${i + 1}`);
  const changedTen = ten.map((l, i) => (i === 5 ? "CHANGED" : l));

  it("collapses unchanged runs around changes and can expand them", () => {
    const r = compareTexts(ten.join("\n"), changedTen.join("\n"));
    const items = viewItems(r.blocks, { collapse: true, context: 2 });
    expect(items.map((i) => i.kind)).toEqual(["collapsed", "equal", "equal", "change", "equal", "equal", "collapsed"]);
    expect(items[0]).toMatchObject({ kind: "collapsed", count: 3, from: 0 });
    expect(items[6]).toMatchObject({ kind: "collapsed", count: 2, from: 2 });
    expect(viewItems(r.blocks, { collapse: true, context: 2, expanded: new Set([0]) }).filter((i) => i.kind === "collapsed")).toHaveLength(1);
    expect(viewItems(r.blocks, { collapse: false, context: 2 }).every((i) => i.kind !== "collapsed")).toBe(true);
    // Identical texts are never collapsed away.
    expect(viewItems(compareTexts("a\nb\nc\nd\ne\nf\ng\nh", "a\nb\nc\nd\ne\nf\ng\nh").blocks, { collapse: true, context: 1 }).every((i) => i.kind === "equal")).toBe(true);
  });

  it("writes a unified diff with hunk headers", () => {
    const r = compareTexts(ten.join("\n"), changedTen.join("\n"));
    expect(unifiedDiff(r, 1)).toBe(["--- Original", "+++ Modified", "@@ -5,3 +5,3 @@", " l5", "-l6", "+CHANGED", " l7"].join("\n"));
    expect(unifiedDiff(compareTexts("a\nb", "a\nb\nc"), 0)).toBe(["--- Original", "+++ Modified", "@@ -2,0 +3,1 @@", "+c"].join("\n"));
    // A single unchanged line is shown rather than collapsed into "1 unchanged line".
    expect(unifiedDiff(compareTexts("a\nb", "b"), 0)).toBe(["--- Original", "+++ Modified", "@@ -1,2 +1,1 @@", "-a", " b"].join("\n"));
    expect(unifiedDiff(compareTexts("same", "same"))).toBe("--- Original\n+++ Modified\n(no differences)");
  });

  it("builds a summary and a downloadable report", () => {
    const r = compareTexts("a b\nc", "a B\nc\nd", opts({ ignoreCase: true }));
    const summary = comparisonSummary(r);
    expect(summary).toContain("case ignored");
    expect(summary).toContain("Lines: +1 added, −0 removed");
    expect(summary).toContain("Similarity: 80.0% (2 × 2 common lines ÷ 5 lines in both texts)");
    const report = diffReport(r);
    expect(report).toContain("were not uploaded");
    expect(report).toContain("Similarity = 2 × units common");
    expect(report).toContain("+d");
  });
});
