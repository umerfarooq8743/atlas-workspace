"use client";

import { useMemo, useState } from "react";
import { ChevronDown, ChevronUp, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/display";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input, NativeSelect } from "@/components/ui/input";
import { Switch } from "@/components/ui/primitives";
import { colName, parseRange } from "../domain/address";
import type { Chart, FilterRule } from "../domain/model";
import type { FindOptions, Match } from "../domain/ops";
import { DEFAULT_SHEET_PDF, type SheetPdfOptions } from "@/features/convert/domain/sheets";
import type { PageSizeId } from "@/features/convert/domain/pdf-layout";

/* --------------------------------- Find bar --------------------------------- */

export function FindBar({
  onClose,
  onFind,
  onReplaceAll,
  onGoToMatch,
}: {
  onClose: () => void;
  onFind: (query: string, o: FindOptions) => Match[];
  onReplaceAll: (query: string, replacement: string, o: FindOptions) => void;
  onGoToMatch: (m: Match) => void;
}) {
  const [query, setQuery] = useState("");
  const [replacement, setReplacement] = useState("");
  const [showReplace, setShowReplace] = useState(false);
  const [o, setO] = useState<FindOptions>({ matchCase: false, wholeCell: false, inFormulas: false, allSheets: false });
  const [index, setIndex] = useState(-1);
  const matches = useMemo(() => (query ? onFind(query, o) : []), [query, o, onFind]);
  const go = (dir: 1 | -1) => {
    if (!matches.length) return;
    const next = (index + dir + matches.length) % matches.length;
    setIndex(next);
    onGoToMatch(matches[next]!);
  };
  const toggle = (k: keyof FindOptions, label: string) => (
    <label className="flex items-center gap-1.5 text-xs">
      <Switch checked={o[k]} onCheckedChange={(v) => (setO((x) => ({ ...x, [k]: v })), setIndex(-1))} aria-label={label} /> {label}
    </label>
  );
  return (
    <section aria-label="Find and replace" className="flex flex-wrap items-center gap-2 border-b border-border bg-surface-sunken/60 px-3 py-2">
      <Input
        aria-label="Find"
        placeholder="Find"
        autoFocus
        value={query}
        onChange={(e) => (setQuery(e.target.value), setIndex(-1))}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            go(e.shiftKey ? -1 : 1);
          }
          if (e.key === "Escape") onClose();
        }}
        className="h-8 w-44"
      />
      <span className="min-w-20 text-xs text-muted-foreground tabular-nums" role="status" aria-live="polite">
        {query ? (matches.length ? `${index >= 0 ? index + 1 : 0} of ${matches.length.toLocaleString()}${matches.length >= 10_000 ? "+" : ""}` : "No matches") : ""}
      </span>
      <Button size="icon-sm" variant="subtle" aria-label="Previous match" onClick={() => go(-1)} disabled={!matches.length}>
        <ChevronUp />
      </Button>
      <Button size="icon-sm" variant="subtle" aria-label="Next match" onClick={() => go(1)} disabled={!matches.length}>
        <ChevronDown />
      </Button>
      <Button size="sm" variant="ghost" aria-expanded={showReplace} onClick={() => setShowReplace((v) => !v)}>
        Replace…
      </Button>
      {showReplace && (
        <>
          <Input aria-label="Replace with" placeholder="Replace with" value={replacement} onChange={(e) => setReplacement(e.target.value)} className="h-8 w-44" />
          <Button size="sm" variant="secondary" disabled={!query} onClick={() => onReplaceAll(query, replacement, o)}>
            Replace all
          </Button>
        </>
      )}
      <div className="flex flex-wrap items-center gap-3">
        {toggle("matchCase", "Match case")}
        {toggle("wholeCell", "Whole cell")}
        {toggle("inFormulas", "Search formulas")}
        {toggle("allSheets", "All sheets")}
      </div>
      <Button size="icon-sm" variant="subtle" aria-label="Close find" onClick={onClose} className="ml-auto">
        <X />
      </Button>
    </section>
  );
}

/* --------------------------------- Go to --------------------------------- */

export function GoToDialog({ open, onOpenChange, onGo }: { open: boolean; onOpenChange: (o: boolean) => void; onGo: (text: string) => string | null }) {
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const problem = onGo(text);
            if (problem) setError(problem);
            else {
              setText("");
              setError(null);
              onOpenChange(false);
            }
          }}
        >
          <DialogHeader>
            <DialogTitle>Go to cell</DialogTitle>
            <DialogDescription>For example B12, C3:D9 or &apos;Q1 Sales&apos;!A1</DialogDescription>
          </DialogHeader>
          <DialogBody>
            <label className="text-[13px] font-medium" htmlFor="goto-input">
              Cell or range
            </label>
            <Input id="goto-input" autoFocus value={text} onChange={(e) => setText(e.target.value)} aria-invalid={Boolean(error) || undefined} aria-describedby={error ? "goto-error" : undefined} className="mt-1.5 font-mono" />
            {error && (
              <p id="goto-error" role="alert" className="mt-2 text-xs text-destructive">
                {error}
              </p>
            )}
          </DialogBody>
          <DialogFooter>
            <Button variant="secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={!text.trim()}>
              Go
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* --------------------------------- Filter --------------------------------- */

export function FilterDialog({
  col,
  values,
  truncated,
  current,
  onApply,
  onClose,
}: {
  col: number;
  values: string[];
  truncated: boolean;
  current: FilterRule | undefined;
  onApply: (rule: FilterRule | null) => void;
  onClose: () => void;
}) {
  const [mode, setMode] = useState<"values" | "blank" | "nonblank" | "type">(current?.kind ?? "values");
  const [checked, setChecked] = useState<Set<string>>(new Set(current?.kind === "values" ? current.values : values));
  const [type, setType] = useState<"number" | "text" | "boolean" | "date">(current?.kind === "type" ? current.type : "number");
  const [search, setSearch] = useState("");
  const shown = values.filter((v) => v.toLowerCase().includes(search.toLowerCase()));
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Filter column {colName(col)}</DialogTitle>
          <DialogDescription>Show only rows that match. Hidden rows are kept, not deleted.</DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-3">
          <label className="block text-[13px] font-medium" htmlFor="filter-mode">
            Show rows where the value
          </label>
          <NativeSelect id="filter-mode" value={mode} onChange={(e) => setMode(e.target.value as typeof mode)}>
            <option value="values">is one of the selected values</option>
            <option value="nonblank">is not blank</option>
            <option value="blank">is blank</option>
            <option value="type">is of a type</option>
          </NativeSelect>
          {mode === "type" && (
            <NativeSelect aria-label="Value type" value={type} onChange={(e) => setType(e.target.value as typeof type)}>
              <option value="number">Number</option>
              <option value="text">Text</option>
              <option value="date">Date</option>
              <option value="boolean">TRUE/FALSE</option>
            </NativeSelect>
          )}
          {mode === "values" && (
            <>
              <Input aria-label="Search values" placeholder="Search values" value={search} onChange={(e) => setSearch(e.target.value)} className="h-8" />
              <div className="flex gap-2 text-xs">
                <Button size="xs" variant="subtle" onClick={() => setChecked(new Set(values))}>
                  Select all
                </Button>
                <Button size="xs" variant="subtle" onClick={() => setChecked(new Set())}>
                  Clear
                </Button>
              </div>
              <fieldset className="scrollbar-thin max-h-56 space-y-1 overflow-auto rounded-md border border-border p-2">
                <legend className="sr-only">Values to show</legend>
                {shown.map((v) => (
                  <label key={v} className="flex items-center gap-2 text-[13px]">
                    <input
                      type="checkbox"
                      checked={checked.has(v)}
                      onChange={(e) =>
                        setChecked((s) => {
                          const n = new Set(s);
                          if (e.target.checked) n.add(v);
                          else n.delete(v);
                          return n;
                        })
                      }
                    />
                    <span className="truncate">{v === "" ? "(Blanks)" : v}</span>
                  </label>
                ))}
                {!shown.length && <p className="text-xs text-muted-foreground">No values match.</p>}
              </fieldset>
              {truncated && <p className="text-xs text-muted-foreground">Showing the first 1,000 distinct values.</p>}
            </>
          )}
        </DialogBody>
        <DialogFooter>
          <Button variant="ghost" onClick={() => onApply(null)}>
            Clear filter
          </Button>
          <Button
            variant="primary"
            onClick={() => onApply(mode === "values" ? { kind: "values", values: [...checked] } : mode === "type" ? { kind: "type", type } : { kind: mode })}
          >
            Apply
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* --------------------------------- Charts --------------------------------- */

export function ChartDialog({ initial, onSave, onClose }: { initial: Omit<Chart, "id"> & { id?: string }; onSave: (c: Omit<Chart, "id"> & { id?: string }) => void; onClose: () => void }) {
  const [c, setC] = useState(initial);
  const valid = parseRange(c.range);
  const size = valid ? { rows: valid.r1 - valid.r0 + 1, cols: valid.c1 - valid.c0 + 1 } : null;
  const problem = !valid ? "Enter a range such as A1:B12." : size!.cols < 2 ? "Select at least two columns: labels, then values." : size!.rows < 2 ? "Select at least two rows." : null;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!problem) onSave(c);
          }}
        >
          <DialogHeader>
            <DialogTitle>{initial.id ? "Edit chart" : "Chart from selection"}</DialogTitle>
            <DialogDescription>The first column gives the labels and the second the values. A first row of text is used as the header.</DialogDescription>
          </DialogHeader>
          <DialogBody className="space-y-3">
            <label className="block text-[13px] font-medium" htmlFor="chart-title">
              Title
            </label>
            <Input id="chart-title" value={c.title} onChange={(e) => setC({ ...c, title: e.target.value.slice(0, 200) })} />
            <label className="block text-[13px] font-medium" htmlFor="chart-type">
              Type
            </label>
            <NativeSelect id="chart-type" value={c.type} onChange={(e) => setC({ ...c, type: e.target.value as Chart["type"] })}>
              <option value="column">Column</option>
              <option value="bar">Bar</option>
              <option value="line">Line</option>
              <option value="donut">Donut (parts of a whole)</option>
            </NativeSelect>
            <label className="block text-[13px] font-medium" htmlFor="chart-range">
              Data range
            </label>
            <Input id="chart-range" value={c.range} onChange={(e) => setC({ ...c, range: e.target.value.toUpperCase() })} className="font-mono" aria-invalid={Boolean(problem) || undefined} aria-describedby="chart-range-help" />
            <p id="chart-range-help" className={problem ? "text-xs text-destructive" : "text-xs text-muted-foreground"} role={problem ? "alert" : undefined}>
              {problem ?? `${size!.rows} rows × ${size!.cols} columns. Charts update when the data changes.`}
            </p>
          </DialogBody>
          <DialogFooter>
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={Boolean(problem)}>
              {initial.id ? "Save chart" : "Add chart"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ---------------------------------- PDF ---------------------------------- */

export function PdfDialog({ sheets, active, onExport, onClose, busy }: { sheets: string[]; active: number; onExport: (sheets: number[], o: SheetPdfOptions) => void; onClose: () => void; busy: boolean }) {
  const [o, setO] = useState<SheetPdfOptions>(DEFAULT_SHEET_PDF);
  const [chosen, setChosen] = useState<number[]>([active]);
  const bad = !chosen.length || o.margin < 0 || o.margin > 50 || (o.scaleMode === "percent" && (o.scale < 25 || o.scale > 200));
  return (
    <Dialog open onOpenChange={(v) => !v && onClose()}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>Export PDF</DialogTitle>
          <DialogDescription>Prints values as shown. Hidden columns and filtered-out rows are left out.</DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-3">
          {sheets.length > 1 && (
            <fieldset className="flex flex-wrap gap-2">
              <legend className="mb-1 text-[13px] font-medium">Sheets</legend>
              {sheets.map((name, i) => (
                <label key={i} className="flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-[13px]">
                  <input type="checkbox" checked={chosen.includes(i)} onChange={(e) => setChosen((c) => (e.target.checked ? [...c, i].sort((a, b) => a - b) : c.filter((x) => x !== i)))} />
                  {name}
                </label>
              ))}
            </fieldset>
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-[13px] font-medium">
              Page size
              <NativeSelect value={o.pageSize} onChange={(e) => setO({ ...o, pageSize: e.target.value as PageSizeId })} className="mt-1">
                <option value="a4">A4</option>
                <option value="letter">US Letter</option>
                <option value="legal">US Legal</option>
                <option value="a3">A3</option>
              </NativeSelect>
            </label>
            <label className="text-[13px] font-medium">
              Orientation
              <NativeSelect value={o.landscape ? "landscape" : "portrait"} onChange={(e) => setO({ ...o, landscape: e.target.value === "landscape" })} className="mt-1">
                <option value="portrait">Portrait</option>
                <option value="landscape">Landscape</option>
              </NativeSelect>
            </label>
            <label className="text-[13px] font-medium">
              Margins (mm)
              <Input type="number" min={0} max={50} value={o.margin} onChange={(e) => setO({ ...o, margin: Number(e.target.value) })} className="mt-1" />
            </label>
            <label className="text-[13px] font-medium">
              Scaling
              <NativeSelect value={o.scaleMode} onChange={(e) => setO({ ...o, scaleMode: e.target.value as SheetPdfOptions["scaleMode"] })} className="mt-1">
                <option value="fit-width">Fit columns to page width</option>
                <option value="percent">Custom percentage</option>
              </NativeSelect>
            </label>
            {o.scaleMode === "percent" && (
              <label className="text-[13px] font-medium">
                Scale (%)
                <Input type="number" min={25} max={200} value={o.scale} onChange={(e) => setO({ ...o, scale: Number(e.target.value) })} className="mt-1" />
              </label>
            )}
          </div>
          <div className="flex flex-wrap gap-4 text-[13px]">
            <label className="flex items-center gap-2">
              <Switch checked={o.repeatHeader} onCheckedChange={(v) => setO({ ...o, repeatHeader: v })} aria-label="Repeat first row on every page" /> Repeat first row
            </label>
            <label className="flex items-center gap-2">
              <Switch checked={o.gridlines} onCheckedChange={(v) => setO({ ...o, gridlines: v })} aria-label="Gridlines" /> Gridlines
            </label>
          </div>
          {bad && <p className="text-xs text-destructive">Choose at least one sheet, margins of 0–50 mm and a scale of 25–200%.</p>}
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button variant="primary" loading={busy} disabled={bad} onClick={() => onExport(chosen, o)}>
            Export PDF
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/* --------------------------------- Import --------------------------------- */

export function ImportPreviewDialog({
  fileName,
  sheetNames,
  cells,
  warnings,
  canAddToCurrent,
  onNewWorkbook,
  onAddSheets,
  onClose,
}: {
  fileName: string;
  sheetNames: string[];
  cells: number;
  warnings: string[];
  canAddToCurrent: boolean;
  onNewWorkbook: () => void;
  onAddSheets?: () => void;
  onClose: () => void;
}) {
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>Import “{fileName}”</DialogTitle>
          <DialogDescription>
            {sheetNames.length} sheet{sheetNames.length === 1 ? "" : "s"} ({sheetNames.slice(0, 5).join(", ")}
            {sheetNames.length > 5 ? "…" : ""}) · {cells.toLocaleString()} filled cells
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-3">
          {warnings.length > 0 && (
            <Callout tone="warning" title="Before you import">
              <ul className="list-disc space-y-1 pl-5 text-[13px]">
                {warnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            </Callout>
          )}
          {canAddToCurrent && <p className="text-[13px] text-muted-foreground">Adding to this workbook creates new sheets. Existing sheets are never overwritten; sheets with the same name get a number added.</p>}
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          {canAddToCurrent && onAddSheets && (
            <Button variant="secondary" onClick={onAddSheets}>
              Add as new sheets here
            </Button>
          )}
          <Button variant="primary" onClick={onNewWorkbook}>
            Open as new workbook
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
