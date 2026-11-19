"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  ChevronDown,
  Circle,
  Copy,
  Download,
  Eye,
  EyeOff,
  FileJson,
  FileWarning,
  Grid2x2,
  ImagePlus,
  Lock,
  LockOpen,
  Maximize,
  Minus,
  Plus,
  Redo2,
  ScanLine,
  Slash,
  Square,
  Trash2,
  Type,
  Undo2,
  Printer,
} from "lucide-react";
import { BANNER_PRESETS, CUSTOM_SIZE_LIMITS, presetFor, scaleZones } from "@/config/banner-presets";
import { SaveStatus } from "@/components/common/save-status";
import { Button } from "@/components/ui/button";
import { EmptyState, Skeleton } from "@/components/ui/display";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { NativeSelect } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/menu";
import { Segmented, Slider, Tooltip } from "@/components/ui/primitives";
import { useConfirm } from "@/components/ui/confirm";
import { useAutosave } from "@/hooks/use-autosave";
import { useHotkeys } from "@/hooks/use-browser";
import { useHistory } from "@/hooks/use-history";
import { blobToDataUrl, downloadBlob, downloadJson, pickFiles, safeFilename } from "@/lib/export/download";
import { describeStorageError } from "@/lib/storage/errors";
import { cn, formatBytes } from "@/lib/utils";
import { alignToCanvas, createEllipse, createImage, createLine, createRect, createText, duplicateElement, moveLayer, type AlignMode } from "../canvas/elements";
import { createThumbnail, exportDesign, exportScaleLimit, loadDesignImages, type BannerExportFormat } from "../canvas/export";
import { elementBounds, type ImageSource } from "../canvas/render";
import { bannerRepository, type BannerBackground, type BannerDesign, type BannerElement } from "../schemas/banner";
import { getImageAsset, saveImageAsset } from "../services/assets";
import { ColorInput, ElementProperties, NumberInput, Section } from "./properties-panel";
import { BannerStage } from "./banner-stage";
import { MultiProperties, type MultiActions } from "./multi-properties";
import { alignTo, applyPatches, distribute, matchSize, moveBy, moveLayers, toggleSelection, unionBounds, type ElementPatch } from "../canvas/selection";
import { layoutSheet, SHEETS, type SheetId } from "@/features/cards/domain/imposition";

function isDarkBackground(bg: BannerBackground): boolean {
  const hex = (bg.type === "solid" ? bg.color : bg.from).slice(1, 7);
  const [r, g, b] = [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b < 0.45;
}

const TYPE_ICON = { text: Type, rect: Square, ellipse: Circle, line: Slash, image: ImagePlus } as const;

function ExportDialog({ design, open, onOpenChange }: { design: BannerDesign; open: boolean; onOpenChange: (o: boolean) => void }) {
  const [format, setFormat] = useState<BannerExportFormat>("image/png");
  const [scale, setScale] = useState(1);
  const [quality, setQuality] = useState(0.92);
  const [busy, setBusy] = useState(false);
  const maxScale = exportScaleLimit(design.width, design.height);
  const scales = [0.5, 1, 2, 3].filter((s) => s <= maxScale + 1e-9);
  const w = Math.round(design.width * Math.min(scale, maxScale));
  const h = Math.round(design.height * Math.min(scale, maxScale));

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Export image</DialogTitle>
          <DialogDescription>Rendered in your browser at full quality. Nothing is uploaded.</DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-4">
          <div>
            <p className="mb-1.5 text-[13px] font-medium">Format</p>
            <Segmented label="Format" value={format} onValueChange={setFormat} options={[{ value: "image/png", label: "PNG" }, { value: "image/jpeg", label: "JPEG" }, { value: "image/webp", label: "WebP" }]} />
          </div>
          <div>
            <p className="mb-1.5 text-[13px] font-medium">Size</p>
            <Segmented label="Export scale" value={String(scale)} onValueChange={(v) => setScale(Number(v))} options={scales.map((s) => ({ value: String(s), label: `${s}×` }))} />
            <p className="mt-1.5 text-xs text-muted-foreground">
              {w} × {h}px{scale === 1 ? " (exact preset size)" : ""}
            </p>
          </div>
          {format !== "image/png" && (
            <div>
              <span id="exp-q" className="text-[13px] font-medium">
                Quality · {Math.round(quality * 100)}%
              </span>
              <Slider aria-labelledby="exp-q" thumbLabel="Quality" min={0.4} max={1} step={0.01} value={[quality]} onValueChange={([v]) => setQuality(v ?? 0.92)} className="mt-2" />
            </div>
          )}
          {format === "image/jpeg" && <p className="text-xs text-muted-foreground">JPEG has no transparency; transparent areas become white.</p>}
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant="primary"
            loading={busy}
            onClick={async () => {
              setBusy(true);
              try {
                const blob = await exportDesign(design, format, scale, quality);
                if (format === "image/webp" && blob.type !== "image/webp") throw new Error("This browser can't encode WebP. Choose PNG or JPEG.");
                const ext = format === "image/jpeg" ? "jpg" : format.split("/")[1];
                downloadBlob(blob, `${safeFilename(design.title, "banner")}-${w}x${h}.${ext}`);
                toast.success(`Exported ${w} × ${h}px · ${formatBytes(blob.size)}`);
                onOpenChange(false);
              } catch (err) {
                toast.error(err instanceof Error ? err.message : "Export failed");
              } finally {
                setBusy(false);
              }
            }}
          >
            <Download /> Download
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

/** Print-ready PDF for designs made at a print preset size (Card Studio). */
function PrintDialog({ design, physical, open, onOpenChange }: { design: BannerDesign; physical: { widthMm: number; heightMm: number }; open: boolean; onOpenChange: (o: boolean) => void }) {
  const [mode, setMode] = useState<"sheet" | "single">("sheet");
  const [sheet, setSheet] = useState<SheetId>("a4");
  const [busy, setBusy] = useState(false);
  const layout = layoutSheet(physical.widthMm, physical.heightMm, sheet);
  const perSheet = layout.placements.length;
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="sm">
        <DialogHeader>
          <DialogTitle>Print-ready PDF</DialogTitle>
          <DialogDescription>
            Exact size: {physical.widthMm} × {physical.heightMm} mm at 300 DPI. Print at 100% (“Actual size”), not “Fit to page”.
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="space-y-4">
          <Segmented
            label="Layout"
            value={mode}
            onValueChange={setMode}
            options={[
              { value: "sheet", label: perSheet > 1 ? `${perSheet} per sheet` : "On a sheet" },
              { value: "single", label: "Single card" },
            ]}
          />
          {mode === "sheet" && (
            <>
              <Segmented label="Paper" value={sheet} onValueChange={setSheet} options={(Object.keys(SHEETS) as SheetId[]).map((k) => ({ value: k, label: SHEETS[k].label }))} />
              <p className="text-xs text-muted-foreground">
                {perSheet ? `${layout.columns} × ${layout.rows} grid with crop marks, ${layout.pageWidth > layout.pageHeight ? "landscape" : "portrait"}. Cut along the marks.` : "This card is bigger than the paper. Use a single-card PDF."}
              </p>
            </>
          )}
          {mode === "single" && <p className="text-xs text-muted-foreground">One card per page at its exact size: ideal for print shops.</p>}
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button
            variant="primary"
            loading={busy}
            disabled={mode === "sheet" && perSheet === 0}
            onClick={async () => {
              setBusy(true);
              try {
                const { buildPrintPdf } = await import("@/features/cards/services/print-pdf");
                const bytes = await buildPrintPdf(design, physical, mode, sheet);
                downloadBlob(new Blob([bytes.slice().buffer], { type: "application/pdf" }), `${safeFilename(design.title, "card")}${mode === "sheet" ? `-${perSheet}up` : ""}.pdf`);
                toast.success("Print-ready PDF downloaded");
                onOpenChange(false);
              } catch (err) {
                toast.error(err instanceof Error ? err.message : "Couldn't create the PDF");
              } finally {
                setBusy(false);
              }
            }}
          >
            <Printer /> Download PDF
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function BannerEditor({ id }: { id: string }) {
  const history = useHistory<BannerDesign | null>(null);
  const design = history.value;
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  // Multi-selection; single-layer tools use `selectedId` when exactly one is selected.
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const selectedId = selectedIds.length === 1 ? selectedIds[0]! : null;
  const setSelectedId = useCallback((elId: string | null) => setSelectedIds(elId ? [elId] : []), []);
  const [images, setImages] = useState<Map<string, ImageSource | null>>(new Map());
  const [zoomMode, setZoomMode] = useState<"fit" | number>("fit");
  const [viewport, setViewport] = useState({ width: 800, height: 600 });
  const [showGuides, setShowGuides] = useState(true);
  const [showZones, setShowZones] = useState(true);
  const [exportOpen, setExportOpen] = useState(false);
  const [printOpen, setPrintOpen] = useState(false);
  const viewportRef = useRef<HTMLDivElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const clipboard = useRef<BannerElement[]>([]);
  const confirm = useConfirm();
  const { reset, set } = history;

  useEffect(() => {
    let cancelled = false;
    bannerRepository
      .get(id)
      .then(async (d) => {
        if (cancelled) return;
        if (!d) {
          setLoadError("This design doesn't exist in this browser.");
          return;
        }
        reset(d);
        const imgs = await loadDesignImages(d);
        if (!cancelled) setImages(imgs);
      })
      .catch((e) => !cancelled && setLoadError(describeStorageError(e)))
      .finally(() => !cancelled && setLoading(false));
    return () => {
      cancelled = true;
    };
  }, [id, reset]);

  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => e && setViewport({ width: e.contentRect.width, height: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, [loading]);

  const save = useCallback(async (d: BannerDesign) => {
    let thumbnail = d.thumbnail;
    try {
      thumbnail = await createThumbnail(d);
    } catch {
      /* thumbnail is optional */
    }
    return bannerRepository.save({ ...d, thumbnail });
  }, []);
  const autosave = useAutosave(design, save, { delay: 900 });

  const fitZoom = design ? Math.max(0.05, Math.min(1.5, (viewport.width - 64) / design.width, (viewport.height - 64) / design.height)) : 1;
  const zoom = zoomMode === "fit" ? fitZoom : zoomMode;

  const mutate = useCallback((fn: (d: BannerDesign) => BannerDesign, group?: string) => set((prev) => (prev ? fn(prev) : prev), group), [set]);
  const updateElement = useCallback(
    (elId: string, patch: Partial<BannerElement>, group?: string) => mutate((d) => ({ ...d, elements: d.elements.map((e) => (e.id === elId ? ({ ...e, ...patch } as BannerElement) : e)) }), group),
    [mutate],
  );
  const updateMany = useCallback((patches: ElementPatch[], group?: string) => mutate((d) => ({ ...d, elements: applyPatches(d.elements, patches) }), group), [mutate]);
  const addElement = useCallback(
    (raw: BannerElement) => {
      // New text gets a colour that contrasts with the background.
      const el = raw.type === "text" && raw.color === "#111827" && design && isDarkBackground(design.background) ? { ...raw, color: "#ffffff" } : raw;
      mutate((d) => ({ ...d, elements: [...d.elements, el] }));
      setSelectedId(el.id);
    },
    [mutate, design, setSelectedId],
  );

  const selected = design?.elements.find((e) => e.id === selectedId) ?? null;
  const selectedEls = useMemo(() => design?.elements.filter((e) => selectedIds.includes(e.id)) ?? [], [design, selectedIds]);

  const removeSelected = useCallback(() => {
    if (!selectedIds.length) return;
    mutate((d) => ({ ...d, elements: d.elements.filter((e) => !selectedIds.includes(e.id)) }));
    setSelectedIds([]);
  }, [mutate, selectedIds]);

  /** Adds copies of layers (offset so they're visible) and selects the copies. */
  const addCopies = useCallback(
    (sources: BannerElement[]) => {
      if (!sources.length) return;
      const copies = sources.map((el) => duplicateElement(el));
      mutate((d) => ({ ...d, elements: [...d.elements, ...copies] }));
      setSelectedIds(copies.map((c) => c.id));
    },
    [mutate],
  );

  const nudge = useCallback(
    (dx: number, dy: number) => {
      const movable = selectedEls.filter((el) => !el.locked);
      if (!movable.length) return;
      updateMany(
        movable.map((el) => ({ id: el.id, patch: { x: el.x + dx, y: el.y + dy } })),
        `nudge-${selectedIds.join(",")}`,
      );
    },
    [selectedEls, selectedIds, updateMany],
  );

  const items = () => selectedEls.map((el) => ({ id: el.id, bounds: elementBounds(el, new Map()) }));
  const multi: MultiActions = {
    align: (target) => updateMany(alignTo(items().filter((i) => !selectedEls.find((e) => e.id === i.id)?.locked), target)),
    alignToCanvas: (mode) => {
      if (!design) return;
      const box = unionBounds(items().map((i) => i.bounds));
      if (!box) return;
      const pos = alignToCanvas(box, mode, design);
      const origins = new Map(items().map((i) => [i.id, i.bounds]));
      updateMany(moveBy(origins, new Set(selectedEls.filter((e) => e.locked).map((e) => e.id)), pos.x - box.x, pos.y - box.y));
    },
    distribute: (axis) => updateMany(distribute(items(), axis)),
    matchSize: (dimension) => updateMany(matchSize(items(), dimension).filter((p) => !selectedEls.find((e) => e.id === p.id && (e.type === "text" || e.type === "line") && dimension === "height"))),
    patchAll: (patch, group, types) => updateMany(selectedEls.filter((e) => !types || types.includes(e.type)).map((e) => ({ id: e.id, patch })), group),
    reorder: (to) => mutate((d) => ({ ...d, elements: moveLayers(d.elements, selectedIds, to) })),
    duplicate: () => addCopies(selectedEls),
    remove: removeSelected,
  };

  const addImage = async () => {
    const [file] = await pickFiles("image/png,image/jpeg,image/webp,image/gif,image/svg+xml,image/avif");
    if (!file || !design) return;
    try {
      const asset = await saveImageAsset(file);
      const imgs = await loadDesignImages({ elements: [{ type: "image", assetId: asset.id } as BannerElement] });
      setImages((m) => new Map([...m, ...imgs]));
      addElement(createImage(design, asset.id, { width: asset.width, height: asset.height }, { name: file.name.replace(/\.[^.]+$/, "") }));
    } catch (err) {
      toast.error(describeStorageError(err));
    }
  };

  const align = (mode: AlignMode) => {
    if (!selected || !design) return;
    const b = elementBounds(selected, new Map());
    const pos = alignToCanvas(selected.type === "text" ? { ...b, height: b.height } : b, mode, design);
    updateElement(selected.id, pos);
  };

  useHotkeys(
    {
      "mod+z": () => history.undo(),
      "mod+shift+z": () => history.redo(),
      "mod+y": () => history.redo(),
      "mod+s": async () => {
        if (await autosave.flush()) toast.success("Design saved");
      },
      "mod+d": () => addCopies(selectedEls),
      "mod+c": () => {
        if (selectedEls.length) clipboard.current = selectedEls;
      },
      "mod+v": () => addCopies(clipboard.current),
      "mod+a": () => design && setSelectedIds(design.elements.filter((e) => !e.hidden && !e.locked).map((e) => e.id)),
    },
    { enabled: Boolean(design) },
  );
  useHotkeys(
    {
      delete: removeSelected,
      backspace: removeSelected,
      escape: () => setSelectedIds([]),
      arrowleft: (e) => nudge(e.shiftKey ? -10 : -1, 0),
      "shift+arrowleft": () => nudge(-10, 0),
      arrowright: () => nudge(1, 0),
      "shift+arrowright": () => nudge(10, 0),
      arrowup: () => nudge(0, -1),
      "shift+arrowup": () => nudge(0, -10),
      arrowdown: () => nudge(0, 1),
      "shift+arrowdown": () => nudge(0, 10),
      "]": () => (selected ? mutate((d) => ({ ...d, elements: moveLayer(d.elements, selected.id, "up") })) : mutate((d) => ({ ...d, elements: moveLayers(d.elements, selectedIds, "front") }))),
      "[": () => (selected ? mutate((d) => ({ ...d, elements: moveLayer(d.elements, selected.id, "down") })) : mutate((d) => ({ ...d, elements: moveLayers(d.elements, selectedIds, "back") }))),
    },
    { enabled: Boolean(design && selectedIds.length) },
  );

  const preset = design ? presetFor(design.presetId) : undefined;
  // Physical size only applies while the canvas still matches the print preset.
  const printSize = preset?.print && design && design.width === preset.width && design.height === preset.height ? preset.print : null;
  const zones = useMemo(() => (preset && design ? scaleZones(preset.zones, preset.width, preset.height, design.width, design.height) : []), [preset, design]);

  if (loading) return <Skeleton className="m-6 h-[70vh]" />;
  if (loadError || !design) {
    return (
      <EmptyState
        className="flex-1"
        icon={<FileWarning />}
        title="Design not available"
        description={loadError ?? "Something went wrong."}
        action={
          <Button asChild variant="primary">
            <Link href="/banners/">Back to Banner Studio</Link>
          </Button>
        }
      />
    );
  }

  const setBackground = (bg: BannerBackground, group?: string) => mutate((d) => ({ ...d, background: bg }), group);
  const reversed = [...design.elements].reverse();

  return (
    <div className="flex h-[calc(100dvh-var(--header-height))] min-h-0 flex-col">
      {/* Top bar */}
      <div className="flex flex-wrap items-center gap-2 border-b border-border bg-surface px-3 py-2">
        <Tooltip content="All designs">
          <Button asChild size="icon-sm" variant="ghost">
            <Link href="/banners/" aria-label="Back to Banner Studio">
              <ArrowLeft />
            </Link>
          </Button>
        </Tooltip>
        <input
          aria-label="Design name"
          value={design.title}
          onChange={(e) => mutate((d) => ({ ...d, title: e.target.value }), "title")}
          className="min-w-0 max-w-56 flex-1 truncate rounded-md bg-transparent px-1.5 py-1 text-sm font-semibold outline-none hover:bg-accent focus-visible:bg-accent"
        />
        <span className="hidden text-xs text-muted-foreground sm:inline">
          {design.width} × {design.height}
        </span>
        <SaveStatus status={autosave} className="hidden md:flex" />
        <div className="ml-auto flex flex-wrap items-center gap-1">
          <Tooltip content="Undo" shortcut="Ctrl Z">
            <Button size="icon-sm" variant="ghost" onClick={history.undo} disabled={!history.canUndo} aria-label="Undo">
              <Undo2 />
            </Button>
          </Tooltip>
          <Tooltip content="Redo" shortcut="Ctrl ⇧ Z">
            <Button size="icon-sm" variant="ghost" onClick={history.redo} disabled={!history.canRedo} aria-label="Redo">
              <Redo2 />
            </Button>
          </Tooltip>
          <span className="mx-1 h-5 w-px bg-border" aria-hidden />
          <Button size="icon-sm" variant="ghost" onClick={() => setZoomMode(Math.max(0.05, zoom / 1.25))} aria-label="Zoom out">
            <Minus />
          </Button>
          <button type="button" onClick={() => setZoomMode("fit")} className="w-12 text-center text-xs tabular-nums text-muted-foreground hover:text-foreground" aria-label="Fit to screen">
            {Math.round(zoom * 100)}%
          </button>
          <Button size="icon-sm" variant="ghost" onClick={() => setZoomMode(Math.min(4, zoom * 1.25))} aria-label="Zoom in">
            <Plus />
          </Button>
          <Tooltip content="Fit to screen">
            <Button size="icon-sm" variant={zoomMode === "fit" ? "soft" : "ghost"} onClick={() => setZoomMode("fit")} aria-label="Fit to screen">
              <Maximize />
            </Button>
          </Tooltip>
          <Tooltip content="Snapping guides (hold Alt to bypass)">
            <Button size="icon-sm" variant={showGuides ? "soft" : "ghost"} onClick={() => setShowGuides((g) => !g)} aria-pressed={showGuides} aria-label="Toggle snapping guides">
              <Grid2x2 />
            </Button>
          </Tooltip>
          {zones.length > 0 && (
            <Tooltip content="Safe-area overlay">
              <Button size="icon-sm" variant={showZones ? "soft" : "ghost"} onClick={() => setShowZones((z) => !z)} aria-pressed={showZones} aria-label="Toggle safe-area overlay">
                <ScanLine />
              </Button>
            </Tooltip>
          )}
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="primary" size="sm" className="ml-1">
                <Download /> Export <ChevronDown className="size-3.5 opacity-70" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent className="w-56">
              {printSize && (
                <DropdownMenuItem onSelect={() => setPrintOpen(true)}>
                  <Printer /> Print-ready PDF…
                </DropdownMenuItem>
              )}
              <DropdownMenuItem onSelect={() => setExportOpen(true)}>
                <Download /> PNG, JPEG or WebP…
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                onSelect={async () => {
                  const assets = [];
                  for (const assetId of new Set(design.elements.filter((e) => e.type === "image").map((e) => (e as { assetId: string }).assetId))) {
                    const a = await getImageAsset(assetId);
                    if (a) {
                      const { blob, ...rest } = a;
                      assets.push({ ...rest, dataUrl: await blobToDataUrl(blob) });
                    }
                  }
                  downloadJson({ format: "atlas-banner", app: "Toolnest", exportedAt: new Date().toISOString(), document: { ...design, thumbnail: "" }, assets }, `${safeFilename(design.title, "banner")}.toolnest-banner`);
                }}
              >
                <FileJson /> Download editable backup (JSON)
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>

      <div className="flex min-h-0 flex-1 flex-col lg:flex-row">
        {/* Left: add + layers */}
        <aside aria-label="Insert and layers" className="scrollbar-thin order-2 flex shrink-0 flex-col overflow-y-auto border-t border-border bg-surface-sunken/50 lg:order-1 lg:w-60 lg:border-r lg:border-t-0">
          <Section title="Insert">
            <div className="grid grid-cols-5 gap-1 lg:grid-cols-3">
              {[
                { label: "Heading", icon: Type, run: () => addElement(createText(design, { text: "Headline", fontSize: Math.round(Math.min(design.width, design.height) * 0.14) })) },
                { label: "Text", icon: Type, run: () => addElement(createText(design, { text: "Supporting text", fontSize: Math.round(Math.min(design.width, design.height) * 0.06), fontWeight: 500, color: "#374151" })) },
                { label: "Rectangle", icon: Square, run: () => addElement(createRect(design)) },
                { label: "Circle", icon: Circle, run: () => addElement(createEllipse(design)) },
                { label: "Line", icon: Slash, run: () => addElement(createLine(design)) },
                { label: "Image", icon: ImagePlus, run: () => void addImage() },
              ].map((b, i) => (
                <button key={b.label} type="button" onClick={b.run} className="flex flex-col items-center gap-1 rounded-md border border-border bg-surface px-1 py-2 text-[11px] font-medium text-muted-foreground shadow-xs transition-colors hover:border-border-strong hover:text-foreground">
                  <b.icon className={cn("size-4", i === 1 && "size-3")} aria-hidden />
                  {b.label}
                </button>
              ))}
            </div>
          </Section>
          <Section title={`Layers (${design.elements.length})`} className="flex-1 border-b-0">
            {design.elements.length === 0 ? (
              <p className="text-xs text-muted-foreground">Add text, shapes or an image to get started.</p>
            ) : (
              <ul className="space-y-0.5" aria-label="Layers, top first">
                {reversed.map((el) => {
                  const Icon = TYPE_ICON[el.type];
                  return (
                    <li key={el.id} className={cn("group flex items-center gap-1 rounded-md pr-1", selectedIds.includes(el.id) ? "bg-surface shadow-xs ring-1 ring-primary/30" : "hover:bg-surface/70")}>
                      <button type="button" onClick={(e) => setSelectedIds((cur) => toggleSelection(cur, el.id, e.shiftKey || e.ctrlKey || e.metaKey))} className={cn("flex min-w-0 flex-1 items-center gap-2 px-2 py-1.5 text-left text-xs", el.hidden && "opacity-50")} aria-current={selectedIds.includes(el.id) ? "true" : undefined}>
                        <Icon className="size-3.5 shrink-0 text-muted-foreground" aria-hidden />
                        <span className="truncate">{el.type === "text" ? el.text.split("\n")[0] || "Text" : el.name || el.type}</span>
                      </button>
                      <button type="button" className="rounded p-1 text-muted-foreground opacity-60 hover:opacity-100" aria-label={el.hidden ? "Show layer" : "Hide layer"} onClick={() => updateElement(el.id, { hidden: !el.hidden })}>
                        {el.hidden ? <EyeOff className="size-3.5" /> : <Eye className="size-3.5" />}
                      </button>
                      <button type="button" className="rounded p-1 text-muted-foreground opacity-60 hover:opacity-100" aria-label={el.locked ? "Unlock layer" : "Lock layer"} onClick={() => updateElement(el.id, { locked: !el.locked })}>
                        {el.locked ? <Lock className="size-3.5" /> : <LockOpen className="size-3.5" />}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
            {selected && (
              <div className="mt-3 flex flex-wrap gap-1">
                <Tooltip content="Bring forward" shortcut="]">
                  <Button size="icon-xs" variant="secondary" onClick={() => mutate((d) => ({ ...d, elements: moveLayer(d.elements, selected.id, "up") }))} aria-label="Bring forward">
                    <ArrowUp />
                  </Button>
                </Tooltip>
                <Tooltip content="Send backward" shortcut="[">
                  <Button size="icon-xs" variant="secondary" onClick={() => mutate((d) => ({ ...d, elements: moveLayer(d.elements, selected.id, "down") }))} aria-label="Send backward">
                    <ArrowDown />
                  </Button>
                </Tooltip>
                <Tooltip content="Duplicate" shortcut="Ctrl D">
                  <Button size="icon-xs" variant="secondary" onClick={() => addCopies([selected])} aria-label="Duplicate">
                    <Copy />
                  </Button>
                </Tooltip>
                <Tooltip content="Delete" shortcut="Del">
                  <Button size="icon-xs" variant="destructive-ghost" onClick={removeSelected} aria-label="Delete layer">
                    <Trash2 />
                  </Button>
                </Tooltip>
              </div>
            )}
          </Section>
        </aside>

        {/* Stage */}
        <div ref={viewportRef} className="bg-dots order-1 flex min-h-[18rem] min-w-0 flex-1 overflow-auto bg-surface-sunken lg:order-2" onPointerDown={(e) => e.target === e.currentTarget && setSelectedIds([])}>
          <div className="m-auto p-8">
            <BannerStage
              design={design}
              images={images}
              zoom={zoom}
              selectedIds={selectedIds}
              onSelect={setSelectedIds}
              onChange={updateElement}
              onChangeMany={updateMany}
              onDoubleClickText={(elId) => {
                setSelectedId(elId);
                requestAnimationFrame(() => textRef.current?.focus());
              }}
              showGuides={showGuides}
              zones={zones}
              showZones={showZones}
            />
          </div>
        </div>

        {/* Right: properties */}
        <aside aria-label="Properties" className="scrollbar-thin order-3 max-h-[45vh] shrink-0 overflow-y-auto border-t border-border bg-surface lg:max-h-none lg:w-72 lg:border-l lg:border-t-0">
          {selectedEls.length > 1 ? (
            <MultiProperties elements={selectedEls} actions={multi} />
          ) : selected ? (
            <ElementProperties key={selected.id} ref={textRef} el={selected} onChange={(patch, group) => updateElement(selected.id, patch, group)} onAlign={align} />
          ) : (
            <div>
              <Section title="Canvas size">
                <NativeSelect
                  aria-label="Size preset"
                  value={design.presetId}
                  onChange={async (e) => {
                    const p = presetFor(e.target.value);
                    if (!p) return mutate((d) => ({ ...d, presetId: "custom" }));
                    const ok =
                      design.elements.length === 0 ||
                      (await confirm({ title: `Resize to ${p.label}?`, description: `The canvas becomes ${p.width} × ${p.height}px and existing layers are scaled to fit. You can undo this.`, confirmLabel: "Resize" }));
                    if (!ok) return;
                    mutate((d) => {
                      const sx = p.width / d.width;
                      const sy = p.height / d.height;
                      const s = Math.min(sx, sy);
                      return {
                        ...d,
                        presetId: p.id,
                        width: p.width,
                        height: p.height,
                        elements: d.elements.map((el) => ({
                          ...el,
                          x: Math.round(el.x * sx),
                          y: Math.round(el.y * sy),
                          width: Math.max(1, Math.round(el.width * s)),
                          height: Math.max(1, Math.round(el.height * s)),
                          ...(el.type === "text" ? { fontSize: Math.max(4, Math.round(el.fontSize * s)) } : {}),
                        })) as BannerElement[],
                      };
                    });
                  }}
                  className="h-8 text-xs"
                >
                  <option value="custom">Custom size</option>
                  {BANNER_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label} · {p.width}×{p.height}
                    </option>
                  ))}
                </NativeSelect>
                <div className="grid grid-cols-2 gap-2">
                  <NumberInput label="W" value={design.width} min={CUSTOM_SIZE_LIMITS.min} max={CUSTOM_SIZE_LIMITS.max} onChange={(width) => mutate((d) => ({ ...d, width: Math.round(width), presetId: "custom" }), "size")} suffix="px" />
                  <NumberInput label="H" value={design.height} min={CUSTOM_SIZE_LIMITS.min} max={CUSTOM_SIZE_LIMITS.max} onChange={(height) => mutate((d) => ({ ...d, height: Math.round(height), presetId: "custom" }), "size")} suffix="px" />
                </div>
                {preset?.note && <p className="text-xs text-muted-foreground">{preset.note}</p>}
                <p className="text-[11px] text-muted-foreground">Platform sizes change over time; check each platform&apos;s current guidance before publishing.</p>
              </Section>
              <Section title="Background">
                <Segmented
                  label="Background type"
                  value={design.background.type}
                  onValueChange={(type) => {
                    const cur = design.background;
                    const base = cur.type === "solid" ? cur.color : cur.from;
                    const second = cur.type === "solid" ? "#14b8a6" : cur.to;
                    setBackground(type === "solid" ? { type, color: base } : type === "linear" ? { type, angle: 135, from: base, to: second } : { type, from: base, to: second });
                  }}
                  options={[
                    { value: "solid", label: "Solid" },
                    { value: "linear", label: "Linear" },
                    { value: "radial", label: "Radial" },
                  ]}
                />
                {design.background.type === "solid" ? (
                  <ColorInput label="Background colour" value={design.background.color} onChange={(color) => setBackground({ type: "solid", color }, "bg")} />
                ) : (
                  <>
                    <ColorInput label="From colour" value={design.background.from} onChange={(from) => setBackground({ ...(design.background as Exclude<BannerBackground, { type: "solid" }>), from }, "bg-from")} />
                    <ColorInput label="To colour" value={design.background.to} onChange={(to) => setBackground({ ...(design.background as Exclude<BannerBackground, { type: "solid" }>), to }, "bg-to")} />
                    {design.background.type === "linear" && (
                      <div>
                        <span id="bg-angle" className="text-xs font-medium">
                          Angle · {design.background.angle}°
                        </span>
                        <Slider
                          aria-labelledby="bg-angle"
                          thumbLabel="Gradient angle"
                          min={0}
                          max={360}
                          value={[design.background.angle]}
                          onValueChange={([v]) => setBackground({ ...(design.background as Extract<BannerBackground, { type: "linear" }>), angle: v ?? 0 }, "bg-angle")}
                          className="mt-1.5"
                        />
                      </div>
                    )}
                  </>
                )}
              </Section>
              <Section title="Tips" className="border-b-0">
                <ul className="space-y-1 text-xs text-muted-foreground">
                  <li>Drag to move · handles to resize (Shift keeps proportions)</li>
                  <li>Double-click text to edit it</li>
                  <li>Arrow keys nudge · Shift + arrows move 10px</li>
                  <li>Ctrl D duplicates · Delete removes · [ ] reorder</li>
                  <li>Shift or Ctrl + click selects several · drag on empty canvas to box-select · Ctrl A selects all</li>
                </ul>
              </Section>
            </div>
          )}
        </aside>
      </div>
      <ExportDialog design={design} open={exportOpen} onOpenChange={setExportOpen} />
      {printSize && <PrintDialog design={design} physical={printSize} open={printOpen} onOpenChange={setPrintOpen} />}
    </div>
  );
}

