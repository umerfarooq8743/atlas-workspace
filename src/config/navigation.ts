import type { LucideIcon } from "lucide-react";
import { BrainCircuit, MessageSquare, Workflow, FileSpreadsheet, FileText, LayoutDashboard, Sheet, FileStack, FileUser, FolderOpen, HelpCircle, LayoutTemplate, NotebookPen, PenTool, ReceiptText, Settings, IdCard, Award, UtensilsCrossed, Megaphone, ShieldCheck, Wrench } from "lucide-react";
import { TOOL_CATEGORIES, categoryHref } from "./tool-registry";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  description?: string;
  /** Path prefixes that mark this item active. */
  match?: string[];
}

export interface NavGroup {
  label: string;
  items: NavItem[];
}

export const NAV_GROUPS: NavGroup[] = [
  {
    label: "Workspace",
    items: [
      { label: "Dashboard", href: "/dashboard/", icon: LayoutDashboard, description: "Recent documents, tools and quick starts" },
      { label: "My Documents", href: "/documents/", icon: FolderOpen, description: "Everything saved in this browser" },
      { label: "Intelligence", href: "/intelligence/", icon: BrainCircuit, description: "Local workspace reviews and evidence-based findings" },
      { label: "Ask Toolnest", href: "/intelligence/ask/", icon: MessageSquare, description: "Run predefined workspace commands" },
      { label: "Automation Studio", href: "/intelligence/automations/", icon: Workflow, description: "Preview and approve safe local workflows" },
    ],
  },
  {
    label: "Create",
    items: [
      { label: "Resume Builder", href: "/resume/", icon: FileUser, description: "Create and export resumes", match: ["/resume/edit"] },
      { label: "Resume Templates", href: "/resume/templates/", icon: LayoutTemplate, description: "Browse 40+ original designs" },
      { label: "Invoice Studio", href: "/invoices/", icon: ReceiptText, description: "Invoices, quotes and receipts with PDF export" },
      { label: "Card Studio", href: "/cards/", icon: IdCard, description: "Business cards, Nikkah & wedding invitations, Eid cards" },
      { label: "Certificates", href: "/certificates/", icon: Award, description: "Course, achievement and award certificates, in bulk" },
      { label: "Menus", href: "/menus/", icon: UtensilsCrossed, description: "Restaurant and café menus, print and TV boards" },
      { label: "Posts & Posters", href: "/marketing/", icon: Megaphone, description: "Social media posts, flyers and posters" },
      { label: "Banner Studio", href: "/banners/", icon: PenTool, description: "Design social banners", match: ["/banners/edit"] },
      { label: "Writer", href: "/writer/", icon: FileText, description: "Word-style documents with DOCX and PDF export" },
      { label: "Sheets", href: "/sheets/", icon: Sheet, description: "Spreadsheets with formulas, formatting, filters and charts" },
      { label: "Notepad & Code", href: "/notes/", icon: NotebookPen, description: "Markdown notes and a Notepad++-style code editor" },
    ],
  },
  {
    label: "Data",
    items: [{ label: "Data Import & Insights", href: "/data-import/", icon: FileSpreadsheet, description: "Import CSV/Excel, check quality, clean and chart data" }],
  },
  {
    label: "Explore tools",
    items: [
      { label: "All tools", href: "/tools/", icon: Wrench, description: "Browse every utility", match: [] },
      ...TOOL_CATEGORIES.map((c) => ({ label: c.name, href: categoryHref(c.id), icon: c.icon, description: c.description })),
    ],
  },
  {
    label: "Preferences",
    items: [
      { label: "Settings", href: "/settings/", icon: Settings },
      { label: "Help & shortcuts", href: "/help/", icon: HelpCircle },
      { label: "Privacy", href: "/privacy/", icon: ShieldCheck },
    ],
  },
];

export const MARKETING_LINKS: NavItem[] = [
  { label: "All tools", href: "/tools/", icon: Wrench },
  { label: "Resume", href: "/resume/", icon: FileUser },
  { label: "Templates", href: "/resume/templates/", icon: LayoutTemplate },
  { label: "PDF", href: "/tools/pdf/", icon: FileStack },
  { label: "Banner Studio", href: "/banners/", icon: PenTool },
  { label: "Invoices", href: "/invoices/", icon: ReceiptText },
  { label: "Cards", href: "/cards/", icon: IdCard },
  { label: "Notepad", href: "/notes/", icon: NotebookPen },
];

export function isNavActive(pathname: string, item: NavItem): boolean {
  const normalized = pathname.endsWith("/") ? pathname : `${pathname}/`;
  if (item.href === "/tools/") return normalized === "/tools/";
  if (normalized === item.href) return true;
  if (item.match?.some((m) => normalized.startsWith(m))) return true;
  // Category pages are active for their tools too.
  if (item.href.startsWith("/tools/") && normalized.startsWith(item.href)) return true;
  return false;
}
