"use client";

import { forwardRef, useEffect, useImperativeHandle, useRef } from "react";
import { closeBrackets, closeBracketsKeymap } from "@codemirror/autocomplete";
import { copyLineDown, copyLineUp, defaultKeymap, deleteLine, history, historyKeymap, indentWithTab, moveLineDown, moveLineUp, toggleComment } from "@codemirror/commands";
import { bracketMatching, foldGutter, foldKeymap, HighlightStyle, indentOnInput, indentUnit, syntaxHighlighting } from "@codemirror/language";
import { gotoLine, highlightSelectionMatches, openSearchPanel, search, searchKeymap } from "@codemirror/search";
import { Compartment, EditorSelection, EditorState, type Extension } from "@codemirror/state";
import {
  crosshairCursor,
  drawSelection,
  EditorView,
  highlightActiveLine,
  highlightActiveLineGutter,
  highlightSpecialChars,
  highlightWhitespace,
  keymap,
  lineNumbers,
  rectangularSelection,
} from "@codemirror/view";
import { tags as t } from "@lezer/highlight";
import type { NoteLanguage } from "../services/line-ops";

/*
 * Notepad++-style code editor for notes: line numbers, folding, syntax
 * highlighting, find & replace, go to line, multi-cursor and column
 * selection, line commands and a live status bar. Loaded on demand.
 */

async function loadLanguage(language: NoteLanguage): Promise<Extension> {
  switch (language) {
    case "json":
      return (await import("@codemirror/lang-json")).json();
    case "html":
      return (await import("@codemirror/lang-html")).html();
    case "css":
      return (await import("@codemirror/lang-css")).css();
    case "javascript":
      return (await import("@codemirror/lang-javascript")).javascript({ jsx: true });
    case "typescript":
      return (await import("@codemirror/lang-javascript")).javascript({ jsx: true, typescript: true });
    case "markdown":
      return (await import("@codemirror/lang-markdown")).markdown();
    case "xml":
      return (await import("@codemirror/lang-xml")).xml();
    case "sql":
      return (await import("@codemirror/lang-sql")).sql();
    default:
      return [];
  }
}

const highlight = HighlightStyle.define([
  { tag: [t.keyword, t.operatorKeyword, t.modifier, t.controlKeyword, t.definitionKeyword], color: "var(--syntax-keyword)" },
  { tag: [t.string, t.special(t.string), t.regexp], color: "var(--syntax-string)" },
  { tag: [t.number, t.integer, t.float], color: "var(--syntax-number)" },
  { tag: [t.bool, t.null, t.atom], color: "var(--syntax-bool)" },
  { tag: [t.comment, t.lineComment, t.blockComment], color: "var(--syntax-comment)", fontStyle: "italic" },
  { tag: [t.propertyName, t.definition(t.propertyName)], color: "var(--syntax-property)" },
  { tag: [t.tagName, t.typeName, t.className], color: "var(--syntax-tag)" },
  { tag: [t.attributeName, t.function(t.variableName)], color: "var(--syntax-attr)" },
  { tag: [t.punctuation, t.bracket, t.separator], color: "var(--syntax-punct)" },
  { tag: t.heading, fontWeight: "700", color: "var(--syntax-property)" },
  { tag: t.emphasis, fontStyle: "italic" },
  { tag: t.strong, fontWeight: "700" },
  { tag: t.link, color: "var(--syntax-string)", textDecoration: "underline" },
]);

const theme = EditorView.theme({
  "&": { height: "100%", backgroundColor: "var(--code-bg)", color: "var(--foreground)", fontSize: "var(--power-font-size, 14px)" },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": { fontFamily: "var(--font-mono)", lineHeight: "1.6", overflow: "auto" },
  ".cm-content": { padding: "8px 0", caretColor: "var(--primary)" },
  ".cm-gutters": { backgroundColor: "var(--code-gutter)", color: "var(--muted-foreground)", border: "none", borderRight: "1px solid var(--border)" },
  ".cm-lineNumbers .cm-gutterElement": { padding: "0 10px 0 14px", minWidth: "3ch" },
  ".cm-activeLine": { backgroundColor: "color-mix(in oklch, var(--primary) 7%, transparent)" },
  ".cm-activeLineGutter": { backgroundColor: "color-mix(in oklch, var(--primary) 12%, transparent)", color: "var(--foreground)", fontWeight: "600" },
  ".cm-selectionBackground, &.cm-focused .cm-selectionBackground, ::selection": { backgroundColor: "color-mix(in oklch, var(--primary) 24%, transparent) !important" },
  ".cm-selectionMatch": { backgroundColor: "color-mix(in oklch, var(--highlight) 30%, transparent)" },
  ".cm-searchMatch": { backgroundColor: "color-mix(in oklch, var(--highlight) 40%, transparent)", outline: "1px solid color-mix(in oklch, var(--highlight) 70%, transparent)" },
  ".cm-searchMatch.cm-searchMatch-selected": { backgroundColor: "color-mix(in oklch, var(--primary) 35%, transparent)" },
  ".cm-cursor": { borderLeftColor: "var(--primary)", borderLeftWidth: "2px" },
  ".cm-matchingBracket": { backgroundColor: "color-mix(in oklch, var(--success) 25%, transparent)", outline: "none" },
  ".cm-highlightSpace": { backgroundImage: "radial-gradient(circle at 50% 55%, var(--muted-foreground) 12%, transparent 13%)", opacity: 0.6 },
  ".cm-highlightTab": { opacity: 0.6 },
  ".cm-panels": { backgroundColor: "var(--surface)", color: "var(--foreground)", borderColor: "var(--border)" },
  ".cm-panels.cm-panels-top": { borderBottom: "1px solid var(--border)" },
  ".cm-panel.cm-search, .cm-panel.cm-gotoLine": { padding: "8px 10px", fontFamily: "var(--font-sans)", fontSize: "13px" },
  ".cm-panel input, .cm-panel .cm-textfield": { backgroundColor: "var(--background)", color: "var(--foreground)", border: "1px solid var(--input)", borderRadius: "6px", padding: "3px 8px" },
  ".cm-panel button, .cm-button": { backgroundImage: "none", backgroundColor: "var(--secondary)", color: "var(--secondary-foreground)", border: "1px solid var(--border)", borderRadius: "6px", padding: "3px 10px", cursor: "pointer" },
  ".cm-panel label": { color: "var(--muted-foreground)" },
  ".cm-foldPlaceholder": { backgroundColor: "var(--muted)", border: "1px solid var(--border)", color: "var(--muted-foreground)" },
});

export interface EditorStatus {
  line: number;
  column: number;
  selected: number;
  selections: number;
  lines: number;
}

export interface PowerEditorHandle {
  /** Replaces the main selection (or the whole document when nothing is selected) using `fn`. */
  transformSelection: (fn: (text: string) => string) => void;
  find: () => void;
  goToLine: () => void;
  focus: () => void;
}

export interface PowerEditorProps {
  value: string;
  onChange: (value: string) => void;
  language: NoteLanguage;
  wrap: boolean;
  showWhitespace: boolean;
  tabSize: number;
  fontSize: number;
  onStatus?: (status: EditorStatus) => void;
}

function statusOf(state: EditorState): EditorStatus {
  const main = state.selection.main;
  const line = state.doc.lineAt(main.head);
  return {
    line: line.number,
    column: main.head - line.from + 1,
    selected: state.selection.ranges.reduce((n, r) => n + (r.to - r.from), 0),
    selections: state.selection.ranges.length,
    lines: state.doc.lines,
  };
}

const PowerEditorImpl = forwardRef<PowerEditorHandle, PowerEditorProps>(function PowerEditorImpl({ value, onChange, language, wrap, showWhitespace, tabSize, fontSize, onStatus }, ref) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const callbacks = useRef({ onChange, onStatus });
  const comps = useRef({ lang: new Compartment(), wrap: new Compartment(), ws: new Compartment(), tab: new Compartment() });
  const initial = useRef({ value, wrap, showWhitespace, tabSize });

  useEffect(() => {
    callbacks.current = { onChange, onStatus };
  });

  useImperativeHandle(ref, () => ({
    transformSelection: (fn) => {
      const view = viewRef.current;
      if (!view) return;
      const { state } = view;
      const ranges = state.selection.ranges.filter((r) => !r.empty);
      if (ranges.length === 0) {
        const next = fn(state.doc.toString());
        view.dispatch({ changes: { from: 0, to: state.doc.length, insert: next }, selection: EditorSelection.cursor(Math.min(state.selection.main.head, next.length)), userEvent: "input.transform" });
      } else {
        // Expand to whole lines so line operations behave like Notepad++.
        const tr = state.changeByRange((r) => {
          if (r.empty) return { range: r };
          const from = state.doc.lineAt(r.from).from;
          const to = state.doc.lineAt(r.to === state.doc.lineAt(r.to).from && r.to > r.from ? r.to - 1 : r.to).to;
          const insert = fn(state.sliceDoc(from, to));
          return { changes: { from, to, insert }, range: EditorSelection.range(from, from + insert.length) };
        });
        view.dispatch(state.update(tr, { userEvent: "input.transform" }));
      }
      view.focus();
    },
    find: () => {
      const view = viewRef.current;
      if (view) openSearchPanel(view);
    },
    goToLine: () => {
      const view = viewRef.current;
      if (view) gotoLine(view);
    },
    focus: () => viewRef.current?.focus(),
  }));

  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const c = comps.current;
    const init = initial.current;
    const view = new EditorView({
      parent: host,
      state: EditorState.create({
        doc: init.value,
        extensions: [
          lineNumbers(),
          highlightActiveLineGutter(),
          foldGutter(),
          highlightSpecialChars(),
          history(),
          drawSelection(),
          EditorState.allowMultipleSelections.of(true),
          indentOnInput(),
          bracketMatching(),
          closeBrackets(),
          rectangularSelection(),
          crosshairCursor(),
          highlightActiveLine(),
          highlightSelectionMatches(),
          search({ top: true }),
          syntaxHighlighting(highlight),
          keymap.of([
            { key: "Mod-d", run: copyLineDown, preventDefault: true },
            { key: "Mod-Shift-d", run: copyLineUp, preventDefault: true },
            { key: "Mod-l", run: deleteLine, preventDefault: true },
            { key: "Mod-Shift-Up", run: moveLineUp, preventDefault: true },
            { key: "Mod-Shift-Down", run: moveLineDown, preventDefault: true },
            { key: "Mod-q", run: toggleComment, preventDefault: true },
            { key: "Mod-g", run: gotoLine, preventDefault: true },
            { key: "Mod-h", run: openSearchPanel, preventDefault: true },
            ...closeBracketsKeymap,
            ...searchKeymap,
            ...defaultKeymap,
            ...historyKeymap,
            ...foldKeymap,
            indentWithTab,
          ]),
          theme,
          EditorView.contentAttributes.of({ "aria-label": "Note content (code editor)", spellcheck: "false", autocorrect: "off", autocapitalize: "off" }),
          c.lang.of([]),
          c.wrap.of(init.wrap ? EditorView.lineWrapping : []),
          c.ws.of(init.showWhitespace ? highlightWhitespace() : []),
          c.tab.of([EditorState.tabSize.of(init.tabSize), indentUnit.of(" ".repeat(init.tabSize))]),
          EditorView.updateListener.of((u) => {
            if (u.docChanged) callbacks.current.onChange(u.state.doc.toString());
            if (u.docChanged || u.selectionSet) callbacks.current.onStatus?.(statusOf(u.state));
          }),
        ],
      }),
    });
    viewRef.current = view;
    callbacks.current.onStatus?.(statusOf(view.state));
    return () => {
      view.destroy();
      viewRef.current = null;
    };
  }, []);

  // External value changes (undo in another view, imported file, line ops applied elsewhere).
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== value) view.dispatch({ changes: { from: 0, to: current.length, insert: value } });
  }, [value]);

  useEffect(() => {
    let cancelled = false;
    void loadLanguage(language).then((ext) => !cancelled && viewRef.current?.dispatch({ effects: comps.current.lang.reconfigure(ext) }));
    return () => {
      cancelled = true;
    };
  }, [language]);

  useEffect(() => {
    viewRef.current?.dispatch({ effects: comps.current.wrap.reconfigure(wrap ? EditorView.lineWrapping : []) });
  }, [wrap]);
  useEffect(() => {
    viewRef.current?.dispatch({ effects: comps.current.ws.reconfigure(showWhitespace ? highlightWhitespace() : []) });
  }, [showWhitespace]);
  useEffect(() => {
    viewRef.current?.dispatch({ effects: comps.current.tab.reconfigure([EditorState.tabSize.of(tabSize), indentUnit.of(" ".repeat(tabSize))]) });
  }, [tabSize]);

  return <div ref={hostRef} className="h-full min-h-0 overflow-hidden" style={{ "--power-font-size": `${fontSize}px` } as React.CSSProperties} />;
});

export default PowerEditorImpl;
