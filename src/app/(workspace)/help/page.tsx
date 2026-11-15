import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import Link from "next/link";
import { HelpCircle } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { Kbd } from "@/components/ui/display";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/primitives";

export const metadata: Metadata = pageMetadata({ title: "Help & Keyboard Shortcuts", description: "How to use Toolnest: keyboard shortcuts, PDF export, backups and answers to common questions.", path: "/help/" });

const SHORTCUTS: Array<{ area: string; items: Array<[string[], string]> }> = [
  { area: "Everywhere", items: [[["Ctrl", "K"], "Open search & command palette"]] },
  {
    area: "Resume editor",
    items: [
      [["Ctrl", "Z"], "Undo"],
      [["Ctrl", "Shift", "Z"], "Redo"],
      [["Ctrl", "S"], "Save now"],
      [["Ctrl", "P"], "Download PDF"],
      [["Enter"], "New bullet (in a bullet)"],
      [["Alt", "↑ / ↓"], "Reorder bullets"],
    ],
  },
  {
    area: "Tools",
    items: [
      [["Ctrl", "Shift", "C"], "Copy output"],
      [["Ctrl", "Shift", "X"], "Clear input"],
    ],
  },
  {
    area: "Notepad",
    items: [
      [["Alt", "N"], "New note"],
      [["/"], "Search notes"],
      [["Ctrl", "E"], "Toggle preview"],
      [["Ctrl", "B"], "Bold"],
      [["Ctrl", "I"], "Italic"],
      [["Ctrl", "S"], "Save now"],
    ],
  },
  {
    area: "Banner Studio",
    items: [
      [["Ctrl", "Z"], "Undo"],
      [["Ctrl", "D"], "Duplicate layer"],
      [["Ctrl", "C / V"], "Copy & paste layer"],
      [["Del"], "Delete layer"],
      [["←↑→↓"], "Nudge 1px (Shift: 10px)"],
      [["[ / ]"], "Send backward / bring forward"],
      [["Alt"], "Hold while dragging to disable snapping"],
      [["Esc"], "Deselect"],
    ],
  },
];

const FAQ = [
  {
    q: "Where are my documents stored?",
    a: "In your browser's IndexedDB storage on this device. Nothing is uploaded. Documents don't sync to other browsers or devices; use My Documents → Back up everything to keep a copy, and Import to restore it elsewhere.",
  },
  {
    q: "How do I download my resume as a PDF?",
    a: "In the resume editor choose Export → Download PDF. Toolnest opens a print-ready view and your browser's print dialog; choose “Save as PDF”. The PDF has real, selectable text and clickable links. Chrome, Edge and Safari give the most accurate results.",
  },
  {
    q: "Is my resume ATS-friendly?",
    a: "Single-column templates use real text and standard headings, which applicant tracking systems read well. Two-column templates look great but some systems read them less reliably. No tool can guarantee how a particular employer's system will parse a document.",
  },
  {
    q: "Does the Review panel use AI?",
    a: "No. It runs transparent, rule-based checks locally (missing details, date order, bullet style, repeated words). No text is sent anywhere.",
  },
  {
    q: "What happens if I clear my browser data?",
    a: "Clearing site data or using some private-browsing modes removes saved documents. Export backups regularly. In Settings you can ask the browser to treat Toolnest's storage as persistent, which makes automatic eviction less likely.",
  },
  {
    q: "Can I use Toolnest offline?",
    a: "Once a page has loaded, its tools and editors work without a connection because all processing happens locally. Pages you haven't visited yet still need to be downloaded once.",
  },
];

export default function HelpPage() {
  return (
    <PageContainer width="narrow">
      <PageHeader icon={<HelpCircle />} title="Help & keyboard shortcuts" description="On macOS, use ⌘ instead of Ctrl." />
      <section aria-labelledby="shortcuts" className="mt-8">
        <h2 id="shortcuts" className="text-lg font-semibold tracking-tight">
          Keyboard shortcuts
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          {SHORTCUTS.map((group) => (
            <div key={group.area} className="rounded-xl border border-border bg-surface p-4 shadow-xs">
              <h3 className="text-[13px] font-semibold">{group.area}</h3>
              <dl className="mt-3 space-y-2">
                {group.items.map(([keys, label]) => (
                  <div key={label} className="flex items-center justify-between gap-3 text-[13px]">
                    <dt className="text-muted-foreground">{label}</dt>
                    <dd className="flex shrink-0 gap-1">
                      {keys.map((k) => (
                        <Kbd key={k}>{k}</Kbd>
                      ))}
                    </dd>
                  </div>
                ))}
              </dl>
            </div>
          ))}
        </div>
      </section>
      <section aria-labelledby="faq" className="mt-12">
        <h2 id="faq" className="text-lg font-semibold tracking-tight">
          Frequently asked questions
        </h2>
        <Accordion type="single" collapsible className="mt-2">
          {FAQ.map((f) => (
            <AccordionItem key={f.q} value={f.q}>
              <AccordionTrigger>{f.q}</AccordionTrigger>
              <AccordionContent>{f.a}</AccordionContent>
            </AccordionItem>
          ))}
        </Accordion>
        <p className="mt-8 text-sm text-muted-foreground">
          Read more about how data is handled on the <Link href="/privacy/" className="font-medium text-primary hover:underline">privacy page</Link>.
        </p>
      </section>
    </PageContainer>
  );
}
