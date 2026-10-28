"use client";

import { useEffect, useRef } from "react";
import type { BannerPreset } from "@/config/banner-presets";
import { loadDesignFonts, renderDesign } from "../canvas/render";
import type { BannerContent, BannerTemplate } from "../templates";

/** Live canvas thumbnail of a template at a given size. */
export function TemplatePreview({ template, size, content, preset }: { template: BannerTemplate; size: { width: number; height: number }; content: BannerContent; preset?: BannerPreset }) {
  const ref = useRef<HTMLCanvasElement>(null);

  const { width, height } = size;
  // Keep the latest preset/content in refs so the effect only re-runs when
  // something that changes the picture changes (not on every parent render).
  const presetRef = useRef(preset);
  const contentKey = JSON.stringify(content);
  useEffect(() => {
    presetRef.current = preset;
  });

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || width <= 0 || height <= 0) return;
    let cancelled = false;
    const design = { width, height, ...template.build({ width, height }, JSON.parse(contentKey) as BannerContent, presetRef.current) };
    const scale = Math.min(1, 480 / width, 270 / height);
    const draw = () => {
      if (cancelled) return;
      canvas.width = Math.round(width * scale);
      canvas.height = Math.round(height * scale);
      const ctx = canvas.getContext("2d");
      if (ctx) renderDesign(ctx, design, { scale, images: new Map() });
    };
    draw();
    void loadDesignFonts(design).then(draw);
    return () => {
      cancelled = true;
    };
  }, [template, width, height, contentKey, preset?.id]);

  return (
    <div className="checkerboard flex aspect-video items-center justify-center p-2">
      <canvas ref={ref} className="max-h-full max-w-full shadow-sm" aria-hidden />
    </div>
  );
}
