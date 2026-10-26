"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import type { SafeZone } from "@/config/banner-presets";
import { cn } from "@/lib/utils";
import { resizeBounds, snapBox, type Guide, type Handle } from "../canvas/elements";
import { elementBounds, hitTest, loadDesignFonts, renderDesign, type Bounds, type ImageSource, type TextLayout } from "../canvas/render";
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

type Interaction =
  | { kind: "move"; id: string; startX: number; startY: number; origin: Bounds; others: Bounds[] }
  | { kind: "resize"; id: string; handle: Handle; startX: number; startY: number; origin: Bounds; fontSize?: number };

export interface StageProps {
  design: BannerDesign;
  images: Map<string, ImageSource | null>;
  zoom: number;
  selectedId: string | null;
  onSelect: (id: string | null) => void;
  /** Called continuously while dragging; `group` lets undo coalesce a gesture. */
  onChange: (id: string, patch: Partial<BannerElement>, group: string) => void;
  onDoubleClickText: (id: string) => void;
  showGuides: boolean;
  zones: SafeZone[];
  showZones: boolean;
}

/**
 * Canvas stage: renders the design with the shared renderer and handles
 * selection, dragging (with snapping guides) and resizing via a DOM overlay.
 */
export function BannerStage({ design, images, zoom, selectedId, onSelect, onChange, onDoubleClickText, showGuides, zones, showZones }: StageProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const [layouts, setLayouts] = useState<Map<string, TextLayout>>(new Map());
  const [guides, setGuides] = useState<Guide[]>([]);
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

  const selected = design.elements.find((e) => e.id === selectedId) ?? null;
  const selectedBounds = selected ? elementBounds(selected, layouts) : null;

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button !== 0) return;
    const p = toDesign(e.clientX, e.clientY);
    const hit = hitTest(design.elements, layouts, p.x, p.y, 4 / zoom);
    onSelect(hit?.id ?? null);
    if (!hit) return;
    gestureId.current += 1;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    interaction.current = {
      kind: "move",
      id: hit.id,
      startX: p.x,
      startY: p.y,
      origin: elementBounds(hit, layouts),
      others: design.elements.filter((o) => o.id !== hit.id && !o.hidden).map((o) => elementBounds(o, layouts)),
    };
  };

  const onHandleDown = (e: React.PointerEvent, handle: Handle) => {
    e.stopPropagation();
    if (!selected || !selectedBounds || selected.locked) return;
    gestureId.current += 1;
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    const p = toDesign(e.clientX, e.clientY);
    interaction.current = { kind: "resize", id: selected.id, handle, startX: p.x, startY: p.y, origin: selectedBounds, fontSize: selected.type === "text" ? selected.fontSize : undefined };
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const it = interaction.current;
    if (!it) return;
    const p = toDesign(e.clientX, e.clientY);
    const dx = p.x - it.startX;
    const dy = p.y - it.startY;
    const group = `gesture-${gestureId.current}`;
    if (it.kind === "move") {
      const moved = { ...it.origin, x: Math.round(it.origin.x + dx), y: Math.round(it.origin.y + dy) };
      if (showGuides && !e.altKey) {
        const snapped = snapBox(moved, it.others, design, 6 / zoom);
        setGuides(snapped.guides);
        onChange(it.id, { x: Math.round(snapped.x), y: Math.round(snapped.y) }, group);
      } else {
        setGuides([]);
        onChange(it.id, { x: moved.x, y: moved.y }, group);
      }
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
    interaction.current = null;
    setGuides([]);
  };

  const showHandles = selected && selectedBounds && !selected.locked;
  const handles: Handle[] = selected?.type === "text" ? ["nw", "ne", "e", "se", "sw", "w"] : selected?.type === "line" ? ["e", "w"] : HANDLES;

  return (
    <div className="relative shadow-paper" style={{ width: design.width * zoom, height: design.height * zoom }}>
      <canvas ref={canvasRef} className="block size-full" aria-label={`Banner canvas, ${design.width} by ${design.height} pixels`} role="img" />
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
        {selectedBounds && (
          <div
            className={cn("pointer-events-none absolute outline outline-2 outline-primary", selected?.locked && "outline-dashed outline-muted-foreground")}
            style={{ left: selectedBounds.x * zoom, top: selectedBounds.y * zoom, width: selectedBounds.width * zoom, height: selectedBounds.height * zoom }}
          >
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
      </div>
    </div>
  );
}
