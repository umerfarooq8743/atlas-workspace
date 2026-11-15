"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { BookmarkPlus, Info, ShieldCheck } from "lucide-react";
import { Breadcrumbs } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Badge, Callout } from "@/components/ui/display";
import { Dialog, DialogBody, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { categoryHref, getCategory, isNewTool, relatedTools, TOOL_BY_SLUG, toolHref } from "@/config/tool-registry";
import { createSnippet, snippetRepository } from "@/features/documents/services/snippets";
import { usePreferences } from "@/hooks/use-preferences";
import { describeStorageError } from "@/lib/storage/errors";
import { ToolProvider, useToolContext } from "./tool-context";

function SaveSnippetButton() {
  const ctx = useToolContext();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  if (!ctx) return null;
  const tool = TOOL_BY_SLUG.get(ctx.slug);

  return (
    <>
      <Button
        variant="secondary"
        size="sm"
        onClick={() => {
          const { input } = ctx.read();
          if (!input.trim()) {
            toast.info("Add some input first, then save it as a snippet.");
            return;
          }
          setTitle(ctx.snippet?.title ?? `${tool?.name ?? "Tool"} snippet`);
          setOpen(true);
        }}
      >
        <BookmarkPlus /> Save snippet
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent size="sm">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!title.trim()) return;
              setBusy(true);
              try {
                const { input, secondary } = ctx.read();
                if (ctx.snippet) {
                  await snippetRepository.save({ ...ctx.snippet, title: title.trim(), input, secondary });
                  toast.success("Snippet updated");
                } else {
                  await snippetRepository.create(createSnippet({ toolSlug: ctx.slug, title: title.trim(), input, secondary }));
                  toast.success("Saved to My Documents", { action: { label: "View", onClick: () => router.push("/documents/?kind=snippet") } });
                }
                setOpen(false);
              } catch (err) {
                toast.error(describeStorageError(err));
              } finally {
                setBusy(false);
              }
            }}
          >
            <DialogHeader>
              <DialogTitle>{ctx.snippet ? "Update snippet" : "Save snippet"}</DialogTitle>
              <DialogDescription>Stores this tool&apos;s input in your browser so you can reopen it from My Documents.</DialogDescription>
            </DialogHeader>
            <DialogBody>
              <Field label="Name" htmlFor="snippet-title">
                <Input id="snippet-title" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus />
              </Field>
            </DialogBody>
            <DialogFooter>
              <Button variant="secondary" onClick={() => setOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" variant="primary" loading={busy} disabled={!title.trim()}>
                Save
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function ToolShell({ slug, children, saveable = true }: { slug: string; children: ReactNode; saveable?: boolean }) {
  const tool = TOOL_BY_SLUG.get(slug);
  const [, setPrefs] = usePreferences();

  useEffect(() => {
    setPrefs((p) => ({ recentTools: [slug, ...p.recentTools.filter((s) => s !== slug)].slice(0, 8) }));
  }, [slug, setPrefs]);

  if (!tool) return null;
  const category = getCategory(tool.category);
  const related = relatedTools(slug, 4);
  const Icon = tool.icon;

  return (
    <ToolProvider slug={slug}>
      <div className="page-enter mx-auto w-full max-w-[1500px] px-4 py-6 sm:px-6 lg:px-8" data-tone={category.tone}>
        <Breadcrumbs items={[{ label: "Tools", href: "/tools/" }, { label: category.name, href: categoryHref(category.id) }, { label: tool.name }]} className="md:hidden" />
        <div className="module-header mt-4 flex flex-col gap-4 rounded-2xl border border-border bg-surface p-5 shadow-xs sm:flex-row sm:items-start sm:justify-between sm:p-6">
          <div className="flex min-w-0 items-start gap-3">
            <div className="icon-tile size-11 shrink-0">
              <Icon className="size-5" aria-hidden />
            </div>
            <div className="min-w-0">
              <p className="eyebrow mb-2">{category.name}</p>
              <h1 className="font-display flex flex-wrap items-center gap-2 text-xl sm:text-2xl">
                {tool.name}
                {isNewTool(tool) && <Badge tone="primary">New</Badge>}
              </h1>
              <p className="mt-1 max-w-3xl text-sm text-muted-foreground text-pretty">{tool.description}</p>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Badge tone="success" className="h-7 px-2.5">
              <ShieldCheck /> Runs locally
            </Badge>
            {saveable && <SaveSnippetButton />}
          </div>
        </div>
        {tool.note && (
          <Callout tone="warning" icon={<Info />} className="mt-4">
            {tool.note}
          </Callout>
        )}
        <div className="mt-6">{children}</div>
        {related.length > 0 && (
          <aside aria-labelledby="related-tools" className="mt-12 border-t border-border pt-8">
            <h2 id="related-tools" className="text-sm font-semibold">
              Related tools
            </h2>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {related.map((t) => (
                <li key={t.slug}>
                  <Link href={toolHref(t)} data-tone={getCategory(t.category).tone} className="tone-border group flex h-full items-start gap-3 rounded-lg border border-border bg-surface p-3 transition-colors hover:bg-accent">
                    <t.icon className="tone-text mt-0.5 size-4 shrink-0" aria-hidden />
                    <span>
                      <span className="block text-sm font-medium">{t.name}</span>
                      <span className="line-clamp-2 text-xs text-muted-foreground">{t.description}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </aside>
        )}
      </div>
    </ToolProvider>
  );
}
