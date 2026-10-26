"use client";

import { useState } from "react";
import { Eye, EyeOff, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/ui/display";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { useConfirm } from "@/components/ui/confirm";
import type { ResumeEntry, ResumeSection } from "../schemas/resume";
import { SECTION_CONFIG } from "../schemas/section-config";
import { ACTION_VERBS } from "../services/quality";
import { EntryEditor } from "./entry-editor";

export interface SectionEditorActions {
  updateSection: (patch: Partial<ResumeSection>, group?: string) => void;
  removeSection: () => void;
  addEntry: () => string;
  updateEntry: (entryId: string, patch: Partial<ResumeEntry>, group?: string) => void;
  removeEntry: (entryId: string) => void;
  duplicateEntry: (entryId: string) => void;
  moveEntry: (entryId: string, direction: -1 | 1) => void;
}

export function SectionEditor({ section, actions }: { section: ResumeSection; actions: SectionEditorActions }) {
  const cfg = SECTION_CONFIG[section.type];
  const confirm = useConfirm();
  const [expanded, setExpanded] = useState<string | null>(section.items[0]?.id ?? null);
  const Icon = cfg.icon;

  const summaryWords = section.content.trim() ? section.content.trim().split(/\s+/).length : 0;

  return (
    <div className="space-y-6">
      <div className="flex items-start justify-between gap-4">
        <div className="flex items-start gap-3">
          <div className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary-soft text-primary-soft-foreground">
            <Icon className="size-4.5" aria-hidden />
          </div>
          <div>
            <h2 className="text-lg font-semibold tracking-tight">{cfg.label}</h2>
            <p className="text-sm text-muted-foreground text-pretty">{cfg.description}</p>
          </div>
        </div>
        <div className="flex shrink-0 gap-1">
          <Button size="sm" variant="ghost" onClick={() => actions.updateSection({ visible: !section.visible })} aria-pressed={!section.visible}>
            {section.visible ? <EyeOff /> : <Eye />}
            <span className="hidden sm:inline">{section.visible ? "Hide" : "Show"}</span>
          </Button>
          <Button
            size="icon-sm"
            variant="destructive-ghost"
            aria-label={`Delete ${section.title || cfg.label} section`}
            onClick={async () => {
              const ok = await confirm({
                title: `Delete “${section.title || cfg.label}”?`,
                description: section.items.length || section.content ? "This removes the section and all of its content. You can undo with Ctrl+Z right after." : "The section will be removed. You can add it again later.",
                confirmLabel: "Delete section",
                tone: "destructive",
              });
              if (ok) actions.removeSection();
            }}
          >
            <Trash2 />
          </Button>
        </div>
      </div>

      {!section.visible && (
        <p className="rounded-md bg-muted px-3 py-2 text-xs text-muted-foreground">This section is hidden and won&apos;t appear in the preview or export. Your content is kept.</p>
      )}

      <Field label="Section heading" htmlFor={`section-title-${section.id}`} hint="Shown on the resume. Standard headings help applicant tracking systems.">
        <Input
          id={`section-title-${section.id}`}
          value={section.title}
          placeholder={cfg.defaultTitle}
          onChange={(e) => actions.updateSection({ title: e.target.value }, `section-title-${section.id}`)}
        />
      </Field>

      {cfg.mode === "text" ? (
        <Field
          label="Summary"
          htmlFor={`section-content-${section.id}`}
          hint={`${summaryWords} words · aim for 40–90. Separate paragraphs with a blank line.`}
        >
          <Textarea
            id={`section-content-${section.id}`}
            value={section.content}
            rows={7}
            className="field-sizing-content min-h-36"
            placeholder="Product designer with 8 years of experience in B2B SaaS. I turn complex workflows into simple, measurable experiences…"
            onChange={(e) => actions.updateSection({ content: e.target.value }, `section-content-${section.id}`)}
          />
        </Field>
      ) : (
        <div className="space-y-3">
          {section.items.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border-strong">
              <EmptyState
                icon={<Icon />}
                title={`No ${cfg.label.toLowerCase()} yet`}
                description="Add your first entry. You can reorder, hide or duplicate entries at any time."
                action={
                  <Button variant="primary" size="sm" onClick={() => setExpanded(actions.addEntry())}>
                    <Plus /> {cfg.addLabel}
                  </Button>
                }
              />
            </div>
          ) : (
            <>
              {section.items.map((entry, index) => (
                <EntryEditor
                  key={entry.id}
                  section={section}
                  entry={entry}
                  index={index}
                  count={section.items.length}
                  expanded={expanded === entry.id}
                  onToggle={() => setExpanded((cur) => (cur === entry.id ? null : entry.id))}
                  actions={{
                    update: (patch, group) => actions.updateEntry(entry.id, patch, group),
                    duplicate: () => actions.duplicateEntry(entry.id),
                    move: (d) => actions.moveEntry(entry.id, d),
                    remove: async () => {
                      const hasContent = entry.title || entry.bullets.some(Boolean) || entry.description || entry.tags.length;
                      if (hasContent) {
                        const ok = await confirm({
                          title: "Delete this entry?",
                          description: `“${entry.title || cfg.emptyTitle}” will be removed. You can undo with Ctrl+Z.`,
                          confirmLabel: "Delete",
                          tone: "destructive",
                        });
                        if (!ok) return;
                      }
                      actions.removeEntry(entry.id);
                    },
                  }}
                />
              ))}
              <Button variant="secondary" className="w-full border-dashed" onClick={() => setExpanded(actions.addEntry())}>
                <Plus /> {cfg.addLabel}
              </Button>
            </>
          )}
        </div>
      )}

      {(section.type === "experience" || section.type === "volunteer" || section.type === "projects") && (
        <details className="group rounded-lg border border-border bg-surface-sunken/50 px-4 py-3 text-sm">
          <summary className="cursor-pointer select-none font-medium text-foreground">Action verb ideas</summary>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            {Object.entries(ACTION_VERBS).map(([group, verbs]) => (
              <div key={group}>
                <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">{group}</p>
                <p className="mt-1 text-[13px]">{verbs.join(", ")}</p>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}
