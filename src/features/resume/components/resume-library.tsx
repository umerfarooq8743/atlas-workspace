"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useMemo, useState } from "react";
import { toast } from "sonner";
import { Copy, FileJson, FilePlus2, FileUp, FileUser, MoreHorizontal, PenLine, Search, Trash2 } from "lucide-react";
import { RenameDialog } from "@/components/dialogs/rename-dialog";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { Badge, Callout, EmptyState, Skeleton } from "@/components/ui/display";
import { Input } from "@/components/ui/input";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/menu";
import { Select } from "@/components/ui/primitives";
import { useCollection } from "@/hooks/use-repository";
import { downloadJson, pickFiles, readFileAsText } from "@/lib/export/download";
import { describeStorageError } from "@/lib/storage/errors";
import { formatRelativeTime } from "@/lib/utils";
import { TEMPLATE_IDS, type ResumeDocument, type TemplateId } from "../schemas/resume";
import { extractResumePayload, resumeRepository, serializeResume } from "../services/resume-repository";
import { resumePdfFilename } from "../services/pdf-export";
import { TEMPLATES } from "../templates/registry";
import { NewResumeDialog } from "./new-resume-dialog";
import { ResumeThumbnail } from "./template-thumbnail";

type Sort = "updated" | "created" | "name";

export function ResumeLibrary() {
  const { items, loading, error } = useCollection(resumeRepository);
  const params = useSearchParams();
  const router = useRouter();
  const confirm = useConfirm();
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<Sort>("updated");
  const [newOpen, setNewOpen] = useState(false);
  const [renaming, setRenaming] = useState<ResumeDocument | null>(null);

  // "?new=1" and "?template=…" (from the template gallery) open the create dialog.
  const templateParam = params.get("template");
  const initialTemplate = templateParam && (TEMPLATE_IDS as readonly string[]).includes(templateParam) ? (templateParam as TemplateId) : undefined;
  const openedFromUrl = params.get("new") === "1" || Boolean(templateParam);
  const dialogOpen = newOpen || openedFromUrl;
  const setDialogOpen = (open: boolean) => {
    setNewOpen(open);
    if (!open && openedFromUrl) router.replace("/resume/");
  };

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = q ? items.filter((r) => `${r.title} ${r.profile.fullName} ${r.profile.headline}`.toLowerCase().includes(q)) : items;
    return [...filtered].sort((a, b) => (sort === "name" ? a.title.localeCompare(b.title) : sort === "created" ? b.createdAt - a.createdAt : b.updatedAt - a.updatedAt));
  }, [items, query, sort]);

  const importResume = async () => {
    const [file] = await pickFiles(".json,application/json");
    if (!file) return;
    try {
      const raw = JSON.parse(await readFileAsText(file));
      const outcome = resumeRepository.validate(extractResumePayload(raw));
      if (!outcome.ok || !outcome.value) {
        toast.error(`That file isn't a valid Toolnest resume. ${outcome.reason ?? ""}`);
        return;
      }
      let strategy: "keep-both" | "replace" = "keep-both";
      if (await resumeRepository.exists(outcome.value.id)) {
        const replace = await confirm({
          title: "This resume already exists",
          description: `“${outcome.value.title}” is already in this browser. Replace it with the imported version? Choose Cancel to import it as a separate copy instead.`,
          confirmLabel: "Replace existing",
          cancelLabel: "Import as copy",
          tone: "destructive",
        });
        strategy = replace ? "replace" : "keep-both";
      }
      await resumeRepository.importMany([outcome.value], strategy);
      toast.success(`Imported “${outcome.value.title}”`);
    } catch (err) {
      toast.error(err instanceof SyntaxError ? "That file is not valid JSON." : describeStorageError(err));
    }
  };

  const remove = async (r: ResumeDocument) => {
    const ok = await confirm({
      title: `Delete “${r.title}”?`,
      description: "This permanently removes the resume from this browser. Download a JSON backup first if you might need it.",
      confirmLabel: "Delete resume",
      tone: "destructive",
    });
    if (!ok) return;
    try {
      await resumeRepository.delete(r.id);
      toast.success("Resume deleted");
    } catch (err) {
      toast.error(describeStorageError(err));
    }
  };

  return (
    <PageContainer width="wide">
      <PageHeader
        icon={<FileUser />}
        title="Resume Builder"
        description={`Structured editing, ${TEMPLATE_IDS.length} professional templates and print-quality PDF export. Your resumes are saved only in this browser.`}
        actions={
          <>
            <Button variant="secondary" onClick={importResume}>
              <FileUp /> Import JSON
            </Button>
            <Button variant="primary" onClick={() => setNewOpen(true)}>
              <FilePlus2 /> New resume
            </Button>
          </>
        }
      />

      {error && (
        <Callout tone="destructive" title="Couldn't load resumes" className="mt-6">
          {error}
        </Callout>
      )}

      {items.length > 0 && (
        <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search resumes" aria-label="Search resumes" className="pl-9" />
          </div>
          <div className="w-44">
            <Select
              aria-label="Sort resumes"
              value={sort}
              onValueChange={(v) => setSort(v as Sort)}
              options={[
                { value: "updated", label: "Last edited" },
                { value: "created", label: "Date created" },
                { value: "name", label: "Name" },
              ]}
            />
          </div>
        </div>
      )}

      <div className="mt-6">
        {loading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="aspect-[3/4]" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border-strong bg-surface/60">
            <EmptyState
              icon={<FileUser />}
              title="Create your first resume"
              description={`Start blank or from a realistic example, then switch between ${TEMPLATE_IDS.length} templates whenever you like.`}
              action={
                <>
                  <Button variant="primary" onClick={() => setNewOpen(true)}>
                    <FilePlus2 /> New resume
                  </Button>
                  <Button asChild variant="secondary">
                    <Link href="/resume/templates/">Browse templates</Link>
                  </Button>
                </>
              }
            />
          </div>
        ) : visible.length === 0 ? (
          <EmptyState icon={<Search />} title="No matching resumes" description={`Nothing matches “${query}”.`} />
        ) : (
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {visible.map((r) => (
              <li key={r.id} className="group relative flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-md">
                <Link href={`/resume/edit/?id=${encodeURIComponent(r.id)}`} className="block bg-surface-sunken p-4 pb-0" aria-label={`Open ${r.title}`}>
                  <div className="overflow-hidden rounded-t-md shadow-paper">
                    <ResumeThumbnail doc={r} className="aspect-[210/180]" />
                  </div>
                </Link>
                <div className="flex items-start gap-2 border-t border-border p-4">
                  <div className="min-w-0 flex-1">
                    <Link href={`/resume/edit/?id=${encodeURIComponent(r.id)}`} className="block truncate text-sm font-semibold hover:text-primary">
                      {r.title}
                    </Link>
                    <p className="mt-0.5 truncate text-xs text-muted-foreground">Edited {formatRelativeTime(r.updatedAt)}</p>
                    <Badge tone="neutral" className="mt-2">
                      {TEMPLATES[r.settings.templateId].name}
                    </Badge>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button size="icon-sm" variant="subtle" aria-label={`Actions for ${r.title}`}>
                        <MoreHorizontal />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent>
                      <DropdownMenuItem onSelect={() => setRenaming(r)}>
                        <PenLine /> Rename
                      </DropdownMenuItem>
                      <DropdownMenuItem
                        onSelect={async () => {
                          try {
                            await resumeRepository.duplicate(r.id);
                            toast.success("Resume duplicated");
                          } catch (err) {
                            toast.error(describeStorageError(err));
                          }
                        }}
                      >
                        <Copy /> Duplicate
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => downloadJson(serializeResume(r), `${resumePdfFilename(r)}.toolnest-resume`)}>
                        <FileJson /> Download JSON
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem destructive onSelect={() => void remove(r)}>
                        <Trash2 /> Delete
                      </DropdownMenuItem>
                    </DropdownMenuContent>
                  </DropdownMenu>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>

      <NewResumeDialog open={dialogOpen} onOpenChange={setDialogOpen} initialTemplate={initialTemplate} />
      <RenameDialog
        open={Boolean(renaming)}
        onOpenChange={(o) => !o && setRenaming(null)}
        initialValue={renaming?.title ?? ""}
        title="Rename resume"
        onSubmit={async (title) => {
          if (!renaming) return;
          try {
            await resumeRepository.rename(renaming.id, title);
            toast.success("Renamed");
          } catch (err) {
            toast.error(describeStorageError(err));
          }
        }}
      />
    </PageContainer>
  );
}
