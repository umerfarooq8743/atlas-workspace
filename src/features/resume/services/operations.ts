import { createId } from "@/lib/id";
import { moveItem } from "@/lib/utils";
import {
  RESUME_SCHEMA_VERSION,
  type ResumeDocument,
  type ResumeEntry,
  type ResumeProfile,
  type ResumeSection,
  type ResumeSettings,
  type SectionType,
} from "../schemas/resume";
import { SECTION_CONFIG } from "../schemas/section-config";

/*
 * Pure, immutable operations on resume documents. The editor, tests and
 * importers all go through these so behaviour stays consistent.
 */

export function createEntry(partial: Partial<ResumeEntry> = {}): ResumeEntry {
  return {
    id: createId("entry"),
    visible: true,
    title: "",
    subtitle: "",
    field: "",
    location: "",
    startDate: "",
    endDate: "",
    current: false,
    url: "",
    description: "",
    bullets: [],
    tags: [],
    ...partial,
  };
}

export function createSection(type: SectionType, partial: Partial<ResumeSection> = {}): ResumeSection {
  return {
    id: createId("section"),
    type,
    title: SECTION_CONFIG[type].defaultTitle,
    visible: true,
    content: "",
    items: [],
    ...partial,
  };
}

export const DEFAULT_SETTINGS: ResumeSettings = {
  templateId: "modern",
  accentColor: "#0f6e78",
  fontPairing: "template",
  fontScale: 1,
  pageSize: "A4",
  margin: "normal",
  lineHeight: "normal",
  dateFormat: "MMM YYYY",
};

export const EMPTY_PROFILE: ResumeProfile = {
  fullName: "",
  headline: "",
  email: "",
  phone: "",
  location: "",
  website: "",
  linkedin: "",
  github: "",
  portfolio: "",
  photo: "",
};

export function createResume(input: { title?: string; settings?: Partial<ResumeSettings>; profile?: Partial<ResumeProfile> } = {}): ResumeDocument {
  const now = Date.now();
  return {
    id: createId("resume"),
    kind: "resume",
    schemaVersion: RESUME_SCHEMA_VERSION,
    title: input.title?.trim() || "Untitled resume",
    createdAt: now,
    updatedAt: now,
    profile: { ...EMPTY_PROFILE, ...input.profile },
    settings: { ...DEFAULT_SETTINGS, ...input.settings },
    sections: [
      createSection("summary"),
      createSection("experience"),
      createSection("education"),
      createSection("skills"),
    ],
  };
}

export function updateProfile(doc: ResumeDocument, patch: Partial<ResumeProfile>): ResumeDocument {
  return { ...doc, profile: { ...doc.profile, ...patch } };
}

/**
 * Template changes only touch presentation settings, so switching never
 * loses content. Tested explicitly in the unit suite.
 */
export function updateSettings(doc: ResumeDocument, patch: Partial<ResumeSettings>): ResumeDocument {
  return { ...doc, settings: { ...doc.settings, ...patch } };
}

export function addSection(doc: ResumeDocument, type: SectionType): { doc: ResumeDocument; section: ResumeSection } {
  const existing = doc.sections.find((s) => s.type === type);
  if (existing && !SECTION_CONFIG[type].repeatable) {
    const shown = existing.visible ? existing : { ...existing, visible: true };
    return { doc: updateSection(doc, existing.id, () => shown), section: shown };
  }
  const section = createSection(type);
  return { doc: { ...doc, sections: [...doc.sections, section] }, section };
}

export function updateSection(doc: ResumeDocument, sectionId: string, fn: (section: ResumeSection) => ResumeSection): ResumeDocument {
  let changed = false;
  const sections = doc.sections.map((s) => {
    if (s.id !== sectionId) return s;
    changed = true;
    return fn(s);
  });
  return changed ? { ...doc, sections } : doc;
}

export function removeSection(doc: ResumeDocument, sectionId: string): ResumeDocument {
  return { ...doc, sections: doc.sections.filter((s) => s.id !== sectionId) };
}

export function moveSection(doc: ResumeDocument, sectionId: string, direction: -1 | 1): ResumeDocument {
  const index = doc.sections.findIndex((s) => s.id === sectionId);
  if (index < 0) return doc;
  const target = index + direction;
  if (target < 0 || target >= doc.sections.length) return doc;
  return { ...doc, sections: moveItem(doc.sections, index, target) };
}

export function reorderSections(doc: ResumeDocument, from: number, to: number): ResumeDocument {
  return { ...doc, sections: moveItem(doc.sections, from, to) };
}

export function toggleSectionVisibility(doc: ResumeDocument, sectionId: string): ResumeDocument {
  return updateSection(doc, sectionId, (s) => ({ ...s, visible: !s.visible }));
}

export function addEntry(doc: ResumeDocument, sectionId: string, partial: Partial<ResumeEntry> = {}): { doc: ResumeDocument; entry: ResumeEntry } {
  const entry = createEntry(partial);
  return { doc: updateSection(doc, sectionId, (s) => ({ ...s, items: [...s.items, entry] })), entry };
}

export function updateEntry(doc: ResumeDocument, sectionId: string, entryId: string, patch: Partial<ResumeEntry>): ResumeDocument {
  return updateSection(doc, sectionId, (s) => ({
    ...s,
    items: s.items.map((e) => (e.id === entryId ? { ...e, ...patch, id: e.id } : e)),
  }));
}

export function removeEntry(doc: ResumeDocument, sectionId: string, entryId: string): ResumeDocument {
  return updateSection(doc, sectionId, (s) => ({ ...s, items: s.items.filter((e) => e.id !== entryId) }));
}

export function duplicateEntry(doc: ResumeDocument, sectionId: string, entryId: string): ResumeDocument {
  return updateSection(doc, sectionId, (s) => {
    const index = s.items.findIndex((e) => e.id === entryId);
    if (index < 0) return s;
    const source = s.items[index] as ResumeEntry;
    const copy: ResumeEntry = { ...source, id: createId("entry"), bullets: [...source.bullets], tags: [...source.tags] };
    const items = [...s.items];
    items.splice(index + 1, 0, copy);
    return { ...s, items };
  });
}

export function moveEntry(doc: ResumeDocument, sectionId: string, entryId: string, direction: -1 | 1): ResumeDocument {
  return updateSection(doc, sectionId, (s) => {
    const index = s.items.findIndex((e) => e.id === entryId);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= s.items.length) return s;
    return { ...s, items: moveItem(s.items, index, target) };
  });
}

/** Makes a deep copy with fresh ids (used by duplicate and "use this example"). */
export function cloneResumeWithNewIds(doc: ResumeDocument, overrides: Partial<ResumeDocument> = {}): ResumeDocument {
  const now = Date.now();
  return {
    ...doc,
    id: createId("resume"),
    createdAt: now,
    updatedAt: now,
    profile: { ...doc.profile },
    settings: { ...doc.settings },
    sections: doc.sections.map((s) => ({
      ...s,
      id: createId("section"),
      items: s.items.map((e) => ({ ...e, id: createId("entry"), bullets: [...e.bullets], tags: [...e.tags] })),
    })),
    ...overrides,
  };
}
