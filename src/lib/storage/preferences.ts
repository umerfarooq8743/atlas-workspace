import { z } from "zod";

/**
 * Small user preferences live in localStorage (synchronous reads let the
 * UI render with the right theme immediately). Documents never go here.
 */
export const PREFERENCES_KEY = "atlas:preferences:v1";

export const preferencesSchema = z.object({
  theme: z.enum(["light", "dark", "system"]).catch("system"),
  reduceMotion: z.boolean().catch(false),
  editorFontSize: z.number().int().min(11).max(22).catch(14),
  editorLineWrap: z.boolean().catch(true),
  defaultPageSize: z.enum(["A4", "Letter"]).catch("A4"),
  sidebarCollapsed: z.boolean().catch(false),
  dismissedStorageNotice: z.boolean().catch(false),
  recentTools: z.array(z.string()).max(12).catch([]),
  favoriteTemplates: z.array(z.string()).max(100).catch([]),
  /** Notes open as tabs in the notepad, in order. */
  openNoteTabs: z.array(z.string()).max(20).catch([]),
  /** Notepad code-mode view options. */
  notepad: z
    .object({
      wrap: z.boolean().catch(false),
      whitespace: z.boolean().catch(false),
      tabSize: z.number().int().min(1).max(8).catch(4),
      fontSize: z.number().int().min(10).max(28).catch(14),
      hideTips: z.boolean().catch(false),
    })
    .catch({ wrap: false, whitespace: false, tabSize: 4, fontSize: 14, hideTips: false }),
});

export type Preferences = z.infer<typeof preferencesSchema>;

export const DEFAULT_PREFERENCES: Preferences = {
  theme: "system",
  reduceMotion: false,
  editorFontSize: 14,
  editorLineWrap: true,
  defaultPageSize: "A4",
  sidebarCollapsed: false,
  dismissedStorageNotice: false,
  recentTools: [],
  favoriteTemplates: [],
  openNoteTabs: [],
  notepad: { wrap: false, whitespace: false, tabSize: 4, fontSize: 14, hideTips: false },
};

/* ------------------------------ Safe localStorage ----------------------------- */

const memoryFallback = new Map<string, string>();
let localStorageWorks: boolean | null = null;

function canUseLocalStorage(): boolean {
  if (localStorageWorks !== null) return localStorageWorks;
  try {
    if (typeof window === "undefined" || !window.localStorage) return (localStorageWorks = false);
    const probe = "__atlas_probe__";
    window.localStorage.setItem(probe, probe);
    window.localStorage.removeItem(probe);
    return (localStorageWorks = true);
  } catch {
    return (localStorageWorks = false);
  }
}

export const safeLocalStorage = {
  get(key: string): string | null {
    if (canUseLocalStorage()) {
      try {
        return window.localStorage.getItem(key);
      } catch {
        /* fall through */
      }
    }
    return memoryFallback.get(key) ?? null;
  },
  set(key: string, value: string): boolean {
    if (canUseLocalStorage()) {
      try {
        window.localStorage.setItem(key, value);
        return true;
      } catch {
        /* quota or disabled; keep in memory so the session still works */
      }
    }
    memoryFallback.set(key, value);
    return false;
  },
  remove(key: string) {
    memoryFallback.delete(key);
    if (canUseLocalStorage()) {
      try {
        window.localStorage.removeItem(key);
      } catch {
        /* ignore */
      }
    }
  },
};

/* ------------------------------- Preference store ----------------------------- */

let cache: Preferences | null = null;
const listeners = new Set<() => void>();

export function parsePreferences(raw: string | null): Preferences {
  if (!raw) return DEFAULT_PREFERENCES;
  try {
    const parsed = preferencesSchema.safeParse({ ...DEFAULT_PREFERENCES, ...JSON.parse(raw) });
    return parsed.success ? parsed.data : DEFAULT_PREFERENCES;
  } catch {
    return DEFAULT_PREFERENCES;
  }
}

export function getPreferences(): Preferences {
  if (typeof window === "undefined") return DEFAULT_PREFERENCES;
  if (!cache) cache = parsePreferences(safeLocalStorage.get(PREFERENCES_KEY));
  return cache;
}

export function getServerPreferences(): Preferences {
  return DEFAULT_PREFERENCES;
}

export function setPreferences(patch: Partial<Preferences> | ((prev: Preferences) => Partial<Preferences>)) {
  const prev = getPreferences();
  const next = { ...prev, ...(typeof patch === "function" ? patch(prev) : patch) };
  cache = next;
  safeLocalStorage.set(PREFERENCES_KEY, JSON.stringify(next));
  listeners.forEach((l) => l());
}

export function subscribePreferences(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === PREFERENCES_KEY) {
      cache = parsePreferences(event.newValue);
      listener();
    }
  };
  if (typeof window !== "undefined") window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    if (typeof window !== "undefined") window.removeEventListener("storage", onStorage);
  };
}

export function resetPreferences() {
  cache = DEFAULT_PREFERENCES;
  safeLocalStorage.remove(PREFERENCES_KEY);
  listeners.forEach((l) => l());
}

export function __resetPreferencesCacheForTesting() {
  cache = null;
  localStorageWorks = null;
  memoryFallback.clear();
}
