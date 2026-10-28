import { describe, expect, it } from "vitest";
import { NAV_GROUPS, isNavActive } from "@/config/navigation";
import { TOOL_CATEGORIES, TOOLS, searchTools, toolHref, toolsInCategory } from "@/config/tool-registry";
import { FONT_IDS, fontStack, isFontId } from "@/config/fonts";
import { historyReducer, type HistoryState } from "@/hooks/use-history";
import { matchesHotkey } from "@/hooks/use-browser";
import { IMPLEMENTED_CUSTOM_TOOLS } from "@/features/tools/components/tool-renderer";
import { TRANSFORM_DEFINITIONS, defaultOptions } from "@/features/tools/registry/transform-definitions";

describe("tool registry", () => {
  it("has unique slugs, valid categories and an implementation for every tool", () => {
    const slugs = TOOLS.map((t) => t.slug);
    expect(new Set(slugs).size).toBe(slugs.length);
    const categories = new Set(TOOL_CATEGORIES.map((c) => c.id));
    const implemented = new Set([...IMPLEMENTED_CUSTOM_TOOLS, ...TRANSFORM_DEFINITIONS.map((d) => d.slug)]);
    for (const t of TOOLS) {
      expect(categories.has(t.category)).toBe(true);
      (t.alsoIn ?? []).forEach((c) => expect(categories.has(c)).toBe(true));
      expect(implemented.has(t.slug), `${t.slug} has no implementation`).toBe(true);
      expect(toolHref(t)).toBe(`/tools/${t.category}/${t.slug}/`);
    }
    // No implementation without registry metadata.
    for (const slug of implemented) expect(slugs).toContain(slug);
  });

  it("every category has tools and tools appear in their extra categories", () => {
    for (const c of TOOL_CATEGORIES) expect(toolsInCategory(c.id).length).toBeGreaterThan(3);
    expect(toolsInCategory("text").some((t) => t.slug === "url-encoder")).toBe(true);
  });

  it("searches by name and keyword", () => {
    expect(searchTools("json")[0]?.slug).toMatch(/^json/);
    expect(searchTools("camel").map((t) => t.slug)).toContain("case-converter");
    expect(searchTools("zzzz-nothing")).toEqual([]);
  });

  it("transform definitions run on their own samples without throwing", async () => {
    for (const def of TRANSFORM_DEFINITIONS) {
      if (/formatter$/.test(def.slug) && def.slug !== "json-formatter" && def.slug !== "xml-formatter") continue; // Prettier/SQL covered in e2e
      const result = await def.run(def.sample, defaultOptions(def));
      expect(result.error, `${def.slug}: ${result.error?.message}`).toBeUndefined();
      expect(result.output.length, def.slug).toBeGreaterThan(0);
    }
  });
});

describe("navigation", () => {
  it("highlights the right item", () => {
    const items = NAV_GROUPS.flatMap((g) => g.items);
    const find = (label: string) => items.find((i) => i.label === label)!;
    expect(isNavActive("/resume/edit/", find("Resume Builder"))).toBe(true);
    expect(isNavActive("/tools/json/json-formatter/", find("JSON & Data"))).toBe(true);
    expect(isNavActive("/tools/json/json-formatter/", find("All tools"))).toBe(false);
    expect(isNavActive("/tools", find("All tools"))).toBe(true);
  });
});

describe("fonts", () => {
  it("maps every font id to a CSS variable stack", () => {
    for (const id of FONT_IDS) expect(fontStack(id)).toMatch(/^var\(--font-/);
    expect(isFontId("inter")).toBe(true);
    expect(isFontId("comic-sans")).toBe(false);
  });
});

describe("undo history", () => {
  const init: HistoryState<number> = { past: [], present: 0, future: [], lastGroup: null, lastAt: 0 };
  const set = (s: HistoryState<number>, v: number, group?: string, now = 0) => historyReducer(s, { type: "set", updater: () => v, group, now, coalesceMs: 900, limit: 3 });

  it("undoes and redoes", () => {
    let s = set(set(init, 1), 2);
    s = historyReducer(s, { type: "undo" });
    expect(s.present).toBe(1);
    s = historyReducer(s, { type: "redo" });
    expect(s.present).toBe(2);
    expect(historyReducer(init, { type: "undo" })).toBe(init);
  });
  it("coalesces rapid edits in the same group", () => {
    let s = set(init, 1, "title", 0);
    s = set(s, 2, "title", 100);
    s = set(s, 3, "title", 200);
    expect(s.past).toEqual([0]);
    s = set(s, 4, "title", 5000);
    expect(s.past).toEqual([0, 3]);
  });
  it("clears redo on a new edit and caps history length", () => {
    let s = set(set(set(set(init, 1), 2), 3), 4);
    expect(s.past).toEqual([1, 2, 3]);
    s = historyReducer(s, { type: "undo" });
    s = set(s, 9);
    expect(s.future).toEqual([]);
  });
  it("ignores no-op updates", () => {
    const s = set(init, 1);
    expect(historyReducer(s, { type: "set", updater: (v) => v, now: 0, coalesceMs: 900, limit: 3 })).toBe(s);
  });
});

describe("hotkeys", () => {
  const ev = (key: string, mods: Partial<KeyboardEvent> = {}) => ({ key, code: `Key${key.toUpperCase()}`, ctrlKey: false, metaKey: false, shiftKey: false, altKey: false, ...mods }) as KeyboardEvent;
  it("matches modifier combinations exactly", () => {
    expect(matchesHotkey(ev("k", { ctrlKey: true }), "mod+k")).toBe(true);
    expect(matchesHotkey(ev("k"), "mod+k")).toBe(false);
    expect(matchesHotkey(ev("z", { ctrlKey: true, shiftKey: true }), "mod+z")).toBe(false);
    expect(matchesHotkey(ev("Z", { ctrlKey: true, shiftKey: true }), "mod+shift+z")).toBe(true);
    expect(matchesHotkey(ev("ñ", { altKey: true, code: "KeyN" } as Partial<KeyboardEvent>), "alt+n")).toBe(true);
  });
});
