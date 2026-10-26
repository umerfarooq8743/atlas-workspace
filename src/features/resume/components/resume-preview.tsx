"use client";

import { useDeferredValue, useEffect, useRef, useState } from "react";
import { Minus, Plus, ScanSearch } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/primitives";
import { pluralize } from "@/lib/utils";
import type { ResumeDocument } from "../schemas/resume";
import { MM_TO_PX, PAGE_SIZES } from "../templates/registry";
import { ResumePages, type PaginationInfo } from "../templates/resume-document";

const PAGE_GAP = 24;
const ZOOM_STEPS = [0.5, 0.6, 0.75, 0.9, 1, 1.15, 1.3, 1.5];

/** Scaled, paginated live preview. Uses the exact pages that print/PDF uses. */
export function ResumePreview({ doc }: { doc: ResumeDocument }) {
  const deferred = useDeferredValue(doc);
  const containerRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [zoom, setZoom] = useState<number | "fit">("fit");
  const [pagination, setPagination] = useState<PaginationInfo>({ pageCount: 1, ready: false });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => setWidth(entry?.contentRect.width ?? 0));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const size = PAGE_SIZES[deferred.settings.pageSize];
  const pageW = size.widthMm * MM_TO_PX;
  const pageH = size.heightMm * MM_TO_PX;
  const fitScale = width ? Math.min(1.1, Math.max(0.25, (width - 48) / pageW)) : 0.6;
  const scale = zoom === "fit" ? fitScale : zoom;
  const pages = pagination.pageCount;
  const totalH = pages * pageH + (pages - 1) * PAGE_GAP;

  const stepZoom = (dir: 1 | -1) => {
    const current = zoom === "fit" ? fitScale : zoom;
    const next = dir > 0 ? ZOOM_STEPS.find((z) => z > current + 0.001) : [...ZOOM_STEPS].reverse().find((z) => z < current - 0.001);
    if (next) setZoom(next);
  };

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="flex h-11 shrink-0 items-center justify-between gap-2 border-b border-border px-3">
        <p className="text-xs text-muted-foreground" aria-live="polite">
          <span className="font-medium text-foreground">{pluralize(pages, "page")}</span> · {deferred.settings.pageSize}
          {pages > 2 && <span className="ml-1.5 text-warning">· most resumes fit on 1–2 pages</span>}
        </p>
        <div className="flex items-center gap-0.5">
          <Tooltip content="Zoom out">
            <Button size="icon-xs" variant="subtle" onClick={() => stepZoom(-1)} aria-label="Zoom out">
              <Minus />
            </Button>
          </Tooltip>
          <span className="w-11 text-center text-xs tabular-nums text-muted-foreground">{Math.round(scale * 100)}%</span>
          <Tooltip content="Zoom in">
            <Button size="icon-xs" variant="subtle" onClick={() => stepZoom(1)} aria-label="Zoom in">
              <Plus />
            </Button>
          </Tooltip>
          <Tooltip content="Fit to width">
            <Button size="icon-xs" variant={zoom === "fit" ? "soft" : "subtle"} onClick={() => setZoom("fit")} aria-label="Fit to width">
              <ScanSearch />
            </Button>
          </Tooltip>
        </div>
      </div>
      <div ref={containerRef} className="scrollbar-thin bg-dots min-h-0 flex-1 overflow-auto bg-surface-sunken" aria-label="Resume preview" role="region">
        <div className="mx-auto py-6" style={{ width: pageW * scale, height: totalH * scale + 48 }}>
          <div className="origin-top-left" style={{ transform: `scale(${scale})`, width: pageW }}>
            <ResumePages doc={deferred} onPagination={setPagination} className="flex flex-col gap-6" pageClassName="shadow-paper" />
          </div>
        </div>
      </div>
    </div>
  );
}
