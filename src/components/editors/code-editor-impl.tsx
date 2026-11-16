"use client";

import { useEffect, useRef } from "react";
import { Compartment, EditorState, type Extension } from "@codemirror/state";
import { Decoration, EditorView, keymap, lineNumbers, highlightActiveLine, highlightActiveLineGutter, drawSelection, placeholder as cmPlaceholder } from "@codemirror/view";
import { defaultKeymap, history, historyKeymap, indentWithTab } from "@codemirror/commands";
import { bracketMatching, foldGutter, foldKeymap, HighlightStyle, indentOnInput, syntaxHighlighting } from "@codemirror/language";
import { tags as t } from "@lezer/highlight";
import type { EditorLanguage } from "./code-editor";

async function loadLanguage(language: EditorLanguage): Promise<Extension> {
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

const baseTheme = EditorView.theme({
  "&": { height: "100%", backgroundColor: "var(--code-bg)", color: "var(--foreground)", fontSize: "var(--editor-font-size, 14px)" },
  "&.cm-focused": { outline: "none" },
  ".cm-scroller": { fontFamily: "var(--font-mono)", lineHeight: "1.6", overflow: "auto" },
  ".cm-content": { padding: "10px 0", caretColor: "var(--primary)" },
  ".cm-gutters": { backgroundColor: "var(--code-gutter)", color: "var(--muted-foreground)", border: "none", borderRight: "1px solid var(--border)" },
  ".cm-activeLine": { backgroundColor: "color-mix(in oklch, var(--primary) 6%, transparent)" },
  ".cm-activeLineGutter": { backgroundColor: "color-mix(in oklch, var(--primary) 10%, transparent)", color: "var(--foreground)" },
  ".cm-selectionBackground, &.cm-focused .cm-selectionBackground, ::selection": { backgroundColor: "color-mix(in oklch, var(--primary) 22%, transparent) !important" },
  ".cm-cursor": { borderLeftColor: "var(--primary)" },
  ".cm-placeholder": { color: "var(--muted-foreground)" },
  ".cm-matchingBracket": { backgroundColor: "color-mix(in oklch, var(--highlight) 35%, transparent)", outline: "none" },
  ".cm-foldGutter span": { color: "var(--muted-foreground)" },
  ".cm-line.cm-error-line": { backgroundColor: "color-mix(in oklch, var(--destructive) 12%, transparent)" },
});

export interface CodeEditorImplProps {
  value: string;
  onChange?: (value: string) => void;
  language: EditorLanguage;
  readOnly?: boolean;
  placeholder?: string;
  wrap?: boolean;
  ariaLabel: string;
  errorLine?: number;
  id?: string;
}

export default function CodeEditorImpl({ value, onChange, language, readOnly, placeholder, wrap = true, ariaLabel, errorLine, id }: CodeEditorImplProps) {
  const hostRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChange);
  const compartments = useRef({ lang: new Compartment(), readOnly: new Compartment(), wrap: new Compartment(), errorLine: new Compartment() });

  useEffect(() => {
    onChangeRef.current = onChange;
  });

  // Create the editor once.
  useEffect(() => {
    const host = hostRef.current;
    if (!host) return;
    const c = compartments.current;
    const view = new EditorView({
      parent: host,
      state: EditorState.create({
        doc: value,
        extensions: [
          lineNumbers(),
          highlightActiveLineGutter(),
          foldGutter(),
          history(),
          drawSelection(),
          indentOnInput(),
          bracketMatching(),
          highlightActiveLine(),
          syntaxHighlighting(highlight),
          keymap.of([...defaultKeymap, ...historyKeymap, ...foldKeymap, indentWithTab]),
          baseTheme,
          cmPlaceholder(placeholder ?? ""),
          EditorView.contentAttributes.of({ "aria-label": ariaLabel, role: "textbox", "aria-multiline": "true", tabindex: "0", ...(id ? { id } : {}) }),
          c.lang.of([]),
          c.readOnly.of([EditorState.readOnly.of(Boolean(readOnly)), EditorView.editable.of(!readOnly), EditorView.contentAttributes.of({ "aria-readonly": String(Boolean(readOnly)) })]),
          c.wrap.of(wrap ? EditorView.lineWrapping : []),
          c.errorLine.of([]),
          EditorView.updateListener.of((update) => {
            if (update.docChanged) onChangeRef.current?.(update.state.doc.toString());
          }),
        ],
      }),
    });
    viewRef.current = view;
    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync external value changes (e.g. "Load sample", output updates).
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== value) view.dispatch({ changes: { from: 0, to: current.length, insert: value } });
  }, [value]);

  useEffect(() => {
    let cancelled = false;
    void loadLanguage(language).then((ext) => {
      if (!cancelled) viewRef.current?.dispatch({ effects: compartments.current.lang.reconfigure(ext) });
    });
    return () => {
      cancelled = true;
    };
  }, [language]);

  useEffect(() => {
    viewRef.current?.dispatch({ effects: compartments.current.readOnly.reconfigure([EditorState.readOnly.of(Boolean(readOnly)), EditorView.editable.of(!readOnly), EditorView.contentAttributes.of({ "aria-readonly": String(Boolean(readOnly)) })]) });
  }, [readOnly]);

  useEffect(() => {
    viewRef.current?.dispatch({ effects: compartments.current.wrap.reconfigure(wrap ? EditorView.lineWrapping : []) });
  }, [wrap]);

  // Highlight the line containing a parse error.
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    let ext: Extension = [];
    if (errorLine && errorLine >= 1 && errorLine <= view.state.doc.lines) {
      const line = view.state.doc.line(errorLine);
      ext = EditorView.decorations.of(Decoration.set([Decoration.line({ class: "cm-error-line" }).range(line.from)]));
    }
    view.dispatch({ effects: compartments.current.errorLine.reconfigure(ext) });
  }, [errorLine, value]);

  return <div ref={hostRef} className="h-full min-h-0 overflow-hidden" />;
}
