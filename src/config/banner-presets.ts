/**
 * Banner and social graphic presets.
 *
 * Platform dimensions change from time to time; these reflect commonly
 * published recommendations at the time of writing. Verify against each
 * platform's current guidelines before production use. Custom sizes are
 * always available.
 */

export interface SafeZone {
  /** "safe" = keep important content inside; "avoid" = area covered by UI (avatar, buttons). */
  kind: "safe" | "avoid";
  label: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface BannerPreset {
  id: string;
  label: string;
  platform: string;
  width: number;
  height: number;
  zones: SafeZone[];
  /** Where templates should anchor text so it avoids covered areas. */
  textAnchor: "left" | "center" | "right";
  note?: string;
}

export const BANNER_PRESETS: BannerPreset[] = [
  {
    id: "linkedin-profile",
    label: "LinkedIn profile banner",
    platform: "LinkedIn",
    width: 1584,
    height: 396,
    textAnchor: "right",
    zones: [{ kind: "avoid", label: "Profile photo (desktop)", x: 0, y: 160, width: 560, height: 236 }],
    note: "Your profile photo overlaps the lower-left area; mobile crops the sides.",
  },
  { id: "linkedin-company", label: "LinkedIn company cover", platform: "LinkedIn", width: 1128, height: 191, textAnchor: "center", zones: [] },
  {
    id: "youtube-banner",
    label: "YouTube channel banner",
    platform: "YouTube",
    width: 2560,
    height: 1440,
    textAnchor: "center",
    zones: [
      { kind: "safe", label: "Safe area (all devices)", x: 507, y: 508, width: 1546, height: 423 },
      { kind: "safe", label: "Desktop visible area", x: 0, y: 508, width: 2560, height: 423 },
    ],
    note: "Only the central 1546 × 423 area is visible on every device.",
  },
  {
    id: "youtube-thumbnail",
    label: "YouTube thumbnail",
    platform: "YouTube",
    width: 1280,
    height: 720,
    textAnchor: "left",
    zones: [{ kind: "avoid", label: "Video length badge", x: 1120, y: 640, width: 140, height: 60 }],
  },
  {
    id: "x-header",
    label: "X / Twitter header",
    platform: "X",
    width: 1500,
    height: 500,
    textAnchor: "right",
    zones: [{ kind: "avoid", label: "Profile photo", x: 40, y: 330, width: 300, height: 170 }],
  },
  { id: "facebook-cover", label: "Facebook cover", platform: "Facebook", width: 1640, height: 624, textAnchor: "center", zones: [{ kind: "safe", label: "Mobile visible area", x: 180, y: 0, width: 1280, height: 624 }] },
  { id: "instagram-post", label: "Instagram post (square)", platform: "Instagram", width: 1080, height: 1080, textAnchor: "center", zones: [] },
  { id: "instagram-portrait", label: "Instagram post (portrait)", platform: "Instagram", width: 1080, height: 1350, textAnchor: "center", zones: [] },
  {
    id: "instagram-story",
    label: "Instagram story",
    platform: "Instagram",
    width: 1080,
    height: 1920,
    textAnchor: "center",
    zones: [
      { kind: "avoid", label: "Profile & controls", x: 0, y: 0, width: 1080, height: 250 },
      { kind: "avoid", label: "Reply bar", x: 0, y: 1670, width: 1080, height: 250 },
    ],
  },
  { id: "website-hero", label: "Website hero banner", platform: "Web", width: 1920, height: 640, textAnchor: "left", zones: [] },
  { id: "og-image", label: "Link preview (Open Graph)", platform: "Web", width: 1200, height: 630, textAnchor: "left", zones: [] },
];

export const PRESET_BY_ID = new Map(BANNER_PRESETS.map((p) => [p.id, p]));

export const CUSTOM_SIZE_LIMITS = { min: 16, max: 8000 } as const;

export function presetFor(id: string): BannerPreset | undefined {
  return PRESET_BY_ID.get(id);
}

/** Scales a preset's zones to a different design size (used when a preset is resized). */
export function scaleZones(zones: SafeZone[], fromW: number, fromH: number, toW: number, toH: number): SafeZone[] {
  const sx = toW / fromW;
  const sy = toH / fromH;
  return zones.map((z) => ({ ...z, x: z.x * sx, y: z.y * sy, width: z.width * sx, height: z.height * sy }));
}
