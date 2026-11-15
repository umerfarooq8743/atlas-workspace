"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Info } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Segmented, Switch } from "@/components/ui/primitives";
import { TOOL_BY_SLUG, toolHref } from "@/config/tool-registry";
import { CSV_DELIMITERS, type DelimiterChoice } from "@/features/data/domain/parse";
import type { RawCell } from "@/features/data/domain/types";
import { ErrorText, NumberField, PrivacyNote, SelectField, TextField, ToolBar } from "@/features/tools/components/custom/kit";
import { Panel } from "@/features/tools/components/custom/shared";
import { parsePageRanges, readPdfInfo } from "@/features/tools/transformations/pdf";
import { formatBytes } from "@/lib/utils";
import { LIMITS, outputName, requireDocx, requirePdf } from "../domain/detect";
import { inspectFile } from "../domain/file-info";
import { modelToText, type DocModel } from "../domain/model";
import type { PageSizeId } from "../domain/pdf-layout";
import { combineTables, PDF_TO_DOCX_LIMITS, type TableRegion } from "../domain/pdf-text";
import { DEFAULT_SHEET_PDF, type CsvOptions, type SheetPdfOptions, type Workbook } from "../domain/sheets";
import { readTextFile, textToModel } from "../domain/text";
import { DocPreview, FilePicker, GridPreview, ProgressBar, ResultCard, saveOutput, useAsync, useConversion, Warnings, type LoadedFile, type OutputFile } from "./convert-kit";

/*
 * The conversion tools. Heavy libraries (pdf.js, mammoth, docx, SheetJS,
 * fontkit) are imported inside handlers so each page loads only what it uses.
 */

const MIME_DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const MIME_XLSX = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const PDF_ACCEPT = "application/pdf,.pdf";
const DOCX_ACCEPT = ".docx,.docm,application/vnd.openxmlformats-officedocument.wordprocessingml.document";
const SHEET_ACCEPT = ".csv,.tsv,.txt,.xlsx,.xlsm,.xls,text/csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
const PRIVACY = "Processed on your device. Nothing is uploaded.";

const pdfDomain = () => import("../domain/pdf-text");
const layoutDomain = () => import("../domain/pdf-layout");
const docxWrite = () => import("../domain/docx-write");
const sheetDomain = () => import("../domain/sheets");

const PAGE_OPTIONS: Array<{ value: PageSizeId; label: string }> = [
  { value: "a4", label: "A4" },
  { value: "letter", label: "US Letter" },
  { value: "legal", label: "US Legal" },
  { value: "a3", label: "A3" },
];

const NONE: number[] = [];

const removedCharsNote =(n: number) => (n ? [`${n} invisible control character${n === 1 ? " was" : "s were"} removed because Word cannot store ${n === 1 ? "it" : "them"}.`] : []);

function LimitsNote({ items }: { items: string[] }) {
  return (
    <details className="rounded-xl border border-border bg-surface px-4 py-3 text-[13px]">
      <summary className="flex cursor-pointer items-center gap-2 font-medium">
        <Info className="size-4 text-primary" aria-hidden /> What this conversion keeps and loses
      </summary>
      <ul className="mt-2 list-disc space-y-1 pl-6 text-muted-foreground">
        {items.map((t) => (
          <li key={t}>{t}</li>
        ))}
      </ul>
    </details>
  );
}

function Toggle({ checked, onChange, label, children }: { checked: boolean; onChange: (v: boolean) => void; label: string; children: React.ReactNode }) {
  return (
    <label className="flex items-center gap-2 text-[13px]">
      <Switch checked={checked} onCheckedChange={onChange} aria-label={label} /> {children}
    </label>
  );
}

async function loadPdfPageCount(file: LoadedFile): Promise<number> {
  requirePdf(file, LIMITS.pdf);
  return (await readPdfInfo(file.bytes)).pageCount;
}

async function loadDocxModel(file: LoadedFile): Promise<DocModel> {
  requireDocx(file);
  const { readDocx } = await import("../domain/docx-read");
  return (await readDocx(file)).model;
}

/* ================================ PDF → DOCX ================================ */

export function PdfToDocxTool() {
  const [file, setFile] = useState<LoadedFile | null>(null);
  const [range, setRange] = useState("");
  const [detectTables, setDetectTables] = useState(true);
  const [pageBreaks, setPageBreaks] = useState(true);
  const pdf = useAsync(file, loadPdfPageCount);
  const pages = pdf.value;
  const conv = useConversion<{ model: DocModel; out: OutputFile; warnings: string[] }>();
  const parsed = pages ? parsePageRanges(range, pages) : { pages: [] as number[] };
  const reset = () => {
    conv.reset();
    setFile(null);
    setRange("");
  };

  return (
    <div className="space-y-4">
      <FilePicker file={file} onFile={(f) => (conv.reset(), setFile(f))} onReset={reset} accept={PDF_ACCEPT} maxBytes={LIMITS.pdfText} title="Drop a PDF or click to choose" hint={`PDF with selectable text · up to ${formatBytes(LIMITS.pdfText)} and ${LIMITS.pdfTextPages} pages · ${PRIVACY}`} />
      <ErrorText>{pdf.error}</ErrorText>
      {file && pages !== null && !conv.result && (
        <Panel title={`Convert ${pages} page${pages === 1 ? "" : "s"} to Word`}>
          <div className="flex flex-wrap items-end gap-5">
            <TextField label={`Pages (empty = all ${pages})`} value={range} onChange={setRange} mono className="w-56" placeholder="e.g. 1-3, 5" />
            <Toggle checked={detectTables} onChange={setDetectTables} label="Detect tables">
              Detect tables
            </Toggle>
            <Toggle checked={pageBreaks} onChange={setPageBreaks} label="Keep page breaks">
              Keep page breaks
            </Toggle>
          </div>
          {parsed.error && <p className="mt-2 text-xs text-destructive">{parsed.error}</p>}
          <div className="mt-4 flex justify-end">
            <Button
              variant="primary"
              loading={conv.busy}
              disabled={Boolean(parsed.error)}
              onClick={() =>
                void conv.run(async (report) => {
                  const { readPdfAsModel } = await pdfDomain();
                  const res = await readPdfAsModel(file, { detectTables, pageBreaks, pages: parsed.pages.map((p) => p + 1), onProgress: (d, t) => report(d, t, `Reading page ${d} of ${t}…`) });
                  const { modelToDocx } = await docxWrite();
                  const docx = await modelToDocx({ ...res.model, title: file.name.replace(/\.pdf$/i, "") });
                  const warnings = [...res.model.warnings, ...removedCharsNote(docx.removedCharacters), PDF_TO_DOCX_LIMITS[0]!];
                  return { model: res.model, warnings, out: { name: outputName(file.name, "docx"), bytes: docx.bytes, mime: MIME_DOCX } };
                })
              }
            >
              Convert to DOCX
            </Button>
          </div>
          <ProgressBar progress={conv.progress} />
        </Panel>
      )}
      <ErrorText>{conv.error}</ErrorText>
      {conv.result && (
        <>
          <Warnings items={conv.result.warnings} />
          <ResultCard files={[conv.result.out]} summary="Your editable Word document is ready. Check the preview below before you rely on it." onReset={reset}>
            <DocPreview model={conv.result.model} />
          </ResultCard>
        </>
      )}
      <LimitsNote items={PDF_TO_DOCX_LIMITS} />
    </div>
  );
}

/* ============================ DOCX → PDF / TXT ============================== */

export function DocxToPdfTool() {
  const [file, setFile] = useState<LoadedFile | null>(null);
  const [pageSize, setPageSize] = useState<PageSizeId>("a4");
  const [landscape, setLandscape] = useState(false);
  const [margin, setMargin] = useState<number | "">(20);
  const [fontSize, setFontSize] = useState<number | "">(11);
  const docx = useAsync(file, loadDocxModel);
  const model = docx.value;
  const conv = useConversion<{ out: OutputFile; pageCount: number; warnings: string[] }>();
  const reset = () => {
    conv.reset();
    setFile(null);
  };
  const invalid = margin === "" || fontSize === "" || margin < 0 || margin > 50 || fontSize < 6 || fontSize > 24;
  return (
    <div className="space-y-4">
      <FilePicker file={file} onFile={(f) => (conv.reset(), setFile(f))} onReset={reset} accept={DOCX_ACCEPT} maxBytes={LIMITS.docx} title="Drop a Word document (.docx) or click to choose" hint={`.docx up to ${formatBytes(LIMITS.docx)} · legacy .doc is not supported · ${PRIVACY}`} />
      {docx.loading && (
        <p className="text-sm text-muted-foreground" role="status">
          Reading the document…
        </p>
      )}
      <ErrorText>{docx.error}</ErrorText>
      {file && model && !conv.result && (
        <>
          <Warnings items={model.warnings} />
          <ToolBar>
            <SelectField label="Page size" value={pageSize} onChange={(v) => setPageSize(v as PageSizeId)} options={PAGE_OPTIONS} className="w-36" />
            <Segmented label="Orientation" value={landscape ? "landscape" : "portrait"} onValueChange={(v) => setLandscape(v === "landscape")} options={[{ value: "portrait", label: "Portrait" }, { value: "landscape", label: "Landscape" }]} />
            <NumberField label="Margins" value={margin} min={0} max={50} onChange={setMargin} suffix="mm" className="w-28" />
            <NumberField label="Text size" value={fontSize} min={6} max={24} onChange={setFontSize} suffix="pt" className="w-28" />
            <Button
              variant="primary"
              className="ml-auto"
              loading={conv.busy}
              disabled={invalid}
              onClick={() =>
                void conv.run(async () => {
                  const { modelToPdf } = await layoutDomain();
                  const res = await modelToPdf({ ...model, title: model.title ?? file.name.replace(/\.docx?$/i, "") }, { pageSize, landscape, margin: Number(margin), fontSize: Number(fontSize) });
                  return { out: { name: outputName(file.name, "pdf"), bytes: res.bytes, mime: "application/pdf" }, pageCount: res.pageCount, warnings: res.warnings };
                })
              }
            >
              Convert to PDF
            </Button>
          </ToolBar>
          {invalid && <p className="text-xs text-destructive">Margins must be 0–50 mm and text size 6–24 pt.</p>}
          <DocPreview model={model} />
        </>
      )}
      <ErrorText>{conv.error}</ErrorText>
      {conv.result && (
        <>
          <Warnings items={conv.result.warnings} title="Notes about the PDF" />
          <ResultCard files={[conv.result.out]} summary={`Created a ${conv.result.pageCount}-page PDF.`} onReset={reset} />
        </>
      )}
      <LimitsNote
        items={[
          "Headings, paragraphs, bold/italic/underline, links (clickable), lists, tables and PNG/JPEG images are laid out in a clean, consistent style.",
          "Word's exact fonts, colours, spacing, headers/footers and page layout are not reproduced, so page breaks may differ from Word.",
          "Text uses Liberation Sans (Latin, Greek, Cyrillic). Other scripts and emoji are replaced with “?” and you are told how many.",
        ]}
      />
    </div>
  );
}

export function DocxToTextTool() {
  const [file, setFile] = useState<LoadedFile | null>(null);
  const [lineEnding, setLineEnding] = useState<"lf" | "crlf">("lf");
  const docx = useAsync(file, loadDocxModel);
  const model = docx.value;
  const text = useMemo(() => (model ? modelToText(model) : ""), [model]);
  const out = lineEnding === "crlf" ? text.replace(/\n/g, "\r\n") : text;
  return (
    <div className="space-y-4">
      <FilePicker file={file} onFile={setFile} onReset={() => setFile(null)} accept={DOCX_ACCEPT} maxBytes={LIMITS.docx} title="Drop a Word document (.docx) or click to choose" hint={`.docx up to ${formatBytes(LIMITS.docx)} · ${PRIVACY}`} />
      {docx.loading && (
        <p className="text-sm text-muted-foreground" role="status">
          Reading the document…
        </p>
      )}
      <ErrorText>{docx.error}</ErrorText>
      {file && model && (
        <>
          <Warnings items={model.warnings.filter((w) => !/Headers and footers/.test(w)).concat("Formatting is removed. Lists keep • or 1. markers and table cells are separated by tabs. Images become [Image] placeholders.")} title="About the text" />
          <ResultCard files={[{ name: outputName(file.name, "txt"), bytes: `﻿${out}`, mime: "text/plain;charset=utf-8" }]} summary={`Extracted ${[...text].length.toLocaleString()} characters.`} onReset={() => setFile(null)}>
            <Segmented label="Line endings" value={lineEnding} onValueChange={setLineEnding} options={[{ value: "lf", label: "LF (Mac/Linux)" }, { value: "crlf", label: "CRLF (Windows)" }]} />
            <label htmlFor="docx-text-output" className="sr-only">
              Extracted text
            </label>
            <Textarea id="docx-text-output" readOnly value={text} rows={14} className="font-mono text-[13px]" />
          </ResultCard>
        </>
      )}
    </div>
  );
}

/* ================================ TXT → DOCX ================================ */

export function TxtToDocxTool() {
  const [source, setSource] = useState<"paste" | "file">("paste");
  const [file, setFile] = useState<LoadedFile | null>(null);
  const [text, setText] = useState("");
  const [markdownLite, setMarkdownLite] = useState(false);
  const [title, setTitle] = useState("Document");
  const conv = useConversion<{ out: OutputFile; warnings: string[] }>();
  const fileText = useAsync(file, async (f) => readTextFile(f));

  const input = source === "paste" ? text : (fileText.value?.text ?? "");
  const model = useMemo(() => (input.trim() ? textToModel(input, { markdownLite }) : null), [input, markdownLite]);
  const change = <T,>(set: (v: T) => void) => (v: T) => {
    conv.reset();
    set(v);
  };

  return (
    <div className="space-y-4">
      <ToolBar>
        <Segmented label="Source" value={source} onValueChange={change(setSource)} options={[{ value: "paste", label: "Type or paste" }, { value: "file", label: "Upload .txt" }]} />
        <TextField label="Document title" value={title} onChange={change(setTitle)} className="w-48" />
        <Toggle checked={markdownLite} onChange={change(setMarkdownLite)} label="Turn # lines into headings and - lines into lists">
          # headings &amp; - lists
        </Toggle>
        <Button
          variant="primary"
          className="ml-auto"
          loading={conv.busy}
          disabled={!model}
          onClick={() =>
            void conv.run(async () => {
              const { modelToDocx } = await docxWrite();
              const res = await modelToDocx({ ...model!, title });
              return {
                out: { name: outputName(source === "file" && file ? file.name : `${title || "document"}.txt`, "docx"), bytes: res.bytes, mime: MIME_DOCX },
                warnings: [...(source === "file" ? (fileText.value?.warnings ?? []) : []), ...removedCharsNote(res.removedCharacters)],
              };
            })
          }
        >
          Create DOCX
        </Button>
      </ToolBar>
      {source === "paste" ? (
        <>
          <label htmlFor="txt-to-docx-input" className="sr-only">
            Text
          </label>
          <Textarea id="txt-to-docx-input" value={text} onChange={(e) => change(setText)(e.target.value)} rows={12} placeholder="Type or paste text. Each line is kept; a blank line starts a new paragraph." className="text-sm" />
        </>
      ) : (
        <>
          <FilePicker file={file} onFile={change(setFile)} onReset={() => change(setFile)(null)} accept=".txt,.text,.md,.log,text/plain" maxBytes={LIMITS.text} title="Drop a .txt file or click to choose" hint={`Plain text up to ${formatBytes(LIMITS.text)} · UTF-8 or Windows-1252 · ${PRIVACY}`} />
          <ErrorText>{fileText.error}</ErrorText>
        </>
      )}
      <ErrorText>{conv.error}</ErrorText>
      {conv.result ? (
        <>
          <Warnings items={conv.result.warnings} />
          <ResultCard files={[conv.result.out]} summary="Your Word document is ready." onReset={() => (conv.reset(), setText(""), setFile(null))} />
        </>
      ) : (
        model && <DocPreview model={model} />
      )}
    </div>
  );
}

/* ============================ Spreadsheet helpers ============================ */

function useWorkbook(file: LoadedFile | null, delimiter: DelimiterChoice) {
  const key = useMemo(() => (file ? { file, delimiter } : null), [file, delimiter]);
  return useAsync(key, async (k) => (await sheetDomain()).readSpreadsheet(k.file, k.delimiter));
}

/** A selection of sheet names that resets itself when the workbook changes. */
function useSheetSelection(wb: Workbook | null, initial: (wb: Workbook) => string[]) {
  const [state, setState] = useState<{ wb: Workbook | null; names: string[] }>({ wb: null, names: [] });
  const names = wb && state.wb === wb ? state.names : wb ? initial(wb) : [];
  return [names, (n: string[]) => setState({ wb, names: n })] as const;
}

const toStrings = (rows: RawCell[][]) => rows.map((r) => r.map((v) => (v === null ? "" : typeof v === "boolean" ? (v ? "TRUE" : "FALSE") : String(v))));

function SheetChooser({ wb, selected, onChange }: { wb: Workbook; selected: string[]; onChange: (s: string[]) => void }) {
  if (wb.sheets.length < 2) return null;
  return (
    <fieldset className="flex flex-wrap items-center gap-2">
      <legend className="mb-1.5 text-[13px] font-medium">Sheets</legend>
      <Button size="xs" variant="subtle" onClick={() => onChange(selected.length === wb.sheets.length ? [] : wb.sheets.map((s) => s.name))}>
        {selected.length === wb.sheets.length ? "Select none" : "Select all"}
      </Button>
      {wb.sheets.map((s) => (
        <label key={s.name} className="flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-[13px]">
          <input type="checkbox" checked={selected.includes(s.name)} onChange={(e) => onChange(e.target.checked ? [...selected, s.name] : selected.filter((n) => n !== s.name))} />
          {s.name} <span className="text-xs text-muted-foreground">({s.rows.length.toLocaleString()} rows)</span>
        </label>
      ))}
    </fieldset>
  );
}

/* ================================ XLSX → CSV ================================ */

export function XlsxToCsvTool() {
  const [file, setFile] = useState<LoadedFile | null>(null);
  const book = useWorkbook(file, "auto");
  const wb = book.value;
  const [selected, setSelectedRaw] = useSheetSelection(wb, (w) => [w.sheets.find((s) => s.rows.length)?.name ?? w.sheets[0]!.name]);
  const [opts, setOptsRaw] = useState<CsvOptions>({ delimiter: ",", bom: true, protectFormulas: true, lineEnding: "\r\n" });
  const [outputs, setOutputs] = useState<OutputFile[] | null>(null);
  const setSelected = (s: string[]) => (setOutputs(null), setSelectedRaw(s));
  const setOpts = (f: (o: CsvOptions) => CsvOptions) => (setOutputs(null), setOptsRaw(f));
  const preview = wb?.sheets.find((s) => s.name === selected[0]) ?? wb?.sheets[0];
  const reset = () => {
    setFile(null);
    setOutputs(null);
  };
  return (
    <div className="space-y-4">
      <FilePicker file={file} onFile={(f) => (setOutputs(null), setFile(f))} onReset={reset} accept=".xlsx,.xlsm,.xls,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,application/vnd.ms-excel" maxBytes={LIMITS.sheet} title="Drop an Excel workbook or click to choose" hint={`.xlsx or .xls up to ${formatBytes(LIMITS.sheet)} · formulas and macros never run · ${PRIVACY}`} />
      {book.loading && (
        <p className="text-sm text-muted-foreground" role="status">
          Reading the workbook…
        </p>
      )}
      <ErrorText>{book.error}</ErrorText>
      {file && wb && (
        <>
          <Warnings items={[...wb.warnings, "CSV stores values only: cell formatting (currency symbols, colours, merged cells) is not kept. Dates are written as YYYY-MM-DD."]} title="About this workbook" />
          <Panel title="CSV options">
            <div className="space-y-4">
              <SheetChooser wb={wb} selected={selected} onChange={setSelected} />
              <div className="flex flex-wrap items-end gap-5">
                <SelectField label="Delimiter" value={opts.delimiter} onChange={(v) => setOpts((o) => ({ ...o, delimiter: v as CsvOptions["delimiter"] }))} options={CSV_DELIMITERS.filter((d) => d.value !== "auto").map((d) => ({ value: d.value, label: d.label }))} className="w-44" />
                <Segmented label="Line endings" value={opts.lineEnding === "\r\n" ? "crlf" : "lf"} onValueChange={(v) => setOpts((o) => ({ ...o, lineEnding: v === "crlf" ? "\r\n" : "\n" }))} options={[{ value: "crlf", label: "CRLF (Excel)" }, { value: "lf", label: "LF" }]} />
                <Toggle checked={opts.bom} onChange={(bom) => setOpts((o) => ({ ...o, bom }))} label="Add UTF-8 BOM">
                  UTF-8 BOM (for Excel)
                </Toggle>
                <Toggle checked={opts.protectFormulas} onChange={(protectFormulas) => setOpts((o) => ({ ...o, protectFormulas }))} label="Protect against formula injection">
                  Protect against formula injection
                </Toggle>
              </div>
              <PrivacyNote>Formula protection adds an apostrophe before text starting with = + - or @ so spreadsheet apps don&apos;t run it. Numbers are never changed.</PrivacyNote>
              <div className="flex justify-end">
                <Button
                  variant="primary"
                  disabled={!selected.length}
                  onClick={() =>
                    void sheetDomain().then(({ rowsToCsv }) =>
                      setOutputs(
                        wb.sheets
                          .filter((s) => selected.includes(s.name))
                          .map((s) => ({ name: outputName(file.name, opts.delimiter === "\t" ? "tsv" : "csv", wb.sheets.length > 1 ? `-${s.name}` : ""), bytes: rowsToCsv(s.rows, opts), mime: "text/csv;charset=utf-8" })),
                      ),
                    )
                  }
                >
                  Convert {selected.length > 1 ? `${selected.length} sheets` : "to CSV"}
                </Button>
              </div>
            </div>
          </Panel>
          {outputs && <ResultCard files={outputs} summary={`Created ${outputs.length} CSV file${outputs.length === 1 ? "" : "s"}.`} onReset={reset} />}
          {preview && <GridPreview rows={toStrings(preview.rows)} caption={`Preview of ${preview.name}`} />}
        </>
      )}
    </div>
  );
}

/* ================================ CSV → XLSX ================================ */

export function CsvToXlsxTool() {
  const [file, setFile] = useState<LoadedFile | null>(null);
  const [delimiter, setDelimiter] = useState<DelimiterChoice>("auto");
  const book = useWorkbook(file, delimiter);
  const wb = book.value;
  const [detectTypes, setDetectTypes] = useState(true);
  const [headerRow, setHeaderRow] = useState(true);
  const conv = useConversion<OutputFile>();
  const change = <T,>(set: (v: T) => void) => (v: T) => {
    conv.reset();
    set(v);
  };
  const reset = () => {
    conv.reset();
    setFile(null);
  };
  return (
    <div className="space-y-4">
      <FilePicker file={file} onFile={change(setFile)} onReset={reset} accept=".csv,.tsv,.txt,text/csv,text/tab-separated-values,text/plain" maxBytes={LIMITS.sheet} title="Drop a CSV file or click to choose" hint={`.csv, .tsv or .txt up to ${formatBytes(LIMITS.sheet)} · UTF-8 or Windows-1252 · ${PRIVACY}`} />
      {book.loading && (
        <p className="text-sm text-muted-foreground" role="status">
          Reading the file…
        </p>
      )}
      <ErrorText>{book.error}</ErrorText>
      {file && (wb || book.error) && (
        <ToolBar>
          <SelectField label="Delimiter" value={delimiter} onChange={(v) => change(setDelimiter)(v as DelimiterChoice)} options={CSV_DELIMITERS.map((d) => ({ value: d.value, label: d.value === "auto" && wb?.delimiter ? `Detect (found ${wb.delimiter === "\t" ? "Tab" : wb.delimiter})` : d.label }))} className="w-52" />
          <Toggle checked={detectTypes} onChange={change(setDetectTypes)} label="Detect numbers, dates and TRUE/FALSE">
            Detect numbers, dates &amp; TRUE/FALSE
          </Toggle>
          <Toggle checked={headerRow} onChange={change(setHeaderRow)} label="First row is a header">
            First row is a header
          </Toggle>
          <Button
            variant="primary"
            className="ml-auto"
            loading={conv.busy}
            disabled={!wb}
            onClick={() =>
              void conv.run(async () => {
                const { sheetsToXlsx } = await sheetDomain();
                const bytes = await sheetsToXlsx([{ name: file.name.replace(/\.[^.]+$/, ""), rows: wb!.sheets[0]!.rows }], { detectTypes, headerRow });
                return { name: outputName(file.name, "xlsx"), bytes, mime: MIME_XLSX };
              })
            }
          >
            Convert to XLSX
          </Button>
        </ToolBar>
      )}
      {file && wb && (
        <>
          <Warnings
            items={[
              ...wb.warnings,
              detectTypes ? "Only plain numbers (like 1200.5), TRUE/FALSE and ISO dates (YYYY-MM-DD) become typed cells. Values with leading zeros, currency symbols or thousands separators stay text exactly as written." : "Every value is stored as text, exactly as written.",
              "Text that starts with = is stored as text, never as a formula.",
            ]}
            title="How values are converted"
          />
          <ErrorText>{conv.error}</ErrorText>
          {conv.result && <ResultCard files={[conv.result]} summary="Your Excel workbook is ready." onReset={reset} />}
          <GridPreview rows={toStrings(wb.sheets[0]!.rows)} caption="CSV preview" />
        </>
      )}
    </div>
  );
}

/* ============================== Spreadsheet → PDF ============================== */

export function SpreadsheetToPdfTool() {
  const [file, setFile] = useState<LoadedFile | null>(null);
  const book = useWorkbook(file, "auto");
  const wb = book.value;
  const [selected, setSelectedRaw] = useSheetSelection(wb, (w) => w.sheets.filter((s) => s.rows.length).map((s) => s.name));
  const [o, setO] = useState<SheetPdfOptions>(DEFAULT_SHEET_PDF);
  const conv = useConversion<{ out: OutputFile; pageCount: number; warnings: string[] }>();
  const set = <K extends keyof SheetPdfOptions>(k: K, v: SheetPdfOptions[K]) => {
    conv.reset();
    setO((x) => ({ ...x, [k]: v }));
  };
  const setSelected = (s: string[]) => (conv.reset(), setSelectedRaw(s));
  const reset = () => {
    conv.reset();
    setFile(null);
  };
  const first = wb?.sheets.find((s) => s.name === selected[0]);
  const invalid = !selected.length || o.margin < 0 || o.margin > 50 || (o.scaleMode === "percent" && (o.scale < 25 || o.scale > 200));
  return (
    <div className="space-y-4">
      <FilePicker file={file} onFile={(f) => (conv.reset(), setFile(f))} onReset={reset} accept={SHEET_ACCEPT} maxBytes={LIMITS.sheet} title="Drop an Excel or CSV file or click to choose" hint={`.xlsx, .xls, .csv or .tsv up to ${formatBytes(LIMITS.sheet)} · ${PRIVACY}`} />
      {book.loading && (
        <p className="text-sm text-muted-foreground" role="status">
          Reading the file…
        </p>
      )}
      <ErrorText>{book.error}</ErrorText>
      {file && wb && (
        <>
          <Warnings items={wb.warnings} title="About this file" />
          <Panel title="Page setup">
            <div className="space-y-4">
              <SheetChooser wb={wb} selected={selected} onChange={setSelected} />
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <SelectField label="Page size" value={o.pageSize} onChange={(v) => set("pageSize", v as PageSizeId)} options={PAGE_OPTIONS} />
                <SelectField label="Orientation" value={o.landscape ? "landscape" : "portrait"} onChange={(v) => set("landscape", v === "landscape")} options={[{ value: "portrait", label: "Portrait" }, { value: "landscape", label: "Landscape" }]} />
                <NumberField label="Margins" value={o.margin} min={0} max={50} onChange={(v) => set("margin", v === "" ? 0 : v)} suffix="mm" />
                <SelectField label="Scaling" value={o.scaleMode} onChange={(v) => set("scaleMode", v as SheetPdfOptions["scaleMode"])} options={[{ value: "fit-width", label: "Fit columns to page width" }, { value: "percent", label: "Custom percentage" }]} />
                {o.scaleMode === "percent" && <NumberField label="Scale" value={o.scale} min={25} max={200} onChange={(v) => set("scale", v === "" ? 100 : v)} suffix="%" />}
              </div>
              <div className="flex flex-wrap gap-5">
                <Toggle checked={o.repeatHeader} onChange={(v) => set("repeatHeader", v)} label="Repeat the first row on every page">
                  Repeat first row on every page
                </Toggle>
                <Toggle checked={o.gridlines} onChange={(v) => set("gridlines", v)} label="Gridlines">
                  Gridlines
                </Toggle>
                <Toggle checked={o.sheetTitles} onChange={(v) => set("sheetTitles", v)} label="Print sheet names">
                  Print sheet names
                </Toggle>
              </div>
              {invalid && selected.length > 0 && <p className="text-xs text-destructive">Margins must be 0–50 mm and scale 25–200%.</p>}
              <PrivacyNote>Each sheet starts on a new page. Rows that don&apos;t fit move to the next page whole; columns that don&apos;t fit across continue on following pages.</PrivacyNote>
              <div className="flex justify-end">
                <Button
                  variant="primary"
                  loading={conv.busy}
                  disabled={invalid}
                  onClick={() =>
                    void conv.run(async () => {
                      const { sheetsToPdf } = await sheetDomain();
                      const res = await sheetsToPdf(
                        wb.sheets.filter((s) => selected.includes(s.name)),
                        o,
                      );
                      return { out: { name: outputName(file.name, "pdf"), bytes: res.bytes, mime: "application/pdf" }, pageCount: res.pageCount, warnings: res.warnings };
                    })
                  }
                >
                  Create PDF
                </Button>
              </div>
            </div>
          </Panel>
          <ErrorText>{conv.error}</ErrorText>
          {conv.result && (
            <>
              <Warnings items={conv.result.warnings} title="Notes about the PDF" />
              <ResultCard files={[conv.result.out]} summary={`Created a ${conv.result.pageCount}-page PDF.`} onReset={reset} />
            </>
          )}
          {first && <GridPreview rows={toStrings(first.rows)} caption={`Preview of ${first.name}`} />}
        </>
      )}
    </div>
  );
}

/* ============================= PDF table extractor ============================= */

export function PdfTableExtractorTool() {
  const [file, setFile] = useState<LoadedFile | null>(null);
  const pdf = useAsync(file, loadPdfPageCount);
  const pages = pdf.value;
  const [range, setRange] = useState("");
  const [gap, setGap] = useState<"0.8" | "1.2" | "2">("1.2");
  const [mergeWrapped, setMergeWrapped] = useState(false);
  const [dropHeaders, setDropHeaders] = useState(true);
  const [detectTypes, setDetectTypes] = useState(false);
  const conv = useConversion<{ tables: TableRegion[]; imageOnly: number[] }>();
  const [excluded, setExcluded] = useState<{ result: unknown; tables: number[] }>({ result: null, tables: [] });
  const off = excluded.result === conv.result ? excluded.tables : NONE;
  const combined = useMemo(() => combineTables(conv.result ? conv.result.tables.filter((_, i) => !off.includes(i)) : [], dropHeaders), [conv.result, off, dropHeaders]);
  const parsed = pages ? parsePageRanges(range, pages) : { pages: [] as number[] };
  const [downloadError, setDownloadError] = useState<string | null>(null);

  const reset = () => {
    conv.reset();
    setFile(null);
    setRange("");
  };
  const download = async (kind: "csv" | "xlsx") => {
    setDownloadError(null);
    try {
      const { rowsToCsv, sheetsToXlsx, DEFAULT_CSV_OPTIONS } = await sheetDomain();
      if (kind === "csv") saveOutput({ name: outputName(file!.name, "csv", "-tables"), bytes: rowsToCsv(combined, DEFAULT_CSV_OPTIONS), mime: "text/csv;charset=utf-8" });
      else saveOutput({ name: outputName(file!.name, "xlsx", "-tables"), bytes: await sheetsToXlsx([{ name: "Tables", rows: combined }], { detectTypes, headerRow: true }), mime: MIME_XLSX });
    } catch (e) {
      setDownloadError(e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <div className="space-y-4">
      <FilePicker file={file} onFile={(f) => (conv.reset(), setFile(f))} onReset={reset} accept={PDF_ACCEPT} maxBytes={LIMITS.pdfText} title="Drop a PDF with tables or click to choose" hint={`PDF with selectable text · up to ${formatBytes(LIMITS.pdfText)} · ${PRIVACY}`} />
      <ErrorText>{pdf.error}</ErrorText>
      {file && pages !== null && (
        <Panel title="Find tables">
          <div className="flex flex-wrap items-end gap-5">
            <TextField label={`Pages (empty = all ${pages})`} value={range} onChange={setRange} mono className="w-48" placeholder="e.g. 2-4" />
            <Segmented label="Column gap" value={gap} onValueChange={setGap} options={[{ value: "0.8", label: "Narrow", title: "Split columns on small gaps" }, { value: "1.2", label: "Normal" }, { value: "2", label: "Wide", title: "Only split on large gaps" }]} />
            <Toggle checked={mergeWrapped} onChange={setMergeWrapped} label="Join wrapped cell text">
              Join wrapped cell text
            </Toggle>
          </div>
          {parsed.error && <p className="mt-2 text-xs text-destructive">{parsed.error}</p>}
          <div className="mt-4 flex justify-end">
            <Button
              variant="primary"
              loading={conv.busy}
              disabled={Boolean(parsed.error)}
              onClick={() =>
                void conv.run(async (report) => {
                  const { extractPdfText, tablesFromPages } = await pdfDomain();
                  const res = await extractPdfText(file, { pages: parsed.pages.map((p) => p + 1), onProgress: (d, t) => report(d, t, `Reading page ${d} of ${t}…`) });
                  if (res.imageOnlyPages.length === res.pages.length) throw new Error("These pages have no extractable text (probably scanned). Toolnest has no OCR, so tables in images cannot be read.");
                  return { tables: tablesFromPages(res.pages, { gapFactor: Number(gap), mergeWrapped, dropRepeatedHeaders: dropHeaders }), imageOnly: res.imageOnlyPages };
                })
              }
            >
              Find tables
            </Button>
          </div>
          <ProgressBar progress={conv.progress} />
        </Panel>
      )}
      <ErrorText>{conv.error}</ErrorText>
      {conv.result && conv.result.tables.length === 0 && <Warnings title="No tables found" items={["No aligned columns were found on these pages. Try the “Narrow” column gap or another page range. Tables drawn as images (or scanned pages) can't be read without OCR."]} />}
      {conv.result && conv.result.tables.length > 0 && (
        <>
          <Warnings
            title="Check the result"
            items={[
              ...(conv.result.imageOnly.length ? [`Page${conv.result.imageOnly.length === 1 ? "" : "s"} ${conv.result.imageOnly.join(", ")} had no text (probably scanned) and ${conv.result.imageOnly.length === 1 ? "was" : "were"} skipped.`] : []),
              "Tables are rebuilt from text positions. Merged cells, multi-line cells and columns without clear gaps may need tidying.",
            ]}
          />
          <Panel title={`${conv.result.tables.length} table${conv.result.tables.length === 1 ? "" : "s"} found`}>
            <fieldset className="flex flex-wrap gap-2">
              <legend className="sr-only">Tables to include</legend>
              {conv.result.tables.map((t, i) => (
                <label key={i} className="flex items-center gap-1.5 rounded-md border border-border px-2 py-1 text-[13px]">
                  <input type="checkbox" checked={!off.includes(i)} onChange={(e) => setExcluded({ result: conv.result, tables: e.target.checked ? off.filter((x) => x !== i) : [...off, i] })} />
                  Page {t.page} · {t.rows.length} rows × {t.rows[0]?.length ?? 0} columns
                </label>
              ))}
            </fieldset>
            <div className="mt-4 flex flex-wrap items-center gap-5">
              <Toggle checked={dropHeaders} onChange={setDropHeaders} label="Remove repeated header rows">
                Remove repeated header rows
              </Toggle>
              <Toggle checked={detectTypes} onChange={setDetectTypes} label="XLSX: store plain numbers as numbers">
                XLSX: store plain numbers as numbers
              </Toggle>
              <div className="ml-auto flex gap-2">
                <Button variant="secondary" disabled={!combined.length} onClick={() => void download("csv")}>
                  Download CSV
                </Button>
                <Button variant="primary" disabled={!combined.length} onClick={() => void download("xlsx")}>
                  Download XLSX
                </Button>
              </div>
            </div>
            <ErrorText className="mt-3">{downloadError}</ErrorText>
          </Panel>
          {combined.length > 0 && <GridPreview rows={combined} caption="Extracted table preview" />}
          <Button size="sm" variant="ghost" onClick={reset}>
            Start over
          </Button>
        </>
      )}
    </div>
  );
}

/* ================================ PDF optimise ================================ */

export function PdfOptimizeTool() {
  const [file, setFile] = useState<LoadedFile | null>(null);
  const info = useAsync(file, async (f) => {
    const { inspectForOptimize, describeExtras } = await import("../domain/optimize");
    const i = await inspectForOptimize(f);
    return { ...i, lose: describeExtras(i.extras) };
  });
  const [level, setLevelRaw] = useState<"safe" | "rebuild">("safe");
  const [removeMetadata, setRemoveMetadataRaw] = useState(false);
  const conv = useConversion<{ out: OutputFile; before: number; after: number; smaller: boolean; removed: string[] }>();
  const setLevel = (v: "safe" | "rebuild") => (conv.reset(), setLevelRaw(v));
  const setRemoveMetadata = (v: boolean) => (conv.reset(), setRemoveMetadataRaw(v));
  const reset = () => {
    conv.reset();
    setFile(null);
  };
  const r = conv.result;
  return (
    <div className="space-y-4">
      <FilePicker file={file} onFile={(f) => (conv.reset(), setFile(f))} onReset={reset} accept={PDF_ACCEPT} maxBytes={LIMITS.pdf} title="Drop a PDF or click to choose" hint={`PDF up to ${formatBytes(LIMITS.pdf)} · lossless: images are never re-compressed · ${PRIVACY}`} />
      <ErrorText>{info.error}</ErrorText>
      {file && info.value && (
        <Panel title={`Optimise ${info.value.pageCount} page${info.value.pageCount === 1 ? "" : "s"}`}>
          <Segmented
            label="Optimisation level"
            value={level}
            onValueChange={setLevel}
            options={[
              { value: "safe", label: "Safe re-save" },
              { value: "rebuild", label: "Rebuild pages" },
            ]}
          />
          <p className="mt-3 text-[13px] text-muted-foreground text-pretty">
            {level === "safe" ? "Re-saves the PDF with compressed object streams. Everything is kept." : "Copies only the pages into a fresh file, removing data nothing uses (old edits, orphaned images and fonts). Usually smaller."}
          </p>
          {level === "rebuild" && info.value.lose.length > 0 && (
            <div className="mt-3">
              <Warnings title="This PDF will lose" items={info.value.lose.map((l) => `Its ${l}.`)} />
            </div>
          )}
          <div className="mt-4">
            <Toggle checked={removeMetadata} onChange={setRemoveMetadata} label="Remove document properties">
              Remove document properties (title, author, software)
            </Toggle>
          </div>
          <div className="mt-4 flex justify-end">
            <Button
              variant="primary"
              loading={conv.busy}
              onClick={() =>
                void conv.run(async () => {
                  const { optimizePdf } = await import("../domain/optimize");
                  const res = await optimizePdf(file, level, { removeMetadata });
                  return { ...res, out: { name: outputName(file.name, "pdf", "-optimized"), bytes: res.bytes, mime: "application/pdf" } };
                })
              }
            >
              Optimise
            </Button>
          </div>
        </Panel>
      )}
      <ErrorText>{conv.error}</ErrorText>
      {r &&
        (r.smaller || removeMetadata ? (
          <>
            {r.removed.length > 0 && <Warnings title="Removed" items={r.removed.map((x) => `${x[0]!.toUpperCase()}${x.slice(1)}.`)} />}
            <ResultCard
              files={[r.out]}
              summary={r.smaller ? `${formatBytes(r.before)} → ${formatBytes(r.after)} (${Math.max(1, Math.round((1 - r.after / r.before) * 100))}% smaller).` : `Properties removed. The file is ${formatBytes(r.after)} (it was ${formatBytes(r.before)}; this PDF was already compact).`}
              onReset={reset}
            />
          </>
        ) : (
          <Warnings
            title="No smaller file was produced"
            items={[`This PDF is already compact: the optimised version would be ${formatBytes(r.after)} versus ${formatBytes(r.before)} now, so no file is offered. ${level === "safe" ? "Try “Rebuild pages”." : "Most of its size is probably images, which Toolnest does not re-compress (that would lower quality)."}`]}
          />
        ))}
    </div>
  );
}

/* ================================ File inspector ================================ */

export function FileInspectorTool() {
  const [file, setFile] = useState<LoadedFile | null>(null);
  const report = useAsync(file, inspectFile);
  const r = report.value;
  return (
    <div className="space-y-4">
      <FilePicker file={file} onFile={setFile} onReset={() => setFile(null)} accept="*/*" maxBytes={LIMITS.inspect} title="Drop any file or click to choose" hint={`Any file up to ${formatBytes(LIMITS.inspect)} · identified from its contents, not its name · ${PRIVACY}`} />
      {report.loading && (
        <p className="text-sm text-muted-foreground" role="status">
          Checking…
        </p>
      )}
      <ErrorText>{report.error}</ErrorText>
      {file && r && (
        <>
          <ErrorText>{r.error ? `Problem found: ${r.error}` : null}</ErrorText>
          <Warnings items={r.warnings} title="Warnings" />
          <Panel title="File information">
            <dl className="grid grid-cols-1 gap-x-6 gap-y-1 text-sm sm:grid-cols-[12rem_1fr] sm:gap-y-2">
              {[
                { label: "Name", value: r.name },
                { label: "Size", value: `${formatBytes(r.size)} (${r.size.toLocaleString()} bytes)` },
                { label: "Actual format", value: r.formatLabel },
                { label: "Extension", value: r.extension ? `.${r.extension}${r.extensionMismatch ? " — doesn't match the contents" : ""}` : "(none)" },
                { label: "Type reported by browser", value: r.browserType },
                ...r.details,
                { label: "Validation", value: r.error ? "Failed" : "Passed" },
              ].map((d) => (
                <div key={d.label} className="contents">
                  <dt className="text-muted-foreground">{d.label}</dt>
                  <dd className="mb-2 break-all sm:mb-0">{d.value}</dd>
                </div>
              ))}
            </dl>
          </Panel>
          {r.convertWith.length > 0 && (
            <Panel title="Convert this file">
              <ul className="flex flex-wrap gap-2">
                {r.convertWith.map((slug) => {
                  const t = TOOL_BY_SLUG.get(slug);
                  return t ? (
                    <li key={slug}>
                      <Link href={toolHref(t)} className="inline-flex items-center rounded-md border border-border px-3 py-1.5 text-[13px] hover:bg-accent focus-visible:outline-2 focus-visible:outline-ring">
                        {t.name}
                      </Link>
                    </li>
                  ) : null;
                })}
              </ul>
            </Panel>
          )}
        </>
      )}
    </div>
  );
}
