import type { ResumeDocument } from "@/features/resume/schemas/resume";
import { displayUrl } from "@/features/resume/utils/format";
import type { BannerContent } from "../templates";

export interface ResumeFieldChoice {
  name: boolean;
  title: boolean;
  skills: boolean;
  url: boolean;
  contacts: boolean;
}

/**
 * Reads banner content from a resume. This only reads: the resume itself
 * is never modified, and the generated banner is a separate document.
 */
export function bannerContentFromResume(resume: ResumeDocument, choice: ResumeFieldChoice, maxSkills = 4): BannerContent {
  const p = resume.profile;
  const skills = resume.sections
    .filter((s) => s.type === "skills" && s.visible)
    .flatMap((s) => s.items.filter((i) => i.visible).flatMap((i) => i.tags))
    .filter((t, i, arr) => arr.indexOf(t) === i)
    .slice(0, maxSkills);
  const url = [p.portfolio, p.website, p.github, p.linkedin].map((u) => u.trim()).find(Boolean) ?? "";
  const contacts = [p.email, p.linkedin && displayUrl(p.linkedin), p.github && displayUrl(p.github)].filter((v): v is string => Boolean(v && v.trim()));
  return {
    name: choice.name ? p.fullName.trim() || resume.title : "",
    title: choice.title ? p.headline.trim() : "",
    skills: choice.skills ? skills : [],
    url: choice.url ? displayUrl(url) : "",
    contacts: choice.contacts ? contacts : [],
  };
}
