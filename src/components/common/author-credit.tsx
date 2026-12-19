import type { ReactElement } from "react";
import { ArrowUpRight, Globe } from "lucide-react";
import { APP_CONFIG } from "@/config/app-config";
import { AuthorProfileKind, author, authorCreditSentence, authorLinkLabel, authorLinkRel, getAuthorProfile } from "@/config/author";
import { cn } from "@/lib/utils";

/** Brand glyphs that lucide-react no longer ships. Decorative: links carry their own names. */
function GitHubIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false" className={className}>
      <path d="M12 .5a11.5 11.5 0 0 0-3.64 22.41c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.37-3.88-1.37-.53-1.33-1.29-1.69-1.29-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.71 1.26 3.37.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a10.9 10.9 0 0 1 5.77 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.8 1.19 1.83 1.19 3.09 0 4.42-2.7 5.39-5.26 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 12 .5Z" />
    </svg>
  );
}

function LinkedInIcon({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" focusable="false" className={className}>
      <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28ZM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13ZM7.12 20.45H3.56V9h3.56v11.45ZM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0Z" />
    </svg>
  );
}

function ProfileGlyph({ kind, className }: { kind: AuthorProfileKind; className?: string }): ReactElement {
  switch (kind) {
    case AuthorProfileKind.GitHub:
      return <GitHubIcon className={className} />;
    case AuthorProfileKind.LinkedIn:
      return <LinkedInIcon className={className} />;
    case AuthorProfileKind.Portfolio:
      return <Globe aria-hidden className={className} />;
  }
}

/** Compact credit for the marketing footer: name plus icon links. */
export function AuthorCredit({ className }: { className?: string }) {
  const portfolio = getAuthorProfile(AuthorProfileKind.Portfolio);
  return (
    <div className={cn("flex flex-wrap items-center gap-x-3 gap-y-2", className)}>
      <p>
        Designed &amp; engineered by{" "}
        <a href={portfolio.href} target="_blank" rel={authorLinkRel(portfolio.kind)} className="font-medium text-foreground/85 underline-offset-4 transition-colors hover:text-primary hover:underline">
          {author.name}
        </a>
      </p>
      <ul className="flex items-center gap-1" aria-label={`${author.name} online`}>
        {author.profiles.map((profile) => (
          <li key={profile.kind}>
            <a
              href={profile.href}
              target="_blank"
              rel={authorLinkRel(profile.kind)}
              aria-label={authorLinkLabel(profile)}
              title={profile.label}
              className="flex size-8 items-center justify-center rounded-md border border-border text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
            >
              <ProfileGlyph kind={profile.kind} className="size-3.5" />
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One-line credit for the workspace sidebar. Hidden when the sidebar is collapsed. */
export function AuthorSidebarCredit() {
  const portfolio = getAuthorProfile(AuthorProfileKind.Portfolio);
  return (
    <a
      href={portfolio.href}
      target="_blank"
      rel={authorLinkRel(portfolio.kind)}
      aria-label={authorLinkLabel(portfolio)}
      className="mt-2 flex items-center justify-between gap-2 rounded-lg px-3 py-1.5 text-[10px] text-nav-muted transition-colors hover:bg-nav-hover hover:text-nav-fg"
    >
      <span className="truncate">
        Built by <span className="font-semibold text-nav-fg">{author.name}</span>
      </span>
      <ArrowUpRight aria-hidden className="size-3 shrink-0" />
    </a>
  );
}

/** Full credit section for the home page. */
export function AuthorSpotlight() {
  return (
    <section aria-labelledby="built-by-title" className="mx-auto max-w-7xl px-4 pb-24 sm:px-6 lg:px-8">
      <div className="relative overflow-hidden rounded-3xl border border-border bg-surface/70 p-8 shadow-sm sm:p-10">
        <div aria-hidden className="pointer-events-none absolute -right-24 -top-24 size-72 rounded-full bg-primary/10 blur-3xl" />
        <div className="relative grid gap-10 lg:grid-cols-[1.25fr_1fr] lg:items-center lg:gap-14">
          <div>
            <p className="eyebrow eyebrow-line">Designed &amp; engineered by</p>
            <h2 id="built-by-title" className="mt-2 font-display text-4xl leading-[1.05] tracking-tight text-balance sm:text-5xl">
              {author.name}
            </h2>
            <p className="mt-3 text-sm font-semibold text-primary">{author.role}</p>
            <p className="mt-4 max-w-xl text-muted-foreground text-pretty">{authorCreditSentence(`${APP_CONFIG.name} — every tool, studio and template —`)}</p>
          </div>
          <ul className="grid gap-3 sm:grid-cols-3 lg:grid-cols-1">
            {author.profiles.map((profile) => (
              <li key={profile.kind}>
                <a
                  href={profile.href}
                  target="_blank"
                  rel={authorLinkRel(profile.kind)}
                  aria-label={authorLinkLabel(profile)}
                  className="group flex items-center gap-3.5 rounded-xl border border-border bg-background/60 px-4 py-3.5 transition-colors hover:border-primary/40"
                >
                  <span aria-hidden className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                    <ProfileGlyph kind={profile.kind} className="size-[1.1rem]" />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-foreground">{profile.label}</span>
                    <span className="block truncate text-xs text-muted-foreground">{profile.handle}</span>
                  </span>
                  <ArrowUpRight aria-hidden className="ml-auto size-4 shrink-0 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
