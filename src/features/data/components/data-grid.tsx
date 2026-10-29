"use client";

import { useMemo, useState } from "react";
import { AlertTriangle, ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Columns3, Pencil, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Checkbox, Popover, PopoverContent, PopoverTrigger } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import type { CellValue, ColumnType } from "../domain/types";
import { displayValue } from "../domain/values";

/*
 * Spreadsheet-like preview with search, sorting, pagination, column
 * visibility, invalid-cell markers and (optionally) cell editing.
 * Values are rendered as text by React, so imported content can never
 * inject HTML or scripts.
 */

export interface GridColumn {
  id: string;
  name: string;
  type: ColumnType;
}

export interface GridCell {
  value: CellValue;
  valid: boolean;
  problem?: string;
  edited?: boolean;
}

export interface GridRow {
  key: string | number;
  /** Row number shown to the user (1-based, as in the original file). */
  label: number;
  cells: GridCell[];
}

const PAGE_SIZE = 50;

export function DataGrid({
  columns,
  rows,
  onEdit,
  caption,
  onlyIssuesToggle = false,
}: {
  columns: GridColumn[];
  rows: GridRow[];
  onEdit?: (rowKey: GridRow["key"], columnId: string, value: string) => void;
  caption: string;
  onlyIssuesToggle?: boolean;
}) {
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<{ col: number; dir: "asc" | "desc" } | null>(null);
  const [page, setPage] = useState(0);
  const [hidden, setHidden] = useState<Set<string>>(new Set());
  const [onlyIssues, setOnlyIssues] = useState(false);
  const [editing, setEditing] = useState<{ row: GridRow["key"]; col: number; value: string } | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let list = rows;
    if (onlyIssues) list = list.filter((r) => r.cells.some((c) => !c.valid));
    if (q) list = list.filter((r) => r.cells.some((c) => displayValue(c.value).toLowerCase().includes(q)));
    if (sort) {
      const k = sort.dir === "asc" ? 1 : -1;
      list = [...list].sort((a, b) => {
        const x = a.cells[sort.col]?.value ?? null;
        const y = b.cells[sort.col]?.value ?? null;
        if (x === null && y === null) return 0;
        if (x === null) return 1; // blanks last
        if (y === null) return -1;
        if (typeof x === "number" && typeof y === "number") return (x - y) * k;
        return String(x).localeCompare(String(y), undefined, { numeric: true, sensitivity: "base" }) * k;
      });
    }
    return list;
  }, [rows, query, sort, onlyIssues]);

  const pages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const visible = filtered.slice(current * PAGE_SIZE, current * PAGE_SIZE + PAGE_SIZE);
  const shownCols = columns.map((c, i) => ({ c, i })).filter(({ c }) => !hidden.has(c.id));

  const commit = () => {
    if (editing && onEdit) onEdit(editing.row, columns[editing.col]!.id, editing.value);
    setEditing(null);
  };

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="relative min-w-48 flex-1 sm:max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
          <Input
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(0);
            }}
            placeholder="Search rows…"
            aria-label="Search rows"
            className="h-9 pl-8"
          />
        </div>
        {onlyIssuesToggle && (
          <label className="flex items-center gap-2 text-sm">
            <Checkbox
              checked={onlyIssues}
              onCheckedChange={(v) => {
                setOnlyIssues(v === true);
                setPage(0);
              }}
            />
            Only rows with problems
          </label>
        )}
        <Popover>
          <PopoverTrigger asChild>
            <Button size="sm" variant="secondary">
              <Columns3 /> Columns ({shownCols.length}/{columns.length})
            </Button>
          </PopoverTrigger>
          <PopoverContent className="max-h-80 w-64 overflow-auto p-2">
            <p className="px-1 pb-1 text-xs text-muted-foreground">Show or hide columns in this preview only.</p>
            {columns.map((c) => (
              <label key={c.id} className="flex items-center gap-2 rounded px-1 py-1 text-sm hover:bg-accent">
                <Checkbox checked={!hidden.has(c.id)} onCheckedChange={(v) => setHidden((h) => { const n = new Set(h); if (v === true) n.delete(c.id); else n.add(c.id); return n; })} />
                <span className="truncate">{c.name}</span>
              </label>
            ))}
          </PopoverContent>
        </Popover>
        <span className="ml-auto text-xs text-muted-foreground" aria-live="polite">
          {filtered.length.toLocaleString()} of {rows.length.toLocaleString()} rows
        </span>
      </div>

      <div className="scrollbar-thin max-h-[30rem] overflow-auto rounded-lg border border-border">
        <table className="w-full border-collapse text-left text-[13px]">
          <caption className="sr-only">{caption}</caption>
          <thead className="sticky top-0 z-10 bg-muted">
            <tr>
              <th scope="col" className="w-12 border-b border-border px-2 py-2 text-right text-xs font-medium text-muted-foreground">
                Row
              </th>
              {shownCols.map(({ c, i }) => (
                <th key={c.id} scope="col" className="border-b border-border px-3 py-2 font-semibold whitespace-nowrap" aria-sort={sort?.col === i ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
                  <button type="button" className="inline-flex max-w-56 items-center gap-1" onClick={() => setSort((s) => (s?.col === i ? (s.dir === "asc" ? { col: i, dir: "desc" } : null) : { col: i, dir: "asc" }))}>
                    <span className="truncate" title={c.name}>
                      {c.name}
                    </span>
                    <span className="text-[10px] font-normal text-muted-foreground">{c.type}</span>
                    {sort?.col === i && (sort.dir === "asc" ? <ArrowUp className="size-3" aria-hidden /> : <ArrowDown className="size-3" aria-hidden />)}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {visible.length === 0 ? (
              <tr>
                <td colSpan={shownCols.length + 1} className="px-3 py-8 text-center text-sm text-muted-foreground">
                  {rows.length === 0 ? "No rows to show." : "No rows match your search."}
                </td>
              </tr>
            ) : (
              visible.map((r) => (
                <tr key={r.key} className="odd:bg-surface even:bg-surface-sunken/40">
                  <th scope="row" className="border-b border-border px-2 py-1.5 text-right text-xs font-normal text-muted-foreground tabular-nums">
                    {r.label}
                  </th>
                  {shownCols.map(({ c, i }) => {
                    const cell = r.cells[i]!;
                    const isEditing = editing?.row === r.key && editing.col === i;
                    const text = displayValue(cell.value);
                    return (
                      <td
                        key={c.id}
                        className={cn(
                          "group max-w-64 border-b border-border px-3 py-1.5 align-top",
                          (c.type === "integer" || c.type === "decimal") && "text-right tabular-nums",
                          !cell.valid && "bg-destructive-soft",
                          cell.edited && "bg-primary-soft/50",
                        )}
                        title={cell.problem ? `${cell.problem}${text ? `: ${text}` : ""}` : text.length > 40 ? text : undefined}
                      >
                        {isEditing ? (
                          <Input
                            autoFocus
                            aria-label={`Edit ${c.name}, row ${r.label}`}
                            value={editing.value}
                            onChange={(e) => setEditing({ ...editing, value: e.target.value })}
                            onBlur={commit}
                            onKeyDown={(e) => {
                              if (e.key === "Enter") commit();
                              if (e.key === "Escape") setEditing(null);
                            }}
                            className="h-7 min-w-28 text-[13px]"
                          />
                        ) : (
                          <span className="flex items-start gap-1">
                            {!cell.valid && <AlertTriangle className="mt-0.5 size-3.5 shrink-0 text-destructive" aria-label={cell.problem ?? "Invalid value"} />}
                            <span className={cn("line-clamp-3 whitespace-pre-wrap break-words", !text && "text-muted-foreground")}>{text || (cell.valid ? "" : "(empty)")}</span>
                            {onEdit && (
                              <button type="button" onClick={() => setEditing({ row: r.key, col: i, value: text })} className="ml-auto shrink-0 rounded p-0.5 text-muted-foreground opacity-0 hover:bg-accent group-hover:opacity-100 focus-visible:opacity-100" aria-label={`Edit ${c.name}, row ${r.label}`}>
                                <Pencil className="size-3" />
                              </button>
                            )}
                          </span>
                        )}
                        {!cell.valid && cell.problem && <span className="sr-only">Problem: {cell.problem}</span>}
                      </td>
                    );
                  })}
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {pages > 1 && (
        <nav className="flex items-center justify-end gap-2 text-sm" aria-label="Pagination">
          <Button size="icon-sm" variant="secondary" aria-label="Previous page" disabled={current === 0} onClick={() => setPage(current - 1)}>
            <ChevronLeft />
          </Button>
          <span className="tabular-nums text-muted-foreground">
            Page {current + 1} of {pages}
          </span>
          <Button size="icon-sm" variant="secondary" aria-label="Next page" disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>
            <ChevronRight />
          </Button>
        </nav>
      )}
    </div>
  );
}
