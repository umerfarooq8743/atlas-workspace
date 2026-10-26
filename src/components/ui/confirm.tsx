"use client";

import * as React from "react";
import { AlertDialog } from "radix-ui";
import { AlertTriangle } from "lucide-react";
import { Button } from "./button";
import { Input } from "./input";
import { cn } from "@/lib/utils";

export interface ConfirmOptions {
  title: string;
  description?: React.ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  tone?: "default" | "destructive";
  /** Require the user to type this text before confirming (for irreversible actions). */
  requireText?: string;
}

type ConfirmFn = (options: ConfirmOptions) => Promise<boolean>;

const ConfirmContext = React.createContext<ConfirmFn | null>(null);

export function ConfirmProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = React.useState<{ options: ConfirmOptions; resolve: (v: boolean) => void } | null>(null);
  const [typed, setTyped] = React.useState("");

  const confirm = React.useCallback<ConfirmFn>((options) => {
    return new Promise<boolean>((resolve) => {
      setTyped("");
      setState({ options, resolve });
    });
  }, []);

  const close = (result: boolean) => {
    state?.resolve(result);
    setState(null);
  };

  const opts = state?.options;
  const destructive = opts?.tone === "destructive";
  const blocked = Boolean(opts?.requireText && typed.trim() !== opts.requireText);

  return (
    <ConfirmContext.Provider value={confirm}>
      {children}
      <AlertDialog.Root open={Boolean(state)} onOpenChange={(open) => !open && close(false)}>
        <AlertDialog.Portal>
          <AlertDialog.Overlay className="fixed inset-0 z-[var(--z-modal)] bg-[oklch(0.15_0.02_255/0.45)] backdrop-blur-[2px] data-[state=open]:animate-fade-in" />
          <AlertDialog.Content className="fixed left-1/2 top-1/2 z-[var(--z-modal)] w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-xl border border-border bg-popover p-6 shadow-lg outline-none data-[state=open]:animate-scale-in">
            <div className="flex gap-4">
              {destructive && (
                <div className="flex size-10 shrink-0 items-center justify-center rounded-full bg-destructive-soft text-destructive">
                  <AlertTriangle className="size-5" aria-hidden />
                </div>
              )}
              <div className="min-w-0 flex-1">
                <AlertDialog.Title className="text-base font-semibold tracking-tight">{opts?.title}</AlertDialog.Title>
                {opts?.description ? (
                  <AlertDialog.Description asChild>
                    <div className="mt-1.5 text-sm text-muted-foreground text-pretty">{opts.description}</div>
                  </AlertDialog.Description>
                ) : (
                  <AlertDialog.Description className="sr-only">Confirm this action</AlertDialog.Description>
                )}
                {opts?.requireText && (
                  <div className="mt-4 space-y-1.5">
                    <label htmlFor="confirm-text" className="text-xs text-muted-foreground">
                      Type <span className="font-mono font-semibold text-foreground">{opts.requireText}</span> to confirm
                    </label>
                    <Input
                      id="confirm-text"
                      value={typed}
                      autoComplete="off"
                      onChange={(e) => setTyped(e.target.value)}
                    />
                  </div>
                )}
              </div>
            </div>
            <div className={cn("mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end")}>
              <AlertDialog.Cancel asChild>
                <Button variant="secondary">{opts?.cancelLabel ?? "Cancel"}</Button>
              </AlertDialog.Cancel>
              <Button
                variant={destructive ? "destructive" : "primary"}
                disabled={blocked}
                onClick={() => close(true)}
                data-autofocus
              >
                {opts?.confirmLabel ?? "Confirm"}
              </Button>
            </div>
          </AlertDialog.Content>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </ConfirmContext.Provider>
  );
}

export function useConfirm(): ConfirmFn {
  const ctx = React.useContext(ConfirmContext);
  if (!ctx) throw new Error("useConfirm must be used inside <ConfirmProvider>");
  return ctx;
}
