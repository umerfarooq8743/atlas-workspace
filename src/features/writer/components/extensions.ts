import { Extension, Node, mergeAttributes, type AnyExtension } from "@tiptap/core";
import { Plugin, PluginKey, TextSelection, type EditorState, type Transaction } from "@tiptap/pm/state";
import { Decoration, DecorationSet } from "@tiptap/pm/view";
import type { Node as PMNodeType } from "@tiptap/pm/model";
import StarterKit from "@tiptap/starter-kit";
import { TextStyleKit } from "@tiptap/extension-text-style";
import Highlight from "@tiptap/extension-highlight";
import TextAlign from "@tiptap/extension-text-align";
import { TableKit, TableCell, TableHeader } from "@tiptap/extension-table";
import Image from "@tiptap/extension-image";
import { Placeholder } from "@tiptap/extensions";
import DOMPurify from "dompurify";
import { safeHref, safeImageSrc } from "../domain/content";

/*
 * The Writer editor's extension set. Everything that reaches the document
 * goes through allowlists: links must be web/email/phone links, images must
 * be embedded data (remote images are never fetched), pasted HTML is
 * sanitized first.
 */

declare module "@tiptap/core" {
  interface Commands<ReturnType> {
    paragraphFormat: {
      indent: () => ReturnType;
      outdent: () => ReturnType;
      setLineHeight: (value: string | null) => ReturnType;
    };
    pageBreak: {
      setPageBreak: () => ReturnType;
    };
    search: {
      setSearch: (term: string, matchCase: boolean) => ReturnType;
      goToMatch: (direction: 1 | -1) => ReturnType;
      replaceCurrent: (replacement: string) => ReturnType;
      replaceAll: (replacement: string) => ReturnType;
      clearSearch: () => ReturnType;
    };
  }
}

const TEXT_BLOCKS = ["paragraph", "heading"];

/** Indentation (0–8 steps of 0.5 in) and line spacing on paragraphs and headings. */
export const ParagraphFormat = Extension.create({
  name: "paragraphFormat",
  addGlobalAttributes() {
    return [
      {
        types: TEXT_BLOCKS,
        attributes: {
          indent: {
            default: 0,
            parseHTML: (el) => Math.max(0, Math.min(8, Number(el.getAttribute("data-indent")) || 0)),
            renderHTML: (attrs) => (attrs.indent ? { "data-indent": attrs.indent, style: `margin-left: ${attrs.indent * 2}em` } : {}),
          },
          lineHeight: {
            default: null,
            parseHTML: (el) => {
              const v = el.style.lineHeight;
              return ["1", "1.15", "1.5", "2", "2.5", "3"].includes(v) ? v : null;
            },
            renderHTML: (attrs) => (attrs.lineHeight ? { style: `line-height: ${attrs.lineHeight}` } : {}),
          },
        },
      },
    ];
  },
  addCommands() {
    const change =
      (fn: (current: number) => number) =>
      () =>
      ({ tr, state, dispatch }: { tr: Transaction; state: EditorState; dispatch?: (tr: Transaction) => void }) => {
        let changed = false;
        state.doc.nodesBetween(state.selection.from, state.selection.to, (node, pos) => {
          if (!TEXT_BLOCKS.includes(node.type.name)) return;
          const next = Math.max(0, Math.min(8, fn(Number(node.attrs.indent) || 0)));
          if (next !== node.attrs.indent) {
            tr.setNodeMarkup(pos, undefined, { ...node.attrs, indent: next });
            changed = true;
          }
        });
        if (changed && dispatch) dispatch(tr);
        return changed;
      };
    return {
      indent: change((n) => n + 1),
      outdent: change((n) => n - 1),
      setLineHeight:
        (value) =>
        ({ commands }) =>
          TEXT_BLOCKS.map((t) => commands.updateAttributes(t, { lineHeight: value })).some(Boolean),
    };
  },
  addKeyboardShortcuts() {
    return {
      "Mod-]": () => this.editor.commands.indent(),
      "Mod-[": () => this.editor.commands.outdent(),
    };
  },
});

/** A manual page break: forces a new page in DOCX and PDF exports. */
export const PageBreak = Node.create({
  name: "pageBreak",
  group: "block",
  atom: true,
  selectable: true,
  parseHTML: () => [{ tag: "div[data-page-break]" }],
  renderHTML: ({ HTMLAttributes }) => ["div", mergeAttributes(HTMLAttributes, { "data-page-break": "", class: "writer-page-break", role: "separator", "aria-label": "Page break" })],
  addCommands() {
    return {
      setPageBreak:
        () =>
        ({ chain }) =>
          chain().insertContent({ type: this.name }).createParagraphNear().run(),
    };
  },
  addKeyboardShortcuts() {
    return { "Mod-Enter": () => this.editor.commands.setPageBreak() };
  },
});

/** Table cells with an optional background colour. */
const cellColor = {
  backgroundColor: {
    default: null,
    parseHTML: (el: HTMLElement) => el.getAttribute("data-bg") || null,
    renderHTML: (attrs: { backgroundColor?: string | null }) => (attrs.backgroundColor && /^#[0-9a-f]{3,8}$/i.test(attrs.backgroundColor) ? { "data-bg": attrs.backgroundColor, style: `background-color: ${attrs.backgroundColor}` } : {}),
  },
};
const ColoredCell = TableCell.extend({ addAttributes: function () { return { ...this.parent?.(), ...cellColor }; } });
const ColoredHeader = TableHeader.extend({ addAttributes: function () { return { ...this.parent?.(), ...cellColor }; } });

/** Images: embedded data only; width/height kept for resizing. */
const SafeImage = Image.extend({
  parseHTML() {
    return [{ tag: "img[src]", getAttrs: (el) => (safeImageSrc((el as HTMLElement).getAttribute("src")) ? null : false) }];
  },
}).configure({ inline: false, allowBase64: true, resize: { enabled: true, directions: ["bottom-right", "right", "left", "bottom-left"], minWidth: 32, minHeight: 32, alwaysPreserveAspectRatio: true } });

/* ------------------------------- Find & replace ------------------------------ */

export interface SearchState {
  term: string;
  matchCase: boolean;
  matches: Array<{ from: number; to: number }>;
  index: number;
}

export const searchKey = new PluginKey<SearchState>("atlas-search");

/** Finds matches inside each text block, across formatting boundaries. */
export function findMatches(doc: PMNodeType, term: string, matchCase: boolean): Array<{ from: number; to: number }> {
  if (!term) return [];
  const needle = matchCase ? term : term.toLowerCase();
  const out: Array<{ from: number; to: number }> = [];
  doc.descendants((node, pos) => {
    if (!node.isTextblock) return true;
    let text = "";
    const map: number[] = [];
    node.forEach((child, offset) => {
      if (child.isText) {
        for (let i = 0; i < child.text!.length; i++) {
          text += child.text![i];
          map.push(pos + 1 + offset + i);
        }
      } else {
        // Inline non-text nodes (hard breaks, images) separate words.
        text += "\u0000";
        map.push(-1);
      }
    });
    const hay = matchCase ? text : text.toLowerCase();
    let i = hay.indexOf(needle);
    while (i >= 0 && out.length < 10_000) {
      const from = map[i]!;
      const to = map[i + needle.length - 1]! + 1;
      if (from >= 0 && to > from) out.push({ from, to });
      i = hay.indexOf(needle, i + Math.max(1, needle.length));
    }
    return false;
  });
  return out;
}

export const Search = Extension.create({
  name: "search",
  addProseMirrorPlugins() {
    return [
      new Plugin<SearchState>({
        key: searchKey,
        state: {
          init: () => ({ term: "", matchCase: false, matches: [], index: -1 }),
          apply(tr, prev) {
            const meta = tr.getMeta(searchKey) as Partial<SearchState> | undefined;
            const next = { ...prev, ...(meta ?? {}) };
            if (meta || tr.docChanged) {
              next.matches = findMatches(tr.doc, next.term, next.matchCase);
              if (next.index >= next.matches.length) next.index = next.matches.length ? 0 : -1;
            }
            return next;
          },
        },
        props: {
          decorations(state) {
            const s = searchKey.getState(state);
            if (!s?.matches.length) return null;
            return DecorationSet.create(
              state.doc,
              s.matches.map((m, i) => Decoration.inline(m.from, m.to, { class: i === s.index ? "writer-search-current" : "writer-search-match" })),
            );
          },
        },
      }),
    ];
  },
  addCommands() {
    return {
      setSearch:
        (term, matchCase) =>
        ({ tr, dispatch }) => {
          if (dispatch) dispatch(tr.setMeta(searchKey, { term, matchCase, index: -1 }));
          return true;
        },
      clearSearch:
        () =>
        ({ tr, dispatch }) => {
          if (dispatch) dispatch(tr.setMeta(searchKey, { term: "", index: -1 }));
          return true;
        },
      goToMatch:
        (direction) =>
        ({ state, tr, dispatch }) => {
          const s = searchKey.getState(state);
          if (!s?.matches.length) return false;
          const index = (s.index + direction + s.matches.length) % s.matches.length;
          const m = s.matches[index]!;
          if (dispatch) dispatch(tr.setMeta(searchKey, { index }).setSelection(TextSelection.create(tr.doc, m.from, m.to)).scrollIntoView());
          return true;
        },
      replaceCurrent:
        (replacement) =>
        ({ state, tr, dispatch }) => {
          const s = searchKey.getState(state);
          if (!s?.matches.length) return false;
          const m = s.matches[Math.max(0, s.index)]!;
          if (dispatch) dispatch(replacement ? tr.insertText(replacement, m.from, m.to) : tr.delete(m.from, m.to));
          return true;
        },
      replaceAll:
        (replacement) =>
        ({ state, tr, dispatch }) => {
          const s = searchKey.getState(state);
          if (!s?.matches.length) return false;
          // Replace from the end so earlier positions stay valid.
          for (const m of [...s.matches].reverse()) {
            if (replacement) tr.insertText(replacement, m.from, m.to);
            else tr.delete(m.from, m.to);
          }
          if (dispatch) dispatch(tr);
          return true;
        },
    };
  },
});

/* ------------------------------- Paste safety ------------------------------- */

export interface PasteReport {
  removedImages: number;
}

/**
 * Sanitizes pasted HTML: no scripts, styles, frames, forms or event
 * handlers; links limited to safe schemes; remote images replaced by a
 * visible note (they are never loaded).
 */
export function sanitizePastedHtml(html: string, report: PasteReport = { removedImages: 0 }): string {
  if (typeof window === "undefined") return "";
  const clean = DOMPurify.sanitize(html, {
    FORBID_TAGS: ["script", "style", "iframe", "object", "embed", "form", "input", "button", "textarea", "select", "link", "meta", "svg", "math", "video", "audio", "source"],
    FORBID_ATTR: ["srcset", "formaction", "background"],
    ALLOW_DATA_ATTR: true,
  });
  const doc = new DOMParser().parseFromString(`<body>${clean}</body>`, "text/html");
  doc.querySelectorAll("img").forEach((img) => {
    if (safeImageSrc(img.getAttribute("src"))) return;
    report.removedImages++;
    const note = doc.createElement("span");
    note.textContent = `[Image not loaded${img.getAttribute("alt") ? `: ${img.getAttribute("alt")}` : ""}]`;
    img.replaceWith(note);
  });
  doc.querySelectorAll("a[href]").forEach((a) => {
    if (!safeHref(a.getAttribute("href"))) a.removeAttribute("href");
  });
  return doc.body.innerHTML;
}

export function writerExtensions(placeholder = "Start writing…"): AnyExtension[] {
  return [
    StarterKit.configure({
      heading: { levels: [1, 2, 3, 4, 5, 6] },
      link: {
        openOnClick: false,
        autolink: true,
        linkOnPaste: true,
        defaultProtocol: "https",
        protocols: ["mailto", "tel"],
        isAllowedUri: (url) => Boolean(safeHref(url)),
        shouldAutoLink: (url) => Boolean(safeHref(/^[a-z]+:/i.test(url) ? url : `https://${url}`)),
        HTMLAttributes: { rel: "noopener noreferrer nofollow", target: "_blank" },
      },
    }),
    TextStyleKit.configure({ backgroundColor: false, fontFamily: false, lineHeight: false }),
    Highlight.configure({ multicolor: true }),
    TextAlign.configure({ types: TEXT_BLOCKS, alignments: ["left", "center", "right", "justify"] }),
    TableKit.configure({ table: { resizable: true, allowTableNodeSelection: true }, tableCell: false, tableHeader: false }),
    ColoredCell,
    ColoredHeader,
    SafeImage,
    ParagraphFormat,
    PageBreak,
    Search,
    Placeholder.configure({ placeholder }),
  ];
}
