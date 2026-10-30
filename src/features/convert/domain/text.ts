import { decodeText } from "@/features/data/domain/parse";
import { requireText, LIMITS, type InputFile } from "./detect";
import type { Block, DocModel, ListItem } from "./model";

/*
 * Plain text → document model. By default every line is kept exactly:
 * consecutive lines form one paragraph (joined with line breaks) and each
 * blank line starts a new paragraph. Extra blank lines become empty
 * paragraphs so vertical spacing survives. A form feed becomes a page break.
 *
 * With `markdownLite`, lines starting with "# " become headings and lines
 * starting with "- ", "* ", "• " or "1. " become Word lists.
 */

export interface TextOptions {
  markdownLite: boolean;
}

/** Decodes a text file (UTF-8 with BOM handling, Windows-1252 fallback). */
export function readTextFile(file: InputFile): { text: string; warnings: string[] } {
  requireText(file, LIMITS.text, "a plain-text file (.txt)");
  const { text, warning } = decodeText(file.bytes);
  return { text, warnings: warning ? [warning] : [] };
}

export function textToModel(text: string, options: TextOptions): DocModel {
  const lines = text.replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  let para: string[] = [];
  let list: { ordered: boolean; items: ListItem[] } | null = null;
  let blankRun = 0;

  const flushPara = () => {
    if (para.length) blocks.push({ kind: "paragraph", runs: [{ text: para.join("\n") }] });
    para = [];
  };
  const flushList = () => {
    if (list) blocks.push({ kind: "list", ...list });
    list = null;
  };

  for (const raw of lines) {
    const pageParts = raw.split("\f");
    for (let pi = 0; pi < pageParts.length; pi++) {
      if (pi > 0) {
        flushPara();
        flushList();
        blocks.push({ kind: "pageBreak" });
      }
      const line = pageParts[pi]!;
      if (pageParts.length > 1 && line === "") continue;
      if (line.trim() === "") {
        flushPara();
        flushList();
        blankRun++;
        // The first blank line separates paragraphs; further ones are kept as empty paragraphs.
        if (blankRun > 1) blocks.push({ kind: "paragraph", runs: [] });
        continue;
      }
      blankRun = 0;
      if (options.markdownLite) {
        const h = /^(#{1,6})\s+(.*)$/.exec(line);
        if (h) {
          flushPara();
          flushList();
          blocks.push({ kind: "heading", level: h[1]!.length as 1, runs: [{ text: h[2]!.trim() }] });
          continue;
        }
        const li = /^(\s*)(?:([-*•])|(\d+)[.)])\s+(.*)$/.exec(line);
        if (li) {
          flushPara();
          const ordered = !li[2];
          const listState: { ordered: boolean; items: ListItem[] } | null = list;
          if (listState && listState.ordered !== ordered) flushList();
          const current: { ordered: boolean; items: ListItem[] } = list ?? { ordered, items: [] };
          current.items.push({ runs: [{ text: li[4]! }], level: Math.min(8, Math.floor(li[1]!.replace(/\t/g, "  ").length / 2)) });
          list = current;
          continue;
        }
        flushList();
      }
      para.push(line);
    }
  }
  flushPara();
  flushList();
  // Trailing empty paragraphs add nothing.
  while (blocks.length && blocks[blocks.length - 1]!.kind === "paragraph" && (blocks[blocks.length - 1] as { runs: unknown[] }).runs.length === 0) blocks.pop();
  return { blocks, warnings: [] };
}
