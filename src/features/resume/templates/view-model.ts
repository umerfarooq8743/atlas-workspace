import { fontStack } from "@/config/fonts";
import type { ResumeDocument, ResumeEntry, ResumeSection } from "../schemas/resume";
import { SECTION_CONFIG } from "../schemas/section-config";
import { contactItems, type ContactItem } from "../utils/format";
import { LINE_HEIGHTS, MARGINS, MM_TO_PX, PAGE_SIZES, resolveFonts, TEMPLATES, type TemplateDefinition } from "./registry";

export interface ResumeView {
  doc: ResumeDocument;
  template: TemplateDefinition;
  contacts: ContactItem[];
  /** Visible sections with only visible, non-empty entries. */
  sections: ResumeSection[];
  page: {
    widthMm: number;
    heightMm: number;
    marginXMm: number;
    marginYMm: number;
    contentHeightPx: number;
  };
  style: Record<string, string>;
  /** False for thumbnails rendered inside other links (avoids nested <a>). */
  links: boolean;
}

function entryHasContent(e: ResumeEntry): boolean {
  return Boolean(
    e.title.trim() ||
      e.subtitle.trim() ||
      e.description.trim() ||
      e.bullets.some((b) => b.trim()) ||
      e.tags.length > 0 ||
      e.field.trim(),
  );
}

export function visibleSections(doc: ResumeDocument): ResumeSection[] {
  return doc.sections
    .filter((s) => s.visible)
    .map((s) => ({
      ...s,
      items: s.items.filter((e) => e.visible && entryHasContent(e)).map((e) => ({ ...e, bullets: e.bullets.filter((b) => b.trim()) })),
    }))
    .filter((s) => (SECTION_CONFIG[s.type].mode === "text" ? s.content.trim().length > 0 : s.items.length > 0));
}

export function buildResumeView(doc: ResumeDocument, options: { links?: boolean } = {}): ResumeView {
  const template = TEMPLATES[doc.settings.templateId] ?? TEMPLATES.modern;
  const fonts = resolveFonts(doc.settings);
  const size = PAGE_SIZES[doc.settings.pageSize];
  const margin = MARGINS[doc.settings.margin];
  const basePt = 10 * template.baseScale * doc.settings.fontScale;
  const contentHeightPx = (size.heightMm - margin.y * 2) * MM_TO_PX;

  return {
    doc,
    template,
    links: options.links ?? true,
    contacts: contactItems(doc.profile),
    sections: visibleSections(doc),
    page: {
      widthMm: size.widthMm,
      heightMm: size.heightMm,
      marginXMm: margin.x,
      marginYMm: margin.y,
      contentHeightPx,
    },
    style: {
      "--r-accent": doc.settings.accentColor,
      "--r-heading": fontStack(fonts.heading),
      "--r-body": fontStack(fonts.body),
      "--r-base": `${basePt.toFixed(2)}pt`,
      "--r-lh": String(LINE_HEIGHTS[doc.settings.lineHeight]),
      "--r-page-w": `${size.widthMm}mm`,
      "--r-page-h": `${size.heightMm}mm`,
      "--r-mx": `${margin.x}mm`,
      "--r-my": `${margin.y}mm`,
    },
  };
}
