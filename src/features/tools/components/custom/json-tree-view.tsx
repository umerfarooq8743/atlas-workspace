"use client";

import { memo, useState } from "react";
import { ChevronRight, Copy } from "lucide-react";
import { toast } from "sonner";
import { copyToClipboard } from "@/hooks/use-browser";
import { cn } from "@/lib/utils";
import { formatPath, jsonType, type JsonValue } from "../../transformations/json";

const PAGE = 200;

function Primitive({ value }: { value: JsonValue }) {
  const t = jsonType(value);
  const cls = t === "string" ? "text-[var(--syntax-string)]" : t === "number" ? "text-[var(--syntax-number)]" : "text-[var(--syntax-bool)]";
  return <span className={cn("break-all", cls)}>{t === "string" ? JSON.stringify(value) : String(value)}</span>;
}

interface NodeProps {
  name: string | number | null;
  value: JsonValue;
  path: Array<string | number>;
  depth: number;
  defaultExpandDepth: number;
  filter: string;
}

function matches(value: JsonValue, name: string | number | null, filter: string): boolean {
  if (!filter) return true;
  const f = filter.toLowerCase();
  if (name !== null && String(name).toLowerCase().includes(f)) return true;
  const t = jsonType(value);
  if (t !== "object" && t !== "array") return String(value).toLowerCase().includes(f);
  const children = t === "array" ? (value as JsonValue[]) : Object.values(value as Record<string, JsonValue>);
  const keys = t === "array" ? children.map((_, i) => i) : Object.keys(value as object);
  return children.some((c, i) => matches(c, keys[i] ?? null, filter));
}

export const JsonNode = memo(function JsonNode({ name, value, path, depth, defaultExpandDepth, filter }: NodeProps) {
  const t = jsonType(value);
  const container = t === "object" || t === "array";
  const [open, setOpen] = useState(depth < defaultExpandDepth || Boolean(filter));
  const [limit, setLimit] = useState(PAGE);
  if (filter && !matches(value, name, filter)) return null;

  const copyPath = async () => {
    if (await copyToClipboard(formatPath(path))) toast.success(`Copied ${formatPath(path)}`);
  };

  const label =
    name === null ? null : (
      <span className={cn(typeof name === "number" ? "text-muted-foreground" : "text-[var(--syntax-property)]", filter && String(name).toLowerCase().includes(filter.toLowerCase()) && "rounded-sm bg-highlight-soft")}>
        {typeof name === "number" ? name : JSON.stringify(name)}
        <span className="text-muted-foreground">: </span>
      </span>
    );

  if (!container) {
    return (
      <li role="treeitem" aria-selected={false} className="group flex items-start gap-1 py-0.5 pl-5">
        <span className="min-w-0">
          {label}
          <Primitive value={value} />
        </span>
        <button type="button" onClick={copyPath} className="ml-1 rounded p-0.5 text-muted-foreground opacity-0 transition-opacity hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100" aria-label={`Copy path ${formatPath(path)}`}>
          <Copy className="size-3" />
        </button>
      </li>
    );
  }

  const entries: Array<[string | number, JsonValue]> = t === "array" ? (value as JsonValue[]).map((v, i) => [i, v]) : Object.entries(value as Record<string, JsonValue>);
  const summary = t === "array" ? `[${entries.length}]` : `{${entries.length}}`;

  return (
    <li role="treeitem" aria-expanded={open} aria-selected={false} className="py-0.5">
      <div className="group flex items-center gap-1">
        <button type="button" onClick={() => setOpen((o) => !o)} className="flex items-center gap-1 rounded-sm text-left hover:bg-accent" aria-expanded={open} aria-label={`${open ? "Collapse" : "Expand"} ${name === null ? "root" : typeof name === "number" ? name : JSON.stringify(name)}${name === null ? "" : ":"} ${summary}`}>
          <ChevronRight className={cn("size-4 shrink-0 text-muted-foreground transition-transform", open && "rotate-90")} aria-hidden />
          {label}
          <span className="text-muted-foreground">{summary}</span>
        </button>
        <button type="button" onClick={copyPath} className="rounded p-0.5 text-muted-foreground opacity-0 transition-opacity hover:text-foreground focus-visible:opacity-100 group-hover:opacity-100" aria-label={`Copy path ${formatPath(path)}`}>
          <Copy className="size-3" />
        </button>
      </div>
      {open && (
        <ul role="group" className="ml-[7px] border-l border-border pl-2">
          {entries.slice(0, limit).map(([k, v]) => (
            <JsonNode key={k} name={k} value={v} path={[...path, k]} depth={depth + 1} defaultExpandDepth={defaultExpandDepth} filter={filter} />
          ))}
          {entries.length > limit && (
            <li className="py-1 pl-5">
              <button type="button" className="text-xs font-medium text-primary hover:underline" onClick={() => setLimit((l) => l + PAGE)}>
                Show {Math.min(PAGE, entries.length - limit)} more of {entries.length - limit} remaining
              </button>
            </li>
          )}
        </ul>
      )}
    </li>
  );
});

export function JsonTree({ value, filter = "", expandDepth = 2 }: { value: JsonValue; filter?: string; expandDepth?: number }) {
  return (
    <ul role="tree" aria-label="JSON tree" className="font-mono text-[13px] leading-relaxed">
      <JsonNode key={`${expandDepth}-${filter ? "f" : ""}`} name={null} value={value} path={[]} depth={0} defaultExpandDepth={expandDepth} filter={filter} />
    </ul>
  );
}
