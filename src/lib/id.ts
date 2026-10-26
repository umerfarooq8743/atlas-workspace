/** Collision-resistant identifiers for locally created documents. */
export function createId(prefix?: string): string {
  let raw: string;
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    raw = crypto.randomUUID();
  } else {
    raw = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
  }
  return prefix ? `${prefix}_${raw}` : raw;
}
