"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  ArrowLeft,
  Bold,
  Code,
  Columns2,
  Copy,
  Download,
  Eye,
  FileCode2,
  Heading2,
  Italic,
  Link2,
  List,
  ListChecks,
  MoreHorizontal,
  PenLine,
  Pin,
  PinOff,
  Quote,
  Star,
  Trash2,
} from "lucide-react";
import { SaveStatus } from "@/components/common/save-status";
import { TagInput } from "@/components/forms/tag-input";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Kbd } from "@/components/ui/display";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/menu";
import { Segmented, Tooltip } from "@/components/ui/primitives";
import { useAutosave } from "@/hooks/use-autosave";
import { useHotkeys } from "@/hooks/use-browser";
import { usePreferences } from "@/hooks/use-preferences";
import { downloadBlob, downloadText, pickFiles, readFileAsText, safeFilename } from "@/lib/export/download";
import { renderMarkdown } from "@/lib/markdown";
import { cn, formatDateTime } from "@/lib/utils";
import { noteDisplayTitle, noteRepository, noteToMarkdown, textStats, type Note } from "../schemas/note";
import { applyLineOp, convertLineEndings, detectLineEnding, languageFromFilename, NOTE_LANGUAGES, type LineEnding } from "../services/line-ops";
import { CodeStatusBar, CodeToolbar, PowerEditor } from "./code-toolbar";
import type { EditorStatus, PowerEditorHandle } from "./power-editor-impl";

type Draft = Pick<Note, "title" | "content" | "tags" | "category" | "format" | "language">;
type ViewMode = "edit" | "split" | "preview";

/** Inserts Markdown syntax around the current selection of a textarea. */
function wrapSelection(el: HTMLTextAreaElement, before: string, after = before, placeholder = "text"): string {
  const { selectionStart: s, selectionEnd: e, value } = el;
  const selected = value.slice(s, e) || placeholder;
  const next = value.slice(0, s) + before + selected + after + value.slice(e);
  requestAnimationFrame(() => {
    el.focus();
    el.setSelectionRange(s + before.length, s + before.length + selected.length);
  });
  return next;
}

function prefixLines(el: HTMLTextAreaElement, prefix: string): string {
  const { selectionStart: s, selectionEnd: e, value } = el;
  const lineStart = value.lastIndexOf("\n", s - 1) + 1;
  const block = value.slice(lineStart, e);
  const replaced = block
    .split("\n")
    .map((l) => (l.startsWith(prefix) ? l.slice(prefix.length) : prefix + l))
    .join("\n");
  requestAnimationFrame(() => el.focus());
  return value.slice(0, lineStart) + replaced + value.slice(e);
}

const TOOLBAR: Array<{ label: string; icon: typeof Bold; shortcut?: string; apply: (el: HTMLTextAreaElement) => string }> = [
  { label: "Bold", icon: Bold, shortcut: "Ctrl B", apply: (el) => wrapSelection(el, "**") },
  { label: "Italic", icon: Italic, shortcut: "Ctrl I", apply: (el) => wrapSelection(el, "_") },
  { label: "Heading", icon: Heading2, apply: (el) => prefixLines(el, "## ") },
  { label: "Bulleted list", icon: List, apply: (el) => prefixLines(el, "- ") },
  { label: "Checklist", icon: ListChecks, apply: (el) => prefixLines(el, "- [ ] ") },
  { label: "Quote", icon: Quote, apply: (el) => prefixLines(el, "> ") },
  { label: "Code", icon: Code, apply: (el) => wrapSelection(el, "`", "`", "code") },
  { label: "Link", icon: Link2, apply: (el) => wrapSelection(el, "[", "](https://)", "link text") },
];

export function NoteEditor({
  note,
  onBack,
  onDuplicate,
  onTrash,
  onTogglePin,
  onToggleFavorite,
}: {
  note: Note;
  onBack?: () => void;
  onDuplicate: () => void;
  onTrash: () => void;
  onTogglePin: () => void;
  onToggleFavorite: () => void;
}) {
  const [draft, setDraft] = useState<Draft>({ title: note.title, content: note.content, tags: note.tags, category: note.category, format: note.format, language: note.language });
  const codeMode = draft.format === "code";
  const powerRef = useRef<PowerEditorHandle>(null);
  const [codeStatus, setCodeStatus] = useState<EditorStatus | null>(null);
  const [eol, setEol] = useState<LineEnding>(() => detectLineEnding(note.content));
  const [mode, setMode] = useState<ViewMode>("edit");
  const [html, setHtml] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [prefs, setPrefs] = usePreferences();
  const notepad = prefs.notepad;

  // Only editable fields are saved, merged with the latest stored note, so
  // pin/favourite changes made elsewhere are never overwritten.
  const save = useCallback((d: Draft) => noteRepository.update(note.id, (cur) => ({ ...cur, ...d })), [note.id]);
  const status = useAutosave(draft, save, { delay: 600 });
  const stats = useMemo(() => textStats(draft.content), [draft.content]);

  useEffect(() => {
    if (mode === "edit") return;
    let cancelled = false;
    const t = setTimeout(() => void renderMarkdown(draft.content).then((h) => !cancelled && setHtml(h)), 120);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [draft.content, mode]);

  const format = (fn: (el: HTMLTextAreaElement) => string) => {
    const el = textareaRef.current;
    if (!el || mode === "preview" || codeMode) return;
    setDraft((d) => ({ ...d, content: fn(el) }));
  };

  useHotkeys(
    {
      "mod+s": async () => {
        if (await status.flush()) toast.success("Note saved");
      },
      "mod+e": () => {
        if (!codeMode) setMode((m) => (m === "edit" ? "preview" : "edit"));
      },
      "mod+b": () => format((el) => wrapSelection(el, "**")),
      "mod+i": () => format((el) => wrapSelection(el, "_")),
    },
    { allowInInputs: true },
  );

  const setFormat = (f: Note["format"]) => {
    setDraft((d) => ({ ...d, format: f }));
    setMode("edit");
  };

  const downloadCode = () => {
    const ext = NOTE_LANGUAGES.find((l) => l.id === draft.language)?.ext ?? "txt";
    const name = safeFilename(noteDisplayTitle(draft), "note");
    const blob = new Blob([convertLineEndings(draft.content, eol)], { type: "text/plain;charset=utf-8" });
    downloadBlob(blob, /\.[a-z0-9]{1,6}$/i.test(name) ? name : `${name}.${ext}`);
  };

  const openFile = async () => {
    const [file] = await pickFiles(".txt,.md,.markdown,.js,.mjs,.cjs,.jsx,.ts,.tsx,.json,.html,.htm,.css,.xml,.svg,.sql,.csv,.log,.env,.yml,.yaml,.ini,.conf,.py,.java,.c,.cpp,.cs,.go,.rs,.php,.rb,.sh,text/*");
    if (!file) return;
    try {
      const text = await readFileAsText(file, 5 * 1024 * 1024);
      setEol(detectLineEnding(text));
      setDraft((d) => ({ ...d, content: convertLineEndings(text, "LF"), title: d.title || file.name, language: languageFromFilename(file.name) }));
      toast.success(`Opened ${file.name}`);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not open this file");
    }
  };

  const exportAs = (format: "md" | "txt") => {
    const name = safeFilename(noteDisplayTitle(draft), "note");
    const body = format === "md" ? noteToMarkdown(draft) : draft.content;
    downloadText(format === "txt" && draft.title.trim() ? `${draft.title.trim()}\n\n${draft.content}` : body, name, format);
  };


  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2 sm:px-4">
        {onBack && (
          <Button size="icon-sm" variant="ghost" onClick={onBack} aria-label="Back to notes" className="md:hidden">
            <ArrowLeft />
          </Button>
        )}
        <Segmented
          size="xs"
          label="Editor mode"
          value={draft.format}
          onValueChange={setFormat}
          options={[
            { value: "markdown", label: "Markdown note", icon: <PenLine />, title: "Writing mode with Markdown preview" },
            { value: "code", label: "Code editor (Notepad++)", icon: <FileCode2 />, title: "Line numbers, syntax colours, find & replace" },
          ]}
        />
        {codeMode ? (
          <CodeToolbar
            language={draft.language}
            onLanguage={(language) => setDraft((d) => ({ ...d, language }))}
            options={notepad}
            onOptions={(patch) => setPrefs((p) => ({ notepad: { ...p.notepad, ...patch } }))}
            eol={eol}
            onEol={setEol}
            onLineOp={(op) => powerRef.current?.transformSelection((t) => applyLineOp(t, op, notepad.tabSize))}
            onFind={() => powerRef.current?.find()}
            onGoTo={() => powerRef.current?.goToLine()}
            onOpenFile={() => void openFile()}
            onDownload={downloadCode}
          />
        ) : (
          <div className="flex items-center gap-0.5" role="toolbar" aria-label="Formatting">
            {TOOLBAR.map((t) => (
              <Tooltip key={t.label} content={t.label} shortcut={t.shortcut}>
                <Button size="icon-xs" variant="subtle" onClick={() => format(t.apply)} aria-label={t.label} disabled={mode === "preview"}>
                  <t.icon />
                </Button>
              </Tooltip>
            ))}
          </div>
        )}
        <div className="ml-auto flex items-center gap-2">
          <SaveStatus status={status} className="hidden lg:flex" />
          {!codeMode && <Segmented
            size="xs"
            label="View"
            value={mode}
            onValueChange={setMode}
            options={[
              { value: "edit", label: "", icon: <PenLine />, title: "Edit" },
              { value: "split", label: "", icon: <Columns2 />, title: "Split view" },
              { value: "preview", label: "", icon: <Eye />, title: "Preview (Ctrl E)" },
            ]}
          />}
          <Tooltip content={note.pinned ? "Unpin" : "Pin to top"}>
            <Button size="icon-sm" variant="ghost" onClick={onTogglePin} aria-pressed={note.pinned} aria-label={note.pinned ? "Unpin note" : "Pin note"}>
              {note.pinned ? <PinOff /> : <Pin />}
            </Button>
          </Tooltip>
          <Tooltip content={note.favorite ? "Remove from favourites" : "Add to favourites"}>
            <Button size="icon-sm" variant="ghost" onClick={onToggleFavorite} aria-pressed={note.favorite} aria-label={note.favorite ? "Unfavourite note" : "Favourite note"}>
              <Star className={cn(note.favorite && "fill-highlight text-highlight")} />
            </Button>
          </Tooltip>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="icon-sm" variant="ghost" aria-label="More note actions">
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-52">
              <DropdownMenuItem onSelect={() => exportAs("md")}>
                <Download /> Download Markdown
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => exportAs("txt")}>
                <Download /> Download plain text
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={async () => { await status.flush(); onDuplicate(); }}>
                <Copy /> Duplicate
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem destructive onSelect={async () => { await status.flush(); onTrash(); }}>
                <Trash2 /> Move to trash
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className="space-y-2 px-4 pt-4 sm:px-8">
        <label htmlFor="note-title" className="sr-only">
          Title
        </label>
        <input
          id="note-title"
          value={draft.title}
          onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))}
          placeholder={noteDisplayTitle({ title: "", content: draft.content })}
          className="w-full bg-transparent text-2xl font-semibold tracking-tight outline-none placeholder:text-muted-foreground/60"
        />
        <div className="flex flex-wrap items-center gap-2">
          <div className="min-w-48 flex-1">
            <TagInput id="note-tags" value={draft.tags} onChange={(tags) => setDraft((d) => ({ ...d, tags }))} placeholder="Add tags…" normalize={(t) => t.trim().replace(/^#/, "").toLowerCase().slice(0, 32)} className="min-h-8 border-transparent bg-transparent shadow-none hover:border-border" />
          </div>
          <Input
            aria-label="Category"
            value={draft.category}
            onChange={(e) => setDraft((d) => ({ ...d, category: e.target.value }))}
            placeholder="Category"
            className="h-8 w-36 border-transparent bg-transparent text-[13px] shadow-none hover:border-border"
            list="note-categories"
          />
        </div>
      </div>

      {codeMode ? (
        <div className="mt-3 flex min-h-0 flex-1 flex-col border-t border-border">
          {!prefs.notepad.hideTips && (
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-b border-border bg-primary-soft/40 px-4 py-1.5 text-[11px] text-muted-foreground sm:px-8">
              <span className="font-semibold text-foreground">Shortcuts</span>
              {[
                ["Ctrl F", "Find"],
                ["Ctrl H", "Replace"],
                ["Ctrl G", "Go to line"],
                ["Ctrl D", "Duplicate line"],
                ["Ctrl L", "Delete line"],
                ["Ctrl Shift ↑↓", "Move line"],
                ["Ctrl Q", "Comment"],
                ["Alt + drag", "Column select"],
                ["Ctrl + click", "Multi-cursor"],
              ].map(([k, label]) => (
                <span key={k} className="whitespace-nowrap">
                  <Kbd>{k}</Kbd> {label}
                </span>
              ))}
              <button type="button" className="ml-auto underline-offset-2 hover:text-foreground hover:underline" onClick={() => setPrefs((p) => ({ notepad: { ...p.notepad, hideTips: true } }))}>
                Hide tips
              </button>
            </div>
          )}
          <div className="min-h-0 flex-1">
          <PowerEditor
            ref={powerRef}
            value={draft.content}
            onChange={(content) => setDraft((d) => ({ ...d, content }))}
            language={draft.language}
            wrap={notepad.wrap}
            showWhitespace={notepad.whitespace}
            tabSize={notepad.tabSize}
            fontSize={notepad.fontSize}
            onStatus={setCodeStatus}
          />
          </div>
        </div>
      ) : (
      <div className={cn("grid min-h-0 flex-1 gap-0", mode === "split" && "md:grid-cols-2")}>
        {mode !== "preview" && (
          <textarea
            ref={textareaRef}
            aria-label="Note content (Markdown)"
            value={draft.content}
            onChange={(e) => setDraft((d) => ({ ...d, content: e.target.value }))}
            placeholder="Start writing… Markdown is supported."
            spellCheck
            className="scrollbar-thin h-full min-h-64 w-full resize-none bg-transparent px-4 py-4 font-mono leading-relaxed outline-none placeholder:text-muted-foreground/60 sm:px-8"
            style={{ fontSize: prefs.editorFontSize }}
          />
        )}
        {mode !== "edit" && (
          <div className={cn("scrollbar-thin min-h-64 overflow-auto px-4 py-4 sm:px-8", mode === "split" && "border-t border-border md:border-l md:border-t-0")}>
            {draft.content.trim() ? <div className="prose-atlas max-w-3xl" dangerouslySetInnerHTML={{ __html: html }} /> : <p className="text-sm text-muted-foreground">Nothing to preview yet.</p>}
          </div>
        )}
      </div>
      )}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border px-4 py-2 text-[11px] text-muted-foreground sm:px-8">
        {codeMode ? (
          <CodeStatusBar status={codeStatus} length={stats.characters} language={draft.language} eol={eol} />
        ) : (
          <>
            <span>{stats.words.toLocaleString()} words</span>
            <span>{stats.characters.toLocaleString()} characters</span>
            <span>{stats.readingMinutes} min read</span>
          </>
        )}
        <span className="ml-auto">Created {formatDateTime(note.createdAt)}</span>
        <SaveStatus status={status} className="lg:hidden" />
      </div>
    </div>
  );
}
