import type { DocModel, Run } from "./model";

/*
 * Document model → DOCX, using the `docx` library (loaded on demand).
 * Produces a normal, editable Word document: real headings (Heading 1–6
 * styles), real Word lists, real tables and embedded images.
 */

/** Characters XML 1.0 forbids (Word refuses files containing them). */
const XML_INVALID = /[\u0000-\u0008\u000B\u000C\u000E-\u001F￾￿]|[\uD800-\uDBFF](?![\uDC00-\uDFFF])|(?<![\uD800-\uDBFF])[\uDC00-\uDFFF]/g;

export function stripXmlInvalid(text: string): { text: string; removed: number } {
  let removed = 0;
  const out = text.replace(XML_INVALID, () => {
    removed++;
    return "";
  });
  return { text: out, removed };
}

/** Longest side of an embedded image, in pixels at 96 dpi (≈ 6.25 in, fits A4/Letter margins). */
const MAX_IMAGE_WIDTH = 600;
const MAX_IMAGE_HEIGHT = 820;

export interface DocxWriteResult {
  bytes: Uint8Array;
  /** Invisible control characters removed because Word cannot store them. */
  removedCharacters: number;
}

export async function modelToDocx(model: DocModel): Promise<DocxWriteResult> {
  const d = await import("docx");
  let removed = 0;
  const clean = (s: string) => {
    const r = stripXmlInvalid(s);
    removed += r.removed;
    return r.text;
  };

  const runChildren = (runs: Run[], extra: { bold?: boolean } = {}) => {
    const children: Array<InstanceType<typeof d.TextRun> | InstanceType<typeof d.ExternalHyperlink>> = [];
    for (const r of runs) {
      const lines = clean(r.text).split("\n");
      const textRuns = lines.map(
        (line, i) =>
          new d.TextRun({
            text: line,
            bold: r.bold || extra.bold || undefined,
            italics: r.italic || undefined,
            underline: r.underline ? {} : undefined,
            break: i > 0 ? 1 : undefined,
            style: r.link ? "Hyperlink" : undefined,
          }),
      );
      if (r.link) children.push(new d.ExternalHyperlink({ link: r.link, children: textRuns }));
      else children.push(...textRuns);
    }
    return children;
  };

  const HEADINGS = [d.HeadingLevel.HEADING_1, d.HeadingLevel.HEADING_2, d.HeadingLevel.HEADING_3, d.HeadingLevel.HEADING_4, d.HeadingLevel.HEADING_5, d.HeadingLevel.HEADING_6];
  const children: Array<InstanceType<typeof d.Paragraph> | InstanceType<typeof d.Table>> = [];
  let orderedLists = 0;

  for (const block of model.blocks) {
    switch (block.kind) {
      case "heading":
        children.push(new d.Paragraph({ heading: HEADINGS[block.level - 1], children: runChildren(block.runs) }));
        break;
      case "paragraph":
        children.push(new d.Paragraph({ children: runChildren(block.runs) }));
        break;
      case "list": {
        const instance = block.ordered ? ++orderedLists : 0;
        for (const item of block.items) {
          const level = Math.min(8, item.level);
          children.push(
            new d.Paragraph({
              children: runChildren(item.runs),
              ...(block.ordered ? { numbering: { reference: "atlas-numbered", level, instance } } : { bullet: { level } }),
            }),
          );
        }
        break;
      }
      case "table": {
        const width = Math.max(...block.rows.map((r) => r.length));
        const rows = block.rows.map(
          (row) =>
            new d.TableRow({
              children: Array.from({ length: width }, (_, i) => {
                const cell = row[i] ?? [];
                return new d.TableCell({ children: [new d.Paragraph({ children: runChildren(cell) })] });
              }),
            }),
        );
        children.push(new d.Table({ rows, width: { size: 100, type: d.WidthType.PERCENTAGE } }));
        children.push(new d.Paragraph({ children: [] }));
        break;
      }
      case "image": {
        const scale = Math.min(1, MAX_IMAGE_WIDTH / block.width, MAX_IMAGE_HEIGHT / block.height);
        const type = block.mime === "image/png" ? "png" : block.mime === "image/gif" ? "gif" : "jpg";
        children.push(
          new d.Paragraph({
            children: [
              new d.ImageRun({
                type,
                data: block.data,
                transformation: { width: Math.max(1, Math.round(block.width * scale)), height: Math.max(1, Math.round(block.height * scale)) },
                altText: block.alt ? { name: clean(block.alt).slice(0, 200), description: clean(block.alt), title: clean(block.alt).slice(0, 200) } : undefined,
              }),
            ],
          }),
        );
        break;
      }
      case "pageBreak":
        children.push(new d.Paragraph({ children: [new d.PageBreak()] }));
        break;
    }
  }
  if (children.length === 0) children.push(new d.Paragraph({ children: [] }));

  const doc = new d.Document({
    creator: "Atlas Workspace",
    title: model.title ? clean(model.title) : undefined,
    numbering: {
      config: [
        {
          reference: "atlas-numbered",
          levels: Array.from({ length: 9 }, (_, level) => ({
            level,
            format: [d.LevelFormat.DECIMAL, d.LevelFormat.LOWER_LETTER, d.LevelFormat.LOWER_ROMAN][level % 3]!,
            text: `%${level + 1}.`,
            alignment: d.AlignmentType.START,
            style: { paragraph: { indent: { left: 720 * (level + 1), hanging: 360 } } },
          })),
        },
      ],
    },
    sections: [{ children }],
  });
  const buffer = await d.Packer.toArrayBuffer(doc);
  return { bytes: new Uint8Array(buffer), removedCharacters: removed };
}
