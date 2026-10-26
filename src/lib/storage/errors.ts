export type StorageErrorKind =
  | "unavailable"
  | "quota"
  | "corrupt"
  | "validation"
  | "not-found"
  | "blocked"
  | "unknown";

export class StorageError extends Error {
  readonly kind: StorageErrorKind;
  override readonly cause?: unknown;

  constructor(kind: StorageErrorKind, message: string, cause?: unknown) {
    super(message);
    this.name = "StorageError";
    this.kind = kind;
    this.cause = cause;
  }
}

function isQuotaError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const e = error as { name?: string; code?: number };
  return (
    e.name === "QuotaExceededError" ||
    e.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
    e.code === 22 ||
    e.code === 1014
  );
}

/** Normalises DOMExceptions and unknown values into a StorageError. */
export function toStorageError(error: unknown, fallbackMessage = "Something went wrong while accessing browser storage."): StorageError {
  if (error instanceof StorageError) return error;
  if (isQuotaError(error)) {
    return new StorageError(
      "quota",
      "Your browser's storage for this site is full. Export and remove documents you no longer need, then try again.",
      error,
    );
  }
  if (error && typeof error === "object" && (error as { name?: string }).name === "InvalidStateError") {
    return new StorageError("unavailable", "Browser storage is not available in this context (for example, some private browsing modes).", error);
  }
  const message = error instanceof Error && error.message ? error.message : fallbackMessage;
  return new StorageError("unknown", message, error);
}

/** Human-friendly message for UI surfaces (toasts, callouts). */
export function describeStorageError(error: unknown): string {
  return toStorageError(error).message;
}
