"use client";

import { useState } from "react";
import { ChevronLeft, ChevronRight, Copy, MoreHorizontal, PenLine, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/menu";
import { cn } from "@/lib/utils";

export function SheetTabs({
  names,
  active,
  onActivate,
  onAdd,
  onRename,
  onDuplicate,
  onMove,
  onDelete,
}: {
  names: string[];
  active: number;
  onActivate: (i: number) => void;
  onAdd: () => void;
  /** Returns an error message, or null when the rename worked. */
  onRename: (i: number, name: string) => string | null;
  onDuplicate: (i: number) => void;
  onMove: (from: number, to: number) => void;
  onDelete: (i: number) => void;
}) {
  const [editing, setEditing] = useState<{ index: number; value: string; error: string | null } | null>(null);
  const commit = () => {
    if (!editing) return;
    const error = editing.value.trim() === names[editing.index] ? null : onRename(editing.index, editing.value);
    if (error) setEditing({ ...editing, error });
    else setEditing(null);
  };
  return (
    <div className="flex min-w-0 items-center gap-1 border-t border-border bg-surface-sunken/60 px-2 py-1">
      <Button size="icon-xs" variant="subtle" aria-label="Add sheet" onClick={onAdd}>
        <Plus />
      </Button>
      <div role="tablist" aria-label="Sheets" className="scrollbar-thin flex min-w-0 items-center gap-1 overflow-x-auto">
        {names.map((name, i) =>
          editing?.index === i ? (
            <span key={i} className="relative">
              <input
                aria-label={`Rename sheet ${name}`}
                autoFocus
                value={editing.value}
                maxLength={31}
                onChange={(e) => setEditing({ ...editing, value: e.target.value, error: null })}
                onBlur={commit}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    commit();
                  }
                  if (e.key === "Escape") setEditing(null);
                }}
                aria-invalid={Boolean(editing.error) || undefined}
                aria-describedby={editing.error ? "sheet-rename-error" : undefined}
                className="h-7 w-36 rounded-md border border-primary bg-surface px-2 text-[13px] outline-none"
              />
              {editing.error && (
                <span id="sheet-rename-error" role="alert" className="absolute bottom-full left-0 mb-1 w-64 rounded-md border border-destructive/40 bg-destructive-soft px-2 py-1 text-xs text-destructive shadow">
                  {editing.error}
                </span>
              )}
            </span>
          ) : (
            <span key={i} className={cn("flex shrink-0 items-center rounded-md", i === active ? "bg-surface shadow-xs ring-1 ring-border" : "hover:bg-accent")}>
              <button
                type="button"
                role="tab"
                aria-selected={i === active}
                tabIndex={i === active ? 0 : -1}
                onClick={() => onActivate(i)}
                onDoubleClick={() => setEditing({ index: i, value: name, error: null })}
                onKeyDown={(e) => {
                  if (e.key === "ArrowRight") onActivate(Math.min(names.length - 1, i + 1));
                  if (e.key === "ArrowLeft") onActivate(Math.max(0, i - 1));
                  if (e.key === "F2") setEditing({ index: i, value: name, error: null });
                }}
                className={cn("h-7 max-w-48 truncate px-2.5 text-[13px]", i === active ? "font-medium text-foreground" : "text-muted-foreground")}
              >
                {name}
              </button>
              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button size="icon-xs" variant="subtle" aria-label={`Options for sheet ${name}`} className="mr-0.5 size-6">
                    <MoreHorizontal />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="start" side="top">
                  <DropdownMenuItem onSelect={() => setEditing({ index: i, value: name, error: null })}>
                    <PenLine /> Rename
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => onDuplicate(i)}>
                    <Copy /> Duplicate
                  </DropdownMenuItem>
                  <DropdownMenuItem disabled={i === 0} onSelect={() => onMove(i, i - 1)}>
                    <ChevronLeft /> Move left
                  </DropdownMenuItem>
                  <DropdownMenuItem disabled={i === names.length - 1} onSelect={() => onMove(i, i + 1)}>
                    <ChevronRight /> Move right
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem destructive disabled={names.length <= 1} onSelect={() => onDelete(i)}>
                    <Trash2 /> Delete sheet
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </span>
          ),
        )}
      </div>
    </div>
  );
}
