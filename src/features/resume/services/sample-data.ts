import { RESUME_SCHEMA_VERSION, type ResumeDocument, type ResumeSection } from "../schemas/resume";
import { DEFAULT_SETTINGS } from "./operations";

/*
 * Fictional sample content. Ids are stable so the template gallery can be
 * rendered at build time without hydration mismatches.
 */

const section = (id: string, partial: Omit<ResumeSection, "id" | "visible" | "content" | "items"> & Partial<ResumeSection>): ResumeSection => ({
  id,
  visible: true,
  content: "",
  items: [],
  ...partial,
});

const entry = (id: string, fields: Partial<ResumeSection["items"][number]>) => ({
  id,
  visible: true,
  title: "",
  subtitle: "",
  field: "",
  location: "",
  startDate: "",
  endDate: "",
  current: false,
  url: "",
  description: "",
  bullets: [],
  tags: [],
  ...fields,
});

export const SAMPLE_RESUME: ResumeDocument = {
  id: "sample-resume",
  kind: "resume",
  schemaVersion: RESUME_SCHEMA_VERSION,
  title: "Sample — Product Designer",
  createdAt: 0,
  updatedAt: 0,
  settings: { ...DEFAULT_SETTINGS },
  profile: {
    fullName: "Zoë Marchetti-Okafor",
    headline: "Senior Product Designer · Design Systems",
    email: "zoe.marchetti@example.com",
    phone: "+44 20 7946 0321",
    location: "London, United Kingdom",
    website: "zoemarchetti.design",
    linkedin: "linkedin.com/in/zoemarchetti",
    github: "",
    portfolio: "",
    photo: "",
  },
  sections: [
    section("s-summary", {
      type: "summary",
      title: "Summary",
      content:
        "Product designer with 9 years of experience shipping B2B and fintech products. I lead design systems that help teams move faster, and I pair research with rapid prototyping to turn ambiguous problems into measurable outcomes.",
    }),
    section("s-exp", {
      type: "experience",
      title: "Experience",
      items: [
        entry("e1", {
          title: "Senior Product Designer",
          subtitle: "Northwind Payments",
          location: "London · Hybrid",
          startDate: "2021-03",
          current: true,
          bullets: [
            "Led the redesign of merchant onboarding, cutting time-to-first-payment from 6 days to 2.",
            "Built and governed a cross-platform design system adopted by 14 product teams.",
            "Introduced continuous discovery rituals; 30+ customer interviews per quarter.",
          ],
        }),
        entry("e2", {
          title: "Product Designer",
          subtitle: "Lumen Health",
          location: "Amsterdam, Netherlands",
          startDate: "2017-09",
          endDate: "2021-02",
          bullets: [
            "Designed the clinician scheduling app used by 2,400 practitioners across 3 countries.",
            "Raised task success in usability tests from 64% to 91% through iterative prototyping.",
          ],
        }),
        entry("e3", {
          title: "UX Designer",
          subtitle: "Studio Kettle",
          location: "Milan, Italy",
          startDate: "2015-06",
          endDate: "2017-08",
          bullets: ["Delivered web and mobile projects for 20+ clients in retail and hospitality."],
        }),
      ],
    }),
    section("s-edu", {
      type: "education",
      title: "Education",
      items: [
        entry("ed1", {
          title: "MA",
          field: "Interaction Design",
          subtitle: "Politecnico di Milano",
          location: "Milan, Italy",
          startDate: "2013",
          endDate: "2015",
        }),
      ],
    }),
    section("s-skills", {
      type: "skills",
      title: "Skills",
      items: [
        entry("sk1", { title: "Design", tags: ["Product strategy", "Interaction design", "Design systems", "Prototyping"] }),
        entry("sk2", { title: "Research", tags: ["Interviews", "Usability testing", "Journey mapping"] }),
        entry("sk3", { title: "Tools", tags: ["Figma", "Framer", "HTML & CSS", "Notion"] }),
      ],
    }),
    section("s-lang", {
      type: "languages",
      title: "Languages",
      items: [
        entry("l1", { title: "English", subtitle: "Native" }),
        entry("l2", { title: "Italian", subtitle: "Native" }),
        entry("l3", { title: "Dutch", subtitle: "Professional (B2)" }),
      ],
    }),
  ],
};

export const SAMPLE_DEVELOPER_RESUME: ResumeDocument = {
  ...SAMPLE_RESUME,
  id: "sample-developer",
  title: "Sample — Software Engineer",
  profile: {
    fullName: "Kenji Takahashi",
    headline: "Staff Software Engineer · Distributed Systems",
    email: "kenji.t@example.dev",
    phone: "+1 415 555 0142",
    location: "San Francisco, CA",
    website: "",
    linkedin: "linkedin.com/in/kenjitakahashi",
    github: "github.com/kenjit",
    portfolio: "kenji.dev",
    photo: "",
  },
  sections: [
    section("d-summary", {
      type: "summary",
      title: "Summary",
      content:
        "Engineer focused on reliable, observable backend platforms. 10 years building payment and data infrastructure in Go, Rust and TypeScript; mentor and open-source maintainer.",
    }),
    section("d-skills", {
      type: "skills",
      title: "Technical skills",
      items: [
        entry("dsk1", { title: "Languages", tags: ["Go", "Rust", "TypeScript", "SQL"] }),
        entry("dsk2", { title: "Platform", tags: ["Kubernetes", "PostgreSQL", "Kafka", "AWS"] }),
      ],
    }),
    section("d-exp", {
      type: "experience",
      title: "Experience",
      items: [
        entry("de1", {
          title: "Staff Software Engineer",
          subtitle: "Cascade Systems",
          location: "San Francisco, CA",
          startDate: "2020-01",
          current: true,
          bullets: [
            "Designed an event-sourced ledger processing 40M transactions/day at 99.99% availability.",
            "Reduced p99 API latency by 63% by introducing request coalescing and adaptive caching.",
            "Mentored 8 engineers; two promoted to senior within 18 months.",
          ],
        }),
        entry("de2", {
          title: "Senior Software Engineer",
          subtitle: "Brightline Data",
          location: "Seattle, WA",
          startDate: "2016-04",
          endDate: "2019-12",
          bullets: [
            "Built the streaming ingestion pipeline (Kafka, Go) replacing nightly batch jobs.",
            "Cut infrastructure spend by $1.2M/year through workload right-sizing.",
          ],
        }),
      ],
    }),
    section("d-proj", {
      type: "projects",
      title: "Open source",
      items: [
        entry("dp1", {
          title: "quill-rs",
          subtitle: "Creator & maintainer",
          url: "github.com/kenjit/quill-rs",
          description: "Zero-copy structured logging library for Rust with 3k+ GitHub stars.",
          tags: ["Rust", "Tracing"],
        }),
      ],
    }),
    section("d-edu", {
      type: "education",
      title: "Education",
      items: [entry("de-1", { title: "BSc", field: "Computer Science", subtitle: "University of Washington", startDate: "2010", endDate: "2014" })],
    }),
  ],
};
