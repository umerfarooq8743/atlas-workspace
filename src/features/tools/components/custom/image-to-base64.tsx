"use client";

import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { blobToDataUrl } from "@/lib/export/download";
import { formatBytes } from "@/lib/utils";
import { Pane } from "../pane";
import { ImageDropzone } from "./image-dropzone";
import { CopyField } from "./shared";

export default function ImageToBase64Tool() {
  const [file, setFile] = useState<File | null>(null);
  const [dataUrl, setDataUrl] = useState("");

  useEffect(() => {
    if (!file) return;
    void blobToDataUrl(file).then(setDataUrl);
  }, [file]);

  if (!file || !dataUrl) return <ImageDropzone onFile={setFile} className="min-h-72" />;
  const b64 = dataUrl.slice(dataUrl.indexOf(",") + 1);

  return (
    <div className="grid gap-4 lg:grid-cols-[20rem_1fr]">
      <div className="space-y-3">
        <div className="checkerboard flex aspect-square items-center justify-center overflow-hidden rounded-xl border border-border p-3">
          <img src={dataUrl} alt={file.name} className="max-h-full max-w-full object-contain" />
        </div>
        <p className="text-xs text-muted-foreground">
          {file.name} · {formatBytes(file.size)} → {formatBytes(dataUrl.length)} as text ({Math.round((dataUrl.length / file.size - 1) * 100)}% larger)
        </p>
        {file.size > 50 * 1024 && <p className="text-xs text-warning">Inlining images over ~50 KB usually hurts performance. Prefer a normal file for large images.</p>}
        <Button variant="secondary" onClick={() => { setFile(null); setDataUrl(""); }}>
          <RefreshCw /> Choose another
        </Button>
      </div>
      <div className="space-y-3">
        <CopyField label="CSS" value={`background-image: url("${dataUrl.slice(0, 60)}…");`} />
        <div className="grid gap-2 sm:grid-cols-2">
          <CopyField label="HTML" value={`<img src="${dataUrl}" alt="" />`} />
          <CopyField label="CSS url()" value={`url("${dataUrl}")`} />
        </div>
        <Pane id="i64-data" label="Data URI" value={dataUrl} readOnly copy className="h-64" />
        <Pane id="i64-raw" label="Raw Base64" value={b64} readOnly copy className="h-48" />
      </div>
    </div>
  );
}
