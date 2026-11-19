"use client";

import { useEffect, useRef, useState } from "react";
import { presetFor } from "@/config/banner-presets";
import { loadDesignFonts, renderDesign } from "@/features/banners/canvas/render";
import { cn } from "@/lib/utils";
import type { CardContent } from "../domain/content";
import { buildMeasured, previewImages } from "../services/build";
import type { CardTemplate } from "../templates";

/**
 * Live canvas render of a template with the given content, using the same
 * renderer as the editor and exports. Re-renders (debounced) as content
 * changes. With `lazy`, nothing is drawn until the card scrolls near the
 * viewport, so a gallery of hundreds of templates stays fast.
 */
export function CardPreview({ template, content, photo = null, presetId, maxWidth, maxHeight, className, debounce = 0, lazy = false }: { template: CardTemplate; content: CardContent; photo?: Blob | null; presetId?: string; maxWidth: number; maxHeight: number; className?: string; debounce?: number; lazy?: boolean }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [ready, setReady] = useState(false);
  const [visible, setVisible] = useState(!lazy);
  const preset = presetFor(presetId ?? template.presetId);
  const width = preset?.width ?? 1000;
  const height = preset?.height ?? 1000;
  const scale = Math.min(maxWidth / width, maxHeight / height);
  const key = JSON.stringify(content);

  useEffect(() => {
    if (visible) return;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") {
      // Old browsers: render straight away.
      const t = setTimeout(() => setVisible(true), 0);
      return () => clearTimeout(t);
    }
    const io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && setVisible(true), { rootMargin: "300px" });
    io.observe(el);
    return () => io.disconnect();
  }, [visible]);

  useEffect(() => {
    if (!visible) return;
    let cancelled = false;
    const timer = setTimeout(async () => {
      const canvas = ref.current;
      if (!canvas) return;
      const parsed = JSON.parse(key) as CardContent;
      const size = { width, height };
      const { images, assets } = await previewImages(template, size, parsed, scale, photo).catch(() => ({ images: new Map(), assets: { ornamentCount: 0, ornament: () => null, qr: () => null, photo: () => null } }));
      if (cancelled) return;
      const design = { ...size, ...(await buildMeasured(template, size, parsed, assets)) };
      await loadDesignFonts(design);
      if (cancelled) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * scale * dpr);
      canvas.height = Math.round(height * scale * dpr);
      const ctx = canvas.getContext("2d");
      if (ctx) renderDesign(ctx, design, { scale: scale * dpr, images });
      setReady(true);
    }, debounce);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [visible, template, key, width, height, scale, debounce, photo]);

  return (
    <canvas
      ref={ref}
      aria-hidden
      className={cn("block rounded-md bg-muted shadow-[0_18px_40px_-20px_rgba(15,23,42,0.5)] transition-opacity duration-300", ready ? "opacity-100" : "opacity-30", className)}
      style={{ width: Math.round(width * scale), height: Math.round(height * scale) }}
    />
  );
}
