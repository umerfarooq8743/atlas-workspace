import type { NextConfig } from "next";

/**
 * Atlas Workspace is a fully client-side, local-first application.
 *
 * `output: "export"` produces a static site in `out/`. This is a deliberate
 * architectural guard: static exports cannot contain API routes, server
 * actions or server-side persistence, so user documents can only ever be
 * processed and stored in the browser.
 */
const nextConfig: NextConfig = {
  // Keep project documentation in the two canonical files requested by the owner.
  agentRules: false,
  output: "export",
  trailingSlash: true,
  images: { unoptimized: true },
  poweredByHeader: false,
  reactStrictMode: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
