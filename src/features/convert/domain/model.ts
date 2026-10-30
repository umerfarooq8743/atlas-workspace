/*
 * A small, format-neutral document model shared by the document
 * converters: DOCX → model → PDF/TXT, PDF → model → DOCX, TXT → model → DOCX.
 * It holds only what the converters can faithfully carry across formats.
 */

export interface Run {
  text: string;
  bold?: boolean;
  italic?: boolean;
  underline?: boolean;
  /** http(s) or mailto links only; anything else is dropped to plain text. */
  link?: string;
}

export interface ImageBlock {
  kind: "image";
  mime: "image/png" | "image/jpeg" | "image/gif";
  data: Uint8Array;
  width: number;
  height: number;
  alt: string;
}

export interface ListItem {
  runs: Run[];
  /** 0 = top level. */
  level: number;
}

export type Block =
  | { kind: "heading"; level: 1 | 2 | 3 | 4 | 5 | 6; runs: Run[] }
  | { kind: "paragraph"; runs: Run[] }
  | { kind: "list"; ordered: boolean; items: ListItem[] }
  | { kind: "table"; rows: Run[][][] }
  | ImageBlock
  | { kind: "pageBreak" };

export interface DocModel {
  title?: string;
  blocks: Block[];
  /** Things that could not be carried across, shown to the person before export. */
  warnings: string[];
}

export const runsText = (runs: Run[]) => runs.map((r) => r.text).join("");

/** Plain text of a model: headings and paragraphs as lines, lists with markers, tables tab-separated. */
export function modelToText(model: DocModel): string {
  const out: string[] = [];
  for (const b of model.blocks) {
    switch (b.kind) {
      case "heading":
      case "paragraph":
        out.push(runsText(b.runs));
        out.push("");
        break;
      case "list":
        b.items.forEach((item, i) => out.push(`${"  ".repeat(item.level)}${b.ordered ? `${i + 1}.` : "•"} ${runsText(item.runs)}`));
        out.push("");
        break;
      case "table":
        for (const row of b.rows) out.push(row.map((cell) => runsText(cell).replace(/[\t\r\n]+/g, " ")).join("\t"));
        out.push("");
        break;
      case "image":
        out.push(`[Image${b.alt ? `: ${b.alt}` : ""}]`);
        out.push("");
        break;
      case "pageBreak":
        out.push("\f");
        break;
    }
  }
  while (out.length && out[out.length - 1] === "") out.pop();
  return out.join("\n");
}

/** Pixel size of a PNG, JPEG or GIF, read from its header. Null when unreadable. */
export function imageSize(data: Uint8Array, mime: ImageBlock["mime"]): { width: number; height: number } | null {
  const dv = new DataView(data.buffer, data.byteOffset, data.byteLength);
  try {
    if (mime === "image/png") {
      if (data.length < 24) return null;
      return { width: dv.getUint32(16), height: dv.getUint32(20) };
    }
    if (mime === "image/gif") {
      if (data.length < 10) return null;
      return { width: dv.getUint16(6, true), height: dv.getUint16(8, true) };
    }
    // JPEG: walk segments to the first SOFn marker.
    let i = 2;
    while (i + 9 < data.length) {
      if (data[i] !== 0xff) return null;
      const marker = data[i + 1]!;
      const len = dv.getUint16(i + 2);
      if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return { height: dv.getUint16(i + 5), width: dv.getUint16(i + 7) };
      i += 2 + len;
    }
    return null;
  } catch {
    return null;
  }
}

export function safeLink(href: string | null | undefined): string | undefined {
  if (!href) return undefined;
  const h = href.trim();
  return /^(https?:\/\/|mailto:)/i.test(h) ? h : undefined;
}
