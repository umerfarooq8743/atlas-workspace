"use client";

import { useDeferredValue, useMemo, useState } from "react";
import { toast } from "sonner";
import { Download, FileUp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Segmented, Switch } from "@/components/ui/primitives";
import { downloadBlob, pickFiles } from "@/lib/export/download";
import { formatBytes } from "@/lib/utils";
import { bytesToBase64, decodeBase64, encodeBase64 } from "../../transformations/dev";
import { Pane, PaneGrid } from "../pane";
import { useToolInput } from "../tool-context";

export default function Base64Tool() {
  const [input, setInput] = useToolInput("Hello, Toolnest! Zoë says “こんにちは” 👋");
  const [direction, setDirection] = useState<"encode" | "decode">("encode");
  const [urlSafe, setUrlSafe] = useState(false);
  const deferred = useDeferredValue(input);

  const result = useMemo(() => {
    if (!deferred) return { output: "", error: null as string | null, bytes: null as Uint8Array | null, binary: false };
    try {
      if (direction === "encode") return { output: encodeBase64(deferred, urlSafe), error: null, bytes: null, binary: false };
      const d = decodeBase64(deferred);
      return { output: d.isText ? d.text : "", error: null, bytes: d.bytes, binary: !d.isText };
    } catch (e) {
      return { output: "", error: e instanceof Error ? e.message : "Invalid Base64", bytes: null, binary: false };
    }
  }, [deferred, direction, urlSafe]);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-xl border border-border bg-surface px-4 py-3 shadow-xs">
        <Segmented label="Direction" value={direction} onValueChange={setDirection} options={[{ value: "encode", label: "Encode" }, { value: "decode", label: "Decode" }]} />
        {direction === "encode" && (
          <label className="flex items-center gap-2 text-[13px]">
            <Switch checked={urlSafe} onCheckedChange={setUrlSafe} /> URL-safe (no + / =)
          </label>
        )}
        <Button
          size="sm"
          variant="secondary"
          className="ml-auto"
          onClick={async () => {
            const [file] = await pickFiles("*/*");
            if (!file) return;
            if (file.size > 20 * 1024 * 1024) {
              toast.error("Files over 20 MB are too large to encode in the browser comfortably.");
              return;
            }
            const b64 = bytesToBase64(new Uint8Array(await file.arrayBuffer()));
            setDirection("decode");
            setInput(urlSafe ? b64.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "") : b64);
            toast.success(`Encoded ${file.name} (${formatBytes(file.size)})`);
          }}
        >
          <FileUp /> Encode a file
        </Button>
      </div>
      <PaneGrid>
        <Pane id="b64-input" label={direction === "encode" ? "Text" : "Base64"} value={input} onChange={setInput} onClear={() => setInput("")} onPaste error={result.error ? { message: result.error } : null} />
        <Pane
          id="b64-output"
          label={direction === "encode" ? "Base64" : "Decoded text"}
          value={result.output}
          readOnly
          copy
          download={{ filename: direction === "encode" ? "encoded" : "decoded", format: "txt" }}
          placeholder={result.binary ? "Binary data: download it below." : "Output appears here"}
          footer={
            result.binary && result.bytes ? (
              <span className="flex items-center gap-2">
                Binary content ({formatBytes(result.bytes.length)})
                <Button size="xs" variant="soft" onClick={() => downloadBlob(new Blob([result.bytes as BlobPart]), "decoded.bin")}>
                  <Download /> Download file
                </Button>
              </span>
            ) : undefined
          }
        />
      </PaneGrid>
    </div>
  );
}
