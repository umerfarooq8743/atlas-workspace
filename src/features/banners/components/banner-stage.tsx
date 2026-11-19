"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { SafeZone } from "@/config/banner-presets";
import { cn } from "@/lib/utils";
import { resizeBounds, snapBox, type Guide, type Handle } from "../canvas/elements";
import { elementBounds, hitTest, loadDesignFonts, renderDesign, type Bounds, type ImageSource, type TextLayout } from "../canvas/render";
import { marqueeSelect, moveBy, rectFromPoints, toggleSelection, unionBounds, type ElementPatch } from "../canvas/selection";
import type { BannerDesign, BannerElement } from "../schemas/banner";

const HANDLES: Handle[] = ["nw", "n", "ne", "e", "se", "s", "sw", "w"];
const HANDLE_POS: Record<Handle, { left: string; top: string; cursor: string }> = {
  nw: { left: "0%", top: "0%", cursor: "nwse-resize" },
  n: { left: "50%", top: "0%", cursor: "ns-resize" },
  ne: { left: "100%", top: "0%", cursor: "nesw-resize" },
  e: { left: "100%", top: "50%", cursor: "ew-resize" },
  se: { left: "100%", top: "100%", cursor: "nwse-resize" },
  s: { left: "50%", top: "100%", cursor: "ns-resize" },
  sw: { left: "0%", top: "100%", cursor: "nesw-resize" },
  w: { left: "0%", top: "50%", cursor: "ew-resize" },
};

type Point = { x: number; y: number };
type Interaction =
  | { kind: "move"; ids: string[]; startX: number; startY: number; origins: Map<string, Bounds>; locked: Set<string>; union: Bounds; others: Bounds[] }
  | { kind: "resize"; id: string; handle: Handle; startX: number; startY: number; origin: Bounds; fontSize?: number }
  | { kind: "marquee"; start: Point; additive: boolean; base: string[] };

export interface StageProps {
  design: BannerDesign;
  images: Map<string, ImageSource | null>;
  zoom: number;
  selectedIds: string[];
  onSelect: (ids: string[]) => void;
  /** Called continuously while resizing; `group` lets undo coalesce a gesture. */
  onChange: (id: string, patch: Partial<BannerElement>, group: string) => void;
  /** Called continuously while moving one or many layers. */
  onChangeMany: (patches: ElementPatch[], group: string) => void;
  onDoubleClickText: (id: string) => void;
  showGuides: boolean;
  zones: SafeZone[];
  showZones: boolean;
}

/**
 * Canvas stage: renders the design with the shared renderer and handles
 * selection (click, Shift/Ctrl-click, marquee), moving one or many layers
 * with snapping guides, and resizing a single layer via a DOM overlay.
 */
export function BannerStage({ design, images, zoom, selectedIds, onSelect, onChange, onChangeMany, onDoubleClickText, showGuides, zones, showZones }: StageProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const [layouts, setLayouts] = useState<Map<string, TextLayout>>(new Map());
  const [guides, setGuides] = useState<Guide[]>([]);
  const [marquee, setMarquee] = useState<Bounds | null>(null);
  const [fontsTick, setFontsTick] = useState(0);
  const interaction = useRef<Interaction | null>(null);
  const gestureId = useRef(0);

  useEffect(() => {
    let cancelled = false;
    void loadDesignFonts(design).then(() => !cancelled && setFontsTick((t) => t + 1));
    return () => {
      cancelled = true;
    };
    // Font set only changes when text elements change fonts/weights.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [design.elements.map((e) => (e.type === "text" ? `${e.fontId}${e.fontWeight}${e.italic}` : "")).join("|")]);

  // Render whenever the design, zoom, images or fonts change.
  useLayoutEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    // Keep the backing store within safe limits for very large designs.
    const scale = Math.min(zoom * dpr, Math.sqrt(16_000_000 / (design.width * design.height)));
    canvas.width = Math.max(1, Math.round(design.width * scale));
    canvas.height = Math.max(1, Math.round(design.height * scale));
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    setLayouts(renderDesign(ctx, design, { scale, images, skipHidden: true }));
  }, [design, zoom, images, fontsTick]);

  const toDesign = useCallback(
    (clientX: number, clientY: number) => {
      const rect = overlayRef.current!.getBoundingClientRect();
      return { x: (clientX - rect.left) / zoom, y: (clientY - rect.top) / zoom };
    },
    [zoom],
  );

  const boundsOf = (el: BannerElement) => elementBounds(el, layouts);
  const selectedEls = design.elements.filter((e) => selectedIds.includes(e.id));
  const single = selectedEls.length === 1 ? selectedEls[0]! : null;
  const singleBounds = single ? boundsOf(single) : null;
  const union = selectedEls.length > 1 ? unionBounds(selectedEls.map(boundsOf)) : null;

  const startMove = (ids: string[], p: Point) => {
    const origins = new Map<string, Bounds>();
    const locked = new Set<string>();
    for (const el of design.elements) {
      if (!ids.includes(el.id)) continue;
      origins.set(el.id, boundsOf(el));
      if (el.locked) locked.add(el.id);
    }
    const u = unionBounds([...origins.values()]);
    if (!u) return;
    interaction.current = { kind: "move", ids, startX: p.x, startY: p.y, origins, locked, union: u, others: design.elements.filter((o) => !ids.includes(o.id) && !o.hidden).map(boundsOf) };
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const p = toDesign(e.clientX, e.clientY);
    const additive = e.shiftKey || e.ctrlKey || e.metaKey;
    const hit = hitTest(design.elements, layouts, p.x, p.y, 4 / zoom);
    gestureId.current += 1;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    if (!hit) {
      // Empty canvas: start a marquee (Shift adds to the current selection).
      if (!additive) onSelect([]);
      interaction.current = { kind: "marquee", start: p, additive, base: additive ? selectedIds : [] };
      return;
    }
    let ids = selectedIds;
    if (additive) {
      ids = toggleSelection(selectedIds, hit.id, true);
      onSelect(ids);
      if (!ids.includes(hit.id)) return;
    } else if (!selectedIds.includes(hit.id)) {
      ids = [hit.id];
      onSelect(ids);
    }
    startMove(ids, p);
  };

  const onHandleDown = (e: React.PointerEvent, handle: Handle) => {
    e.stopPropagation();
    if (!single || !singleBounds || single.locked) return;
    gestureId.current += 1;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    const p = toDesign(e.clientX, e.clientY);
    interaction.current = { kind: "resize", id: single.id, handle, startX: p.x, startY: p.y, origin: singleBounds, fontSize: single.type === "text" ? single.fontSize : undefined };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const it = interaction.current;
    if (!it) return;
    const p = toDesign(e.clientX, e.clientY);
    if (it.kind === "marquee") {
      setMarquee(rectFromPoints(it.start, p));
      return;
    }
    const dx = p.x - it.startX;
    const dy = p.y - it.startY;
    const group = `gesture-${gestureId.current}`;
    if (it.kind === "move") {
      let mx = dx;
      let my = dy;
      if (showGuides && !e.altKey) {
        // Snap the whole selection as one box.
        const moved = { ...it.union, x: it.union.x + dx, y: it.union.y + dy };
        const snapped = snapBox(moved, it.others, design, 6 / zoom);
        setGuides(snapped.guides);
        mx = snapped.x - it.union.x;
        my = snapped.y - it.union.y;
      } else setGuides([]);
      onChangeMany(moveBy(it.origins, it.locked, mx, my), group);
      return;
    }
    const el = design.elements.find((x) => x.id === it.id);
    if (!el) return;
    if (el.type === "text") {
      const corner = it.handle.length === 2;
      if (corner && it.fontSize) {
        // Corner handles scale the text; side handles change the wrap width.
        const b = resizeBounds(it.origin, it.handle, dx, dy, true, 20);
        const ratio = b.width / it.origin.width;
        onChange(it.id, { x: b.x, y: b.y, width: b.width, fontSize: Math.max(4, Math.round(it.fontSize * ratio)) }, group);
      } else if (it.handle === "e" || it.handle === "w") {
        const b = resizeBounds(it.origin, it.handle, dx, 0, false, 20);
        onChange(it.id, { x: b.x, width: b.width }, group);
      }
      return;
    }
    const keepRatio = e.shiftKey || el.type === "image";
    const b = resizeBounds(it.origin, it.handle, dx, dy, keepRatio, 4);
    onChange(it.id, el.type === "line" ? { x: b.x, width: b.width } : b, group);
  };

  const onPointerUp = () => {
    const it = interaction.current;
    if (it?.kind === "marquee" && marquee) {
      const picked = marqueeSelect(design.elements, boundsOf, marquee);
      onSelect(it.additive ? [...new Set([...it.base, ...picked])] : picked);
    }
    interaction.current = null;
    setMarquee(null);
    setGuides([]);
  };

  const showHandles = single && singleBounds && !single.locked;
  const handles: Handle[] = single?.type === "text" ? ["nw", "ne", "e", "se", "sw", "w"] : single?.type === "line" ? ["e", "w"] : HANDLES;
  const box = (b: Bounds) => ({ left: b.x * zoom, top: b.y * zoom, width: b.width * zoom, height: b.height * zoom });

  return (
    <div className="relative shadow-paper" style={{ width: design.width * zoom, height: design.height * zoom }}>
      <canvas ref={canvasRef} className="block size-full" aria-label={`Design canvas, ${design.width} by ${design.height} pixels`} role="img" />
      <div
        ref={overlayRef}
        className="absolute inset-0 touch-none select-none"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
        onDoubleClick={(e) => {
          const p = toDesign(e.clientX, e.clientY);
          const hit = hitTest(design.elements, layouts, p.x, p.y);
          if (hit?.type === "text") onDoubleClickText(hit.id);
        }}
        data-testid="banner-overlay"
      >
        {showZones &&
          zones.map((z, i) => (
            <div
              key={i}
              className={cn("pointer-events-none absolute border-2 border-dashed", z.kind === "avoid" ? "border-destructive/70 bg-destructive/10" : "border-info/70")}
              style={{ left: z.x * zoom, top: z.y * zoom, width: z.width * zoom, height: z.height * zoom }}
            >
              <span className={cn("absolute left-1 top-1 rounded px-1 text-[10px] font-semibold text-white", z.kind === "avoid" ? "bg-destructive/80" : "bg-info/80")}>{z.label}</span>
            </div>
          ))}
        {guides.map((g, i) => (
          <div
            key={i}
            className="pointer-events-none absolute bg-[#ec4899]"
            style={g.orientation === "vertical" ? { left: g.position * zoom, top: 0, bottom: 0, width: 1 } : { top: g.position * zoom, left: 0, right: 0, height: 1 }}
          />
        ))}
        {/* Each selected layer gets a thin outline; a group gets a dashed union box. */}
        {union &&
          selectedEls.map((el) => <div key={el.id} className={cn("pointer-events-none absolute outline outline-1 outline-primary/70", el.locked && "outline-dashed outline-muted-foreground")} style={box(boundsOf(el))} />)}
        {union && (
          <div className="pointer-events-none absolute outline-dashed outline-2 outline-offset-4 outline-primary" style={box(union)}>
            <span className="absolute -top-7 left-0 rounded bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-primary-foreground">{selectedEls.length} selected</span>
          </div>
        )}
        {singleBounds && (
          <div className={cn("pointer-events-none absolute outline outline-2 outline-primary", single?.locked && "outline-dashed outline-muted-foreground")} style={box(singleBounds)}>
            {showHandles &&
              handles.map((h) => (
                <span
                  key={h}
                  role="presentation"
                  onPointerDown={(e) => onHandleDown(e, h)}
                  onPointerMove={onPointerMove}
                  onPointerUp={onPointerUp}
                  className="pointer-events-auto absolute size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-sm border-2 border-primary bg-white shadow-sm"
                  style={{ left: HANDLE_POS[h].left, top: HANDLE_POS[h].top, cursor: HANDLE_POS[h].cursor }}
                />
              ))}
          </div>
        )}
        {marquee && <div className="pointer-events-none absolute border border-primary bg-primary/10" style={box(marquee)} />}
      </div>
    </div>
  );
}
