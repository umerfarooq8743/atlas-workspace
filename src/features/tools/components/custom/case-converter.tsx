"use client";

import { useCallback, useDeferredValue, useEffect, useLayoutEffect, useMemo, useReducer, useRef, useState, type KeyboardEvent } from "react";
import { ArrowUpRight, Check, Copy, RefreshCw, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Badge, Kbd } from "@/components/ui/display";
import { Tooltip } from "@/components/ui/primitives";
import { useCopy, useHotkeys } from "@/hooks/use-browser";
import { cn } from "@/lib/utils";
import {
  applyToSelection,
  caseWorkspaceReducer,
  changedRange,
  describeChange,
  initCaseWorkspace,
  outputOf,
  replaceInText,
  workspaceStatus,
  type OutputOperation,
  type ReplaceRequest,
  type TextSelection,
} from "../../transformations/case-workspace";
import { CASE_MODES, caseModeLabel, convertCase, type CaseMode } from "../../transformations/text";
import { Pane, PaneGrid } from "../pane";
import { useToolInput } from "../tool-context";
import { CaseOutputToolbar } from "./case-output-toolbar";
import { CaseStylePicker } from "./case-style-picker";
import { EditableText, TextCountsFooter } from "./text-workspace";

const SAMPLE = "The quick brown fox jumps over the lazy dog\nXMLHttpRequest user_id getHTTPResponse";
const isUndo = (e: KeyboardEvent) => (e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === "z";
const isRedo = (e: KeyboardEvent) => (e.ctrlKey || e.metaKey) && !e.altKey && ((e.key.toLowerCase() === "z" && e.shiftKey) || (e.key.toLowerCase() === "y" && !e.shiftKey));

function CaseRow({ label, value, onUse, active }: { label: string; value: string; onUse: () => void; active: boolean }) {
  const { copied, copy } = useCopy();
  return (
    <li className={cn("flex items-center gap-3 border-b border-border px-4 py-2.5 last:border-0", active && "bg-primary-soft/40")}>
      <span className="w-24 shrink-0 truncate text-xs font-medium text-muted-foreground sm:w-40">{label}</span>
      <code className="min-w-0 flex-1 truncate font-mono text-[13px]" title={value}>
        {value.split("\n")[0]}
        {value.includes("\n") && <span className="text-muted-foreground"> …</span>}
      </code>
      <Tooltip content="Use this style">
        <Button size="icon-xs" variant="subtle" aria-label={`Use ${label}`} onClick={onUse} disabled={active}>
          <ArrowUpRight />
        </Button>
      </Tooltip>
      <Button size="icon-xs" variant="subtle" aria-label={`Copy ${label}`} onClick={() => void copy(value)} disabled={!value}>
        {copied ? <Check className="text-success" /> : <Copy />}
      </Button>
    </li>
  );
}

const STATUS = {
  live: { tone: "success", badge: "Live", text: "The output updates as you edit the original text or pick a style. Type in it any time." },
  edited: { tone: "primary", badge: "Edited", text: "You edited the output. Your changes are kept until you regenerate." },
  stale: { tone: "warning", badge: "Not updated", text: "The original text or style changed after your edits. The output was kept as you left it." },
} as const;

export default function CaseConverterTool() {
  const [input, setInput] = useToolInput(SAMPLE);
  const [state, dispatch] = useReducer(caseWorkspaceReducer, undefined, () => initCaseWorkspace(input, "title"));
  const deferredInput = useDeferredValue(input);
  const output = outputOf(state);
  const status = workspaceStatus(state);
  const label = caseModeLabel(state.mode);
  const outputRef = useRef<HTMLTextAreaElement>(null);
  const pendingSelection = useRef<TextSelection | null>(null);
  const caretFromDiff = useRef(false);
  const previousOutput = useRef(output);
  const [hasSelection, setHasSelection] = useState(false);

  // The deferred value keeps typing smooth in very large texts.
  useEffect(() => {
    dispatch({ type: "source", value: deferredInput });
  }, [deferredInput]);

  // Restore the caret/selection after programmatic changes, so the cursor never jumps to the end.
  useLayoutEffect(() => {
    const el = outputRef.current;
    const before = previousOutput.current;
    previousOutput.current = output;
    if (!el) return;
    if (pendingSelection.current) {
      el.setSelectionRange(pendingSelection.current.start, pendingSelection.current.end);
      pendingSelection.current = null;
    } else if (caretFromDiff.current) {
      const range = changedRange(before, output);
      el.setSelectionRange(range.end, range.end);
    }
    caretFromDiff.current = false;
  }, [output]);

  const selection = useCallback((): TextSelection => {
    const el = outputRef.current;
    return el ? { start: el.selectionStart, end: el.selectionEnd } : { start: 0, end: 0 };
  }, []);

  const undo = useCallback(() => {
    caretFromDiff.current = true;
    dispatch({ type: "undo" });
  }, []);
  const redo = useCallback(() => {
    caretFromDiff.current = true;
    dispatch({ type: "redo" });
  }, []);
  const regenerate = useCallback(() => {
    caretFromDiff.current = true;
    dispatch({ type: "regenerate", now: Date.now() });
  }, []);

  useHotkeys({ "mod+enter": regenerate });

  const runEdit = (fn: (value: string) => string, title: string) => {
    const result = applyToSelection(output, selection(), fn);
    if (!result.changed) {
      toast.info(`${title}: nothing to change`);
      return;
    }
    pendingSelection.current = result.selection;
    dispatch({ type: "replace", value: result.text, now: Date.now() });
    toast.success(`${title}: ${describeChange(output, result.text).toLowerCase()}`, { action: { label: "Undo", onClick: undo } });
  };

  const onOperation = (op: OutputOperation) => runEdit(op.run, op.label);
  const onApplyCase = () => runEdit((v) => convertCase(v, state.mode), label);
  const onReplace = (request: ReplaceRequest): number => {
    const { result, count } = replaceInText(output, selection(), request);
    if (count > 0 && result.changed) {
      pendingSelection.current = result.selection;
      dispatch({ type: "replace", value: result.text, now: Date.now() });
    }
    return count;
  };
  const onClear = () => {
    dispatch({ type: "replace", value: "", now: Date.now() });
    toast.success("Output cleared", { action: { label: "Undo", onClick: undo } });
  };
  const selectAll = () => {
    outputRef.current?.focus();
    outputRef.current?.select();
    setHasSelection(Boolean(output));
  };

  const all = useMemo(() => (deferredInput && deferredInput.length < 20_000 ? CASE_MODES.map((m) => ({ ...m, value: convertCase(deferredInput, m.id) })) : []), [deferredInput]);
  const info = STATUS[status];

  return (
    <div className="space-y-4">
      <section aria-label="Case style" className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-4 shadow-xs lg:flex-row lg:items-start">
        <CaseStylePicker value={state.mode} onChange={(mode: CaseMode) => dispatch({ type: "mode", mode })} />
        <div className="flex shrink-0 flex-col gap-2 lg:w-52">
          <Tooltip content="Convert the original text again (replaces manual edits; undo restores them)" shortcut="Ctrl ↵">
            <Button variant={status === "live" ? "secondary" : "primary"} onClick={regenerate} aria-keyshortcuts="Control+Enter">
              <RefreshCw /> Regenerate
            </Button>
          </Tooltip>
          <p className="text-xs text-muted-foreground">
            Converting to <span className="font-mono text-foreground">{label}</span>
          </p>
        </div>
      </section>

      <PaneGrid className="lg:h-[30rem]">
        <Pane
          id="case-input"
          label="Original text"
          value={input}
          onChange={setInput}
          onClear={() => setInput("")}
          onSample={() => setInput(SAMPLE)}
          onPaste
          upload=".txt,.md,.csv,.json,text/*"
          placeholder="Type or paste the text you want to convert. Each line is converted separately."
          footer={<TextCountsFooter value={input} />}
        />
        <Pane
          id="case-output"
          label="Converted text"
          value={output}
          copy
          download={{ filename: `text-${state.mode}`, format: "txt" }}
          toolbar={
            <Badge tone={info.tone} className="mr-1">
              {status === "live" && <span aria-hidden className="size-1.5 rounded-full bg-success" />}
              {info.badge}
            </Badge>
          }
          footer={<TextCountsFooter value={output} />}
        >
          <div className="flex h-full min-h-[16rem] flex-col">
            <CaseOutputToolbar
              caseLabel={label}
              hasSelection={hasSelection}
              empty={!output}
              canUndo={state.history.past.length > 0}
              canRedo={state.history.future.length > 0}
              onUndo={undo}
              onRedo={redo}
              onSelectAll={selectAll}
              onApplyCase={onApplyCase}
              onOperation={onOperation}
              onReplace={onReplace}
              onClear={onClear}
              getText={() => output}
            />
            <div role="status" aria-live="polite" className={cn("flex flex-wrap items-center gap-x-3 gap-y-1 border-b border-border px-3 py-1.5 text-xs", status === "live" ? "text-muted-foreground" : status === "edited" ? "bg-primary-soft/40 text-foreground" : "bg-warning-soft text-foreground")}>
              <span className="min-w-0 flex-1">{info.text}</span>
              {status !== "live" && (
                <Button size="xs" variant={status === "stale" ? "primary" : "secondary"} onClick={regenerate}>
                  {status === "stale" ? <RefreshCw /> : <RotateCcw />}
                  {status === "stale" ? "Regenerate" : "Reset output"}
                </Button>
              )}
            </div>
            <EditableText
              ref={outputRef}
              id="case-output"
              aria-labelledby="case-output-label"
              aria-describedby="case-output-help"
              placeholder="The converted text appears here. You can edit it freely."
              value={output}
              onChange={(e) => dispatch({ type: "edit", value: e.target.value, now: Date.now() })}
              onSelect={(e) => setHasSelection(e.currentTarget.selectionStart !== e.currentTarget.selectionEnd)}
              onKeyDown={(e) => {
                if (isRedo(e)) {
                  e.preventDefault();
                  redo();
                } else if (isUndo(e)) {
                  e.preventDefault();
                  undo();
                }
              }}
            />
          </div>
        </Pane>
      </PaneGrid>
      <p id="case-output-help" className="sr-only">
        Editable. Undo with Control Z, redo with Control Shift Z, regenerate with Control Enter.
      </p>

      {all.length > 0 && (
        <section aria-labelledby="all-cases" className="rounded-xl border border-border bg-surface shadow-xs">
          <h2 id="all-cases" className="border-b border-border px-4 py-3 text-[13px] font-semibold">
            All conversions <span className="font-normal text-muted-foreground">(first line shown, copy gets everything)</span>
          </h2>
          <ul>
            {all.map((m) => (
              <CaseRow key={m.id} label={m.label} value={m.value} active={m.id === state.mode} onUse={() => dispatch({ type: "mode", mode: m.id })} />
            ))}
          </ul>
        </section>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <details className="rounded-xl border border-border bg-surface-sunken/50 px-4 py-3 text-sm text-muted-foreground">
          <summary className="cursor-pointer font-medium text-foreground">How editing and regenerating work</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>While the output is untouched (Live), it follows the original text and the selected style.</li>
            <li>Once you edit the output, your edits are kept: changing the original text or the style no longer overwrites them.</li>
            <li>Regenerate converts the original text again. Undo brings your edited version back.</li>
            <li>Apply case, Clean up and Replace work on the selected text, or on the whole output when nothing is selected.</li>
            <li>
              Shortcuts in the output: <Kbd>Ctrl</Kbd> <Kbd>Z</Kbd> undo, <Kbd>Ctrl</Kbd> <Kbd>Shift</Kbd> <Kbd>Z</Kbd> or <Kbd>Ctrl</Kbd> <Kbd>Y</Kbd> redo, <Kbd>Ctrl</Kbd> <Kbd>Enter</Kbd> regenerate.
            </li>
          </ul>
        </details>
        <details className="rounded-xl border border-border bg-surface-sunken/50 px-4 py-3 text-sm text-muted-foreground">
          <summary className="cursor-pointer font-medium text-foreground">How ambiguous cases are handled</summary>
          <ul className="mt-2 list-disc space-y-1 pl-5">
            <li>Programming cases (camel, snake, kebab…) split words at spaces, punctuation and capital letters, keep acronyms together (XMLHttp → xml_http) and keep digits with the preceding word.</li>
            <li>Each line is converted separately, so lists keep their structure.</li>
            <li>Title Case keeps short words like “of” and “the” lowercase (except first, last and after a colon), and leaves acronyms and brand names such as NASA or iPhone unchanged unless the whole line is in capitals.</li>
            <li>Sentence case capitalises the first letter after a full stop, question mark, exclamation mark or line break. Decimals and domains (3.14, example.com) are left alone; abbreviations such as “e.g.” followed by a space start a new sentence.</li>
            <li>SCREAMING_SNAKE_CASE is CONSTANT_CASE. Train-Case normalises acronyms (X-Api-Key); Header-Case keeps them (X-API-Key).</li>
            <li>Unicode letters are supported; German ß becomes SS in uppercase.</li>
          </ul>
        </details>
      </div>
    </div>
  );
}
