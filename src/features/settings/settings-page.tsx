"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { Laptop, Moon, Settings, Sun, Trash2 } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { Segmented, Slider, Switch } from "@/components/ui/primitives";
import { APP_CONFIG } from "@/config/app-config";
import { clearAllData } from "@/features/documents/services/library";
import { StorageCard } from "@/features/documents/components/storage-card";
import { usePreferences } from "@/hooks/use-preferences";
import { getStorage } from "@/lib/storage/database";
import { describeStorageError } from "@/lib/storage/errors";
import { emitStorageChange } from "@/lib/storage/events";
import { resetPreferences } from "@/lib/storage/preferences";

function Row({ title, description, control, htmlFor }: { title: string; description?: ReactNode; control: ReactNode; htmlFor?: string }) {
  return (
    <div className="flex flex-col gap-3 py-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <label htmlFor={htmlFor} className="text-sm font-medium">
          {title}
        </label>
        {description && <p className="mt-0.5 text-[13px] text-muted-foreground text-pretty">{description}</p>}
      </div>
      <div className="shrink-0">{control}</div>
    </div>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-labelledby={`set-${title}`} className="rounded-xl border border-border bg-surface px-5 shadow-xs">
      <h2 id={`set-${title}`} className="border-b border-border py-3 text-[13px] font-semibold">
        {title}
      </h2>
      <div className="divide-y divide-border">{children}</div>
    </section>
  );
}

export function SettingsPage() {
  const [prefs, setPrefs] = usePreferences();
  const confirm = useConfirm();

  return (
    <PageContainer width="narrow">
      <PageHeader icon={<Settings />} title="Settings" description="Preferences are stored in this browser only." />
      <div className="mt-8 space-y-6">
        <Group title="Appearance">
          <Row
            title="Theme"
            control={
              <Segmented
                label="Theme"
                value={prefs.theme}
                onValueChange={(theme) => setPrefs({ theme })}
                options={[
                  { value: "light", label: "Light", icon: <Sun /> },
                  { value: "dark", label: "Dark", icon: <Moon /> },
                  { value: "system", label: "System", icon: <Laptop /> },
                ]}
              />
            }
          />
          <Row title="Reduce motion" htmlFor="pref-motion" description="Minimise animations. Your operating system setting is always respected too." control={<Switch id="pref-motion" checked={prefs.reduceMotion} onCheckedChange={(reduceMotion) => setPrefs({ reduceMotion })} />} />
        </Group>

        <Group title="Editors">
          <Row
            title={`Editor font size · ${prefs.editorFontSize}px`}
            description="Used by code editors, text tools and the notepad."
            control={<Slider className="w-48" thumbLabel="Editor font size" min={11} max={22} value={[prefs.editorFontSize]} onValueChange={([v]) => setPrefs({ editorFontSize: v ?? 14 })} />}
          />
          <Row title="Wrap long lines" htmlFor="pref-wrap" control={<Switch id="pref-wrap" checked={prefs.editorLineWrap} onCheckedChange={(editorLineWrap) => setPrefs({ editorLineWrap })} />} />
        </Group>

        <Group title="Resumes">
          <Row
            title="Default page size"
            description="Used for new resumes. You can change it per resume."
            control={
              <Segmented
                label="Default page size"
                value={prefs.defaultPageSize}
                onValueChange={(defaultPageSize) => setPrefs({ defaultPageSize })}
                options={[
                  { value: "A4", label: "A4" },
                  { value: "Letter", label: "US Letter" },
                ]}
              />
            }
          />
        </Group>

        <section aria-labelledby="set-data" className="space-y-3">
          <h2 id="set-data" className="text-[13px] font-semibold">
            Data
          </h2>
          <StorageCard />
          <div className="flex flex-wrap gap-2">
            <Button asChild variant="secondary">
              <Link href="/documents/">Back up or import documents</Link>
            </Button>
          </div>
        </section>

        <section aria-labelledby="set-danger" className="rounded-xl border border-destructive/30 bg-destructive-soft/40 p-5">
          <h2 id="set-danger" className="text-sm font-semibold text-destructive">
            Danger zone
          </h2>
          <p className="mt-1 text-[13px] text-muted-foreground">Permanently delete every resume, note, banner, snippet and image saved by Atlas Workspace in this browser, and reset preferences. This cannot be undone.</p>
          <Button
            variant="destructive"
            className="mt-4"
            onClick={async () => {
              const ok = await confirm({
                title: "Delete all local data?",
                description: "Make sure you have a backup. Everything stored by Atlas Workspace in this browser will be removed.",
                confirmLabel: "Delete everything",
                tone: "destructive",
                requireText: "DELETE",
              });
              if (!ok) return;
              try {
                await clearAllData();
                const adapter = await getStorage();
                await adapter.clear("quarantine");
                emitStorageChange({ store: "quarantine", type: "clear" });
                resetPreferences();
                toast.success("All local data was deleted");
              } catch (err) {
                toast.error(describeStorageError(err));
              }
            }}
          >
            <Trash2 /> Delete all local data
          </Button>
        </section>

        <p className="text-center text-xs text-muted-foreground">
          {APP_CONFIG.name} {APP_CONFIG.version} · runs entirely in your browser
        </p>
      </div>
    </PageContainer>
  );
}
