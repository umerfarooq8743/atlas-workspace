"use client";

import { useState } from "react";
import { RefreshCw } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Segmented, Slider, Switch } from "@/components/ui/primitives";
import { useHydrated } from "@/hooks/use-browser";
import { cn } from "@/lib/utils";
import { entropyBits, generatePassphrase, generatePassword, passwordAlphabet, PASSPHRASE_WORD_COUNT, strengthLabel, type PasswordOptions } from "../../transformations/generators";
import { Pane } from "../pane";
import { ErrorText, PrivacyNote, ToolBar } from "./kit";
import { Panel } from "./shared";

type Mode = "password" | "passphrase";

interface State extends PasswordOptions {
  mode: Mode;
  words: number;
  separator: string;
  capitalize: boolean;
  count: number;
}

const DEFAULTS: State = { mode: "password", length: 20, lower: true, upper: true, digits: true, symbols: true, excludeAmbiguous: false, words: 5, separator: "-", capitalize: true, count: 5 };

function make(s: State): { list: string[]; error?: string } {
  try {
    const one = () => (s.mode === "password" ? generatePassword(s) : generatePassphrase(s.words, s.separator, s.capitalize));
    return { list: Array.from({ length: s.count }, one) };
  } catch (e) {
    return { list: [], error: e instanceof Error ? e.message : "Could not generate" };
  }
}

const BAR = ["bg-destructive", "bg-destructive", "bg-warning", "bg-success", "bg-success"];

export default function PasswordGeneratorTool() {
  const [s, setS] = useState<State>(DEFAULTS);
  const [result, setResult] = useState(() => make(DEFAULTS));
  const hydrated = useHydrated();
  const update = (patch: Partial<State>) => {
    const next = { ...s, ...patch };
    setS(next);
    setResult(make(next));
  };

  const alphabet = passwordAlphabet(s).join("").length;
  const bits = s.mode === "password" ? entropyBits(s.length, alphabet) : entropyBits(s.words, PASSPHRASE_WORD_COUNT);
  const strength = strengthLabel(bits);

  return (
    <div className="grid gap-4 lg:grid-cols-[1fr_20rem]">
      <div className="space-y-4">
        <ToolBar>
          <Segmented label="Type" value={s.mode} onValueChange={(mode) => update({ mode })} options={[{ value: "password", label: "Password" }, { value: "passphrase", label: "Passphrase" }]} />
          {s.mode === "password" ? (
            <>
              <label className="flex min-w-48 flex-1 flex-col gap-2 text-[13px]">
                <span>
                  Length <strong className="tabular-nums">{s.length}</strong>
                </span>
                <Slider min={4} max={128} step={1} value={[s.length]} onValueChange={([v]) => update({ length: v ?? 20 })} aria-label="Password length" />
              </label>
              {(["lower", "upper", "digits", "symbols"] as const).map((k) => (
                <label key={k} className="flex items-center gap-2 text-[13px]">
                  <Switch checked={s[k]} onCheckedChange={(v) => update({ [k]: v })} /> {k === "lower" ? "a–z" : k === "upper" ? "A–Z" : k === "digits" ? "0–9" : "!@#"}
                </label>
              ))}
              <label className="flex items-center gap-2 text-[13px]">
                <Switch checked={s.excludeAmbiguous} onCheckedChange={(v) => update({ excludeAmbiguous: v })} /> No look-alikes (l, 1, O, 0)
              </label>
            </>
          ) : (
            <>
              <label className="flex min-w-48 flex-1 flex-col gap-2 text-[13px]">
                <span>
                  Words <strong className="tabular-nums">{s.words}</strong>
                </span>
                <Slider min={3} max={12} step={1} value={[s.words]} onValueChange={([v]) => update({ words: v ?? 5 })} aria-label="Number of words" />
              </label>
              <Segmented label="Separator" value={s.separator} onValueChange={(separator) => update({ separator })} options={[{ value: "-", label: "-" }, { value: ".", label: "." }, { value: " ", label: "space" }, { value: "_", label: "_" }]} />
              <label className="flex items-center gap-2 text-[13px]">
                <Switch checked={s.capitalize} onCheckedChange={(v) => update({ capitalize: v })} /> Capitalise
              </label>
            </>
          )}
          <Button size="sm" variant="primary" className="ml-auto" onClick={() => setResult(make(s))}>
            <RefreshCw /> Generate
          </Button>
        </ToolBar>
        <ErrorText>{result.error}</ErrorText>
        <Pane id="pw-output" label={`${s.count} ${s.mode === "password" ? "passwords" : "passphrases"}`} value={hydrated ? result.list.join("\n") : ""} readOnly copy className="h-72" />
      </div>
      <Panel title="Strength">
        <p className="text-2xl font-semibold tracking-tight">{strength.label}</p>
        <div className="mt-3 flex gap-1" aria-hidden>
          {[0, 1, 2, 3, 4].map((i) => (
            <span key={i} className={cn("h-1.5 flex-1 rounded-full", i <= strength.score ? BAR[strength.score] : "bg-muted")} />
          ))}
        </div>
        <p className="mt-3 text-sm text-muted-foreground">
          About <strong className="text-foreground tabular-nums">{Math.round(bits)}</strong> bits of entropy {s.mode === "passphrase" ? `(${PASSPHRASE_WORD_COUNT}-word list)` : `(${alphabet}-character alphabet)`}.
        </p>
        <label className="mt-4 flex items-center justify-between gap-2 text-[13px]">
          How many
          <Segmented label="How many" value={String(s.count)} onValueChange={(v) => update({ count: Number(v) })} options={["1", "5", "10", "25"].map((v) => ({ value: v, label: v }))} size="xs" />
        </label>
        <PrivacyNote>
          <span className="mt-4 block">Generated with the browser&apos;s cryptographically secure random generator, without modulo bias. Nothing is stored or sent anywhere.</span>
        </PrivacyNote>
      </Panel>
    </div>
  );
}
