import type { LucideIcon } from "lucide-react";
import {
  Award,
  BadgeCheck,
  BookOpen,
  Briefcase,
  FileText,
  FolderGit2,
  GraduationCap,
  HandHeart,
  Languages,
  LayoutList,
  Library,
  Sparkles,
  Users,
} from "lucide-react";
import type { ResumeEntry, SectionType } from "./resume";

export type EntryField = Exclude<keyof ResumeEntry, "id" | "visible">;

export interface FieldSpec {
  label: string;
  placeholder?: string;
  hint?: string;
}

export interface SectionTypeConfig {
  type: SectionType;
  label: string;
  defaultTitle: string;
  description: string;
  icon: LucideIcon;
  /** "text" sections hold a paragraph; "list" sections hold entries. */
  mode: "text" | "list";
  /** Entry fields shown in the editor, in order. */
  fields: Partial<Record<EntryField, FieldSpec>>;
  /** Label for the add-entry button. */
  addLabel: string;
  /** Short line shown in the entry list when the title is empty. */
  emptyTitle: string;
  /** Can multiple instances exist? */
  repeatable: boolean;
}

const dateFields = {
  startDate: { label: "Start date" },
  endDate: { label: "End date" },
} satisfies Partial<Record<EntryField, FieldSpec>>;

export const SECTION_CONFIG: Record<SectionType, SectionTypeConfig> = {
  summary: {
    type: "summary",
    label: "Professional summary",
    defaultTitle: "Summary",
    description: "Two to four sentences about who you are and the value you bring.",
    icon: FileText,
    mode: "text",
    fields: {},
    addLabel: "",
    emptyTitle: "",
    repeatable: false,
  },
  experience: {
    type: "experience",
    label: "Work experience",
    defaultTitle: "Experience",
    description: "Roles, responsibilities and measurable achievements.",
    icon: Briefcase,
    mode: "list",
    addLabel: "Add position",
    emptyTitle: "Untitled position",
    repeatable: false,
    fields: {
      title: { label: "Job title", placeholder: "Senior Product Designer" },
      subtitle: { label: "Employer", placeholder: "Northwind Labs" },
      location: { label: "Location", placeholder: "Berlin, Germany · Remote" },
      ...dateFields,
      current: { label: "I currently work here" },
      description: { label: "Context", placeholder: "Optional one-line context about the team or product.", hint: "Optional. Keep it to one sentence." },
      bullets: { label: "Achievements", hint: "Start with an action verb and quantify results where you can." },
    },
  },
  education: {
    type: "education",
    label: "Education",
    defaultTitle: "Education",
    description: "Degrees, diplomas and relevant academic details.",
    icon: GraduationCap,
    mode: "list",
    addLabel: "Add education",
    emptyTitle: "Untitled qualification",
    repeatable: false,
    fields: {
      title: { label: "Qualification", placeholder: "BSc" },
      field: { label: "Field of study", placeholder: "Computer Science" },
      subtitle: { label: "Institution", placeholder: "University of Edinburgh" },
      location: { label: "Location", placeholder: "Edinburgh, UK" },
      ...dateFields,
      current: { label: "Currently studying" },
      bullets: { label: "Details", hint: "Honours, thesis, relevant coursework or activities." },
    },
  },
  skills: {
    type: "skills",
    label: "Skills",
    defaultTitle: "Skills",
    description: "Group related skills, e.g. Languages, Frameworks, Tools.",
    icon: Sparkles,
    mode: "list",
    addLabel: "Add skill group",
    emptyTitle: "Untitled group",
    repeatable: false,
    fields: {
      title: { label: "Group name", placeholder: "Frontend", hint: "Leave empty to show skills without a heading." },
      tags: { label: "Skills", placeholder: "Type a skill and press Enter" },
    },
  },
  projects: {
    type: "projects",
    label: "Projects",
    defaultTitle: "Projects",
    description: "Notable personal, open-source or professional projects.",
    icon: FolderGit2,
    mode: "list",
    addLabel: "Add project",
    emptyTitle: "Untitled project",
    repeatable: false,
    fields: {
      title: { label: "Project name", placeholder: "Toolnest CLI" },
      subtitle: { label: "Role or organisation", placeholder: "Creator & maintainer" },
      url: { label: "Link", placeholder: "https://github.com/you/project" },
      ...dateFields,
      description: { label: "Description", placeholder: "What it does and why it matters." },
      tags: { label: "Technologies", placeholder: "Type a technology and press Enter" },
      bullets: { label: "Highlights" },
    },
  },
  certifications: {
    type: "certifications",
    label: "Certifications",
    defaultTitle: "Certifications",
    description: "Professional certificates and licences.",
    icon: BadgeCheck,
    mode: "list",
    addLabel: "Add certification",
    emptyTitle: "Untitled certification",
    repeatable: false,
    fields: {
      title: { label: "Certification", placeholder: "AWS Certified Solutions Architect" },
      subtitle: { label: "Issuer", placeholder: "Amazon Web Services" },
      startDate: { label: "Issued" },
      endDate: { label: "Expires" },
      url: { label: "Credential URL", placeholder: "https://…" },
    },
  },
  languages: {
    type: "languages",
    label: "Languages",
    defaultTitle: "Languages",
    description: "Spoken languages and proficiency.",
    icon: Languages,
    mode: "list",
    addLabel: "Add language",
    emptyTitle: "Untitled language",
    repeatable: false,
    fields: {
      title: { label: "Language", placeholder: "Spanish" },
      subtitle: { label: "Proficiency", placeholder: "Professional working proficiency (C1)" },
    },
  },
  awards: {
    type: "awards",
    label: "Awards & achievements",
    defaultTitle: "Awards",
    description: "Recognition, honours and competitive results.",
    icon: Award,
    mode: "list",
    addLabel: "Add award",
    emptyTitle: "Untitled award",
    repeatable: false,
    fields: {
      title: { label: "Award", placeholder: "Design Excellence Award" },
      subtitle: { label: "Awarded by", placeholder: "Product Hunt" },
      startDate: { label: "Date" },
      description: { label: "Description" },
    },
  },
  volunteer: {
    type: "volunteer",
    label: "Volunteer experience",
    defaultTitle: "Volunteering",
    description: "Community work, mentoring and non-profit roles.",
    icon: HandHeart,
    mode: "list",
    addLabel: "Add volunteer role",
    emptyTitle: "Untitled role",
    repeatable: false,
    fields: {
      title: { label: "Role", placeholder: "Mentor" },
      subtitle: { label: "Organisation", placeholder: "Code Club" },
      location: { label: "Location" },
      ...dateFields,
      current: { label: "Ongoing" },
      bullets: { label: "Contributions" },
    },
  },
  publications: {
    type: "publications",
    label: "Publications",
    defaultTitle: "Publications",
    description: "Papers, articles, books and talks.",
    icon: Library,
    mode: "list",
    addLabel: "Add publication",
    emptyTitle: "Untitled publication",
    repeatable: false,
    fields: {
      title: { label: "Title", placeholder: "Designing for Offline-First" },
      subtitle: { label: "Publisher or venue", placeholder: "Smashing Magazine" },
      startDate: { label: "Published" },
      url: { label: "Link" },
      description: { label: "Summary" },
    },
  },
  courses: {
    type: "courses",
    label: "Courses",
    defaultTitle: "Courses",
    description: "Training, bootcamps and online courses.",
    icon: BookOpen,
    mode: "list",
    addLabel: "Add course",
    emptyTitle: "Untitled course",
    repeatable: false,
    fields: {
      title: { label: "Course", placeholder: "Machine Learning Specialization" },
      subtitle: { label: "Provider", placeholder: "Coursera" },
      startDate: { label: "Completed" },
      url: { label: "Link" },
    },
  },
  references: {
    type: "references",
    label: "References",
    defaultTitle: "References",
    description: "Only include references with their permission.",
    icon: Users,
    mode: "list",
    addLabel: "Add reference",
    emptyTitle: "Unnamed reference",
    repeatable: false,
    fields: {
      title: { label: "Name", placeholder: "Dr. Amara Okafor" },
      subtitle: { label: "Position & company", placeholder: "VP Engineering, Northwind" },
      field: { label: "Relationship", placeholder: "Former manager" },
      description: { label: "Contact details", placeholder: "amara@example.com · +44 20 7946 0000" },
    },
  },
  custom: {
    type: "custom",
    label: "Custom section",
    defaultTitle: "Custom section",
    description: "Anything else: interests, patents, speaking, affiliations…",
    icon: LayoutList,
    mode: "list",
    addLabel: "Add entry",
    emptyTitle: "Untitled entry",
    repeatable: true,
    fields: {
      title: { label: "Title" },
      subtitle: { label: "Subtitle" },
      location: { label: "Location" },
      ...dateFields,
      url: { label: "Link" },
      description: { label: "Description" },
      bullets: { label: "Bullet points" },
      tags: { label: "Tags" },
    },
  },
};

/** Order offered in the "Add section" menu. */
export const ADDABLE_SECTIONS: SectionType[] = [
  "summary",
  "experience",
  "education",
  "skills",
  "projects",
  "certifications",
  "languages",
  "awards",
  "volunteer",
  "publications",
  "courses",
  "references",
  "custom",
];
