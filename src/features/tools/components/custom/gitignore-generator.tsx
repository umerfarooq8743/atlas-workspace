"use client";

import { useMemo, useState } from "react";
import { Checkbox } from "@/components/ui/primitives";
import { Textarea } from "@/components/ui/input";
import { buildGitignore, GITIGNORE_TEMPLATES } from "../../transformations/parsers";
import { Pane } from "../pane";
import { Panel } from "./shared";

export default function GitignoreGeneratorTool() {
  const [selected, setSelected] = useState<string[]>(["node", "next", "env", "macos", "windows", "vscode", "logs"]);
  const [extra, setExtra] = useState("");
  const output = useMemo(() => buildGitignore(selected, extra), [selected, extra]);
  const toggle = (k: string, on: boolean) => setSelected((s) => (on ? [...s, k] : s.filter((x) => x !== k)));

  return (
    <div className="grid gap-4 lg:grid-cols-[22rem_1fr]">
      <Panel title="Stacks, editors and systems">
        <fieldset>
          <legend className="sr-only">Templates to include</legend>
          <div className="grid grid-cols-2 gap-2 lg:grid-cols-1">
            {Object.entries(GITIGNORE_TEMPLATES).map(([key, t]) => (
              <label key={key} className="flex items-center gap-2 text-sm">
                <Checkbox checked={selected.includes(key)} onCheckedChange={(v) => toggle(key, v === true)} /> {t.label}
              </label>
            ))}
          </div>
        </fieldset>
        <label htmlFor="gi-extra" className="mt-5 block text-[13px] font-medium">
          Extra patterns
        </label>
        <Textarea id="gi-extra" value={extra} onChange={(e) => setExtra(e.target.value)} rows={4} placeholder={"uploads/\n*.sqlite"} className="mt-1.5 font-mono text-[13px]" />
      </Panel>
      <Pane id="gitignore-output" label=".gitignore" value={output} readOnly copy download={{ filename: "gitignore", format: "txt" }} className="h-[34rem]" footer={<span>Duplicate patterns across templates are removed. Rename the download to .gitignore.</span>} />
    </div>
  );
}
