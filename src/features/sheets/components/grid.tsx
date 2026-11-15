"use client";

import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent, type ReactNode } from "react";
import { colName, normalizeRange, type CellAddress, type Range } from "../domain/address";
import type { Engine } from "../domain/formula/evaluate";
import { DEFAULT_COL_WIDTH, DEFAULT_ROW_HEIGHT, styleOf, type Sheet, type Style, type Workbook } from "../domain/model";
import { displayValue, isError } from "../domain/values";
import { cn } from "@/lib/utils";

/*
 * Virtualised grid. Only visible cells are rendered, so sheets with
 * 100,000 rows scroll smoothly. Layout is a 3 × 3 CSS grid:
 *
 *   corner      | column headers (frozen) | column headers (scrolling)
 *   row headers | frozen corner cells     | frozen rows (scroll →)
 *   row headers | frozen columns (scroll ↓) | body (scroll container)
 *
 * The body is the only scroll container; the other panes follow it with
 * transforms, which keeps headers and frozen panes perfectly in sync.
 */

export const ROW_HEADER_WIDTH = 52;
export const COL_HEADER_HEIGHT = 26;

export interface Selection {
  anchor: CellAddress;
  focus: CellAddress;
}

export interface EditingState {
  row: number;
  col: number;
  draft: string;
  /** "enter": started by typing (arrow keys commit); "edit": F2 / double-click (arrows move the caret). */
  mode: "enter" | "edit";
}

export function selectionRange(sel: Selection): Range {
  return normalizeRange({ r0: sel.anchor.row, c0: sel.anchor.col, r1: sel.focus.row, c1: sel.focus.col });
}

export const cellDomId = (gridId: string, row: number, col: number) => `${gridId}-r${row}c${col}`;

/** Prefix sums of sizes: offsets[i] = start of item i; offsets[n] = total. */
function offsets(count: number, size: (i: number) => number): Float64Array {
  const out = new Float64Array(count + 1);
  for (let i = 0; i < count; i++) out[i + 1] = out[i]! + size(i);
  return out;
}

/** First index whose end is after `pos` (binary search). */
function indexAt(off: Float64Array, pos: number): number {
  let lo = 0;
  let hi = off.length - 2;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (off[mid + 1]! <= pos) lo = mid + 1;
    else hi = mid;
  }
  return Math.max(0, lo);
}

export function cellCss(style: Style, value: unknown): CSSProperties {
  const css: CSSProperties = {};
  if (style.bold) css.fontWeight = 700;
  if (style.italic) css.fontStyle = "italic";
  const deco = [style.underline && "underline", style.strike && "line-through"].filter(Boolean).join(" ");
  if (deco) css.textDecoration = deco;
  if (style.color) css.color = style.color;
  if (style.fill) css.backgroundColor = style.fill;
  const align = style.align ?? (typeof value === "number" ? "right" : typeof value === "boolean" || isError(value) ? "center" : "left");
  css.justifyContent = align === "right" ? "flex-end" : align === "center" ? "center" : "flex-start";
  css.textAlign = align;
  css.alignItems = style.valign === "top" ? "flex-start" : style.valign === "middle" ? "center" : "flex-end";
  if (style.wrap) {
    css.whiteSpace = "pre-wrap";
    css.overflowWrap = "anywhere";
  }
  const b = style.border;
  if (b) {
    const shadows = [b.top && "inset 0 1px 0 0 currentColor", b.bottom && "inset 0 -1px 0 0 currentColor", b.left && "inset 1px 0 0 0 currentColor", b.right && "inset -1px 0 0 0 currentColor"].filter(Boolean);
    if (shadows.length) css.boxShadow = shadows.join(", ");
  }
  return css;
}

export interface GridProps {
  id: string;
  label: string;
  wb: Workbook;
  sheetIndex: number;
  engine: Engine;
  hiddenRows: Set<number>;
  selection: Selection;
  editing: EditingState | null;
  cutRange: Range | null;
  /** Columns with an active filter rule (shown with a marker in the header). */
  filteredCols: Set<number>;
  filterRange: Range | null;
  onSelect: (sel: Selection) => void;
  onStartEdit: (row: number, col: number, mode: "edit") => void;
  onDraftChange: (draft: string) => void;
  onCommit: (move: "down" | "up" | "right" | "left" | "none") => void;
  onCancelEdit: () => void;
  onKeyDown: (e: KeyboardEvent<HTMLDivElement>) => void;
  onColResize: (col: number, width: number) => void;
  onAutoFit: (col: number) => void;
  onSelectColumn: (col: number, extend: boolean) => void;
  onSelectRow: (row: number, extend: boolean) => void;
  onFilterButton: (col: number, anchor: HTMLElement) => void;
  onAddRows: () => void;
  /** Wraps the cell panes, e.g. in a context menu trigger. */
  wrapCells?: (children: ReactNode) => ReactNode;
  wrapColumnHeader?: (col: number, children: ReactNode) => ReactNode;
  wrapRowHeader?: (row: number, children: ReactNode) => ReactNode;
  focusKey: number;
}

interface Window {
  r0: number;
  r1: number;
  c0: number;
  c1: number;
}

export const Grid = memo(function Grid(props: GridProps) {
  const { wb, sheetIndex, engine, hiddenRows, selection, editing } = props;
  const sheet: Sheet = wb.sheets[sheetIndex]!;
  const bodyRef = useRef<HTMLDivElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const [scroll, setScroll] = useState({ top: 0, left: 0, width: 800, height: 500 });
  const [resizing, setResizing] = useState<{ col: number; width: number } | null>(null);
  const hidden = useMemo(() => new Set(sheet.hiddenCols), [sheet.hiddenCols]);

  const colW = useCallback((c: number) => (hidden.has(c) ? 0 : resizing?.col === c ? resizing.width : (sheet.colWidths[c] ?? DEFAULT_COL_WIDTH)), [hidden, resizing, sheet.colWidths]);
  const rowH = useCallback((r: number) => (hiddenRows.has(r) ? 0 : (sheet.rowHeights[r] ?? DEFAULT_ROW_HEIGHT)), [hiddenRows, sheet.rowHeights]);
  const colX = useMemo(() => offsets(sheet.colCount, colW), [sheet.colCount, colW]);
  const rowY = useMemo(() => offsets(sheet.rowCount, rowH), [sheet.rowCount, rowH]);

  const fr = Math.min(sheet.frozenRows, sheet.rowCount);
  const fc = Math.min(sheet.frozenCols, sheet.colCount);
  const frozenH = rowY[fr]!;
  const frozenW = colX[fc]!;
  const totalW = colX[sheet.colCount]!;
  const totalH = rowY[sheet.rowCount]!;

  // Keep the scroll state in sync with the body (rAF-throttled).
  useLayoutEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      setScroll({ top: el.scrollTop, left: el.scrollLeft, width: el.clientWidth, height: el.clientHeight });
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    el.addEventListener("scroll", onScroll, { passive: true });
    const ro = typeof ResizeObserver !== "undefined" ? new ResizeObserver(onScroll) : null;
    ro?.observe(el);
    return () => {
      el.removeEventListener("scroll", onScroll);
      ro?.disconnect();
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  const OVERSCAN = 4;
  const win: Window = useMemo(() => {
    const r0 = Math.max(fr, indexAt(rowY, frozenH + scroll.top) - OVERSCAN);
    const r1 = Math.min(sheet.rowCount - 1, indexAt(rowY, frozenH + scroll.top + scroll.height) + OVERSCAN);
    const c0 = Math.max(fc, indexAt(colX, frozenW + scroll.left) - 2);
    const c1 = Math.min(sheet.colCount - 1, indexAt(colX, frozenW + scroll.left + scroll.width) + 2);
    return { r0, r1, c0, c1 };
  }, [rowY, colX, scroll, fr, fc, frozenH, frozenW, sheet.rowCount, sheet.colCount]);

  const active = selection.focus;
  const sel = selectionRange(selection);

  // Scroll the active cell into view when it changes.
  useEffect(() => {
    const el = bodyRef.current;
    if (!el) return;
    const { row, col } = active;
    if (row >= fr) {
      const top = rowY[row]! - frozenH;
      const bottom = rowY[row + 1]! - frozenH;
      if (top < el.scrollTop) el.scrollTop = top;
      else if (bottom > el.scrollTop + el.clientHeight) el.scrollTop = bottom - el.clientHeight;
    }
    if (col >= fc) {
      const left = colX[col]! - frozenW;
      const right = colX[col + 1]! - frozenW;
      if (left < el.scrollLeft) el.scrollLeft = left;
      else if (right > el.scrollLeft + el.clientWidth) el.scrollLeft = right - el.clientWidth;
    }
  }, [active, rowY, colX, fr, fc, frozenH, frozenW]);

  // Return focus to the grid after dialogs/menus close or a sheet switch.
  useEffect(() => {
    if (!editing) rootRef.current?.focus({ preventScroll: true });
  }, [props.focusKey, editing]);

  /* ---------------------------- Pointer selection ---------------------------- */
  const dragging = useRef(false);
  const cellFromPoint = (e: React.PointerEvent | PointerEvent): CellAddress | null => {
    const target = (e.target as HTMLElement).closest<HTMLElement>("[data-row]");
    if (!target) return null;
    return { row: Number(target.dataset.row), col: Number(target.dataset.col) };
  };
  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) {
      // Right click inside the selection keeps it (for the context menu); outside selects the cell.
      const at = cellFromPoint(e);
      if (at && !(at.row >= sel.r0 && at.row <= sel.r1 && at.col >= sel.c0 && at.col <= sel.c1)) props.onSelect({ anchor: at, focus: at });
      return;
    }
    const at = cellFromPoint(e);
    if (!at) return;
    if (editing && editing.row === at.row && editing.col === at.col) return;
    if (editing) props.onCommit("none");
    dragging.current = true;
    props.onSelect(e.shiftKey ? { anchor: selection.anchor, focus: at } : { anchor: at, focus: at });
    rootRef.current?.focus({ preventScroll: true });
  };
  useEffect(() => {
    const move = (e: PointerEvent) => {
      if (!dragging.current) return;
      const el = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-row]");
      if (!el || !rootRef.current?.contains(el)) return;
      const at = { row: Number(el.dataset.row), col: Number(el.dataset.col) };
      if (at.row !== selection.focus.row || at.col !== selection.focus.col) props.onSelect({ anchor: selection.anchor, focus: at });
    };
    const up = () => {
      dragging.current = false;
    };
    window.addEventListener("pointermove", move);
    window.addEventListener("pointerup", up);
    return () => {
      window.removeEventListener("pointermove", move);
      window.removeEventListener("pointerup", up);
    };
  });

  /* --------------------------------- Rendering -------------------------------- */
  const renderCells = (rows: [number, number], cols: [number, number], ox: number, oy: number) => {
    const out: ReactNode[] = [];
    for (let r = rows[0]; r <= rows[1]; r++) {
      const h = rowY[r + 1]! - rowY[r]!;
      if (h === 0) continue;
      const cellsInRow: ReactNode[] = [];
      for (let c = cols[0]; c <= cols[1]; c++) {
        const w = colX[c + 1]! - colX[c]!;
        if (w === 0) continue;
        const cell = sheet.cells[r]?.[c];
        const isActive = active.row === r && active.col === c;
        const inSel = r >= sel.r0 && r <= sel.r1 && c >= sel.c0 && c <= sel.c1;
        const box: CSSProperties = { left: colX[c]! - ox, top: rowY[r]! - oy, width: w, height: h };
        if (editing && editing.row === r && editing.col === c) {
          cellsInRow.push(<CellEditor key={c} box={box} editing={editing} onChange={props.onDraftChange} onCommit={props.onCommit} onCancel={props.onCancelEdit} id={cellDomId(props.id, r, c)} r={r} c={c} />);
          continue;
        }
        const value = cell ? engine.value(sheetIndex, r, c) : null;
        const style = styleOf(wb, cell);
        const text = value === null ? "" : displayValue(value, style);
        const css = cell ? cellCss(style, value) : undefined;
        const unsupported = cell?.f !== undefined && cell.c !== undefined;
        cellsInRow.push(
          <div
            key={c}
            id={cellDomId(props.id, r, c)}
            role="gridcell"
            aria-colindex={c + 1}
            aria-selected={inSel}
            data-row={r}
            data-col={c}
            data-cell={`${colName(c)}${r + 1}`}
            title={isError(value) ? (value.message ?? value.error) : unsupported ? "Toolnest can't calculate this formula; showing the value saved in the file." : text.length > 20 ? text : undefined}
            className={cn(
              "absolute flex overflow-hidden whitespace-pre border-b border-r border-border/70 px-1.5 py-0.5 text-[13px] leading-[18px] text-foreground",
              inSel && !isActive && "bg-primary/10",
              isActive && "z-[1] outline-2 -outline-offset-2 outline-primary",
              isError(value) && "text-destructive",
              unsupported && "italic text-muted-foreground",
            )}
            style={{ ...box, ...css }}
          >
            <span className={cn("min-w-0", style.wrap ? "w-full" : "truncate")}>{text}</span>
          </div>,
        );
      }
      out.push(
        <div key={r} role="row" aria-rowindex={r + 1} className="contents">
          {cellsInRow}
        </div>,
      );
    }
    return out;
  };

  const rangeOverlay = (range: Range | null, rows: [number, number], cols: [number, number], ox: number, oy: number, kind: "selection" | "cut") => {
    if (!range) return null;
    const r0 = Math.max(range.r0, rows[0]);
    const r1 = Math.min(range.r1, rows[1]);
    const c0 = Math.max(range.c0, cols[0]);
    const c1 = Math.min(range.c1, cols[1]);
    if (r0 > r1 || c0 > c1) return null;
    if (kind === "selection" && range.r0 === range.r1 && range.c0 === range.c1) return null;
    const style: CSSProperties = { left: colX[c0]! - ox, top: rowY[r0]! - oy, width: colX[c1 + 1]! - colX[c0]!, height: rowY[r1 + 1]! - rowY[r0]! };
    return <div aria-hidden className={cn("pointer-events-none absolute z-[2]", kind === "selection" ? "border-2 border-primary/70" : "border-2 border-dashed border-primary")} style={style} />;
  };

  const colHeaders = (cols: [number, number], ox: number) => {
    const out: ReactNode[] = [];
    for (let c = cols[0]; c <= cols[1]; c++) {
      const w = colX[c + 1]! - colX[c]!;
      if (w === 0) continue;
      const selected = c >= sel.c0 && c <= sel.c1;
      const inFilter = props.filterRange && c >= props.filterRange.c0 && c <= props.filterRange.c1;
      const header = (
        <div
          key={c}
          role="columnheader"
          aria-colindex={c + 1}
          className={cn("absolute top-0 flex h-full items-center justify-center border-b border-r border-border bg-surface-sunken text-[11px] font-medium text-muted-foreground select-none", selected && "bg-primary/15 text-foreground")}
          style={{ left: colX[c]! - ox, width: w }}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            props.onSelectColumn(c, e.shiftKey);
          }}
        >
          {colName(c)}
          {inFilter && (
            <button
              type="button"
              aria-label={`Filter column ${colName(c)}${props.filteredCols.has(c) ? " (filtered)" : ""}`}
              className={cn("absolute right-1 rounded px-1 text-[10px] leading-4 hover:bg-accent", props.filteredCols.has(c) ? "bg-primary text-primary-foreground" : "border border-border bg-surface")}
              onPointerDown={(e) => e.stopPropagation()}
              onClick={(e) => props.onFilterButton(c, e.currentTarget)}
            >
              ▾
            </button>
          )}
          <span
            role="separator"
            aria-orientation="vertical"
            aria-label={`Resize column ${colName(c)}`}
            className="absolute right-[-3px] top-0 z-[3] h-full w-[6px] cursor-col-resize hover:bg-primary/40"
            onPointerDown={(e) => {
              e.stopPropagation();
              e.preventDefault();
              const startX = e.clientX;
              const start = w;
              const target = e.currentTarget;
              target.setPointerCapture(e.pointerId);
              const move = (ev: PointerEvent) => setResizing({ col: c, width: Math.max(24, Math.min(800, start + ev.clientX - startX)) });
              const up = (ev: PointerEvent) => {
                target.removeEventListener("pointermove", move);
                target.removeEventListener("pointerup", up);
                setResizing(null);
                const width = Math.max(24, Math.min(800, start + ev.clientX - startX));
                if (Math.abs(width - start) > 1) props.onColResize(c, width);
              };
              target.addEventListener("pointermove", move);
              target.addEventListener("pointerup", up);
            }}
            onDoubleClick={(e) => {
              e.stopPropagation();
              props.onAutoFit(c);
            }}
          />
        </div>
      );
      out.push(props.wrapColumnHeader ? <div key={c}>{props.wrapColumnHeader(c, header)}</div> : header);
    }
    return out;
  };

  const rowHeaders = (rows: [number, number], oy: number) => {
    const out: ReactNode[] = [];
    for (let r = rows[0]; r <= rows[1]; r++) {
      const h = rowY[r + 1]! - rowY[r]!;
      if (h === 0) continue;
      const selected = r >= sel.r0 && r <= sel.r1;
      const header = (
        <div
          key={r}
          role="rowheader"
          className={cn("absolute left-0 flex w-full items-center justify-center border-b border-r border-border bg-surface-sunken text-[11px] tabular-nums text-muted-foreground select-none", selected && "bg-primary/15 text-foreground")}
          style={{ top: rowY[r]! - oy, height: h }}
          onPointerDown={(e) => {
            if (e.button !== 0) return;
            props.onSelectRow(r, e.shiftKey);
          }}
        >
          {r + 1}
        </div>
      );
      out.push(props.wrapRowHeader ? <div key={r}>{props.wrapRowHeader(r, header)}</div> : header);
    }
    return out;
  };

  const bodyRows: [number, number] = [win.r0, win.r1];
  const bodyCols: [number, number] = [win.c0, win.c1];
  const frozenRows: [number, number] = [0, fr - 1];
  const frozenCols: [number, number] = [0, fc - 1];
  const sl = scroll.left;
  const st = scroll.top;

  const cells = (
    <div
      className="contents"
      onPointerDown={onPointerDown}
      onDoubleClick={(e) => {
        const at = (e.target as HTMLElement).closest<HTMLElement>("[data-row]");
        if (at && !editing) props.onStartEdit(Number(at.dataset.row), Number(at.dataset.col), "edit");
      }}
    >
      {/* Frozen corner */}
      <div className="relative overflow-hidden border-b-2 border-r-2 border-border-strong/60" style={{ gridArea: "fc", display: fr && fc ? undefined : "none" }}>
        {fr > 0 && fc > 0 && renderCells(frozenRows, frozenCols, 0, 0)}
        {fr > 0 && fc > 0 && rangeOverlay(sel, frozenRows, frozenCols, 0, 0, "selection")}
      </div>
      {/* Frozen rows */}
      <div className="relative overflow-hidden border-b-2 border-border-strong/60" style={{ gridArea: "fr", display: fr ? undefined : "none" }}>
        <div className="absolute inset-0" style={{ transform: `translateX(${-sl}px)` }}>
          {fr > 0 && renderCells(frozenRows, bodyCols, frozenW, 0)}
          {fr > 0 && rangeOverlay(sel, frozenRows, bodyCols, frozenW, 0, "selection")}
          {fr > 0 && rangeOverlay(props.cutRange, frozenRows, bodyCols, frozenW, 0, "cut")}
        </div>
      </div>
      {/* Frozen columns */}
      <div className="relative overflow-hidden border-r-2 border-border-strong/60" style={{ gridArea: "fl", display: fc ? undefined : "none" }}>
        <div className="absolute inset-0" style={{ transform: `translateY(${-st}px)` }}>
          {fc > 0 && renderCells(bodyRows, frozenCols, 0, frozenH)}
          {fc > 0 && rangeOverlay(sel, bodyRows, frozenCols, 0, frozenH, "selection")}
          {fc > 0 && rangeOverlay(props.cutRange, bodyRows, frozenCols, 0, frozenH, "cut")}
        </div>
      </div>
      {/* Body: the scroll container */}
      <div ref={bodyRef} className="scrollbar-thin relative overflow-auto overscroll-contain" style={{ gridArea: "b" }} data-testid="grid-body">
        <div className="relative" style={{ width: Math.max(1, totalW - frozenW), height: Math.max(1, totalH - frozenH) + 44 }}>
          {renderCells(bodyRows, bodyCols, frozenW, frozenH)}
          {rangeOverlay(sel, bodyRows, bodyCols, frozenW, frozenH, "selection")}
          {rangeOverlay(props.cutRange, bodyRows, bodyCols, frozenW, frozenH, "cut")}
          {sheet.rowCount < 100_000 && (
            <button type="button" onClick={props.onAddRows} className="absolute left-2 rounded-md border border-border bg-surface px-2 py-1 text-xs text-muted-foreground hover:bg-accent hover:text-foreground" style={{ top: totalH - frozenH + 8 }}>
              Add 100 rows
            </button>
          )}
        </div>
      </div>
    </div>
  );

  return (
    <div
      ref={rootRef}
      id={props.id}
      role="grid"
      aria-label={props.label}
      aria-rowcount={sheet.rowCount}
      aria-colcount={sheet.colCount}
      aria-multiselectable
      aria-activedescendant={editing ? undefined : cellDomId(props.id, active.row, active.col)}
      tabIndex={0}
      onKeyDown={props.onKeyDown}
      className="grid h-full min-h-0 w-full outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset"
      style={{
        gridTemplateColumns: `${ROW_HEADER_WIDTH}px ${frozenW}px minmax(0,1fr)`,
        gridTemplateRows: `${COL_HEADER_HEIGHT}px ${frozenH}px minmax(0,1fr)`,
        gridTemplateAreas: `"corner chf chs" "rhf fc fr" "rhs fl b"`,
      }}
    >
      <div style={{ gridArea: "corner" }} className="border-b border-r border-border bg-surface-sunken" aria-hidden />
      <div role="row" className="relative overflow-hidden" style={{ gridArea: "chf" }}>
        {colHeaders(frozenCols, 0)}
      </div>
      <div role="row" className="relative overflow-hidden" style={{ gridArea: "chs" }}>
        <div className="absolute inset-0" style={{ transform: `translateX(${-sl}px)` }}>
          {colHeaders(bodyCols, frozenW)}
        </div>
      </div>
      <div className="relative overflow-hidden" style={{ gridArea: "rhf" }}>
        {rowHeaders(frozenRows, 0)}
      </div>
      <div className="relative overflow-hidden" style={{ gridArea: "rhs" }}>
        <div className="absolute inset-0" style={{ transform: `translateY(${-st}px)` }}>
          {rowHeaders(bodyRows, frozenH)}
        </div>
      </div>
      {props.wrapCells ? props.wrapCells(cells) : cells}
    </div>
  );
});

function CellEditor({ box, editing, onChange, onCommit, onCancel, id, r, c }: { box: CSSProperties; editing: EditingState; onChange: (v: string) => void; onCommit: GridProps["onCommit"]; onCancel: () => void; id: string; r: number; c: number }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus({ preventScroll: true });
    const end = el.value.length;
    el.setSelectionRange(end, end);
  }, []);
  return (
    <div className="absolute z-[4]" style={box} role="gridcell" aria-colindex={c + 1} data-row={r} data-col={c} id={id}>
      <textarea
        ref={ref}
        aria-label={`Edit cell ${colName(c)}${r + 1}`}
        value={editing.draft}
        spellCheck={false}
        onChange={(e) => onChange(e.target.value)}
        onBlur={() => onCommit("none")}
        onKeyDown={(e) => {
          e.stopPropagation();
          if (e.key === "Enter" && !e.altKey) {
            e.preventDefault();
            onCommit(e.shiftKey ? "up" : "down");
          } else if (e.key === "Enter" && e.altKey) {
            e.preventDefault();
            const el = e.currentTarget;
            const { selectionStart: s, selectionEnd: en } = el;
            const v = `${el.value.slice(0, s)}\n${el.value.slice(en)}`;
            onChange(v);
            requestAnimationFrame(() => el.setSelectionRange(s + 1, s + 1));
          } else if (e.key === "Tab") {
            e.preventDefault();
            onCommit(e.shiftKey ? "left" : "right");
          } else if (e.key === "Escape") {
            e.preventDefault();
            onCancel();
          } else if (editing.mode === "enter" && ["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
            e.preventDefault();
            onCommit(e.key === "ArrowUp" ? "up" : e.key === "ArrowDown" ? "down" : e.key === "ArrowLeft" ? "left" : "right");
          }
        }}
        className="h-full min-h-full w-full min-w-full resize-none overflow-hidden whitespace-pre-wrap border-2 border-primary bg-surface px-1 py-0.5 text-[13px] leading-[18px] text-foreground shadow-lg outline-none"
        style={{ minWidth: Math.max(Number(box.width) || 0, 120) }}
      />
    </div>
  );
}
