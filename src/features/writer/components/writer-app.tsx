"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Copy, FileText, FileUp, MoreHorizontal, PenLine, Plus, Trash2 } from "lucide-react";
import { RenameDialog } from "@/components/dialogs/rename-dialog";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { Callout, EmptyState, Skeleton } from "@/components/ui/display";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/menu";
import { useCollection } from "@/hooks/use-repository";
import { pickFiles } from "@/lib/export/download";
import { describeStorageError, StorageError } from "@/lib/storage/errors";
import { formatRelativeTime } from "@/lib/utils";
import { countWords, docToText, type PMNode } from "../domain/content";
import { createWriterDocument, writerRepository, type WriterDocument } from "../schemas/document";

/* The editor (Tiptap/ProseMirror) only runs in the browser and is loaded on demand. */
const WriterEditor = dynamic(() => import("./writer-editor").then((m) => m.WriterEditor), {
  ssr: false,
  loading: () => (
    <div className="space-y-2 p-4" aria-busy="true" aria-label="Loading the editor">
      <Skeleton className="h-10" />
      <Skeleton className="h-9" />
      <Skeleton className="mx-auto h-[60vh] max-w-3xl" />
    </div>
  ),
});

/** Import notes handed from the list page to the editor for one session. */
const pendingWarnings = new Map<string, string[]>();

/** /writer/ — document list, or the editor when ?id= is present. */
export function WriterApp() {
  const params = useSearchParams();
  const id = params.get("id");
  return id ? <OpenDocument key={id} id={id} /> : <DocumentList />;
}

function OpenDocument({ id }: { id: string }) {
  // Import notes are read once (not during every render) and then forgotten.
  const [warnings] = useState(() => pendingWarnings.get(id) ?? []);
  useEffect(() => {
    pendingWarnings.delete(id);
  }, [id]);
  const [state, setState] = useState<{ doc: WriterDocument | null; error: string | null; corrupt: boolean }>({ doc: null, error: null, corrupt: false });
  useEffect(() => {
    let live = true;
    writerRepository.getOrThrow(id).then(
      (doc) => live && setState({ doc, error: null, corrupt: false }),
      (e) => live && setState({ doc: null, error: describeStorageError(e), corrupt: e instanceof StorageError && e.kind === "corrupt" }),
    );
    return () => {
      live = false;
    };
  }, [id]);
  if (state.error) {
    return (
      <PageContainer width="narrow">
        <Callout tone="destructive" title="This document can't be opened" role="alert">
          {state.error}{" "}
          {state.corrupt && (
            <>
              Its raw data is kept in <Link href="/documents/" className="underline">My Documents → Recovery</Link>, where you can download it.
            </>
          )}
        </Callout>
        <Button asChild variant="secondary" className="mt-4">
          <Link href="/writer/">Back to all documents</Link>
        </Button>
      </PageContainer>
    );
  }
  if (!state.doc) {
    return (
      <div className="space-y-2 p-4" aria-busy="true" aria-label="Loading document">
        <Skeleton className="h-10" />
        <Skeleton className="mx-auto h-[60vh] max-w-3xl" />
      </div>
    );
  }
  return <WriterEditor doc={state.doc} importWarnings={warnings} />;
}

function DocumentList() {
  const router = useRouter();
  const confirm = useConfirm();
  const { items, loading, error } = useCollection(writerRepository);
  const [renaming, setRenaming] = useState<WriterDocument | null>(null);
  const [imported, setImported] = useState<{ fileName: string; content: PMNode; warnings: string[]; format: "docx" | "txt" } | null>(null);
  const [busy, setBusy] = useState(false);
  const creating = useRef(false);

  const create = async (doc: WriterDocument, warnings: string[] = []) => {
    if (creating.current) return;
    creating.current = true;
    try {
      const saved = await writerRepository.create(doc);
      if (warnings.length) pendingWarnings.set(saved.id, warnings);
      router.push(`/writer/?id=${encodeURIComponent(saved.id)}`);
    } catch (e) {
      toast.error(describeStorageError(e));
    } finally {
      creating.current = false;
    }
  };

  const startImport = async () => {
    const [file] = await pickFiles(".docx,.txt,.md,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain");
    if (!file) return;
    setBusy(true);
    try {
      const { importDocument } = await import("../domain/docx-import");
      const res = await importDocument({ name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) });
      setImported({ fileName: file.name, ...res });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "The file could not be imported.");
    } finally {
      setBusy(false);
    }
  };

  const sorted = useMemo(() => [...items].sort((a, b) => b.updatedAt - a.updatedAt), [items]);

  return (
    <PageContainer width="wide">
      <PageHeader
        icon={<FileText />}
        title="Writer"
        description="Word-style documents with headings, lists, tables, images, page setup, headers and footers. Saved in this browser; export to Word, PDF or text."
        actions={
          <div className="flex flex-wrap gap-2">
            <Button variant="secondary" onClick={() => void startImport()} loading={busy}>
              <FileUp aria-hidden /> Import Word or text
            </Button>
            <Button variant="primary" onClick={() => void create(createWriterDocument())}>
              <Plus aria-hidden /> New document
            </Button>
          </div>
        }
      />
      {error && (
        <Callout tone="destructive" title="Documents couldn't be loaded" role="alert">
          {error}
        </Callout>
      )}
      {loading ? (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-busy="true" aria-label="Loading documents">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-24" />
          ))}
        </div>
      ) : sorted.length === 0 ? (
        <EmptyState
          className="mt-6 rounded-2xl border border-dashed border-border-strong bg-surface/60"
          icon={<FileText />}
          title="No documents yet"
          description="Start a blank document or import a .docx file. Everything stays on your device."
          action={
            <Button variant="primary" onClick={() => void create(createWriterDocument())}>
              <Plus aria-hidden /> New document
            </Button>
          }
        />
      ) : (
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3" aria-label="Documents">
          {sorted.map((doc) => {
            const words = countWords(docToText(doc.content));
            return (
              <li key={doc.id} className="relative flex items-start gap-3 rounded-xl border border-border bg-surface p-4 shadow-xs transition-[box-shadow,border-color,translate] duration-200 hover:-translate-y-0.5 hover:border-primary/30 hover:shadow-md">
                <FileText className="mt-0.5 size-5 shrink-0 text-primary" aria-hidden />
                <div className="min-w-0 flex-1">
                  <Link href={`/writer/?id=${encodeURIComponent(doc.id)}`} className="block truncate font-medium after:absolute after:inset-0 focus-visible:outline-none">
                    {doc.title}
                  </Link>
                  <p className="mt-0.5 text-xs text-muted-foreground">
                    {words.toLocaleString()} word{words === 1 ? "" : "s"} · edited {formatRelativeTime(doc.updatedAt)}
                  </p>
                  {doc.source && <p className="truncate text-[11px] text-muted-foreground">From {doc.source.fileName}</p>}
                </div>
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button size="icon-xs" variant="subtle" aria-label={`Options for ${doc.title}`} className="relative z-[1]">
                      <MoreHorizontal />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent>
                    <DropdownMenuItem onSelect={() => setRenaming(doc)}>
                      <PenLine /> Rename
                    </DropdownMenuItem>
                    <DropdownMenuItem
                      onSelect={async () => {
                        try {
                          await writerRepository.duplicate(doc.id);
                          toast.success("Document duplicated");
                        } catch (e) {
                          toast.error(describeStorageError(e));
                        }
                      }}
                    >
                      <Copy /> Duplicate
                    </DropdownMenuItem>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem
                      destructive
                      onSelect={async () => {
                        if (!(await confirm({ title: `Delete “${doc.title}”?`, description: "This permanently removes the document from this browser.", confirmLabel: "Delete", tone: "destructive" }))) return;
                        try {
                          await writerRepository.delete(doc.id);
                          toast.success("Document deleted");
                        } catch (e) {
                          toast.error(describeStorageError(e));
                        }
                      }}
                    >
                      <Trash2 /> Delete
                    </DropdownMenuItem>
                  </DropdownMenuContent>
                </DropdownMenu>
              </li>
            );
          })}
        </ul>
      )}
      <RenameDialog
        open={renaming !== null}
        onOpenChange={(o) => !o && setRenaming(null)}
        initialValue={renaming?.title ?? ""}
        title="Rename document"
        onSubmit={async (title) => {
          if (!renaming) return;
          try {
            await writerRepository.rename(renaming.id, title);
          } catch (e) {
            toast.error(describeStorageError(e));
            throw e;
          }
        }}
      />
      {imported && (
        <Dialog open onOpenChange={(o) => !o && setImported(null)}>
          <DialogContent size="md">
            <DialogHeader>
              <DialogTitle>Import “{imported.fileName}”</DialogTitle>
              <DialogDescription>{countWords(docToText(imported.content)).toLocaleString()} words. It opens as a new document; nothing existing is changed.</DialogDescription>
            </DialogHeader>
            <DialogBody>
              {imported.warnings.length ? (
                <Callout tone="warning" title="Import report">
                  <ul className="list-disc space-y-1 pl-5 text-[13px]">
                    {imported.warnings.map((w) => (
                      <li key={w}>{w}</li>
                    ))}
                  </ul>
                </Callout>
              ) : (
                <p className="text-sm text-muted-foreground">Everything in the file can be shown in Writer.</p>
              )}
            </DialogBody>
            <DialogFooter>
              <Button variant="secondary" onClick={() => setImported(null)}>
                Cancel
              </Button>
              <Button
                variant="primary"
                onClick={() => {
                  const { fileName, content, warnings, format } = imported;
                  setImported(null);
                  void create(createWriterDocument(fileName.replace(/\.[^.]+$/, "") || "Imported document", content, { fileName, format }), warnings);
                }}
              >
                Open as new document
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      )}
    </PageContainer>
  );
}
