"use client";

import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { Copy, FileUser, MoreHorizontal, PenLine, PenTool, Plus, Trash2 } from "lucide-react";
import { RenameDialog } from "@/components/dialogs/rename-dialog";
import { PageContainer, PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { useConfirm } from "@/components/ui/confirm";
import { Badge, EmptyState, Skeleton } from "@/components/ui/display";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/menu";
import { BANNER_PRESETS, presetFor } from "@/config/banner-presets";
import { deleteBannerWithAssets } from "@/features/documents/services/library";
import { useCollection } from "@/hooks/use-repository";
import { describeStorageError } from "@/lib/storage/errors";
import { formatRelativeTime } from "@/lib/utils";
import { bannerRepository, type BannerDesign } from "../schemas/banner";
import { NewBannerDialog } from "./new-banner-dialog";

export function BannerLibrary() {
  const { items, loading, error } = useCollection(bannerRepository);
  const params = useSearchParams();
  const router = useRouter();
  const confirm = useConfirm();
  const [localDialog, setLocalDialog] = useState<null | "blank" | "resume">(null);
  const [renaming, setRenaming] = useState<BannerDesign | null>(null);

  // "?new=1" and "?from=resume" open the matching dialog directly.
  const urlDialog = params.get("new") === "1" ? "blank" : params.get("from") === "resume" ? "resume" : null;
  const dialog = localDialog ?? urlDialog;
  const setDialog = (d: null | "blank" | "resume") => {
    setLocalDialog(d);
    if (!d && urlDialog) router.replace("/banners/");
  };

  return (
    <PageContainer width="wide">
      <PageHeader
        icon={<PenTool />}
        title="Banner Studio"
        description="Design LinkedIn, YouTube, X and Instagram graphics in your browser. Export crisp PNG, JPEG or WebP at exact platform sizes."
        actions={
          <>
            <Button variant="secondary" onClick={() => setDialog("resume")}>
              <FileUser /> From my resume
            </Button>
            <Button variant="primary" onClick={() => setDialog("blank")}>
              <Plus /> New design
            </Button>
          </>
        }
      />
      {error && <p className="mt-6 text-sm text-destructive">{error}</p>}
      <div className="mt-8">
        {loading ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[0, 1, 2].map((i) => (
              <Skeleton key={i} className="aspect-video" />
            ))}
          </div>
        ) : items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-border-strong bg-surface/60">
            <EmptyState
              icon={<PenTool />}
              title="No designs yet"
              description="Start from a template sized for your platform, or generate a personal-brand banner from your resume."
              action={
                <>
                  <Button variant="primary" onClick={() => setDialog("blank")}>
                    <Plus /> New design
                  </Button>
                  <Button variant="secondary" onClick={() => setDialog("resume")}>
                    <FileUser /> From my resume
                  </Button>
                </>
              }
            />
          </div>
        ) : (
          <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {items.map((b) => (
              <li key={b.id} className="group overflow-hidden rounded-xl border border-border bg-card shadow-xs transition-all hover:-translate-y-0.5 hover:shadow-md">
                <Link href={`/banners/edit/?id=${encodeURIComponent(b.id)}`} className="checkerboard flex aspect-video items-center justify-center p-3" aria-label={`Open ${b.title}`}>
                  {b.thumbnail ? <img src={b.thumbnail} alt="" className="max-h-full max-w-full rounded-sm shadow-sm" /> : <PenTool className="size-8 text-muted-foreground" />}
                </Link>
                <div className="flex items-start gap-2 border-t border-border p-3">
                  <div className="min-w-0 flex-1">
                    <Link href={`/banners/edit/?id=${encodeURIComponent(b.id)}`} className="block truncate text-sm font-semibold hover:text-primary">
                      {b.title}
                    </Link>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {b.width} × {b.height} · {formatRelativeTime(b.updatedAt)}
                    </p>
                    <Badge className="mt-2">{presetFor(b.presetId)?.platform ?? "Custom"}</Badge>
                  </div>
                  <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                      <Button size="icon-sm" variant="subtle" aria-label={`Actions for ${b.title}`}>
                        <MoreHorizontal />
                      </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent>
                      <DropdownMenuItem onSelect={() => setRenaming(b)}>
                        <PenLine /> Rename
                      </DropdownMenuItem>
                      <DropdownMenuItem onSelect={() => bannerRepository.duplicate(b.id).then(() => toast.success("Design duplicated")).catch((e) => toast.error(describeStorageError(e)))}>
                        <Copy /> Duplicate
                      </DropdownMenuItem>
                      <DropdownMenuSeparator />
                      <DropdownMenuItem
                        destructive
                        onSelect={async () => {
                          if (await confirm({ title: `Delete “${b.title}”?`, description: "The design and any images only it uses will be removed from this browser.", confirmLabel: "Delete", tone: "destructive" })) {
                            await deleteBannerWithAssets(b.id).then(() => toast.success("Design deleted")).catch((e) => toast.error(describeStorageError(e)));
                          }
                        }}
                      >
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
      <section className="mt-14" aria-labelledby="sizes">
        <h2 id="sizes" className="text-sm font-semibold">
          Supported sizes
        </h2>
        <ul className="mt-3 flex flex-wrap gap-2">
          {BANNER_PRESETS.map((p) => (
            <li key={p.id} className="rounded-full border border-border bg-surface px-3 py-1 text-xs text-muted-foreground">
              {p.label} <span className="tabular-nums">{p.width}×{p.height}</span>
            </li>
          ))}
        </ul>
      </section>
      <NewBannerDialog key={dialog ?? "closed"} open={dialog !== null} fromResume={dialog === "resume"} initialPreset={urlDialog && !localDialog ? (params.get("preset") ?? undefined) : undefined} onOpenChange={(o) => !o && setDialog(null)} />
      <RenameDialog
        open={Boolean(renaming)}
        onOpenChange={(o) => !o && setRenaming(null)}
        initialValue={renaming?.title ?? ""}
        title="Rename design"
        onSubmit={async (t) => {
          if (renaming) await bannerRepository.rename(renaming.id, t).catch((e) => toast.error(describeStorageError(e)));
        }}
      />
    </PageContainer>
  );
}
