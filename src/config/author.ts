/**
 * The one place for the author credit. Every mention of the author (marketing
 * footer, home page, workspace sidebar, metadata, JSON-LD and /humans.txt) is
 * derived from here.
 */
import type { Metadata } from "next";

/**
 * Kinds of author profile. A const object plus a matching union type: it reads
 * and narrows like an enum, but it is erasable TypeScript (no `enum` emit).
 */
export const AuthorProfileKind = {
  Portfolio: "portfolio",
  GitHub: "github",
  LinkedIn: "linkedin",
} as const;

export type AuthorProfileKind = (typeof AuthorProfileKind)[keyof typeof AuthorProfileKind];

export interface AuthorProfile {
  readonly kind: AuthorProfileKind;
  /** Network name shown to visitors, e.g. "GitHub". */
  readonly label: string;
  /** Username or host, shown under the label. */
  readonly handle: string;
  /** Absolute https URL. */
  readonly href: string;
}

export interface Author {
  readonly name: string;
  readonly role: string;
  /** Completes "…a full-stack software engineer who …". */
  readonly focus: string;
  /** Display order. The portfolio comes first. */
  readonly profiles: readonly AuthorProfile[];
}

export const author = {
  name: "Umer Farooq",
  role: "Full-stack software engineer",
  focus: "builds business platforms, integrations and AI features",
  profiles: [
    { kind: AuthorProfileKind.Portfolio, label: "Portfolio", handle: "dev-umerfarooq.vercel.app", href: "https://dev-umerfarooq.vercel.app" },
    { kind: AuthorProfileKind.GitHub, label: "GitHub", handle: "umerfarooq8743", href: "https://github.com/umerfarooq8743" },
    { kind: AuthorProfileKind.LinkedIn, label: "LinkedIn", handle: "umerfarooq-dev", href: "https://www.linkedin.com/in/umerfarooq-dev" },
  ],
} as const satisfies Author;

/** The profile of the given kind. Throws if it is missing, so a broken config fails the build, not the page. */
export function getAuthorProfile(kind: AuthorProfileKind): AuthorProfile {
  const profile = author.profiles.find((p) => p.kind === kind);
  if (!profile) throw new Error(`Author profile "${kind}" is not configured in src/config/author.ts.`);
  return profile;
}

/** The author's own site is marked rel="author"; the networks keep the referrer private. */
export function authorLinkRel(kind: AuthorProfileKind): string {
  return kind === AuthorProfileKind.Portfolio ? "author noopener" : "noopener noreferrer";
}

/** Accessible name for an icon-only profile link. */
export function authorLinkLabel(profile: AuthorProfile): string {
  const target = profile.kind === AuthorProfileKind.Portfolio ? `${author.name}’s portfolio` : `${author.name} on ${profile.label}`;
  return `${target} (opens in a new tab)`;
}

/** "Manifest ERP is designed and built end to end by Umer Farooq, a full-stack software engineer who …" */
export function authorCreditSentence(subject: string, { plural = false }: { plural?: boolean } = {}): string {
  const verb = plural ? "are" : "is";
  return `${subject.trim()} ${verb} designed and built end to end by ${author.name}, a ${author.role.toLowerCase()} who ${author.focus}.`;
}

/** Next.js metadata fields. The publisher stays the product; the author is credited as author and creator. */
export function authorMetadata(): Required<Pick<Metadata, "authors" | "creator">> {
  return {
    authors: [{ name: author.name, url: getAuthorProfile(AuthorProfileKind.Portfolio).href }],
    creator: author.name,
  };
}

/** schema.org Person node. Reference it elsewhere with `{ "@id": authorPersonJsonLd()["@id"] }`. */
export function authorPersonJsonLd() {
  const portfolio = getAuthorProfile(AuthorProfileKind.Portfolio).href;
  return {
    "@type": "Person",
    "@id": `${portfolio}/#person`,
    name: author.name,
    jobTitle: author.role,
    url: portfolio,
    sameAs: author.profiles.filter((p) => p.kind !== AuthorProfileKind.Portfolio).map((p) => p.href),
  } as const;
}

/** Plain-text body of /humans.txt (https://humanstxt.org). */
export function buildHumansTxt({ site, stack }: { site: string; stack: readonly string[] }): string {
  const team = [`Designer & developer: ${author.name}`, `Role: ${author.role}`, ...author.profiles.map((p) => `${p.label}: ${p.href}`)];
  const about = [`Site: ${site}`, `Built with: ${stack.join(", ")}`];
  return ["/* TEAM */", ...team, "", "/* SITE */", ...about, ""].join("\n");
}
