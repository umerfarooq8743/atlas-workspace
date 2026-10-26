"use client";

import { useEffect, useRef } from "react";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { Field, fieldDescribedBy } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { zodResolver } from "@/lib/validation/zod-resolver";
import type { ResumeProfile } from "../schemas/resume";

const optionalUrl = z
  .string()
  .trim()
  .refine((v) => v === "" || /^(https?:\/\/)?([\p{L}\p{N}-]+\.)+[\p{L}]{2,}(\/\S*)?$/u.test(v), "Enter a valid web address, e.g. example.com/you");

const profileFormSchema = z.object({
  fullName: z.string().trim().max(120, "Keep your name under 120 characters"),
  headline: z.string().max(160, "Keep the headline short (under 160 characters)"),
  email: z
    .string()
    .trim()
    .refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v), "Enter a valid email address"),
  phone: z
    .string()
    .trim()
    .refine((v) => v === "" || /^[+()\d\s.-]{5,}$/.test(v), "Use digits, spaces and + ( ) - only"),
  location: z.string().max(120),
  website: optionalUrl,
  linkedin: optionalUrl,
  github: optionalUrl,
  portfolio: optionalUrl,
});

type ProfileForm = z.infer<typeof profileFormSchema>;

const FIELDS: Array<{ name: keyof ProfileForm; label: string; placeholder: string; type?: string; autoComplete?: string; wide?: boolean; hint?: string }> = [
  { name: "fullName", label: "Full name", placeholder: "Alex Morgan", autoComplete: "name", wide: true },
  { name: "headline", label: "Professional headline", placeholder: "Senior Product Designer · Fintech", wide: true, hint: "Your target role or a one-line positioning statement." },
  { name: "email", label: "Email", placeholder: "alex@example.com", type: "email", autoComplete: "email" },
  { name: "phone", label: "Phone", placeholder: "+44 20 7946 0000", type: "tel", autoComplete: "tel" },
  { name: "location", label: "Location", placeholder: "London, United Kingdom", autoComplete: "address-level2", wide: true },
  { name: "website", label: "Website", placeholder: "alexmorgan.com", type: "url", autoComplete: "url" },
  { name: "linkedin", label: "LinkedIn", placeholder: "linkedin.com/in/alexmorgan", type: "url" },
  { name: "github", label: "GitHub", placeholder: "github.com/alexmorgan", type: "url" },
  { name: "portfolio", label: "Portfolio", placeholder: "dribbble.com/alexmorgan", type: "url" },
];

function sameProfile(a: ResumeProfile, b: ResumeProfile) {
  return (Object.keys(a) as Array<keyof ResumeProfile>).every((k) => a[k] === b[k]);
}

/**
 * Personal details form (React Hook Form + Zod). Every keystroke flows to
 * the document so the preview stays live; validation messages are shown
 * inline but never block typing.
 */
export function ProfileForm({ profile, onChange }: { profile: ResumeProfile; onChange: (patch: Partial<ResumeProfile>, group: string) => void }) {
  const form = useForm<ProfileForm>({
    defaultValues: profile,
    resolver: zodResolver(profileFormSchema),
    mode: "onChange",
  });
  const values = useWatch({ control: form.control }) as ResumeProfile;
  const lastEmitted = useRef<ResumeProfile>(profile);

  // Push form edits to the document.
  useEffect(() => {
    const merged = { ...lastEmitted.current, ...values };
    if (sameProfile(merged, lastEmitted.current)) return;
    const changed = (Object.keys(merged) as Array<keyof ResumeProfile>).find((k) => merged[k] !== lastEmitted.current[k]);
    lastEmitted.current = merged;
    onChange(merged, `profile.${changed ?? "multi"}`);
  }, [values, onChange]);

  // Undo/redo or import changed the profile from outside: sync the form.
  useEffect(() => {
    if (!sameProfile(profile, lastEmitted.current)) {
      lastEmitted.current = profile;
      form.reset(profile, { keepErrors: false });
    }
  }, [profile, form]);

  const errors = form.formState.errors;

  return (
    <form className="grid grid-cols-1 gap-x-4 gap-y-5 sm:grid-cols-2" onSubmit={(e) => e.preventDefault()} noValidate>
      {FIELDS.map((f) => {
        const id = `profile-${f.name}`;
        const error = errors[f.name]?.message;
        return (
          <Field key={f.name} label={f.label} htmlFor={id} error={error} hint={f.hint} className={f.wide ? "sm:col-span-2" : undefined}>
            <Input
              id={id}
              type={f.type ?? "text"}
              placeholder={f.placeholder}
              autoComplete={f.autoComplete ?? "off"}
              aria-invalid={error ? true : undefined}
              aria-describedby={fieldDescribedBy(id, { error, hint: f.hint })}
              {...form.register(f.name)}
            />
          </Field>
        );
      })}
    </form>
  );
}
