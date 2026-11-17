import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";
import { Check, ShieldCheck, X } from "lucide-react";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { Callout } from "@/components/ui/display";

export const metadata: Metadata = pageMetadata({ title: "Privacy: Your Documents Stay in Your Browser", description: "Toolnest processes and stores documents locally in your browser. No accounts, no uploads and no tracking of your content.", path: "/privacy/" });

const DOES = [
  "Runs Toolnest Intelligence reviews and predefined commands locally. Scan evidence, command history and approved workflow history are saved in this browser; downloaded reports can contain private evidence.",
  "Stores resumes, notes, banners, images and snippets in your browser's IndexedDB on this device.",
  "Stores small preferences (theme, editor settings) in localStorage.",
  "Processes every tool, conversion, PDF and image export inside your browser.",
  "Lets you export portable JSON backups and import them again, on any device you choose.",
];

const DOES_NOT = [
  "Upload your documents, tool input or images to any server.",
  "Require an account, password or email address.",
  "Sync your data between devices or browsers.",
  "Encrypt local storage. Anyone with access to this browser profile can read it.",
  "Use AI services. Resume checks are local, rule-based heuristics.",
];

export default function PrivacyPage() {
  return (
    <PageContainer width="narrow">
      <PageHeader icon={<ShieldCheck />} title="Privacy" description="Toolnest is local-first. Your documents stay in your browser unless you choose to export them." />
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <section className="rounded-xl border border-border bg-surface p-5 shadow-xs" aria-labelledby="does">
          <h2 id="does" className="text-sm font-semibold">
            What Toolnest does
          </h2>
          <ul className="mt-3 space-y-2.5">
            {DOES.map((d) => (
              <li key={d} className="flex gap-2.5 text-sm text-muted-foreground">
                <Check className="mt-0.5 size-4 shrink-0 text-success" aria-hidden />
                {d}
              </li>
            ))}
          </ul>
        </section>
        <section className="rounded-xl border border-border bg-surface p-5 shadow-xs" aria-labelledby="doesnt">
          <h2 id="doesnt" className="text-sm font-semibold">
            What Toolnest doesn&apos;t do
          </h2>
          <ul className="mt-3 space-y-2.5">
            {DOES_NOT.map((d) => (
              <li key={d} className="flex gap-2.5 text-sm text-muted-foreground">
                <X className="mt-0.5 size-4 shrink-0 text-destructive" aria-hidden />
                {d}
              </li>
            ))}
          </ul>
        </section>
      </div>
      <div className="prose-atlas mt-10 max-w-none text-muted-foreground">
        <h2 className="text-foreground">Your responsibilities</h2>
        <p>
          Because nothing is stored on a server, you are responsible for keeping copies of important documents. Browsers can clear site data when you ask them to, in some private-browsing modes when the window closes, or automatically when a device is very low on storage. Use <strong>My Documents → Back up everything</strong> regularly and keep the backup file somewhere safe.
        </p>
        <h2 className="text-foreground">Shared computers</h2>
        <p>Local storage is not encrypted. On a shared or public computer, avoid saving sensitive information, or delete all local data from Settings when you&apos;re done.</p>
        <h2 className="text-foreground">Network requests</h2>
        <p>
          The application&apos;s pages, scripts and fonts are downloaded from the site that hosts Toolnest, like any website. Your document content is never part of those requests. The HTML preview tools block remote images and scripts by default so that pasted markup cannot contact third-party servers.
        </p>
        <h2 className="text-foreground">Sensitive data</h2>
        <p>Don&apos;t store passwords, API keys or other secrets in notes or snippets. Tools such as the JWT decoder and hash generator run locally, but local storage is not a secure vault.</p>
      </div>
      <Callout tone="info" className="mt-8" title="Hosting operators">
        If you deploy Toolnest yourself, your web server may keep standard access logs (IP address, pages requested). Toolnest itself adds no analytics or tracking scripts.
      </Callout>
    </PageContainer>
  );
}
