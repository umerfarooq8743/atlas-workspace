"use client";

import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Segmented, Switch } from "@/components/ui/primitives";
import { uuidV4, uuidV7, uuidVersion } from "../../transformations/dev";
import { useHydrated } from "@/hooks/use-browser";
import { Pane } from "../pane";
import { Panel } from "./shared";

interface Options {
  version: "4" | "7";
  count: number;
  upper: boolean;
  hyphens: boolean;
}

const DEFAULTS: Options = { version: "4", count: 10, upper: false, hyphens: true };

function generateList(o: Options): string {
  return Array.from({ length: o.count }, () => {
    let id = o.version === "4" ? uuidV4() : uuidV7();
    if (!o.hyphens) id = id.replace(/-/g, "");
    return o.upper ? id.toUpperCase() : id;
  }).join("\n");
}

export default function UuidGeneratorTool() {
  const [opts, setOpts] = useState<Options>(DEFAULTS);
  // Random IDs are produced in the initial state and in event handlers, never during render.
  const [output, setOutput] = useState(() => generateList(DEFAULTS));
  const [check, setCheck] = useState("");
  const { version, count, upper, hyphens } = opts;
  // The pre-rendered HTML and the browser generate different IDs; show them only once hydrated.
  const hydrated = useHydrated();

  const update = (patch: Partial<Options>) => {
    const next = { ...opts, ...patch };
    setOpts(next);
    setOutput(generateList(next));
  };

  const v = check.trim() ? uuidVersion(check.includes("-") ? check : check.replace(/^(.{8})(.{4})(.{4})(.{4})(.{12})$/, "$1-$2-$3-$4-$5")) : null;

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
      <div className="space-y-4">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3 rounded-xl border border-border bg-surface px-4 py-3 shadow-xs">
          <Segmented label="Version" value={version} onValueChange={(v4) => update({ version: v4 })} options={[{ value: "4", label: "v4 · random" }, { value: "7", label: "v7 · time-ordered" }]} />
          <label className="flex items-center gap-2 text-[13px]">
            Count
            <Input type="number" min={1} max={1000} value={count} onChange={(e) => update({ count: Math.max(1, Math.min(1000, Number(e.target.value) || 1)) })} className="h-8 w-20" />
          </label>
          <label className="flex items-center gap-2 text-[13px]">
            <Switch checked={upper} onCheckedChange={(u) => update({ upper: u })} /> Uppercase
          </label>
          <label className="flex items-center gap-2 text-[13px]">
            <Switch checked={hyphens} onCheckedChange={(h) => update({ hyphens: h })} /> Hyphens
          </label>
          <Button size="sm" variant="primary" className="ml-auto" onClick={() => setOutput(generateList(opts))}>
            <RefreshCw /> Generate
          </Button>
        </div>
        <Pane id="uuid-output" label={`${count} UUID${count === 1 ? "" : "s"}`} value={hydrated ? output : ""} readOnly copy download={{ filename: "uuids", format: "txt" }} className="h-[26rem]" />
      </div>
      <Panel title="Validate a UUID">
        <Input value={check} onChange={(e) => setCheck(e.target.value)} placeholder="Paste a UUID" aria-label="UUID to validate" className="font-mono text-xs" />
        {check.trim() && <p className="mt-2 text-sm">{v ? <span className="text-success">Valid UUID, version {v}</span> : <span className="text-destructive">Not a valid RFC 9562 UUID</span>}</p>}
        <p className="mt-4 text-xs text-muted-foreground text-pretty">
          UUIDs are generated with the browser&apos;s cryptographically secure random generator. v7 embeds a millisecond timestamp so IDs sort by creation time, which suits database keys.
        </p>
      </Panel>
    </div>
  );
}
