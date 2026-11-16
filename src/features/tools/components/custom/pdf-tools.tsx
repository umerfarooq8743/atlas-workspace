"use client";

import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowDown, ArrowUp, FileText, Image as ImageIcon, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { Segmented, Slider, Switch } from "@/components/ui/primitives";
import { downloadBlob, safeFilename } from "@/lib/export/download";
import { formatBytes } from "@/lib/utils";
import {
  addPageNumbers,
  addWatermark,
  describePageSize,
  extractPages,
  imagesToPdf,
  mergePdfs,
  MAX_PDF_BYTES,
  parsePageRanges,
  readPdfInfo,
  rotatePages,
  splitEvery,
  textToPdf,
  writePdfMetadata,
  type ImageInput,
  type ImagePageSize,
  type NumberPosition,
  type PdfInfo,
} from "../../transformations/pdf";
import { ErrorText, FileDrop, isPdfFile, NumberField, PrivacyNote, SelectField, TextField, ToolBar } from "./kit";
import { Panel } from "./shared";

/* --------------------------------- Shared bits -------------------------------- */

interface LoadedPdf {
  file: File;
  bytes: Uint8Array;
  info: PdfInfo;
}

const LIMITS = "PDF up to 100 MB · processed on your device · password-protected PDFs are not supported";

function saveBytes(bytes: Uint8Array, name: string) {
  downloadBlob(new Blob([bytes.slice().buffer], { type: "application/pdf" }), `${safeFilename(name, "document")}.pdf`);
}

function baseName(file: File) {
  return file.name.replace(/\.pdf$/i, "");
}

async function loadFile(file: File): Promise<LoadedPdf> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  const info = await readPdfInfo(bytes);
  return { file, bytes, info };
}

/** Loads a single PDF and renders `children` once it is ready. */
function SinglePdf({ children }: { children: (pdf: LoadedPdf, reset: () => void) => ReactNode }) {
  const [pdf, setPdf] = useState<LoadedPdf | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const onFiles = async (files: File[]) => {
    const f = files[0];
    if (!f) return;
    setLoading(true);
    setError(null);
    try {
      setPdf(await loadFile(f));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not read this PDF.");
    } finally {
      setLoading(false);
    }
  };

  if (!pdf) {
    return (
      <div className="space-y-3">
        <FileDrop accept="application/pdf,.pdf" maxBytes={MAX_PDF_BYTES} validate={isPdfFile} onFiles={(f) => void onFiles(f)} title={loading ? "Reading PDF…" : "Drop a PDF or click to choose"} hint={LIMITS} />
        <ErrorText>{error}</ErrorText>
      </div>
    );
  }
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface px-4 py-3 shadow-xs">
        <FileText className="size-5 text-primary" aria-hidden />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{pdf.file.name}</p>
          <p className="text-xs text-muted-foreground">
            {pdf.info.pageCount} page{pdf.info.pageCount === 1 ? "" : "s"} · {formatBytes(pdf.file.size)} · {pdf.info.pages[0] ? describePageSize(pdf.info.pages[0].width, pdf.info.pages[0].height) : ""}
          </p>
        </div>
        <Button size="sm" variant="secondary" onClick={() => setPdf(null)}>
          Choose another
        </Button>
      </div>
      {children(pdf, () => setPdf(null))}
    </div>
  );
}

function useRunner() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const run = useCallback(async (fn: () => Promise<void>) => {
    setBusy(true);
    setError(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }, []);
  return { busy, error, run };
}

/* ------------------------------------ Merge ----------------------------------- */

export function PdfMergeTool() {
  const [files, setFiles] = useState<Array<{ id: string; file: File; pages: number | null }>>([]);
  const { busy, error, run } = useRunner();

  const add = async (list: File[]) => {
    const added = await Promise.all(
      list.map(async (file) => {
        try {
          const info = await readPdfInfo(new Uint8Array(await file.arrayBuffer()));
          return { id: `${file.name}-${file.size}-${Math.random()}`, file, pages: info.pageCount };
        } catch (e) {
          toast.error(`${file.name}: ${e instanceof Error ? e.message : "unreadable"}`);
          return null;
        }
      }),
    );
    setFiles((f) => [...f, ...added.filter((x): x is NonNullable<typeof x> => x !== null)]);
  };
  const move = (i: number, d: -1 | 1) =>
    setFiles((f) => {
      const n = [...f];
      const j = i + d;
      if (j < 0 || j >= n.length) return f;
      [n[i], n[j]] = [n[j]!, n[i]!];
      return n;
    });
  const total = files.reduce((s, f) => s + (f.pages ?? 0), 0);

  return (
    <div className="space-y-4">
      <FileDrop accept="application/pdf,.pdf" multiple maxBytes={MAX_PDF_BYTES} validate={isPdfFile} onFiles={(f) => void add(f)} title="Drop PDFs or click to add" hint={LIMITS} />
      {files.length > 0 && (
        <Panel title={`${files.length} file${files.length === 1 ? "" : "s"} · ${total} pages`}>
          <ol className="divide-y divide-border">
            {files.map((f, i) => (
              <li key={f.id} className="flex items-center gap-3 py-2">
                <span className="w-6 text-center text-xs text-muted-foreground tabular-nums">{i + 1}</span>
                <span className="min-w-0 flex-1 truncate text-sm">{f.file.name}</span>
                <span className="text-xs text-muted-foreground">{f.pages} pp · {formatBytes(f.file.size)}</span>
                <Button size="icon-xs" variant="subtle" aria-label={`Move ${f.file.name} up`} disabled={i === 0} onClick={() => move(i, -1)}>
                  <ArrowUp />
                </Button>
                <Button size="icon-xs" variant="subtle" aria-label={`Move ${f.file.name} down`} disabled={i === files.length - 1} onClick={() => move(i, 1)}>
                  <ArrowDown />
                </Button>
                <Button size="icon-xs" variant="subtle" aria-label={`Remove ${f.file.name}`} onClick={() => setFiles((all) => all.filter((x) => x.id !== f.id))}>
                  <Trash2 />
                </Button>
              </li>
            ))}
          </ol>
          <div className="mt-4 flex items-center justify-end gap-2">
            <Button variant="secondary" onClick={() => setFiles([])}>
              Clear
            </Button>
            <Button
              variant="primary"
              loading={busy}
              disabled={files.length < 2}
              onClick={() =>
                void run(async () => {
                  const bytes = await mergePdfs(await Promise.all(files.map(async (f) => new Uint8Array(await f.file.arrayBuffer()))));
                  saveBytes(bytes, "merged");
                  toast.success(`Merged ${files.length} PDFs (${formatBytes(bytes.byteLength)})`);
                })
              }
            >
              Merge &amp; download
            </Button>
          </div>
        </Panel>
      )}
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

/* ------------------------------------ Split ----------------------------------- */

export function PdfSplitTool() {
  const [mode, setMode] = useState<"ranges" | "every">("ranges");
  const [ranges, setRanges] = useState("1-2, 4");
  const [every, setEvery] = useState<number | "">(1);
  const { busy, error, run } = useRunner();
  return (
    <SinglePdf>
      {(pdf) => {
        const parsed = parsePageRanges(ranges, pdf.info.pageCount);
        return (
          <Panel title="Split or extract pages">
            <Segmented label="Mode" value={mode} onValueChange={setMode} options={[{ value: "ranges", label: "Extract pages" }, { value: "every", label: "Split every N pages" }]} />
            <div className="mt-4 max-w-md">
              {mode === "ranges" ? (
                <>
                  <TextField label={`Pages (1–${pdf.info.pageCount}), e.g. 1-3, 5, 8-`} value={ranges} onChange={setRanges} mono />
                  <p className="mt-2 text-xs text-muted-foreground">{parsed.error ?? `${parsed.pages.length} page${parsed.pages.length === 1 ? "" : "s"} selected, in this order. Use 5-1 to reverse.`}</p>
                </>
              ) : (
                <NumberField label="Pages per file" value={every} min={1} max={pdf.info.pageCount} onChange={setEvery} hint={`Creates ${Math.ceil(pdf.info.pageCount / Math.max(1, Number(every) || 1))} files, downloaded one after another.`} />
              )}
            </div>
            <div className="mt-4 flex justify-end">
              <Button
                variant="primary"
                loading={busy}
                disabled={mode === "ranges" ? Boolean(parsed.error) || parsed.pages.length === 0 : !every}
                onClick={() =>
                  void run(async () => {
                    if (mode === "ranges") {
                      saveBytes(await extractPages(pdf.bytes, parsed.pages), `${baseName(pdf.file)}-pages`);
                      toast.success("Extracted pages downloaded");
                    } else {
                      const parts = await splitEvery(pdf.bytes, Number(every));
                      parts.forEach((p, i) => saveBytes(p, `${baseName(pdf.file)}-part-${i + 1}`));
                      toast.success(`Downloaded ${parts.length} files`);
                    }
                  })
                }
              >
                {mode === "ranges" ? "Extract & download" : "Split & download"}
              </Button>
            </div>
            <ErrorText className="mt-3">{error}</ErrorText>
          </Panel>
        );
      }}
    </SinglePdf>
  );
}

/* ------------------------------------ Rotate ---------------------------------- */

export function PdfRotateTool() {
  const [angle, setAngle] = useState<"90" | "180" | "270">("90");
  const [pages, setPages] = useState("");
  const { busy, error, run } = useRunner();
  return (
    <SinglePdf>
      {(pdf) => {
        const parsed = parsePageRanges(pages, pdf.info.pageCount);
        return (
          <Panel title="Rotate pages">
            <div className="flex flex-wrap items-end gap-5">
              <Segmented label="Rotation" value={angle} onValueChange={setAngle} options={[{ value: "90", label: "90° ↻" }, { value: "180", label: "180°" }, { value: "270", label: "90° ↺" }]} />
              <TextField label="Pages (empty = all)" value={pages} onChange={setPages} mono className="w-56" />
            </div>
            {parsed.error && <p className="mt-2 text-xs text-destructive">{parsed.error}</p>}
            <div className="mt-4 flex justify-end">
              <Button
                variant="primary"
                loading={busy}
                disabled={Boolean(parsed.error)}
                onClick={() =>
                  void run(async () => {
                    saveBytes(await rotatePages(pdf.bytes, Number(angle) as 90, parsed.pages), `${baseName(pdf.file)}-rotated`);
                    toast.success("Rotated PDF downloaded");
                  })
                }
              >
                Rotate &amp; download
              </Button>
            </div>
            <ErrorText className="mt-3">{error}</ErrorText>
          </Panel>
        );
      }}
    </SinglePdf>
  );
}

/* --------------------------------- Page numbers -------------------------------- */

export function PdfPageNumbersTool() {
  const [position, setPosition] = useState<NumberPosition>("bottom-center");
  const [format, setFormat] = useState("Page {n} of {total}");
  const [size, setSize] = useState<number | "">(10);
  const [start, setStart] = useState<number | "">(1);
  const [skipFirst, setSkipFirst] = useState(false);
  const { busy, error, run } = useRunner();
  return (
    <SinglePdf>
      {(pdf) => (
        <Panel title="Page number style">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <SelectField
              label="Position"
              value={position}
              onChange={(v) => setPosition(v as NumberPosition)}
              options={["bottom-center", "bottom-right", "bottom-left", "top-center", "top-right", "top-left"].map((p) => ({ value: p, label: p.replace("-", " ") }))}
            />
            <TextField label="Format ({n}, {total})" value={format} onChange={setFormat} />
            <NumberField label="Font size" value={size} min={6} max={36} onChange={setSize} suffix="pt" />
            <NumberField label="Start at" value={start} min={0} onChange={setStart} />
          </div>
          <label className="mt-4 flex items-center gap-2 text-sm">
            <Switch checked={skipFirst} onCheckedChange={setSkipFirst} /> Skip the first page (cover)
          </label>
          <div className="mt-4 flex justify-end">
            <Button
              variant="primary"
              loading={busy}
              disabled={!format.trim() || !size}
              onClick={() =>
                void run(async () => {
                  saveBytes(await addPageNumbers(pdf.bytes, { position, format, fontSize: Number(size), startAt: Number(start) || 0, skipFirst, margin: 28 }), `${baseName(pdf.file)}-numbered`);
                  toast.success("Numbered PDF downloaded");
                })
              }
            >
              Add numbers &amp; download
            </Button>
          </div>
          <ErrorText className="mt-3">{error}</ErrorText>
        </Panel>
      )}
    </SinglePdf>
  );
}

/* ---------------------------------- Watermark --------------------------------- */

export function PdfWatermarkTool() {
  const [text, setText] = useState("CONFIDENTIAL");
  const [size, setSize] = useState<number | "">(60);
  const [opacity, setOpacity] = useState(0.18);
  const [angle, setAngle] = useState<number | "">(45);
  const [color, setColor] = useState("#c0262d");
  const { busy, error, run } = useRunner();
  return (
    <SinglePdf>
      {(pdf) => (
        <Panel title="Watermark">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <TextField label="Text" value={text} onChange={setText} />
            <NumberField label="Font size" value={size} min={8} max={200} onChange={setSize} suffix="pt" />
            <NumberField label="Angle" value={angle} min={-90} max={90} onChange={setAngle} suffix="°" />
            <label className="flex flex-col gap-1.5 text-[13px] font-medium">
              Colour
              <input type="color" value={color} onChange={(e) => setColor(e.target.value)} className="h-9 w-full cursor-pointer rounded-md border border-input bg-surface" aria-label="Watermark colour" />
            </label>
          </div>
          <label className="mt-4 flex max-w-sm flex-col gap-2 text-[13px]">
            Opacity {Math.round(opacity * 100)}%
            <Slider min={0.05} max={1} step={0.05} value={[opacity]} onValueChange={([v]) => setOpacity(v ?? 0.2)} aria-label="Opacity" />
          </label>
          <p className="mt-3 text-xs text-muted-foreground">Uses a standard PDF font, so characters outside Western European alphabets are replaced with “?”.</p>
          <div className="mt-4 flex justify-end">
            <Button
              variant="primary"
              loading={busy}
              disabled={!text.trim()}
              onClick={() =>
                void run(async () => {
                  saveBytes(await addWatermark(pdf.bytes, { text, fontSize: Number(size) || 60, opacity, angle: Number(angle) || 0, color }), `${baseName(pdf.file)}-watermarked`);
                  toast.success("Watermarked PDF downloaded");
                })
              }
            >
              Apply &amp; download
            </Button>
          </div>
          <ErrorText className="mt-3">{error}</ErrorText>
        </Panel>
      )}
    </SinglePdf>
  );
}

/* --------------------------------- Images → PDF -------------------------------- */

/** Browsers can decode many formats; pdf-lib embeds PNG/JPEG, so others are re-encoded as PNG. */
async function toEmbeddable(file: File): Promise<ImageInput> {
  if (file.type === "image/png" || file.type === "image/jpeg") return { bytes: new Uint8Array(await file.arrayBuffer()), type: file.type };
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = bitmap.width;
  canvas.height = bitmap.height;
  canvas.getContext("2d")!.drawImage(bitmap, 0, 0);
  const blob = await new Promise<Blob>((res, rej) => canvas.toBlob((b) => (b ? res(b) : rej(new Error("Could not convert image"))), "image/png"));
  return { bytes: new Uint8Array(await blob.arrayBuffer()), type: "image/png" };
}

export function ImageToPdfTool() {
  const [images, setImages] = useState<Array<{ id: string; file: File; url: string }>>([]);
  const imageUrls = useRef(new Set<string>());
  useEffect(() => {
    const urls = imageUrls.current;
    return () => { urls.forEach((url) => URL.revokeObjectURL(url)); urls.clear(); };
  }, []);
  const [size, setSize] = useState<ImagePageSize>("a4");
  const [landscape, setLandscape] = useState(false);
  const [margin, setMargin] = useState<number | "">(24);
  const { busy, error, run } = useRunner();
  return (
    <div className="space-y-4">
      <FileDrop
        accept="image/*"
        multiple
        maxBytes={40 * 1024 * 1024}
        validate={(f) => (f.type.startsWith("image/") ? null : `“${f.name}” is not an image.`)}
        onFiles={(files) => {
          const added = files.map((file) => {
            const url = URL.createObjectURL(file);
            imageUrls.current.add(url);
            return { id: `${file.name}-${Math.random()}`, file, url };
          });
          setImages((list) => [...list, ...added]);
        }}
        title="Drop images or click to add"
        hint="PNG, JPEG, WebP, GIF… · one image per page · processed on your device"
      />
      {images.length > 0 && (
        <>
          <ToolBar>
            <Segmented label="Page size" value={size} onValueChange={setSize} options={[{ value: "a4", label: "A4" }, { value: "letter", label: "Letter" }, { value: "fit", label: "Fit image" }]} />
            {size !== "fit" && (
              <label className="flex items-center gap-2 text-[13px]">
                <Switch checked={landscape} onCheckedChange={setLandscape} /> Landscape
              </label>
            )}
            <NumberField label="Margin" value={margin} min={0} max={144} onChange={setMargin} suffix="pt" className="w-28" />
            <Button
              variant="primary"
              className="ml-auto"
              loading={busy}
              onClick={() =>
                void run(async () => {
                  const inputs = await Promise.all(images.map((i) => toEmbeddable(i.file)));
                  saveBytes(await imagesToPdf(inputs, size, Number(margin) || 0, landscape), "images");
                  toast.success(`Created a ${images.length}-page PDF`);
                })
              }
            >
              Create PDF
            </Button>
          </ToolBar>
          <ol className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {images.map((img, i) => (
              <li key={img.id} className="group relative overflow-hidden rounded-lg border border-border bg-surface">
                <div className="checkerboard flex aspect-[3/4] items-center justify-center p-2">
                  <img src={img.url} alt={img.file.name} className="max-h-full max-w-full object-contain" />
                </div>
                <div className="flex items-center gap-1 border-t border-border px-1.5 py-1">
                  <span className="flex-1 truncate text-[11px]">
                    {i + 1}. {img.file.name}
                  </span>
                  <Button
                    size="icon-xs"
                    variant="subtle"
                    aria-label={`Move ${img.file.name} earlier`}
                    disabled={i === 0}
                    onClick={() =>
                      setImages((l) => {
                        const n = [...l];
                        [n[i - 1], n[i]] = [n[i]!, n[i - 1]!];
                        return n;
                      })
                    }
                  >
                    <ArrowUp />
                  </Button>
                  <Button
                    size="icon-xs"
                    variant="subtle"
                    aria-label={`Remove ${img.file.name}`}
                    onClick={() => {
                      URL.revokeObjectURL(img.url);
                      imageUrls.current.delete(img.url);
                      setImages((l) => l.filter((x) => x.id !== img.id));
                    }}
                  >
                    <Trash2 />
                  </Button>
                </div>
              </li>
            ))}
          </ol>
        </>
      )}
      {images.length === 0 && (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <ImageIcon className="size-4" aria-hidden /> Add one or more images to build a PDF.
        </p>
      )}
      <ErrorText>{error}</ErrorText>
    </div>
  );
}

/* ---------------------------------- Metadata ---------------------------------- */

export function PdfMetadataTool() {
  const { busy, error, run } = useRunner();
  return (
    <SinglePdf>
      {(pdf) => <MetadataEditor pdf={pdf} busy={busy} error={error} run={run} />}
    </SinglePdf>
  );
}

function MetadataEditor({ pdf, busy, error, run }: { pdf: LoadedPdf; busy: boolean; error: string | null; run: (fn: () => Promise<void>) => Promise<void> }) {
  const [meta, setMeta] = useState({ title: pdf.info.title ?? "", author: pdf.info.author ?? "", subject: pdf.info.subject ?? "", keywords: pdf.info.keywords ?? "" });
  const date = (d?: Date) => (d ? d.toLocaleString() : "—");
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel title="Document information">
        <dl className="grid grid-cols-[8rem_1fr] gap-y-2 text-sm">
          {[
            ["Pages", String(pdf.info.pageCount)],
            ["Creator", pdf.info.creator || "—"],
            ["Producer", pdf.info.producer || "—"],
            ["Created", date(pdf.info.creationDate)],
            ["Modified", date(pdf.info.modificationDate)],
            ["File size", formatBytes(pdf.file.size)],
          ].map(([k, v]) => (
            <div key={k} className="contents">
              <dt className="text-muted-foreground">{k}</dt>
              <dd className="break-all">{v}</dd>
            </div>
          ))}
        </dl>
        <h3 className="mt-5 text-[13px] font-semibold">Page sizes</h3>
        <ul className="scrollbar-thin mt-2 max-h-48 space-y-1 overflow-auto text-xs text-muted-foreground">
          {pdf.info.pages.map((p, i) => (
            <li key={i} className="tabular-nums">
              Page {i + 1}: {describePageSize(p.width, p.height)}
              {p.rotation ? ` · rotated ${p.rotation}°` : ""}
            </li>
          ))}
        </ul>
      </Panel>
      <Panel title="Edit metadata">
        <div className="space-y-3">
          <TextField label="Title" value={meta.title} onChange={(title) => setMeta((m) => ({ ...m, title }))} />
          <TextField label="Author" value={meta.author} onChange={(author) => setMeta((m) => ({ ...m, author }))} />
          <TextField label="Subject" value={meta.subject} onChange={(subject) => setMeta((m) => ({ ...m, subject }))} />
          <TextField label="Keywords (comma-separated)" value={meta.keywords} onChange={(keywords) => setMeta((m) => ({ ...m, keywords }))} />
        </div>
        <div className="mt-4 flex justify-end">
          <Button
            variant="primary"
            loading={busy}
            onClick={() =>
              void run(async () => {
                saveBytes(await writePdfMetadata(pdf.bytes, meta), baseName(pdf.file));
                toast.success("PDF with updated metadata downloaded");
              })
            }
          >
            Save &amp; download
          </Button>
        </div>
        <ErrorText className="mt-3">{error}</ErrorText>
      </Panel>
    </div>
  );
}

/* --------------------------------- Text → PDF --------------------------------- */

export function TextToPdfTool() {
  const [text, setText] = useState("Meeting notes\n\n- Review the quarterly roadmap\n- Ship the new homepage\n- Back up the workspace\n\nToolnest creates this PDF in your browser.");
  const [title, setTitle] = useState("Notes");
  const [mono, setMono] = useState(false);
  const [fontSize, setFontSize] = useState<number | "">(11);
  const [page, setPage] = useState<"a4" | "letter">("a4");
  const { busy, error, run } = useRunner();
  return (
    <div className="space-y-4">
      <ToolBar>
        <TextField label="Document title" value={title} onChange={setTitle} className="w-56" />
        <Segmented label="Font" value={mono ? "mono" : "sans"} onValueChange={(v) => setMono(v === "mono")} options={[{ value: "sans", label: "Helvetica" }, { value: "mono", label: "Courier" }]} />
        <Segmented label="Page" value={page} onValueChange={setPage} options={[{ value: "a4", label: "A4" }, { value: "letter", label: "Letter" }]} />
        <NumberField label="Size" value={fontSize} min={6} max={36} onChange={setFontSize} suffix="pt" className="w-24" />
        <Button
          variant="primary"
          className="ml-auto"
          loading={busy}
          disabled={!text.trim()}
          onClick={() =>
            void run(async () => {
              saveBytes(await textToPdf(text, { fontSize: Number(fontSize) || 11, mono, size: page, title }), title || "document");
              toast.success("PDF downloaded");
            })
          }
        >
          Create PDF
        </Button>
      </ToolBar>
      <label htmlFor="text-to-pdf" className="sr-only">
        Text
      </label>
      <Textarea id="text-to-pdf" value={text} onChange={(e) => setText(e.target.value)} rows={16} className={mono ? "font-mono text-[13px]" : "text-sm"} />
      <ErrorText>{error}</ErrorText>
      <PrivacyNote>Long lines wrap automatically and pages are added as needed. Standard PDF fonts cover Western European characters; others are replaced with “?”.</PrivacyNote>
    </div>
  );
}
