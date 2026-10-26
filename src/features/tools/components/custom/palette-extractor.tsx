"use client";

import { useEffect, useMemo, useState } from "react";
import { RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/primitives";
import { downloadText } from "@/lib/export/download";
import { extractPalette, fitWithin, loadImage, renderToCanvas } from "@/lib/export/image";
import { formatColor, parseColor } from "../../transformations/color";
import { ImageDropzone } from "./image-dropzone";
import { CopyField, Panel } from "./shared";

export default function PaletteExtractorTool() {
  const [file, setFile] = useState<File | null>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [count, setCount] = useState(6);

  useEffect(() => {
    if (!file) return;
    loadImage(file).then(setImg).catch((e) => toast.error(e.message));
  }, [file]);

  const palette = useMemo(() => {
    if (!img) return [];
    // Downsample to keep k-means fast regardless of the original size.
    const { width, height } = fitWithin(img.naturalWidth, img.naturalHeight, 160, 160);
    const canvas = renderToCanvas(img, width, height);
    const data = canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height).data;
    return extractPalette(data, count);
  }, [img, count]);

  if (!file || !img) return <ImageDropzone onFile={setFile} className="min-h-72" />;

  const css = `:root {\n${palette.map((p, i) => `  --palette-${i + 1}: ${p.hex};`).join("\n")}\n}`;

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_24rem]">
      <div className="space-y-4">
        <div className="overflow-hidden rounded-xl border border-border bg-surface">
          <img src={img.src} alt="Source" className="max-h-96 w-full object-contain" />
        </div>
        <div className="flex h-24 overflow-hidden rounded-xl border border-border shadow-sm">
          {palette.map((p) => (
            <div key={p.hex} className="flex items-end p-2 text-[11px] font-medium" style={{ background: p.hex, flexGrow: Math.max(p.share, 0.04), color: (parseColor(p.hex)?.r ?? 0) * 0.3 + (parseColor(p.hex)?.g ?? 0) * 0.59 + (parseColor(p.hex)?.b ?? 0) * 0.11 > 150 ? "#111" : "#fff" }}>
              {Math.round(p.share * 100)}%
            </div>
          ))}
        </div>
      </div>
      <Panel title="Palette" actions={<Button size="xs" variant="subtle" onClick={() => downloadText(css, "palette", "css")}>Export CSS</Button>}>
        <div>
          <span id="pe-count" className="text-[13px] font-medium">
            Colours · {count}
          </span>
          <Slider aria-labelledby="pe-count" thumbLabel="Number of colours" min={2} max={12} value={[count]} onValueChange={([v]) => setCount(v ?? 6)} className="mt-2" />
        </div>
        <div className="mt-4 space-y-2">
          {palette.map((p) => (
            <div key={p.hex} className="flex items-center gap-2">
              <span className="size-8 shrink-0 rounded-md border border-border" style={{ background: p.hex }} aria-hidden />
              <CopyField label={p.hex} value={formatColor(parseColor(p.hex)!).rgb} className="flex-1" />
            </div>
          ))}
        </div>
        <Button variant="secondary" className="mt-4" onClick={() => { setFile(null); setImg(null); }}>
          <RefreshCw /> Another image
        </Button>
      </Panel>
    </div>
  );
}
