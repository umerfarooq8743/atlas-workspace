import { z } from "zod";
import { FONT_IDS, type FontId } from "@/config/fonts";
import { createId } from "@/lib/id";
import { DocumentRepository } from "@/lib/storage/repository";

export const BANNER_SCHEMA_VERSION = 1;

/** Valid text sizes; element factories clamp to these so no template can produce an unsavable design. */
export const FONT_SIZE_LIMITS = { min: 4, max: 800 } as const;

const color = z.string().regex(/^#[0-9a-fA-F]{6}([0-9a-fA-F]{2})?$/, "Use a hex colour");

export const shadowSchema = z.object({
  color: color.default("#00000059"),
  blur: z.number().min(0).max(200).default(24),
  offsetX: z.number().min(-500).max(500).default(0),
  offsetY: z.number().min(-500).max(500).default(8),
});

export const borderSchema = z.object({
  color: color.default("#ffffff"),
  width: z.number().min(0).max(200).default(4),
});

const baseElement = {
  id: z.string().min(1),
  name: z.string().default(""),
  x: z.number(),
  y: z.number(),
  width: z.number().min(1),
  height: z.number().min(1),
  opacity: z.number().min(0).max(1).default(1),
  hidden: z.boolean().default(false),
  locked: z.boolean().default(false),
  shadow: shadowSchema.nullable().default(null),
  border: borderSchema.nullable().default(null),
};

export const textElementSchema = z.object({
  ...baseElement,
  type: z.literal("text"),
  text: z.string().default("Text"),
  fontId: z.enum(FONT_IDS as [FontId, ...FontId[]]).default("inter"),
  fontSize: z.number().min(FONT_SIZE_LIMITS.min).max(FONT_SIZE_LIMITS.max).default(64),
  fontWeight: z.number().int().min(100).max(900).default(600),
  italic: z.boolean().default(false),
  uppercase: z.boolean().default(false),
  align: z.enum(["left", "center", "right"]).default("left"),
  color: color.default("#111827"),
  lineHeight: z.number().min(0.6).max(3).default(1.15),
  letterSpacing: z.number().min(-20).max(100).default(0),
});

export const rectElementSchema = z.object({
  ...baseElement,
  type: z.literal("rect"),
  fill: color.default("#0f6e78"),
  radius: z.number().min(0).max(2000).default(0),
});

export const ellipseElementSchema = z.object({
  ...baseElement,
  type: z.literal("ellipse"),
  fill: color.default("#f59e0b"),
});

export const lineElementSchema = z.object({
  ...baseElement,
  type: z.literal("line"),
  stroke: color.default("#111827"),
  strokeWidth: z.number().min(1).max(200).default(4),
});

export const imageElementSchema = z.object({
  ...baseElement,
  type: z.literal("image"),
  assetId: z.string().min(1),
  fit: z.enum(["cover", "contain", "fill"]).default("cover"),
  /** Extra zoom applied on top of the fit, for cropping. */
  zoom: z.number().min(1).max(5).default(1),
  /** Focal offset within the crop, -1 … 1 on each axis. */
  offsetX: z.number().min(-1).max(1).default(0),
  offsetY: z.number().min(-1).max(1).default(0),
  radius: z.number().min(0).max(2000).default(0),
});

export const bannerElementSchema = z.discriminatedUnion("type", [
  textElementSchema,
  rectElementSchema,
  ellipseElementSchema,
  lineElementSchema,
  imageElementSchema,
]);

export type BannerElement = z.infer<typeof bannerElementSchema>;
export type TextElement = z.infer<typeof textElementSchema>;
export type RectElement = z.infer<typeof rectElementSchema>;
export type EllipseElement = z.infer<typeof ellipseElementSchema>;
export type LineElement = z.infer<typeof lineElementSchema>;
export type ImageElement = z.infer<typeof imageElementSchema>;
export type ElementType = BannerElement["type"];

export const backgroundSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("solid"), color: color }),
  z.object({ type: z.literal("linear"), angle: z.number().min(0).max(360), from: color, to: color }),
  z.object({ type: z.literal("radial"), from: color, to: color }),
]);
export type BannerBackground = z.infer<typeof backgroundSchema>;

export const bannerSchema = z.object({
  id: z.string().min(1),
  kind: z.literal("banner"),
  schemaVersion: z.literal(BANNER_SCHEMA_VERSION),
  title: z.string().default("Untitled banner"),
  createdAt: z.number(),
  updatedAt: z.number(),
  presetId: z.string().default("custom"),
  width: z.number().int().min(16).max(8000),
  height: z.number().int().min(16).max(8000),
  background: backgroundSchema.default({ type: "solid", color: "#ffffff" }),
  elements: z.array(bannerElementSchema).default([]),
  /** Small JPEG data URL for library cards. Regenerated on save. */
  thumbnail: z.string().default(""),
});

export type BannerDesign = z.infer<typeof bannerSchema>;

export const bannerRepository = new DocumentRepository<BannerDesign>({
  store: "banners",
  kind: "banner",
  schema: bannerSchema,
  currentVersion: BANNER_SCHEMA_VERSION,
});

export function createBanner(partial: Partial<BannerDesign> & { width: number; height: number }): BannerDesign {
  const now = Date.now();
  return {
    id: createId("banner"),
    kind: "banner",
    schemaVersion: BANNER_SCHEMA_VERSION,
    title: "Untitled banner",
    createdAt: now,
    updatedAt: now,
    presetId: "custom",
    background: { type: "solid", color: "#ffffff" },
    elements: [],
    thumbnail: "",
    ...partial,
  };
}

/** Image asset ids referenced by a design. */
export function referencedAssetIds(design: Pick<BannerDesign, "elements">): string[] {
  return design.elements.filter((e): e is ImageElement => e.type === "image").map((e) => e.assetId);
}
