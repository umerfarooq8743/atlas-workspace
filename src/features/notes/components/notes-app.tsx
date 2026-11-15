"use client";

import { useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { ArchiveRestore, FileCode2, FileDown, FileUp, Hash, MoreHorizontal, NotebookPen, Pin, Plus, Search, Star, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { Badge, EmptyState, Kbd, Skeleton } from "@/components/ui/display";
import { Input, NativeSelect } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/menu";
import { Tooltip } from "@/components/ui/primitives";
import { applyImport, buildBackup, parseImport } from "@/features/documents/services/library";
import { useHotkeys } from "@/hooks/use-browser";
import { usePreferences } from "@/hooks/use-preferences";
import { useCollection } from "@/hooks/use-repository";
import { downloadJson, pickFiles, readFileAsText } from "@/lib/export/download";
import { describeStorageError } from "@/lib/storage/errors";
import { cn, formatRelativeTime } from "@/lib/utils";
import { createNote, noteDisplayTitle, noteExcerpt, noteRepository, type Note } from "../schemas/note";
import { NoteEditor } from "./note-editor";
import { NOTE_LANGUAGES } from "../services/line-ops";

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

  /* Notepad++-style tabs: notes you open stay one click away. */
  const [prefs, setPrefs] = usePreferences();
  useEffect(() => {
    if (!selectedId || !items.some((n) => n.id === selectedId)) return;
    setPrefs((p) => (p.openNoteTabs.includes(selectedId) ? {} : { openNoteTabs: [...p.openNoteTabs, selectedId].slice(-20) }));
  }, [selectedId, items, setPrefs]);
  const tabs = prefs.openNoteTabs.map((id) => items.find((n) => n.id === id && n.trashedAt === null)).filter((n): n is Note => Boolean(n));
  const closeTab = (id: string) => {
    const index = tabs.findIndex((t) => t.id === id);
    setPrefs((p) => ({ openNoteTabs: p.openNoteTabs.filter((x) => x !== id) }));
    if (id === selectedId) {
      const next = tabs[index + 1] ?? tabs[index - 1];
      select(next && next.id !== id ? next.id : null);
    }
  };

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
    downloadJson(await buildBackup({ notes }), `toolnest-notes-${new Date().toISOString().slice(0, 10)}`);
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
            <div className="mr-auto min-w-0">
              <h1 className="text-base font-semibold tracking-tight">Notepad</h1>
              <p className="truncate text-[11px] text-muted-foreground">Markdown notes + Notepad++-style code editor</p>
            </div>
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
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Tooltip content="A note with Markdown formatting and preview" shortcut="Alt N">
              <Button size="sm" variant="primary" onClick={() => void newNote()}>
                <NotebookPen /> New note
              </Button>
            </Tooltip>
            <Tooltip content="Line numbers, syntax colours, find & replace (like Notepad++)">
              <Button size="sm" variant="secondary" onClick={() => void newNote({ format: "code", title: "untitled.txt" })} className="border-primary/40 text-primary">
                <FileCode2 /> New code file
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
                        {n.format === "code" ? (
                          <Badge tone="primary">
                            <FileCode2 /> Code · {NOTE_LANGUAGES.find((l) => l.id === n.language)?.label ?? "Plain text"}
                          </Badge>
                        ) : (
                          <Badge tone="outline">
                            <NotebookPen /> Markdown
                          </Badge>
                        )}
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
      <section aria-label="Editor" className={cn("flex min-w-0 flex-1 flex-col", !selected && "hidden md:flex")}>
        {tabs.length > 0 && (
          <div role="tablist" aria-label="Open notes" className="scrollbar-thin flex shrink-0 items-end gap-px overflow-x-auto border-b border-border bg-surface-sunken/60 px-2 pt-1.5">
            {tabs.map((t) => {
              const active = t.id === selectedId;
              return (
                <div
                  key={t.id}
                  className={cn(
                    "group flex max-w-52 shrink-0 items-center rounded-t-md border border-b-0 text-xs transition-colors",
                    active ? "border-border bg-background text-foreground" : "border-transparent text-muted-foreground hover:bg-surface hover:text-foreground",
                  )}
                  onAuxClick={(e) => {
                    if (e.button === 1) closeTab(t.id);
                  }}
                >
                  <button type="button" role="tab" aria-selected={active} onClick={() => select(t.id)} className="flex min-w-0 items-center gap-1.5 py-1.5 pl-3 pr-1">
                    {t.format === "code" ? <FileCode2 className="size-3.5 shrink-0 text-primary" aria-hidden /> : <NotebookPen className="size-3.5 shrink-0" aria-hidden />}
                    <span className="truncate">{noteDisplayTitle(t)}</span>
                  </button>
                  <button type="button" aria-label={`Close ${noteDisplayTitle(t)}`} onClick={() => closeTab(t.id)} className="mr-1 grid size-5 shrink-0 place-items-center rounded opacity-60 hover:bg-accent hover:opacity-100">
                    <X className="size-3" />
                  </button>
                </div>
              );
            })}
            <button type="button" aria-label="New code file" title="New code file" onClick={() => void newNote({ format: "code", title: "untitled.txt" })} className="mb-1 ml-1 grid size-6 shrink-0 place-items-center rounded text-muted-foreground hover:bg-accent hover:text-foreground">
              <Plus className="size-3.5" />
            </button>
          </div>
        )}
        <div className="min-h-0 flex-1">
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
          <div className="flex h-full flex-col items-center justify-center gap-8 px-6 py-10">
            <div className="text-center">
              <h2 className="text-xl font-semibold tracking-tight">What would you like to write?</h2>
              <p className="mt-1 text-sm text-muted-foreground">Two editors in one notepad. You can switch any note between them later.</p>
            </div>
            <div className="grid w-full max-w-3xl gap-4 sm:grid-cols-2">
              {[
                { title: "Markdown note", icon: NotebookPen, body: "For writing: headings, lists, checklists and a live preview.", points: ["Bold, italic, links", "Split view & preview", "Tags & categories"], code: false, cta: "New note", tone: "writing" },
                { title: "Code file (Notepad++ style)", icon: FileCode2, body: "For code and plain text, with the tools you expect from Notepad++.", points: ["Line numbers & syntax colours", "Find & replace, go to line", "Sort, dedupe & trim lines", "Tabs, multi-cursor, LF/CRLF"], code: true, cta: "New code file", tone: "dev" },
              ].map((c) => (
                <button key={c.title} type="button" onClick={() => void (c.code ? newNote({ format: "code", title: "untitled.txt" }) : newNote())} data-tone={c.tone} className="tone-border group flex flex-col rounded-2xl border border-border bg-card p-5 text-left shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-md">
                  <span className="tone-icon size-10">
                    <c.icon className="size-5" aria-hidden />
                  </span>
                  <span className="mt-3 font-semibold">{c.title}</span>
                  <span className="mt-1 text-sm text-muted-foreground">{c.body}</span>
                  <ul className="mt-3 space-y-1 text-xs text-muted-foreground">
                    {c.points.map((pt) => (
                      <li key={pt} className="flex items-center gap-1.5">
                        <span className="tone-text">✓</span> {pt}
                      </li>
                    ))}
                  </ul>
                  <span className="tone-text mt-4 text-sm font-semibold">{c.cta} →</span>
                </button>
              ))}
            </div>
            <p className="text-xs text-muted-foreground">
              Shortcuts: <Kbd>Alt</Kbd> <Kbd>N</Kbd> new note · <Kbd>/</Kbd> search notes · <Kbd>Ctrl</Kbd> <Kbd>S</Kbd> save
            </p>
          </div>
        )}
        </div>
        <datalist id="note-categories">
          {categories.map((c) => (
            <option key={c} value={c} />
          ))}
        </datalist>
      </section>
    </div>
  );
}
