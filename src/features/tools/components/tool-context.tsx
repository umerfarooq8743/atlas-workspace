"use client";

import { createContext, Fragment, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useSearchParams } from "next/navigation";
import { toast } from "sonner";
import { snippetRepository, type Snippet } from "@/features/documents/services/snippets";
import { describeStorageError } from "@/lib/storage/errors";

interface ToolContextValue {
  slug: string;
  /** Snippet loaded from ?snippet=…, if any. */
  snippet: Snippet | null;
  /** Incremented when a snippet loads, so inputs can re-seed. */
  snippetVersion: number;
  register: (key: "input" | "secondary", getter: () => string) => () => void;
  read: () => { input: string; secondary: string };
}

const ToolContext = createContext<ToolContextValue | null>(null);

export function ToolProvider({ slug, children }: { slug: string; children: ReactNode }) {
  const params = useSearchParams();
  const snippetId = params.get("snippet");
  const [snippet, setSnippet] = useState<Snippet | null>(null);
  const [snippetVersion, setSnippetVersion] = useState(0);
  const getters = useRef<Partial<Record<"input" | "secondary", () => string>>>({});

  useEffect(() => {
    if (!snippetId) return;
    let cancelled = false;
    snippetRepository
      .get(snippetId)
      .then((s) => {
        if (cancelled) return;
        if (!s) toast.error("That saved snippet no longer exists in this browser.");
        else if (s.toolSlug !== slug) toast.error("That snippet belongs to a different tool.");
        else {
          setSnippet(s);
          setSnippetVersion((v) => v + 1);
          toast.success(`Opened “${s.title}”`);
        }
      })
      .catch((e) => toast.error(describeStorageError(e)));
    return () => {
      cancelled = true;
    };
  }, [snippetId, slug]);

  const register = useCallback((key: "input" | "secondary", getter: () => string) => {
    getters.current[key] = getter;
    return () => {
      if (getters.current[key] === getter) delete getters.current[key];
    };
  }, []);

  const read = useCallback(() => ({ input: getters.current.input?.() ?? "", secondary: getters.current.secondary?.() ?? "" }), []);

  // Keyed by snippet version: when a saved snippet loads, the tool remounts and
  // its inputs initialise from the snippet (see useToolInput).
  return (
    <ToolContext.Provider value={{ slug, snippet, snippetVersion, register, read }}>
      <Fragment key={snippetVersion}>{children}</Fragment>
    </ToolContext.Provider>
  );
}

export function useToolContext() {
  return useContext(ToolContext);
}

/**
 * State for a tool's main (or secondary) input. Seeds from a saved snippet
 * when one is opened, and exposes the value to "Save snippet".
 */
export function useToolInput(defaultValue: string, key: "input" | "secondary" = "input"): [string, (value: string) => void] {
  const ctx = useToolContext();
  const snippet = ctx?.snippet;
  const [value, setValue] = useState(() => {
    if (!snippet) return defaultValue;
    return key === "input" ? snippet.input : snippet.secondary || defaultValue;
  });
  const ref = useRef(value);
  useEffect(() => {
    ref.current = value;
  }, [value]);

  useEffect(() => {
    if (!ctx) return;
    return ctx.register(key, () => ref.current);
  }, [ctx, key]);

  return [value, setValue];
}
