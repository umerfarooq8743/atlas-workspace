"use client";

import type { ReactNode } from "react";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  ArrowDownAZ,
  ArrowUpAZ,
  Bold,
  ChartColumn,
  Columns3,
  Filter,
  FilterX,
  Italic,
  Paintbrush,
  Redo2,
  Rows3,
  Search,
  Snowflake,
  SquareDashed,
  Strikethrough,
  Type,
  Underline,
  Undo2,
  WrapText,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/menu";
import { Tooltip } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import type { NumberFormat, Style } from "../domain/model";

export interface ToolbarActions {
  undo: () => void;
  redo: () => void;
  style: (patch: Partial<Style>) => void;
  insertRow: (where: "above" | "below") => void;
  insertCol: (where: "left" | "right") => void;
  deleteRows: () => void;
  deleteCols: () => void;
  sort: (ascending: boolean) => void;
  toggleFilter: () => void;
  freeze: (rows: number, cols: number) => void;
  freezeAtSelection: () => void;
  find: () => void;
  chart: () => void;
  clearFormats: () => void;
}

const FORMATS: Array<{ value: NumberFormat; label: string }> = [
  { value: "general", label: "General" },
  { value: "number", label: "Number" },
  { value: "currency", label: "Currency" },
  { value: "percent", label: "Percent" },
  { value: "date", label: "Date" },
  { value: "datetime", label: "Date & time" },
  { value: "text", label: "Text" },
];

const CURRENCIES = ["$", "€", "£", "¥", "₹", "Rs"];

function ToolButton({ label, shortcut, pressed, onClick, disabled, children }: { label: string; shortcut?: string; pressed?: boolean; onClick: () => void; disabled?: boolean; children: ReactNode }) {
  return (
    <Tooltip content={shortcut ? `${label} (${shortcut})` : label}>
      <Button size="icon-sm" variant={pressed ? "soft" : "subtle"} aria-label={label} aria-pressed={pressed} onClick={onClick} disabled={disabled}>
        {children}
      </Button>
    </Tooltip>
  );
}

const Divider = () => <span aria-hidden className="mx-1 h-5 w-px shrink-0 bg-border" />;

export function Toolbar({ style, canUndo, canRedo, hasFilter, frozen, actions }: { style: Style; canUndo: boolean; canRedo: boolean; hasFilter: boolean; frozen: { rows: number; cols: number }; actions: ToolbarActions }) {
  const fmt = style.numFmt ?? "general";
  const decimalsApply = fmt === "number" || fmt === "currency" || fmt === "percent";
  const decimals = style.decimals ?? (fmt === "percent" ? 0 : 2);
  return (
    <div role="toolbar" aria-label="Formatting and editing" className="scrollbar-thin flex items-center gap-0.5 overflow-x-auto border-b border-border bg-surface px-2 py-1">
      <ToolButton label="Undo" shortcut="Ctrl+Z" onClick={actions.undo} disabled={!canUndo}>
        <Undo2 />
      </ToolButton>
      <ToolButton label="Redo" shortcut="Ctrl+Y" onClick={actions.redo} disabled={!canRedo}>
        <Redo2 />
      </ToolButton>
      <Divider />
      <label className="sr-only" htmlFor="sheet-numfmt">
        Number format
      </label>
      <select
        id="sheet-numfmt"
        value={fmt}
        onChange={(e) => actions.style({ numFmt: e.target.value as NumberFormat })}
        className="h-8 shrink-0 rounded-md border border-input bg-surface px-2 text-[13px]"
      >
        {FORMATS.map((f) => (
          <option key={f.value} value={f.value}>
            {f.label}
          </option>
        ))}
      </select>
      {fmt === "currency" && (
        <>
          <label className="sr-only" htmlFor="sheet-currency">
            Currency symbol
          </label>
          <select id="sheet-currency" value={style.currency ?? "$"} onChange={(e) => actions.style({ currency: e.target.value })} className="h-8 shrink-0 rounded-md border border-input bg-surface px-1 text-[13px]">
            {CURRENCIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </>
      )}
      <ToolButton label="Fewer decimal places" onClick={() => actions.style({ decimals: Math.max(0, decimals - 1) })} disabled={!decimalsApply || decimals <= 0}>
        <span className="text-[11px] font-semibold">.0←</span>
      </ToolButton>
      <ToolButton label="More decimal places" onClick={() => actions.style({ decimals: Math.min(10, decimals + 1) })} disabled={!decimalsApply || decimals >= 10}>
        <span className="text-[11px] font-semibold">.00→</span>
      </ToolButton>
      <Divider />
      <ToolButton label="Bold" shortcut="Ctrl+B" pressed={!!style.bold} onClick={() => actions.style({ bold: !style.bold })}>
        <Bold />
      </ToolButton>
      <ToolButton label="Italic" shortcut="Ctrl+I" pressed={!!style.italic} onClick={() => actions.style({ italic: !style.italic })}>
        <Italic />
      </ToolButton>
      <ToolButton label="Underline" shortcut="Ctrl+U" pressed={!!style.underline} onClick={() => actions.style({ underline: !style.underline })}>
        <Underline />
      </ToolButton>
      <ToolButton label="Strikethrough" pressed={!!style.strike} onClick={() => actions.style({ strike: !style.strike })}>
        <Strikethrough />
      </ToolButton>
      <ColorInput label="Text colour" icon={<Type className="size-4" />} value={style.color ?? "#111827"} onChange={(color) => actions.style({ color })} onClear={() => actions.style({ color: undefined })} />
      <ColorInput label="Fill colour" icon={<Paintbrush className="size-4" />} value={style.fill ?? "#fff59d"} onChange={(fill) => actions.style({ fill })} onClear={() => actions.style({ fill: undefined })} />
      <Divider />
      <ToolButton label="Align left" pressed={style.align === "left"} onClick={() => actions.style({ align: style.align === "left" ? undefined : "left" })}>
        <AlignLeft />
      </ToolButton>
      <ToolButton label="Align centre" pressed={style.align === "center"} onClick={() => actions.style({ align: style.align === "center" ? undefined : "center" })}>
        <AlignCenter />
      </ToolButton>
      <ToolButton label="Align right" pressed={style.align === "right"} onClick={() => actions.style({ align: style.align === "right" ? undefined : "right" })}>
        <AlignRight />
      </ToolButton>
      <ToolButton label="Wrap text" pressed={!!style.wrap} onClick={() => actions.style({ wrap: !style.wrap })}>
        <WrapText />
      </ToolButton>
      <DropdownMenu>
        <Tooltip content="Borders">
          <DropdownMenuTrigger asChild>
            <Button size="icon-sm" variant="subtle" aria-label="Borders">
              <SquareDashed />
            </Button>
          </DropdownMenuTrigger>
        </Tooltip>
        <DropdownMenuContent align="start">
          <DropdownMenuItem onSelect={() => actions.style({ border: { top: true, right: true, bottom: true, left: true } })}>All borders</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => actions.style({ border: { bottom: true } })}>Bottom border</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => actions.style({ border: { top: true } })}>Top border</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => actions.style({ border: undefined })}>No borders</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={actions.clearFormats}>Clear all formatting</DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Divider />
      <DropdownMenu>
        <Tooltip content="Rows">
          <DropdownMenuTrigger asChild>
            <Button size="icon-sm" variant="subtle" aria-label="Rows">
              <Rows3 />
            </Button>
          </DropdownMenuTrigger>
        </Tooltip>
        <DropdownMenuContent align="start">
          <DropdownMenuItem onSelect={() => actions.insertRow("above")}>Insert row above</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => actions.insertRow("below")}>Insert row below</DropdownMenuItem>
          <DropdownMenuItem destructive onSelect={actions.deleteRows}>
            Delete selected rows
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <DropdownMenu>
        <Tooltip content="Columns">
          <DropdownMenuTrigger asChild>
            <Button size="icon-sm" variant="subtle" aria-label="Columns">
              <Columns3 />
            </Button>
          </DropdownMenuTrigger>
        </Tooltip>
        <DropdownMenuContent align="start">
          <DropdownMenuItem onSelect={() => actions.insertCol("left")}>Insert column left</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => actions.insertCol("right")}>Insert column right</DropdownMenuItem>
          <DropdownMenuItem destructive onSelect={actions.deleteCols}>
            Delete selected columns
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <ToolButton label="Sort A to Z" onClick={() => actions.sort(true)}>
        <ArrowDownAZ />
      </ToolButton>
      <ToolButton label="Sort Z to A" onClick={() => actions.sort(false)}>
        <ArrowUpAZ />
      </ToolButton>
      <ToolButton label={hasFilter ? "Remove filter" : "Filter"} pressed={hasFilter} onClick={actions.toggleFilter}>
        {hasFilter ? <FilterX /> : <Filter />}
      </ToolButton>
      <DropdownMenu>
        <Tooltip content="Freeze panes">
          <DropdownMenuTrigger asChild>
            <Button size="icon-sm" variant={frozen.rows || frozen.cols ? "soft" : "subtle"} aria-label="Freeze panes">
              <Snowflake />
            </Button>
          </DropdownMenuTrigger>
        </Tooltip>
        <DropdownMenuContent align="start">
          <DropdownMenuItem onSelect={() => actions.freeze(1, frozen.cols)}>Freeze top row</DropdownMenuItem>
          <DropdownMenuItem onSelect={() => actions.freeze(frozen.rows, 1)}>Freeze first column</DropdownMenuItem>
          <DropdownMenuItem onSelect={actions.freezeAtSelection}>Freeze above and left of selection</DropdownMenuItem>
          <DropdownMenuSeparator />
          <DropdownMenuItem onSelect={() => actions.freeze(0, 0)} disabled={!frozen.rows && !frozen.cols}>
            Unfreeze
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Divider />
      <ToolButton label="Find and replace" shortcut="Ctrl+F" onClick={actions.find}>
        <Search />
      </ToolButton>
      <ToolButton label="Chart from selection" onClick={actions.chart}>
        <ChartColumn />
      </ToolButton>
    </div>
  );
}

function ColorInput({ label, icon, value, onChange, onClear }: { label: string; icon: ReactNode; value: string; onChange: (v: string) => void; onClear: () => void }) {
  return (
    <DropdownMenu>
      <Tooltip content={label}>
        <DropdownMenuTrigger asChild>
          <Button size="icon-sm" variant="subtle" aria-label={label} className="relative">
            {icon}
            <span aria-hidden className={cn("absolute bottom-1 left-1/2 h-1 w-4 -translate-x-1/2 rounded-full")} style={{ backgroundColor: value }} />
          </Button>
        </DropdownMenuTrigger>
      </Tooltip>
      <DropdownMenuContent align="start" className="w-56 p-2">
        <div className="grid grid-cols-8 gap-1" role="group" aria-label={`${label} swatches`}>
          {["#111827", "#6b7280", "#dc2626", "#ea580c", "#ca8a04", "#16a34a", "#2563eb", "#7c3aed", "#ffffff", "#f3f4f6", "#fee2e2", "#ffedd5", "#fef9c3", "#dcfce7", "#dbeafe", "#ede9fe"].map((c) => (
            <DropdownMenuItem key={c} aria-label={c} className="size-6 p-0" style={{ backgroundColor: c, border: "1px solid var(--border)" }} onSelect={() => onChange(c)}>
              <span className="sr-only">{c}</span>
            </DropdownMenuItem>
          ))}
        </div>
        <label className="mt-2 flex items-center justify-between gap-2 text-xs">
          Custom
          <input type="color" value={value} onChange={(e) => onChange(e.target.value)} aria-label={`Custom ${label.toLowerCase()}`} className="h-7 w-12 cursor-pointer rounded border border-input" />
        </label>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={onClear}>Reset</DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
