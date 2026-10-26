"use client";

import dynamic from "next/dynamic";
import type { ComponentType } from "react";
import { Skeleton } from "@/components/ui/display";
import { TRANSFORM_BY_SLUG } from "../registry/transform-definitions";
import { TransformTool } from "./transform-tool";

const loading = () => (
  <div className="space-y-4" aria-busy="true" aria-label="Loading tool">
    <Skeleton className="h-14" />
    <div className="grid gap-4 lg:grid-cols-2">
      <Skeleton className="h-96" />
      <Skeleton className="h-96" />
    </div>
  </div>
);

/* Each custom tool is code-split so a page only downloads what it needs. */
const CUSTOM_TOOLS: Record<string, ComponentType> = {
  "case-converter": dynamic(() => import("./custom/case-converter"), { loading }),
  "word-counter": dynamic(() => import("./custom/word-counter"), { loading }),
  "text-diff": dynamic(() => import("./custom/text-diff"), { loading }),
  "find-replace": dynamic(() => import("./custom/find-replace"), { loading }),
  "unicode-inspector": dynamic(() => import("./custom/unicode-inspector"), { loading }),
  "lorem-ipsum": dynamic(() => import("./custom/lorem-ipsum"), { loading }),
  "json-validator": dynamic(() => import("./custom/json-validator"), { loading }),
  "json-viewer": dynamic(() => import("./custom/json-viewer"), { loading }),
  "json-tree": dynamic(() => import("./custom/json-tree"), { loading }),
  "json-path": dynamic(() => import("./custom/json-path"), { loading }),
  "json-diff": dynamic(() => import("./custom/json-diff"), { loading }),
  "json-schema-validator": dynamic(() => import("./custom/json-schema-validator"), { loading }),
  "html-preview": dynamic(() => import("./custom/html-preview"), { loading }),
  "html-sanitizer": dynamic(() => import("./custom/html-sanitizer"), { loading }),
  "snippet-preview": dynamic(() => import("./custom/snippet-preview"), { loading }),
  "color-converter": dynamic(() => import("./custom/color-converter"), { loading }),
  "gradient-generator": dynamic(() => import("./custom/gradient-generator"), { loading }),
  "box-shadow-generator": dynamic(() => import("./custom/box-shadow-generator"), { loading }),
  "flex-grid-helper": dynamic(() => import("./custom/flex-grid-helper"), { loading }),
  "css-unit-converter": dynamic(() => import("./custom/css-unit-converter"), { loading }),
  base64: dynamic(() => import("./custom/base64"), { loading }),
  "jwt-decoder": dynamic(() => import("./custom/jwt-decoder"), { loading }),
  "uuid-generator": dynamic(() => import("./custom/uuid-generator"), { loading }),
  "hash-generator": dynamic(() => import("./custom/hash-generator"), { loading }),
  "timestamp-converter": dynamic(() => import("./custom/timestamp-converter"), { loading }),
  "datetime-converter": dynamic(() => import("./custom/datetime-converter"), { loading }),
  "regex-tester": dynamic(() => import("./custom/regex-tester"), { loading }),
  "markdown-preview": dynamic(() => import("./custom/markdown-preview"), { loading }),
  "qr-generator": dynamic(() => import("./custom/qr-generator"), { loading }),
  "image-converter": dynamic(() => import("./custom/image-converter"), { loading }),
  "image-resizer": dynamic(() => import("./custom/image-resizer"), { loading }),
  "image-to-base64": dynamic(() => import("./custom/image-to-base64"), { loading }),
  "palette-extractor": dynamic(() => import("./custom/palette-extractor"), { loading }),
};

export function hasToolImplementation(slug: string): boolean {
  return TRANSFORM_BY_SLUG.has(slug) || slug in CUSTOM_TOOLS;
}

export function ToolRenderer({ slug }: { slug: string }) {
  if (TRANSFORM_BY_SLUG.has(slug)) return <TransformTool slug={slug} />;
  const Custom = CUSTOM_TOOLS[slug];
  if (!Custom) return <p className="text-sm text-muted-foreground">This tool is not available.</p>;
  return <Custom />;
}

export const IMPLEMENTED_CUSTOM_TOOLS = Object.keys(CUSTOM_TOOLS);
