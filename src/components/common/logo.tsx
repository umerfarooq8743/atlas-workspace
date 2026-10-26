import Link from "next/link";
import { cn } from "@/lib/utils";

/** Atlas mark: a meridian globe with an amber waypoint. */
export function LogoMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 32" aria-hidden className={cn("size-7", className)}>
      <rect width="32" height="32" rx="9" fill="var(--primary)" />
      <circle cx="16" cy="16" r="9" fill="none" stroke="var(--primary-foreground)" strokeWidth="1.6" opacity="0.95" />
      <ellipse cx="16" cy="16" rx="4.2" ry="9" fill="none" stroke="var(--primary-foreground)" strokeWidth="1.4" opacity="0.7" />
      <path d="M7.4 13h17.2M7.4 19h17.2" stroke="var(--primary-foreground)" strokeWidth="1.2" opacity="0.55" />
      <circle cx="22.6" cy="9.6" r="3" fill="var(--highlight)" stroke="var(--primary)" strokeWidth="1.4" />
    </svg>
  );
}

export function Logo({ className, compact = false, href = "/" }: { className?: string; compact?: boolean; href?: string }) {
  return (
    <Link href={href} className={cn("group inline-flex items-center gap-2.5 rounded-md", className)} aria-label="Atlas Workspace home">
      <LogoMark className="transition-transform duration-300 group-hover:rotate-[-8deg]" />
      {!compact && (
        <span className="flex items-baseline gap-1 text-[15px] font-semibold tracking-tight">
          Atlas
          <span className="font-display text-[17px] font-normal italic text-muted-foreground">Workspace</span>
        </span>
      )}
    </Link>
  );
}
