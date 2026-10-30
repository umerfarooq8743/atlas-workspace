/*
 * One error type for every converter, so the UI can show a clear message
 * and tests can check the reason without matching on wording.
 */

export type ConversionErrorCode =
  | "empty"
  | "too-large"
  | "wrong-type"
  | "corrupt"
  | "encrypted"
  | "unsafe"
  | "limit"
  | "no-content"
  | "unsupported";

export class ConversionError extends Error {
  readonly code: ConversionErrorCode;
  constructor(code: ConversionErrorCode, message: string) {
    super(message);
    this.name = "ConversionError";
    this.code = code;
  }
}

export function isConversionError(e: unknown): e is ConversionError {
  return e instanceof ConversionError;
}

/** A message that is safe and useful to show to a person. */
export function describeError(e: unknown): string {
  if (e instanceof ConversionError) return e.message;
  const msg = e instanceof Error ? e.message : String(e);
  return `The conversion failed: ${msg}`;
}
