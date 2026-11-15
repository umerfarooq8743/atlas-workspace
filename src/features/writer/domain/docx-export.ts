import { stripXmlInvalid } from "@/features/convert/domain/docx-write";
import { imageSize } from "@/features/convert/domain/model";
import type { PMMark, PMNode } from "./content";
import { pageDimensions, type HeaderFooter, type PageSetup, type WriterDocument } from "../schemas/document";

/*
 * Writer content → an editable DOCX (the `docx` library, loaded on demand).
 * Produces real Word structures: Heading 1–6 styles, Word numbering for
 * lists, tables with header rows and merged cells, embedded images, links,
 * page breaks, page size/orientation/margins, headers and footers with
 * PAGE / NUMPAGES fields. Nothing is "HTML renamed to .docx".
 */

const TWIPS_PER_MM = 1440 / 25.4;
const PX_PER_MM = 96 / 25.4;

/** "#abc", "#aabbcc" or "rgb(…)" → "AABBCC" for Word. */
export function toHex(color: string | undefined): string | undefined {
  if (!color) return undefined;
  const short = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/i.exec(color);
  if (short) return `${short[1]}${short[1]}${short[2]}${short[2]}${short[3]}${short[3]}`.toUpperCase();
  const long = /^#([0-9a-f]{6})/i.exec(color);
  if (long) return long[1]!.toUpperCase();
  const rgb = /^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)/.exec(color);
  if (rgb) return [rgb[1], rgb[2], rgb[3]].map((n) => Math.min(255, Number(n)).toString(16).padStart(2, "0")).join("").toUpperCase();
  return undefined;
}

/** "12pt" / "16px" → half-points (Word's font size unit). */
export function toHalfPoints(size: unknown): number | undefined {
  if (typeof size !== "string") return undefined;
  const m = /^(\d+(?:\.\d+)?)(pt|px)$/.exec(size);
  if (!m) return undefined;
  const pt = m[2] === "px" ? Number(m[1]) * 0.75 : Number(m[1]);
  return Math.max(2, Math.min(3276, Math.round(pt * 2)));
}

function dataUriBytes(src: string): { bytes: Uint8Array; type: "png" | "jpg" | "gif" | "bmp" | null; mime: string } {
  const m = /^data:(image\/[a-z]+);base64,(.*)$/.exec(src)!;
  const bin = atob(m[2]!);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const mime = m[1]!;
  const type = mime === "image/png" ? "png" : mime === "image/jpeg" ? "jpg" : mime === "image/gif" ? "gif" : null;
  return { bytes, type, mime };
}

export interface DocxExportResult {
  bytes: Uint8Array;
  /** Content that couldn't be written (e.g. WebP images). */
  warnings: string[];
}

export async function exportDocx(doc: Pick<WriterDocument, "title" | "content" | "page" | "layout">): Promise<Uint8Array> {
  return (await exportDocxWithReport(doc)).bytes;
}

export async function exportDocxWithReport(doc: Pick<WriterDocument, "title" | "content" | "page" | "layout">): Promise<DocxExportResult> {
  const d = await import("docx");
  const warnings: string[] = [];
  let removedChars = 0;
  let skippedImages = 0;
  const clean = (s: string) => {
    const r = stripXmlInvalid(s);
    removedChars += r.removed;
    return r.text;
  };
  const dims = pageDimensions(doc.page);
  const contentWidthPx = (dims.widthMm - doc.page.margins.left - doc.page.margins.right) * PX_PER_MM;

  type Child = InstanceType<typeof d.TextRun> | InstanceType<typeof d.ExternalHyperlink> | InstanceType<typeof d.ImageRun>;
  type Block = InstanceType<typeof d.Paragraph> | InstanceType<typeof d.Table>;

  const runOptions = (marks: PMMark[] = []) => {
    const o: Record<string, unknown> = {};
    for (const m of marks) {
      if (m.type === "bold") o.bold = true;
      else if (m.type === "italic") o.italics = true;
      else if (m.type === "underline") o.underline = {};
      else if (m.type === "strike") o.strike = true;
      else if (m.type === "code") o.font = "Courier New";
      else if (m.type === "superscript") o.superScript = true;
      else if (m.type === "subscript") o.subScript = true;
      else if (m.type === "textStyle") {
        const color = toHex(m.attrs?.color as string | undefined);
        if (color) o.color = color;
        const size = toHalfPoints(m.attrs?.fontSize);
        if (size) o.size = size;
      } else if (m.type === "highlight") {
        o.shading = { type: d.ShadingType.CLEAR, color: "auto", fill: toHex((m.attrs?.color as string | undefined) ?? "#fef08a") ?? "FEF08A" };
      }
    }
    return o;
  };

  const imageRun = (node: PMNode): InstanceType<typeof d.ImageRun> | null => {
    const src = node.attrs?.src as string | undefined;
    if (!src) return null;
    const { bytes, type, mime } = dataUriBytes(src);
    if (!type) {
      skippedImages++;
      return null;
    }
    const natural = imageSize(bytes, mime as "image/png") ?? { width: 300, height: 200 };
    let w = Number(node.attrs?.width) || natural.width;
    let h = Number(node.attrs?.height) || Math.round((w * natural.height) / Math.max(1, natural.width));
    const scale = Math.min(1, contentWidthPx / w);
    w = Math.round(w * scale);
    h = Math.round(h * scale);
    const alt = typeof node.attrs?.alt === "string" ? clean(node.attrs.alt).slice(0, 200) : "";
    return new d.ImageRun({ type, data: bytes, transformation: { width: Math.max(1, w), height: Math.max(1, h) }, ...(alt ? { altText: { name: alt, description: alt, title: alt } } : {}) });
  };

  const inline = (nodes: PMNode[] = []): Child[] => {
    const out: Child[] = [];
    for (const n of nodes) {
      if (n.type === "hardBreak") out.push(new d.TextRun({ text: "", break: 1 }));
      else if (n.type === "image") {
        const img = imageRun(n);
        if (img) out.push(img);
      } else if (n.type === "text") {
        const link = n.marks?.find((m) => m.type === "link");
        const opts = runOptions(n.marks?.filter((m) => m.type !== "link"));
        const run = new d.TextRun({ text: clean(n.text ?? ""), ...opts, ...(link ? { style: "Hyperlink" } : {}) });
        out.push(link ? new d.ExternalHyperlink({ link: String(link.attrs!.href), children: [run] }) : run);
      }
    }
    return out;
  };

  const ALIGN: Record<string, (typeof d.AlignmentType)[keyof typeof d.AlignmentType]> = { left: d.AlignmentType.LEFT, center: d.AlignmentType.CENTER, right: d.AlignmentType.RIGHT, justify: d.AlignmentType.JUSTIFIED };
  const HEADINGS = [d.HeadingLevel.HEADING_1, d.HeadingLevel.HEADING_2, d.HeadingLevel.HEADING_3, d.HeadingLevel.HEADING_4, d.HeadingLevel.HEADING_5, d.HeadingLevel.HEADING_6];

  const paraOptions = (n: PMNode, extraIndent = 0) => {
    const a = n.attrs ?? {};
    const indent = (Number(a.indent) || 0) * 720 + extraIndent;
    const lh = a.lineHeight ? Number(a.lineHeight) : undefined;
    return {
      ...(a.textAlign && ALIGN[a.textAlign as string] ? { alignment: ALIGN[a.textAlign as string] } : {}),
      ...(indent ? { indent: { left: indent } } : {}),
      ...(lh ? { spacing: { line: Math.round(240 * lh), lineRule: d.LineRuleType.AUTO } } : {}),
    };
  };

  let listInstance = 0;
  const blocks = (nodes: PMNode[] = [], ctx: { quote?: boolean } = {}): Block[] => {
    const out: Block[] = [];
    for (const n of nodes) {
      switch (n.type) {
        case "paragraph":
          out.push(new d.Paragraph({ children: inline(n.content), ...paraOptions(n, ctx.quote ? 720 : 0), ...(ctx.quote ? { border: { left: { style: d.BorderStyle.SINGLE, size: 12, color: "BBBBBB", space: 8 } } } : {}) }));
          break;
        case "heading":
          out.push(new d.Paragraph({ heading: HEADINGS[(Number(n.attrs?.level) || 1) - 1], children: inline(n.content), ...paraOptions(n) }));
          break;
        case "blockquote":
          out.push(...blocks(n.content, { quote: true }));
          break;
        case "bulletList":
        case "orderedList":
          out.push(...list(n, 0));
          break;
        case "table":
          out.push(table(n));
          out.push(new d.Paragraph({ children: [] }));
          break;
        case "image": {
          const img = imageRun(n);
          if (img) out.push(new d.Paragraph({ children: [img] }));
          break;
        }
        case "pageBreak":
          out.push(new d.Paragraph({ children: [new d.PageBreak()] }));
          break;
        case "horizontalRule":
          out.push(new d.Paragraph({ children: [], border: { bottom: { style: d.BorderStyle.SINGLE, size: 6, color: "999999", space: 1 } } }));
          break;
        case "codeBlock": {
          const text = (n.content ?? []).map((c) => c.text ?? "").join("");
          const lines = clean(text).split("\n");
          out.push(new d.Paragraph({ children: lines.map((l, i) => new d.TextRun({ text: l, font: "Courier New", break: i ? 1 : undefined })), shading: { type: d.ShadingType.CLEAR, color: "auto", fill: "F3F4F6" } }));
          break;
        }
        default:
          if (n.content) out.push(...blocks(n.content, ctx));
      }
    }
    return out;
  };

  const list = (n: PMNode, level: number): Block[] => {
    const ordered = n.type === "orderedList";
    const instance = ++listInstance;
    const out: Block[] = [];
    for (const item of n.content ?? []) {
      let first = true;
      for (const c of item.content ?? []) {
        if (c.type === "bulletList" || c.type === "orderedList") {
          out.push(...list(c, Math.min(8, level + 1)));
          continue;
        }
        if (c.type === "paragraph" || c.type === "heading") {
          out.push(
            new d.Paragraph({
              children: inline(c.content),
              ...paraOptions(c),
              ...(first ? { numbering: { reference: ordered ? "atlas-ordered" : "atlas-bullet", level, instance } } : { indent: { left: 720 * (level + 1) } }),
            }),
          );
          first = false;
        } else out.push(...blocks([c]));
      }
    }
    return out;
  };

  const table = (n: PMNode): InstanceType<typeof d.Table> => {
    const rows = n.content ?? [];
    const firstRowHeader = (rows[0]?.content ?? []).every((c) => c.type === "tableHeader");
    const widths = (rows[0]?.content ?? []).flatMap((c) => (Array.isArray(c.attrs?.colwidth) ? (c.attrs!.colwidth as number[]) : Array.from({ length: Number(c.attrs?.colspan) || 1 }, () => 0)));
    const allWidths = widths.length && widths.every((w) => w > 0);
    return new d.Table({
      width: { size: 100, type: d.WidthType.PERCENTAGE },
      ...(allWidths ? { columnWidths: widths.map((w) => Math.round((w / PX_PER_MM) * TWIPS_PER_MM)) } : {}),
      rows: rows.map(
        (row, ri) =>
          new d.TableRow({
            tableHeader: ri === 0 && firstRowHeader,
            children: (row.content ?? []).map((cell) => {
              const header = cell.type === "tableHeader";
              const paras = blocks(cell.content).map((p) => p);
              const fill = toHex(cell.attrs?.backgroundColor as string | undefined) ?? (header ? "F3F4F6" : undefined);
              return new d.TableCell({
                children: paras.length ? paras : [new d.Paragraph({ children: [] })],
                columnSpan: Number(cell.attrs?.colspan) || 1,
                rowSpan: Number(cell.attrs?.rowspan) || 1,
                ...(fill ? { shading: { type: d.ShadingType.CLEAR, color: "auto", fill } } : {}),
              });
            }),
          }),
      ),
    });
  };

  const children = blocks(doc.content.content);
  if (!children.length) children.push(new d.Paragraph({ children: [] }));

  /* Headers and footers with real page-number fields. */
  const bandParagraph = (text: string, align: string, page: HeaderFooter["pageNumbers"] | null) => {
    const parts: Array<InstanceType<typeof d.TextRun>> = [];
    const pushText = (t: string) => {
      const tokens = clean(t).split(/(\{page\}|\{pages\})/);
      for (const tok of tokens) {
        if (tok === "{page}") parts.push(new d.TextRun({ children: [d.PageNumber.CURRENT] }));
        else if (tok === "{pages}") parts.push(new d.TextRun({ children: [d.PageNumber.TOTAL_PAGES] }));
        else if (tok) parts.push(new d.TextRun({ text: tok }));
      }
    };
    if (text) pushText(text);
    if (page) {
      if (text) parts.push(new d.TextRun({ text: "    " }));
      pushText(page.format);
    }
    return new d.Paragraph({ alignment: ALIGN[align] ?? d.AlignmentType.CENTER, children: parts });
  };
  const L = doc.layout;
  const pn = L.pageNumbers.enabled ? L.pageNumbers : null;
  const headerText = L.header.text.trim();
  const footerText = L.footer.text.trim();
  const headerHasNumbers = pn?.position === "header";
  const footerHasNumbers = pn?.position === "footer";
  const makeHeader = headerText || headerHasNumbers ? new d.Header({ children: [bandParagraph(headerText, headerHasNumbers && !headerText ? pn!.align : L.header.align, headerHasNumbers ? pn : null)] }) : undefined;
  const makeFooter = footerText || footerHasNumbers ? new d.Footer({ children: [bandParagraph(footerText, footerHasNumbers && !footerText ? pn!.align : L.footer.align, footerHasNumbers ? pn : null)] }) : undefined;
  const empty = () => new d.Header({ children: [new d.Paragraph({ children: [] })] });

  const page: PageSetup = doc.page;
  const portrait = { widthMm: Math.min(dims.widthMm, dims.heightMm), heightMm: Math.max(dims.widthMm, dims.heightMm) };
  const document = new d.Document({
    creator: "Atlas Workspace",
    title: clean(doc.title),
    numbering: {
      config: [
        {
          reference: "atlas-bullet",
          levels: Array.from({ length: 9 }, (_, level) => ({ level, format: d.LevelFormat.BULLET, text: ["•", "◦", "▪"][level % 3]!, alignment: d.AlignmentType.LEFT, style: { paragraph: { indent: { left: 720 * (level + 1), hanging: 360 } } } })),
        },
        {
          reference: "atlas-ordered",
          levels: Array.from({ length: 9 }, (_, level) => ({ level, format: [d.LevelFormat.DECIMAL, d.LevelFormat.LOWER_LETTER, d.LevelFormat.LOWER_ROMAN][level % 3]!, text: `%${level + 1}.`, alignment: d.AlignmentType.START, style: { paragraph: { indent: { left: 720 * (level + 1), hanging: 360 } } } })),
        },
      ],
    },
    sections: [
      {
        properties: {
          titlePage: L.differentFirstPage,
          page: {
            size: { width: Math.round(portrait.widthMm * TWIPS_PER_MM), height: Math.round(portrait.heightMm * TWIPS_PER_MM), orientation: page.orientation === "landscape" ? d.PageOrientation.LANDSCAPE : d.PageOrientation.PORTRAIT },
            margin: { top: Math.round(page.margins.top * TWIPS_PER_MM), right: Math.round(page.margins.right * TWIPS_PER_MM), bottom: Math.round(page.margins.bottom * TWIPS_PER_MM), left: Math.round(page.margins.left * TWIPS_PER_MM) },
          },
        },
        headers: makeHeader ? { default: makeHeader, ...(L.differentFirstPage ? { first: empty() } : {}) } : undefined,
        footers: makeFooter ? { default: makeFooter, ...(L.differentFirstPage ? { first: new d.Footer({ children: [new d.Paragraph({ children: [] })] }) } : {}) } : undefined,
        children,
      },
    ],
  });
  const bytes = new Uint8Array(await d.Packer.toArrayBuffer(document));
  if (skippedImages) warnings.push(`${skippedImages} WebP image${skippedImages === 1 ? " was" : "s were"} left out because Word files support PNG, JPEG and GIF here.`);
  if (removedChars) warnings.push(`${removedChars} invisible control character${removedChars === 1 ? " was" : "s were"} removed because Word cannot store ${removedChars === 1 ? "it" : "them"}.`);
  return { bytes, warnings };
}
