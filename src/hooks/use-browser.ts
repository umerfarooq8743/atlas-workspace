"use client";

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { toast } from "sonner";

/* ------------------------------- Keyboard shortcuts ------------------------------ */

export interface HotkeyOptions {
  /** Fire even when focus is inside an input/textarea/contenteditable. */
  allowInInputs?: boolean;
  enabled?: boolean;
  preventDefault?: boolean;
}

/**
 * Parses shortcuts like "mod+k", "mod+shift+z", "alt+n", "escape", "/".
 * `mod` is ⌘ on macOS and Ctrl elsewhere.
 */
export function matchesHotkey(event: KeyboardEvent, combo: string): boolean {
  const parts = combo.toLowerCase().split("+");
  const key = parts[parts.length - 1];
  const wantMod = parts.includes("mod");
  const wantShift = parts.includes("shift");
  const wantAlt = parts.includes("alt");
  const isMac = typeof navigator !== "undefined" && /mac|iphone|ipad/i.test(navigator.platform);
  const mod = isMac ? event.metaKey : event.ctrlKey;
  if (wantMod !== mod) return false;
  if (wantShift !== event.shiftKey) return false;
  if (wantAlt !== event.altKey) return false;
  if (!isMac && event.metaKey && !wantMod) return false;
  const eventKey = event.key.toLowerCase();
  // event.code keeps alt+letter combos working on layouts where alt produces symbols.
  const code = event.code.toLowerCase();
  return eventKey === key || code === `key${key}` || code === `digit${key}` || (key === "esc" && eventKey === "escape");
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable) return true;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT" || Boolean(target.closest(".cm-editor"));
}

export function useHotkeys(bindings: Record<string, (event: KeyboardEvent) => void>, options: HotkeyOptions = {}) {
  const { allowInInputs = false, enabled = true, preventDefault = true } = options;
  const ref = useRef(bindings);
  useEffect(() => {
    ref.current = bindings;
  });

  useEffect(() => {
    if (!enabled) return;
    const handler = (event: KeyboardEvent) => {
      if (event.defaultPrevented && !allowInInputs) return;
      for (const [combo, fn] of Object.entries(ref.current)) {
        if (!matchesHotkey(event, combo)) continue;
        const hasModifier = /mod|alt/.test(combo);
        if (!allowInInputs && !hasModifier && isEditableTarget(event.target)) continue;
        if (preventDefault) event.preventDefault();
        fn(event);
        return;
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [allowInInputs, enabled, preventDefault]);
}

/* ------------------------------------ Clipboard ---------------------------------- */

export async function copyToClipboard(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    /* fall back below */
  }
  try {
    const el = document.createElement("textarea");
    el.value = text;
    el.setAttribute("readonly", "");
    el.style.position = "fixed";
    el.style.opacity = "0";
    document.body.appendChild(el);
    el.select();
    const ok = document.execCommand("copy");
    el.remove();
    return ok;
  } catch {
    return false;
  }
}

export function useCopy(timeout = 1600) {
  const [copied, setCopied] = useState(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const copy = useCallback(
    async (text: string, label = "Copied to clipboard") => {
      if (!text) {
        toast.info("Nothing to copy yet");
        return false;
      }
      const ok = await copyToClipboard(text);
      if (ok) {
        setCopied(true);
        toast.success(label);
        clearTimeout(timer.current);
        timer.current = setTimeout(() => setCopied(false), timeout);
      } else {
        toast.error("Copy failed. Your browser blocked clipboard access; select the text and copy it manually.");
      }
      return ok;
    },
    [timeout],
  );
  return { copied, copy };
}

/* ------------------------------ Unsaved change guard ----------------------------- */

/** Warns before the tab is closed or reloaded while `when` is true. */
export function useBeforeUnload(when: boolean) {
  useEffect(() => {
    if (!when) return;
    const handler = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", handler);
    return () => window.removeEventListener("beforeunload", handler);
  }, [when]);
}

/* ----------------------------------- Media queries ------------------------------- */

export function useMediaQuery(query: string, serverValue = false): boolean {
  const subscribe = useCallback(
    (cb: () => void) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", cb);
      return () => mql.removeEventListener("change", cb);
    },
    [query],
  );
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(query).matches,
    () => serverValue,
  );
}

const noopSubscribe = () => () => {};

/** True after hydration; avoids rendering browser-only values on the server. */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false,
  );
}

/* ------------------------------------- Debounce ---------------------------------- */

export function useDebouncedValue<T>(value: T, delay: number): T {
  const [debounced, setDebounced] = useState(value);
  useEffect(() => {
    // With no delay the live value is returned directly below.
    if (delay <= 0) return;
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return delay <= 0 ? value : debounced;
}
