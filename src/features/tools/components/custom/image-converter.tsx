"use client";

import { useEffect, useState } from "react";
import { Download, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Segmented, Slider } from "@/components/ui/primitives";
import { downloadBlob } from "@/lib/export/download";
import { canvasToBlob, loadImage, RASTER_FORMATS, renderToCanvas, replaceExtension, supportsWebpEncoding, type RasterFormat } from "@/lib/export/image";
import { formatBytes } from "@/lib/utils";
import { ImageDropzone } from "./image-dropzone";
import { Panel } from "./shared";

export default function ImageConverterTool() {
  const [file, setFile] = useState<File | null>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [format, setFormat] = useState<RasterFormat>("image/webp");
  const [quality, setQuality] = useState(0.85);
  const [bg, setBg] = useState("#ffffff");
  const [result, setResult] = useState<{ blob: Blob; url: string; key: string; img: HTMLImageElement } | null>(null);
  const fmt = RASTER_FORMATS.find((f) => f.value === format)!;

  useEffect(() => {
    if (!file) return;
    let cancelled = false;
    let loaded: HTMLImageElement | null = null;
    loadImage(file)
      .then((i) => { if (cancelled) URL.revokeObjectURL(i.src); else { loaded = i; setImg(i); } })
      .catch((e) => !cancelled && toast.error(e.message));
    return () => {
      cancelled = true;
      if (loaded) URL.revokeObjectURL(loaded.src);
    };
  }, [file]);

  // Each encode is tagged with the settings that produced it; "busy" means the
  // latest settings haven't produced a result yet.
  const settingsKey = `${format}|${quality}|${bg}`;
  useEffect(() => {
    if (!img) return;
    let cancelled = false;
    const canvas = renderToCanvas(img, img.naturalWidth, img.naturalHeight, format === "image/jpeg" ? bg : undefined);
    canvasToBlob(canvas, format, fmt.lossy ? quality : undefined).then(
      (blob) => {
        if (cancelled) return;
        setResult({ blob, url: URL.createObjectURL(blob), key: `${format}|${quality}|${bg}`, img });
      },
      (e) => !cancelled && toast.error(e.message),
    );
    return () => {
      cancelled = true;
    };
  }, [img, format, quality, bg, fmt.lossy]);
  useEffect(() => () => { if (result) URL.revokeObjectURL(result.url); }, [result]);
  const busy = Boolean(img) && (result?.key !== settingsKey || result?.img !== img);

  const webp = typeof document !== "undefined" ? supportsWebpEncoding() : true;

  if (!file || !img) return <ImageDropzone onFile={setFile} className="min-h-72" />;

  const change = result ? Math.round(((result.blob.size - file.size) / file.size) * 100) : 0;

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
      <div className="grid gap-4 sm:grid-cols-2">
        {[
          { title: `Original · ${file.type.replace("image/", "").toUpperCase()}`, src: img.src, size: file.size },
          { title: `Converted · ${fmt.label}`, src: result?.url, size: result?.blob.size },
        ].map((p) => (
          <figure key={p.title} className="overflow-hidden rounded-xl border border-border bg-surface shadow-xs">
            <div className="checkerboard flex aspect-square items-center justify-center p-2">{p.src && <img src={p.src} alt={p.title} className="max-h-full max-w-full object-contain" />}</div>
            <figcaption className="flex justify-between border-t border-border px-3 py-2 text-xs">
              <span className="font-medium">{p.title}</span>
              <span className="tabular-nums text-muted-foreground">{p.size ? formatBytes(p.size) : "…"}</span>
            </figcaption>
          </figure>
        ))}
      </div>
      <Panel title="Output">
        <div className="space-y-5">
          <Segmented label="Format" value={format} onValueChange={setFormat} options={RASTER_FORMATS.filter((f) => f.value !== "image/webp" || webp).map((f) => ({ value: f.value, label: f.label }))} />
          {fmt.lossy && (
            <div>
              <span id="ic-quality" className="text-[13px] font-medium">
                Quality · {Math.round(quality * 100)}%
              </span>
              <Slider aria-labelledby="ic-quality" thumbLabel="Quality" min={0.1} max={1} step={0.01} value={[quality]} onValueChange={([v]) => setQuality(v ?? 0.85)} className="mt-2" />
            </div>
          )}
          {format === "image/jpeg" && (
            <label className="flex items-center gap-2 text-[13px] font-medium">
              <span className="relative size-8 overflow-hidden rounded-md border border-border" style={{ background: bg }}>
                <input type="color" value={bg} onChange={(e) => setBg(e.target.value)} className="absolute inset-0 cursor-pointer opacity-0" aria-label="Background for transparent areas" />
              </span>
              Fill transparent areas (JPEG has no transparency)
            </label>
          )}
          <p className="text-sm">
            {img.naturalWidth} × {img.naturalHeight}px ·{" "}
            {result && <span className={change <= 0 ? "text-success" : "text-warning"}>{change <= 0 ? `${Math.abs(change)}% smaller` : `${change}% larger`}</span>}
          </p>
          <div className="flex gap-2">
            <Button variant="primary" className="flex-1" disabled={!result || busy} loading={busy} onClick={() => result && downloadBlob(result.blob, replaceExtension(file.name, fmt.ext))}>
              <Download /> Download {fmt.label}
            </Button>
            <Button variant="secondary" onClick={() => { setFile(null); setImg(null); setResult(null); }}>
              <RefreshCw /> New
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">Metadata such as EXIF location data is not copied to the converted image.</p>
        </div>
      </Panel>
    </div>
  );
}
