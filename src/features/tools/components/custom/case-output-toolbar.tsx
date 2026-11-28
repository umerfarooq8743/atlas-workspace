"use client";

import Link from "next/link";
import { useId, useMemo, useState, type FormEvent } from "react";
import { BarChart3, Eraser, Redo2, Replace, Sparkles, TextSelect, Undo2, Wand2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuTrigger } from "@/components/ui/menu";
import { Popover, PopoverContent, PopoverTrigger, Switch, Tooltip } from "@/components/ui/primitives";
import { OUTPUT_OPERATIONS, type OutputOperation, type ReplaceRequest } from "../../transformations/case-workspace";
import { textStatistics } from "../../transformations/text";
import { IconAction, ToolbarDivider } from "./text-workspace";

export interface CaseOutputToolbarProps {
  caseLabel: string;
  hasSelection: boolean;
  empty: boolean;
  canUndo: boolean;
  canRedo: boolean;
  onUndo: () => void;
  onRedo: () => void;
  onSelectAll: () => void;
  onApplyCase: () => void;
  onOperation: (operation: OutputOperation) => void;
  /** Returns the number of replacements, or an error message. */
  onReplace: (request: ReplaceRequest) => number | string;
  onClear: () => void;
  getText: () => string;
}

export function CaseOutputToolbar(props: CaseOutputToolbarProps) {
  const { caseLabel, hasSelection, empty, canUndo, canRedo, onUndo, onRedo, onSelectAll, onApplyCase, onOperation, onClear } = props;
  const scope = hasSelection ? "selection" : "output";
  return (
    <div role="toolbar" aria-label="Output editing tools" className="flex flex-wrap items-center gap-0.5 border-b border-border bg-surface-sunken/40 px-2 py-1">
      <IconAction label="Undo" shortcut="Ctrl Z" onClick={onUndo} disabled={!canUndo}>
        <Undo2 />
      </IconAction>
      <IconAction label="Redo" shortcut="Ctrl ⇧ Z" onClick={onRedo} disabled={!canRedo}>
        <Redo2 />
      </IconAction>
      <ToolbarDivider />
      <IconAction label="Select all" onClick={onSelectAll} disabled={empty}>
        <TextSelect />
      </IconAction>
      <Tooltip content={`Convert the ${scope} to ${caseLabel}`}>
        <Button size="xs" variant="subtle" onClick={onApplyCase} disabled={empty}>
          <Wand2 /> Apply case
        </Button>
      </Tooltip>
      <DropdownMenu>
        <Tooltip content={`Clean up the ${scope}`}>
          <DropdownMenuTrigger asChild>
            <Button size="xs" variant="subtle" disabled={empty}>
              <Sparkles /> Clean up
            </Button>
          </DropdownMenuTrigger>
        </Tooltip>
        <DropdownMenuContent align="start" className="w-64">
          <DropdownMenuLabel>{hasSelection ? "Applies to the selected text" : "Applies to the whole output"}</DropdownMenuLabel>
          {OUTPUT_OPERATIONS.map((op) => (
            <DropdownMenuItem key={op.id} onSelect={() => onOperation(op)} className="flex-col items-start gap-0">
              <span>{op.label}</span>
              <span className="text-xs text-muted-foreground">{op.description}</span>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      <FindReplacePopover {...props} />
      <StatsPopover getText={props.getText} empty={empty} />
      <span className="ml-auto" />
      <IconAction label="Clear output" onClick={onClear} disabled={empty}>
        <Eraser />
      </IconAction>
    </div>
  );
}

function FindReplacePopover({ hasSelection, empty, onReplace }: CaseOutputToolbarProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [find, setFind] = useState("");
  const [replace, setReplace] = useState("");
  const [caseSensitive, setCaseSensitive] = useState(false);
  const [wholeWord, setWholeWord] = useState(false);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!find) {
      setMessage({ tone: "error", text: "Enter the text to find." });
      return;
    }
    const result = onReplace({ find, replace, caseSensitive, wholeWord });
    if (typeof result === "string") setMessage({ tone: "error", text: result });
    else setMessage(result === 0 ? { tone: "error", text: "No matches found." } : { tone: "ok", text: `Replaced ${result.toLocaleString()} match${result === 1 ? "" : "es"}.` });
  };

  return (
    <Popover
      open={open}
      onOpenChange={(o) => {
        setOpen(o);
        if (o) setMessage(null);
      }}
    >
      <Tooltip content="Find and replace">
        <PopoverTrigger asChild>
          <Button size="xs" variant="subtle" disabled={empty}>
            <Replace /> Replace
          </Button>
        </PopoverTrigger>
      </Tooltip>
      <PopoverContent align="start" className="w-80 p-0">
        <form onSubmit={submit} className="space-y-3 p-4" aria-label="Find and replace in the output">
          <div className="space-y-1.5">
            <label htmlFor={`${id}-find`} className="text-[13px] font-medium">
              Find
            </label>
            <Input id={`${id}-find`} value={find} onChange={(e) => setFind(e.target.value)} className="font-mono" autoFocus />
          </div>
          <div className="space-y-1.5">
            <label htmlFor={`${id}-replace`} className="text-[13px] font-medium">
              Replace with
            </label>
            <Input id={`${id}-replace`} value={replace} onChange={(e) => setReplace(e.target.value)} className="font-mono" />
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            <label className="flex items-center gap-2 text-[13px]">
              <Switch checked={caseSensitive} onCheckedChange={setCaseSensitive} /> Match case
            </label>
            <label className="flex items-center gap-2 text-[13px]">
              <Switch checked={wholeWord} onCheckedChange={setWholeWord} /> Whole words
            </label>
          </div>
          <p className="text-xs text-muted-foreground">{hasSelection ? "Replaces inside the selected text only." : "Replaces in the whole output."} Undo restores the previous text.</p>
          <p role="status" aria-live="polite" className={message?.tone === "error" ? "text-xs text-destructive" : "text-xs text-success"}>
            {message?.text}
          </p>
          <div className="flex items-center justify-between gap-2">
            <Link href="/tools/text/find-replace/" className="text-xs text-primary underline-offset-2 hover:underline">
              Need regular expressions?
            </Link>
            <Button type="submit" size="sm" variant="primary">
              Replace all
            </Button>
          </div>
        </form>
      </PopoverContent>
    </Popover>
  );
}

function StatsContent({ text }: { text: string }) {
  const s = useMemo(() => textStatistics(text), [text]);
  const minutes = (sec: number) => (sec < 60 ? `${sec} s` : `${Math.round(sec / 60)} min`);
  const rows: Array<[string, string]> = [
    ["Characters", s.characters.toLocaleString()],
    ["Characters (no spaces)", s.charactersNoSpaces.toLocaleString()],
    ["Words", s.words.toLocaleString()],
    ["Unique words", s.uniqueWords.toLocaleString()],
    ["Sentences", s.sentences.toLocaleString()],
    ["Paragraphs", s.paragraphs.toLocaleString()],
    ["Lines", s.lines.toLocaleString()],
    ["Reading time", minutes(s.readingSeconds)],
  ];
  return (
    <dl className="grid grid-cols-[1fr_auto] gap-x-6 gap-y-1.5 text-[13px]">
      {rows.map(([k, v]) => (
        <div key={k} className="contents">
          <dt className="text-muted-foreground">{k}</dt>
          <dd className="text-right font-medium tabular-nums">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

function StatsPopover({ getText, empty }: { getText: () => string; empty: boolean }) {
  const [text, setText] = useState<string | null>(null);
  return (
    <Popover onOpenChange={(o) => setText(o ? getText() : null)}>
      <Tooltip content="Text statistics">
        <PopoverTrigger asChild>
          <Button size="xs" variant="subtle" disabled={empty}>
            <BarChart3 /> Stats
          </Button>
        </PopoverTrigger>
      </Tooltip>
      <PopoverContent align="start" className="w-72">
        <p className="mb-3 text-[13px] font-semibold">Output statistics</p>
        {text !== null && <StatsContent text={text} />}
      </PopoverContent>
    </Popover>
  );
}
