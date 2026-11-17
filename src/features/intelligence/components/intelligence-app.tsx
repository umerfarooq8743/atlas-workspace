"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  BrainCircuit,
  Download,
  ScanLine,
  ShieldCheck,
  Sparkles,
  Workflow,
  MessageSquare,
  ArrowRight,
} from "lucide-react";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/display";
import { Input, NativeSelect } from "@/components/ui/input";
import { useConfirm } from "@/components/ui/confirm";
import { useStorageStatus } from "@/hooks/use-repository";
import { getStorage } from "@/lib/storage/database";
import { subscribeStorageChanges } from "@/lib/storage/events";
import { downloadText } from "@/lib/export/download";
import { createId } from "@/lib/id";
import { formatBytes } from "@/lib/utils";
import {
  emptyState,
  type IntelligenceState,
  type ScanRun,
  type RecordRef,
  type Review,
  type Finding,
} from "../schemas/state";
import { loadHistory, updateHistory } from "../repositories/history";
import { kinds, recordKey, recordHref } from "../services/records";
import {
  scanWorkspace,
  workerReview,
  clearReviewCache,
} from "../services/scanner";
import {
  readDocument,
  previewAction,
  executeAction,
  type ActionPreview,
} from "../services/actions";
import { COMMANDS, parseCommand, type CommandPlan } from "../domain/commands";
import { RECIPES, type RecipeId } from "../domain/recipes";

const panel =
  "rounded-2xl border border-border bg-surface p-4 shadow-xs sm:p-6";
const errorMessage = (e: unknown) =>
  e instanceof Error ? e.message : "Operation failed. Please retry.";
const saveReport = (value: unknown, name: string) =>
  downloadText(
    JSON.stringify(
      {
        format: "toolnest-intelligence-report",
        version: 1,
        generatedAt: new Date().toISOString(),
        privacy:
          "Computed locally without an LLM. Evidence may contain private content; share deliberately.",
        report: value,
      },
      null,
      2,
    ),
    name,
    "json",
  );

export function IntelligenceApp({
  mode = "overview",
}: {
  mode?: "overview" | "ask" | "automations";
}) {
  const params = useSearchParams();
  const confirm = useConfirm();
  const storage = useStorageStatus();
  const [history, setHistory] = useState<IntelligenceState>(emptyState);
  const [records, setRecords] = useState<RecordRef[]>([]);
  const [run, setRun] = useState<ScanRun | null>(null);
  const [review, setReview] = useState<Review | null>(null);
  const [busy, setBusy] = useState(false);
  const [cancellable, setCancellable] = useState(false);
  const [progress, setProgress] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [stale, setStale] = useState(false);
  const [kind, setKind] = useState("all");
  const [selected, setSelected] = useState<string[]>([]);
  const [severity, setSeverity] = useState("all");
  const [findingStatus, setFindingStatus] = useState("active");
  const [query, setQuery] = useState("");
  const [command, setCommand] = useState("");
  const [response, setResponseState] = useState("");
  const responseRef = useRef("");
  const setResponse = (message: string) => {
    responseRef.current = message;
    setResponseState(message);
  };
  const [plan, setPlan] = useState<CommandPlan | null>(null);
  const [context, setContext] = useState<RecordRef | undefined>();
  const [recipe, setRecipe] = useState<RecipeId | null>(null);
  const [recipeQuery, setRecipeQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [target, setTarget] = useState("");
  const [trim, setTrim] = useState(true),
    [duplicates, setDuplicates] = useState(true),
    [empty, setEmpty] = useState(true);
  const [preview, setPreview] = useState<ActionPreview | null>(null);
  const [output, setOutput] = useState<RecordRef | null>(null);
  const abort = useRef<AbortController | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    void loadHistory()
      .then((s) => {
        if (!mounted.current) return;
        setHistory(s);
        setRun(s.runs[0] ?? null);
      })
      .catch((e) => setError(errorMessage(e)));
    const unsubscribe = subscribeStorageChanges((change) => {
      if (change.store !== "intelligence") {
        setStale(true);
        setPreview(null);
      }
    });
    return () => {
      mounted.current = false;
      abort.current?.abort();
      unsubscribe();
    };
  }, []);

  const persist = async (
    change: (s: IntelligenceState) => IntelligenceState,
  ) => {
    const next = await updateHistory(change);
    if (mounted.current) setHistory(next);
  };
  const withTask = async (task: () => Promise<void>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      await task();
    } catch (e) {
      if (mounted.current) setError(errorMessage(e));
    } finally {
      if (mounted.current) {
        setBusy(false);
        setCancellable(false);
        setProgress("");
      }
    }
  };
  const scan = async (only?: string[]) => {
    setCancellable(true);
    const controller = new AbortController();
    abort.current = controller;
    setProgress("Opening local workspace…");
    const result = await scanWorkspace({
      kind: kind === "all" ? undefined : (kind as RecordRef["kind"]),
      selected: only,
      signal: controller.signal,
      onProgress: (n, title) => {
        if (mounted.current) setProgress(`${n} records processed · ${title}`);
      },
    });
    setCancellable(false);
    if (!mounted.current) return;
    setRun(result.run);
    setRecords(result.records);
    setStale(false);
    setReview(null);
    await persist((s) => ({
      ...s,
      runs: [result.run, ...s.runs].slice(0, 20),
    }));
    return result;
  };
  const reviewOne = async (record: RecordRef) => {
    setCancellable(true);
    abort.current = new AbortController();
    setProgress(`Reviewing ${record.title}…`);
    const doc = await readDocument(record);
    const result = await workerReview(
      doc,
      record.kind,
      Date.now(),
      abort.current.signal,
    );
    setCancellable(false);
    setReview(result);
    setContext(record);
    setPreview(null);
    setRecords((current) =>
      current.some((r) => recordKey(r) === recordKey(record))
        ? current
        : [...current, result.record],
    );
    return result;
  };
  // Contextual entry validates the actual ID before review. No automatic writes.
  useEffect(() => {
    const id = params.get("id"),
      type = params.get("kind");
    if (!id || !kinds.includes(type as RecordRef["kind"])) return;
    void withTask(async () => {
      const doc = await readDocument({ id, kind: type as RecordRef["kind"] });
      await reviewOne({
        id: doc.id,
        kind: doc.kind,
        title: doc.title,
        updatedAt: doc.updatedAt,
        createdAt: doc.createdAt,
        bytes: 0,
      });
    });
    // Query changes identify a new contextual review; task state is deliberately excluded.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params]);

  const recordDecision = (
    finding: Finding,
    status: "ignored" | "resolved" | null,
  ) =>
    void withTask(async () => {
      await persist((s) => {
        const decisions = { ...s.decisions };
        if (status)
          decisions[finding.id] = {
            fingerprint: finding.fingerprint,
            status,
            at: Date.now(),
          };
        else delete decisions[finding.id];
        return { ...s, decisions };
      });
    });
  const allFindings = review?.findings ?? run?.findings ?? [];
  const shown = allFindings.filter((f) => {
    const decision = history.decisions[f.id];
    const status =
      decision?.fingerprint === f.fingerprint ? decision.status : "active";
    return (
      (severity === "all" || f.severity === severity) &&
      (findingStatus === "all" || findingStatus === status) &&
      `${f.title} ${f.record.title} ${f.evidence}`
        .toLowerCase()
        .includes(query.toLowerCase())
    );
  });

  const handlePlan = async (
    p: CommandPlan,
    chosen?: RecordRef,
    available = records,
  ) => {
    const record = chosen ?? p.record;
    if (p.confidence < 0.8 || !p.intent) {
      setResponse(p.clarification ?? "Choose a supported command.");
      return;
    }
    if (p.clarification && !chosen) {
      setResponse(p.clarification);
      return;
    }
    if (p.intent === "organize") {
      setRecipe("organizer");
      setResponse(
        "Document Organizer is ready below. Choose an item to preview a renamed copy.",
      );
      return;
    }
    if (record) {
      if (p.intent === "clean") {
        setRecipe("clean-dataset");
        setTarget(recordKey(record));
        setResponse(
          `Choose cleaning rules for ${record.title}, then analyze and approve a separate copy.`,
        );
        return;
      }
      if (p.intent === "chart") {
        setResponse(
          `Open ${record.title} in Data Import to use its chart builder and calculated insights.`,
        );
        setContext(record);
        return;
      }
      const result = await reviewOne(record);
      setResponse(
        `${result.record.title}: ${result.findings.length} findings. Review the evidence below.${p.intent === "report" ? " Download review to keep the report and calculated metrics." : ""}`,
      );
      return;
    }
    const subset = available.filter((r) => !p.kind || r.kind === p.kind);
    if (p.intent === "largest") {
      const sorted = [...subset].sort((a, b) => b.bytes - a.bytes).slice(0, 10);
      setResponse(
        sorted.length
          ? sorted.map((r) => `${r.title}: ${formatBytes(r.bytes)}`).join("\n")
          : "No saved records in the scanned scope.",
      );
    } else if (p.intent === "recent") {
      const recent = subset.filter(
        (r) => r.createdAt >= Date.now() - 30 * 86400000,
      );
      setResponse(
        recent.length
          ? `Created in the last 30 days:\n${recent.map((r) => r.title).join("\n")}`
          : "No scanned documents created in the last 30 days.",
      );
    } else if (p.intent === "list")
      setResponse(
        subset.length
          ? subset.map((r) => `${r.title} (${r.kind})`).join("\n")
          : "No matching saved records in the scanned scope.",
      );
    else {
      const result = await scan();
      const filtered =
        result?.run.findings.filter((f) =>
          p.intent === "duplicates"
            ? ["duplicate-content", "similar-content"].includes(f.rule)
            : /empty|short|completeness|missing|summary|experience/.test(
                f.rule,
              ),
        ) ?? [];
      setQuery("");
      setReview(null);
      setResponse(
        `${filtered.length} ${p.intent === "duplicates" ? "matching-content or similarity" : "completeness"} findings in this scan. Full scan results and coverage appear below.`,
      );
    }
  };
  const ask = () =>
    void withTask(async () => {
      let available = records;
      if (!available.length || stale) {
        const result = await scan();
        if (result?.run.status === "cancelled") {
          setResponse(
            "Workspace analysis cancelled. No command action was executed.",
          );
          return;
        }
        available = result?.records ?? [];
      }
      const p = parseCommand(command, available, context);
      setPlan(p);
      await handlePlan(
        { ...p, candidates: p.candidates },
        undefined,
        available,
      );
      await persist((s) => ({
        ...s,
        conversations: [
          ...s.conversations,
          {
            id: createId("command"),
            at: Date.now(),
            command: command.slice(0, 500),
            response: responseRef.current.slice(0, 4000),
          },
        ].slice(-50),
      }));
    });

  const activeRecipe = RECIPES.find((r) => r.id === recipe);
  const targets = records.filter(
    (r) =>
      !activeRecipe ||
      activeRecipe.kind === "all" ||
      r.kind === activeRecipe.kind,
  );
  const analyzeRecipe = () =>
    void withTask(async () => {
      setPreview(null);
      setOutput(null);
      if (!activeRecipe) return;
      if (["workspace-cleanup", "completeness"].includes(activeRecipe.id)) {
        const result = await scan();
        if (result)
          await persist((s) => ({
            ...s,
            automations: [
              {
                id: createId("automation"),
                at: Date.now(),
                recipe: activeRecipe.id,
                status: result.run.status,
                summary: `${result.run.scanned} documents inspected; ${result.run.findings.length} findings. No content changed.`,
              },
              ...s.automations,
            ].slice(0, 50),
          }));
        setNotice(
          `${activeRecipe.name} ${result?.run.status ?? "stopped"}: ${result?.run.findings.length ?? 0} findings. No content changed.`,
        );
        return;
      }
      const record = targets.find((r) => recordKey(r) === target);
      if (!record)
        throw new Error("Scan the workspace, then choose a saved item.");
      const result = await reviewOne(record);
      if (activeRecipe.changes) {
        const planned = await previewAction({
          kind: record.kind,
          id: record.id,
          action:
            activeRecipe.id === "clean-dataset"
              ? "clean-copy"
              : "organize-copy",
          trim,
          duplicates,
          empty,
        });
        setPreview(planned);
        setNotice(
          "Analysis complete. Review the proposed changes before approval.",
        );
      } else {
        await persist((s) => ({
          ...s,
          automations: [
            {
              id: createId("automation"),
              at: Date.now(),
              recipe: activeRecipe.id,
              status: "completed" as const,
              summary: `${result.findings.length} findings; read-only report generated.`,
              source: result.record,
            },
            ...s.automations,
          ].slice(0, 50),
        }));
        setNotice(
          `${activeRecipe.name} complete. Review and download the report below.`,
        );
      }
    });
  const approve = () =>
    void withTask(async () => {
      if (!preview) return;
      const approved = await confirm({
        title: "Create this copy?",
        description: `${preview.changes.join(" ")} Original stays unchanged. Remove the new copy manually in My Documents if you no longer need it.`,
        confirmLabel: "Approve and create copy",
      });
      if (!approved) return;
      const completed = preview;
      let saved: RecordRef;
      try {
        saved = await executeAction(completed, true);
      } catch (e) {
        await persist((s) => ({
          ...s,
          automations: [
            {
              id: createId("automation"),
              at: Date.now(),
              recipe: recipe ?? "copy",
              status: "failed" as const,
              summary: errorMessage(e),
              source: completed.source,
            },
            ...s.automations,
          ].slice(0, 50),
        }));
        throw e;
      }
      setOutput(saved);
      setPreview(null);
      setStale(true);
      try {
        await persist((s) => ({
          ...s,
          automations: [
            {
              id: createId("automation"),
              at: Date.now(),
              recipe: recipe ?? "copy",
              status: "completed" as const,
              summary:
                "Created and verified a separate copy. Original preserved.",
              source: completed.source,
              output: saved,
            },
            ...s.automations,
          ].slice(0, 50),
        }));
      } catch {
        setError(
          "Copy created and verified, but activity history could not be saved. Open the copy below; do not repeat the action.",
        );
      }
      setNotice("Copy created and verified. Original preserved.");
    });

  return (
    <PageContainer className="space-y-6">
      <PageHeader
        title={
          mode === "ask"
            ? "Ask Toolnest"
            : mode === "automations"
              ? "Automation Studio"
              : "Toolnest Intelligence"
        }
        description="A smarter workspace, powered by explainable local rules. No LLM, no uploads, no account."
        icon={<BrainCircuit />}
      />
      <nav aria-label="Intelligence sections" className="flex flex-wrap gap-2">
        {[
          ["/intelligence/", "Overview", BrainCircuit],
          ["/intelligence/ask/", "Ask Toolnest", MessageSquare],
          ["/intelligence/automations/", "Automation Studio", Workflow],
        ].map(([href, label, Icon]) => {
          const I = Icon as typeof BrainCircuit;
          return (
            <Link
              key={String(href)}
              href={String(href)}
              className="inline-flex items-center gap-2 rounded-lg border border-border bg-surface px-3 py-2 text-sm hover:bg-accent"
            >
              <I className="size-4" aria-hidden />
              {String(label)}
            </Link>
          );
        })}
      </nav>
      {storage.adapter === "memory" && (
        <Callout tone="warning" title="Temporary browser storage">
          Intelligence history and documents are in memory only. Export
          important data before closing this tab.
        </Callout>
      )}
      {error && (
        <Callout tone="destructive" title="Could not complete the operation">
          {error}
          <div className="mt-3 flex flex-wrap gap-2">
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                void withTask(async () => {
                  const adapter = await getStorage();
                  saveReport(
                    await adapter.get("intelligence", "workspace-intelligence"),
                    "intelligence-recovery",
                  );
                })
              }
            >
              Download history recovery
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                void withTask(async () => {
                  if (
                    !(await confirm({
                      title: "Reset Intelligence history?",
                      description:
                        "Only scan, command and automation history and finding decisions will be removed. Export recovery first. Your documents remain unchanged.",
                      confirmLabel: "Reset history",
                    }))
                  )
                    return;
                  const adapter = await getStorage();
                  await adapter.delete(
                    "intelligence",
                    "workspace-intelligence",
                  );
                  setHistory(emptyState());
                  setRun(null);
                })
              }
            >
              Reset history
            </Button>
          </div>
        </Callout>
      )}
      {notice && (
        <p
          role="status"
          className="rounded-xl bg-success-soft p-4 text-sm text-success"
        >
          {notice}
        </p>
      )}
      <section
        className={`${panel} bg-[linear-gradient(120deg,var(--primary-soft),var(--surface)_70%)]`}
        aria-labelledby="scan-title"
      >
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-primary">
              Private by design
            </p>
            <h2 id="scan-title" className="mt-2 text-xl font-semibold">
              Turn saved work into clear next steps
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              Scan actual local documents, see the evidence, then choose what to
              do. Scans never edit your content.
            </p>
          </div>
          <ShieldCheck className="size-10 text-primary" aria-hidden />
        </div>
        <div className="mt-5 flex flex-wrap items-end gap-3">
          <label className="min-w-40 flex-1 text-xs font-medium">
            Document type
            <NativeSelect
              className="mt-1"
              value={kind}
              onChange={(e) => {
                setKind(e.target.value);
                setSelected([]);
              }}
              disabled={busy}
            >
              <option value="all">All document types</option>
              {kinds.map((k) => (
                <option key={k}>{k}</option>
              ))}
            </NativeSelect>
          </label>
          <Button
            disabled={busy}
            onClick={() =>
              void withTask(async () => {
                await scan();
              })
            }
          >
            <ScanLine />
            {run ? "Rescan workspace" : "Scan workspace"}
          </Button>
          <Button
            disabled={busy || !selected.length}
            variant="secondary"
            onClick={() =>
              void withTask(async () => {
                await scan(selected);
              })
            }
          >
            Scan selected ({selected.length})
          </Button>
          <Button
            disabled={busy}
            variant="subtle"
            onClick={() => {
              clearReviewCache();
              setNotice(
                "Session review cache cleared. Rescan to rebuild findings from source records.",
              );
            }}
          >
            Rebuild analysis
          </Button>
        </div>
        {busy && (
          <div className="mt-4 flex flex-wrap items-center gap-3" role="status">
            <span className="text-sm">{progress || "Working locally…"}</span>
            {cancellable && (
              <Button
                size="sm"
                variant="secondary"
                onClick={() => abort.current?.abort()}
              >
                Cancel analysis
              </Button>
            )}
          </div>
        )}
        {stale && (
          <p className="mt-3 text-xs text-warning">
            Workspace content changed. Rescan for current findings; stored
            reports describe their original scan time.
          </p>
        )}
      </section>
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["Documents scanned", run?.scanned ?? 0],
          ["Findings in report", allFindings.length],
          [
            "Marked resolved",
            allFindings.filter(
              (f) =>
                history.decisions[f.id]?.fingerprint === f.fingerprint &&
                history.decisions[f.id]?.status === "resolved",
            ).length,
          ],
          [
            "Automations completed",
            history.automations.filter((a) => a.status === "completed").length,
          ],
        ].map(([label, value]) => (
          <div key={label} className={panel}>
            <dt className="text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-2 text-2xl font-semibold tabular-nums">
              {value}
            </dd>
          </div>
        ))}
      </dl>
      {mode === "ask" && (
        <section className={panel} aria-labelledby="ask-title">
          <h2 id="ask-title" className="text-lg font-semibold">
            What would you like to check?
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Predefined commands, not a generative chatbot. Quote an exact title
            or use id: followed by its ID. “Latest” uses the saved modification
            date.
          </p>
          <form
            className="mt-4 flex flex-wrap gap-2"
            onSubmit={(e) => {
              e.preventDefault();
              ask();
            }}
          >
            <Input
              aria-label="Workspace command"
              value={command}
              maxLength={500}
              onChange={(e) => setCommand(e.target.value)}
              placeholder="Check my resume"
              className="min-w-0 flex-1 basis-64"
            />
            <Button disabled={busy || !command.trim()} type="submit">
              Run command <ArrowRight />
            </Button>
          </form>
          <div className="mt-3 flex flex-wrap gap-2">
            {COMMANDS.map((c) => (
              <button
                key={c.id}
                className="rounded-full border border-border px-3 py-1.5 text-xs hover:bg-accent"
                onClick={() => setCommand(c.label)}
              >
                {c.label}
              </button>
            ))}
          </div>
          {response && (
            <p
              role="status"
              className="mt-4 whitespace-pre-line break-words rounded-xl bg-primary-soft p-4 text-sm text-primary-soft-foreground"
            >
              {response}
            </p>
          )}
          {plan?.clarification && plan.candidates.length > 1 && (
            <div className="mt-3 flex flex-wrap gap-2">
              {plan.candidates.map((r) => (
                <Button
                  key={recordKey(r)}
                  disabled={busy}
                  size="sm"
                  variant="secondary"
                  onClick={() =>
                    void withTask(async () => {
                      await handlePlan(plan, r);
                      setPlan(null);
                    })
                  }
                >
                  {r.title} · {r.id}
                </Button>
              ))}
            </div>
          )}
          {context && (
            <Link
              className="mt-3 inline-block text-sm text-primary hover:underline"
              href={recordHref(context)}
            >
              Open {context.title}
            </Link>
          )}
          <details className="mt-4 text-xs">
            <summary className="cursor-pointer">
              Recent commands ({history.conversations.length})
            </summary>
            <ol className="mt-3 space-y-3">
              {history.conversations
                .slice()
                .reverse()
                .map((c) => (
                  <li key={c.id} className="border-l-2 border-primary/20 pl-3">
                    <button
                      className="text-left font-medium hover:text-primary"
                      onClick={() => setCommand(c.command)}
                    >
                      {c.command}
                    </button>
                    <p className="mt-1 text-muted-foreground">{c.response}</p>
                  </li>
                ))}
            </ol>
          </details>
        </section>
      )}
      {(mode !== "ask" || recipe) && (
        <section className={panel} aria-labelledby="recipes-title">
          <h2
            id="recipes-title"
            className="flex items-center gap-2 text-lg font-semibold"
          >
            <Workflow className="size-5 text-primary" aria-hidden /> Automation
            recipes
          </h2>
          <p className="mt-1 text-xs text-muted-foreground">
            Select → Analyze → Preview → Approve → Execute → Verify → Report.
            Read-only recipes finish after analysis; copy actions require
            approval. Runs only while this page is open.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <Input
              aria-label="Search recipes"
              value={recipeQuery}
              onChange={(e) => setRecipeQuery(e.target.value)}
              placeholder="Search recipes…"
              className="flex-1 basis-48"
            />
            <NativeSelect
              aria-label="Recipe category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="sm:w-44"
            >
              <option value="all">All categories</option>
              {["Career", "Data", "Workspace"].map((c) => (
                <option key={c}>{c}</option>
              ))}
            </NativeSelect>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {RECIPES.filter(
              (r) =>
                (category === "all" || category === r.category) &&
                `${r.name} ${r.description}`
                  .toLowerCase()
                  .includes(recipeQuery.toLowerCase()),
            ).map((r) => (
              <button
                key={r.id}
                disabled={busy}
                className={`rounded-xl border p-4 text-left transition-colors hover:bg-accent ${recipe === r.id ? "border-primary bg-primary-soft" : "border-border"}`}
                onClick={() => {
                  setRecipe(r.id);
                  setTarget("");
                  setPreview(null);
                  setOutput(null);
                }}
              >
                <span className="text-[10px] font-semibold uppercase tracking-wider text-primary">
                  {r.category} · {r.changes ? "Creates a copy" : "Read only"}
                </span>
                <span className="mt-2 block text-sm font-semibold">
                  {r.name}
                </span>
                <span className="mt-1 block text-xs leading-relaxed text-muted-foreground">
                  {r.description}
                </span>
              </button>
            ))}
          </div>
          {activeRecipe && (
            <div className="mt-5 space-y-4 rounded-xl border border-primary/20 p-4">
              <h3 className="font-semibold">{activeRecipe.name}</h3>
              {!["workspace-cleanup", "completeness"].includes(
                activeRecipe.id,
              ) && (
                <label className="block text-xs font-medium">
                  Saved item
                  <NativeSelect
                    className="mt-1"
                    value={target}
                    disabled={busy}
                    onChange={(e) => {
                      setTarget(e.target.value);
                      setPreview(null);
                    }}
                  >
                    <option value="">
                      Scan workspace, then choose an item
                    </option>
                    {targets.map((r) => (
                      <option key={recordKey(r)} value={recordKey(r)}>
                        {r.title} ({r.kind})
                      </option>
                    ))}
                  </NativeSelect>
                </label>
              )}
              {activeRecipe.id === "clean-dataset" && (
                <fieldset className="flex flex-wrap gap-4 text-xs">
                  <legend className="mb-2 font-medium">Cleaning rules</legend>
                  {[
                    ["Normalize whitespace", trim, setTrim],
                    ["Remove repeated rows", duplicates, setDuplicates],
                    ["Remove empty rows", empty, setEmpty],
                  ].map(([label, value, setter]) => (
                    <label
                      key={String(label)}
                      className="flex items-center gap-2"
                    >
                      <input
                        type="checkbox"
                        checked={Boolean(value)}
                        onChange={(e) => {
                          (setter as (v: boolean) => void)(e.target.checked);
                          setPreview(null);
                        }}
                      />
                      {String(label)}
                    </label>
                  ))}
                </fieldset>
              )}
              <Button
                disabled={busy}
                variant="secondary"
                onClick={analyzeRecipe}
              >
                <Sparkles />
                Analyze recipe
              </Button>
              {preview && (
                <div className="space-y-3 rounded-xl bg-background p-4">
                  <h4 className="text-sm font-semibold">
                    Preview: {preview.outputTitle}
                  </h4>
                  {preview.beforeRows !== undefined && (
                    <p className="text-sm">
                      Rows: {preview.beforeRows} → {preview.afterRows}
                    </p>
                  )}
                  <ul className="list-inside list-disc space-y-1 text-xs">
                    {preview.changes.map((c) => (
                      <li key={c}>{c}</li>
                    ))}
                  </ul>
                  <Button disabled={busy} onClick={approve}>
                    Approve changes
                  </Button>
                  <Button
                    disabled={busy}
                    variant="subtle"
                    onClick={() => setPreview(null)}
                  >
                    Cancel preview
                  </Button>
                </div>
              )}
              {output && (
                <Link
                  href={recordHref(output)}
                  className="block text-sm font-medium text-primary hover:underline"
                >
                  Open verified copy: {output.title}
                </Link>
              )}
            </div>
          )}
        </section>
      )}
      {review && (
        <section className={panel}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="text-lg font-semibold">
              Review: {review.record.title}
            </h2>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => saveReport(review, "intelligence-review")}
            >
              <Download />
              Download review
            </Button>
          </div>
          <dl className="mt-4 grid gap-3 sm:grid-cols-2">
            {Object.entries(review.metrics).map(([name, value]) => (
              <div key={name} className="min-w-0 rounded-lg bg-background p-3">
                <dt className="text-xs text-muted-foreground">{name}</dt>
                <dd className="mt-1 break-words text-sm font-medium">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
          <Link
            href={recordHref(review.record)}
            className="mt-3 inline-block text-sm text-primary hover:underline"
          >
            Open in editor
          </Link>
        </section>
      )}
      <section className={panel} aria-labelledby="findings-title">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="findings-title" className="text-lg font-semibold">
              Evidence & findings
            </h2>
            <p className="mt-1 text-xs text-muted-foreground">
              {run
                ? `${run.label} · ${new Date(run.at).toLocaleString()} · ${run.status}`
                : "Scan your saved workspace to find opportunities."}
            </p>
          </div>
          {run && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => saveReport(run, "workspace-scan")}
            >
              <Download />
              Download scan report
            </Button>
          )}
        </div>
        <div className="mt-4 grid gap-2 sm:grid-cols-3">
          <Input
            aria-label="Search findings"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search findings…"
          />
          <NativeSelect
            aria-label="Finding severity"
            value={severity}
            onChange={(e) => setSeverity(e.target.value)}
          >
            <option value="all">All severities</option>
            {["error", "warning", "info"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </NativeSelect>
          <NativeSelect
            aria-label="Finding status"
            value={findingStatus}
            onChange={(e) => setFindingStatus(e.target.value)}
          >
            {["active", "ignored", "resolved", "all"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </NativeSelect>
        </div>
        {!shown.length ? (
          <div className="py-10 text-center">
            <BrainCircuit className="mx-auto size-8 text-primary" aria-hidden />
            <p className="mt-3 text-sm font-medium">
              {run || review
                ? "No findings match this view"
                : "Your next step starts with a scan"}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {run || review
                ? "Check report coverage and filters; no findings does not mean every possible check passed."
                : "Save a note, resume, dataset or workbook, then scan it here."}
            </p>
            {!run && (
              <Link
                href="/documents/"
                className="mt-3 inline-block text-sm text-primary"
              >
                Open My Documents
              </Link>
            )}
          </div>
        ) : (
          <ul className="mt-4 space-y-3">
            {shown.map((f) => (
              <li
                key={f.id}
                className="min-w-0 rounded-xl border border-border p-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <h3 className="min-w-0 break-words text-sm font-semibold">
                    {f.title}
                  </h3>
                  <span
                    className={`rounded-full px-2 py-1 text-[10px] font-semibold ${f.severity === "error" ? "bg-destructive/10 text-destructive" : f.severity === "warning" ? "bg-warning-soft text-warning" : "bg-primary-soft text-primary-soft-foreground"}`}
                  >
                    {f.severity}
                  </span>
                </div>
                <p className="mt-1 break-words text-xs text-muted-foreground">
                  {f.record.title} · {f.record.kind}
                </p>
                <p className="mt-3 break-words text-sm">{f.evidence}</p>
                <p className="mt-2 break-words text-xs text-muted-foreground">
                  {f.recommendation}
                </p>
                <details className="mt-3 text-xs text-muted-foreground">
                  <summary className="cursor-pointer">
                    Why this was flagged
                  </summary>
                  <p className="mt-2">{f.reason}</p>
                  <p className="mt-1">{f.certainty}</p>
                </details>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <Link
                    className="rounded-md border border-border px-3 py-1.5 text-xs hover:bg-accent"
                    href={recordHref(f.record)}
                  >
                    Open document
                  </Link>
                  {f.related && (
                    <Link
                      className="rounded-md border border-border px-3 py-1.5 text-xs"
                      href={recordHref(f.related)}
                    >
                      Compare related document
                    </Link>
                  )}
                  <Button
                    size="xs"
                    variant="subtle"
                    disabled={busy}
                    onClick={() => recordDecision(f, "ignored")}
                  >
                    Ignore
                  </Button>
                  <Button
                    size="xs"
                    variant="subtle"
                    disabled={busy}
                    onClick={() => recordDecision(f, "resolved")}
                  >
                    Mark resolved
                  </Button>
                  {history.decisions[f.id] && (
                    <Button
                      size="xs"
                      variant="subtle"
                      disabled={busy}
                      onClick={() => recordDecision(f, null)}
                    >
                      Reopen
                    </Button>
                  )}
                  {f.record.kind === "dataset" && (
                    <Link
                      className="text-xs text-primary"
                      href={`/intelligence/automations/?kind=dataset&id=${encodeURIComponent(f.record.id)}`}
                    >
                      Review dataset actions
                    </Link>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
        <details className="mt-5 border-t border-border pt-4 text-xs text-muted-foreground">
          <summary className="cursor-pointer font-medium">
            Coverage & not checked (
            {(review?.notChecked ?? run?.notChecked ?? []).length})
          </summary>
          <ul className="mt-3 list-inside list-disc space-y-2">
            {(
              review?.notChecked ??
              run?.notChecked ?? ["No scan has run yet."]
            ).map((s, i) => (
              <li key={i} className="break-words">
                {s}
              </li>
            ))}
          </ul>
        </details>
      </section>
      {records.length > 0 && (
        <details className={panel}>
          <summary className="cursor-pointer text-sm font-semibold">
            Choose saved items for a targeted scan ({records.length})
          </summary>
          <div className="mt-4 grid gap-2 sm:grid-cols-2">
            {records
              .filter((r) => kind === "all" || kind === r.kind)
              .map((r) => (
                <label
                  key={recordKey(r)}
                  className="flex min-w-0 items-center gap-2 text-xs"
                >
                  <input
                    type="checkbox"
                    checked={selected.includes(recordKey(r))}
                    onChange={(e) =>
                      setSelected((s) =>
                        e.target.checked
                          ? [...s, recordKey(r)]
                          : s.filter((k) => k !== recordKey(r)),
                      )
                    }
                  />
                  <span className="truncate">
                    {r.title} ({r.kind})
                  </span>
                  <button
                    disabled={busy}
                    className="ml-auto text-primary"
                    onClick={(e) => {
                      e.preventDefault();
                      void withTask(async () => {
                        await reviewOne(r);
                      });
                    }}
                  >
                    Review
                  </button>
                </label>
              ))}
          </div>
        </details>
      )}
      <section className={panel}>
        <h2 className="text-sm font-semibold">Activity history</h2>
        <Button
          className="mt-3"
          size="sm"
          variant="secondary"
          onClick={() => saveReport(history, "intelligence-history")}
        >
          <Download />
          Download history
        </Button>
        <div className="mt-3 space-y-3 text-xs">
          {!history.runs.length && !history.automations.length && (
            <p className="text-muted-foreground">
              No executions yet. History stays in this browser.
            </p>
          )}
          {history.automations.map((a) => (
            <div key={a.id} className="rounded-lg bg-background p-3">
              <p className="font-medium">
                {a.recipe} · {a.status}
              </p>
              <p className="mt-1 break-words text-muted-foreground">
                {a.summary}
              </p>
              {a.output && (
                <Link
                  className="mt-1 inline-block text-primary"
                  href={recordHref(a.output)}
                >
                  Open output
                </Link>
              )}
            </div>
          ))}
          {history.runs.map((s) => (
            <button
              key={s.id}
              className="block w-full rounded-lg bg-background p-3 text-left hover:bg-accent"
              onClick={() => {
                setRun(s);
                setReview(null);
                setStale(true);
              }}
            >
              {new Date(s.at).toLocaleString()} · {s.scanned} documents ·{" "}
              {s.findings.length} findings · {s.status}
            </button>
          ))}
        </div>
      </section>
    </PageContainer>
  );
}
