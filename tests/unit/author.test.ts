import { describe, expect, it } from "vitest";
import {
  author,
  authorCreditSentence,
  authorLinkLabel,
  authorLinkRel,
  authorMetadata,
  authorPersonJsonLd,
  buildHumansTxt,
  getAuthorProfile,
  AuthorProfileKind,
} from "@/config/author";


const PORTFOLIO = "https://dev-umerfarooq.vercel.app";
const GITHUB = "https://github.com/umerfarooq8743";
const LINKEDIN = "https://www.linkedin.com/in/umerfarooq-dev";

describe("author config", () => {
  it("defines exactly the three profile kinds", () => {
    expect(AuthorProfileKind).toEqual({ Portfolio: "portfolio", GitHub: "github", LinkedIn: "linkedin" });
  });

  it("has one https profile per kind, portfolio first", () => {
    expect(author.name).toBe("Umer Farooq");
    expect(author.profiles.map((p) => p.kind)).toEqual([AuthorProfileKind.Portfolio, AuthorProfileKind.GitHub, AuthorProfileKind.LinkedIn]);
    expect(author.profiles.map((p) => p.href)).toEqual([PORTFOLIO, GITHUB, LINKEDIN]);
    for (const profile of author.profiles) {
      expect(new URL(profile.href).protocol).toBe("https:");
      expect(profile.href).toContain(profile.handle);
      expect(profile.href.endsWith("/")).toBe(false);
      expect(profile.label.length).toBeGreaterThan(0);
    }
  });

  it("finds each profile and fails loudly for an unknown kind", () => {
    expect(getAuthorProfile(AuthorProfileKind.Portfolio).href).toBe(PORTFOLIO);
    expect(getAuthorProfile(AuthorProfileKind.GitHub).href).toBe(GITHUB);
    expect(getAuthorProfile(AuthorProfileKind.LinkedIn).href).toBe(LINKEDIN);
    expect(() => getAuthorProfile("twitter" as AuthorProfileKind)).toThrow('Author profile "twitter" is not configured in src/config/author.ts.');
  });

  it("marks the portfolio rel=author and keeps every link noopener", () => {
    expect(authorLinkRel(AuthorProfileKind.Portfolio)).toBe("author noopener");
    expect(authorLinkRel(AuthorProfileKind.GitHub)).toBe("noopener noreferrer");
    expect(authorLinkRel(AuthorProfileKind.LinkedIn)).toBe("noopener noreferrer");
  });

  it("gives icon links descriptive accessible names", () => {
    expect(authorLinkLabel(getAuthorProfile(AuthorProfileKind.Portfolio))).toBe("Umer Farooq’s portfolio (opens in a new tab)");
    expect(authorLinkLabel(getAuthorProfile(AuthorProfileKind.GitHub))).toBe("Umer Farooq on GitHub (opens in a new tab)");
    expect(authorLinkLabel(getAuthorProfile(AuthorProfileKind.LinkedIn))).toBe("Umer Farooq on LinkedIn (opens in a new tab)");
  });

  it("agrees the credit sentence with singular and plural subjects", () => {
    expect(authorCreditSentence("  Toolnest  ")).toBe(
      "Toolnest is designed and built end to end by Umer Farooq, a full-stack software engineer who builds business platforms, integrations and AI features.",
    );
    expect(authorCreditSentence("This website and the platform", { plural: true })).toBe(
      "This website and the platform are designed and built end to end by Umer Farooq, a full-stack software engineer who builds business platforms, integrations and AI features.",
    );
    expect(authorCreditSentence("X", { plural: false }).startsWith("X is ")).toBe(true);
  });

  it("credits author and creator in metadata without setting the publisher", () => {
    expect(authorMetadata()).toEqual({ authors: [{ name: "Umer Farooq", url: PORTFOLIO }], creator: "Umer Farooq" });
    expect("publisher" in authorMetadata()).toBe(false);
  });

  it("builds a schema.org Person whose sameAs lists only the networks", () => {
    expect(authorPersonJsonLd()).toEqual({
      "@type": "Person",
      "@id": `${PORTFOLIO}/#person`,
      name: "Umer Farooq",
      jobTitle: "Full-stack software engineer",
      url: PORTFOLIO,
      sameAs: [GITHUB, LINKEDIN],
    });
  });

  it("renders humans.txt", () => {
    expect(buildHumansTxt({ site: "Toolnest", stack: ["Next.js", "TypeScript"] })).toBe(
      [
        "/* TEAM */",
        "Designer & developer: Umer Farooq",
        "Role: Full-stack software engineer",
        `Portfolio: ${PORTFOLIO}`,
        `GitHub: ${GITHUB}`,
        `LinkedIn: ${LINKEDIN}`,
        "",
        "/* SITE */",
        "Site: Toolnest",
        "Built with: Next.js, TypeScript",
        "",
      ].join("\n"),
    );
  });
});
