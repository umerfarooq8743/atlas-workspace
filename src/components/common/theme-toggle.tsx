"use client";

import { Moon, Sun } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePreferences } from "@/hooks/use-preferences";

export function ThemeToggle() {
  const [prefs, setPrefs] = usePreferences();
  const dark = prefs.theme !== "light";
  const label = dark ? "Switch to light theme" : "Switch to dark theme";
  return <Button variant="ghost" size="icon-sm" aria-label={label} title={label} onClick={() => setPrefs({ theme: dark ? "light" : "dark" })} className="theme-toggle overflow-hidden rounded-xl border border-transparent hover:border-border">
    <Sun className="size-4 dark:hidden" />
    <Moon className="hidden size-4 dark:block" />
  </Button>;
}
