"use client";

import { useState } from "react";
import { toast } from "sonner";
import { AlertTriangle, CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/display";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { describeStorageError } from "@/lib/storage/errors";
import { cn } from "@/lib/utils";
import { applyImport, importCounts, type ImportStrategy, type ParsedImport } from "../services/library";

const STRATEGIES: Array<{ value: ImportStrategy; label: string; description: string }> = [
  { value: "keep-both", label: "Keep both", description: "Documents that already exist are imported as separate copies. Nothing is overwritten." },
  { value: "skip", label: "Skip existing", description: "Only documents that don't already exist in this browser are imported." },
  { value: "replace", label: "Replace existing", description: "Documents with the same ID are overwritten by the imported version." },
];

export function ImportDialog({ parsed, fileName, onClose }: { parsed: ParsedImport | null; fileName: string; onClose: () => void }) {
  const [strategy, setStrategy] = useState<ImportStrategy>("keep-both");
  const [busy, setBusy] = useState(false);
  const counts = parsed ? importCounts(parsed) : null;

  return (
    <Dialog open={Boolean(parsed)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent size="md">
        <DialogHeader>
          <DialogTitle>Import documents</DialogTitle>
          <DialogDescription>
            From <span className="font-medium text-foreground">{fileName}</span>. Every document was validated before import.
          </DialogDescription>
        </DialogHeader>
        {counts && parsed && (
          <DialogBody className="space-y-4">
            {counts.total > 0 ? (
              <ul className="grid grid-cols-2 gap-2 text-sm">
                {(
                  [
                    ["Resumes", counts.resumes],
                    ["Notes", counts.notes],
                    ["Banners", counts.banners],
                    ["Snippets", counts.snippets],
                    ["Datasets", counts.datasets],
                    ["Workbooks", counts.workbooks],
                    ["Documents", counts.documents],
                    ["Invoices", counts.invoices],
                  ] as const
                ).map(([label, n]) => (
                  <li key={label} className="flex items-center justify-between rounded-lg border border-border px-3 py-2">
                    <span className="flex items-center gap-2">
                      <CheckCircle2 className={cn("size-4", n ? "text-success" : "text-muted-foreground/40")} aria-hidden />
                      {label}
                    </span>
                    <span className="font-semibold tabular-nums">{n}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <Callout tone="destructive" title="Nothing can be imported" />
            )}
            {parsed.invalid.length > 0 && (
              <Callout tone="warning" icon={<AlertTriangle />} title={`${parsed.invalid.length} item${parsed.invalid.length === 1 ? "" : "s"} will be skipped`}>
                <ul className="mt-1 max-h-32 space-y-1 overflow-auto text-xs">
                  {parsed.invalid.slice(0, 20).map((i, idx) => (
                    <li key={idx}>
                      <span className="font-medium text-foreground">{i.title}</span>: {i.reason}
                    </li>
                  ))}
                </ul>
              </Callout>
            )}
            {counts.total > 0 && (
              <fieldset>
                <legend className="mb-2 text-[13px] font-medium">If a document already exists</legend>
                <div className="space-y-2">
                  {STRATEGIES.map((s) => (
                    <label key={s.value} className={cn("flex cursor-pointer gap-3 rounded-lg border p-3 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring/40", strategy === s.value ? "border-primary bg-primary-soft/40" : "border-border hover:bg-accent")}>
                      <input type="radio" name="strategy" value={s.value} checked={strategy === s.value} onChange={() => setStrategy(s.value)} className="mt-1 accent-[var(--primary)]" />
                      <span>
                        <span className="block text-sm font-medium">{s.label}</span>
                        <span className="block text-xs text-muted-foreground">{s.description}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
          </DialogBody>
        )}
        <DialogFooter>
          <Button variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            variant={strategy === "replace" ? "destructive" : "primary"}
            disabled={!counts?.total}
            loading={busy}
            onClick={async () => {
              if (!parsed) return;
              setBusy(true);
              try {
                const r = await applyImport(parsed, strategy);
                const imported = r.resumes.imported + r.notes.imported + r.banners.imported + r.snippets.imported + r.datasets.imported + r.workbooks.imported + r.documents.imported + r.invoices.imported;
                const skipped = r.resumes.skipped + r.notes.skipped + r.banners.skipped + r.snippets.skipped + r.datasets.skipped + r.workbooks.skipped + r.documents.skipped + r.invoices.skipped;
                toast.success(`Imported ${imported} document${imported === 1 ? "" : "s"}${skipped ? ` · ${skipped} skipped` : ""}`);
                onClose();
              } catch (err) {
                toast.error(describeStorageError(err));
              } finally {
                setBusy(false);
              }
            }}
          >
            Import {counts?.total ? counts.total : ""}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
