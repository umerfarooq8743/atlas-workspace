"use client";

import { memo, useEffect, useRef, useState } from "react";
import type { ResumeDocument } from "../schemas/resume";
import { PAGE_SIZES, MM_TO_PX } from "../templates/registry";
import { ResumePages } from "../templates/resume-document";
import { cn } from "@/lib/utils";

/**
 * First page of a resume scaled to fit its container width.
 * Server-renderable (no measurement), so gallery pages stay static.
 */
export const ResumeThumbnail = memo(function ResumeThumbnail({ doc, className }: { doc: ResumeDocument; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const page = PAGE_SIZES[doc.settings.pageSize];
  const pageWidthPx = page.widthMm * MM_TO_PX;
  const [scale, setScale] = useState(0.3);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const update = () => setScale(el.clientWidth / pageWidthPx);
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    return () => ro.disconnect();
  }, [pageWidthPx]);

  return (
    <div
      ref={ref}
      className={cn("relative w-full overflow-hidden bg-white", className)}
      style={{ aspectRatio: `${page.widthMm} / ${page.heightMm}` }}
      aria-hidden
    >
      <div className="pointer-events-none absolute left-0 top-0 origin-top-left select-none" style={{ transform: `scale(${scale})` }} inert>
        <ResumePages doc={doc} mode="first-page" links={false} />
      </div>
    </div>
  );
});
