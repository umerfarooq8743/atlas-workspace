"use client";

import { useState, type ReactNode } from "react";
import { ImageUp } from "lucide-react";
import { toast } from "sonner";
import { pickFiles } from "@/lib/export/download";
import { cn, formatBytes } from "@/lib/utils";

export const MAX_IMAGE_SIZE = 40 * 1024 * 1024;

/** Accessible click-or-drop target for local image files. */
export function ImageDropzone({ onFile, children, className }: { onFile: (file: File) => void; children?: ReactNode; className?: string }) {
  const [dragging, setDragging] = useState(false);

  const accept = (file: File | undefined) => {
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast.error(`“${file.name}” is not an image.`);
      return;
    }
    if (file.size > MAX_IMAGE_SIZE) {
      toast.error(`“${file.name}” is ${formatBytes(file.size)}. The limit is ${formatBytes(MAX_IMAGE_SIZE)}.`);
      return;
    }
    onFile(file);
  };

  return (
    <button
      type="button"
      onClick={async () => accept((await pickFiles("image/*"))[0])}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        accept(e.dataTransfer.files[0]);
      }}
      className={cn(
        "flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-6 py-10 text-center transition-colors",
        dragging ? "border-primary bg-primary-soft/50" : "border-border-strong bg-surface hover:border-primary/60 hover:bg-accent/50",
        className,
      )}
    >
      {children ?? (
        <>
          <ImageUp className="size-8 text-primary" aria-hidden />
          <span className="text-sm font-medium">Drop an image or click to choose</span>
          <span className="text-xs text-muted-foreground">PNG, JPEG, WebP, GIF, SVG, AVIF · processed on your device</span>
        </>
      )}
    </button>
  );
}
