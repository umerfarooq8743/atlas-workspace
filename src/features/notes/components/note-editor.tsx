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
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/menu";
import { Segmented, Tooltip } from "@/components/ui/primitives";
import { useAutosave } from "@/hooks/use-autosave";
import { useHotkeys } from "@/hooks/use-browser";
import { usePreferences } from "@/hooks/use-preferences";
import { downloadText, safeFilename } from "@/lib/export/download";
import { renderMarkdown } from "@/lib/markdown";
import { cn, formatDateTime } from "@/lib/utils";
import { noteDisplayTitle, noteRepository, noteToMarkdown, textStats, type Note } from "../schemas/note";

type Draft = Pick<Note, "title" | "content" | "tags" | "category">;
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
  const [draft, setDraft] = useState<Draft>({ title: note.title, content: note.content, tags: note.tags, category: note.category });
  const [mode, setMode] = useState<ViewMode>("edit");
  const [html, setHtml] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const [prefs] = usePreferences();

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
    if (!el || mode === "preview") return;
    setDraft((d) => ({ ...d, content: fn(el) }));
  };

  useHotkeys(
    {
      "mod+s": async () => {
        if (await status.flush()) toast.success("Note saved");
      },
      "mod+e": () => setMode((m) => (m === "edit" ? "preview" : "edit")),
      "mod+b": () => format((el) => wrapSelection(el, "**")),
      "mod+i": () => format((el) => wrapSelection(el, "_")),
    },
    { allowInInputs: true },
  );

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
        <div className="flex items-center gap-0.5" role="toolbar" aria-label="Formatting">
          {TOOLBAR.map((t) => (
            <Tooltip key={t.label} content={t.label} shortcut={t.shortcut}>
              <Button size="icon-xs" variant="subtle" onClick={() => format(t.apply)} aria-label={t.label} disabled={mode === "preview"}>
                <t.icon />
              </Button>
            </Tooltip>
          ))}
        </div>
        <div className="ml-auto flex items-center gap-2">
          <SaveStatus status={status} className="hidden lg:flex" />
          <Segmented
            size="xs"
            label="View"
            value={mode}
            onValueChange={setMode}
            options={[
              { value: "edit", label: "", icon: <PenLine />, title: "Edit" },
              { value: "split", label: "", icon: <Columns2 />, title: "Split view" },
              { value: "preview", label: "", icon: <Eye />, title: "Preview (Ctrl E)" },
            ]}
          />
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

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 border-t border-border px-4 py-2 text-[11px] text-muted-foreground sm:px-8">
        <span>{stats.words.toLocaleString()} words</span>
        <span>{stats.characters.toLocaleString()} characters</span>
        <span>{stats.readingMinutes} min read</span>
        <span className="ml-auto">Created {formatDateTime(note.createdAt)}</span>
        <SaveStatus status={status} className="lg:hidden" />
      </div>
    </div>
  );
}
