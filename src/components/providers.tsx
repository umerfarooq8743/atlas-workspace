"use client";

import { useEffect, type ReactNode } from "react";
import { Toaster } from "sonner";
import { ConfirmProvider } from "@/components/ui/confirm";
import { TooltipProvider } from "@/components/ui/primitives";
import { useHydrated } from "@/hooks/use-browser";
import { usePreferences } from "@/hooks/use-preferences";

function ThemeSync() {
  const [prefs] = usePreferences();
  const hydrated = useHydrated();
  const resolved = prefs.theme === "light" ? "light" : "dark";

  useEffect(() => {
    if (!hydrated) return;
    const root = document.documentElement;
    root.dataset.theme = resolved;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", resolved === "dark" ? "#0f121c" : "#f8f9fc");
    root.dataset.reduceMotion = String(prefs.reduceMotion);
  }, [hydrated, resolved, prefs.reduceMotion]);

  return (
    <Toaster
      theme={resolved}
      position="bottom-right"
      closeButton
      toastOptions={{
        classNames: {
          toast: "!rounded-lg !border-border !bg-popover !text-popover-foreground !shadow-lg !font-sans",
          description: "!text-muted-foreground",
        },
      }}
    />
  );
}

export function Providers({ children }: { children: ReactNode }) {
  return (
    <TooltipProvider delayDuration={350} skipDelayDuration={150}>
      <ConfirmProvider>
        {children}
        <ThemeSync />
      </ConfirmProvider>
    </TooltipProvider>
  );
}
