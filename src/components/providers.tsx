"use client";

import { useEffect, type ReactNode } from "react";
import { Toaster } from "sonner";
import { ConfirmProvider } from "@/components/ui/confirm";
import { TooltipProvider } from "@/components/ui/primitives";
import { usePreferences } from "@/hooks/use-preferences";
import { useMediaQuery } from "@/hooks/use-browser";

function ThemeSync() {
  const [prefs] = usePreferences();
  const systemDark = useMediaQuery("(prefers-color-scheme: dark)");
  const resolved = prefs.theme === "system" ? (systemDark ? "dark" : "light") : prefs.theme;

  useEffect(() => {
    const root = document.documentElement;
    root.dataset.theme = resolved;
    root.dataset.reduceMotion = String(prefs.reduceMotion);
  }, [resolved, prefs.reduceMotion]);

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

/**
 * Runs before first paint to apply the saved theme and avoid a flash of
 * the wrong colour scheme. Kept tiny and dependency-free.
 */
export const themeInitScript = `(function(){try{var p=JSON.parse(localStorage.getItem("atlas:preferences:v1")||"{}");var t=p.theme||"system";if(t==="system"){t=window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}document.documentElement.dataset.theme=t;if(p.reduceMotion)document.documentElement.dataset.reduceMotion="true"}catch(e){document.documentElement.dataset.theme="light"}})();`;
