import { describe, expect, it } from "vitest";
import { themeInitScript } from "@/lib/theme-init";
import { APP_CONFIG } from "@/config/app-config";
import { PREFERENCES_KEY, DEFAULT_PREFERENCES, parsePreferences } from "@/lib/storage/preferences";
import { BACKUP_FORMAT, parseImport } from "@/features/documents/services/library";
import { RESUME_EXPORT_FORMAT } from "@/features/resume/services/resume-repository";
import { SHARE_IMAGE, organizationJsonLd, websiteJsonLd } from "@/lib/seo";

describe("Toolnest rebrand compatibility", () => {
  it("uses one public identity across the app, structured data and share image", () => {
    expect(APP_CONFIG.name).toBe("Toolnest");
    expect(APP_CONFIG.shortName).toBe("Toolnest");
    expect(organizationJsonLd().name).toBe("Toolnest");
    expect(websiteJsonLd().name).toBe("Toolnest");
    expect(SHARE_IMAGE.alt).toContain("Toolnest");
    expect(SHARE_IMAGE.alt).not.toContain("Atlas");
  });
  it("preserves the preferences namespace and old export formats", () => {
    expect(PREFERENCES_KEY).toBe("atlas:preferences:v1");
    expect(BACKUP_FORMAT).toBe("atlas-workspace-backup");
    expect(RESUME_EXPORT_FORMAT).toBe("atlas-resume");
    const imported = parseImport(JSON.stringify({ format: "atlas-workspace-backup", version: 1, app: "Atlas Workspace", exportedAt: "2026-01-01", documents: { resumes: [], notes: [], banners: [], snippets: [] }, assets: [] }), "old-backup.json");
    expect(imported.invalid).toHaveLength(0);
  });
});

it("defaults to dark and migrates the removed system preference without losing explicit light", () => {
  expect(DEFAULT_PREFERENCES.theme).toBe("dark");
  expect(parsePreferences(JSON.stringify({ theme: "system" })).theme).toBe("dark");
  expect(parsePreferences(JSON.stringify({ theme: "light" })).theme).toBe("light");
  expect(parsePreferences(JSON.stringify({ theme: "dark" })).theme).toBe("dark");
});

it("provides executable script text outside the client-component boundary", () => {
  expect(typeof themeInitScript).toBe("string");
  expect(themeInitScript).toContain('localStorage.getItem("atlas:preferences:v1")');
  expect(themeInitScript).not.toContain("Attempted to call");
});
