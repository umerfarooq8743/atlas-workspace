"use client";

import dynamic from "next/dynamic";
import { forwardRef } from "react";
import { usePreferences } from "@/hooks/use-preferences";
import { cn } from "@/lib/utils";
import type { CodeEditorImplProps } from "./code-editor-impl";

export type EditorLanguage = "plain" | "json" | "html" | "css" | "javascript" | "typescript" | "markdown" | "xml" | "sql" | "yaml";

const textareaClass =
  "scrollbar-thin block h-full w-full resize-none bg-code-bg px-3.5 py-2.5 font-mono leading-relaxed text-foreground outline-none placeholder:text-muted-foreground/70";

/* CodeMirror is ~150 KB, so it is only loaded on tools that need syntax highlighting. */
const CodeMirror = dynamic(() => import("./code-editor-impl"), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-code-bg" aria-hidden />,
});

export interface CodeEditorProps extends Omit<CodeEditorImplProps, "wrap"> {
  className?: string;
}

/**
 * Shared editor surface. Plain text uses a native textarea (fast, great for
 * large inputs and screen readers); code uses lazily loaded CodeMirror.
 */
export const CodeEditor = forwardRef<HTMLTextAreaElement, CodeEditorProps>(function CodeEditor(
  { value, onChange, language, readOnly, placeholder, ariaLabel, className, errorLine, id },
  ref,
) {
  const [prefs] = usePreferences();
  const style = { "--editor-font-size": `${prefs.editorFontSize}px`, fontSize: `${prefs.editorFontSize}px` } as React.CSSProperties;

  if (language === "plain" || language === "yaml") {
    return (
      <div className={cn("h-full min-h-0", className)} style={style}>
        <textarea
          ref={ref}
          id={id}
          value={value}
          onChange={(e) => onChange?.(e.target.value)}
          readOnly={readOnly}
          placeholder={placeholder}
          aria-label={ariaLabel}
          spellCheck={false}
          autoCapitalize="off"
          autoComplete="off"
          autoCorrect="off"
          wrap={prefs.editorLineWrap ? "soft" : "off"}
          className={cn(textareaClass, !prefs.editorLineWrap && "whitespace-pre")}
        />
      </div>
    );
  }

  return (
    <div className={cn("h-full min-h-0", className)} style={style}>
      <CodeMirror value={value} onChange={onChange} language={language} readOnly={readOnly} placeholder={placeholder} ariaLabel={ariaLabel} wrap={prefs.editorLineWrap} errorLine={errorLine} id={id} />
    </div>
  );
});
