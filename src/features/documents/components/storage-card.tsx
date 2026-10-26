"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Database, HardDrive, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/display";
import { useStorageStatus } from "@/hooks/use-repository";
import { estimateStorage, requestPersistentStorage, type StorageEstimate } from "@/lib/storage/database";
import { formatBytes } from "@/lib/utils";

/** Browser storage usage and persistence status. */
export function StorageCard({ refreshKey = 0 }: { refreshKey?: number }) {
  const status = useStorageStatus();
  const [estimate, setEstimate] = useState<StorageEstimate | null>(null);

  useEffect(() => {
    void estimateStorage().then(setEstimate);
  }, [refreshKey]);

  const pct = estimate?.usage != null && estimate.quota ? Math.min(100, (estimate.usage / estimate.quota) * 100) : null;

  return (
    <div className="rounded-xl border border-border bg-surface p-5 shadow-xs">
      <div className="flex items-start gap-3">
        <div className="flex size-9 items-center justify-center rounded-lg bg-primary-soft text-primary-soft-foreground">
          <HardDrive className="size-4.5" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="text-sm font-semibold">Browser storage</h2>
          <p className="mt-0.5 text-xs text-muted-foreground">
            {status.state === "fallback" ? "Unavailable: documents are kept in memory only for this tab." : status.adapter === "indexeddb" ? "IndexedDB in this browser profile" : "Starting…"}
          </p>
        </div>
        {estimate?.persisted ? (
          <Badge tone="success">
            <ShieldCheck /> Persistent
          </Badge>
        ) : (
          <Badge tone="neutral">
            <Database /> Best effort
          </Badge>
        )}
      </div>
      {pct !== null && estimate?.usage != null && estimate.quota != null && (
        <div className="mt-4">
          <div className="h-2 overflow-hidden rounded-full bg-muted" role="progressbar" aria-valuenow={Math.round(pct)} aria-valuemin={0} aria-valuemax={100} aria-label="Storage used">
            <div className="h-full rounded-full bg-primary" style={{ width: `${Math.max(pct, 0.5)}%` }} />
          </div>
          <p className="mt-1.5 text-xs text-muted-foreground">
            {formatBytes(estimate.usage)} used of about {formatBytes(estimate.quota)} available to this site
          </p>
        </div>
      )}
      {!estimate?.persisted && status.state !== "fallback" && (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <Button
            size="sm"
            variant="secondary"
            onClick={async () => {
              const ok = await requestPersistentStorage();
              setEstimate(await estimateStorage());
              if (ok) toast.success("The browser will keep your documents unless you clear site data.");
              else toast.info("The browser declined. This is common; regular backups are the safest option.");
            }}
          >
            Ask browser to keep data
          </Button>
          <p className="text-xs text-muted-foreground">Without this, browsers may clear site data when the device is low on space.</p>
        </div>
      )}
    </div>
  );
}
