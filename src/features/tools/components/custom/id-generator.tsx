"use client";

import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input, NativeSelect } from "@/components/ui/input";
import { Segmented } from "@/components/ui/primitives";
import { useHydrated } from "@/hooks/use-browser";
import { idsForOnePercentCollision, NANOID_ALPHABET, nanoid, ulid, ulidTimestamp } from "../../transformations/generators";
import { Pane } from "../pane";
import { ErrorText, NumberField, PrivacyNote, ToolBar } from "./kit";
import { Panel } from "./shared";

type Kind = "ulid" | "nanoid";
interface Opts {
  kind: Kind;
  count: number;
  size: number;
  alphabet: string;
  lower: boolean;
}

const PRESETS = [
  { value: NANOID_ALPHABET, label: "URL-safe (64)" },
  { value: "0123456789abcdefghijklmnopqrstuvwxyz", label: "Lowercase + digits" },
  { value: "0123456789ABCDEFGHJKMNPQRSTVWXYZ", label: "No look-alikes" },
  { value: "0123456789", label: "Digits" },
];

function make(o: Opts): { text: string; error?: string } {
  try {
    const list = Array.from({ length: o.count }, () => (o.kind === "ulid" ? (o.lower ? ulid().toLowerCase() : ulid()) : nanoid(o.size, o.alphabet)));
    return { text: list.join("\n") };
  } catch (e) {
    return { text: "", error: e instanceof Error ? e.message : "Could not generate IDs" };
  }
}

export default function IdGeneratorTool() {
  const [o, setO] = useState<Opts>({ kind: "ulid", count: 10, size: 21, alphabet: NANOID_ALPHABET, lower: false });
  const [out, setOut] = useState(() => make(o));
  const [check, setCheck] = useState("");
  const hydrated = useHydrated();
  const update = (patch: Partial<Opts>) => {
    const next = { ...o, ...patch };
    setO(next);
    setOut(make(next));
  };
  const ts = check.trim() ? ulidTimestamp(check) : null;
  const uniq = new Set(o.alphabet).size;
  const safeCount = idsForOnePercentCollision(o.size, uniq);

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
      <div className="space-y-4">
        <ToolBar>
          <Segmented label="Format" value={o.kind} onValueChange={(kind) => update({ kind })} options={[{ value: "ulid", label: "ULID" }, { value: "nanoid", label: "Nano ID" }]} />
          <NumberField label="Count" value={o.count} min={1} max={1000} onChange={(v) => update({ count: Math.max(1, Math.min(1000, Number(v) || 1)) })} className="w-24" />
          {o.kind === "nanoid" ? (
            <>
              <NumberField label="Length" value={o.size} min={2} max={256} onChange={(v) => update({ size: Math.max(2, Math.min(256, Number(v) || 21)) })} className="w-24" />
              <label className="flex flex-col gap-1.5 text-[13px] font-medium">
                Alphabet
                <NativeSelect value={PRESETS.some((p) => p.value === o.alphabet) ? o.alphabet : ""} onChange={(e) => e.target.value && update({ alphabet: e.target.value })}>
                  {PRESETS.map((p) => (
                    <option key={p.label} value={p.value}>
                      {p.label}
                    </option>
                  ))}
                  <option value="">Custom</option>
                </NativeSelect>
              </label>
              <label className="flex min-w-40 flex-1 flex-col gap-1.5 text-[13px] font-medium">
                Characters
                <Input value={o.alphabet} onChange={(e) => update({ alphabet: e.target.value })} className="font-mono text-xs" aria-label="Custom alphabet" />
              </label>
            </>
          ) : (
            <Segmented label="Case" value={o.lower ? "lower" : "upper"} onValueChange={(v) => update({ lower: v === "lower" })} options={[{ value: "upper", label: "UPPER" }, { value: "lower", label: "lower" }]} />
          )}
          <Button size="sm" variant="primary" className="ml-auto" onClick={() => setOut(make(o))}>
            <RefreshCw /> Generate
          </Button>
        </ToolBar>
        <ErrorText>{out.error}</ErrorText>
        <Pane id="id-output" label={o.kind === "ulid" ? "ULIDs" : "Nano IDs"} value={hydrated ? out.text : ""} readOnly copy download={{ filename: o.kind, format: "txt" }} className="h-[24rem]" />
      </div>
      <div className="space-y-4">
        {o.kind === "ulid" ? (
          <Panel title="Decode a ULID">
            <Input value={check} onChange={(e) => setCheck(e.target.value)} placeholder="01J…" aria-label="ULID to decode" className="font-mono text-xs" />
            {check.trim() && <p className="mt-2 text-sm">{ts !== null ? <span className="text-success">Created {new Date(ts).toISOString()}</span> : <span className="text-destructive">Not a valid ULID</span>}</p>}
            <PrivacyNote>
              <span className="mt-4 block">ULIDs are 26 characters: a 48-bit millisecond timestamp followed by 80 random bits, in Crockford Base32. They sort by creation time.</span>
            </PrivacyNote>
          </Panel>
        ) : (
          <Panel title="Collision risk">
            <p className="text-sm">
              With {uniq} characters and length {o.size}, you could create about <strong className="tabular-nums">{Number.isFinite(safeCount) ? safeCount.toExponential(2) : "∞"}</strong> IDs before a 1% chance of any duplicate.
            </p>
          </Panel>
        )}
      </div>
    </div>
  );
}
