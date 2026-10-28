"use client";

import { useCallback, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import type { ResumeDocument } from "../schemas/resume";
import { buildTemplateBlocks, type Block } from "./blocks";
import { paginateColumns } from "./paginate";
import { buildResumeView, type ResumeView } from "./view-model";
import { useHydrated } from "@/hooks/use-browser";

export interface PaginationInfo {
  pageCount: number;
  ready: boolean;
}

interface ResumePagesProps {
  doc: ResumeDocument;
  /**
   * "paginated" measures blocks and splits them across pages (editor preview,
   * print/PDF). "first-page" renders a single clipped page (thumbnails); it is
   * safe to render on the server.
   */
  mode?: "paginated" | "first-page";
  onPagination?: (info: PaginationInfo) => void;
  className?: string;
  pageClassName?: string;
  /** Render contact details and URLs as links (disable inside other links). */
  links?: boolean;
}

interface Layout {
  pageCount: number;
  main: string[][];
  sidebar: string[][];
}

function PageFrame({
  view,
  pageIndex,
  header,
  main,
  sidebar,
  className,
  measuring,
}: {
  view: ResumeView;
  pageIndex: number;
  header: React.ReactNode | null;
  main: Block[];
  sidebar: Block[];
  className?: string;
  measuring?: boolean;
}) {
  const { layout, look } = view.template;
  const twoColumn = layout.kind === "two-column";
  const first = pageIndex === 0;
  const style = {
    ...view.style,
    "--r-side-frac": String(layout.sidebarFraction ?? 0.32),
  } as CSSProperties;

  const renderBlocks = (blocks: Block[]) =>
    blocks.map((b) => (
      <div key={b.key} data-block={b.key} className="rt-block-wrap">
        {b.node}
      </div>
    ));

  return (
    <div
      className={`rt-page ${className ?? ""}`}
      data-template={view.template.id}
      data-head={look?.header}
      data-name={look?.name}
      data-heading={look?.heading}
      data-bullet={look?.bullet}
      data-deco={look?.deco}
      data-sidebar={look?.sidebar}
      data-contacts={look?.contacts}
      data-subtitle={look?.subtitle}
      data-dates={look?.dates}
      data-first={first || undefined}
      data-measuring={measuring || undefined}
      data-page={pageIndex + 1}
      style={style}
    >
      <div className="rt-page-inner">
        {first && header && (
          <div className="rt-header-wrap" data-header>
            {header}
          </div>
        )}
        {twoColumn ? (
          <div className={`rt-columns rt-columns-${layout.sidebar}${first && header ? " rt-after-header" : ""}`}>
            <div className="rt-sidebar-bg" aria-hidden />
            <div className="rt-col rt-col-side" data-column="sidebar">
              {renderBlocks(sidebar)}
            </div>
            <div className="rt-col rt-col-main" data-column="main">
              {renderBlocks(main)}
            </div>
          </div>
        ) : (
          <div className="rt-columns rt-columns-single">
            <div className="rt-col rt-col-main" data-column="main">
              {renderBlocks(main)}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Renders a resume as fixed-size pages. The same component drives the
 * editor preview, template thumbnails and the print/PDF view, so what the
 * user sees is what they export.
 */
export function ResumePages({ doc, mode = "paginated", onPagination, className, pageClassName, links = true }: ResumePagesProps) {
  const view = useMemo(() => buildResumeView(doc, { links }), [doc, links]);
  const blocks = useMemo(() => buildTemplateBlocks(view), [view]);
  const [layout, setLayout] = useState<Layout | null>(null);
  const [fontEpoch, setFontEpoch] = useState(0);
  const measureRef = useRef<HTMLDivElement>(null);
  const mounted = useHydrated();
  const callbackRef = useRef(onPagination);
  useLayoutEffect(() => {
    callbackRef.current = onPagination;
  });

  useLayoutEffect(() => {
    if (typeof document === "undefined" || !document.fonts) return;
    const bump = () => setFontEpoch((n) => n + 1);
    document.fonts.addEventListener("loadingdone", bump);
    void document.fonts.ready.then(bump);
    return () => document.fonts.removeEventListener("loadingdone", bump);
  }, []);

  const measure = useCallback(() => {
    const root = measureRef.current;
    if (!root) return;
    // Never re-paginate while the print dialog is laying out the document.
    if (typeof window !== "undefined" && window.matchMedia?.("print").matches) return;
    const headerEl = root.querySelector<HTMLElement>("[data-header]");
    const headerHeight = headerEl ? headerEl.getBoundingClientRect().height : 0;
    const read = (column: "main" | "sidebar", list: Block[]) =>
      list.map((b) => {
        const el = root.querySelector<HTMLElement>(`[data-column="${column}"] [data-block="${CSS.escape(b.key)}"]`);
        return { key: b.key, height: el ? el.getBoundingClientRect().height : 0, keepWithNext: b.keepWithNext };
      });
    const pageHeight = view.page.contentHeightPx - 1;
    const result = paginateColumns(
      { main: read("main", blocks.main), sidebar: read("sidebar", blocks.sidebar) },
      pageHeight - headerHeight,
      pageHeight,
    );
    const next: Layout = {
      pageCount: result.pageCount,
      main: result.columns.main ?? [[]],
      sidebar: result.columns.sidebar ?? [[]],
    };
    setLayout(next);
    callbackRef.current?.({ pageCount: next.pageCount, ready: true });
  }, [blocks, view.page.contentHeightPx]);

  useLayoutEffect(() => {
    if (mode !== "paginated" || !mounted) return;
    // Measuring rendered blocks and storing the resulting layout is the intended
    // use of a layout effect (it runs before paint, so there is no flicker).
    measure();
  }, [mode, mounted, measure, fontEpoch]);

  const byKey = useMemo(() => {
    const map = new Map<string, Block>();
    for (const b of [...blocks.main, ...blocks.sidebar]) map.set(b.key, b);
    return map;
  }, [blocks]);

  const pick = (keys: string[] | undefined) => (keys ?? []).map((k) => byKey.get(k)).filter((b): b is Block => Boolean(b));

  const measurer =
    mode === "paginated" && mounted
      ? createPortal(
          <div ref={measureRef} className="rt-measurer" aria-hidden>
            <PageFrame view={view} pageIndex={0} header={blocks.header} main={blocks.main} sidebar={blocks.sidebar} measuring />
          </div>,
          document.body,
        )
      : null;

  if (mode === "first-page" || !layout) {
    return (
      <div className={className} data-pages={1} data-ready={mode === "first-page" ? "true" : "false"}>
        <PageFrame view={view} pageIndex={0} header={blocks.header} main={blocks.main} sidebar={blocks.sidebar} className={pageClassName} />
        {measurer}
      </div>
    );
  }

  return (
    <div className={className} data-pages={layout.pageCount} data-ready="true">
      {Array.from({ length: layout.pageCount }, (_, i) => (
        <PageFrame
          key={i}
          view={view}
          pageIndex={i}
          header={blocks.header}
          main={pick(layout.main[i])}
          sidebar={pick(layout.sidebar[i])}
          className={pageClassName}
        />
      ))}
      {measurer}
    </div>
  );
}
