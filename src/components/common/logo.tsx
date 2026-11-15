import Link from "next/link";
import { APP_CONFIG } from "@/config/app-config";
import { cn } from "@/lib/utils";

/** A folded N ribbon and an amber spark: useful tools, brought together. */
export function LogoMark({ className }: { className?: string }) {
  return <span aria-hidden className={cn("inline-flex size-7 shrink-0 overflow-hidden rounded-[28%] bg-brand-gradient", className)}>
    <svg viewBox="0 0 32 32" className="size-full"><path d="M9 22V10l14 12V10" fill="none" stroke="white" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" /><path d="M9 25h14" fill="none" stroke="#c4b5fd" strokeWidth="1.8" strokeLinecap="round" /><path d="m24 5 3 3-3 3-3-3z" fill="#f5b83d" /></svg>
  </span>;
}

export function Logo({ className, compact = false, href = "/", tone = "default" }: { className?: string; compact?: boolean; href?: string; tone?: "default" | "nav" }) {
  return <Link href={href} className={cn("group inline-flex items-center gap-2.5 rounded-md", className)} aria-label={`${APP_CONFIG.name} home`}>
    <LogoMark className="transition-transform duration-300 group-hover:rotate-[-6deg]" />
    {!compact && <span className={cn("font-display text-[17px] font-extrabold tracking-[-0.04em]", tone === "nav" && "text-nav-fg")}>Tool<span className={tone === "nav" ? "text-nav-accent" : "text-primary"}>nest</span></span>}
  </Link>;
}
