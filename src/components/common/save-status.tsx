"use client";

import { useEffect, useState } from "react";
import { AlertCircle, Check, CloudOff, Loader2 } from "lucide-react";
import type { AutosaveStatus } from "@/hooks/use-autosave";
import { Button } from "@/components/ui/button";
import { Tooltip } from "@/components/ui/primitives";
import { useStorageStatus } from "@/hooks/use-repository";
import { cn, formatRelativeTime } from "@/lib/utils";

/** Visible autosave indicator. Always tells the truth about persistence. */
export function SaveStatus({ status, className }: { status: AutosaveStatus; className?: string }) {
  const storage = useStorageStatus();
  const [, tick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => tick((n) => n + 1), 30_000);
    return () => clearInterval(t);
  }, []);

  const memoryOnly = storage.state === "fallback";

  if (status.state === "error") {
    return (
      <div role="status" className={cn("flex items-center gap-1.5 text-xs font-medium text-destructive", className)}>
        <AlertCircle className="size-3.5" aria-hidden />
        <Tooltip content={status.error ?? "Save failed"}>
          <span className="max-w-40 truncate">Not saved</span>
        </Tooltip>
        <Button size="xs" variant="destructive-ghost" onClick={() => void status.retry()}>
          Retry
        </Button>
      </div>
    );
  }

  let icon = <Check className="size-3.5 text-success" aria-hidden />;
  let label = status.lastSavedAt ? `Saved ${formatRelativeTime(status.lastSavedAt)}` : "Saved in this browser";
  if (status.state === "pending") {
    icon = <span aria-hidden className="size-1.5 rounded-full bg-warning" />;
    label = "Unsaved changes";
  } else if (status.state === "saving") {
    icon = <Loader2 className="size-3.5 animate-spin" aria-hidden />;
    label = "Saving…";
  }
  if (memoryOnly) {
    icon = <CloudOff className="size-3.5 text-warning" aria-hidden />;
    label = "Memory only: export to keep";
  }

  return (
    <div role="status" aria-live="polite" className={cn("flex items-center gap-1.5 whitespace-nowrap text-xs text-muted-foreground", className)}>
      {icon}
      <span>{label}</span>
    </div>
  );
}
