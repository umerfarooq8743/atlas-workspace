"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, Download } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Segmented, Switch } from "@/components/ui/primitives";
import { downloadText } from "@/lib/export/download";
import { cleanCsv, columnType, parseCsv, sortRows, toCsv, type CleanCsvOptions } from "../../transformations/csv";
import { Pane } from "../pane";
import { PrivacyNote } from "./kit";
import { Panel, StatGrid } from "./shared";

const SAMPLE = `name,email,city,orders,joined
Ana López,ana@example.com,Madrid,12,2025-03-14
  Kenji Takahashi ,kenji@example.com,Osaka,3,2024-11-02
Zoë Okafor,zoe@example.com,Lagos,27,2026-01-20

Ana López,ana@example.com,Madrid,12,2025-03-14
Priya Nair,priya@example.com,Bengaluru,8,2025-07-09`;

const PAGE = 200;

export default function CsvViewerTool() {
  const [text, setText] = useState(SAMPLE);
  const [delimiter, setDelimiter] = useState<"auto" | "," | ";" | "\t">("auto");
  const [header, setHeader] = useState(true);
  const [clean, setClean] = useState<CleanCsvOptions>({ trimCells: true, removeEmptyRows: true, removeDuplicateRows: false, removeEmptyColumns: false });
  const [filter, setFilter] = useState("");
  const [sort, setSort] = useState<{ col: number; dir: "asc" | "desc" } | null>(null);
  const deferred = useDeferredValue(text);

  const parsed = useMemo(() => parseCsv(deferred, delimiter, header), [deferred, delimiter, header]);
  const cleaned = useMemo(() => cleanCsv(parsed, clean), [parsed, clean]);
  const types = useMemo(() => cleaned.table.header.map((_, i) => columnType(cleaned.table.rows.slice(0, 500).map((r) => r[i] ?? ""))), [cleaned]);
  const visible = useMemo(() => {
    const q = filter.trim().toLowerCase();
    let rows = q ? cleaned.table.rows.filter((r) => r.some((c) => c.toLowerCase().includes(q))) : cleaned.table.rows;
    if (sort) rows = sortRows(rows, sort.col, sort.dir, types[sort.col] ?? "text");
    return rows;
  }, [cleaned, filter, sort, types]);

  return (
    <div className="space-y-4">
      <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
        <Pane id="csv-input" label="CSV" value={text} onChange={setText} upload=".csv,.tsv,text/csv,text/plain" onClear={() => setText("")} onSample={() => setText(SAMPLE)} className="h-64" />
        <Panel title="Parse & clean">
          <div className="space-y-3">
            <Segmented label="Delimiter" value={delimiter} onValueChange={setDelimiter} options={[{ value: "auto", label: "Auto" }, { value: ",", label: "," }, { value: ";", label: ";" }, { value: "\t", label: "Tab" }]} />
            {(
              [
                ["header", "First row is the header"],
                ["trimCells", "Trim spaces in cells"],
                ["removeEmptyRows", "Remove empty rows"],
                ["removeDuplicateRows", "Remove duplicate rows"],
                ["removeEmptyColumns", "Remove empty columns"],
              ] as const
            ).map(([key, label]) => (
              <label key={key} className="flex items-center gap-2 text-sm">
                <Switch checked={key === "header" ? header : clean[key]} onCheckedChange={(v) => (key === "header" ? setHeader(v) : setClean((c) => ({ ...c, [key]: v })))} /> {label}
              </label>
            ))}
          </div>
        </Panel>
      </div>
      <StatGrid
        stats={[
          { label: "Rows", value: cleaned.table.rows.length.toLocaleString() },
          { label: "Columns", value: cleaned.table.header.length },
          { label: "Delimiter", value: parsed.delimiter === "\t" ? "Tab" : parsed.delimiter || "—" },
          { label: "Cleaned", value: `${cleaned.removedRows} rows`, hint: cleaned.removedColumns ? `${cleaned.removedColumns} columns removed` : undefined },
        ]}
      />
      {parsed.issues.length > 0 && (
        <Panel title={`Validation (${parsed.issues.length})`}>
          <ul className="list-disc space-y-1 pl-5 text-sm text-warning">
            {parsed.issues.slice(0, 10).map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
        </Panel>
      )}
      <Panel
        title="Table"
        actions={
          <>
            <Input value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="Filter rows…" aria-label="Filter rows" className="h-8 w-44" />
            <Button size="xs" variant="subtle" disabled={!cleaned.table.header.length} onClick={() => downloadText(toCsv({ ...cleaned.table, rows: visible }), "cleaned", "csv")}>
              <Download /> CSV
            </Button>
          </>
        }
      >
        {cleaned.table.header.length === 0 ? (
          <p className="text-sm text-muted-foreground">Paste or upload CSV to see it as a table.</p>
        ) : (
          <div className="scrollbar-thin max-h-[28rem] overflow-auto rounded-md border border-border">
            <table className="w-full border-collapse text-left text-[13px]">
              <thead className="sticky top-0 z-10 bg-muted">
                <tr>
                  {cleaned.table.header.map((h, i) => (
                    <th key={`${h}-${i}`} scope="col" className="border-b border-border px-3 py-2 font-semibold whitespace-nowrap" aria-sort={sort?.col === i ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
                      <button type="button" className="inline-flex items-center gap-1" onClick={() => setSort((s) => (s?.col === i ? { col: i, dir: s.dir === "asc" ? "desc" : "asc" } : { col: i, dir: "asc" }))}>
                        {h}
                        <span className="text-[10px] font-normal text-muted-foreground">{types[i]}</span>
                        {sort?.col === i && (sort.dir === "asc" ? <ArrowUp className="size-3" /> : <ArrowDown className="size-3" />)}
                      </button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {visible.slice(0, PAGE).map((r, ri) => (
                  <tr key={ri} className="odd:bg-surface even:bg-surface-sunken/50">
                    {r.map((c, ci) => (
                      <td key={ci} className={`border-b border-border px-3 py-1.5 ${types[ci] === "number" ? "text-right tabular-nums" : ""}`}>
                        {c}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {visible.length > PAGE && <p className="mt-2 text-xs text-muted-foreground">Showing the first {PAGE} of {visible.length.toLocaleString()} rows. The download includes every row.</p>}
      </Panel>
      <PrivacyNote>Your file is parsed in this tab with PapaParse; nothing is uploaded. CSV downloads prefix formula-like text with an apostrophe to reduce spreadsheet formula-injection risk. Very large files (hundreds of MB) may exceed browser memory.</PrivacyNote>
    </div>
  );
}
