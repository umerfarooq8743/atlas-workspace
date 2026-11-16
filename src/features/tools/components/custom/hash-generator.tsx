"use client";

import { useDeferredValue, useEffect, useState } from "react";
import { FileUp, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input, Textarea } from "@/components/ui/input";
import { Segmented, Switch } from "@/components/ui/primitives";
import { pickFiles } from "@/lib/export/download";
import { formatBytes } from "@/lib/utils";
import { hashBytes, hmac, type HashAlgorithm } from "../../transformations/dev";
import { useToolInput } from "../tool-context";
import { CopyField, Panel } from "./shared";

const ALGORITHMS: HashAlgorithm[] = ["MD5", "SHA-1", "SHA-256", "SHA-384", "SHA-512"];

export default function HashGeneratorTool() {
  const [input, setInput] = useToolInput("The quick brown fox jumps over the lazy dog");
  const [file, setFile] = useState<File | null>(null);
  const [useHmac, setUseHmac] = useState(false);
  const [key, setKey] = useState("");
  const [upper, setUpper] = useState(false);
  const [compare, setCompare] = useState("");
  const [mode, setMode] = useState<"text" | "file">("text");
  const [hashes, setHashes] = useState<Record<string, string>>({});
  const deferred = useDeferredValue(input);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const data = mode === "file" && file ? new Uint8Array(await file.arrayBuffer()) : new TextEncoder().encode(deferred);
      const out: Record<string, string> = {};
      for (const alg of ALGORITHMS) {
        if (useHmac && alg === "MD5") continue;
        out[alg] = useHmac ? await hmac(data, key, alg as Exclude<HashAlgorithm, "MD5">) : await hashBytes(data, alg);
      }
      if (!cancelled) setHashes(out);
    })().catch((e) => toast.error(e instanceof Error ? e.message : "Hashing failed"));
    return () => {
      cancelled = true;
    };
  }, [deferred, file, mode, useHmac, key]);

  const cmp = compare.trim().toLowerCase();
  const match = cmp ? Object.entries(hashes).find(([, h]) => h === cmp)?.[0] : undefined;

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel title="Input">
        <Segmented className="mb-3" label="Input type" value={mode} onValueChange={setMode} options={[{ value: "text", label: "Text (UTF-8)" }, { value: "file", label: "File" }]} />
        {mode === "text" ? (
          <Textarea value={input} onChange={(e) => setInput(e.target.value)} rows={8} aria-label="Text to hash" className="font-mono text-[13px]" />
        ) : file ? (
          <div className="flex items-center gap-3 rounded-lg border border-border bg-surface-sunken px-3 py-3">
            <span className="min-w-0 flex-1 truncate text-sm">
              {file.name} <span className="text-muted-foreground">· {formatBytes(file.size)}</span>
            </span>
            <Button size="icon-xs" variant="subtle" onClick={() => setFile(null)} aria-label="Remove file">
              <X />
            </Button>
          </div>
        ) : (
          <Button
            variant="secondary"
            className="w-full"
            onClick={async () => {
              const [f] = await pickFiles("*/*");
              if (f && f.size > 500 * 1024 * 1024) toast.error("Files over 500 MB are not supported.");
              else if (f) setFile(f);
            }}
          >
            <FileUp /> Choose a file
          </Button>
        )}
        <div className="mt-4 space-y-3 border-t border-border pt-4">
          <label className="flex items-center gap-2 text-[13px]">
            <Switch checked={useHmac} onCheckedChange={setUseHmac} /> HMAC with secret key
          </label>
          {useHmac && <Input value={key} onChange={(e) => setKey(e.target.value)} placeholder="Secret key" aria-label="HMAC key" className="font-mono" type="password" autoComplete="off" />}
          <label className="flex items-center gap-2 text-[13px]">
            <Switch checked={upper} onCheckedChange={setUpper} /> Uppercase hex
          </label>
        </div>
      </Panel>
      <div className="min-w-0 space-y-4">
        <Panel title="Digests">
          <div className="space-y-2">
            {Object.entries(hashes).map(([alg, h]) => (
              <CopyField key={alg} label={useHmac ? `HMAC-${alg}` : alg} value={upper ? h.toUpperCase() : h} className={match === alg ? "border-success ring-1 ring-success/40" : undefined} />
            ))}
          </div>
        </Panel>
        <Panel title="Compare with a known hash">
          <Input value={compare} onChange={(e) => setCompare(e.target.value)} placeholder="Paste an expected checksum" aria-label="Expected hash" className="font-mono text-xs" />
          {cmp && <p className="mt-2 text-sm" aria-live="polite">{match ? <span className="text-success">Matches {match}.</span> : <span className="text-destructive">No algorithm matches.</span>}</p>}
        </Panel>
      </div>
    </div>
  );
}
