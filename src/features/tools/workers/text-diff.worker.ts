import { compareTexts, DiffInputError, type DiffOptions, type DiffResult } from "../transformations/text-diff";

export interface TextDiffRequest {
  id: number;
  original: string;
  modified: string;
  options: DiffOptions;
}

export type TextDiffResponse = { id: number; ok: true; result: DiffResult } | { id: number; ok: false; error: string };

self.onmessage = (event: MessageEvent<TextDiffRequest>) => {
  const { id, original, modified, options } = event.data;
  try {
    self.postMessage({ id, ok: true, result: compareTexts(original, modified, options) } satisfies TextDiffResponse);
  } catch (error) {
    const message = error instanceof DiffInputError ? error.message : "The comparison failed. Try smaller texts.";
    self.postMessage({ id, ok: false, error: message } satisfies TextDiffResponse);
  }
};
