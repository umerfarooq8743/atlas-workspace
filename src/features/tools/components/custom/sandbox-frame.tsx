"use client";

import { useMemo } from "react";
import { cn } from "@/lib/utils";

/**
 * Renders untrusted HTML in an isolated iframe.
 * - `sandbox=""` (no allow-scripts, no allow-same-origin): scripts never run
 *   and the frame cannot touch this app's storage or DOM.
 * - A CSP meta tag blocks network requests unless remote assets are allowed,
 *   so previews don't leak your IP to third-party servers by default.
 */
export function SandboxFrame({ html, css = "", allowRemote = false, title, className, background = "#ffffff" }: { html: string; css?: string; allowRemote?: boolean; title: string; className?: string; background?: string }) {
  const srcDoc = useMemo(() => {
    const remote = allowRemote ? " https: http:" : "";
    const csp = `default-src 'none'; img-src data: blob:${remote}; style-src 'unsafe-inline'${remote}; font-src data:${remote}; media-src data:${remote}`;
    return `<!doctype html><html><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="${csp}"><meta name="viewport" content="width=device-width, initial-scale=1"><style>html,body{margin:0;padding:16px;background:${background};color:#111;font-family:system-ui,sans-serif}${css.replace(/<\/style/gi, "<\\/style")}</style></head><body>${html}</body></html>`;
  }, [html, css, allowRemote, background]);

  return <iframe title={title} sandbox="" srcDoc={srcDoc} referrerPolicy="no-referrer" className={cn("h-full w-full border-0 bg-white", className)} />;
}
