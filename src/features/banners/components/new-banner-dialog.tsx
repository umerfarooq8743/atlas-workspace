"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { FileUser } from "lucide-react";
import { BANNER_PRESETS, CUSTOM_SIZE_LIMITS, presetFor } from "@/config/banner-presets";
import { Button } from "@/components/ui/button";
import { Callout } from "@/components/ui/display";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input, NativeSelect } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/primitives";
import { resumeRepository } from "@/features/resume/services/resume-repository";
import type { ResumeDocument } from "@/features/resume/schemas/resume";
import { describeStorageError } from "@/lib/storage/errors";
import { cn } from "@/lib/utils";
import { bannerRepository, createBanner } from "../schemas/banner";
import { bannerContentFromResume, type ResumeFieldChoice } from "../services/resume-content";
import { BANNER_CATEGORIES, BANNER_TEMPLATES, BLANK_TEMPLATE, contentFor, templateById, type BannerCategory } from "../templates";
import { TemplatePreview } from "./template-preview";

export function NewBannerDialog({ open, onOpenChange, fromResume = false, initialPreset }: { open: boolean; onOpenChange: (o: boolean) => void; fromResume?: boolean; initialPreset?: string }) {
  const router = useRouter();
  const [presetId, setPresetId] = useState(initialPreset && presetFor(initialPreset) ? initialPreset : "linkedin-profile");
  // Once the user picks a size, choosing a template no longer changes it.
  const [sizeTouched, setSizeTouched] = useState(Boolean(initialPreset));
  const [category, setCategory] = useState<BannerCategory | "all">("all");
  const [custom, setCustom] = useState({ width: 1600, height: 900 });
  const [templateId, setTemplateId] = useState("professional");
  const [title, setTitle] = useState("");
  const [resumes, setResumes] = useState<ResumeDocument[]>([]);
  const [resumeId, setResumeId] = useState<string>("");
  const [fields, setFields] = useState<ResumeFieldChoice>({ name: true, title: true, skills: true, url: true, contacts: false });
  const [busy, setBusy] = useState(false);

  // The parent remounts this dialog (via key) for each opening, so state starts fresh.
  useEffect(() => {
    if (!open || !fromResume) return;
    let active = true;
    resumeRepository.list().then(
      (r) => {
        if (!active) return;
        setResumes(r);
        setResumeId(r[0]?.id ?? "");
      },
      () => active && setResumes([]),
    );
    return () => {
      active = false;
    };
  }, [open, fromResume]);

  const preset = presetFor(presetId);
  const size = preset ? { width: preset.width, height: preset.height } : custom;
  const resume = resumes.find((r) => r.id === resumeId);
  const resumeContent = useMemo(() => (fromResume && resume ? bannerContentFromResume(resume, fields) : null), [fromResume, resume, fields]);
  const sizeValid = size.width >= CUSTOM_SIZE_LIMITS.min && size.width <= CUSTOM_SIZE_LIMITS.max && size.height >= CUSTOM_SIZE_LIMITS.min && size.height <= CUSTOM_SIZE_LIMITS.max;
  const allTemplates = fromResume ? BANNER_TEMPLATES.filter((t) => t.category === "personal" || t.category === "minimal" || t.category === "creator") : [BLANK_TEMPLATE, ...BANNER_TEMPLATES];
  const templates = category === "all" ? allTemplates : allTemplates.filter((t) => t.category === category || t.category === "blank");
  const selectedTemplate = templateById(templateId);
  const content = resumeContent ?? contentFor(selectedTemplate);
  /** Until the user picks a size, each preview shows the template at its own recommended size. */
  const previewTarget = (t: { presetId?: string }) => {
    const own = !sizeTouched && t.presetId ? presetFor(t.presetId) : undefined;
    return own ? { size: { width: own.width, height: own.height }, preset: own } : { size, preset };
  };
  const chooseTemplate = (id: string) => {
    setTemplateId(id);
    const t = templateById(id);
    if (!sizeTouched && t.presetId && presetFor(t.presetId)) setPresetId(t.presetId);
  };

  const create = async () => {
    if (!sizeValid || (fromResume && !resume)) return;
    setBusy(true);
    try {
      const built = selectedTemplate.build(size, content, preset);
      const design = createBanner({
        ...size,
        presetId: preset?.id ?? "custom",
        title: title.trim() || (fromResume && resume ? `${resume.profile.fullName || resume.title} · ${preset?.label ?? "Banner"}` : `${preset?.label ?? "Custom banner"}`),
        ...built,
      });
      const saved = await bannerRepository.create(design);
      onOpenChange(false);
      router.push(`/banners/edit/?id=${encodeURIComponent(saved.id)}`);
    } catch (err) {
      toast.error(describeStorageError(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent size="xl">
        <DialogHeader>
          <DialogTitle>{fromResume ? "Create a banner from your resume" : "New design"}</DialogTitle>
          <DialogDescription>
            {fromResume ? "Toolnest reads your resume details to fill a template. Your resume is not changed; the banner is a separate, editable design." : "Choose a size and a starting template. Everything stays editable."}
          </DialogDescription>
        </DialogHeader>
        <DialogBody className="grid gap-6 md:grid-cols-[1fr_1.1fr]">
          <div className="space-y-4">
            {fromResume &&
              (resumes.length === 0 ? (
                <Callout tone="info" icon={<FileUser />} title="No resumes yet">
                  Create a resume first, then come back to turn it into a banner.
                </Callout>
              ) : (
                <>
                  <Field label="Resume" htmlFor="nb-resume">
                    <NativeSelect id="nb-resume" value={resumeId} onChange={(e) => setResumeId(e.target.value)}>
                      {resumes.map((r) => (
                        <option key={r.id} value={r.id}>
                          {r.title} {r.profile.fullName ? `· ${r.profile.fullName}` : ""}
                        </option>
                      ))}
                    </NativeSelect>
                  </Field>
                  <fieldset>
                    <legend className="mb-2 text-[13px] font-medium">Show on the banner</legend>
                    <div className="grid grid-cols-2 gap-2">
                      {(
                        [
                          ["name", "Name"],
                          ["title", "Professional title"],
                          ["skills", "Core skills"],
                          ["url", "Portfolio / website"],
                          ["contacts", "Contact links"],
                        ] as const
                      ).map(([key, label]) => (
                        <label key={key} className="flex items-center gap-2 text-sm">
                          <Checkbox checked={fields[key]} onCheckedChange={(v) => setFields((f) => ({ ...f, [key]: v === true }))} />
                          {label}
                        </label>
                      ))}
                    </div>
                  </fieldset>
                </>
              ))}
            <Field label="Size" htmlFor="nb-preset">
              <NativeSelect
                id="nb-preset"
                value={presetId}
                onChange={(e) => {
                  setPresetId(e.target.value);
                  setSizeTouched(true);
                }}
              >
                {BANNER_PRESETS.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label} · {p.width} × {p.height}
                  </option>
                ))}
                <option value="custom">Custom size…</option>
              </NativeSelect>
            </Field>
            {!preset && (
              <div className="grid grid-cols-2 gap-3">
                {(["width", "height"] as const).map((k) => (
                  <Field key={k} label={`${k === "width" ? "Width" : "Height"} (px)`} htmlFor={`nb-${k}`} error={size[k] < CUSTOM_SIZE_LIMITS.min || size[k] > CUSTOM_SIZE_LIMITS.max ? `${CUSTOM_SIZE_LIMITS.min}–${CUSTOM_SIZE_LIMITS.max}px` : undefined}>
                    <Input id={`nb-${k}`} type="number" value={custom[k]} onChange={(e) => setCustom((c) => ({ ...c, [k]: Math.round(Number(e.target.value) || 0) }))} />
                  </Field>
                ))}
              </div>
            )}
            {preset?.note && <p className="text-xs text-muted-foreground">{preset.note}</p>}
            <Field label="Name" htmlFor="nb-title" hint="Optional. Only shown in your library.">
              <Input id="nb-title" value={title} onChange={(e) => setTitle(e.target.value)} placeholder={preset?.label ?? "Custom banner"} />
            </Field>
          </div>
          <div>
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-[13px] font-medium">Template</p>
              <span className="text-xs text-muted-foreground">{allTemplates.length} designs</span>
            </div>
            <div className="scrollbar-thin -mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1 pb-1" role="group" aria-label="Template category">
              {[{ id: "all" as const, label: "All" }, ...BANNER_CATEGORIES].map((c) => (
                <button
                  key={c.id}
                  type="button"
                  aria-pressed={category === c.id}
                  onClick={() => setCategory(c.id)}
                  className={cn("h-7 shrink-0 rounded-full border px-2.5 text-xs font-medium transition-colors", category === c.id ? "border-primary bg-primary text-primary-foreground" : "border-border bg-surface text-muted-foreground hover:text-foreground")}
                >
                  {c.label}
                </button>
              ))}
            </div>
            <div className="scrollbar-thin grid max-h-[26rem] grid-cols-2 gap-3 overflow-y-auto p-0.5" role="radiogroup" aria-label="Template">
              {templates.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  role="radio"
                  aria-checked={templateId === t.id}
                  onClick={() => chooseTemplate(t.id)}
                  className={cn("overflow-hidden rounded-lg border text-left transition-all", templateId === t.id ? "border-primary ring-2 ring-primary/30" : "border-border hover:border-border-strong")}
                >
                  <TemplatePreview template={t} {...previewTarget(t)} content={resumeContent ?? contentFor(t)} />
                  <span className="block border-t border-border px-2.5 py-1.5">
                    <span className="block text-xs font-medium">{t.name}</span>
                    <span className="block truncate text-[11px] text-muted-foreground">{t.description}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        </DialogBody>
        <DialogFooter>
          <Button variant="secondary" onClick={() => onOpenChange(false)}>
            Cancel
          </Button>
          <Button variant="primary" onClick={() => void create()} loading={busy} disabled={!sizeValid || (fromResume && !resume)}>
            Create design
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
