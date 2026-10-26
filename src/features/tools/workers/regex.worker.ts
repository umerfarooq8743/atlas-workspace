/*
 * Runs regular expressions off the main thread. If a pattern hits
 * catastrophic backtracking, the page terminates the worker instead of
 * freezing.
 *
 * The worker is created from an inline Blob URL so it works with any
 * bundler and in the static export without extra build configuration.
 */

export interface RegexRequest {
  id: number;
  pattern: string;
  flags: string;
  text: string;
  replacement: string | null;
  limit: number;
}

export interface RegexMatch {
  index: number;
  end: number;
  text: string;
  groups: Array<string | undefined>;
  named: Record<string, string | undefined> | null;
}

export type RegexResponse =
  | { id: number; ok: true; matches: RegexMatch[]; truncated: boolean; replaced: string | null }
  | { id: number; ok: false; error: string };

/** Worker body. Must be self-contained: it is serialised with toString(). */
function workerMain() {
  self.onmessage = (event: MessageEvent<RegexRequest>) => {
    const { id, pattern, flags, text, replacement, limit } = event.data;
    try {
      const re = new RegExp(pattern, flags.includes("g") ? flags : `${flags}g`);
      const matches: RegexMatch[] = [];
      let truncated = false;
      for (const m of text.matchAll(re)) {
        if (matches.length >= limit) {
          truncated = true;
          break;
        }
        const index = m.index ?? 0;
        matches.push({ index, end: index + m[0].length, text: m[0], groups: m.slice(1), named: m.groups ? { ...m.groups } : null });
      }
      const replaced = replacement !== null ? text.replace(new RegExp(pattern, flags), replacement) : null;
      self.postMessage({ id, ok: true, matches, truncated, replaced });
    } catch (error) {
      self.postMessage({ id, ok: false, error: error instanceof Error ? error.message : String(error) });
    }
  };
}

let workerUrl: string | null = null;

export function createRegexWorker(): Worker {
  if (!workerUrl) {
    const source = `(${workerMain.toString()})();`;
    workerUrl = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
  }
  return new Worker(workerUrl);
}
