"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState, type ReactNode } from "react";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import { toast } from "sonner";
import {
  AlignCenter,
  AlignJustify,
  AlignLeft,
  AlignRight,
  ArrowLeft,
  Bold,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  Eraser,
  FileText,
  FileUp,
  Highlighter,
  ImagePlus,
  IndentDecrease,
  IndentIncrease,
  Italic,
  Keyboard,
  Link2,
  Link2Off,
  List,
  ListOrdered,
  Minus,
  MoreHorizontal,
  PanelRight,
  Redo2,
  Scissors,
  Search,
  Strikethrough,
  Table as TableIcon,
  Trash2,
  Type,
  Underline as UnderlineIcon,
  Undo2,
  X,
} from "lucide-react";
import { SaveStatus } from "@/components/common/save-status";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { Callout, Kbd } from "@/components/ui/display";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, NativeSelect } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/menu";
import { Switch, Tooltip } from "@/components/ui/primitives";
import { buildBackup } from "@/features/documents/services/library";
import { useAutosave } from "@/hooks/use-autosave";
import { useStorageStatus } from "@/hooks/use-repository";
import { downloadBlob, downloadJson, downloadText, pickFiles, safeFilename } from "@/lib/export/download";
import { describeStorageError } from "@/lib/storage/errors";
import { cn, formatRelativeTime } from "@/lib/utils";
import { countCharacters, countWords, docToText, normalizeLinkInput, sanitizeContent, type PMNode } from "../domain/content";
import { pageDimensions, writerRepository, type HeaderFooter, type PageSetup, type WriterDocument } from "../schemas/document";
import { sanitizePastedHtml, searchKey, writerExtensions } from "./extensions";
import { checkImage, IMAGE_ACCEPT } from "./images";

const PX_PER_MM = 96 / 25.4;
const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const draftKey = (id: string) => `atlas-writer-draft:${id}`;

interface Draft {
  savedAt: number;
  doc: WriterDocument;
}

function readDraft(id: string): Draft | null {
  try {
    const raw = localStorage.getItem(draftKey(id));
    return raw ? (JSON.parse(raw) as Draft) : null;
  } catch {
    return null;
  }
}
function writeDraft(doc: WriterDocument) {
  try {
    localStorage.setItem(draftKey(doc.id), JSON.stringify({ savedAt: Date.now(), doc }));
  } catch {
    /* Storage full or blocked: the on-screen warning still offers a download. */
  }
}
function clearDraft(id: string) {
  try {
    localStorage.removeItem(draftKey(id));
  } catch {
    /* ignore */
  }
}

const STYLES = [
  { value: "p", label: "Normal text" },
  { value: "h1", label: "Heading 1" },
  { value: "h2", label: "Heading 2" },
  { value: "h3", label: "Heading 3" },
  { value: "h4", label: "Heading 4" },
  { value: "h5", label: "Heading 5" },
  { value: "h6", label: "Heading 6" },
  { value: "quote", label: "Quote" },
  { value: "code", label: "Code block" },
];
const SIZES = ["8pt", "9pt", "10pt", "11pt", "12pt", "14pt", "16pt", "18pt", "20pt", "24pt", "28pt", "32pt", "36pt", "48pt", "72pt"];
const COLORS = ["#111827", "#6b7280", "#dc2626", "#ea580c", "#ca8a04", "#16a34a", "#2563eb", "#7c3aed", "#db2777"];
const HIGHLIGHTS = ["#fef08a", "#bbf7d0", "#bfdbfe", "#fbcfe8", "#fed7aa", "#e5e7eb"];

function TB({ label, shortcut, active, disabled, onClick, children }: { label: string; shortcut?: string; active?: boolean; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <Tooltip content={shortcut ? `${label} (${shortcut})` : label}>
      <Button size="icon-sm" variant={active ? "soft" : "subtle"} aria-label={label} aria-pressed={active} disabled={disabled} onMouseDown={(e) => e.preventDefault()} onClick={onClick}>
        {children}
      </Button>
    </Tooltip>
  );
}
const Sep = () => <span aria-hidden className="mx-1 h-5 w-px shrink-0 bg-border" />;

export function WriterEditor({ doc: initial, importWarnings: initialWarnings = [] }: { doc: WriterDocument; importWarnings?: string[] }) {
  const router = useRouter();
  const confirm = useConfirm();
  const storage = useStorageStatus();
  const [title, setTitle] = useState(initial.title);
  const [page, setPage] = useState<PageSetup>(initial.page);
  const [layout, setLayout] = useState<HeaderFooter>(initial.layout);
  const [content, setContent] = useState<PMNode>(initial.content);
  const [panel, setPanel] = useState(initialWarnings.length > 0);
  const [moreTools, setMoreTools] = useState(false);
  const [findOpen, setFindOpen] = useState(false);
  const [linkOpen, setLinkOpen] = useState(false);
  const [tableOpen, setTableOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [warnings, setWarnings] = useState<string[]>(initialWarnings);
  const [draft, setDraft] = useState<Draft | null>(null);

  const editor = useEditor({
    extensions: writerExtensions(),
    content: initial.content,
    immediatelyRender: false,
    editorProps: {
      attributes: { class: "writer-content focus:outline-none", "aria-label": "Document text", "aria-multiline": "true", role: "textbox", spellcheck: "true" },
      transformPastedHTML: (html) => {
        const report = { removedImages: 0 };
        const out = sanitizePastedHtml(html, report);
        if (report.removedImages) toast.info(`${report.removedImages} pasted image${report.removedImages === 1 ? " was" : "s were"} not loaded: Toolnest never fetches images from other websites. Save the image and insert it from your device.`);
        return out;
      },
      handlePaste: (view, event) => {
        const files = [...(event.clipboardData?.files ?? [])].filter((f) => f.type.startsWith("image/"));
        if (!files.length) return false;
        void insertImageFiles(files);
        return true;
      },
      handleDrop: (view, event) => {
        const files = [...((event as DragEvent).dataTransfer?.files ?? [])].filter((f) => f.type.startsWith("image/"));
        if (!files.length) return false;
        event.preventDefault();
        void insertImageFiles(files);
        return true;
      },
    },
    // Content goes straight into state so a reload right after typing still saves it (autosave debounces the writes).
    onUpdate: ({ editor: e }) => setContent(e.getJSON() as PMNode),
  });

  // Offer a newer unsaved draft left behind by a failed save.
  useEffect(() => {
    const d = readDraft(initial.id);
    if (d && d.savedAt > initial.updatedAt) setTimeout(() => setDraft(d), 0);
    else if (d) clearDraft(initial.id);
  }, [initial.id, initial.updatedAt]);

  /* -------------------------------- Persistence -------------------------------- */
  const payload = useMemo<WriterDocument>(() => ({ ...initial, title: title.trim() || "Untitled document", page, layout, content }), [initial, title, page, layout, content]);
  const save = useCallback(async (d: WriterDocument) => {
    try {
      const saved = await writerRepository.save(d);
      clearDraft(d.id);
      return saved;
    } catch (e) {
      writeDraft(d);
      throw e;
    }
  }, []);
  const status = useAutosave(payload, save, { delay: 800 });
  const flush = useCallback(async () => {
    if (editor) setContent(editor.getJSON() as PMNode);
    await new Promise((r) => setTimeout(r, 0));
    return status.flush();
  }, [editor, status]);

  /* ---------------------------------- State ---------------------------------- */
  const stLive = useEditorState({
    editor,
    selector: ({ editor: e }) => {
      if (!e) return null;
      const style = e.isActive("heading", { level: 1 }) ? "h1" : e.isActive("heading", { level: 2 }) ? "h2" : e.isActive("heading", { level: 3 }) ? "h3" : e.isActive("heading", { level: 4 }) ? "h4" : e.isActive("heading", { level: 5 }) ? "h5" : e.isActive("heading", { level: 6 }) ? "h6" : e.isActive("blockquote") ? "quote" : e.isActive("codeBlock") ? "code" : "p";
      const { from, to, empty } = e.state.selection;
      return {
        style,
        bold: e.isActive("bold"),
        italic: e.isActive("italic"),
        underline: e.isActive("underline"),
        strike: e.isActive("strike"),
        bullet: e.isActive("bulletList"),
        ordered: e.isActive("orderedList"),
        link: e.isActive("link"),
        table: e.isActive("table"),
        image: e.isActive("image"),
        align: (["left", "center", "right", "justify"] as const).find((a) => e.isActive({ textAlign: a })) ?? "left",
        fontSize: (e.getAttributes("textStyle").fontSize as string | undefined) ?? "",
        color: (e.getAttributes("textStyle").color as string | undefined) ?? "",
        lineHeight: (e.getAttributes("paragraph").lineHeight as string | null) ?? (e.getAttributes("heading").lineHeight as string | null) ?? "",
        canUndo: e.can().undo(),
        canRedo: e.can().redo(),
        selectionText: empty ? "" : e.state.doc.textBetween(from, to, "\n", " "),
        imageWidth: e.isActive("image") ? (e.getAttributes("image").width as number | undefined) : undefined,
      };
    },
  });

  // Toolbar state is computed on each transaction; before the first one, use neutral defaults.
  const st = stLive ?? { style: "p", bold: false, italic: false, underline: false, strike: false, bullet: false, ordered: false, link: false, table: false, image: false, align: "left" as const, fontSize: "", color: "", lineHeight: "", canUndo: false, canRedo: false, selectionText: "", imageWidth: undefined as number | undefined };

  const text = useMemo(() => docToText(content), [content]);
  const words = countWords(text);
  const chars = countCharacters(text);
  const selWords = st?.selectionText ? countWords(st.selectionText) : 0;

  /* --------------------------------- Actions --------------------------------- */
  const chain = () => editor!.chain().focus();

  async function insertImageFiles(files: File[]) {
    if (!editor) return;
    const dims = pageDimensions(page);
    const maxW = Math.round((dims.widthMm - page.margins.left - page.margins.right) * PX_PER_MM);
    for (const f of files.slice(0, 20)) {
      const res = checkImage(f.name, new Uint8Array(await f.arrayBuffer()), maxW);
      if (!res.ok) {
        toast.error(res.error);
        continue;
      }
      editor.chain().focus().setImage({ src: res.src, alt: f.name.replace(/\.[^.]+$/, ""), width: res.width, height: res.height }).run();
    }
  }

  const setStyle = (v: string) => {
    if (!editor) return;
    const c = chain();
    if (v === "p") c.setParagraph().run();
    else if (v === "quote") c.setParagraph().toggleBlockquote().run();
    else if (v === "code") c.toggleCodeBlock().run();
    else c.setHeading({ level: Number(v.slice(1)) as 1 }).run();
  };

  const exportAs = async (kind: "docx" | "pdf" | "txt" | "atlas") => {
    if (!editor) return;
    setBusy(true);
    try {
      const current = { ...payload, content: editor.getJSON() as PMNode };
      const name = safeFilename(current.title, "document");
      if (kind === "docx") {
        const { exportDocxWithReport } = await import("../domain/docx-export");
        const res = await exportDocxWithReport(current);
        downloadBlob(new Blob([res.bytes.slice().buffer], { type: DOCX_MIME }), `${name}.docx`);
        res.warnings.forEach((w) => toast.info(w, { duration: 8000 }));
        toast.success("Word document downloaded. Word may lay out pages a little differently.");
      } else if (kind === "pdf") {
        const { exportPdf } = await import("../domain/pdf-export");
        const res = await exportPdf(current);
        downloadBlob(new Blob([res.bytes.slice().buffer], { type: "application/pdf" }), `${name}.pdf`);
        res.warnings.forEach((w) => toast.info(w, { duration: 8000 }));
        toast.success(`PDF downloaded (${res.pageCount} page${res.pageCount === 1 ? "" : "s"}).`);
      } else if (kind === "txt") {
        downloadText(`﻿${docToText(current.content).replace(/\n/g, "\r\n")}`, name, "txt");
      } else {
        downloadJson(await buildBackup({ documents: [current] }), `${name}.toolnest-document`);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Export failed.");
    } finally {
      setBusy(false);
    }
  };

  const importInto = async () => {
    const [file] = await pickFiles(".docx,.txt,.md,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain");
    if (!file || !editor) return;
    setBusy(true);
    try {
      const { importDocument } = await import("../domain/docx-import");
      const res = await importDocument({ name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) });
      const ok = await confirm({
        title: `Insert “${file.name}” here?`,
        description: `Its content is added at the cursor; nothing in this document is replaced. ${res.warnings.length ? `${res.warnings.length} note${res.warnings.length === 1 ? "" : "s"} about the import will be shown in the side panel.` : ""}`,
        confirmLabel: "Insert",
      });
      if (!ok) return;
      editor.chain().focus().insertContent(res.content.content ?? []).run();
      setWarnings(res.warnings);
      if (res.warnings.length) setPanel(true);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "The file could not be imported.");
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!(await confirm({ title: `Delete “${title}”?`, description: "This permanently removes the document from this browser. Export it first if you may need it.", confirmLabel: "Delete document", tone: "destructive" }))) return;
    try {
      await writerRepository.delete(initial.id);
      clearDraft(initial.id);
      router.push("/writer/");
    } catch (e) {
      toast.error(describeStorageError(e));
    }
  };

  const duplicate = async () => {
    try {
      await flush();
      const copy = await writerRepository.duplicate(initial.id);
      router.push(`/writer/?id=${encodeURIComponent(copy.id)}`);
    } catch (e) {
      toast.error(describeStorageError(e));
    }
  };

  // Shortcuts that aren't part of the editor itself.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const mod = e.ctrlKey || e.metaKey;
      if (!mod) return;
      const k = e.key.toLowerCase();
      if (k === "s") {
        e.preventDefault();
        void flush();
      } else if (k === "f" || k === "h") {
        e.preventDefault();
        setFindOpen(true);
      } else if (k === "k") {
        e.preventDefault();
        setLinkOpen(true);
      } else if (k === "/") {
        e.preventDefault();
        setHelpOpen(true);
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [flush]);

  /* --------------------------------- Layout --------------------------------- */
  const dims = pageDimensions(page);
  const pageStyle = {
    maxWidth: `${dims.widthMm * PX_PER_MM}px`,
    minHeight: `${Math.min(dims.heightMm * PX_PER_MM, 1200)}px`,
    ["--pad-top" as string]: `${page.margins.top * PX_PER_MM}px`,
    ["--pad-right" as string]: `${page.margins.right * PX_PER_MM}px`,
    ["--pad-bottom" as string]: `${page.margins.bottom * PX_PER_MM}px`,
    ["--pad-left" as string]: `${page.margins.left * PX_PER_MM}px`,
  };
  const bandText = (band: HeaderFooter["header"], position: "header" | "footer") => {
    const pn = layout.pageNumbers.enabled && layout.pageNumbers.position === position ? layout.pageNumbers.format.replace("{page}", "1").replace("{pages}", "N") : "";
    const t = band.text.replace(/\{page\}/g, "1").replace(/\{pages\}/g, "N");
    return [t, pn].filter(Boolean).join("    ");
  };

  const bandAlign = (position: "header" | "footer") => (layout.pageNumbers.enabled && layout.pageNumbers.position === position && !layout[position].text ? layout.pageNumbers.align : layout[position].align);

  if (!editor) {
    return <div className="p-6 text-sm text-muted-foreground" role="status">Loading the editor…</div>;
  }

  const secondary = cn("flex-wrap items-center gap-0.5", moreTools ? "flex" : "hidden md:flex");

  return (
    <div className="flex h-[calc(100dvh-var(--header-height))] min-h-0 flex-col bg-surface-sunken/50">
      {/* Title bar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border bg-surface px-3 py-2">
        <Button asChild size="icon-sm" variant="subtle" aria-label="All documents">
          <Link href="/writer/">
            <ArrowLeft />
          </Link>
        </Button>
        <FileText className="size-5 text-primary" aria-hidden />
        <label htmlFor="doc-title" className="sr-only">
          Document name
        </label>
        <input id="doc-title" value={title} maxLength={200} onChange={(e) => setTitle(e.target.value)} onBlur={() => !title.trim() && setTitle("Untitled document")} className="min-w-0 max-w-72 flex-1 rounded-md border border-transparent bg-transparent px-1.5 py-0.5 text-sm font-semibold hover:border-border focus:border-primary focus:outline-none" />
        <SaveStatus status={status} />
        <div className="ml-auto flex items-center gap-1">
          <Button size="sm" variant="secondary" onClick={() => void importInto()} disabled={busy}>
            <FileUp aria-hidden /> <span className="hidden sm:inline">Import</span>
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" variant="secondary" disabled={busy} loading={busy}>
                <Download aria-hidden /> <span className="hidden sm:inline">Export</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onSelect={() => void exportAs("docx")}>Word document (.docx)</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => void exportAs("pdf")}>PDF</DropdownMenuItem>
              <DropdownMenuItem onSelect={() => void exportAs("txt")}>Plain text (.txt)</DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => void exportAs("atlas")}>Toolnest file (exact copy)</DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button size="sm" variant={panel ? "soft" : "secondary"} aria-pressed={panel} onClick={() => setPanel((v) => !v)}>
            <PanelRight aria-hidden /> <span className="hidden sm:inline">Page setup</span>
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="icon-sm" variant="subtle" aria-label="Document options">
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onSelect={() => void flush()} shortcut="Ctrl+S">
                Save now
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => void duplicate()}>
                <Copy /> Duplicate
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setHelpOpen(true)} shortcut="Ctrl+/">
                <Keyboard /> Keyboard shortcuts
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem destructive onSelect={() => void remove()}>
                <Trash2 /> Delete document
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {draft && (
        <Callout tone="warning" className="m-2" title="Unsaved changes were found">
          A version from {formatRelativeTime(draft.savedAt)} couldn&apos;t be saved to storage.{" "}
          <button
            type="button"
            className="underline"
            onClick={() => {
              const clean = sanitizeContent(draft.doc.content).doc;
              editor.commands.setContent(clean);
              setContent(clean);
              setTitle(draft.doc.title);
              setPage(draft.doc.page);
              setLayout(draft.doc.layout);
              setDraft(null);
              toast.success("Unsaved changes restored.");
            }}
          >
            Restore them
          </button>{" "}
          or{" "}
          <button
            type="button"
            className="underline"
            onClick={() => {
              clearDraft(initial.id);
              setDraft(null);
            }}
          >
            discard them
          </button>
          .
        </Callout>
      )}
      {storage.state === "fallback" && (
        <Callout tone="warning" className="m-2" title="Changes are kept in memory only">
          {storage.reason}
        </Callout>
      )}
      {status.state === "error" && (
        <Callout tone="destructive" className="m-2" title="Your latest changes are not saved" role="alert">
          {status.error} A copy is kept in this browser tab&apos;s backup space if possible.{" "}
          <button type="button" className="underline" onClick={() => void exportAs("atlas")}>
            Download a copy
          </button>{" "}
          or{" "}
          <button type="button" className="underline" onClick={() => void status.retry()}>
            try again
          </button>
          .
        </Callout>
      )}

      {/* Toolbar */}
      <div role="toolbar" aria-label="Formatting" className="flex flex-wrap items-center gap-0.5 border-b border-border bg-surface px-2 py-1">
        <TB label="Undo" shortcut="Ctrl+Z" disabled={!st.canUndo} onClick={() => chain().undo().run()}>
          <Undo2 />
        </TB>
        <TB label="Redo" shortcut="Ctrl+Y" disabled={!st.canRedo} onClick={() => chain().redo().run()}>
          <Redo2 />
        </TB>
        <Sep />
        <label htmlFor="para-style" className="sr-only">
          Paragraph style
        </label>
        <NativeSelect id="para-style" value={st.style} onChange={(e) => setStyle(e.target.value)} className="h-8 w-36 text-[13px]">
          {STYLES.map((s) => (
            <option key={s.value} value={s.value}>
              {s.label}
            </option>
          ))}
        </NativeSelect>
        <label htmlFor="font-size" className="sr-only">
          Font size
        </label>
        <NativeSelect id="font-size" value={st.fontSize} onChange={(e) => (e.target.value ? chain().setFontSize(e.target.value).run() : chain().unsetFontSize().run())} className="h-8 w-20 text-[13px]">
          <option value="">Size</option>
          {SIZES.map((s) => (
            <option key={s} value={s}>
              {s.replace("pt", "")}
            </option>
          ))}
        </NativeSelect>
        <Sep />
        <TB label="Bold" shortcut="Ctrl+B" active={st.bold} onClick={() => chain().toggleBold().run()}>
          <Bold />
        </TB>
        <TB label="Italic" shortcut="Ctrl+I" active={st.italic} onClick={() => chain().toggleItalic().run()}>
          <Italic />
        </TB>
        <TB label="Underline" shortcut="Ctrl+U" active={st.underline} onClick={() => chain().toggleUnderline().run()}>
          <UnderlineIcon />
        </TB>
        <TB label="Strikethrough" shortcut="Ctrl+Shift+S" active={st.strike} onClick={() => chain().toggleStrike().run()}>
          <Strikethrough />
        </TB>
        <Swatches label="Text colour" icon={<Type className="size-4" />} colors={COLORS} current={st.color} onPick={(c) => chain().setColor(c).run()} onClear={() => chain().unsetColor().run()} />
        <Swatches label="Highlight" icon={<Highlighter className="size-4" />} colors={HIGHLIGHTS} current="" onPick={(c) => chain().setHighlight({ color: c }).run()} onClear={() => chain().unsetHighlight().run()} />
        <Sep />
        <TB label="Bulleted list" shortcut="Ctrl+Shift+8" active={st.bullet} onClick={() => chain().toggleBulletList().run()}>
          <List />
        </TB>
        <TB label="Numbered list" shortcut="Ctrl+Shift+7" active={st.ordered} onClick={() => chain().toggleOrderedList().run()}>
          <ListOrdered />
        </TB>
        <TB label="Increase indent" shortcut="Ctrl+]" onClick={() => (editor.isActive("listItem") ? chain().sinkListItem("listItem").run() : chain().indent().run())}>
          <IndentIncrease />
        </TB>
        <TB label="Decrease indent" shortcut="Ctrl+[" onClick={() => (editor.isActive("listItem") ? chain().liftListItem("listItem").run() : chain().outdent().run())}>
          <IndentDecrease />
        </TB>
        <Button size="sm" variant="ghost" className="md:hidden" aria-expanded={moreTools} onClick={() => setMoreTools((v) => !v)}>
          {moreTools ? "Fewer tools" : "More tools"}
        </Button>
        <div className={secondary}>
          <Sep />
          <TB label="Align left" shortcut="Ctrl+Shift+L" active={st.align === "left"} onClick={() => chain().setTextAlign("left").run()}>
            <AlignLeft />
          </TB>
          <TB label="Align centre" shortcut="Ctrl+Shift+E" active={st.align === "center"} onClick={() => chain().setTextAlign("center").run()}>
            <AlignCenter />
          </TB>
          <TB label="Align right" shortcut="Ctrl+Shift+R" active={st.align === "right"} onClick={() => chain().setTextAlign("right").run()}>
            <AlignRight />
          </TB>
          <TB label="Justify" shortcut="Ctrl+Shift+J" active={st.align === "justify"} onClick={() => chain().setTextAlign("justify").run()}>
            <AlignJustify />
          </TB>
          <label htmlFor="line-height" className="sr-only">
            Line spacing
          </label>
          <NativeSelect id="line-height" value={st.lineHeight} onChange={(e) => chain().setLineHeight(e.target.value || null).run()} className="h-8 w-24 text-[13px]">
            <option value="">Spacing</option>
            {["1", "1.15", "1.5", "2", "2.5", "3"].map((v) => (
              <option key={v} value={v}>
                {v}
              </option>
            ))}
          </NativeSelect>
          <Sep />
          <TB label="Insert link" shortcut="Ctrl+K" active={st.link} onClick={() => setLinkOpen(true)}>
            <Link2 />
          </TB>
          <TB label="Remove link" disabled={!st.link} onClick={() => chain().extendMarkRange("link").unsetLink().run()}>
            <Link2Off />
          </TB>
          <TB
            label="Insert image"
            onClick={async () => {
              const files = await pickFiles(IMAGE_ACCEPT, true);
              if (files.length) await insertImageFiles(files);
            }}
          >
            <ImagePlus />
          </TB>
          <TB label="Insert table" onClick={() => setTableOpen(true)}>
            <TableIcon />
          </TB>
          <TB label="Page break" shortcut="Ctrl+Enter" onClick={() => chain().setPageBreak().run()}>
            <Scissors />
          </TB>
          <TB label="Horizontal line" onClick={() => chain().setHorizontalRule().run()}>
            <Minus />
          </TB>
          <Sep />
          <TB label="Find and replace" shortcut="Ctrl+F" active={findOpen} onClick={() => setFindOpen((v) => !v)}>
            <Search />
          </TB>
          <TB label="Clear formatting" onClick={() => chain().unsetAllMarks().clearNodes().run()}>
            <Eraser />
          </TB>
        </div>
      </div>

      {/* Contextual toolbars */}
      {st.table && <TableBar editor={editor} />}
      {st.image && (
        <div role="toolbar" aria-label="Image" className="flex flex-wrap items-center gap-1 border-b border-border bg-primary-soft/40 px-3 py-1 text-xs">
          <span className="font-medium">Image</span>
          {[25, 50, 75, 100].map((pct) => {
            const maxW = Math.round((dims.widthMm - page.margins.left - page.margins.right) * PX_PER_MM);
            return (
              <Button key={pct} size="xs" variant="secondary" onClick={() => chain().updateAttributes("image", { width: Math.round((maxW * pct) / 100), height: null }).run()}>
                {pct}% width
              </Button>
            );
          })}
          <span className="text-muted-foreground">{st.imageWidth ? `${st.imageWidth}px wide · drag the handles to resize` : "Drag the handles to resize"}</span>
          <Button
            size="xs"
            variant="ghost"
            onClick={() => {
              const alt = window.prompt("Describe the image for screen readers (alt text):", String(editor.getAttributes("image").alt ?? ""));
              if (alt !== null) chain().updateAttributes("image", { alt: alt.slice(0, 500) }).run();
            }}
          >
            Alt text…
          </Button>
          <Button size="xs" variant="destructive-ghost" onClick={() => chain().deleteSelection().run()}>
            Remove image
          </Button>
        </div>
      )}

      {findOpen && <FindBar editor={editor} onClose={() => (setFindOpen(false), editor.commands.clearSearch(), editor.commands.focus())} />}

      <div className="flex min-h-0 flex-1">
        <div className="scrollbar-thin min-w-0 flex-1 overflow-y-auto px-2 py-6 sm:px-6">
          <article className="writer-page mx-auto rounded-sm bg-white text-[#111827] shadow-md ring-1 ring-black/5 dark:bg-zinc-50" style={pageStyle} aria-label="Page">
            {(layout.header.text || (layout.pageNumbers.enabled && layout.pageNumbers.position === "header")) && (
              <div className="writer-band border-b border-dashed border-zinc-300 text-[11px] text-zinc-500" style={{ textAlign: bandAlign("header") }} aria-label="Header preview">
                {bandText(layout.header, "header")}
              </div>
            )}
            <EditorContent editor={editor} className="writer-body" />
            {(layout.footer.text || (layout.pageNumbers.enabled && layout.pageNumbers.position === "footer")) && (
              <div className="writer-band border-t border-dashed border-zinc-300 text-[11px] text-zinc-500" style={{ textAlign: bandAlign("footer") }} aria-label="Footer preview">
                {bandText(layout.footer, "footer")}
              </div>
            )}
          </article>
          <p className="mx-auto mt-3 max-w-xl text-center text-[11px] text-muted-foreground text-pretty">
            The page width, margins, header and footer here match your page setup. Pages are not split on screen: dashed lines are your manual page breaks, and the PDF and Word exports decide where the other pages end.
          </p>
        </div>
        {panel && (
          <SidePanel
            page={page}
            layout={layout}
            onPage={setPage}
            onLayout={setLayout}
            warnings={warnings}
            onDismissWarnings={() => setWarnings([])}
            onClose={() => setPanel(false)}
            stats={{ words, chars, paragraphs: (content.content ?? []).filter((n) => n.type === "paragraph" || n.type === "heading").length }}
          />
        )}
      </div>

      {/* Status bar */}
      <div className="flex flex-wrap items-center gap-x-4 border-t border-border bg-surface px-3 py-1 text-[11px] text-muted-foreground" aria-live="polite">
        <span>
          {words.toLocaleString()} word{words === 1 ? "" : "s"}
        </span>
        <span>{chars.withSpaces.toLocaleString()} characters</span>
        <span className="hidden sm:inline">{chars.withoutSpaces.toLocaleString()} without spaces</span>
        {selWords > 0 && <span>{selWords.toLocaleString()} selected</span>}
        <button type="button" className="ml-auto inline-flex items-center gap-1 hover:text-foreground" onClick={() => setHelpOpen(true)}>
          <Keyboard className="size-3.5" aria-hidden /> Shortcuts
        </button>
      </div>

      {linkOpen && <LinkDialog editor={editor} onClose={() => setLinkOpen(false)} />}
      {tableOpen && (
        <TableDialog
          onRestoreFocus={() => editor.commands.focus()}
          onClose={() => setTableOpen(false)}
          onInsert={(rows, cols, header) => {
            chain().insertTable({ rows, cols, withHeaderRow: header }).run();
            setTableOpen(false);
          }}
        />
      )}
      <ShortcutsDialog open={helpOpen} onOpenChange={setHelpOpen} />
    </div>
  );
}

/* --------------------------------- Pieces --------------------------------- */

function Swatches({ label, icon, colors, current, onPick, onClear }: { label: string; icon: ReactNode; colors: string[]; current: string; onPick: (c: string) => void; onClear: () => void }) {
  return (
    <DropdownMenu>
      <Tooltip content={label}>
        <DropdownMenuTrigger asChild>
          <Button size="icon-sm" variant="subtle" aria-label={label} className="relative" onMouseDown={(e) => e.preventDefault()}>
            {icon}
            <span aria-hidden className="absolute bottom-1 left-1/2 h-1 w-4 -translate-x-1/2 rounded-full" style={{ backgroundColor: current || colors[0] }} />
          </Button>
        </DropdownMenuTrigger>
      </Tooltip>
      <DropdownMenuContent align="start" className="w-48 p-2">
        <div className="grid grid-cols-6 gap-1" role="group" aria-label={`${label} colours`}>
          {colors.map((c) => (
            <DropdownMenuItem key={c} aria-label={c} className="size-6 p-0" style={{ backgroundColor: c, border: "1px solid var(--border)" }} onSelect={() => onPick(c)}>
              <span className="sr-only">{c}</span>
            </DropdownMenuItem>
          ))}
        </div>
        <label className="mt-2 flex items-center justify-between text-xs">
          Custom
          <input type="color" aria-label={`Custom ${label.toLowerCase()}`} defaultValue={current || colors[0]} onChange={(e) => onPick(e.target.value)} className="h-7 w-12 cursor-pointer rounded border border-input" />
        </label>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onClear}>Remove {label.toLowerCase()}</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function TableBar({ editor }: { editor: Editor }) {
  const c = () => editor.chain().focus();
  const btn = (label: string, run: () => boolean, destructive = false) => (
    <Button size="xs" variant={destructive ? "destructive-ghost" : "secondary"} onMouseDown={(e) => e.preventDefault()} onClick={() => run() || toast.info(`“${label}” isn't possible here.`)}>
      {label}
    </Button>
  );
  return (
    <div role="toolbar" aria-label="Table" className="scrollbar-thin flex items-center gap-1 overflow-x-auto border-b border-border bg-primary-soft/40 px-3 py-1 text-xs">
      <span className="shrink-0 font-medium">Table</span>
      {btn("Row above", () => c().addRowBefore().run())}
      {btn("Row below", () => c().addRowAfter().run())}
      {btn("Column left", () => c().addColumnBefore().run())}
      {btn("Column right", () => c().addColumnAfter().run())}
      {btn("Header row", () => c().toggleHeaderRow().run())}
      {btn("Merge cells", () => c().mergeCells().run())}
      {btn("Split cell", () => c().splitCell().run())}
      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button size="xs" variant="secondary">
            Cell colour
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="start">
          {[
            ["None", null],
            ["Grey", "#f3f4f6"],
            ["Yellow", "#fef9c3"],
            ["Green", "#dcfce7"],
            ["Blue", "#dbeafe"],
            ["Red", "#fee2e2"],
          ].map(([name, color]) => (
            <DropdownMenuItem key={String(name)} onSelect={() => c().setCellAttribute("backgroundColor", color).run()}>
              <span aria-hidden className="size-3 rounded-sm border border-border" style={{ backgroundColor: color ?? "transparent" }} /> {name}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
      {btn("Delete row", () => c().deleteRow().run(), true)}
      {btn("Delete column", () => c().deleteColumn().run(), true)}
      {btn("Delete table", () => c().deleteTable().run(), true)}
    </div>
  );
}

function FindBar({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const [term, setTerm] = useState("");
  const [replacement, setReplacement] = useState("");
  const [matchCase, setMatchCase] = useState(false);
  const s = useEditorState({ editor, selector: ({ editor: e }) => searchKey.getState(e.state) });
  useEffect(() => {
    editor.commands.setSearch(term, matchCase);
  }, [editor, term, matchCase]);
  const count = s?.matches.length ?? 0;
  return (
    <section aria-label="Find and replace" className="flex flex-wrap items-center gap-2 border-b border-border bg-surface px-3 py-2">
      <Input
        aria-label="Find"
        placeholder="Find"
        autoFocus
        value={term}
        onChange={(e) => setTerm(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            editor.commands.goToMatch(e.shiftKey ? -1 : 1);
          }
          if (e.key === "Escape") onClose();
        }}
        className="h-8 w-44"
      />
      <span className="min-w-16 text-xs tabular-nums text-muted-foreground" role="status">
        {term ? (count ? `${(s?.index ?? -1) + 1 || 0} of ${count}` : "No matches") : ""}
      </span>
      <Button size="icon-sm" variant="subtle" aria-label="Previous match" disabled={!count} onClick={() => editor.commands.goToMatch(-1)}>
        <ChevronUp />
      </Button>
      <Button size="icon-sm" variant="subtle" aria-label="Next match" disabled={!count} onClick={() => editor.commands.goToMatch(1)}>
        <ChevronDown />
      </Button>
      <Input aria-label="Replace with" placeholder="Replace with" value={replacement} onChange={(e) => setReplacement(e.target.value)} className="h-8 w-44" />
      <Button size="sm" variant="secondary" disabled={!count} onClick={() => editor.commands.replaceCurrent(replacement)}>
        Replace
      </Button>
      <Button
        size="sm"
        variant="secondary"
        disabled={!count}
        onClick={() => {
          const n = count;
          editor.commands.replaceAll(replacement);
          toast.success(`Replaced ${n} match${n === 1 ? "" : "es"}`);
        }}
      >
        Replace all
      </Button>
      <label className="flex items-center gap-1.5 text-xs">
        <Switch checked={matchCase} onCheckedChange={setMatchCase} aria-label="Match case" /> Match case
      </label>
      <Button size="icon-sm" variant="subtle" aria-label="Close find" onClick={onClose} className="ml-auto">
        <X />
      </Button>
    </section>
  );
}

function LinkDialog({ editor, onClose }: { editor: Editor; onClose: () => void }) {
  const [url, setUrl] = useState(String(editor.getAttributes("link").href ?? ""));
  const [textValue, setTextValue] = useState("");
  const [error, setError] = useState<string | null>(null);
  const hasSelection = !editor.state.selection.empty || editor.isActive("link");
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      {/* Return focus to the text, not to the toolbar button, so typing continues where it was. */}
      <DialogContent size="sm" onCloseAutoFocus={(e) => (e.preventDefault(), editor.commands.focus())}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const href = normalizeLinkInput(url);
            if (!href) return setError("Enter a web address (https://…), an email address or a phone number (tel:…). Other kinds of links are blocked for safety.");
            const c = editor.chain().focus();
            if (hasSelection) c.extendMarkRange("link").setLink({ href }).run();
            else c.insertContent({ type: "text", text: textValue.trim() || href, marks: [{ type: "link", attrs: { href } }] }).run();
            // Continue after the link. Leaving its whole range selected can
            // replace the text on the first Enter after dialog focus returns.
            editor.commands.setTextSelection(editor.state.selection.to);
            onClose();
          }}
        >
          <DialogHeader>
            <DialogTitle>{editor.isActive("link") ? "Edit link" : "Insert link"}</DialogTitle>
            <DialogDescription>Links open in a new tab when the document is exported. In the editor, they don&apos;t open on click.</DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-3">
            <label htmlFor="link-url" className="block text-[13px] font-medium">
              Address
            </label>
            <Input id="link-url" autoFocus value={url} onChange={(e) => (setUrl(e.target.value), setError(null))} placeholder="https://example.com" aria-invalid={Boolean(error) || undefined} aria-describedby={error ? "link-error" : undefined} />
            {!hasSelection && (
              <>
                <label htmlFor="link-text" className="block text-[13px] font-medium">
                  Text to show
                </label>
                <Input id="link-text" value={textValue} onChange={(e) => setTextValue(e.target.value)} placeholder="Leave empty to show the address" />
              </>
            )}
            {error && (
              <p id="link-error" role="alert" className="text-xs text-destructive">
                {error}
              </p>
            )}
          </DialogBody>
          <DialogFooter>
            {editor.isActive("link") && (
              <Button
                variant="ghost"
                onClick={() => {
                  editor.chain().focus().extendMarkRange("link").unsetLink().run();
                  onClose();
                }}
              >
                Remove link
              </Button>
            )}
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={!url.trim()}>
              Apply
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function TableDialog({ onClose, onInsert, onRestoreFocus }: { onClose: () => void; onInsert: (rows: number, cols: number, header: boolean) => void; onRestoreFocus: () => void }) {
  const [rows, setRows] = useState(3);
  const [cols, setCols] = useState(3);
  const [header, setHeader] = useState(true);
  const bad = rows < 1 || rows > 100 || cols < 1 || cols > 20;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm" onCloseAutoFocus={(e) => (e.preventDefault(), onRestoreFocus())}>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!bad) onInsert(rows, cols, header);
          }}
        >
          <DialogHeader>
            <DialogTitle>Insert table</DialogTitle>
            <DialogDescription>Up to 100 rows and 20 columns. You can add more later.</DialogDescription>
          </DialogHeader>
          <DialogBody className="grid grid-cols-2 gap-3">
            <label className="text-[13px] font-medium">
              Rows
              <Input type="number" min={1} max={100} value={rows} onChange={(e) => setRows(Number(e.target.value))} className="mt-1" autoFocus />
            </label>
            <label className="text-[13px] font-medium">
              Columns
              <Input type="number" min={1} max={20} value={cols} onChange={(e) => setCols(Number(e.target.value))} className="mt-1" />
            </label>
            <label className="col-span-2 flex items-center gap-2 text-[13px]">
              <Switch checked={header} onCheckedChange={setHeader} aria-label="First row is a header" /> First row is a header
            </label>
          </DialogBody>
          <DialogFooter>
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={bad}>
              Insert
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function SidePanel({ page, layout, onPage, onLayout, warnings, onDismissWarnings, onClose, stats }: { page: PageSetup; layout: HeaderFooter; onPage: (p: PageSetup) => void; onLayout: (l: HeaderFooter) => void; warnings: string[]; onDismissWarnings: () => void; onClose: () => void; stats: { words: number; chars: { withSpaces: number; withoutSpaces: number }; paragraphs: number } }) {
  const margin = (k: keyof PageSetup["margins"], label: string) => (
    <label className="text-xs">
      {label}
      <Input type="number" min={0} max={60} value={page.margins[k]} onChange={(e) => onPage({ ...page, margins: { ...page.margins, [k]: Math.max(0, Math.min(60, Number(e.target.value) || 0)) } })} className="mt-1 h-8" />
    </label>
  );
  const band = (key: "header" | "footer", label: string) => (
    <fieldset className="space-y-2">
      <legend className="text-[13px] font-medium">{label}</legend>
      <Input aria-label={`${label} text`} value={layout[key].text} maxLength={500} placeholder={`${label} text (use {page} and {pages})`} onChange={(e) => onLayout({ ...layout, [key]: { ...layout[key], text: e.target.value } })} className="h-8" />
      <NativeSelect aria-label={`${label} alignment`} value={layout[key].align} onChange={(e) => onLayout({ ...layout, [key]: { ...layout[key], align: e.target.value as "left" } })} className="h-8">
        <option value="left">Left</option>
        <option value="center">Centre</option>
        <option value="right">Right</option>
      </NativeSelect>
    </fieldset>
  );
  return (
    <aside aria-label="Page setup" className="scrollbar-thin absolute inset-x-0 bottom-0 top-auto z-10 max-h-[70vh] w-full shrink-0 space-y-5 overflow-y-auto border-l border-t border-border bg-surface p-4 shadow-lg md:static md:max-h-none md:w-80 md:border-t-0 md:shadow-none">
      <div className="flex items-center justify-between">
        <h2 className="text-[13px] font-semibold">Page setup</h2>
        <Button size="icon-xs" variant="subtle" aria-label="Close page setup" onClick={onClose}>
          <X />
        </Button>
      </div>
      {warnings.length > 0 && (
        <Callout tone="warning" title="Import report">
          <ul className="list-disc space-y-1 pl-4 text-xs">
            {warnings.map((w) => (
              <li key={w}>{w}</li>
            ))}
          </ul>
          <button type="button" className="mt-2 text-xs underline" onClick={onDismissWarnings}>
            Dismiss
          </button>
        </Callout>
      )}
      <div className="grid grid-cols-2 gap-3">
        <label className="text-xs">
          Paper
          <NativeSelect value={page.size} onChange={(e) => onPage({ ...page, size: e.target.value as "a4" })} className="mt-1 h-8">
            <option value="a4">A4</option>
            <option value="letter">US Letter</option>
          </NativeSelect>
        </label>
        <label className="text-xs">
          Orientation
          <NativeSelect value={page.orientation} onChange={(e) => onPage({ ...page, orientation: e.target.value as "portrait" })} className="mt-1 h-8">
            <option value="portrait">Portrait</option>
            <option value="landscape">Landscape</option>
          </NativeSelect>
        </label>
      </div>
      <fieldset className="grid grid-cols-2 gap-3">
        <legend className="mb-1 text-[13px] font-medium">Margins (mm)</legend>
        {margin("top", "Top")}
        {margin("bottom", "Bottom")}
        {margin("left", "Left")}
        {margin("right", "Right")}
      </fieldset>
      {band("header", "Header")}
      {band("footer", "Footer")}
      <fieldset className="space-y-2">
        <legend className="text-[13px] font-medium">Page numbers</legend>
        <label className="flex items-center gap-2 text-xs">
          <Switch checked={layout.pageNumbers.enabled} onCheckedChange={(v) => onLayout({ ...layout, pageNumbers: { ...layout.pageNumbers, enabled: v } })} aria-label="Show page numbers" /> Show page numbers
        </label>
        {layout.pageNumbers.enabled && (
          <div className="grid grid-cols-2 gap-2">
            <NativeSelect aria-label="Page number position" value={layout.pageNumbers.position} onChange={(e) => onLayout({ ...layout, pageNumbers: { ...layout.pageNumbers, position: e.target.value as "footer" } })} className="h-8">
              <option value="footer">In footer</option>
              <option value="header">In header</option>
            </NativeSelect>
            <NativeSelect aria-label="Page number alignment" value={layout.pageNumbers.align} onChange={(e) => onLayout({ ...layout, pageNumbers: { ...layout.pageNumbers, align: e.target.value as "center" } })} className="h-8">
              <option value="left">Left</option>
              <option value="center">Centre</option>
              <option value="right">Right</option>
            </NativeSelect>
            <NativeSelect aria-label="Page number format" value={layout.pageNumbers.format} onChange={(e) => onLayout({ ...layout, pageNumbers: { ...layout.pageNumbers, format: e.target.value as HeaderFooter["pageNumbers"]["format"] } })} className="col-span-2 h-8">
              <option value="{page}">1</option>
              <option value="Page {page}">Page 1</option>
              <option value="Page {page} of {pages}">Page 1 of 5</option>
              <option value="{page} / {pages}">1 / 5</option>
            </NativeSelect>
          </div>
        )}
        <label className="flex items-center gap-2 text-xs">
          <Switch checked={layout.differentFirstPage} onCheckedChange={(v) => onLayout({ ...layout, differentFirstPage: v })} aria-label="No header or footer on the first page" /> No header/footer on the first page
        </label>
      </fieldset>
      <p className="text-[11px] text-muted-foreground text-pretty">Headers, footers and page numbers appear on every page of the PDF and Word exports. On screen they are shown once as a preview.</p>
      <dl className="grid grid-cols-2 gap-y-1 border-t border-border pt-3 text-xs">
        <dt className="text-muted-foreground">Words</dt>
        <dd className="tabular-nums">{stats.words.toLocaleString()}</dd>
        <dt className="text-muted-foreground">Characters</dt>
        <dd className="tabular-nums">{stats.chars.withSpaces.toLocaleString()}</dd>
        <dt className="text-muted-foreground">Without spaces</dt>
        <dd className="tabular-nums">{stats.chars.withoutSpaces.toLocaleString()}</dd>
        <dt className="text-muted-foreground">Paragraphs</dt>
        <dd className="tabular-nums">{stats.paragraphs.toLocaleString()}</dd>
      </dl>
    </aside>
  );
}

const SHORTCUTS: Array<[string, string]> = [
  ["Bold / Italic / Underline", "Ctrl+B / Ctrl+I / Ctrl+U"],
  ["Strikethrough", "Ctrl+Shift+S"],
  ["Heading 1–6", "Ctrl+Alt+1 … 6"],
  ["Normal text", "Ctrl+Alt+0"],
  ["Bulleted / numbered list", "Ctrl+Shift+8 / Ctrl+Shift+7"],
  ["Nest / un-nest list item", "Tab / Shift+Tab"],
  ["Indent / outdent paragraph", "Ctrl+] / Ctrl+["],
  ["Align left / centre / right / justify", "Ctrl+Shift+L / E / R / J"],
  ["Link", "Ctrl+K"],
  ["Page break", "Ctrl+Enter"],
  ["Find and replace", "Ctrl+F"],
  ["Undo / redo", "Ctrl+Z / Ctrl+Y"],
  ["Save now", "Ctrl+S"],
  ["Move from the toolbar to the text", "Tab"],
  ["Shortcuts help", "Ctrl+/"],
];

function ShortcutsDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>Keyboard shortcuts</DialogTitle>
          <DialogDescription>On a Mac, use ⌘ instead of Ctrl.</DialogDescription>
        </DialogHeader>
        <DialogBody>
          <dl className="grid grid-cols-[1fr_auto] gap-x-4 gap-y-2 text-[13px]">
            {SHORTCUTS.map(([what, keys]) => (
              <div key={what} className="contents">
                <dt>{what}</dt>
                <dd>
                  <Kbd>{keys}</Kbd>
                </dd>
              </div>
            ))}
          </dl>
          <p className="mt-4 text-xs text-muted-foreground">Markdown shortcuts also work: type “# ” for a heading, “- ” for a bullet, “1. ” for a numbered list or “&gt; ” for a quote.</p>
        </DialogBody>
      </DialogContent>
    </Dialog>
  );
}
