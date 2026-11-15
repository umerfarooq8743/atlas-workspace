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
  "zip-archive": dynamic(() => import("@/features/files/components/file-tools").then((module) => module.ZipArchiveTool), { loading }),
  "batch-file-renamer": dynamic(() => import("@/features/files/components/file-tools").then((module) => module.BatchRenamerTool), { loading }),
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
  "password-generator": dynamic(() => import("./custom/password-generator"), { loading }),
  "id-generator": dynamic(() => import("./custom/id-generator"), { loading }),
  "cron-helper": dynamic(() => import("./custom/cron-helper"), { loading }),
  "semver-compare": dynamic(() => import("./custom/semver-compare"), { loading }),
  "url-parser": dynamic(() => import("./custom/url-parser"), { loading }),
  "http-headers": dynamic(() => import("./custom/http-headers"), { loading }),
  "env-parser": dynamic(() => import("./custom/env-parser"), { loading }),
  "gitignore-generator": dynamic(() => import("./custom/gitignore-generator"), { loading }),
  "svg-optimizer": dynamic(() => import("./custom/svg-optimizer"), { loading }),
  "csv-viewer": dynamic(() => import("./custom/csv-viewer"), { loading }),
  "pdf-merge": dynamic(() => import("./custom/pdf-tools").then((m) => m.PdfMergeTool), { loading }),
  "pdf-split": dynamic(() => import("./custom/pdf-tools").then((m) => m.PdfSplitTool), { loading }),
  "pdf-rotate": dynamic(() => import("./custom/pdf-tools").then((m) => m.PdfRotateTool), { loading }),
  "pdf-page-numbers": dynamic(() => import("./custom/pdf-tools").then((m) => m.PdfPageNumbersTool), { loading }),
  "pdf-watermark": dynamic(() => import("./custom/pdf-tools").then((m) => m.PdfWatermarkTool), { loading }),
  "image-to-pdf": dynamic(() => import("./custom/pdf-tools").then((m) => m.ImageToPdfTool), { loading }),
  "pdf-metadata": dynamic(() => import("./custom/pdf-tools").then((m) => m.PdfMetadataTool), { loading }),
  "text-to-pdf": dynamic(() => import("./custom/pdf-tools").then((m) => m.TextToPdfTool), { loading }),
  "image-compressor": dynamic(() => import("./custom/image-tools").then((m) => m.ImageCompressorTool), { loading }),
  "image-cropper": dynamic(() => import("./custom/image-tools").then((m) => m.ImageCropperTool), { loading }),
  "favicon-generator": dynamic(() => import("./custom/image-tools").then((m) => m.FaviconGeneratorTool), { loading }),
  "svg-to-png": dynamic(() => import("./custom/image-tools").then((m) => m.SvgToPngTool), { loading }),
  "social-image-sizes": dynamic(() => import("./custom/image-tools").then((m) => m.SocialSizesTool), { loading }),
  "percentage-calculator": dynamic(() => import("./custom/productivity-tools").then((m) => m.PercentageCalculatorTool), { loading }),
  "discount-calculator": dynamic(() => import("./custom/productivity-tools").then((m) => m.DiscountCalculatorTool), { loading }),
  "tip-calculator": dynamic(() => import("./custom/productivity-tools").then((m) => m.TipSplitTool), { loading }),
  "loan-calculator": dynamic(() => import("./custom/productivity-tools").then((m) => m.LoanCalculatorTool), { loading }),
  "date-calculator": dynamic(() => import("./custom/productivity-tools").then((m) => m.DateCalculatorTool), { loading }),
  "unit-converter": dynamic(() => import("./custom/productivity-tools").then((m) => m.UnitConverterTool), { loading }),
  "data-size-converter": dynamic(() => import("./custom/productivity-tools").then((m) => m.DataSizeConverterTool), { loading }),
  "world-clock": dynamic(() => import("./custom/productivity-tools").then((m) => m.WorldClockTool), { loading }),
  "pomodoro-timer": dynamic(() => import("./custom/productivity-tools").then((m) => m.PomodoroTool), { loading }),
  "stopwatch-timer": dynamic(() => import("./custom/productivity-tools").then((m) => m.StopwatchTimerTool), { loading }),
  "random-picker": dynamic(() => import("./custom/productivity-tools").then((m) => m.RandomPickerTool), { loading }),
  "pdf-to-docx": dynamic(() => import("@/features/convert/components/convert-tools").then((m) => m.PdfToDocxTool), { loading }),
  "docx-to-pdf": dynamic(() => import("@/features/convert/components/convert-tools").then((m) => m.DocxToPdfTool), { loading }),
  "docx-to-text": dynamic(() => import("@/features/convert/components/convert-tools").then((m) => m.DocxToTextTool), { loading }),
  "txt-to-docx": dynamic(() => import("@/features/convert/components/convert-tools").then((m) => m.TxtToDocxTool), { loading }),
  "xlsx-to-csv": dynamic(() => import("@/features/convert/components/convert-tools").then((m) => m.XlsxToCsvTool), { loading }),
  "csv-to-xlsx": dynamic(() => import("@/features/convert/components/convert-tools").then((m) => m.CsvToXlsxTool), { loading }),
  "spreadsheet-to-pdf": dynamic(() => import("@/features/convert/components/convert-tools").then((m) => m.SpreadsheetToPdfTool), { loading }),
  "pdf-table-extractor": dynamic(() => import("@/features/convert/components/convert-tools").then((m) => m.PdfTableExtractorTool), { loading }),
  "pdf-optimize": dynamic(() => import("@/features/convert/components/convert-tools").then((m) => m.PdfOptimizeTool), { loading }),
  "file-inspector": dynamic(() => import("@/features/convert/components/convert-tools").then((m) => m.FileInspectorTool), { loading }),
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
