"use client";

import { forwardRef, useDeferredValue, useMemo, type ReactNode, type TextareaHTMLAttributes } from "react";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/primitives";
import { usePreferences } from "@/hooks/use-preferences";
import { cn, formatBytes } from "@/lib/utils";
import { textCounts } from "../../transformations/text";

/**
 * A plain-text editing surface that matches the shared code editor's textarea
 * (font size and wrapping follow the editor preferences) but forwards every
 * textarea prop, so tools can handle selection and keyboard events.
 */
export const EditableText = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function EditableText({ className, style, ...props }, ref) {
  const [prefs] = usePreferences();
  return (
    <textarea
      ref={ref}
      spellCheck={false}
      autoCapitalize="off"
      autoComplete="off"
      autoCorrect="off"
      wrap={prefs.editorLineWrap ? "soft" : "off"}
      style={{ fontSize: `${prefs.editorFontSize}px`, ...style }}
      className={cn(
        "scrollbar-thin block h-full min-h-0 w-full flex-1 resize-none bg-code-bg px-3.5 py-2.5 font-mono leading-relaxed text-foreground outline-none placeholder:text-muted-foreground/70 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
        !prefs.editorLineWrap && "whitespace-pre",
        className,
      )}
      {...props}
    />
  );
});

/** Character, word and line counts for a pane footer. Deferred so typing in large texts stays smooth. */
export function TextCountsFooter({ value, extra }: { value: string; extra?: ReactNode }) {
  const deferred = useDeferredValue(value);
  const counts = useMemo(() => textCounts(deferred), [deferred]);
  const bytes = useMemo(() => new Blob([deferred]).size, [deferred]);
  return (
    <>
      <span>
        <span className="font-medium text-foreground/80 tabular-nums">{counts.characters.toLocaleString()}</span> chars
      </span>
      <span>
        <span className="font-medium text-foreground/80 tabular-nums">{counts.words.toLocaleString()}</span> words
      </span>
      <span>
        <span className="font-medium text-foreground/80 tabular-nums">{counts.lines.toLocaleString()}</span> lines
      </span>
      <span className="hidden sm:inline">{formatBytes(bytes)}</span>
      {extra}
    </>
  );
}

/** Icon-only toolbar button with a tooltip and an accessible name. */
export function IconAction({
  label,
  shortcut,
  onClick,
  disabled,
  children,
  pressed,
}: {
  label: string;
  shortcut?: string;
  onClick: () => void;
  disabled?: boolean;
  children: ReactNode;
  pressed?: boolean;
}) {
  return (
    <Tooltip content={label} shortcut={shortcut}>
      <Button size="icon-xs" variant="subtle" aria-label={label} aria-keyshortcuts={shortcut ? shortcut.replace(/\s+/g, "+").replace("⇧", "Shift") : undefined} aria-pressed={pressed} onClick={onClick} disabled={disabled}>
        {children}
      </Button>
    </Tooltip>
  );
}

export function ToolbarDivider() {
  return <span aria-hidden className="mx-0.5 h-4 w-px shrink-0 bg-border" />;
}
