"use client";

import { ArrowDown, ArrowUp, ChevronDown, Copy, Eye, EyeOff, MoreHorizontal, Trash2 } from "lucide-react";
import { MonthYearPicker } from "@/components/forms/month-year-picker";
import { TagInput } from "@/components/forms/tag-input";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input, Textarea } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/menu";
import { Checkbox } from "@/components/ui/primitives";
import { cn } from "@/lib/utils";
import type { ResumeEntry, ResumeSection } from "../schemas/resume";
import { SECTION_CONFIG, type EntryField } from "../schemas/section-config";
import { formatDateRange, validateDateRange } from "../utils/format";
import { BulletEditor } from "./bullet-editor";

export interface EntryActions {
  update: (patch: Partial<ResumeEntry>, group?: string) => void;
  remove: () => void;
  duplicate: () => void;
  move: (direction: -1 | 1) => void;
}

export function EntryEditor({
  section,
  entry,
  index,
  count,
  expanded,
  onToggle,
  actions,
}: {
  section: ResumeSection;
  entry: ResumeEntry;
  index: number;
  count: number;
  expanded: boolean;
  onToggle: () => void;
  actions: EntryActions;
}) {
  const cfg = SECTION_CONFIG[section.type];
  const fields = cfg.fields;
  const has = (f: EntryField) => Boolean(fields[f]);
  const id = `entry-${entry.id}`;
  const rangeError = validateDateRange(entry);
  const dates = formatDateRange(entry, "MMM YYYY");
  const summaryTitle = section.type === "skills" ? entry.title || entry.tags.slice(0, 3).join(", ") || cfg.emptyTitle : entry.title || cfg.emptyTitle;
  const summarySub = [section.type === "skills" ? `${entry.tags.length} skills` : entry.subtitle, dates].filter(Boolean).join(" · ");

  const text = (field: "title" | "subtitle" | "field" | "location" | "url", wide = false) => {
    const spec = fields[field];
    if (!spec) return null;
    const fid = `${id}-${field}`;
    return (
      <Field label={spec.label} htmlFor={fid} hint={spec.hint} className={wide ? "sm:col-span-2" : undefined}>
        <Input
          id={fid}
          value={entry[field]}
          placeholder={spec.placeholder}
          type={field === "url" ? "url" : "text"}
          onChange={(e) => actions.update({ [field]: e.target.value }, `${id}.${field}`)}
        />
      </Field>
    );
  };

  return (
    <div className={cn("rounded-lg border border-border bg-surface shadow-xs transition-shadow", expanded && "shadow-sm ring-1 ring-primary/15", !entry.visible && "opacity-70")}>
      <div className="flex items-center gap-1 py-1.5 pl-3 pr-1.5">
        <button type="button" onClick={onToggle} aria-expanded={expanded} aria-controls={`${id}-body`} className="flex min-w-0 flex-1 items-center gap-2 py-1 text-left">
          <ChevronDown className={cn("size-4 shrink-0 text-muted-foreground transition-transform", !expanded && "-rotate-90")} aria-hidden />
          <span className="min-w-0">
            <span className={cn("block truncate text-sm font-medium", !entry.title && "text-muted-foreground")}>{summaryTitle}</span>
            {summarySub && <span className="block truncate text-xs text-muted-foreground">{summarySub}</span>}
          </span>
        </button>
        {!entry.visible && <span className="mr-1 text-[11px] font-medium text-muted-foreground">Hidden</span>}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="icon-sm" variant="subtle" aria-label={`Actions for ${summaryTitle}`}>
              <MoreHorizontal />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent>
            <DropdownMenuItem onSelect={() => actions.update({ visible: !entry.visible })}>
              {entry.visible ? <EyeOff /> : <Eye />} {entry.visible ? "Hide from resume" : "Show on resume"}
            </DropdownMenuItem>
            <DropdownMenuItem onSelect={actions.duplicate}>
              <Copy /> Duplicate
            </DropdownMenuItem>
            <DropdownMenuItem disabled={index === 0} onSelect={() => actions.move(-1)}>
              <ArrowUp /> Move up
            </DropdownMenuItem>
            <DropdownMenuItem disabled={index === count - 1} onSelect={() => actions.move(1)}>
              <ArrowDown /> Move down
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem destructive onSelect={actions.remove}>
              <Trash2 /> Delete
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      {expanded && (
        <div id={`${id}-body`} className="grid grid-cols-1 gap-x-4 gap-y-4 border-t border-border px-4 pb-5 pt-4 sm:grid-cols-2">
          {text("title", section.type === "skills" || section.type === "projects" || section.type === "languages" || !has("subtitle"))}
          {section.type === "education" && text("field")}
          {text("subtitle", section.type === "education")}
          {section.type !== "education" && text("field")}
          {text("location")}
          {has("startDate") && (
            <Field label={fields.startDate!.label} htmlFor={`${id}-start`}>
              <MonthYearPicker id={`${id}-start`} label={fields.startDate!.label} value={entry.startDate} onChange={(v) => actions.update({ startDate: v })} />
            </Field>
          )}
          {has("endDate") && (
            <Field label={fields.endDate!.label} htmlFor={`${id}-end`} error={rangeError ?? undefined}>
              <MonthYearPicker id={`${id}-end`} label={fields.endDate!.label} value={entry.endDate} disabled={entry.current} invalid={Boolean(rangeError)} onChange={(v) => actions.update({ endDate: v })} />
            </Field>
          )}
          {has("current") && (
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <Checkbox checked={entry.current} onCheckedChange={(c) => actions.update({ current: c === true, endDate: c === true ? "" : entry.endDate })} />
              {fields.current!.label}
            </label>
          )}
          {text("url", true)}
          {has("description") && (
            <Field label={fields.description!.label} htmlFor={`${id}-description`} hint={fields.description!.hint} className="sm:col-span-2">
              <Textarea
                id={`${id}-description`}
                value={entry.description}
                placeholder={fields.description!.placeholder}
                rows={2}
                className="field-sizing-content min-h-16"
                onChange={(e) => actions.update({ description: e.target.value }, `${id}.description`)}
              />
            </Field>
          )}
          {has("tags") && (
            <Field label={fields.tags!.label} htmlFor={`${id}-tags`} className="sm:col-span-2" hint="Press Enter or comma to add. Paste a comma-separated list to add many.">
              <TagInput id={`${id}-tags`} value={entry.tags} placeholder={fields.tags!.placeholder} onChange={(tags) => actions.update({ tags })} aria-describedby={`${id}-tags-hint`} />
            </Field>
          )}
          {has("bullets") && (
            <div className="space-y-2 sm:col-span-2">
              <div className="flex items-baseline justify-between">
                <span className="text-[13px] font-medium">{fields.bullets!.label}</span>
              </div>
              {fields.bullets!.hint && <p className="text-xs text-muted-foreground">{fields.bullets!.hint}</p>}
              <BulletEditor id={`${id}-bullets`} label={fields.bullets!.label} bullets={entry.bullets} onChange={(bullets, group) => actions.update({ bullets }, group)} />
            </div>
          )}
        </div>
      )}
    </div>
  );
}
