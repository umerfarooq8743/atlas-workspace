import type { CardContent } from "../domain/content";
import { BUSINESS_TEMPLATES } from "./business";
import type { CardCategory, CardTemplate } from "./engine";
import { CERTIFICATE_TEMPLATES } from "./certificates";
import { CLASSIC_TEMPLATES } from "./classic";
import { MENU_TEMPLATES } from "./menus";
import { POST_TEMPLATES, POSTER_TEMPLATES } from "./promos";
import { BIRTHDAY_TEMPLATES, CELEBRATION_TEMPLATES, ISLAMIC_TEMPLATES, WEDDING_TEMPLATES } from "./events";
import { signatureBusiness, signatureEvents } from "./signature";

/*
 * Every Card Studio template: the hand-built signature designs first, then
 * the curated families (50+ per category).
 */

export * from "./engine";

export const CARD_TEMPLATES: CardTemplate[] = [...signatureBusiness, ...BUSINESS_TEMPLATES, ...CLASSIC_TEMPLATES, ...signatureEvents, ...WEDDING_TEMPLATES, ...ISLAMIC_TEMPLATES, ...BIRTHDAY_TEMPLATES, ...CELEBRATION_TEMPLATES, ...CERTIFICATE_TEMPLATES, ...MENU_TEMPLATES, ...POST_TEMPLATES, ...POSTER_TEMPLATES];
export const CARD_TEMPLATE_BY_ID = new Map(CARD_TEMPLATES.map((t) => [t.id, t]));

export function cardTemplate(id: string): CardTemplate | undefined {
  return CARD_TEMPLATE_BY_ID.get(id);
}

/** Merge a template's own defaults over the shared sample (used to pre-fill the form). */
export function contentForTemplate(template: CardTemplate, base: CardContent): CardContent {
  const pre = template.prefill ?? {};
  return {
    ...base,
    event: { ...base.event, ...template.defaults },
    certificate: { ...base.certificate, ...pre.certificate },
    menu: { ...base.menu, ...pre.menu },
    promo: { ...base.promo, ...pre.promo },
  };
}

/** Occasion chips for a category, most common first. */
export function subcategoriesOf(category: CardCategory): Array<{ label: string; count: number }> {
  const counts = new Map<string, number>();
  for (const t of CARD_TEMPLATES) if (t.category === category && t.subcategory) counts.set(t.subcategory, (counts.get(t.subcategory) ?? 0) + 1);
  return [...counts.entries()].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
}
