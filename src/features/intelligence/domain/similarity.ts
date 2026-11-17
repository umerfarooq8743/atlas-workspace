export const normalizeText = (text: string) =>
  text.normalize("NFKC").toLowerCase().replace(/\s+/gu, " ").trim();
export const tokenize = (text: string) =>
  normalizeText(text).match(/[\p{L}\p{N}]+/gu) ?? [];
export function tokenSimilarity(a: string[], b: string[]): number {
  const left = new Set(a),
    right = new Set(b);
  if (!left.size || !right.size) return 0;
  let intersection = 0;
  for (const word of left) if (right.has(word)) intersection++;
  return intersection / (left.size + right.size - intersection);
}
/** Cache identity only. Equality of content is always checked separately. */
export function fingerprint(text: string): string {
  let a = 2166136261,
    b = 5381;
  for (let i = 0; i < text.length; i++) {
    a = Math.imul(a ^ text.charCodeAt(i), 16777619);
    b = Math.imul(b, 33) ^ text.charCodeAt(i);
  }
  return `${text.length}:${a >>> 0}:${b >>> 0}`;
}
