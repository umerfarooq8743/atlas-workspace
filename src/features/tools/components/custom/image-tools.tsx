"use client";

import Link from "next/link";
import { useEffect, useMemo, useRef, useState, type PointerEvent as ReactPointerEvent } from "react";
import { Download, PenTool, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Segmented, Slider, Switch } from "@/components/ui/primitives";
import { downloadBlob, downloadText } from "@/lib/export/download";
import { canvasToBlob, loadImage, RASTER_FORMATS, renderToCanvas, replaceExtension, supportsWebpEncoding, type RasterFormat } from "@/lib/export/image";
import { formatBytes } from "@/lib/utils";
import { applyAspect, aspectLabel, buildIco, centeredCrop, clampCrop, compressionSummary, FAVICON_SIZES, faviconHtml, SOCIAL_SIZES, svgIntrinsicSize, type Rect } from "../../transformations/images";
import { Pane } from "../pane";
import { ImageDropzone } from "./image-dropzone";
import { ErrorText, NumberField, PrivacyNote, ToolBar } from "./kit";
import { Panel, StatGrid } from "./shared";

function useLoadedImage(file: File | null) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    if (!file) return;
    let active = true;
    let loaded: HTMLImageElement | null = null;
    loadImage(file)
      .then((i) => {
        loaded = i;
        if (active) setImg(i);
        else URL.revokeObjectURL(i.src);
      })
      .catch((e: Error) => toast.error(e.message));
    return () => {
      active = false;
      if (loaded) URL.revokeObjectURL(loaded.src);
    };
  }, [file]);
  return file ? img : null;
}

/* --------------------------------- Compressor --------------------------------- */

export function ImageCompressorTool() {
  const [file, setFile] = useState<File | null>(null);
  const img = useLoadedImage(file);
  const [format, setFormat] = useState<RasterFormat>("image/jpeg");
  const [quality, setQuality] = useState(0.72);
  const [maxWidth, setMaxWidth] = useState<number | "">("");
  const [result, setResult] = useState<{ blob: Blob; url: string; width: number; height: number } | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!img) return;
    let cancelled = false;
    const t = setTimeout(async () => {
      try {
        const scale = maxWidth && img.naturalWidth > maxWidth ? Number(maxWidth) / img.naturalWidth : 1;
        const w = Math.round(img.naturalWidth * scale);
        const h = Math.round(img.naturalHeight * scale);
        const canvas = renderToCanvas(img, w, h, format === "image/jpeg" ? "#ffffff" : undefined);
        const blob = await canvasToBlob(canvas, format, quality);
        if (cancelled) return;
        setError(null);
        setResult({ blob, url: URL.createObjectURL(blob), width: w, height: h });
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : "Compression failed");
      }
    }, 150);
    return () => {
      cancelled = true;
      clearTimeout(t);
    };
  }, [img, format, quality, maxWidth]);
  useEffect(() => () => { if (result) URL.revokeObjectURL(result.url); }, [result]);

  if (!file || !img) return <ImageDropzone onFile={setFile} className="min-h-72" />;
  const summary = result ? compressionSummary(file.size, result.blob.size) : null;
  const formats = RASTER_FORMATS.filter((f) => f.lossy && (f.value !== "image/webp" || supportsWebpEncoding()));

  return (
    <div className="space-y-4">
      <ToolBar>
        <Segmented label="Output format" value={format} onValueChange={setFormat} options={formats.map((f) => ({ value: f.value, label: f.label }))} />
        <label className="flex min-w-52 flex-1 flex-col gap-2 text-[13px]">
          Quality {Math.round(quality * 100)}%
          <Slider min={0.1} max={1} step={0.02} value={[quality]} onValueChange={([v]) => setQuality(v ?? 0.72)} aria-label="Quality" />
        </label>
        <NumberField label="Max width (optional)" value={maxWidth} min={16} max={12000} onChange={setMaxWidth} suffix="px" className="w-40" />
        <Button variant="secondary" size="sm" onClick={() => setFile(null)}>
          <RefreshCw /> New image
        </Button>
        <Button variant="primary" size="sm" disabled={!result} onClick={() => result && downloadBlob(result.blob, replaceExtension(file.name, RASTER_FORMATS.find((f) => f.value === format)!.ext))}>
          <Download /> Download
        </Button>
      </ToolBar>
      <ErrorText>{error}</ErrorText>
      {summary && result && (
        <StatGrid
          stats={[
            { label: "Original", value: formatBytes(file.size), hint: `${img.naturalWidth} × ${img.naturalHeight}` },
            { label: "Compressed", value: formatBytes(result.blob.size), hint: `${result.width} × ${result.height}` },
            { label: summary.larger ? "Larger by" : "Saved", value: `${Math.abs(summary.savedPercent)}%`, hint: summary.larger ? "Try a lower quality or another format" : formatBytes(summary.savedBytes) },
          ]}
          className="lg:grid-cols-3"
        />
      )}
      <div className="grid gap-4 md:grid-cols-2">
        {[
          { label: "Original", src: img.src },
          { label: "Compressed preview", src: result?.url },
        ].map((p) => (
          <figure key={p.label} className="overflow-hidden rounded-xl border border-border bg-surface">
            <div className="checkerboard flex h-80 items-center justify-center p-3">{p.src && <img src={p.src} alt={p.label} className="max-h-full max-w-full object-contain" />}</div>
            <figcaption className="border-t border-border px-3 py-2 text-xs text-muted-foreground">{p.label}</figcaption>
          </figure>
        ))}
      </div>
      <PrivacyNote>Re-encoding with the browser&apos;s canvas strips metadata such as EXIF location. Transparent areas become white in JPEG.</PrivacyNote>
    </div>
  );
}

/* ----------------------------------- Cropper ---------------------------------- */

const ASPECTS: Array<{ value: string; label: string; ratio: number | null }> = [
  { value: "free", label: "Free", ratio: null },
  { value: "1:1", label: "1:1", ratio: 1 },
  { value: "4:5", label: "4:5", ratio: 4 / 5 },
  { value: "16:9", label: "16:9", ratio: 16 / 9 },
  { value: "3:2", label: "3:2", ratio: 3 / 2 },
  { value: "4:1", label: "4:1", ratio: 4 },
  { value: "9:16", label: "9:16", ratio: 9 / 16 },
];

export function ImageCropperTool() {
  const [file, setFile] = useState<File | null>(null);
  const img = useLoadedImage(file);
  const [aspect, setAspect] = useState("free");
  const [crop, setCrop] = useState<Rect | null>(null);
  const [format, setFormat] = useState<RasterFormat>("image/png");
  const frame = useRef<HTMLDivElement>(null);
  const drag = useRef<{ mode: "move" | "resize"; startX: number; startY: number; start: Rect } | null>(null);
  const ratio = ASPECTS.find((a) => a.value === aspect)?.ratio ?? null;

  const rect = img ? (crop ?? centeredCrop(img.naturalWidth, img.naturalHeight, ratio)) : null;

  const scale = () => {
    const el = frame.current;
    return el && img ? img.naturalWidth / el.getBoundingClientRect().width : 1;
  };

  const startDrag = (e: ReactPointerEvent, mode: "move" | "resize") => {
    if (!rect) return;
    e.preventDefault();
    e.stopPropagation();
    (e.target as Element).setPointerCapture(e.pointerId);
    drag.current = { mode, startX: e.clientX, startY: e.clientY, start: rect };
  };
  const onPointerMove = (e: ReactPointerEvent) => {
    const d = drag.current;
    if (!d || !img) return;
    const s = scale();
    const dx = (e.clientX - d.startX) * s;
    const dy = (e.clientY - d.startY) * s;
    if (d.mode === "move") setCrop(clampCrop({ ...d.start, x: d.start.x + dx, y: d.start.y + dy }, img.naturalWidth, img.naturalHeight));
    else {
      let width = d.start.width + dx;
      let height = ratio ? width / ratio : d.start.height + dy;
      width = Math.min(width, img.naturalWidth - d.start.x);
      height = Math.min(height, img.naturalHeight - d.start.y);
      if (ratio) width = Math.min(width, height * ratio);
      if (ratio) height = width / ratio;
      setCrop(clampCrop({ ...d.start, width: Math.max(8, width), height: Math.max(8, height) }, img.naturalWidth, img.naturalHeight));
    }
  };

  if (!file || !img || !rect) return <ImageDropzone onFile={(f) => { setFile(f); setCrop(null); }} className="min-h-72" />;
  const pct = (v: number, total: number) => `${(v / total) * 100}%`;
  const nudge = (key: string) => {
    const step = 10;
    const moves: Record<string, [number, number]> = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    const m = moves[key];
    if (m) setCrop(clampCrop({ ...rect, x: rect.x + m[0], y: rect.y + m[1] }, img.naturalWidth, img.naturalHeight));
  };

  const exportCrop = async () => {
    const canvas = document.createElement("canvas");
    canvas.width = rect.width;
    canvas.height = rect.height;
    const ctx = canvas.getContext("2d");
    if (!ctx) return toast.error("Canvas is not available.");
    if (format === "image/jpeg") {
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, rect.width, rect.height);
    }
    ctx.drawImage(img, rect.x, rect.y, rect.width, rect.height, 0, 0, rect.width, rect.height);
    const blob = await canvasToBlob(canvas, format, 0.92);
    downloadBlob(blob, replaceExtension(file.name.replace(/(\.[^.]+)$/, "-cropped$1"), RASTER_FORMATS.find((f) => f.value === format)!.ext));
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
      <div className="checkerboard flex items-center justify-center overflow-hidden rounded-xl border border-border p-4">
        <div ref={frame} className="relative max-h-[32rem] touch-none select-none" style={{ aspectRatio: `${img.naturalWidth} / ${img.naturalHeight}`, width: `min(100%, ${(32 * 16 * img.naturalWidth) / img.naturalHeight}px)` }} onPointerMove={onPointerMove} onPointerUp={() => (drag.current = null)}>
          <img src={img.src} alt="Image being cropped" className="block size-full" draggable={false} />
          <div className="absolute inset-0 bg-black/45" style={{ clipPath: `polygon(0 0, 100% 0, 100% 100%, 0 100%, 0 0, ${pct(rect.x, img.naturalWidth)} ${pct(rect.y, img.naturalHeight)}, ${pct(rect.x, img.naturalWidth)} ${pct(rect.y + rect.height, img.naturalHeight)}, ${pct(rect.x + rect.width, img.naturalWidth)} ${pct(rect.y + rect.height, img.naturalHeight)}, ${pct(rect.x + rect.width, img.naturalWidth)} ${pct(rect.y, img.naturalHeight)}, ${pct(rect.x, img.naturalWidth)} ${pct(rect.y, img.naturalHeight)})`, clipRule: "evenodd" }} aria-hidden />
          <div
            role="group"
            tabIndex={0}
            aria-label={`Crop area, ${rect.width} by ${rect.height} pixels at ${rect.x}, ${rect.y}. Drag to move, or use the arrow keys.`}
            onKeyDown={(e) => {
              if (e.key.startsWith("Arrow")) {
                e.preventDefault();
                nudge(e.key);
              }
            }}
            onPointerDown={(e) => startDrag(e, "move")}
            className="absolute cursor-move border-2 border-white shadow-[0_0_0_1px_rgba(0,0,0,.4)] outline-none focus-visible:ring-2 focus-visible:ring-ring"
            style={{ left: pct(rect.x, img.naturalWidth), top: pct(rect.y, img.naturalHeight), width: pct(rect.width, img.naturalWidth), height: pct(rect.height, img.naturalHeight) }}
          >
            <span className="pointer-events-none absolute inset-0 grid grid-cols-3 grid-rows-3" aria-hidden>
              {Array.from({ length: 9 }, (_, i) => (
                <span key={i} className="border border-white/25" />
              ))}
            </span>
            <span onPointerDown={(e) => startDrag(e, "resize")} className="absolute -bottom-2 -right-2 size-4 cursor-se-resize rounded-sm border-2 border-white bg-primary" aria-hidden />
          </div>
        </div>
      </div>
      <Panel title="Crop">
        <div className="space-y-4">
          <div>
            <p className="mb-1.5 text-[13px] font-medium">Aspect ratio</p>
            <div className="flex flex-wrap gap-1.5">
              {ASPECTS.map((a) => (
                <Button
                  key={a.value}
                  size="xs"
                  variant={aspect === a.value ? "primary" : "secondary"}
                  aria-pressed={aspect === a.value}
                  onClick={() => {
                    setAspect(a.value);
                    setCrop(applyAspect(rect, a.ratio, img.naturalWidth, img.naturalHeight));
                  }}
                >
                  {a.label}
                </Button>
              ))}
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <NumberField label="X" value={rect.x} onChange={(v) => setCrop(clampCrop({ ...rect, x: Number(v) || 0 }, img.naturalWidth, img.naturalHeight))} suffix="px" />
            <NumberField label="Y" value={rect.y} onChange={(v) => setCrop(clampCrop({ ...rect, y: Number(v) || 0 }, img.naturalWidth, img.naturalHeight))} suffix="px" />
            <NumberField label="Width" value={rect.width} onChange={(v) => setCrop(applyAspect({ ...rect, width: Number(v) || 1, height: ratio ? (Number(v) || 1) / ratio : rect.height }, ratio, img.naturalWidth, img.naturalHeight))} suffix="px" />
            <NumberField label="Height" value={rect.height} onChange={(v) => setCrop(clampCrop({ ...rect, height: Number(v) || 1, width: ratio ? (Number(v) || 1) * ratio : rect.width }, img.naturalWidth, img.naturalHeight))} suffix="px" />
          </div>
          <p className="text-xs text-muted-foreground">
            Output {rect.width} × {rect.height}px ({aspectLabel(rect.width, rect.height)}) from {img.naturalWidth} × {img.naturalHeight}px.
          </p>
          <Segmented label="Format" value={format} onValueChange={setFormat} options={RASTER_FORMATS.filter((f) => f.value !== "image/webp" || supportsWebpEncoding()).map((f) => ({ value: f.value, label: f.label }))} />
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setFile(null)}>
              New image
            </Button>
            <Button variant="primary" className="flex-1" onClick={() => void exportCrop()}>
              <Download /> Download crop
            </Button>
          </div>
        </div>
      </Panel>
    </div>
  );
}

/* --------------------------------- Favicons ----------------------------------- */

interface FaviconOptions {
  padding: number;
  rounded: boolean;
  background: string;
  transparent: boolean;
}

function renderFavicon(img: HTMLImageElement, size: number, o: FaviconOptions): HTMLCanvasElement {
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext("2d")!;
  if (o.rounded) {
    ctx.beginPath();
    ctx.roundRect(0, 0, size, size, size * 0.22);
    ctx.clip();
  }
  if (!o.transparent) {
    ctx.fillStyle = o.background;
    ctx.fillRect(0, 0, size, size);
  }
  const pad = (o.padding / 100) * size;
  const s = Math.min((size - pad * 2) / img.naturalWidth, (size - pad * 2) / img.naturalHeight);
  const w = img.naturalWidth * s;
  const h = img.naturalHeight * s;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);
  return canvas;
}

export function FaviconGeneratorTool() {
  const [file, setFile] = useState<File | null>(null);
  const img = useLoadedImage(file);
  const [padding, setPadding] = useState(0);
  const [rounded, setRounded] = useState(false);
  const [background, setBackground] = useState("#ffffff");
  const [transparent, setTransparent] = useState(true);
  const [busy, setBusy] = useState(false);

  const opts: FaviconOptions = { padding, rounded, background, transparent };
  const render = (size: number) => renderFavicon(img!, size, opts);
  const previews = img ? [16, 32, 64, 180].map((s) => ({ size: s, url: renderFavicon(img, s, opts).toDataURL("image/png") })) : [];

  if (!file || !img) return <ImageDropzone onFile={setFile} className="min-h-72" />;

  const pngBytes = async (size: number) => new Uint8Array(await (await canvasToBlob(render(size), "image/png")).arrayBuffer());
  const downloadAll = async () => {
    setBusy(true);
    try {
      const ico = buildIco(await Promise.all([16, 32, 48].map(async (size) => ({ size, data: await pngBytes(size) }))));
      downloadBlob(new Blob([ico.slice().buffer], { type: "image/x-icon" }), "favicon.ico");
      const named: Array<[number, string]> = [
        [32, "favicon-32x32.png"],
        [180, "apple-touch-icon.png"],
        [192, "icon-192.png"],
        [512, "icon-512.png"],
      ];
      for (const [size, name] of named) downloadBlob(await canvasToBlob(render(size), "image/png"), name);
      toast.success("Favicon set downloaded (5 files)");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not create favicons");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_22rem]">
      <div className="space-y-4">
        <Panel title="Preview">
          <div className="flex flex-wrap items-end gap-6">
            {previews.map((p) => (
              <figure key={p.size} className="text-center">
                <div className="checkerboard inline-flex rounded-md p-2">
                  <img src={p.url} alt={`${p.size}px favicon preview`} width={Math.max(p.size, 16)} height={Math.max(p.size, 16)} style={{ imageRendering: p.size <= 32 ? "pixelated" : "auto" }} />
                </div>
                <figcaption className="mt-1 text-xs text-muted-foreground">{p.size}px</figcaption>
              </figure>
            ))}
          </div>
          <div className="mt-5 flex items-center gap-2 rounded-lg border border-border bg-muted px-3 py-2 text-sm">
            <img src={previews[0]?.url} alt="" width={16} height={16} />
            <span className="truncate">Your site · browser tab</span>
          </div>
        </Panel>
        <Pane id="favicon-html" label="HTML to add to <head>" value={faviconHtml("My site")} readOnly language="html" copy className="h-48" />
      </div>
      <Panel title="Options">
        <div className="space-y-4">
          <label className="flex flex-col gap-2 text-[13px]">
            Padding {padding}%
            <Slider min={0} max={30} step={1} value={[padding]} onValueChange={([v]) => setPadding(v ?? 0)} aria-label="Padding" />
          </label>
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={rounded} onCheckedChange={setRounded} /> Rounded corners
          </label>
          <label className="flex items-center gap-2 text-sm">
            <Switch checked={transparent} onCheckedChange={setTransparent} /> Transparent background
          </label>
          {!transparent && (
            <label className="flex items-center gap-2 text-sm">
              <input type="color" value={background} onChange={(e) => setBackground(e.target.value)} className="h-8 w-10 cursor-pointer rounded border border-input" aria-label="Background colour" /> Background
            </label>
          )}
          <p className="text-xs text-muted-foreground">Downloads favicon.ico (16, 32, 48px), a 32px PNG, a 180px Apple touch icon and 192/512px manifest icons. Square images with simple shapes work best.</p>
          <div className="flex gap-2">
            <Button variant="secondary" onClick={() => setFile(null)}>
              New image
            </Button>
            <Button variant="primary" className="flex-1" loading={busy} onClick={() => void downloadAll()}>
              <Download /> Download set
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">Sizes available: {FAVICON_SIZES.join(", ")}px.</p>
        </div>
      </Panel>
    </div>
  );
}

/* --------------------------------- SVG → PNG ---------------------------------- */

const SAMPLE_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><rect width="64" height="64" rx="14" fill="#5b3cc4"/><path d="M18 44 32 16l14 28" fill="none" stroke="#fff" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

export function SvgToPngTool() {
  const [svg, setSvg] = useState(SAMPLE_SVG);
  const [scale, setScale] = useState<number | "">(4);
  const [format, setFormat] = useState<RasterFormat>("image/png");
  const [error, setError] = useState<string | null>(null);
  const base = useMemo(() => svgIntrinsicSize(svg), [svg]);
  const outW = Math.round(base.width * (Number(scale) || 1));
  const outH = Math.round(base.height * (Number(scale) || 1));
  const src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  const tooBig = outW * outH > 64_000_000;

  const convert = async () => {
    setError(null);
    try {
      const img = new Image();
      img.src = src;
      await img.decode();
      const canvas = renderToCanvas(img, outW, outH, format === "image/jpeg" ? "#ffffff" : undefined);
      downloadBlob(await canvasToBlob(canvas, format, 0.92), `image.${RASTER_FORMATS.find((f) => f.value === format)!.ext}`);
    } catch {
      setError("This SVG could not be rendered. Check that it is valid and does not reference external files.");
    }
  };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Pane id="svg-src" label="SVG" value={svg} onChange={setSvg} language="xml" upload=".svg,image/svg+xml" onClear={() => setSvg("")} onSample={() => setSvg(SAMPLE_SVG)} className="h-[26rem]" />
      <div className="space-y-4">
        <ToolBar>
          <NumberField label="Scale" value={scale} min={0.1} max={32} onChange={setScale} suffix="×" className="w-28" />
          <Segmented label="Format" value={format} onValueChange={setFormat} options={RASTER_FORMATS.filter((f) => f.value !== "image/webp" || supportsWebpEncoding()).map((f) => ({ value: f.value, label: f.label }))} />
          <Button variant="primary" className="ml-auto" disabled={!svg.trim() || tooBig} onClick={() => void convert()}>
            <Download /> Download {outW} × {outH}
          </Button>
        </ToolBar>
        {tooBig && <ErrorText>That output is larger than 64 megapixels. Reduce the scale.</ErrorText>}
        <ErrorText>{error}</ErrorText>
        <div className="checkerboard flex h-80 items-center justify-center overflow-hidden rounded-xl border border-border p-4" role="img" aria-label="SVG preview">
          {svg.trim() && <img src={src} alt="" className="max-h-full max-w-full" />}
        </div>
        <PrivacyNote>The SVG is drawn through an image element, so embedded scripts never run. External images and fonts referenced by the SVG are not loaded.</PrivacyNote>
      </div>
    </div>
  );
}

/* ------------------------------ Social size guide ------------------------------ */

export function SocialSizesTool() {
  const [copied, setCopied] = useState("");
  return (
    <div className="space-y-4">
      <PrivacyNote>Commonly published recommendations at the time of writing. Platforms change their layouts, so check their help pages for critical work.</PrivacyNote>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {SOCIAL_SIZES.map((group) => (
          <Panel key={group.platform} title={group.platform}>
            <ul className="space-y-3">
              {group.items.map((item) => {
                const label = `${item.width} × ${item.height}`;
                return (
                  <li key={item.name} className="flex items-center gap-3">
                    <span className="flex size-12 shrink-0 items-center justify-center rounded-md bg-muted" aria-hidden>
                      <span className="block rounded-[2px] border border-primary/60 bg-primary-soft" style={{ width: item.width >= item.height ? 40 : (40 * item.width) / item.height, height: item.height >= item.width ? 40 : (40 * item.height) / item.width }} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{item.name}</p>
                      <p className="text-xs text-muted-foreground">
                        <button
                          type="button"
                          className="font-mono tabular-nums hover:text-foreground"
                          onClick={() => {
                            void navigator.clipboard?.writeText(`${item.width}x${item.height}`);
                            setCopied(label);
                          }}
                          aria-label={`Copy ${label}`}
                        >
                          {copied === label ? "Copied" : label}
                        </button>{" "}
                        · {aspectLabel(item.width, item.height)}
                        {item.note ? ` · ${item.note}` : ""}
                      </p>
                    </div>
                    {item.preset && (
                      <Button asChild size="xs" variant="subtle">
                        <Link href={`/banners/?new=1&preset=${item.preset}`} aria-label={`Design a ${group.platform} ${item.name} in Banner Studio`}>
                          <PenTool /> Design
                        </Link>
                      </Button>
                    )}
                  </li>
                );
              })}
            </ul>
          </Panel>
        ))}
      </div>
      <Button variant="secondary" onClick={() => downloadText(SOCIAL_SIZES.flatMap((g) => g.items.map((i) => `${g.platform}\t${i.name}\t${i.width}x${i.height}`)).join("\n"), "social-image-sizes", "txt")}>
        <Download /> Download as text
      </Button>
    </div>
  );
}
