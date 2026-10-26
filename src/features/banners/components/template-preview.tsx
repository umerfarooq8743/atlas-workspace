"use client";

import { useEffect, useRef } from "react";
import type { BannerPreset } from "@/config/banner-presets";
import { loadDesignFonts, renderDesign } from "../canvas/render";
import type { BannerContent, BannerTemplate } from "../templates";

/** Live canvas thumbnail of a template at a given size. */
export function TemplatePreview({ template, size, content, preset }: { template: BannerTemplate; size: { width: number; height: number }; content: BannerContent; preset?: BannerPreset }) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || size.width <= 0 || size.height <= 0) return;
    let cancelled = false;
    const design = { width: size.width, height: size.height, ...template.build(size, content, preset) };
    const scale = Math.min(1, 480 / size.width, 270 / size.height);
    const draw = () => {
      if (cancelled) return;
      canvas.width = Math.round(size.width * scale);
      canvas.height = Math.round(size.height * scale);
      const ctx = canvas.getContext("2d");
      if (ctx) renderDesign(ctx, design, { scale, images: new Map() });
    };
    draw();
    void loadDesignFonts(design).then(draw);
    return () => {
      cancelled = true;
    };
  }, [template, size, content, preset]);

  return (
    <div className="checkerboard flex aspect-video items-center justify-center p-2">
      <canvas ref={ref} className="max-h-full max-w-full shadow-sm" aria-hidden />
    </div>
  );
}
