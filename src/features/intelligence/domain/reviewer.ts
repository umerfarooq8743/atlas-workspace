import { analyzeResume } from "@/features/resume/services/quality";
import { docToText, type PMNode } from "@/features/writer/domain/content";
import {
  profileColumn,
  duplicateGroups,
  surplusRows,
} from "@/features/data/domain/profile";
import { reviewOutliers } from "@/features/data/domain/exploration";
import { suggestCharts, headlineStats } from "@/features/data/domain/insights";
import {
  Engine,
  unsupportedFunctions,
} from "@/features/sheets/domain/formula/evaluate";
import { isError } from "@/features/sheets/domain/values";
import type { Workbook } from "@/features/sheets/domain/model";
import { addressName } from "@/features/sheets/domain/address";
import type { SourceTable } from "@/features/data/domain/types";
import {
  repositories,
  recordRef,
  type WorkspaceDocument,
} from "../services/records";
import type { Finding, Review } from "../schemas/state";
import { fingerprint, normalizeText, tokenize } from "./similarity";

export const REVIEW_LIMITS = {
  text: 200000,
  rows: 10000,
  columns: 50,
  cells: 10000,
  findings: 300,
};

export function datasetTable(
  doc: Extract<WorkspaceDocument, { kind: "dataset" }>,
): SourceTable {
  return {
    sheetName: doc.source.sheet,
    headerRow: 0,
    skippedRows: 0,
    columns: doc.columns.map((c, index) => ({
      id: c.id,
      index,
      label: c.name,
      originalHeader: c.originalHeader,
    })),
    rows: doc.rows,
  };
}

export function reviewDocument(
  raw: unknown,
  kind: WorkspaceDocument["kind"],
  now: number,
): Review {
  const parsed = repositories[kind].validate(raw);
  if (!parsed.ok || !parsed.value)
    throw new Error(parsed.reason ?? "Record could not be validated.");
  const doc = parsed.value as WorkspaceDocument;
  const record = recordRef(doc);
  const fp = fingerprint(JSON.stringify(doc));
  const findings: Finding[] = [],
    notChecked: string[] = [];
  const metrics: Review["metrics"] = {};
  const add = (
    rule: string,
    title: string,
    evidence: string,
    recommendation: string,
    severity: Finding["severity"] = "warning",
    certainty = "Directly counted from inspected content.",
  ) => {
    if (findings.length < REVIEW_LIMITS.findings)
      findings.push({
        id: `${kind}:${doc.id}:${rule}`,
        rule,
        version: 1,
        title,
        description: title,
        severity,
        record,
        evidence: evidence.slice(0, 800),
        reason: `Rule ${rule} v1`,
        recommendation,
        certainty,
        fingerprint: fp,
      });
  };
  let text = "",
    structuredContent = "";
  if (doc.kind === "resume") {
    const report = analyzeResume(doc);
    metrics["Resume completeness heuristic"] = report.score;
    report.issues.forEach((issue) =>
      add(
        `resume-${issue.id}`,
        issue.message,
        [
          issue.sectionId && `Section ${issue.sectionId}`,
          issue.entryId && `Entry ${issue.entryId}`,
          issue.message,
        ]
          .filter(Boolean)
          .join(" · "),
        "Open the resume editor and review this field.",
        issue.severity === "error"
          ? "error"
          : issue.severity === "warning"
            ? "warning"
            : "info",
        "Existing resume quality rule; editorial guidance, not an ATS or hiring prediction.",
      ),
    );
    report.completeness
      .filter((c) => !c.done)
      .forEach((c) =>
        add(
          `resume-completeness-${c.label}`,
          `${c.label} needs attention`,
          `Existing completeness check: ${c.label} is incomplete.`,
          `Complete ${c.label.toLowerCase()} in the resume editor.`,
        ),
      );
    text = [
      Object.values(doc.profile)
        .filter((v) => typeof v === "string" && !v.startsWith("data:"))
        .join(" "),
      ...doc.sections
        .filter((s) => s.visible)
        .map((s) =>
          [
            s.title,
            s.content,
            ...s.items
              .filter((i) => i.visible)
              .map((i) =>
                [
                  i.title,
                  i.subtitle,
                  i.field,
                  i.location,
                  i.startDate,
                  i.endDate,
                  String(i.current),
                  i.url,
                  i.description,
                  ...i.bullets,
                  ...i.tags,
                ].join(" "),
              ),
          ].join("\n"),
        ),
    ].join("\n");
    notChecked.push(
      "ATS compatibility and job success are not predicted. Score = rounded completed checks / 6 × 100, minus 12 per error and 5 per warning, clamped to 0–100.",
    );
  } else if (
    doc.kind === "note" ||
    doc.kind === "snippet" ||
    doc.kind === "document"
  ) {
    text =
      doc.kind === "document"
        ? docToText(doc.content)
        : doc.kind === "note"
          ? doc.content
          : `${doc.input}\n${doc.secondary}`;
    if (
      (doc.kind === "note" && doc.format === "code") ||
      doc.kind === "snippet"
    ) {
      structuredContent =
        doc.kind === "snippet"
          ? JSON.stringify({
              input: doc.input,
              secondary: doc.secondary,
              tool: doc.toolSlug,
            })
          : JSON.stringify({ content: text, format: "code" });
      notChecked.push("Prose rules skipped for code and tool snippets.");
    } else {
      const inspected = text.slice(0, REVIEW_LIMITS.text);
      const repeatedWords = inspected.match(/\b([\p{L}]+)\s+\1\b/giu) ?? [];
      if (repeatedWords.length)
        add(
          "repeated-words",
          "Consecutive repeated words",
          `${repeatedWords.length} occurrences; examples: ${repeatedWords.slice(0, 3).join(", ")}`,
          "Review each repeated word in the editor; intentional repetition may be valid.",
        );
      const spaces = inspected.match(/[ \t]{3,}/g) ?? [];
      if (spaces.length)
        add(
          "whitespace",
          "Excessive whitespace",
          `${spaces.length} runs of at least 3 spaces or tabs.`,
          "Review spacing in the editor; indentation may be intentional.",
          "info",
        );
      const paragraphs = inspected
        .split(/\n\s*\n/)
        .map(normalizeText)
        .filter((p) => p.length >= 40);
      const extra = paragraphs.length - new Set(paragraphs).size;
      if (extra)
        add(
          "paragraphs",
          "Repeated paragraphs",
          `${extra} repeated normalized paragraphs of at least 40 characters.`,
          "Compare repeated sections before removing anything.",
        );
      if (doc.kind === "document") {
        const headings: number[] = [];
        const walk = (node: PMNode) => {
          if (node.type === "heading") {
            headings.push(Number(node.attrs?.level ?? 1));
            if (!docToText(node).trim())
              add(
                `empty-heading-${headings.length}`,
                "Empty heading",
                `Heading ${headings.length} has no text.`,
                "Name or remove the empty heading in Writer.",
              );
          }
          node.content?.forEach(walk);
        };
        walk(doc.content);
        if (headings.some((h, i) => i > 0 && h > headings[i - 1] + 1))
          add(
            "heading-levels",
            "Heading levels skip a level",
            `Heading sequence: ${headings.slice(0, 30).join(", ")}.`,
            "Use a consistent heading hierarchy.",
            "info",
          );
        if (text.trim().split(/\s+/).length > 300 && !headings.length)
          add(
            "no-headings",
            "Long document has no headings",
            "More than 300 words with no structured headings.",
            "Add headings to make navigation easier.",
            "info",
          );
      }
      notChecked.push(
        "General grammar, spelling and document-specific required sections: not checked; no offline language dictionary or selected document template exists.",
      );
    }
  } else if (doc.kind === "banner") {
    text = doc.elements
      .filter((e) => !e.hidden && e.type === "text")
      .map((e) => (e.type === "text" ? e.text : ""))
      .join("\n");
    structuredContent = JSON.stringify({
      width: doc.width,
      height: doc.height,
      background: doc.background,
      elements: doc.elements.map((element) => {
        const copy: Partial<typeof element> = { ...element };
        delete copy.id;
        return copy;
      }),
    });
    if (!doc.elements.some((e) => !e.hidden))
      add(
        "empty-banner",
        "No visible banner layers",
        `${doc.elements.length} layers; none visible.`,
        "Add or show a layer in Banner Studio.",
      );
    notChecked.push(
      "Image content, visual similarity, contrast and OCR: not checked. Banner matching compares layer structure and asset references only.",
    );
  } else if (doc.kind === "dataset") {
    const fullTable = datasetTable(doc);
    const table = {
      ...fullTable,
      rows: doc.rows.slice(0, REVIEW_LIMITS.rows),
      columns: fullTable.columns.slice(0, REVIEW_LIMITS.columns),
    };
    const profiles = table.columns.map((c, i) =>
      profileColumn(table, c, { type: doc.columns[i].type }),
    );
    metrics["Rows inspected"] = table.rows.length;
    metrics["Total rows"] = doc.rows.length;
    profiles.forEach((p) => {
      if (p.missing)
        add(
          `missing-${p.id}`,
          `${p.label}: missing values`,
          `${p.missing} of ${table.rows.length} inspected rows are blank.`,
          "Review missing cells in Data Import; choose a required field policy deliberately.",
        );
      if (p.invalid)
        add(
          `invalid-${p.id}`,
          `${p.label}: invalid values`,
          `${p.invalid} values do not match the saved column type.`,
          "Review type and date order before changing data.",
          "error",
        );
      if (p.nonEmpty > 1 && p.distinct === 1)
        add(
          `constant-${p.id}`,
          `${p.label}: constant column`,
          `All ${p.nonEmpty} populated inspected values are identical.`,
          "Exclude from analysis if this field has no grouping value.",
          "info",
        );
      if (p.inferredType === "mixed")
        add(
          `mixed-${p.id}`,
          `${p.label}: mixed formats`,
          p.warnings.join(" "),
          "Review the column type and source formats.",
        );
      if (p.role === "id")
        add(
          `identifier-${p.id}`,
          `${p.label}: potential identifier`,
          "Header and type matched the existing identifier heuristic.",
          "Keep as text when leading zeros matter; exclude from numeric analysis.",
          "info",
          "Header-based heuristic; review the assigned role.",
        );
    });
    const duplicates = surplusRows(
      duplicateGroups(
        table.rows,
        doc.columns.map((_, i) => i),
        true,
      ),
    );
    if (duplicates)
      add(
        "duplicate-rows",
        "Repeated dataset records",
        `${duplicates} surplus records in the first ${table.rows.length} rows (case-sensitive normalized-value comparison).`,
        "Preview Clean My Dataset and approve a new cleaned copy.",
      );
    const outliers = reviewOutliers(doc.columns, table.rows);
    outliers.columns.forEach((c) =>
      add(
        `outlier-${c.id}`,
        `${c.name}: unusual numeric values`,
        `${c.count} values outside IQR fences; examples: ${c.samples.map((v) => `row ${v.row}: ${v.value}`).join(", ")}`,
        "Review values in context. Unusual does not mean incorrect.",
        "info",
        "IQR heuristic on inspected rows; excludes identifiers and needs 8 finite numbers.",
      ),
    );
    const suggestions = suggestCharts(doc.columns, table.rows);
    for (const stat of headlineStats(
      doc.columns,
      table.rows,
      suggestions.assessments,
    ))
      metrics[stat.label] = stat.value;
    metrics["Suggested charts"] = suggestions.charts
      .map((c) => c.title)
      .join("; ");
    structuredContent = JSON.stringify({
      columns: doc.columns,
      rows: doc.rows,
    });
    if (
      doc.rows.length > REVIEW_LIMITS.rows ||
      doc.columns.length > REVIEW_LIMITS.columns
    )
      notChecked.push(
        `Profile limited to first ${REVIEW_LIMITS.rows} rows and ${REVIEW_LIMITS.columns} columns; later values not profiled. Row duplicate check compares all saved columns.`,
      );
    notChecked.push(
      "Duplicate column names: validated by existing dataset schema. Chart statistics describe inspected rows only; no causal or predictive claims.",
    );
  } else if (doc.kind === "workbook") {
    const engine = new Engine(doc.workbook);
    let count = 0,
      formulas = 0,
      errors = 0,
      cached = 0;
    for (const [si, sheet] of (doc.workbook as Workbook).sheets.entries()) {
      const rowSignatures = new Set<string>();
      let duplicates = 0;
      for (const [rk, row] of Object.entries(sheet.cells)) {
        const populated = Object.entries(row).filter(
          ([, cell]) => cell.v !== undefined || cell.f !== undefined,
        );
        if (!populated.length) continue;
        const signature = JSON.stringify(
          populated.sort(([a], [b]) => Number(a) - Number(b)),
        );
        if (rowSignatures.has(signature)) duplicates++;
        else rowSignatures.add(signature);
        for (const [ck, cell] of populated) {
          if (count++ >= REVIEW_LIMITS.cells) break;
          if (cell.f !== undefined) {
            formulas++;
            if (unsupportedFunctions(cell.f).length) {
              cached++;
              continue;
            }
            const value = engine.value(si, Number(rk), Number(ck));
            if (isError(value)) {
              errors++;
              add(
                `formula-${si}-${rk}-${ck}`,
                `Formula error in ${sheet.name}`,
                `${addressName({ row: Number(rk), col: Number(ck) })}: ${value.error} ${value.message ?? ""}`,
                "Open Sheets and inspect the formula and its references.",
                "error",
              );
            }
          }
        }
        if (count >= REVIEW_LIMITS.cells) break;
      }
      if (duplicates)
        add(
          `sheet-duplicates-${si}`,
          `${sheet.name}: repeated populated rows`,
          `${duplicates} repeated rows with identical sparse values/formulas/styles.`,
          "Review whether these records are intentionally repeated.",
        );
      if (count >= REVIEW_LIMITS.cells) break;
    }
    metrics["Cells inspected"] = Math.min(count, REVIEW_LIMITS.cells);
    metrics["Formulas inspected"] = formulas;
    metrics["Formula errors"] = errors;
    if (cached)
      notChecked.push(
        `${cached} unsupported imported formulas not recalculated; cached values are not proof of correctness.`,
      );
    notChecked.push(
      `At most ${REVIEW_LIMITS.cells} populated cells checked. Missing values, suspicious totals, dates and statistical distributions: not checked without a selected table/header range.`,
    );
    structuredContent = JSON.stringify(doc.workbook);
  }
  if (["note", "document", "snippet"].includes(doc.kind)) {
    const words = tokenize(text).length;
    metrics["Words"] = words;
    if (!text.trim())
      add(
        "empty",
        "Document has no text",
        "No non-whitespace text content found.",
        "Open the document and add content, or review it for cleanup.",
        "info",
      );
    else if (words < 15)
      add(
        "short",
        "Very little text content",
        `${words} words; threshold is 15. Short content can be intentional.`,
        "Review whether the document is complete.",
        "info",
        "Length heuristic only; short content is not necessarily incomplete.",
      );
  }
  if (now - doc.updatedAt > 365 * 86400000)
    add(
      "old",
      "Not edited for over a year",
      `Last saved ${new Date(doc.updatedAt).toISOString()}.`,
      "Check whether the contents are still current.",
      "info",
      "Stored modification date only; does not measure usage or content validity.",
    );
  if (record.bytes > 5 * 1024 * 1024)
    add(
      "large",
      "Large saved record",
      `Approximately ${record.bytes.toLocaleString()} serialized UTF-16 bytes, including embedded content.`,
      "Export a backup and inspect large embedded assets.",
      "info",
    );
  if (text.length > REVIEW_LIMITS.text)
    notChecked.push(
      `Text rules and similarity limited to first ${REVIEW_LIMITS.text} characters; full-content duplicate equality not claimed.`,
    );
  notChecked.push(
    "Document usage/last-opened activity: not checked; no usage metadata exists.",
  );
  // Never claim exact duplicate equality for content truncated by the review budget.
  const normalized = structuredContent
    ? structuredContent.length <= REVIEW_LIMITS.text
      ? structuredContent
      : ""
    : normalizeText(text.length <= REVIEW_LIMITS.text ? text : "");
  if (structuredContent.length > REVIEW_LIMITS.text)
    notChecked.push(
      "Full-content duplicate matching skipped because structured content exceeds the comparison budget.",
    );
  return {
    record,
    fingerprint: fp,
    findings,
    notChecked,
    metrics,
    normalized,
    tokens: structuredContent
      ? []
      : [...new Set(tokenize(text.slice(0, REVIEW_LIMITS.text)))].slice(
          0,
          2000,
        ),
  };
}
