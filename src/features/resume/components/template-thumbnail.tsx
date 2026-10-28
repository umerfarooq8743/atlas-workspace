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

/**
 * Same as ResumeThumbnail, but only renders the page once it is close to
 * the viewport. Galleries show dozens of thumbnails; rendering (and
 * hydrating) them all up front made those pages slow.
 */
export function LazyResumeThumbnail({ doc, className, rootMargin = "600px" }: { doc: ResumeDocument; className?: string; rootMargin?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState(false);
  const page = PAGE_SIZES[doc.settings.pageSize];

  useEffect(() => {
    const el = ref.current;
    // Every supported browser has IntersectionObserver; without it the placeholder stays.
    if (!el || visible || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setVisible(true);
          io.disconnect();
        }
      },
      { rootMargin },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [visible, rootMargin]);

  if (visible) return <ResumeThumbnail doc={doc} className={className} />;
  return (
    <div ref={ref} className={cn("relative w-full overflow-hidden bg-white", className)} style={{ aspectRatio: `${page.widthMm} / ${page.heightMm}` }} aria-hidden>
      <div className="absolute inset-x-[12%] top-[8%] space-y-2">
        <div className="h-2.5 w-1/2 rounded bg-gray-200" />
        <div className="h-1.5 w-1/3 rounded bg-gray-100" />
        <div className="mt-4 h-1.5 w-full rounded bg-gray-100" />
        <div className="h-1.5 w-5/6 rounded bg-gray-100" />
        <div className="h-1.5 w-4/6 rounded bg-gray-100" />
      </div>
    </div>
  );
}
