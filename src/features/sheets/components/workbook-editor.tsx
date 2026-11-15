"use client";

import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent } from "react";
import { toast } from "sonner";
import { ArrowLeft, ChartColumn, ClipboardPaste, Copy, Download, FileSpreadsheet, FileText, FileUp, FolderInput, MoreHorizontal, Printer, Scissors, Trash2 } from "lucide-react";
import Link from "next/link";
import { SaveStatus } from "@/components/common/save-status";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { ContextMenu, ContextMenuContent, ContextMenuItem, ContextMenuSeparator, ContextMenuTrigger } from "@/components/ui/context-menu";
import { Callout } from "@/components/ui/display";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/menu";
import { buildBackup } from "@/features/documents/services/library";
import { useAutosave } from "@/hooks/use-autosave";
import { useHistory } from "@/hooks/use-history";
import { useStorageStatus } from "@/hooks/use-repository";
import { downloadBlob, downloadJson, downloadText, pickFiles, safeFilename } from "@/lib/export/download";
import { describeStorageError } from "@/lib/storage/errors";
import { formatBytes } from "@/lib/utils";
import { colName, normalizeRange, parseRange, rangeName, type CellAddress, type Range } from "../domain/address";
import { Engine } from "../domain/formula/evaluate";
import { countCells, getCell, isEmptyCell, SHEET_LIMITS, styleOf, usedRange, type Chart, type FilterRule, type Style, type Workbook } from "../domain/model";
import { appendSheets } from "../domain/merge";
import * as ops from "../domain/ops";
import { displayValue, editText, isError, valueText } from "../domain/values";
import { estimateWorkbookBytes, workbookRepository, type WorkbookDocument } from "../schemas/workbook";
import { ChartsPanel } from "./charts-panel";
import { ChartDialog, FilterDialog, FindBar, GoToDialog, ImportPreviewDialog, PdfDialog } from "./dialogs";
import { Grid, selectionRange, type EditingState, type Selection } from "./grid";
import { autoFitWidth, describeRange, fitWrappedRows, rangeToTsv } from "./layout-helpers";
import { SheetTabs } from "./sheet-tabs";
import { Toolbar } from "./toolbar";

const START: Selection = { anchor: { row: 0, col: 0 }, focus: { row: 0, col: 0 } };
const XLSX_MIME = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";

interface ClipRef {
  clip: ops.Clip;
  text: string;
  cut: boolean;
  sheet: number;
  sheetId: string;
  range: Range;
}

type Pending = { kind: "import"; result: import("../domain/io").ImportResult; fileName: string } | { kind: "pdf" } | { kind: "chart"; chart: Omit<Chart, "id"> & { id?: string } } | { kind: "filter"; col: number } | { kind: "width"; cols: number[]; width: number } | null;

export function WorkbookEditor({ doc }: { doc: WorkbookDocument }) {
  const router = useRouter();
  const confirm = useConfirm();
  const storage = useStorageStatus();
  const history = useHistory<Workbook>(doc.workbook, { limit: 100 });
  const wb = history.value;
  const [title, setTitle] = useState(doc.title);
  const [activeRaw, setActive] = useState(Math.min(doc.workbook.activeSheet, doc.workbook.sheets.length - 1));
  const s = Math.min(activeRaw, wb.sheets.length - 1);
  const sheet = wb.sheets[s]!;
  const [selections, setSelections] = useState<Record<string, Selection>>({});
  const selection = selections[sheet.id] ?? START;
  const [editing, setEditing] = useState<(EditingState & { fromBar?: boolean }) | null>(null);
  const [editError, setEditError] = useState<string | null>(null);
  const [cutRange, setCutRange] = useState<{ sheetId: string; range: Range } | null>(null);
  const [findOpen, setFindOpen] = useState(false);
  const [gotoOpen, setGotoOpen] = useState(false);
  const [chartsOpen, setChartsOpen] = useState(sheet.charts.length > 0);
  const [pending, setPending] = useState<Pending>(null);
  const [busy, setBusy] = useState(false);
  const [focusKey, setFocusKey] = useState(0);
  const [announcement, setAnnouncement] = useState("");
  const clipRef = useRef<ClipRef | null>(null);
  const [hasClip, setHasClip] = useState(false);
  const gridId = "atlas-sheet-grid";

  const engine = useMemo(() => new Engine(wb), [wb]);
  const hiddenRows = useMemo(() => ops.filteredRows(wb, s, engine), [wb, s, engine]);
  const sel = selectionRange(selection);
  const active = selection.focus;
  const activeCell = getCell(sheet, active.row, active.col);
  const activeStyle = styleOf(wb, activeCell);

  /* -------------------------------- Persistence -------------------------------- */
  const payload = useMemo<WorkbookDocument>(() => ({ ...doc, title: title.trim() || "Untitled workbook", workbook: { ...wb, activeSheet: s } }), [doc, title, wb, s]);
  const save = useCallback((d: WorkbookDocument) => workbookRepository.save(d), []);
  const status = useAutosave(payload, save, { delay: 900 });

  const say = (text: string) => setAnnouncement(text);
  const refocus = () => setFocusKey((k) => k + 1);

  /** Applies an operation result as one undo step. */
  const apply = useCallback(
    (res: ops.OpResult, message?: string) => {
      if (!res.wb) {
        toast.error(res.error);
        say(res.error);
        return false;
      }
      history.set(res.wb);
      if (res.note) toast.info(res.note);
      if (message) say(message);
      return true;
    },
    [history],
  );
  const set = useCallback((next: Workbook, message?: string) => apply({ wb: next }, message), [apply]);

  const setSelection = useCallback(
    (next: Selection) => {
      const clamp = (a: CellAddress): CellAddress => ({ row: Math.max(0, Math.min(sheet.rowCount - 1, a.row)), col: Math.max(0, Math.min(sheet.colCount - 1, a.col)) });
      setSelections((m) => ({ ...m, [sheet.id]: { anchor: clamp(next.anchor), focus: clamp(next.focus) } }));
    },
    [sheet.id, sheet.rowCount, sheet.colCount],
  );

  /* --------------------------------- Editing --------------------------------- */
  const startEdit = (row: number, col: number, mode: "enter" | "edit", draft?: string) => {
    const cell = getCell(sheet, row, col);
    setEditError(null);
    setEditing({ row, col, mode, draft: draft ?? editText(cell, styleOf(wb, cell)) });
  };

  const move = useCallback(
    (dir: "down" | "up" | "right" | "left" | "none", from: CellAddress = selection.focus) => {
      if (dir === "none") return;
      const hiddenCols = new Set(sheet.hiddenCols);
      let { row, col } = from;
      const dr = dir === "down" ? 1 : dir === "up" ? -1 : 0;
      const dc = dir === "right" ? 1 : dir === "left" ? -1 : 0;
      do {
        row += dr;
        col += dc;
      } while ((dr && hiddenRows.has(row)) || (dc && hiddenCols.has(col)));
      if (row < 0 || col < 0 || row >= sheet.rowCount || col >= sheet.colCount) return;
      setSelection({ anchor: { row, col }, focus: { row, col } });
    },
    [selection.focus, sheet, hiddenRows, setSelection],
  );

  const commit = (dir: "down" | "up" | "right" | "left" | "none") => {
    if (!editing) return;
    const { row, col, draft } = editing;
    const cell = getCell(sheet, row, col);
    if (draft !== editText(cell, styleOf(wb, cell))) {
      const res = ops.setCellInput(wb, s, row, col, draft);
      if (!res.wb) {
        setEditError(res.error);
        say(res.error);
        return;
      }
      const grown = styleOf(res.wb, getCell(res.wb.sheets[s]!, row, col)).wrap ? fitWrappedRows(res.wb, s, [row], new Engine(res.wb)) : res.wb;
      history.set(grown);
    }
    setEditing(null);
    setEditError(null);
    move(dir, { row, col });
    refocus();
  };

  const cancelEdit = () => {
    setEditing(null);
    setEditError(null);
    refocus();
  };

  /* ------------------------------ Selection helpers ------------------------------ */
  const isWholeSheet = sel.r0 === 0 && sel.c0 === 0 && sel.r1 === sheet.rowCount - 1 && sel.c1 === sheet.colCount - 1;

  /** Data block for sort/filter/chart when only one cell is selected: the used range. */
  const dataRange = (): Range | null => {
    if (sel.r1 > sel.r0) return sel;
    return usedRange(sheet);
  };

  /* -------------------------------- Clipboard -------------------------------- */
  const copy = useCallback(
    (cut: boolean) => {
      const range = sel;
      if ((range.r1 - range.r0 + 1) * (range.c1 - range.c0 + 1) > 200_000) {
        toast.error("Copy at most 200,000 cells at a time.");
        return null;
      }
      const text = rangeToTsv(wb, s, range, engine, hiddenRows);
      clipRef.current = { clip: ops.copyRange(wb, s, range), text, cut, sheet: s, sheetId: sheet.id, range };
      setHasClip(true);
      setCutRange(cut ? { sheetId: sheet.id, range } : null);
      say(`${cut ? "Cut" : "Copied"} ${describeRange(range)}`);
      return text;
    },
    [sel, wb, s, engine, hiddenRows, sheet.id],
  );

  const pasteText = useCallback(
    (text: string, valuesOnly = false) => {
      const at = { row: sel.r0, col: sel.c0 };
      const internal = clipRef.current;
      const norm = (t: string) => t.replace(/\r\n?/g, "\n").replace(/\n$/, "");
      if (internal && norm(internal.text) === norm(text)) {
        const sourceSheet = wb.sheets.findIndex((x) => x.id === internal.sheetId);
        let res = ops.pasteClip(wb, s, at.row, at.col, internal.clip, { valuesOnly, engine, sourceSheet: sourceSheet >= 0 ? sourceSheet : undefined });
        if (res.wb && internal.cut && sourceSheet >= 0) {
          // Move: clear the source cells that were not pasted over.
          const pasted: Range = { r0: at.row, c0: at.col, r1: at.row + internal.range.r1 - internal.range.r0, c1: at.col + internal.range.c1 - internal.range.c0 };
          let next = res.wb;
          for (let r = internal.range.r0; r <= internal.range.r1; r++)
            for (let c = internal.range.c0; c <= internal.range.c1; c++) {
              if (sourceSheet === s && r >= pasted.r0 && r <= pasted.r1 && c >= pasted.c0 && c <= pasted.c1) continue;
              next = ops.clearRange(next, sourceSheet, { r0: r, c0: c, r1: r, c1: c }, "all");
            }
          res = { wb: next };
          clipRef.current = null;
          setCutRange(null);
        }
        if (apply(res, "Pasted")) setSelection({ anchor: at, focus: { row: at.row + internal.range.r1 - internal.range.r0, col: at.col + internal.range.c1 - internal.range.c0 } });
        return;
      }
      const rows = ops.parseTsv(text);
      const single = rows.length === 1 && rows[0]!.length === 1;
      const cells = (sel.r1 - sel.r0 + 1) * (sel.c1 - sel.c0 + 1);
      // One value pasted into a selection fills the whole selection, like spreadsheets.
      const data = single && cells > 1 && cells <= 10_000 ? Array.from({ length: sel.r1 - sel.r0 + 1 }, () => Array.from({ length: sel.c1 - sel.c0 + 1 }, () => rows[0]![0]!)) : rows;
      const res = ops.pasteText(wb, s, at.row, at.col, data);
      if (apply(res, `Pasted ${data.length} row${data.length === 1 ? "" : "s"}`)) setSelection({ anchor: at, focus: { row: at.row + data.length - 1, col: at.col + Math.max(...data.map((r) => r.length)) - 1 } });
    },
    [sel, wb, s, engine, apply, setSelection],
  );

  useEffect(() => {
    const owns = () => {
      const el = document.activeElement;
      return el?.id === gridId;
    };
    const onCopy = (e: ClipboardEvent) => {
      if (!owns()) return;
      const text = copy(e.type === "cut");
      if (text === null) return;
      e.preventDefault();
      e.clipboardData?.setData("text/plain", text);
    };
    const onPaste = (e: ClipboardEvent) => {
      if (!owns()) return;
      e.preventDefault();
      const text = e.clipboardData?.getData("text/plain") ?? "";
      if (text) pasteText(text);
    };
    document.addEventListener("copy", onCopy);
    document.addEventListener("cut", onCopy);
    document.addEventListener("paste", onPaste);
    return () => {
      document.removeEventListener("copy", onCopy);
      document.removeEventListener("cut", onCopy);
      document.removeEventListener("paste", onPaste);
    };
  }, [copy, pasteText]);

  const menuCopy = async (cut: boolean) => {
    const text = copy(cut);
    if (text === null) return;
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      /* The internal clipboard still works for pasting inside Toolnest. */
    }
    refocus();
  };
  const menuPaste = async (valuesOnly = false) => {
    let text: string | null = null;
    try {
      text = await navigator.clipboard.readText();
    } catch {
      text = clipRef.current?.text ?? null;
      if (!text) {
        toast.info("Your browser blocked reading the clipboard. Press Ctrl+V (⌘V on Mac) to paste.");
        return;
      }
    }
    if (text) pasteText(text, valuesOnly);
    refocus();
  };

  /* --------------------------------- Actions --------------------------------- */
  const applyStyle = (patch: Partial<Style>) => {
    const range = isWholeSheet ? (usedRange(sheet) ?? sel) : sel;
    const res = ops.applyStyle(wb, s, range, patch);
    if (!res.wb) return void toast.error(res.error);
    let next = res.wb;
    if (patch.wrap !== undefined) {
      const rows = Array.from({ length: Math.min(2000, range.r1 - range.r0 + 1) }, (_, i) => range.r0 + i);
      next = patch.wrap ? fitWrappedRows(next, s, rows, new Engine(next)) : ops.setRowHeight(next, s, [], 24);
    }
    set(next);
    refocus();
  };

  const insertRows = (where: "above" | "below") => apply(ops.insertRows(wb, s, where === "above" ? sel.r0 : sel.r1 + 1, sel.r1 - sel.r0 + 1), "Rows inserted");
  const insertCols = (where: "left" | "right") => apply(ops.insertCols(wb, s, where === "left" ? sel.c0 : sel.c1 + 1, sel.c1 - sel.c0 + 1), "Columns inserted");
  const deleteRows = async () => {
    const n = sel.r1 - sel.r0 + 1;
    if (n > 1 && !(await confirm({ title: `Delete ${n.toLocaleString()} rows?`, description: "Formulas that refer to them will show #REF!. You can undo this.", confirmLabel: "Delete rows", tone: "destructive" }))) return;
    if (apply(ops.deleteRows(wb, s, sel.r0, n), `${n} row${n === 1 ? "" : "s"} deleted`)) setSelection({ anchor: { row: sel.r0, col: sel.c0 }, focus: { row: sel.r0, col: sel.c0 } });
    refocus();
  };
  const deleteCols = async () => {
    const n = sel.c1 - sel.c0 + 1;
    if (n > 1 && !(await confirm({ title: `Delete ${n} columns?`, description: "Formulas that refer to them will show #REF!. You can undo this.", confirmLabel: "Delete columns", tone: "destructive" }))) return;
    if (apply(ops.deleteCols(wb, s, sel.c0, n), `${n} column${n === 1 ? "" : "s"} deleted`)) setSelection({ anchor: { row: sel.r0, col: sel.c0 }, focus: { row: sel.r0, col: sel.c0 } });
    refocus();
  };

  const sort = (ascending: boolean) => {
    const f = sheet.filter;
    let range: Range | null;
    let header: boolean;
    if (f && active.row >= f.range.r0 && active.row <= f.range.r1 && active.col >= f.range.c0 && active.col <= f.range.c1) {
      range = f.range;
      header = true;
    } else if (sel.r1 > sel.r0) {
      range = sel;
      header = false;
    } else {
      range = usedRange(sheet);
      if (!range) return void toast.info("There is nothing to sort yet.");
      // A first row of text over data is treated as a header and kept in place.
      const first = Array.from({ length: range.c1 - range.c0 + 1 }, (_, i) => engine.value(s, range!.r0, range!.c0 + i));
      const second = Array.from({ length: range.c1 - range.c0 + 1 }, (_, i) => engine.value(s, range!.r0 + 1, range!.c0 + i));
      header = first.every((v) => typeof v === "string" && v !== "") && second.some((v) => typeof v !== "string");
    }
    set(ops.sortRange(wb, s, range, active.col, ascending, header, engine), `Sorted ${describeRange(header ? { ...range, r0: range.r0 + 1 } : range)} by column ${colName(active.col)} ${ascending ? "A to Z" : "Z to A"}${header ? " (header row kept)" : ""}`);
    toast.success(`Sorted by column ${colName(active.col)}${header ? " · header row kept" : ""}`);
    refocus();
  };

  const toggleFilter = () => {
    if (sheet.filter) {
      set(ops.setFilter(wb, s, null), "Filter removed");
      return refocus();
    }
    const range = dataRange();
    if (!range || range.r1 <= range.r0) return void toast.info("Select a table with a header row and data first.");
    set(ops.setFilter(wb, s, range), `Filter added to ${describeRange(range)}. Use the ▾ buttons in the column headers.`);
    toast.success("Filter added. Use the ▾ buttons in the header row.");
    refocus();
  };

  const fill = (dir: "down" | "right") => {
    const res = dir === "down" ? ops.fillDown(wb, s, sel) : ops.fillRight(wb, s, sel);
    apply(res, dir === "down" ? "Filled down" : "Filled right");
  };

  const openChart = () => {
    const range = dataRange();
    if (!range) return void toast.info("Select a label column and a number column first.");
    const header = engine.value(s, range.r0, range.c0 + 1);
    setPending({ kind: "chart", chart: { type: "column", range: rangeName({ ...range, c1: Math.min(range.c1, range.c0 + 1) }), title: typeof header === "string" ? header : "" } });
  };

  const undo = () => {
    history.undo();
    say("Undone");
  };
  const redo = () => {
    history.redo();
    say("Redone");
  };

  /* --------------------------------- Keyboard --------------------------------- */
  const jump = (dr: number, dc: number, from: CellAddress): CellAddress => {
    const filled = (r: number, c: number) => !isEmptyCell(getCell(sheet, r, c));
    const inside = (r: number, c: number) => r >= 0 && c >= 0 && r < sheet.rowCount && c < sheet.colCount;
    let { row, col } = from;
    if (!inside(row + dr, col + dc)) return from;
    if (filled(row, col) && filled(row + dr, col + dc)) {
      while (inside(row + dr, col + dc) && filled(row + dr, col + dc)) {
        row += dr;
        col += dc;
      }
    } else {
      row += dr;
      col += dc;
      while (inside(row + dr, col + dc) && !filled(row, col)) {
        row += dr;
        col += dc;
      }
    }
    return { row, col };
  };

  const onGridKey = (e: KeyboardEvent<HTMLDivElement>) => {
    if (editing || e.target !== e.currentTarget) return;
    const mod = e.ctrlKey || e.metaKey;
    const k = e.key;
    const extend = e.shiftKey;
    const to = (focus: CellAddress) => setSelection({ anchor: extend ? selection.anchor : focus, focus });
    if (mod) {
      const lower = k.toLowerCase();
      const handled = () => e.preventDefault();
      if (lower === "z") return handled(), e.shiftKey ? redo() : undo();
      if (lower === "y") return handled(), redo();
      if (lower === "b") return handled(), applyStyle({ bold: !activeStyle.bold });
      if (lower === "i") return handled(), applyStyle({ italic: !activeStyle.italic });
      if (lower === "u") return handled(), applyStyle({ underline: !activeStyle.underline });
      if (lower === "a") return handled(), setSelection({ anchor: { row: 0, col: 0 }, focus: { row: sheet.rowCount - 1, col: sheet.colCount - 1 } });
      if (lower === "d") return handled(), fill("down");
      if (lower === "r") return handled(), fill("right");
      if (lower === "f" || lower === "h") return handled(), setFindOpen(true);
      if (lower === "g") return handled(), setGotoOpen(true);
      if (lower === "s") return handled(), void status.flush();
      if (k === "Home") return handled(), to({ row: 0, col: 0 });
      if (k === "End") {
        const u = usedRange(sheet);
        return handled(), to(u ? { row: u.r1, col: u.c1 } : { row: 0, col: 0 });
      }
      const arrows: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
      if (arrows[k]) return handled(), to(jump(arrows[k]![0], arrows[k]![1], selection.focus));
      return; // Ctrl+C / Ctrl+X / Ctrl+V reach the clipboard events.
    }
    const step = (dr: number, dc: number) => {
      const hiddenCols = new Set(sheet.hiddenCols);
      let { row, col } = selection.focus;
      do {
        row += dr;
        col += dc;
      } while ((dr && hiddenRows.has(row)) || (dc && hiddenCols.has(col)));
      if (row < 0 || col < 0 || row >= sheet.rowCount || col >= sheet.colCount) return;
      to({ row, col });
    };
    switch (k) {
      case "ArrowUp":
        return e.preventDefault(), step(-1, 0);
      case "ArrowDown":
        return e.preventDefault(), step(1, 0);
      case "ArrowLeft":
        return e.preventDefault(), step(0, -1);
      case "ArrowRight":
        return e.preventDefault(), step(0, 1);
      case "Tab":
        e.preventDefault();
        return move(e.shiftKey ? "left" : "right");
      case "Enter":
        e.preventDefault();
        return move(e.shiftKey ? "up" : "down");
      case "Home":
        return e.preventDefault(), to({ row: selection.focus.row, col: 0 });
      case "PageDown":
        return e.preventDefault(), to({ row: Math.min(sheet.rowCount - 1, selection.focus.row + 20), col: selection.focus.col });
      case "PageUp":
        return e.preventDefault(), to({ row: Math.max(0, selection.focus.row - 20), col: selection.focus.col });
      case "F2":
        return e.preventDefault(), startEdit(active.row, active.col, "edit");
      case "F5":
        return e.preventDefault(), setGotoOpen(true);
      case "Delete":
      case "Backspace":
        e.preventDefault();
        return set(ops.clearRange(wb, s, isWholeSheet ? (usedRange(sheet) ?? sel) : sel, "contents"), `Cleared ${describeRange(sel)}`);
      case "Escape":
        setCutRange(null);
        clipRef.current = clipRef.current?.cut ? null : clipRef.current;
        return;
    }
    if (k.length === 1 && !e.altKey) {
      e.preventDefault();
      startEdit(active.row, active.col, "enter", k);
    } else if (k === "Process" || e.nativeEvent.isComposing) {
      // IME input (Chinese, Japanese…): open the editor so the composition continues there.
      startEdit(active.row, active.col, "enter", "");
    }
  };

  /* ---------------------------------- Sheets ---------------------------------- */
  const activate = (i: number) => {
    if (editing) commit("none");
    setActive(i);
    setCutRange((c) => c);
    refocus();
  };
  const deleteSheetAt = async (i: number) => {
    const name = wb.sheets[i]!.name;
    const cells = Object.values(wb.sheets[i]!.cells).reduce((n, r) => n + Object.keys(r).length, 0);
    const ok = await confirm({ title: `Delete sheet “${name}”?`, description: `${cells ? `It has ${cells.toLocaleString()} filled cells. ` : ""}Formulas on other sheets that use it will show #REF!. You can undo this with Ctrl+Z.`, confirmLabel: "Delete sheet", tone: "destructive" });
    if (!ok) return;
    if (apply(ops.deleteSheet(wb, i), `Sheet ${name} deleted`)) setActive(Math.max(0, Math.min(i, wb.sheets.length - 2)));
  };

  /* ------------------------------- Import/export ------------------------------- */
  const startImport = async () => {
    const [file] = await pickFiles(".csv,.tsv,.txt,.xlsx,.xlsm,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
    if (!file) return;
    setBusy(true);
    try {
      const { importFile } = await import("../domain/io");
      const result = await importFile({ name: file.name, bytes: new Uint8Array(await file.arrayBuffer()) });
      setPending({ kind: "import", result, fileName: file.name });
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "The file could not be imported.");
    } finally {
      setBusy(false);
    }
  };

  const exportAs = async (kind: "xlsx" | "csv" | "backup") => {
    setBusy(true);
    try {
      const name = safeFilename(title, "workbook");
      if (kind === "xlsx") {
        const { exportXlsx, XLSX_EXPORT_LIMITS } = await import("../domain/io");
        const bytes = await exportXlsx(wb, engine);
        downloadBlob(new Blob([bytes.slice().buffer], { type: XLSX_MIME }), `${name}.xlsx`);
        toast.info(XLSX_EXPORT_LIMITS, { duration: 8000 });
      } else if (kind === "csv") {
        const { exportCsv } = await import("../domain/io");
        downloadText(exportCsv(wb, s, engine), `${name}-${safeFilename(sheet.name, "sheet")}`, "csv");
        toast.info(`Exported sheet “${sheet.name}” as CSV (values only). Text starting with = + - @ gets an apostrophe so spreadsheet apps don't run it.`, { duration: 8000 });
      } else {
        downloadJson(await buildBackup({ workbooks: [payload] }), `${name}.toolnest-workbook`);
      }
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Export failed.");
    } finally {
      setBusy(false);
    }
  };

  const exportPdf = async (sheets: number[], options: import("@/features/convert/domain/sheets").SheetPdfOptions) => {
    setBusy(true);
    try {
      const { exportPdf: run } = await import("../domain/io");
      const res = await run(wb, sheets, options, engine);
      downloadBlob(new Blob([res.bytes.slice().buffer], { type: "application/pdf" }), `${safeFilename(title, "workbook")}.pdf`);
      toast.success(`Created a ${res.pageCount}-page PDF.`);
      for (const w of res.warnings) toast.info(w, { duration: 8000 });
      setPending(null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "The PDF could not be created.");
    } finally {
      setBusy(false);
    }
  };

  const deleteWorkbook = async () => {
    if (!(await confirm({ title: `Delete “${title}”?`, description: "This permanently removes the workbook from this browser. Export it first if you may need it.", confirmLabel: "Delete workbook", tone: "destructive" }))) return;
    try {
      await workbookRepository.delete(doc.id);
      router.push("/sheets/");
    } catch (e) {
      toast.error(describeStorageError(e));
    }
  };

  const duplicateWorkbook = async () => {
    try {
      await status.flush();
      const copy = await workbookRepository.duplicate(doc.id);
      router.push(`/sheets/?id=${encodeURIComponent(copy.id)}`);
    } catch (e) {
      toast.error(describeStorageError(e));
    }
  };

  /* -------------------------------- Status bar -------------------------------- */
  const stats = useMemo(() => {
    const total = (sel.r1 - sel.r0 + 1) * (sel.c1 - sel.c0 + 1);
    if (total === 1 || total > 200_000) return null;
    let count = 0;
    let nums = 0;
    let sum = 0;
    const hiddenCols = new Set(sheet.hiddenCols);
    for (const rk of Object.keys(sheet.cells)) {
      const r = Number(rk);
      if (r < sel.r0 || r > sel.r1 || hiddenRows.has(r)) continue;
      for (const ck of Object.keys(sheet.cells[rk]!)) {
        const c = Number(ck);
        if (c < sel.c0 || c > sel.c1 || hiddenCols.has(c)) continue;
        const v = engine.value(s, r, c);
        if (v === null || v === "") continue;
        count++;
        if (typeof v === "number") {
          nums++;
          sum += v;
        }
      }
    }
    return { count, nums, sum };
  }, [sel, sheet, engine, s, hiddenRows]);

  const cells = useMemo(() => countCells(wb), [wb]);
  const bytes = useMemo(() => estimateWorkbookBytes(wb), [wb]);

  /* --------------------------------- Menus --------------------------------- */
  const cellMenu = (
    <ContextMenuContent>
      <ContextMenuItem onSelect={() => void menuCopy(true)} shortcut="Ctrl+X">
        <Scissors /> Cut
      </ContextMenuItem>
      <ContextMenuItem onSelect={() => void menuCopy(false)} shortcut="Ctrl+C">
        <Copy /> Copy
      </ContextMenuItem>
      <ContextMenuItem onSelect={() => void menuPaste(false)} shortcut="Ctrl+V">
        <ClipboardPaste /> Paste
      </ContextMenuItem>
      <ContextMenuItem onSelect={() => void menuPaste(true)} disabled={!hasClip}>
        <ClipboardPaste /> Paste values only
      </ContextMenuItem>
      <ContextMenuSeparator />
      <ContextMenuItem onSelect={() => insertRows("above")}>Insert row above</ContextMenuItem>
      <ContextMenuItem onSelect={() => insertRows("below")}>Insert row below</ContextMenuItem>
      <ContextMenuItem onSelect={() => insertCols("left")}>Insert column left</ContextMenuItem>
      <ContextMenuItem onSelect={() => insertCols("right")}>Insert column right</ContextMenuItem>
      <ContextMenuItem destructive onSelect={() => void deleteRows()}>
        Delete row{sel.r1 > sel.r0 ? "s" : ""}
      </ContextMenuItem>
      <ContextMenuItem destructive onSelect={() => void deleteCols()}>
        Delete column{sel.c1 > sel.c0 ? "s" : ""}
      </ContextMenuItem>
      <ContextMenuSeparator />
      <ContextMenuItem onSelect={() => set(ops.clearRange(wb, s, sel, "contents"), "Contents cleared")} shortcut="Del">
        Clear contents
      </ContextMenuItem>
      <ContextMenuItem onSelect={() => set(ops.clearRange(wb, s, sel, "formats"), "Formatting cleared")}>Clear formatting</ContextMenuItem>
      <ContextMenuItem onSelect={() => fill("down")} shortcut="Ctrl+D" disabled={sel.r1 === sel.r0}>
        Fill down
      </ContextMenuItem>
      <ContextMenuSeparator />
      <ContextMenuItem onSelect={() => sort(true)}>Sort A to Z</ContextMenuItem>
      <ContextMenuItem onSelect={() => sort(false)}>Sort Z to A</ContextMenuItem>
      {sheet.filter && active.col >= sheet.filter.range.c0 && active.col <= sheet.filter.range.c1 && (
        <ContextMenuItem
          onSelect={() => {
            const v = engine.value(s, active.row, active.col);
            set(ops.setFilterRule(wb, s, active.col, { kind: "values", values: [valueText(v, activeStyle)] }), "Filtered by this value");
          }}
        >
          Filter by this value
        </ContextMenuItem>
      )}
      <ContextMenuItem onSelect={openChart}>
        <ChartColumn /> Chart from selection
      </ContextMenuItem>
    </ContextMenuContent>
  );

  const columnMenu = (col: number) => {
    const cols = col >= sel.c0 && col <= sel.c1 ? Array.from({ length: sel.c1 - sel.c0 + 1 }, (_, i) => sel.c0 + i) : [col];
    return (
      <ContextMenuContent>
        <ContextMenuItem onSelect={() => apply(ops.insertCols(wb, s, cols[0]!, cols.length), "Columns inserted")}>Insert column left</ContextMenuItem>
        <ContextMenuItem onSelect={() => apply(ops.insertCols(wb, s, cols[cols.length - 1]! + 1, cols.length), "Columns inserted")}>Insert column right</ContextMenuItem>
        <ContextMenuItem destructive onSelect={() => apply(ops.deleteCols(wb, s, cols[0]!, cols.length), "Columns deleted")}>
          Delete column{cols.length > 1 ? "s" : ""}
        </ContextMenuItem>
        <ContextMenuSeparator />
        <ContextMenuItem onSelect={() => set(ops.hideCols(wb, s, cols, true), "Columns hidden")}>Hide column{cols.length > 1 ? "s" : ""}</ContextMenuItem>
        <ContextMenuItem disabled={!sheet.hiddenCols.length} onSelect={() => set(ops.hideCols(wb, s, sheet.hiddenCols, false), "All columns shown")}>
          Unhide all columns
        </ContextMenuItem>
        <ContextMenuItem onSelect={() => setPending({ kind: "width", cols, width: sheet.colWidths[col] ?? 100 })}>Column width…</ContextMenuItem>
        <ContextMenuItem onSelect={() => set(ops.setColWidth(wb, s, cols, Math.max(...cols.map((c) => autoFitWidth(wb, s, c, engine)))), "Column width fitted")}>Fit width to contents</ContextMenuItem>
      </ContextMenuContent>
    );
  };

  const rowMenu = (row: number) => {
    const n = row >= sel.r0 && row <= sel.r1 ? sel.r1 - sel.r0 + 1 : 1;
    const start = row >= sel.r0 && row <= sel.r1 ? sel.r0 : row;
    return (
      <ContextMenuContent>
        <ContextMenuItem onSelect={() => apply(ops.insertRows(wb, s, start, n), "Rows inserted")}>Insert row above</ContextMenuItem>
        <ContextMenuItem onSelect={() => apply(ops.insertRows(wb, s, start + n, n), "Rows inserted")}>Insert row below</ContextMenuItem>
        <ContextMenuItem destructive onSelect={() => apply(ops.deleteRows(wb, s, start, n), "Rows deleted")}>
          Delete row{n > 1 ? "s" : ""}
        </ContextMenuItem>
      </ContextMenuContent>
    );
  };

  const filterCols = useMemo(() => new Set(Object.keys(sheet.filter?.rules ?? {}).map(Number)), [sheet.filter]);
  const barText = editing ? editing.draft : editText(activeCell, activeStyle);
  const activeValue = activeCell ? engine.value(s, active.row, active.col) : null;
  const tooBig = cells > 200_000;

  return (
    <div className="flex h-[calc(100dvh-var(--header-height))] min-h-0 flex-col bg-surface">
      {/* Title bar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border px-3 py-2">
        <Button asChild size="icon-sm" variant="subtle" aria-label="All workbooks">
          <Link href="/sheets/">
            <ArrowLeft />
          </Link>
        </Button>
        <FileSpreadsheet className="size-5 text-primary" aria-hidden />
        <label htmlFor="workbook-title" className="sr-only">
          Workbook name
        </label>
        <input
          id="workbook-title"
          value={title}
          maxLength={120}
          onChange={(e) => setTitle(e.target.value)}
          onBlur={() => !title.trim() && setTitle("Untitled workbook")}
          className="min-w-0 max-w-72 flex-1 rounded-md border border-transparent bg-transparent px-1.5 py-0.5 text-sm font-semibold hover:border-border focus:border-primary focus:outline-none"
        />
        <SaveStatus status={status} />
        <div className="ml-auto flex items-center gap-1">
          <Button size="sm" variant="secondary" onClick={() => void startImport()} loading={busy && !pending}>
            <FileUp aria-hidden /> <span className="hidden sm:inline">Import</span>
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="sm" variant="secondary" disabled={busy}>
                <Download aria-hidden /> <span className="hidden sm:inline">Export</span>
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onSelect={() => void exportAs("xlsx")}>
                <FileSpreadsheet /> Excel workbook (.xlsx)
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => void exportAs("csv")}>
                <FileText /> This sheet as CSV
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setPending({ kind: "pdf" })}>
                <Printer /> PDF…
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem onSelect={() => void exportAs("backup")}>
                <FolderInput /> Toolnest file (keeps all formatting)
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
          <Button size="sm" variant={chartsOpen ? "soft" : "secondary"} aria-pressed={chartsOpen} onClick={() => setChartsOpen((v) => !v)}>
            <ChartColumn aria-hidden /> <span className="hidden sm:inline">Charts{sheet.charts.length ? ` (${sheet.charts.length})` : ""}</span>
          </Button>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button size="icon-sm" variant="subtle" aria-label="Workbook options">
                <MoreHorizontal />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent>
              <DropdownMenuItem onSelect={() => void status.flush()} shortcut="Ctrl+S">
                Save now
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => void duplicateWorkbook()}>
                <Copy /> Duplicate workbook
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setGotoOpen(true)} shortcut="Ctrl+G">
                Go to cell…
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem destructive onSelect={() => void deleteWorkbook()}>
                <Trash2 /> Delete workbook
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      {storage.state === "fallback" && (
        <Callout tone="warning" className="m-2" title="Changes are kept in memory only">
          {storage.reason}
        </Callout>
      )}
      {status.state === "error" && (
        <Callout tone="destructive" className="m-2" title="Your latest changes are not saved" role="alert">
          {status.error} Your work is still here. Free up space or{" "}
          <button type="button" className="underline" onClick={() => void exportAs("backup")}>
            download a copy
          </button>
          , then{" "}
          <button type="button" className="underline" onClick={() => void status.retry()}>
            try saving again
          </button>
          .
        </Callout>
      )}
      {tooBig && (
        <Callout tone="info" className="m-2" title="Large workbook">
          {cells.toLocaleString()} filled cells (limit {SHEET_LIMITS.maxCells.toLocaleString()}). Saving and recalculating may take a moment.
        </Callout>
      )}

      <Toolbar
        style={activeStyle}
        canUndo={history.canUndo}
        canRedo={history.canRedo}
        hasFilter={Boolean(sheet.filter)}
        frozen={{ rows: sheet.frozenRows, cols: sheet.frozenCols }}
        actions={{
          undo,
          redo,
          style: applyStyle,
          insertRow: insertRows,
          insertCol: insertCols,
          deleteRows: () => void deleteRows(),
          deleteCols: () => void deleteCols(),
          sort,
          toggleFilter,
          freeze: (r, c) => set(ops.freeze(wb, s, r, c), r || c ? `Froze ${r} row${r === 1 ? "" : "s"} and ${c} column${c === 1 ? "" : "s"}` : "Panes unfrozen"),
          freezeAtSelection: () => set(ops.freeze(wb, s, active.row, active.col), `Froze rows above and columns left of ${colName(active.col)}${active.row + 1}`),
          find: () => setFindOpen(true),
          chart: openChart,
          clearFormats: () => set(ops.clearRange(wb, s, sel, "formats"), "Formatting cleared"),
        }}
      />

      {/* Formula bar */}
      <div className="flex items-center gap-2 border-b border-border px-2 py-1">
        <label htmlFor="name-box" className="sr-only">
          Cell address
        </label>
        <input
          id="name-box"
          key={`${describeRange(sel)}-${s}`}
          defaultValue={describeRange(sel)}
          onKeyDown={(e) => {
            if (e.key !== "Enter") return;
            e.preventDefault();
            const target = ops.parseGoTo(wb, s, e.currentTarget.value);
            if (!target) return void toast.error("Enter a cell like B12 or a range like A1:C5.");
            setActive(target.sheet);
            setSelections((m) => ({ ...m, [wb.sheets[target.sheet]!.id]: { anchor: { row: target.range.r0, col: target.range.c0 }, focus: { row: target.range.r1, col: target.range.c1 } } }));
            refocus();
          }}
          className="h-7 w-24 shrink-0 rounded-md border border-input bg-surface px-2 font-mono text-xs"
        />
        <span aria-hidden className="font-mono text-xs italic text-muted-foreground">
          fx
        </span>
        <label htmlFor="formula-bar" className="sr-only">
          Contents of cell {colName(active.col)}
          {active.row + 1}
        </label>
        <input
          id="formula-bar"
          value={barText}
          spellCheck={false}
          onFocus={() => {
            if (!editing) setEditing({ row: active.row, col: active.col, mode: "edit", draft: editText(activeCell, activeStyle), fromBar: true });
          }}
          onChange={(e) => setEditing((ed) => (ed ? { ...ed, draft: e.target.value } : { row: active.row, col: active.col, mode: "edit", draft: e.target.value, fromBar: true }))}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              commit("down");
            } else if (e.key === "Escape") {
              e.preventDefault();
              cancelEdit();
            } else if (e.key === "Tab") {
              e.preventDefault();
              commit("right");
            }
          }}
          onBlur={(e) => {
            // Moving into the in-cell editor or the grid commits; leaving for elsewhere commits too.
            if (editing?.fromBar && !e.relatedTarget?.closest?.("[data-row]")) commit("none");
          }}
          aria-invalid={Boolean(editError) || undefined}
          aria-describedby={editError ? "edit-error" : undefined}
          className="h-7 min-w-0 flex-1 rounded-md border border-input bg-surface px-2 font-mono text-[13px]"
        />
      </div>
      {editError && (
        <p id="edit-error" role="alert" className="border-b border-destructive/30 bg-destructive-soft px-3 py-1.5 text-xs text-destructive">
          {editError}
        </p>
      )}
      {isError(activeValue) && !editing && activeValue.message && <p className="border-b border-border bg-surface-sunken px-3 py-1 text-xs text-destructive">{activeValue.message}</p>}
      {activeCell?.f !== undefined && activeCell.c !== undefined && !editing && (
        <p className="border-b border-border bg-surface-sunken px-3 py-1 text-xs text-muted-foreground">Toolnest can&apos;t calculate this formula, so it shows the value saved in the imported file. Editing the cell replaces it.</p>
      )}

      {findOpen && (
        <FindBar
          onClose={() => {
            setFindOpen(false);
            refocus();
          }}
          onFind={(q, o) => ops.findAll(wb, s, q, o, engine)}
          onReplaceAll={(q, r, o) => {
            const res = ops.replaceAll(wb, s, q, r, o);
            if (res.count) set(res.wb);
            toast[res.count ? "success" : "info"](`Replaced ${res.count} cell${res.count === 1 ? "" : "s"}${res.skipped ? ` · ${res.skipped} formula${res.skipped === 1 ? "" : "s"} skipped because the result would be invalid` : ""}`);
          }}
          onGoToMatch={(m) => {
            setActive(m.sheet);
            setSelections((x) => ({ ...x, [wb.sheets[m.sheet]!.id]: { anchor: { row: m.row, col: m.col }, focus: { row: m.row, col: m.col } } }));
          }}
        />
      )}

      <div className="flex min-h-0 flex-1">
        <div className={chartsOpen ? "hidden min-w-0 flex-1 md:flex" : "flex min-w-0 flex-1"}>
          <Grid
            id={gridId}
            label={`Sheet ${sheet.name}`}
            wb={wb}
            sheetIndex={s}
            engine={engine}
            hiddenRows={hiddenRows}
            selection={selection}
            editing={editing && !editing.fromBar ? editing : null}
            cutRange={cutRange?.sheetId === sheet.id ? cutRange.range : null}
            filteredCols={filterCols}
            filterRange={sheet.filter ? { ...sheet.filter.range, r1: sheet.filter.range.r0 } : null}
            onSelect={setSelection}
            onStartEdit={(row, col, mode) => startEdit(row, col, mode)}
            onDraftChange={(draft) => setEditing((ed) => (ed ? { ...ed, draft } : ed))}
            onCommit={commit}
            onCancelEdit={cancelEdit}
            onKeyDown={onGridKey}
            onColResize={(col, width) => {
              const cols = col >= sel.c0 && col <= sel.c1 && sel.c1 > sel.c0 ? Array.from({ length: sel.c1 - sel.c0 + 1 }, (_, i) => sel.c0 + i) : [col];
              set(ops.setColWidth(wb, s, cols, width), `Column ${colName(col)} resized`);
            }}
            onAutoFit={(col) => set(ops.setColWidth(wb, s, [col], autoFitWidth(wb, s, col, engine)), `Column ${colName(col)} fitted`)}
            onSelectColumn={(col, extend) => setSelection({ anchor: { row: 0, col: extend ? selection.anchor.col : col }, focus: { row: sheet.rowCount - 1, col } })}
            onSelectRow={(row, extend) => setSelection({ anchor: { row: extend ? selection.anchor.row : row, col: 0 }, focus: { row, col: sheet.colCount - 1 } })}
            onFilterButton={(col) => setPending({ kind: "filter", col })}
            onAddRows={() => apply(sheet.rowCount + 100 > SHEET_LIMITS.maxRows ? { error: "This sheet already has the most rows a workbook can hold." } : { wb: { ...wb, sheets: wb.sheets.map((x, i) => (i === s ? { ...x, rowCount: x.rowCount + 100 } : x)) } }, "100 rows added")}
            wrapCells={(children) => (
              <ContextMenu>
                <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
                {cellMenu}
              </ContextMenu>
            )}
            wrapColumnHeader={(col, children) => (
              <ContextMenu>
                <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
                {columnMenu(col)}
              </ContextMenu>
            )}
            wrapRowHeader={(row, children) => (
              <ContextMenu>
                <ContextMenuTrigger asChild>{children}</ContextMenuTrigger>
                {rowMenu(row)}
              </ContextMenu>
            )}
            focusKey={focusKey}
          />
        </div>
        {chartsOpen && (
          <ChartsPanel
            wb={wb}
            s={s}
            engine={engine}
            onClose={() => setChartsOpen(false)}
            onEdit={(c) => setPending({ kind: "chart", chart: c })}
            onDelete={(c) => set({ ...wb, sheets: wb.sheets.map((x, i) => (i === s ? { ...x, charts: x.charts.filter((y) => y.id !== c.id) } : x)) }, "Chart deleted")}
          />
        )}
      </div>

      <SheetTabs
        names={wb.sheets.map((x) => x.name)}
        active={s}
        onActivate={activate}
        onAdd={() => {
          const res = ops.addSheet(wb);
          if (apply(res, "Sheet added")) setActive(res.wb!.sheets.length - 1);
        }}
        onRename={(i, name) => {
          const res = ops.renameSheet(wb, i, name);
          if (!res.wb) return res.error;
          set(res.wb, `Sheet renamed to ${name}`);
          return null;
        }}
        onDuplicate={(i) => {
          const res = ops.duplicateSheet(wb, i);
          if (apply(res, "Sheet duplicated")) setActive(i + 1);
        }}
        onMove={(from, to) => {
          set(ops.moveSheet(wb, from, to), "Sheet moved");
          if (from === s) setActive(to);
        }}
        onDelete={(i) => void deleteSheetAt(i)}
      />

      {/* Status bar */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-0.5 border-t border-border px-3 py-1 text-[11px] text-muted-foreground">
        <span>
          {describeRange(sel)}
          {activeCell && !stats ? ` · ${displayValue(activeValue, activeStyle) || "(empty)"}` : ""}
        </span>
        {stats && (
          <span className="tabular-nums" aria-label="Selection summary">
            Count: {stats.count.toLocaleString()}
            {stats.nums > 0 && ` · Sum: ${Number(stats.sum.toPrecision(12)).toLocaleString()} · Average: ${Number((stats.sum / stats.nums).toPrecision(10)).toLocaleString()}`}
          </span>
        )}
        {hiddenRows.size > 0 && <span>{hiddenRows.size.toLocaleString()} rows hidden by the filter</span>}
        <span className="ml-auto tabular-nums">
          {cells.toLocaleString()} cells · ≈{formatBytes(bytes)}
        </span>
      </div>
      <div className="sr-only" role="status" aria-live="polite">
        {announcement}
      </div>

      <GoToDialog
        open={gotoOpen}
        onOpenChange={(o) => {
          setGotoOpen(o);
          if (!o) refocus();
        }}
        onGo={(text) => {
          const target = ops.parseGoTo(wb, s, text);
          if (!target) return "Enter a cell such as B12, a range such as A1:C5, or a sheet and cell such as 'Q1 Sales'!A1.";
          if (target.range.r1 >= SHEET_LIMITS.maxRows || target.range.c1 >= SHEET_LIMITS.maxCols) return "That cell is outside the workbook's limits.";
          const sh = wb.sheets[target.sheet]!;
          if (target.range.r1 >= sh.rowCount || target.range.c1 >= sh.colCount) {
            set({ ...wb, sheets: wb.sheets.map((x, i) => (i === target.sheet ? { ...x, rowCount: Math.max(x.rowCount, target.range.r1 + 1), colCount: Math.max(x.colCount, target.range.c1 + 1) } : x)) });
          }
          setActive(target.sheet);
          setSelections((m) => ({ ...m, [sh.id]: { anchor: { row: target.range.r0, col: target.range.c0 }, focus: { row: target.range.r1, col: target.range.c1 } } }));
          return null;
        }}
      />

      {pending?.kind === "filter" && (() => {
        const { values, truncated } = ops.filterValues(wb, s, pending.col, engine);
        return (
          <FilterDialog
            col={pending.col}
            values={values}
            truncated={truncated}
            current={sheet.filter?.rules[pending.col]}
            onClose={() => (setPending(null), refocus())}
            onApply={(rule: FilterRule | null) => {
              set(ops.setFilterRule(wb, s, pending.col, rule), rule ? `Filter applied to column ${colName(pending.col)}` : `Filter cleared from column ${colName(pending.col)}`);
              setPending(null);
              refocus();
            }}
          />
        );
      })()}

      {pending?.kind === "chart" && (
        <ChartDialog
          initial={pending.chart}
          onClose={() => (setPending(null), refocus())}
          onSave={(c) => {
            const chart: Chart = { id: c.id ?? `chart_${Date.now().toString(36)}`, type: c.type, range: normalizeRangeText(c.range), title: c.title };
            set({ ...wb, sheets: wb.sheets.map((x, i) => (i === s ? { ...x, charts: c.id ? x.charts.map((y) => (y.id === c.id ? chart : y)) : [...x.charts, chart] } : x)) }, c.id ? "Chart updated" : "Chart added");
            setChartsOpen(true);
            setPending(null);
          }}
        />
      )}

      {pending?.kind === "pdf" && <PdfDialog sheets={wb.sheets.map((x) => x.name)} active={s} busy={busy} onClose={() => setPending(null)} onExport={(list, o) => void exportPdf(list, o)} />}

      {pending?.kind === "width" && (
        <ColumnWidthDialog
          initial={pending.width}
          onClose={() => (setPending(null), refocus())}
          onSave={(w) => {
            set(ops.setColWidth(wb, s, pending.cols, w), "Column width changed");
            setPending(null);
            refocus();
          }}
        />
      )}

      {pending?.kind === "import" && (
        <ImportPreviewDialog
          fileName={pending.fileName}
          sheetNames={pending.result.workbook.sheets.map((x) => x.name)}
          cells={countCells(pending.result.workbook)}
          warnings={pending.result.warnings}
          canAddToCurrent
          onClose={() => setPending(null)}
          onAddSheets={() => {
            const res = appendSheets(wb, pending.result.workbook);
            if (apply(res, `Added ${pending.result.workbook.sheets.length} sheet(s) from ${pending.fileName}`)) {
              setActive(wb.sheets.length);
              setPending(null);
            }
          }}
          onNewWorkbook={async () => {
            try {
              const { createWorkbookDocument } = await import("../schemas/workbook");
              const created = await workbookRepository.create(createWorkbookDocument(pending.fileName.replace(/\.[^.]+$/, "") || "Imported workbook", pending.result.workbook, { fileName: pending.fileName, format: pending.result.format }));
              setPending(null);
              router.push(`/sheets/?id=${encodeURIComponent(created.id)}`);
            } catch (e) {
              toast.error(describeStorageError(e));
            }
          }}
        />
      )}
    </div>
  );
}

function normalizeRangeText(text: string): string {
  const r = parseRange(text);
  return r ? rangeName(normalizeRange(r)) : text;
}

function ColumnWidthDialog({ initial, onSave, onClose }: { initial: number; onSave: (w: number) => void; onClose: () => void }) {
  const [w, setW] = useState(String(initial));
  const n = Number(w);
  const bad = !Number.isFinite(n) || n < 24 || n > 800;
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="sm">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            if (!bad) onSave(Math.round(n));
          }}
        >
          <DialogHeader>
            <DialogTitle>Column width</DialogTitle>
            <DialogDescription>In pixels, from 24 to 800. The default is 100.</DialogDescription>
          </DialogHeader>
          <DialogBody>
            <label htmlFor="col-width" className="text-[13px] font-medium">
              Width
            </label>
            <Input id="col-width" type="number" min={24} max={800} value={w} onChange={(e) => setW(e.target.value)} autoFocus className="mt-1.5" aria-invalid={bad || undefined} />
          </DialogBody>
          <DialogFooter>
            <Button variant="secondary" onClick={onClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" disabled={bad}>
              Apply
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
