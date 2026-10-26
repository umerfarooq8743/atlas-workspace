"use client";

import { useEffect, useMemo, useState } from "react";
import { Info, Loader2 } from "lucide-react";
import { useCopy, useDebouncedValue, useHotkeys } from "@/hooks/use-browser";
import { defaultOptions, TRANSFORM_BY_SLUG, type OptionValues, type TransformResult } from "../registry/transform-definitions";
import { OptionsBar } from "./options-bar";
import { Pane, PaneGrid } from "./pane";
import { useToolInput } from "./tool-context";

const toError = (e: unknown): TransformResult => ({ output: "", error: { message: e instanceof Error ? e.message : String(e) } });

/**
 * Generic input → options → output tool. Runs automatically as you type;
 * large inputs are debounced so typing stays responsive.
 */
export function TransformTool({ slug }: { slug: string }) {
  const def = TRANSFORM_BY_SLUG.get(slug)!;
  const [input, setInput] = useToolInput(def.sample);
  const [options, setOptions] = useState<OptionValues>(() => defaultOptions(def));
  const { copy } = useCopy();

  const delay = input.length > 200_000 ? 450 : input.length > 30_000 ? 200 : 0;
  const debouncedInput = useDebouncedValue(input, delay);

  // Synchronous transforms are pure, so they're computed during render.
  const computed = useMemo<TransformResult | Promise<TransformResult>>(() => {
    try {
      return def.run(debouncedInput, options);
    } catch (e) {
      return toError(e);
    }
  }, [def, debouncedInput, options]);

  // Async transforms (Prettier, SQL) resolve later; results are matched to the promise that produced them.
  const [asyncResult, setAsyncResult] = useState<{ source: Promise<TransformResult>; result: TransformResult } | null>(null);
  useEffect(() => {
    if (!(computed instanceof Promise)) return;
    let active = true;
    computed.then(
      (result) => active && setAsyncResult({ source: computed, result }),
      (e) => active && setAsyncResult({ source: computed, result: toError(e) }),
    );
    return () => {
      active = false;
    };
  }, [computed]);

  const isAsync = computed instanceof Promise;
  const running = isAsync && asyncResult?.source !== computed;
  // While a new async result is pending, keep showing the previous one.
  const result: TransformResult = isAsync ? (asyncResult?.result ?? { output: "" }) : computed;

  useHotkeys(
    {
      "mod+shift+c": () => void copy(result.output),
      "mod+shift+x": () => setInput(""),
    },
    { allowInInputs: true },
  );

  return (
    <div className="space-y-4">
      {def.options && <OptionsBar idPrefix={slug} options={def.options} values={options} onChange={(k, v) => setOptions((o) => ({ ...o, [k]: v }))} />}
      <PaneGrid>
        <Pane
          id={`${slug}-input`}
          label={def.inputLabel ?? "Input"}
          value={input}
          onChange={setInput}
          language={def.inputLanguage}
          placeholder={def.placeholder ?? "Paste or type here…"}
          onSample={() => setInput(def.sample)}
          onClear={() => setInput("")}
          upload={def.upload}
          onPaste
          error={result.error && input.trim() ? { message: result.error.message, line: result.error.line } : null}
        />
        <Pane
          id={`${slug}-output`}
          label={def.outputLabel ?? "Output"}
          value={result.error ? "" : result.output}
          language={def.outputLanguage ?? def.inputLanguage}
          readOnly
          copy
          download={def.download ?? { filename: slug, format: "txt" }}
          placeholder={result.error ? "Fix the error in the input to see output" : "Output appears here"}
          toolbar={running ? <Loader2 className="mr-1 size-3.5 animate-spin text-muted-foreground" aria-label="Processing" /> : null}
          footer={
            result.info ? (
              <span className="flex items-center gap-1.5">
                <Info className="size-3" aria-hidden /> {result.info}
              </span>
            ) : undefined
          }
        />
      </PaneGrid>
    </div>
  );
}
