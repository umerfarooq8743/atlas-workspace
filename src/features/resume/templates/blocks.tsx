import type { ReactNode } from "react";
import type { ResumeEntry, ResumeSection } from "../schemas/resume";
import { SECTION_CONFIG } from "../schemas/section-config";
import { displayUrl, formatDateRange, normalizeUrl, type ContactItem } from "../utils/format";
import type { ResumeView } from "./view-model";

/**
 * A block is the smallest unit the paginator places on a page.
 * `keepWithNext` glues a block to the following one (e.g. a section
 * heading to its first entry, an entry header to its first bullet).
 */
export interface Block {
  key: string;
  node: ReactNode;
  keepWithNext?: boolean;
}

export interface TemplateBlocks {
  header: ReactNode | null;
  main: Block[];
  sidebar: Block[];
}


/* --------------------------------- Contacts ---------------------------------- */

const TECH_PREFIX: Partial<Record<ContactItem["key"], string>> = {
  email: "@",
  phone: "tel",
  location: "loc",
  website: "web",
  linkedin: "in",
  github: "gh",
  portfolio: "www",
};

function ContactLink({ item, tech, links = true }: { item: ContactItem; tech: boolean; links?: boolean }) {
  const content =
    tech ? (
      <>
        <span className="rt-contact-prefix">{TECH_PREFIX[item.key]}</span>
        {item.value}
      </>
    ) : (
      item.value
    );
  return item.href && links ? (
    <a className="rt-contact" href={item.href}>
      {content}
    </a>
  ) : (
    <span className="rt-contact">{content}</span>
  );
}

function ContactLine({ view }: { view: ResumeView }) {
  if (view.contacts.length === 0) return null;
  return (
    <div className="rt-contacts">
      {view.contacts.map((c, i) => (
        <span key={c.key} className="rt-contact-item">
          {i > 0 && <span className="rt-sep" aria-hidden />}
          <ContactLink item={c} tech={view.template.features.tech} links={view.links} />
        </span>
      ))}
    </div>
  );
}

/* ---------------------------------- Headers ---------------------------------- */

function Name({ view }: { view: ResumeView }) {
  return <h1 className="rt-name">{view.doc.profile.fullName || "Your Name"}</h1>;
}

function Headline({ view }: { view: ResumeView }) {
  const headline = view.doc.profile.headline.trim();
  if (!headline) return null;
  return <p className="rt-headline">{view.template.features.tech ? `// ${headline}` : headline}</p>;
}

/** Profile photo, or initials when the template expects a photo but none was added. */
function Photo({ view }: { view: ResumeView }) {
  const treatment = view.template.look?.photo;
  if (!treatment || treatment === "none") return null;
  const src = view.doc.profile.photo;
  const initials =
    view.doc.profile.fullName
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0]!.toUpperCase())
      .join("") || "•";
  return (
    <div className="rt-photo" data-shape={treatment}>
      {src ? <img src={src} alt="" /> : <span className="rt-initials">{initials}</span>}
    </div>
  );
}

export function TemplateHeader({ view }: { view: ResumeView }): ReactNode {
  const { layout, features } = view.template;
  if (layout.headerInSidebar) return null;
  const showContacts = !layout.contactsInSidebar;

  if (features.header === "split") {
    return (
      <header className="rt-header rt-header-split">
        <Photo view={view} />
        <div className="rt-header-main">
          <Name view={view} />
          <Headline view={view} />
        </div>
        {showContacts && view.contacts.length > 0 && (
          <div className="rt-header-contacts">
            {view.contacts.map((c) => (
              <ContactLink key={c.key} item={c} tech={view.template.features.tech} links={view.links} />
            ))}
          </div>
        )}
      </header>
    );
  }

  return (
    <header className="rt-header">
      <Photo view={view} />
      <div className="rt-header-main">
        <Name view={view} />
        <Headline view={view} />
        {showContacts && <ContactLine view={view} />}
      </div>
    </header>
  );
}

function SidebarIdentity({ view }: { view: ResumeView }) {
  return (
    <div className="rt-side-identity">
      <Photo view={view} />
      <Name view={view} />
      <Headline view={view} />
    </div>
  );
}

function SidebarContacts({ view }: { view: ResumeView }) {
  if (view.contacts.length === 0) return null;
  return (
    <div className="rt-block rt-side-contacts">
      <h2 className="rt-section-title">
        <span>Contact</span>
      </h2>
      <ul className="rt-contact-list">
        {view.contacts.map((c) => (
          <li key={c.key}>
            <span className="rt-contact-label">{c.label}</span>
            <ContactLink item={c} tech={view.template.features.tech} links={view.links} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------------------------------- Entries ---------------------------------- */

interface EntryParts {
  primary: string;
  secondary: string;
  dates: string;
  location: string;
}

function entryParts(section: ResumeSection, entry: ResumeEntry, view: ResumeView): EntryParts {
  const format = view.doc.settings.dateFormat;
  const dates = formatDateRange(entry, format, section.type === "education" ? "Present" : "Present");
  switch (section.type) {
    case "education": {
      const qualification = [entry.title.trim(), entry.field.trim()].filter(Boolean).join(", ");
      return { primary: qualification || entry.subtitle, secondary: qualification ? entry.subtitle : "", dates, location: entry.location };
    }
    case "references":
      return { primary: entry.title, secondary: [entry.subtitle, entry.field].filter((v) => v.trim()).join(" · "), dates: "", location: "" };
    default:
      return { primary: entry.title, secondary: entry.subtitle, dates, location: entry.location };
  }
}

function EntryHead({ section, entry, view }: { section: ResumeSection; entry: ResumeEntry; view: ResumeView }) {
  const parts = entryParts(section, entry, view);
  const inline = view.template.features.entry === "inline";
  const url = entry.url.trim();
  const link = url ? (
    view.links ? (
      <a className="rt-entry-url" href={normalizeUrl(url)}>
        {displayUrl(url)}
      </a>
    ) : (
      <span className="rt-entry-url">{displayUrl(url)}</span>
    )
  ) : null;

  return (
    <div className="rt-entry">
      {inline ? (
        <>
          <div className="rt-entry-row">
            <p className="rt-entry-heading">
              {parts.primary && <span className="rt-entry-title">{parts.primary}</span>}
              {parts.primary && parts.secondary && <span className="rt-entry-joiner"> · </span>}
              {parts.secondary && <span className="rt-entry-sub">{parts.secondary}</span>}
            </p>
            {parts.dates && <span className="rt-entry-date">{parts.dates}</span>}
          </div>
          {(parts.location || link) && (
            <div className="rt-entry-row rt-entry-row-2">
              <span className="rt-entry-loc">{parts.location}</span>
              {link}
            </div>
          )}
        </>
      ) : (
        <>
          <div className="rt-entry-row">
            <p className="rt-entry-title">{parts.primary}</p>
            {parts.dates && <span className="rt-entry-date">{parts.dates}</span>}
          </div>
          {(parts.secondary || parts.location || link) && (
            <div className="rt-entry-row rt-entry-row-2">
              <span className="rt-entry-sub">{parts.secondary}</span>
              {parts.location ? <span className="rt-entry-loc">{parts.location}</span> : link}
            </div>
          )}
          {parts.location && link && <div className="rt-entry-row rt-entry-row-2">{link}</div>}
        </>
      )}
      {entry.description.trim() && <p className="rt-entry-desc">{entry.description.trim()}</p>}
      {entry.tags.length > 0 && section.type !== "skills" && (
        <p className="rt-entry-tags">
          {entry.tags.map((t, i) => (
            <span key={`${t}-${i}`} className="rt-tag">
              {t}
            </span>
          ))}
        </p>
      )}
    </div>
  );
}

function SkillGroup({ entry, view }: { entry: ResumeEntry; view: ResumeView }) {
  const chips = view.template.features.skills === "chips";
  return (
    <div className={chips ? "rt-skill rt-skill-chips" : "rt-skill"}>
      {entry.title.trim() && <span className="rt-skill-name">{entry.title.trim()}</span>}
      {chips ? (
        <span className="rt-skill-tags">
          {entry.tags.map((t, i) => (
            <span key={`${t}-${i}`} className="rt-chip">
              {t}
            </span>
          ))}
        </span>
      ) : (
        <span className="rt-skill-tags">{entry.tags.join(", ")}</span>
      )}
    </div>
  );
}

function CompactEntry({ section, entry, view }: { section: ResumeSection; entry: ResumeEntry; view: ResumeView }) {
  const dates = formatDateRange(entry, view.doc.settings.dateFormat);
  const url = entry.url.trim();
  return (
    <div className="rt-compact-entry">
      <p>
        <span className="rt-entry-title">{entry.title}</span>
        {entry.subtitle.trim() && (
          <span className="rt-entry-sub">
            {section.type === "languages" ? " — " : ", "}
            {entry.subtitle}
          </span>
        )}
        {dates && <span className="rt-entry-date rt-inline-date">{dates}</span>}
      </p>
      {url &&
        (view.links ? (
          <a className="rt-entry-url" href={normalizeUrl(url)}>
            {displayUrl(url)}
          </a>
        ) : (
          <span className="rt-entry-url">{displayUrl(url)}</span>
        ))}
      {entry.description.trim() && <p className="rt-entry-desc">{entry.description.trim()}</p>}
    </div>
  );
}

const COMPACT_TYPES = new Set(["languages", "certifications", "courses", "awards"]);

/* ---------------------------------- Sections --------------------------------- */

function SectionTitle({ section }: { section: ResumeSection }) {
  return (
    <h2 className="rt-section-title">
      <span>{section.title.trim() || SECTION_CONFIG[section.type].defaultTitle}</span>
    </h2>
  );
}

function block(key: string, node: ReactNode, keepWithNext = false, className = ""): Block {
  return {
    key,
    keepWithNext,
    node: <div className={`rt-block ${className}`.trim()}>{node}</div>,
  };
}

export function sectionBlocks(section: ResumeSection, view: ResumeView, inSidebar: boolean): Block[] {
  const blocks: Block[] = [];
  const sideLabels = view.template.features.sideLabels && !inSidebar;
  const compactList = COMPACT_TYPES.has(section.type) || (inSidebar && section.type !== "skills");

  // Each content block is wrapped so side-label templates can place the title in a gutter.
  const wrap = (key: string, node: ReactNode, keepWithNext: boolean, first: boolean, className = ""): Block => {
    if (!sideLabels) return block(key, node, keepWithNext, className);
    return block(
      key,
      <div className="rt-sl">
        <div className="rt-sl-label">{first ? <SectionTitle section={section} /> : null}</div>
        <div className="rt-sl-body">{node}</div>
      </div>,
      keepWithNext,
      className,
    );
  };

  if (!sideLabels) blocks.push(block(`${section.id}-title`, <SectionTitle section={section} />, true, "rt-block-title"));

  let first = true;
  if (SECTION_CONFIG[section.type].mode === "text") {
    const paragraphs = section.content.split(/\n{2,}/).map((p) => p.trim()).filter(Boolean);
    paragraphs.forEach((p, i) => {
      blocks.push(wrap(`${section.id}-p${i}`, <p className="rt-text">{p}</p>, false, first, i === 0 ? "rt-block-first" : ""));
      first = false;
    });
    return blocks;
  }

  if (section.type === "skills") {
    section.items.forEach((entry, i) => {
      blocks.push(wrap(`${entry.id}`, <SkillGroup entry={entry} view={view} />, false, first, i === 0 ? "rt-block-first rt-block-skill" : "rt-block-skill"));
      first = false;
    });
    return blocks;
  }

  section.items.forEach((entry, index) => {
    const entryClass = index === 0 ? "rt-block-first rt-block-entry" : "rt-block-entry";
    if (compactList) {
      blocks.push(wrap(entry.id, <CompactEntry section={section} entry={entry} view={view} />, false, first, `${entryClass} rt-block-compact`));
      first = false;
      return;
    }
    const bullets = entry.bullets;
    blocks.push(wrap(`${entry.id}-head`, <EntryHead section={section} entry={entry} view={view} />, bullets.length > 0, first, entryClass));
    first = false;
    bullets.forEach((b, bi) => {
      blocks.push(
        wrap(
          `${entry.id}-b${bi}`,
          <ul className="rt-bullets">
            <li>{b}</li>
          </ul>,
          false,
          false,
          bi === bullets.length - 1 ? "rt-block-bullet rt-block-bullet-last" : "rt-block-bullet",
        ),
      );
    });
  });
  return blocks;
}

export function buildTemplateBlocks(view: ResumeView): TemplateBlocks {
  const { layout } = view.template;
  const header = <TemplateHeader view={view} />;
  if (layout.kind === "single") {
    return {
      header: layout.headerInSidebar ? null : header,
      main: view.sections.flatMap((s) => sectionBlocks(s, view, false)),
      sidebar: [],
    };
  }
  const sidebarTypes = new Set(layout.sidebarSections ?? []);
  const sidebar: Block[] = [];
  if (layout.headerInSidebar) sidebar.push({ key: "identity", node: <div className="rt-block"><SidebarIdentity view={view} /></div> });
  if (layout.contactsInSidebar && view.contacts.length > 0) sidebar.push({ key: "contacts", node: <SidebarContacts view={view} /> });
  const main: Block[] = [];
  for (const s of view.sections) {
    if (sidebarTypes.has(s.type)) sidebar.push(...sectionBlocks(s, view, true));
    else main.push(...sectionBlocks(s, view, false));
  }
  return { header: layout.headerInSidebar ? null : header, main, sidebar };
}
