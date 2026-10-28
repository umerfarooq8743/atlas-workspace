"use client";

import { useState } from "react";
import { ImagePlus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { blobToDataUrl, pickFiles } from "@/lib/export/download";
import { canvasToBlob, loadImage } from "@/lib/export/image";
import { MAX_PHOTO_DATA_URL_LENGTH } from "../schemas/resume";
import { TEMPLATES } from "../templates/registry";
import type { ResumeDocument } from "../schemas/resume";

const MAX_SOURCE_BYTES = 20 * 1024 * 1024;
const OUTPUT_SIZE = 480;

/** Square-crops and downsizes a photo to a small JPEG data URL. Runs locally. */
export async function prepareProfilePhoto(file: File): Promise<string> {
  if (!/^image\/(png|jpeg|webp|gif|avif)$/.test(file.type)) throw new Error("Choose a PNG, JPEG, WebP, GIF or AVIF image.");
  if (file.size > MAX_SOURCE_BYTES) throw new Error("That image is larger than 20 MB.");
  const img = await loadImage(file);
  try {
    const side = Math.min(img.naturalWidth, img.naturalHeight);
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = Math.min(OUTPUT_SIZE, side);
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas is not available in this browser.");
    ctx.imageSmoothingQuality = "high";
    // Centre crop; faces are usually near the top third, so bias upwards slightly.
    const sx = (img.naturalWidth - side) / 2;
    const sy = Math.max(0, (img.naturalHeight - side) * 0.35);
    ctx.drawImage(img, sx, sy, side, side, 0, 0, canvas.width, canvas.height);
    for (const quality of [0.86, 0.75, 0.6]) {
      const url = await blobToDataUrl(await canvasToBlob(canvas, "image/jpeg", quality));
      if (url.length <= MAX_PHOTO_DATA_URL_LENGTH) return url;
    }
    throw new Error("The photo is still too large after compression.");
  } finally {
    URL.revokeObjectURL(img.src);
  }
}

export function PhotoField({ doc, onChange }: { doc: ResumeDocument; onChange: (photo: string) => void }) {
  const [busy, setBusy] = useState(false);
  const photo = doc.profile.photo;
  const supported = TEMPLATES[doc.settings.templateId]?.look?.photo;

  const choose = async () => {
    const [file] = await pickFiles("image/png,image/jpeg,image/webp,image/gif,image/avif");
    if (!file) return;
    setBusy(true);
    try {
      onChange(await prepareProfilePhoto(file));
      toast.success("Photo added");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not use this image.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="mb-6 flex items-center gap-4 rounded-xl border border-border bg-surface p-4">
      <div className="grid size-16 shrink-0 place-items-center overflow-hidden rounded-full bg-muted text-muted-foreground">
        {photo ? <img src={photo} alt="Your profile photo" className="size-full object-cover" /> : <ImagePlus className="size-6" aria-hidden />}
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-medium">Profile photo <span className="font-normal text-muted-foreground">(optional)</span></p>
        <p className="text-xs text-muted-foreground text-pretty">
          {supported && supported !== "none"
            ? "Shown by this template. Resized on your device; never uploaded."
            : "This template doesn't show photos. Choose one tagged “With photo” in Design to display it. Many employers prefer resumes without photos."}
        </p>
      </div>
      <div className="flex shrink-0 gap-1.5">
        <Button size="sm" variant="secondary" loading={busy} onClick={() => void choose()}>
          {photo ? "Replace" : "Add photo"}
        </Button>
        {photo && (
          <Button size="icon-sm" variant="subtle" aria-label="Remove photo" onClick={() => onChange("")}>
            <Trash2 />
          </Button>
        )}
      </div>
    </div>
  );
}
