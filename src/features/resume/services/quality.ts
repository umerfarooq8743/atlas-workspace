import type { ResumeDocument, ResumeEntry, ResumeSection } from "../schemas/resume";
import { SECTION_CONFIG } from "../schemas/section-config";
import { validateDateRange } from "../utils/format";

/*
 * Local, rule-based resume guidance. This is deliberately not presented as
 * AI: every check is a transparent heuristic the user can ignore.
 */

export type CheckSeverity = "error" | "warning" | "tip";

export interface QualityIssue {
  id: string;
  severity: CheckSeverity;
  message: string;
  sectionId?: string;
  entryId?: string;
}

export const ACTION_VERBS = {
  Leadership: ["Led", "Directed", "Mentored", "Coordinated", "Championed", "Mobilised", "Oversaw", "Spearheaded"],
  Achievement: ["Achieved", "Delivered", "Exceeded", "Improved", "Increased", "Reduced", "Accelerated", "Saved"],
  Creation: ["Built", "Designed", "Developed", "Launched", "Created", "Established", "Introduced", "Prototyped"],
  Analysis: ["Analysed", "Assessed", "Evaluated", "Identified", "Investigated", "Measured", "Researched", "Validated"],
  Communication: ["Presented", "Negotiated", "Authored", "Facilitated", "Persuaded", "Documented", "Advised", "Trained"],
  Optimisation: ["Automated", "Streamlined", "Refactored", "Consolidated", "Modernised", "Restructured", "Simplified", "Standardised"],
} as const;

const ALL_VERBS = new Set(Object.values(ACTION_VERBS).flat().map((v) => v.toLowerCase()));

const WEAK_OPENERS = ["responsible for", "worked on", "helped", "assisted with", "duties included", "tasked with", "in charge of"];

const STOP_WORDS = new Set(
  "a an and the of to in for on with at by from as is are was were be been this that these those it its our we i my your their or but not into over under per via vs".split(" "),
);

export const ACHIEVEMENT_TIPS = [
  "Lead with a strong action verb, then the result: “Reduced churn by 18% by…”.",
  "Quantify impact with numbers, percentages, money, time saved or scale.",
  "Show scope: team size, budget, users, markets or systems affected.",
  "Keep bullets to one or two lines; split long ones into separate achievements.",
  "Tailor the top bullets of each role to the job you are applying for.",
  "Prefer outcomes over duties: what changed because you were there?",
];

export const ATS_GUIDANCE = [
  "Use standard section titles such as “Experience”, “Education” and “Skills”.",
  "Keep important information in the main text rather than in images or graphics.",
  "Spell out acronyms at least once, e.g. “Search Engine Optimisation (SEO)”.",
  "Mirror relevant keywords from the job description where they honestly apply.",
  "Export as a text-based PDF (Toolnest does this) so text can be selected and parsed.",
  "Avoid tables of skill ratings; list skills plainly instead.",
];

function isValidEmail(value: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(value.trim());
}

function isPlausibleUrl(value: string) {
  return /^(https?:\/\/)?([\p{L}\p{N}-]+\.)+[\p{L}]{2,}(\/\S*)?$/u.test(value.trim());
}

function firstWord(text: string) {
  return text.trim().split(/\s+/)[0]?.replace(/[^\p{L}]/gu, "").toLowerCase() ?? "";
}

function visibleListSections(doc: ResumeDocument): ResumeSection[] {
  return doc.sections.filter((s) => s.visible && SECTION_CONFIG[s.type].mode === "list");
}

export function findRepeatedWords(texts: string[], minCount = 4): Array<{ word: string; count: number }> {
  const counts = new Map<string, number>();
  for (const text of texts) {
    for (const raw of text.toLowerCase().match(/[\p{L}][\p{L}'-]{3,}/gu) ?? []) {
      if (STOP_WORDS.has(raw)) continue;
      counts.set(raw, (counts.get(raw) ?? 0) + 1);
    }
  }
  return [...counts.entries()]
    .filter(([, c]) => c >= minCount)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([word, count]) => ({ word, count }));
}

export function analyzeBullet(bullet: string): string[] {
  const issues: string[] = [];
  const text = bullet.trim();
  if (!text) return issues;
  const lower = text.toLowerCase();
  const weak = WEAK_OPENERS.find((w) => lower.startsWith(w));
  if (weak) issues.push(`Starts with “${weak}”. Try an action verb such as “Led” or “Delivered”.`);
  else if (!ALL_VERBS.has(firstWord(text)) && !/^[\p{Lu}]/u.test(text)) issues.push("Start with a capitalised action verb.");
  if (text.length > 220) issues.push("Long bullet (over ~2 lines). Consider splitting it.");
  if (/[.;,]$/.test(text) && text.endsWith(";")) issues.push("Ends with a semicolon.");
  return issues;
}

export interface QualityReport {
  score: number;
  issues: QualityIssue[];
  completeness: Array<{ label: string; done: boolean }>;
}

export function analyzeResume(doc: ResumeDocument): QualityReport {
  const issues: QualityIssue[] = [];
  const p = doc.profile;

  if (!p.fullName.trim()) issues.push({ id: "name", severity: "error", message: "Add your full name." });
  if (!p.email.trim()) issues.push({ id: "email", severity: "error", message: "Add an email address so recruiters can contact you." });
  else if (!isValidEmail(p.email)) issues.push({ id: "email-invalid", severity: "error", message: "The email address looks invalid." });
  if (!p.phone.trim()) issues.push({ id: "phone", severity: "warning", message: "Consider adding a phone number." });
  if (!p.location.trim()) issues.push({ id: "location", severity: "tip", message: "A city and country help with location-based searches." });
  if (!p.headline.trim()) issues.push({ id: "headline", severity: "tip", message: "Add a professional headline under your name." });
  for (const key of ["website", "linkedin", "github", "portfolio"] as const) {
    if (p[key].trim() && !isPlausibleUrl(p[key])) {
      issues.push({ id: `url-${key}`, severity: "warning", message: `The ${key === "linkedin" ? "LinkedIn" : key === "github" ? "GitHub" : key} link doesn't look like a valid URL.` });
    }
  }

  const summary = doc.sections.find((s) => s.type === "summary" && s.visible);
  const summaryWords = summary?.content.trim().split(/\s+/).filter(Boolean).length ?? 0;
  if (!summary || summaryWords === 0) issues.push({ id: "summary", severity: "warning", message: "Add a short professional summary." });
  else if (summaryWords > 110) issues.push({ id: "summary-long", severity: "tip", sectionId: summary.id, message: `Your summary is ${summaryWords} words. Aim for 40–90.` });

  const experience = doc.sections.find((s) => s.type === "experience" && s.visible);
  if (!experience || experience.items.filter((i) => i.visible).length === 0) {
    issues.push({ id: "experience", severity: "warning", message: "Add at least one work experience entry (or projects/volunteering if you're early in your career)." });
  }

  const allBullets: string[] = [];
  for (const sec of visibleListSections(doc)) {
    const visibleItems = sec.items.filter((i) => i.visible);
    if (visibleItems.length === 0 && sec.type !== "summary") {
      issues.push({ id: `empty-${sec.id}`, severity: "tip", sectionId: sec.id, message: `“${sec.title || SECTION_CONFIG[sec.type].label}” is empty and won't appear in the export.` });
    }
    for (const item of visibleItems) {
      checkEntry(sec, item, issues);
      allBullets.push(...item.bullets);
    }
  }

  // Section consistency: mixed date presence within a section.
  for (const sec of visibleListSections(doc)) {
    if (!["experience", "education", "volunteer"].includes(sec.type)) continue;
    const items = sec.items.filter((i) => i.visible);
    const withDates = items.filter((i) => i.startDate).length;
    if (withDates > 0 && withDates < items.length) {
      issues.push({ id: `dates-${sec.id}`, severity: "warning", sectionId: sec.id, message: `Some entries in “${sec.title}” have dates and others don't. Keep it consistent.` });
    }
  }

  const bulletEndings = allBullets.filter(Boolean).map((b) => /\.$/.test(b.trim()));
  if (bulletEndings.length >= 3) {
    const withPeriod = bulletEndings.filter(Boolean).length;
    if (withPeriod > 0 && withPeriod < bulletEndings.length) {
      issues.push({ id: "bullet-punctuation", severity: "tip", message: "Bullet punctuation is inconsistent. End all bullets with a period, or none." });
    }
  }

  const repeated = findRepeatedWords([summary?.content ?? "", ...allBullets]);
  for (const { word, count } of repeated) {
    issues.push({ id: `repeat-${word}`, severity: "tip", message: `“${word}” appears ${count} times. Vary your wording.` });
  }

  const completeness = [
    { label: "Name & headline", done: Boolean(p.fullName.trim() && p.headline.trim()) },
    { label: "Contact details", done: Boolean(p.email.trim() && (p.phone.trim() || p.location.trim())) },
    { label: "Summary", done: summaryWords >= 15 },
    { label: "Experience", done: Boolean(experience?.items.some((i) => i.visible && i.title && i.bullets.some(Boolean))) },
    { label: "Education", done: doc.sections.some((s) => s.type === "education" && s.visible && s.items.some((i) => i.visible && (i.title || i.subtitle))) },
    { label: "Skills", done: doc.sections.some((s) => s.type === "skills" && s.visible && s.items.some((i) => i.tags.length > 0)) },
  ];

  const errorPenalty = issues.filter((i) => i.severity === "error").length * 12;
  const warningPenalty = issues.filter((i) => i.severity === "warning").length * 5;
  const completion = completeness.filter((c) => c.done).length / completeness.length;
  const score = Math.max(0, Math.min(100, Math.round(completion * 100 - errorPenalty - warningPenalty)));

  return { score, issues, completeness };
}

function checkEntry(sec: ResumeSection, item: ResumeEntry, issues: QualityIssue[]) {
  const cfg = SECTION_CONFIG[sec.type];
  const name = item.title || cfg.emptyTitle;
  if (cfg.fields.title && !item.title.trim() && sec.type !== "skills") {
    issues.push({ id: `title-${item.id}`, severity: "warning", sectionId: sec.id, entryId: item.id, message: `An entry in “${sec.title}” has no ${cfg.fields.title.label.toLowerCase()}.` });
  }
  const rangeError = validateDateRange(item);
  if (rangeError) issues.push({ id: `range-${item.id}`, severity: "error", sectionId: sec.id, entryId: item.id, message: `${name}: ${rangeError}` });
  if (sec.type === "experience" && item.title && item.bullets.filter(Boolean).length === 0) {
    issues.push({ id: `bullets-${item.id}`, severity: "tip", sectionId: sec.id, entryId: item.id, message: `${name}: add 2–4 achievement bullets.` });
  }
  if (sec.type === "experience" && item.bullets.filter(Boolean).length > 8) {
    issues.push({ id: `toomany-${item.id}`, severity: "tip", sectionId: sec.id, entryId: item.id, message: `${name}: ${item.bullets.length} bullets. Keep the 4–6 most relevant.` });
  }
  item.bullets.forEach((b, i) => {
    const problems = analyzeBullet(b);
    if (problems.length) {
      issues.push({ id: `bullet-${item.id}-${i}`, severity: "tip", sectionId: sec.id, entryId: item.id, message: `${name}, bullet ${i + 1}: ${problems[0]}` });
    }
  });
}
