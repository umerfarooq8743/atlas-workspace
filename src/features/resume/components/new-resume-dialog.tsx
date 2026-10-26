"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { toast } from "sonner";
import { Check, FileText, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/primitives";
import { usePreferences } from "@/hooks/use-preferences";
import { describeStorageError } from "@/lib/storage/errors";
import { zodResolver } from "@/lib/validation/zod-resolver";
import { cn } from "@/lib/utils";
import { TEMPLATE_IDS, type TemplateId } from "../schemas/resume";
import { cloneResumeWithNewIds, createResume } from "../services/operations";
import { resumeRepository } from "../services/resume-repository";
import { SAMPLE_DEVELOPER_RESUME, SAMPLE_RESUME } from "../services/sample-data";
import { TEMPLATE_LIST, TEMPLATES } from "../templates/registry";
import { ResumeThumbnail } from "./template-thumbnail";

const schema = z.object({
  title: z.string().trim().min(1, "Give your resume a name").max(120, "Keep it under 120 characters"),
  start: z.enum(["blank", "example", "example-dev"]),
  templateId: z.enum(TEMPLATE_IDS),
  pageSize: z.enum(["A4", "Letter"]),
});
type Values = z.infer<typeof schema>;

export function NewResumeDialog({ open, onOpenChange, initialTemplate }: { open: boolean; onOpenChange: (open: boolean) => void; initialTemplate?: TemplateId }) {
  const router = useRouter();
  const [prefs] = usePreferences();
  const form = useForm<Values>({
    resolver: zodResolver(schema),
    defaultValues: { title: "My resume", start: "blank", templateId: initialTemplate ?? "modern", pageSize: prefs.defaultPageSize },
  });

  useEffect(() => {
    if (open) form.reset({ title: "My resume", start: "blank", templateId: initialTemplate ?? "modern", pageSize: prefs.defaultPageSize });
  }, [open, initialTemplate, prefs.defaultPageSize, form]);

  const submit = form.handleSubmit(async (values) => {
    const settings = { templateId: values.templateId, pageSize: values.pageSize, accentColor: TEMPLATES[values.templateId].defaultAccent };
    const doc =
      values.start === "blank"
        ? createResume({ title: values.title, settings })
        : cloneResumeWithNewIds(values.start === "example" ? SAMPLE_RESUME : SAMPLE_DEVELOPER_RESUME, {
            title: values.title,
            settings: { ...SAMPLE_RESUME.settings, ...settings },
          });
    try {
      const saved = await resumeRepository.create(doc);
      onOpenChange(false);
      router.push(`/resume/edit/?id=${encodeURIComponent(saved.id)}`);
    } catch (err) {
      toast.error(describeStorageError(err));
    }
  });

  const template = useWatch({ control: form.control, name: "templateId" });
  const start = useWatch({ control: form.control, name: "start" });
  const previewBase = start === "example-dev" ? SAMPLE_DEVELOPER_RESUME : SAMPLE_RESUME;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="xl">
        <form onSubmit={submit} noValidate className="flex min-h-0 flex-col">
          <DialogHeader>
            <DialogTitle>Create a resume</DialogTitle>
            <DialogDescription>Pick a starting point and template. You can change the template at any time without losing content.</DialogDescription>
          </DialogHeader>
          <DialogBody className="grid gap-6 md:grid-cols-[1fr_15rem]">
            <div className="space-y-5">
              <Field label="Resume name" htmlFor="new-resume-title" error={form.formState.errors.title?.message} hint="Only you see this, e.g. “Product roles 2026”.">
                <Input id="new-resume-title" autoFocus {...form.register("title")} aria-invalid={Boolean(form.formState.errors.title) || undefined} />
              </Field>
              <Controller
                control={form.control}
                name="start"
                render={({ field }) => (
                  <fieldset>
                    <legend className="mb-2 text-[13px] font-medium">Start from</legend>
                    <div className="grid gap-2 sm:grid-cols-3">
                      {[
                        { value: "blank", label: "Blank", desc: "Empty sections", icon: FileText },
                        { value: "example", label: "Design example", desc: "Product designer", icon: Sparkles },
                        { value: "example-dev", label: "Engineer example", desc: "Software engineer", icon: Sparkles },
                      ].map((o) => (
                        <label
                          key={o.value}
                          className={cn(
                            "flex cursor-pointer items-start gap-2.5 rounded-lg border p-3 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-ring/40",
                            field.value === o.value ? "border-primary bg-primary-soft/50" : "border-border hover:bg-accent",
                          )}
                        >
                          <input type="radio" className="sr-only" name="start" value={o.value} checked={field.value === o.value} onChange={() => field.onChange(o.value)} />
                          <o.icon className="mt-0.5 size-4 text-primary" aria-hidden />
                          <span>
                            <span className="block text-sm font-medium">{o.label}</span>
                            <span className="block text-xs text-muted-foreground">{o.desc}</span>
                          </span>
                        </label>
                      ))}
                    </div>
                  </fieldset>
                )}
              />
              <Controller
                control={form.control}
                name="templateId"
                render={({ field }) => (
                  <fieldset>
                    <legend className="mb-2 text-[13px] font-medium">Template</legend>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4" role="radiogroup" aria-label="Template">
                      {TEMPLATE_LIST.map((t) => (
                        <button
                          key={t.id}
                          type="button"
                          role="radio"
                          aria-checked={field.value === t.id}
                          onClick={() => field.onChange(t.id)}
                          className={cn("relative rounded-md border px-2.5 py-2 text-left text-xs font-medium transition-colors", field.value === t.id ? "border-primary bg-primary-soft/50" : "border-border hover:bg-accent")}
                        >
                          <span className="mb-1.5 block h-1 w-6 rounded-full" style={{ background: t.defaultAccent }} aria-hidden />
                          {t.name}
                          {field.value === t.id && <Check className="absolute right-2 top-2 size-3.5 text-primary" aria-hidden />}
                        </button>
                      ))}
                    </div>
                  </fieldset>
                )}
              />
              <Controller
                control={form.control}
                name="pageSize"
                render={({ field }) => (
                  <div className="flex items-center gap-3">
                    <span className="text-[13px] font-medium">Page size</span>
                    <Segmented
                      label="Page size"
                      value={field.value}
                      onValueChange={field.onChange}
                      options={[
                        { value: "A4", label: "A4" },
                        { value: "Letter", label: "US Letter" },
                      ]}
                    />
                  </div>
                )}
              />
            </div>
            <div className="hidden md:block">
              <p className="mb-2 text-[13px] font-medium">Preview</p>
              <div className="overflow-hidden rounded-md border border-border shadow-paper">
                <ResumeThumbnail doc={{ ...previewBase, settings: { ...previewBase.settings, templateId: template, accentColor: TEMPLATES[template].defaultAccent } }} />
              </div>
              <p className="mt-2 text-xs text-muted-foreground">{TEMPLATES[template].description}</p>
            </div>
          </DialogBody>
          <DialogFooter>
            <Button variant="secondary" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="submit" variant="primary" loading={form.formState.isSubmitting}>
              Create resume
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
