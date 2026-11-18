import type { ReviewableKind as DocumentKind } from "../schemas/state";
import type { RecordRef } from "../schemas/state";
import { normalizeText, tokenize } from "./similarity";

export const SYNONYMS: Record<string, string> = {
  cv: "resume",
  resumes: "resume",
  cvs: "resume",
  datasets: "dataset",
  spreadsheet: "workbook",
  spreadsheets: "workbook",
  workbooks: "workbook",
  docs: "document",
  documents: "document",
  notes: "note",
  banners: "banner",
  duplicates: "duplicate",
  duplicated: "duplicate",
  repeated: "duplicate",
  analyse: "analyze",
  inspect: "review",
  check: "review",
  audit: "review",
  biggest: "largest",
  newest: "latest",
  lately: "recent",
  recently: "recent",
  incomplete: "missing",
};
export const COMMANDS = [
  {
    id: "duplicates",
    label: "Find duplicate documents",
    phrases: ["find duplicate documents", "find similar documents"],
    required: [],
    optional: ["kind"],
    approval: false,
    risk: "read-only",
  },
  {
    id: "review",
    label: "Check my resume",
    phrases: [
      "check my resume",
      "analyze my latest dataset",
      "find missing values in my spreadsheet",
      "help me improve my resume",
    ],
    required: ["record"],
    optional: ["kind", "latest"],
    approval: false,
    risk: "read-only",
  },
  {
    id: "largest",
    label: "Show my largest documents",
    phrases: ["show my largest documents"],
    required: [],
    optional: ["kind"],
    approval: false,
    risk: "read-only",
  },
  {
    id: "recent",
    label: "Show documents created recently",
    phrases: ["show documents created recently"],
    required: [],
    optional: ["kind"],
    approval: false,
    risk: "read-only",
  },
  {
    id: "list",
    label: "Find all my resumes",
    phrases: ["find all my resumes", "show my notes"],
    required: [],
    optional: ["kind"],
    approval: false,
    risk: "read-only",
  },
  {
    id: "clean",
    label: "Clean duplicate records in my dataset",
    phrases: ["clean duplicate records in my dataset"],
    required: ["record"],
    optional: ["latest"],
    approval: true,
    risk: "create-copy",
  },
  {
    id: "report",
    label: "Generate a summary report for my dataset",
    phrases: ["generate a summary report for my dataset"],
    required: ["record"],
    optional: ["latest"],
    approval: false,
    risk: "read-only",
  },
  {
    id: "organize",
    label: "Organize my workspace",
    phrases: ["organize my workspace"],
    required: [],
    optional: [],
    approval: true,
    risk: "create-copy",
  },
  {
    id: "incomplete",
    label: "Find incomplete documents",
    phrases: [
      "find incomplete documents",
      "find documents with missing information",
    ],
    required: [],
    optional: ["kind"],
    approval: false,
    risk: "read-only",
  },
  {
    id: "chart",
    label: "Create a chart from my dataset",
    phrases: ["create a chart from my dataset"],
    required: ["record"],
    optional: ["latest"],
    approval: false,
    risk: "editor-handoff",
  },
] as const;
export type Intent = (typeof COMMANDS)[number]["id"];
export interface CommandPlan {
  intent: Intent | null;
  confidence: number;
  kind?: DocumentKind;
  record?: RecordRef;
  candidates: RecordRef[];
  clarification?: string;
  latest: boolean;
}

/** Finite patterns only. Recognition never executes user text. */
export function parseCommand(
  input: string,
  records: RecordRef[],
  context?: RecordRef,
): CommandPlan {
  const text = normalizeText(
    input.slice(0, 500).replace(/["“][^"”]+["”]/g, " "),
  );
  const tokens = tokenize(text).map((t) => SYNONYMS[t] ?? t);
  const has = (...words: string[]) => words.some((w) => tokens.includes(w));
  const base: CommandPlan = {
    intent: null,
    confidence: 0,
    candidates: [],
    latest: has("latest"),
  };
  if (!text || input.length > 500)
    return { ...base, clarification: "Enter a command of 1–500 characters." };
  if (has("not", "never", "don", "dont"))
    return {
      ...base,
      clarification:
        "I do not execute negated commands. Enter one positive supported action when you want to proceed.",
    };
  if (
    has("and", "then") &&
    [
      has("clean", "deduplicate"),
      has("organize", "organise"),
      has("report"),
      has("largest"),
      has("recent"),
    ].filter(Boolean).length > 1
  )
    return { ...base, clarification: "Please run one action at a time." };
  if (has("compare"))
    return {
      ...base,
      clarification:
        "Dataset-to-dataset comparison is not supported. I can review a dataset, find duplicates or export its summary report.",
    };
  const mentioned = (
    [
      "resume",
      "note",
      "banner",
      "snippet",
      "dataset",
      "workbook",
    ] as DocumentKind[]
  ).filter((k) => has(k));
  if (mentioned.length > 1)
    return { ...base, clarification: "Choose one document type per command." };
  let kind = mentioned[0];
  const intents: Intent[] = [];
  if (has("clean", "deduplicate", "dedupe")) {
    intents.push("clean");
    kind ??= "dataset";
  } else if (has("organize", "organise")) intents.push("organize");
  else if (
    has("report", "summary") &&
    has("generate", "create", "export", "report")
  )
    intents.push("report");
  else if (has("chart", "graph")) {
    intents.push("chart");
    kind ??= "dataset";
  } else if (has("duplicate", "similar")) intents.push("duplicates");
  else if (has("largest")) intents.push("largest");
  else if (has("recent")) intents.push("recent");
  else if (has("review", "analyze", "improve") || (has("missing") && kind))
    intents.push("review");
  else if (has("missing")) intents.push("incomplete");
  else if (kind && has("find", "show", "list", "all")) intents.push("list");
  if (!intents.length)
    return {
      ...base,
      clarification:
        "I understand predefined workspace commands. Try “Find duplicate documents”, “Check my resume”, “Show my largest documents” or “Clean my dataset”.",
    };
  const intent = intents[0];
  const plan: CommandPlan = { ...base, intent, confidence: 0.95, kind };
  if (["clean", "chart"].includes(intent) && kind !== "dataset")
    return {
      ...base,
      clarification:
        "This action supports saved datasets only. Use Spreadsheet Audit for a workbook.",
    };
  if (!["review", "clean", "report", "chart"].includes(intent)) return plan;
  const quoted = /["“]([^"”]+)["”]/.exec(input)?.[1];
  const byId = /\bid:([^\s]+)/i.exec(input)?.[1];
  let candidates = records.filter(
    (r) =>
      (!kind || r.kind === kind) &&
      (!quoted || normalizeText(r.title) === normalizeText(quoted)) &&
      (!byId || r.id === byId),
  );
  if (has("this", "it", "that") && context && !quoted && !byId)
    candidates = candidates.filter(
      (r) => r.id === context.id && r.kind === context.kind,
    );
  if (base.latest && candidates.length)
    candidates = candidates.filter(
      (r) => r.updatedAt === Math.max(...candidates.map((c) => c.updatedAt)),
    );
  plan.candidates = candidates;
  if (candidates.length === 1) plan.record = candidates[0];
  else
    plan.clarification = candidates.length
      ? `I found ${candidates.length} matching saved items. Choose the one to ${intent}.`
      : "No matching saved item found. Save a document first, or change the type, quoted title or id: value.";
  return plan;
}
