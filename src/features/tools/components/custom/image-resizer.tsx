"use client";

import { useEffect, useState } from "react";
import { Download, Link2, Link2Off, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/primitives";
import { downloadBlob } from "@/lib/export/download";
import { canvasToBlob, loadImage, RASTER_FORMATS, renderToCanvas, replaceExtension, type RasterFormat } from "@/lib/export/image";
import { formatBytes } from "@/lib/utils";
import { ImageDropzone } from "./image-dropzone";
import { Panel } from "./shared";

const MAX_DIM = 12000;

export default function ImageResizerTool() {
  const [file, setFile] = useState<File | null>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [w, setW] = useState(0);
  const [h, setH] = useState(0);
  const [lock, setLock] = useState(true);
  const [format, setFormat] = useState<RasterFormat>("image/png");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!file) return;
    loadImage(file)
      .then((i) => {
        setImg(i);
        setW(i.naturalWidth);
        setH(i.naturalHeight);
        setFormat(file.type === "image/jpeg" ? "image/jpeg" : file.type === "image/webp" ? "image/webp" : "image/png");
      })
      .catch((e) => toast.error(e.message));
  }, [file]);

  if (!file || !img) return <ImageDropzone onFile={setFile} className="min-h-72" />;
  const ratio = img.naturalWidth / img.naturalHeight;

  const setWidth = (v: number) => {
    const n = Math.max(1, Math.min(MAX_DIM, Math.round(v)));
    setW(n);
    if (lock) setH(Math.max(1, Math.round(n / ratio)));
  };
  const setHeight = (v: number) => {
    const n = Math.max(1, Math.min(MAX_DIM, Math.round(v)));
    setH(n);
    if (lock) setW(Math.max(1, Math.round(n * ratio)));
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
      <figure className="overflow-hidden rounded-xl border border-border bg-surface shadow-xs">
        <div className="checkerboard flex h-[28rem] items-center justify-center p-4">
          <img src={img.src} alt="Preview" className="max-h-full max-w-full object-contain" style={{ aspectRatio: `${w} / ${h}` }} />
        </div>
        <figcaption className="border-t border-border px-3 py-2 text-xs text-muted-foreground">
          Original {img.naturalWidth} × {img.naturalHeight}px · {formatBytes(file.size)}
        </figcaption>
      </figure>
      <Panel title="New size">
        <div className="space-y-4">
          <div className="flex items-end gap-2">
            <label className="flex-1 text-[13px] font-medium">
              Width (px)
              <Input type="number" min={1} max={MAX_DIM} value={w} onChange={(e) => setWidth(Number(e.target.value) || 1)} className="mt-1" />
            </label>
            <Button size="icon" variant={lock ? "soft" : "secondary"} onClick={() => setLock((l) => !l)} aria-pressed={lock} aria-label={lock ? "Unlock aspect ratio" : "Lock aspect ratio"}>
              {lock ? <Link2 /> : <Link2Off />}
            </Button>
            <label className="flex-1 text-[13px] font-medium">
              Height (px)
              <Input type="number" min={1} max={MAX_DIM} value={h} onChange={(e) => setHeight(Number(e.target.value) || 1)} className="mt-1" />
            </label>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {[25, 50, 75, 150, 200].map((p) => (
              <Button key={p} size="xs" variant="secondary" onClick={() => setWidth((img.naturalWidth * p) / 100)}>
                {p}%
              </Button>
            ))}
          </div>
          <Segmented label="Format" value={format} onValueChange={setFormat} options={RASTER_FORMATS.map((f) => ({ value: f.value, label: f.label }))} />
          <div className="flex gap-2">
            <Button
              variant="primary"
              className="flex-1"
              loading={busy}
              onClick={async () => {
                setBusy(true);
                try {
                  const canvas = renderToCanvas(img, w, h, format === "image/jpeg" ? "#ffffff" : undefined);
                  const blob = await canvasToBlob(canvas, format, format === "image/png" ? undefined : 0.9);
                  const ext = RASTER_FORMATS.find((f) => f.value === format)!.ext;
                  downloadBlob(blob, replaceExtension(file.name.replace(/\.[^.]+$/, `-${w}x${h}`), ext));
                  toast.success(`Saved ${w} × ${h}px · ${formatBytes(blob.size)}`);
                } catch (e) {
                  toast.error(e instanceof Error ? e.message : "Resize failed");
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Download /> Resize & download
            </Button>
            <Button variant="secondary" onClick={() => { setFile(null); setImg(null); }}>
              <RefreshCw />
            </Button>
          </div>
          {(w > img.naturalWidth || h > img.naturalHeight) && <p className="text-xs text-warning">Upscaling beyond the original size reduces sharpness.</p>}
        </div>
      </Panel>
    </div>
  );
}
