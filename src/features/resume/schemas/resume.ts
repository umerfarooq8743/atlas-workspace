import { z } from "zod";

export const RESUME_SCHEMA_VERSION = 1;

/** ~400 KB of base64: generous for a 480px JPEG, small enough for IndexedDB and backups. */
export const MAX_PHOTO_DATA_URL_LENGTH = 550_000;

export const SECTION_TYPES = [
  "summary",
  "experience",
  "education",
  "skills",
  "projects",
  "certifications",
  "languages",
  "awards",
  "volunteer",
  "publications",
  "courses",
  "references",
  "custom",
] as const;
export type SectionType = (typeof SECTION_TYPES)[number];

export const TEMPLATE_IDS = [
  "classic",
  "modern",
  "executive",
  "compact",
  "creative",
  "technical",
  "editorial",
  "contemporary",
  // Added in 2026.10. IDs are stored in documents: never rename or remove one.
  "aurora",
  "nordic",
  "zen",
  "horizon",
  "metro",
  "meridian",
  "keystone",
  "summit",
  "slate",
  "ledger",
  "boardroom",
  "consultant",
  "kernel",
  "terminal",
  "quant",
  "vector",
  "atelier",
  "canvas",
  "folio",
  "pulse",
  "sienna",
  "monarch",
  "linen",
  "ivy",
  "scholar",
  "researcher",
  "graduate",
  "campus",
  "intern",
  "dense",
  "brief",
  "continental",
  "globe",
  "harbor",
  "corner",
] as const;
export type TemplateId = (typeof TEMPLATE_IDS)[number];

export const FONT_PAIRING_IDS = ["template", "inter", "plex", "manrope", "source-serif", "lora", "playfair-inter", "mono-tech"] as const;
export type FontPairingId = (typeof FONT_PAIRING_IDS)[number];

export const DATE_FORMATS = ["MMM YYYY", "MMMM YYYY", "MM/YYYY", "YYYY"] as const;
export type DateFormat = (typeof DATE_FORMATS)[number];

/** "", "2024" or "2024-03". */
export const resumeDateSchema = z
  .string()
  .regex(/^(\d{4}(-(0[1-9]|1[0-2]))?)?$/, "Use YYYY or YYYY-MM")
  .default("");

export const entrySchema = z.object({
  id: z.string().min(1),
  visible: z.boolean().default(true),
  /** Job title, degree, project name, skill group, language, certificate… */
  title: z.string().default(""),
  /** Employer, institution, issuer, proficiency… */
  subtitle: z.string().default(""),
  /** Field of study, publisher, reference relationship… */
  field: z.string().default(""),
  location: z.string().default(""),
  startDate: resumeDateSchema,
  endDate: resumeDateSchema,
  current: z.boolean().default(false),
  url: z.string().default(""),
  description: z.string().default(""),
  bullets: z.array(z.string()).default([]),
  tags: z.array(z.string()).default([]),
});
export type ResumeEntry = z.infer<typeof entrySchema>;

export const sectionSchema = z.object({
  id: z.string().min(1),
  type: z.enum(SECTION_TYPES),
  title: z.string().default(""),
  visible: z.boolean().default(true),
  /** Free text for summary and text-style custom sections. */
  content: z.string().default(""),
  items: z.array(entrySchema).default([]),
});
export type ResumeSection = z.infer<typeof sectionSchema>;

export const profileSchema = z.object({
  fullName: z.string().default(""),
  headline: z.string().default(""),
  email: z.string().default(""),
  phone: z.string().default(""),
  location: z.string().default(""),
  website: z.string().default(""),
  linkedin: z.string().default(""),
  github: z.string().default(""),
  portfolio: z.string().default(""),
  /**
   * Optional profile photo as a small JPEG/PNG/WebP data URL (resized on
   * upload). Only templates with a photo treatment display it.
   */
  photo: z
    .string()
    .max(MAX_PHOTO_DATA_URL_LENGTH)
    .refine((v) => v === "" || /^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=]+$/.test(v), "Photo must be a PNG, JPEG or WebP data URL")
    .catch("")
    .default(""),
});
export type ResumeProfile = z.infer<typeof profileSchema>;

export const resumeSettingsSchema = z.object({
  templateId: z.enum(TEMPLATE_IDS).default("modern"),
  accentColor: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .default("#0f6e78"),
  fontPairing: z.enum(FONT_PAIRING_IDS).default("template"),
  fontScale: z.number().min(0.85).max(1.15).default(1),
  pageSize: z.enum(["A4", "Letter"]).default("A4"),
  margin: z.enum(["compact", "normal", "spacious"]).default("normal"),
  lineHeight: z.enum(["tight", "normal", "relaxed"]).default("normal"),
  dateFormat: z.enum(DATE_FORMATS).default("MMM YYYY"),
});
export type ResumeSettings = z.infer<typeof resumeSettingsSchema>;

export const resumeDocumentSchema = z.object({
  id: z.string().min(1),
  kind: z.literal("resume"),
  schemaVersion: z.literal(RESUME_SCHEMA_VERSION),
  title: z.string().default("Untitled resume"),
  createdAt: z.number(),
  updatedAt: z.number(),
  profile: profileSchema.prefault({}),
  sections: z.array(sectionSchema).default([]),
  settings: resumeSettingsSchema.prefault({}),
});
export type ResumeDocument = z.infer<typeof resumeDocumentSchema>;
