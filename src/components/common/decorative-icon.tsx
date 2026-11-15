import type { LucideIcon } from "lucide-react";

/** Keep decoration out of layout even while page styles load or refresh. */
export function DecorativeIcon({ icon: Icon, align = "bottom" }: { icon: LucideIcon; align?: "top" | "bottom" }) {
  return (
    <span
      aria-hidden="true"
      data-decorative-icon
      style={{
        position: "absolute",
        right: -12,
        ...(align === "top" ? { top: 14 } : { bottom: -12 }),
        width: 96,
        height: 96,
        opacity: 0.055,
        color: "var(--tone, var(--primary))",
        transform: "rotate(-12deg)",
        pointerEvents: "none",
      }}
    >
      <Icon size={96} strokeWidth={0.9} focusable="false" style={{ display: "block", width: "100%", height: "100%" }} />
    </span>
  );
}
