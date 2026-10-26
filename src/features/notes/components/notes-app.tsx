"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { ArchiveRestore, FileDown, FileUp, Hash, MoreHorizontal, NotebookPen, Pin, Plus, Search, Star, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { Badge, EmptyState, Kbd, Skeleton } from "@/components/ui/display";
import { Input, NativeSelect } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/menu";
import { Tooltip } from "@/components/ui/primitives";
import { applyImport, buildBackup, parseImport } from "@/features/documents/services/library";
import { useHotkeys } from "@/hooks/use-browser";
import { useCollection } from "@/hooks/use-repository";
import { downloadJson, pickFiles, readFileAsText } from "@/lib/export/download";
import { describeStorageError } from "@/lib/storage/errors";
import { cn, formatRelativeTime } from "@/lib/utils";
import { createNote, noteDisplayTitle, noteExcerpt, noteRepository, type Note } from "../schemas/note";
import { NoteEditor } from "./note-editor";

type Filter = "all" | "pinned" | "favorites" | "trash";
type Sort = "updated" | "created" | "title";

export function NotesApp() {
  const { items, loading, error } = useCollection(noteRepository);
  const params = useSearchParams();
  const router = useRouter();
  const confirm = useConfirm();
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [tag, setTag] = useState<string | null>(null);
  const [sort, setSort] = useState<Sort>("updated");
  const searchRef = useRef<HTMLInputElement>(null);
  const selectedId = params.get("id");
  const creating = useRef(false);

  const select = useCallback((id: string | null) => router.replace(id ? `/notes/?id=${encodeURIComponent(id)}` : "/notes/", { scroll: false }), [router]);

  const newNote = useCallback(
    (partial: Partial<Note> = {}): Promise<void> => {
      if (creating.current) return Promise.resolve();
      creating.current = true;
      return noteRepository
        .create(createNote({ tags: tag ? [tag] : [], ...partial }))
        .then(
          (note) => {
            setFilter("all");
            setQuery("");
            select(note.id);
          },
          (err) => void toast.error(describeStorageError(err)),
        )
        .finally(() => {
          creating.current = false;
        });
    },
    [select, tag],
  );

  useEffect(() => {
    if (params.get("new") === "1") void newNote();
  }, [params, newNote]);

  useHotkeys({
    "alt+n": () => void newNote(),
    "/": () => searchRef.current?.focus(),
  });

  const allTags = useMemo(() => [...new Set(items.filter((n) => !n.trashedAt).flatMap((n) => n.tags))].sort(), [items]);
  const categories = useMemo(() => [...new Set(items.map((n) => n.category).filter(Boolean))].sort(), [items]);
  const trashCount = items.filter((n) => n.trashedAt !== null).length;

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return items
      .filter((n) => (filter === "trash" ? n.trashedAt !== null : n.trashedAt === null))
      .filter((n) => (filter === "pinned" ? n.pinned : filter === "favorites" ? n.favorite : true))
      .filter((n) => (tag ? n.tags.includes(tag) : true))
      .filter((n) => !q || `${n.title} ${n.content} ${n.tags.join(" ")} ${n.category}`.toLowerCase().includes(q))
      .sort((a, b) => {
        if (filter !== "trash" && a.pinned !== b.pinned) return a.pinned ? -1 : 1;
        if (sort === "title") return noteDisplayTitle(a).localeCompare(noteDisplayTitle(b));
        if (sort === "created") return b.createdAt - a.createdAt;
        return b.updatedAt - a.updatedAt;
      });
  }, [items, query, filter, tag, sort]);

  const selected = items.find((n) => n.id === selectedId) ?? null;

  const act = async (fn: () => Promise<unknown>, success?: string) => {
    try {
      await fn();
      if (success) toast.success(success);
    } catch (err) {
      toast.error(describeStorageError(err));
    }
  };

  const trash = (n: Note) =>
    act(async () => {
      await noteRepository.update(n.id, (cur) => ({ ...cur, trashedAt: Date.now(), pinned: false }));
      if (selectedId === n.id) select(null);
      toast("Moved to trash", { action: { label: "Undo", onClick: () => void noteRepository.update(n.id, (cur) => ({ ...cur, trashedAt: null })) } });
    });

  const deleteForever = async (n: Note) => {
    const ok = await confirm({ title: `Delete “${noteDisplayTitle(n)}” permanently?`, description: "This can't be undone.", confirmLabel: "Delete forever", tone: "destructive" });
    if (ok) await act(() => noteRepository.delete(n.id), "Note deleted");
  };

  const emptyTrash = async () => {
    const trashed = items.filter((n) => n.trashedAt !== null);
    const ok = await confirm({ title: `Permanently delete ${trashed.length} note${trashed.length === 1 ? "" : "s"}?`, description: "Notes in the trash will be removed forever.", confirmLabel: "Empty trash", tone: "destructive" });
    if (ok) await act(async () => { for (const n of trashed) await noteRepository.delete(n.id); }, "Trash emptied");
  };

  const exportBackup = async () => {
    const notes = items;
    if (!notes.length) return toast.info("There are no notes to export yet.");
    downloadJson(await buildBackup({ notes }), `atlas-notes-${new Date().toISOString().slice(0, 10)}`);
    toast.success(`Exported ${notes.length} notes`);
  };

  const importNotes = async () => {
    const files = await pickFiles(".json,.md,.markdown,.txt,application/json,text/markdown,text/plain", true);
    let imported = 0;
    for (const file of files) {
      try {
        const parsed = parseImport(await readFileAsText(file), file.name);
        const onlyNotes = { ...parsed, resumes: [], banners: [], snippets: [], assets: [] };
        if (!onlyNotes.notes.length) {
          toast.error(parsed.invalid[0]?.reason ?? `No notes found in ${file.name}.`);
          continue;
        }
        const r = await applyImport(onlyNotes, "keep-both");
        imported += r.notes.imported;
      } catch (err) {
        toast.error(`${file.name}: ${describeStorageError(err)}`);
      }
    }
    if (imported) toast.success(`Imported ${imported} note${imported === 1 ? "" : "s"}`);
  };

  const FILTERS: Array<{ id: Filter; label: string; icon: typeof NotebookPen; count?: number }> = [
    { id: "all", label: "All notes", icon: NotebookPen, count: items.length - trashCount },
    { id: "pinned", label: "Pinned", icon: Pin },
    { id: "favorites", label: "Favourites", icon: Star },
    { id: "trash", label: "Trash", icon: Trash2, count: trashCount },
  ];

  return (
    <div className="flex h-[calc(100dvh-var(--header-height))] min-h-0">
      {/* List */}
      <section aria-label="Notes" className={cn("flex w-full min-w-0 flex-col border-r border-border bg-surface-sunken/40 md:w-80 md:shrink-0 lg:w-96", selected && "hidden md:flex")}>
        <div className="space-y-3 border-b border-border p-3">
          <div className="flex items-center gap-2">
            <h1 className="mr-auto text-base font-semibold tracking-tight">Notepad</h1>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button size="icon-sm" variant="ghost" aria-label="Backup and import">
                  <MoreHorizontal />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent className="w-56">
                <DropdownMenuItem onSelect={() => void exportBackup()}>
                  <FileDown /> Export notes backup
                </DropdownMenuItem>
                <DropdownMenuItem onSelect={() => void importNotes()}>
                  <FileUp /> Import backup or .md/.txt
                </DropdownMenuItem>
                {trashCount > 0 && (
                  <>
                    <DropdownMenuSeparator />
                    <DropdownMenuItem destructive onSelect={() => void emptyTrash()}>
                      <Trash2 /> Empty trash
                    </DropdownMenuItem>
                  </>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
            <Tooltip content="New note" shortcut="Alt N">
              <Button size="sm" variant="primary" onClick={() => void newNote()}>
                <Plus /> New
              </Button>
            </Tooltip>
          </div>
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input ref={searchRef} value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search notes" aria-label="Search notes" className="h-8 pl-8 pr-8 text-[13px]" />
            <Kbd className="absolute right-2 top-1/2 -translate-y-1/2">/</Kbd>
          </div>
          <div className="flex flex-wrap gap-1" role="group" aria-label="Filter notes">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                aria-pressed={filter === f.id}
                onClick={() => setFilter(f.id)}
                className={cn("inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-xs font-medium transition-colors", filter === f.id ? "bg-surface text-foreground shadow-xs ring-1 ring-border" : "text-muted-foreground hover:text-foreground")}
              >
                <f.icon className="size-3.5" aria-hidden />
                {f.label}
                {f.count !== undefined && f.count > 0 && <span className="tabular-nums text-muted-foreground">{f.count}</span>}
              </button>
            ))}
          </div>
          {(allTags.length > 0 || items.length > 1) && (
            <div className="flex items-center gap-2">
              {allTags.length > 0 && (
                <NativeSelect value={tag ?? ""} onChange={(e) => setTag(e.target.value || null)} aria-label="Filter by tag" className="h-7 flex-1 text-xs">
                  <option value="">All tags</option>
                  {allTags.map((t) => (
                    <option key={t} value={t}>
                      #{t}
                    </option>
                  ))}
                </NativeSelect>
              )}
              <NativeSelect value={sort} onChange={(e) => setSort(e.target.value as Sort)} aria-label="Sort notes" className="h-7 flex-1 text-xs">
                <option value="updated">Last modified</option>
                <option value="created">Date created</option>
                <option value="title">Title</option>
              </NativeSelect>
            </div>
          )}
        </div>

        <div className="scrollbar-thin min-h-0 flex-1 overflow-y-auto p-2">
          {loading ? (
            <div className="space-y-2 p-1">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-16" />
              ))}
            </div>
          ) : error ? (
            <p className="p-3 text-sm text-destructive">{error}</p>
          ) : visible.length === 0 ? (
            <EmptyState
              className="py-10"
              icon={filter === "trash" ? <Trash2 /> : <NotebookPen />}
              title={query || tag ? "No matching notes" : filter === "trash" ? "Trash is empty" : filter === "all" ? "No notes yet" : `No ${filter} notes`}
              description={filter === "all" && !query && !tag ? "Notes are saved in this browser as you type." : undefined}
              action={
                filter === "all" && !query ? (
                  <Button size="sm" variant="primary" onClick={() => void newNote()}>
                    <Plus /> New note
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <ul className="space-y-1">
              {visible.map((n) => (
                <li key={n.id}>
                  <div
                    className={cn(
                      "group relative rounded-lg px-3 py-2.5 transition-colors",
                      n.id === selectedId ? "bg-surface shadow-xs ring-1 ring-primary/25" : "hover:bg-surface/80",
                    )}
                  >
                    <button type="button" className="block w-full text-left" onClick={() => (filter === "trash" ? undefined : select(n.id))} aria-current={n.id === selectedId ? "true" : undefined} disabled={filter === "trash"}>
                      <span className="flex items-center gap-1.5">
                        {n.pinned && <Pin className="size-3 shrink-0 text-primary" aria-label="Pinned" />}
                        {n.favorite && <Star className="size-3 shrink-0 fill-highlight text-highlight" aria-label="Favourite" />}
                        <span className="truncate text-sm font-medium">{noteDisplayTitle(n)}</span>
                      </span>
                      <span className="mt-0.5 line-clamp-2 text-xs text-muted-foreground">{noteExcerpt(n.content, 120) || "Empty note"}</span>
                      <span className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                        {formatRelativeTime(n.updatedAt)}
                        {n.category && <Badge tone="outline">{n.category}</Badge>}
                        {n.tags.slice(0, 3).map((t) => (
                          <span key={t} className="inline-flex items-center text-primary-soft-foreground">
                            <Hash className="size-2.5" />
                            {t}
                          </span>
                        ))}
                      </span>
                    </button>
                    {filter === "trash" && (
                      <div className="mt-2 flex gap-1">
                        <Button size="xs" variant="secondary" onClick={() => act(() => noteRepository.update(n.id, (cur) => ({ ...cur, trashedAt: null })), "Note restored")}>
                          <ArchiveRestore /> Restore
                        </Button>
                        <Button size="xs" variant="destructive-ghost" onClick={() => void deleteForever(n)}>
                          <X /> Delete forever
                        </Button>
                      </div>
                    )}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
        <p className="border-t border-border px-3 py-2 text-[11px] text-muted-foreground">Notes are stored only in this browser. Export a backup to keep a copy.</p>
      </section>

      {/* Editor */}
      <section aria-label="Editor" className={cn("min-w-0 flex-1", !selected && "hidden md:block")}>
        {selected ? (
          <NoteEditor
            key={selected.id}
            note={selected}
            onBack={() => select(null)}
            onDuplicate={() => act(async () => select((await noteRepository.duplicate(selected.id, (c) => ({ ...c, pinned: false }))).id), "Note duplicated")}
            onTrash={() => void trash(selected)}
            onTogglePin={() => act(() => noteRepository.update(selected.id, (c) => ({ ...c, pinned: !c.pinned })))}
            onToggleFavorite={() => act(() => noteRepository.update(selected.id, (c) => ({ ...c, favorite: !c.favorite })))}
          />
        ) : (
          <EmptyState
            className="h-full"
            icon={<NotebookPen />}
            title="Select or create a note"
            description={
              <>
                Press <Kbd>Alt</Kbd> <Kbd>N</Kbd> for a new note, <Kbd>/</Kbd> to search, <Kbd>Ctrl</Kbd> <Kbd>E</Kbd> to toggle preview.
              </>
            }
            action={
              <Button variant="primary" onClick={() => void newNote()}>
                <Plus /> New note
              </Button>
            }
          />
        )}
        <datalist id="note-categories">
          {categories.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </section>
    </div>
  );
}
