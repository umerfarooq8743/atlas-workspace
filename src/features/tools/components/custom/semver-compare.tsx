"use client";

import { useState } from "react";
import { ArrowLeftRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/input";
import { compareSemver, parseSemver, satisfies, semverDiff, type SemVer } from "../../transformations/parsers";
import { ErrorText, TextField } from "./kit";
import { CopyField, Panel } from "./shared";

export default function SemverCompareTool() {
  const [a, setA] = useState("2.4.1");
  const [b, setB] = useState("2.10.0-beta.2");
  const [range, setRange] = useState("^2.4.0");
  const [list, setList] = useState("1.0.0\n2.0.0-rc.1\n2.0.0\n1.10.3\n1.2.0\n2.0.0-alpha");

  const va = parseSemver(a);
  const vb = parseSemver(b);
  const cmp = va && vb ? compareSemver(va, vb) : null;
  const parsedList = list
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean)
    .map((raw) => ({ raw, v: parseSemver(raw) }));
  const valid = parsedList.filter((x): x is { raw: string; v: SemVer } => x.v !== null);
  const sorted = [...valid].sort((x, y) => compareSemver(x.v, y.v)).map((x) => x.raw);
  const invalid = parsedList.filter((x) => !x.v).map((x) => x.raw);

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <Panel title="Compare two versions">
        <div className="flex flex-wrap items-end gap-2">
          <TextField label="Version A" value={a} onChange={setA} mono className="min-w-0 flex-1 basis-24" />
          <Button
            size="icon"
            variant="subtle"
            aria-label="Swap versions"
            onClick={() => {
              setA(b);
              setB(a);
            }}
          >
            <ArrowLeftRight />
          </Button>
          <TextField label="Version B" value={b} onChange={setB} mono className="min-w-0 flex-1 basis-24" />
        </div>
        <div className="mt-4" aria-live="polite">
          {!va || !vb ? (
            <ErrorText>{!va ? `“${a}” is not valid SemVer (expected MAJOR.MINOR.PATCH).` : `“${b}” is not valid SemVer (expected MAJOR.MINOR.PATCH).`}</ErrorText>
          ) : (
            <p className="rounded-lg bg-muted px-4 py-3 text-center font-mono text-lg">
              {a} <strong className="text-primary">{cmp === 0 ? "=" : cmp! > 0 ? ">" : "<"}</strong> {b}
              <span className="mt-1 block font-sans text-xs text-muted-foreground">{semverDiff(va, vb) === "none" ? "Same precedence" : `Differs at the ${semverDiff(va, vb)} level`}</span>
            </p>
          )}
        </div>
        <div className="mt-5 border-t border-border pt-4">
          <TextField label="Range (^, ~, >=, <, x)" value={range} onChange={setRange} mono />
          {va && <p className="mt-2 text-sm">{satisfies(va, range) ? <span className="text-success">{a} satisfies {range}</span> : <span className="text-destructive">{a} does not satisfy {range}</span>}</p>}
          {vb && <p className="text-sm">{satisfies(vb, range) ? <span className="text-success">{b} satisfies {range}</span> : <span className="text-destructive">{b} does not satisfy {range}</span>}</p>}
        </div>
      </Panel>
      <Panel title="Sort versions">
        <label htmlFor="semver-list" className="text-[13px] font-medium">
          One version per line
        </label>
        <Textarea id="semver-list" value={list} onChange={(e) => setList(e.target.value)} rows={7} className="mt-1.5 font-mono text-[13px]" />
        {invalid.length > 0 && <ErrorText className="mt-3">Ignored invalid: {invalid.join(", ")}</ErrorText>}
        <div className="mt-3 space-y-2">
          <CopyField label="Ascending" value={sorted.join(", ")} />
          <CopyField label="Latest" value={sorted[sorted.length - 1] ?? ""} />
        </div>
        <p className="mt-3 text-xs text-muted-foreground">Precedence follows SemVer 2.0.0: pre-releases sort before their release, and build metadata (+…) is ignored.</p>
      </Panel>
    </div>
  );
}
