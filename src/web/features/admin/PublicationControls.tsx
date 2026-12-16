import { useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  apiFetch,
  type PresentationBundleResponse,
  type PublicPresentationResponse,
} from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Badge } from "@/components/ui/badge";
import { PublishImpactReview } from "./PublishImpactReview";
import { confirmWebsiteReview, type WebsiteReviewBinding } from "../../../shared/publicationReviewGuard";
import { formatLocalDateTime } from "@/lib/utils";
import { legalContentErrors } from "../../../shared/legalContent";
import { websitePublicationErrors } from "../../../shared/websiteValidation";
import { reviewWebsiteDraftTransfer } from "../../../shared/websiteDraftTransfer";
import type { SitePagesConfig, HeroConfig } from "../../../shared/presentation";

export function PublicationControls({
  accountId,
  response,
  unsaved,
  onImport,
}: {
  accountId: string;
  response?: PresentationBundleResponse;
  unsaved: boolean;
  onImport: (pages: SitePagesConfig, hero: HeroConfig, reviewedRevision: number) => Promise<void>;
}) {
  const importFile = useRef<HTMLInputElement>(null);
  const importTrigger = useRef<HTMLButtonElement>(null);
  const homeTrigger = useRef<HTMLButtonElement>(null);
  const client = useQueryClient();
  const [review, setReview] = useState<"publish" | string | null>(null);
  const [reviewedPublish, setReviewedPublish] = useState<WebsiteReviewBinding | null>(null);
  const [nativeReviewAcknowledged, setNativeReviewAcknowledged] = useState(false);
  const [showHistory, setShowHistory] = useState(false);
  const [importReview, setImportReview] = useState<{ accountId: string; revision: number; result: ReturnType<typeof reviewWebsiteDraftTransfer> } | null>(null);
  const { data: publicContent, isError: deliveryError } = useQuery<PublicPresentationResponse>({
    queryKey: ["public-presentation"],
    queryFn: () => apiFetch("/api/public/presentation"),
    staleTime: 60_000,
  });
  const [importPending, setImportPending] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const status = response?.publication;
  const [homeReview, setHomeReview] = useState<{ accountId: string; revision: number } | null>(null);
  const [homeFailure, setHomeFailure] = useState<string | null>(null);
  const [checkingCurrent, setCheckingCurrent] = useState(false);
  const validHomeReview = Boolean(homeReview && homeReview.accountId === accountId &&
    homeReview.revision === status?.revision && !unsaved);
  const homeReceipt = useQuery<{
    ok: boolean; scope: "home"; revision: number; digest: string; homeChanged: boolean; heroChanged: boolean;
  }>({
    queryKey: ["pages-home-publication-review", accountId, homeReview?.revision],
    queryFn: () => apiFetch("/api/admin/pages-editor?scope=home"),
    enabled: validHomeReview,
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
  const mutation = useMutation({
    mutationFn: ({ reviewedRevision, ...action }: { action: string; restoreId?: string; scopeDigest?: string; reviewedRevision?: number }) =>
      apiFetch<PresentationBundleResponse>("/api/admin/pages-editor", {
        method: "POST",
        body: JSON.stringify({ ...action, expectedRevision: reviewedRevision ?? status?.revision }),
      }),
    onSuccess: (result, action) => {
      client.setQueryData(["pages-editor", accountId], result);
      void client.invalidateQueries({ queryKey: ["public-presentation"] });
      void client.invalidateQueries({ queryKey: ["public-status"] });
      setReview(null);
      setHomeReview(null);
      toast.success(
        action.action === "publish-home"
          ? result.publication?.operationalSyncPending
            ? "Home published. Other drafts stay private; the legacy copy still needs synchronization."
            : "Home published. Other saved edits remain private."
          : result.publication?.operationalSyncPending
          ? "Website published. Service settings still need synchronization."
          : "Website publication confirmed.",
      );
    },
    onError: (error: Error, action) => {
      if (action.action === "publish-home") setHomeFailure(error.message);
      else toast.error(error.message);
    },
  });
  if (!status) return null;
  const publishConfirmation = confirmWebsiteReview({
    reviewed: reviewedPublish,
    current: { accountId, revision: status.revision },
    unsaved,
    impact: status.graphImpact,
    nativeReviewAcknowledged,
  });
  const hasUnverifiedImpact = Boolean(status.graphImpact?.truncated || status.graphImpact?.routes.some(route => route.unverifiedChanges > 0));
  const errors = response?.bundle.pages ? [...legalContentErrors(response.bundle.pages), ...websitePublicationErrors(response.bundle.pages)] : [];
  const exportDraft = () => {
    const blob = new Blob(
      [
        JSON.stringify(
          {
            schema: 1,
            pages: response?.bundle.pages,
            hero: response?.bundle.hero,
          },
          null,
          2,
        ),
      ],
      { type: "application/json" },
    );
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = "everfall-website-draft.json";
    anchor.click();
    URL.revokeObjectURL(url);
  };
  return (
    <Card>
      <CardHeader className="px-3 py-2.5 sm:px-4 sm:py-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <CardTitle>Website publishing</CardTitle>
          <Badge variant="secondary">
            {unsaved
              ? "Unsaved edits"
              : status.hasDraft
                ? "Draft saved"
                : "Published"}
          </Badge>
        </div>
      </CardHeader>
      <CardContent className="space-y-3 px-3 pb-3 sm:px-4 sm:pb-4">
        <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs text-muted-foreground">Published</dt>
            <dd className="mt-0.5 break-words font-medium">
              {formatLocalDateTime(status.active.publishedAt)}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Content delivery</dt>
            <dd className="mt-0.5 break-words font-medium">
              {deliveryError ? "Delivery status unavailable" : !publicContent ? "Checking delivery…" : publicContent.source === "packaged" ? "Packaged fallback" : publicContent.source === "published" || publicContent.source === "current" ? "Published content" : "Delivery source unknown"}
            </dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Draft coverage</dt>
            <dd className="mt-0.5 break-words font-medium">
              {status.pageCount} pages · {status.moduleCount} sections
            </dd>
          </div>
        </dl>
        {status.hasDraft && (
          <p className="text-sm text-muted-foreground">
            Changes saved privately
            {status.changedPages.length ? `: ${status.changedPages.join(", ")}` : ""}
            . Publish when ready.
          </p>
        )}
        {status.operationalSyncPending && (
          <div
            role="status"
            className="space-y-2 rounded-md border border-border p-3 text-sm"
          >
            <p>
              The website is published. Shared service settings will keep their
              previous values until synchronization succeeds.
            </p>
            <Button
              size="sm"
              variant="outline"
              disabled={mutation.isPending}
              onClick={() => mutation.mutate({ action: "sync" })}
            >
              Retry service synchronization
            </Button>
          </div>
        )}
        <div className="flex flex-wrap gap-1.5">
          <Button
            size="sm"
            disabled={unsaved || !status.hasDraft || mutation.isPending}
            onClick={() => {
              setReviewedPublish({ accountId, revision: status.revision });
              setNativeReviewAcknowledged(false);
              setReview("publish");
            }}
          >
            Review & publish
          </Button>
          <Button ref={homeTrigger} size="sm" variant="outline"
            disabled={unsaved || !status.hasDraft || mutation.isPending || importPending}
            onClick={() => { setHomeFailure(null); setHomeReview({ accountId, revision: status.revision }); }}>
            Review Home only
          </Button>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowHistory(!showHistory)}
            aria-expanded={showHistory}
          >
            Publication history
          </Button>
          <Button size="sm" variant="ghost" disabled={unsaved} onClick={exportDraft}>
            Export saved draft
          </Button>
          <Button ref={importTrigger} size="sm" variant="ghost" disabled={unsaved || mutation.isPending} onClick={() => importFile.current?.click()}>Import draft</Button>
          <input ref={importFile} type="file" accept="application/json,.json" className="sr-only" aria-label="Import website draft" onChange={async event => {
            const file = event.target.files?.[0]; event.target.value = "";
            if (!file) return;
            try {
              if (file.size > 2 * 1024 * 1024) throw new Error("Choose a website export smaller than 2 MB.");
              if (!response?.bundle) throw new Error("Load the saved website draft before importing.");
              const result = reviewWebsiteDraftTransfer(JSON.parse(await file.text()), response.bundle);
              setImportError(null);
              setImportReview({ accountId, revision: status.revision, result });
            } catch (error) { toast.error(error instanceof Error ? error.message : "The draft could not be imported."); }
          }} />
        </div>
        <Dialog open={Boolean(homeReview)} onOpenChange={open => { if (!open && !mutation.isPending && !checkingCurrent) setHomeReview(null); }}>
          <DialogContent className="max-h-[90dvh] overflow-y-auto" onCloseAutoFocus={event => {
            if (homeTrigger.current && !homeTrigger.current.disabled) {
              event.preventDefault();
              homeTrigger.current.focus();
            }
          }}>
            <DialogHeader>
              <DialogTitle>Review Home-only publication</DialogTitle>
              <DialogDescription>
                Publish saved Home and Hero settings only. Other pages, shared settings and Studio layout edits stay private.
              </DialogDescription>
            </DialogHeader>
            {!validHomeReview || (homeReceipt.data && homeReceipt.data.revision !== homeReview?.revision) ? (
              <p role="alert">The saved website changed. Close this review and start a new one.</p>
            ) : homeReceipt.isError ? (
              <p role="alert">{homeReceipt.error.message}</p>
            ) : homeReceipt.isFetching || !homeReceipt.data ? (
              <p role="status">Checking the saved Home changes.</p>
            ) : (
              <dl className="grid grid-cols-2 gap-2 text-sm">
                <dt>Home settings</dt><dd>{homeReceipt.data.homeChanged ? "Included changes" : "Unchanged"}</dd>
                <dt>Hero settings</dt><dd>{homeReceipt.data.heroChanged ? "Included changes" : "Unchanged"}</dd>
              </dl>
            )}
            {homeFailure && <div role="alert" className="space-y-2 text-sm">
              <p>{homeFailure}</p>
              <p>Check the latest publication before trying again.</p>
            </div>}
            <DialogFooter>
              {homeFailure && <Button variant="outline" disabled={checkingCurrent} onClick={async () => {
                setCheckingCurrent(true);
                try {
                  const latest = await apiFetch<PresentationBundleResponse>("/api/admin/pages-editor");
                  client.setQueryData(["pages-editor", accountId], latest);
                  void client.invalidateQueries({ queryKey: ["public-presentation"] });
                  setHomeReview(null);
                } catch (error) {
                  setHomeFailure(error instanceof Error ? error.message : "Could not check the current publication.");
                } finally { setCheckingCurrent(false); }
              }}>{checkingCurrent ? "Checking…" : "Check latest publication"}</Button>}
              <Button variant="outline" disabled={mutation.isPending || checkingCurrent} onClick={() => setHomeReview(null)}>Keep editing</Button>
              <Button disabled={!validHomeReview || homeReceipt.isFetching || homeReceipt.isError || !homeReceipt.data?.digest ||
                homeReceipt.data.revision !== homeReview?.revision || Boolean(homeFailure) || mutation.isPending}
                onClick={() => {
                  const receipt = homeReceipt.data;
                  if (!validHomeReview || !receipt || receipt.revision !== homeReview?.revision || homeFailure || mutation.isPending) return;
                  mutation.mutate({ action: "publish-home", scopeDigest: receipt.digest, reviewedRevision: receipt.revision });
                }}>{mutation.isPending ? "Publishing Home…" : "Publish Home only"}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        <Dialog open={Boolean(importReview)} onOpenChange={open => { if (!open && !importPending) setImportReview(null); }}>
          <DialogContent className="max-h-[90dvh] overflow-y-auto" onCloseAutoFocus={event => {
            if (importTrigger.current && !importTrigger.current.disabled) {
              event.preventDefault();
              importTrigger.current.focus();
            }
          }}>
            <DialogHeader>
              <DialogTitle>Review website draft import</DialogTitle>
              <DialogDescription>
                Review differences from your saved pages and hero. Applying saves the import as a private draft.
                This file does not contain Studio graphs or media files. Applying does not publish to the live website.
              </DialogDescription>
            </DialogHeader>
            {importReview && (importReview.accountId !== accountId || importReview.revision !== status.revision || unsaved || mutation.isPending) ? (
              <p role="alert" className="text-sm">The editor changed while this file was being reviewed. Close this review and import the file again.</p>
            ) : importReview && (
              <div className="space-y-2 text-sm">
                {importReview.result.changedAreas.length ? (
                  <ul className="list-disc space-y-1 pl-5 capitalize" aria-label="Changed areas">
                    {importReview.result.changedAreas.map(area => <li key={area}>{area}</li>)}
                  </ul>
                ) : <p>No effective changes to pages or hero.</p>}
                {importReview.result.normalized && <p>Some file values will be adjusted or omitted. After applying, inspect your private draft before publishing.</p>}
              </div>
            )}
            {importError && <p role="alert" className="text-sm text-destructive">{importError}</p>}
            <DialogFooter>
              <Button variant="outline" disabled={importPending} onClick={() => setImportReview(null)}>Cancel import</Button>
              <Button disabled={!importReview?.result.changedAreas.length || importReview.accountId !== accountId ||
                importReview.revision !== status.revision || unsaved || mutation.isPending || importPending}
                onClick={async () => {
                  if (!importReview || importReview.accountId !== accountId || importReview.revision !== status.revision ||
                    unsaved || mutation.isPending || importPending || !importReview.result.changedAreas.length) return;
                  setImportPending(true);
                  setImportError(null);
                  try {
                    await onImport(importReview.result.pages, importReview.result.hero, importReview.revision);
                    setImportReview(null);
                    toast.success("Imported into your private draft. Review before publishing.");
                  } catch (error) {
                    setImportError(error instanceof Error ? error.message : "The draft could not be imported.");
                  } finally {
                    setImportPending(false);
                  }
                }}>{importPending ? "Saving draft…" : "Apply to private draft"}</Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
        {showHistory && (
          <div className="space-y-3 border-t border-border pt-4">
            <p className="text-xs text-muted-foreground">
              Packaged fallback: revision {response?.packagedVersion}. Recent
              published revisions are available below.
            </p>
            {status.history.map((item) => (
              <div
                key={item.id}
                className="flex flex-wrap items-center justify-between gap-2 text-sm"
              >
                <span>
                  {formatLocalDateTime(item.publishedAt)} ·{" "}
                  {item.id.slice(0, 8)}
                  {item.id === status.active.id ? " · Current" : ""}
                </span>
                <Button
                  size="sm"
                  variant="outline"
                  disabled={
                    unsaved ||
                    mutation.isPending ||
                    item.id === status.active.id
                  }
                  onClick={() => setReview(item.id)}
                >
                  Restore revision
                </Button>
              </div>
            ))}
          </div>
        )}
        <Dialog
          open={Boolean(review)}
          onOpenChange={(open) => {
            if (!open && !mutation.isPending) setReview(null);
          }}
        >
          <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
            <DialogHeader>
              <DialogTitle>
                {review === "publish"
                  ? "Publish saved website draft?"
                  : "Restore this website revision?"}
              </DialogTitle>
              <DialogDescription>
                {review === "publish"
                  ? "This publishes saved page content, navigation, and supported appearance settings. Experimental composition is not a live preview; review the native previews of built-in pages before continuing."
                  : status.hasDraft
                    ? "This restores the selected website content as a new published revision. Your saved draft, store records, and Discord destinations are preserved."
                    : "This restores the selected website content as a new published revision. Store records and Discord destinations are preserved. This does not roll back the app code."}
              </DialogDescription>
            </DialogHeader>
            {review === "publish" && <PublishImpactReview impact={status.graphImpact} />}
            {review === "publish" && publishConfirmation === "stale" && (
              <p role="alert" className="rounded-md border border-amber-500/40 bg-amber-500/10 p-2 text-sm">
                The saved draft changed after this review opened, or you have unsaved edits. Close this review and open it again from the saved draft.
              </p>
            )}
            {review === "publish" && publishConfirmation !== "stale" && hasUnverifiedImpact && (
              <label className="flex items-start gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 p-2 text-sm">
                <input type="checkbox" className="mt-0.5" checked={nativeReviewAcknowledged}
                  onChange={event => setNativeReviewAcknowledged(event.target.checked)} />
                <span>I reviewed the native previews and understand that some live effects could not be verified.</span>
              </label>
            )}
            {review === "publish" && Boolean(status.changes?.length) && <details className="max-h-80 overflow-auto rounded-md border border-border p-3"><summary className="cursor-pointer text-sm font-medium">Review changed fields ({status.changes!.length}{status.changes!.length === 200 ? "+" : ""})</summary><div className="mt-3 space-y-4">{status.changes!.map((change,index) => <div key={index} className="space-y-2 border-t border-border pt-3 text-sm"><p className="font-medium capitalize">{change.field}</p><p className="break-words text-muted-foreground"><span className="font-medium">Before: </span>{change.before || "Empty"}</p><p className="break-words"><span className="font-medium">After: </span>{change.after || "Empty"}</p></div>)}</div></details>}
            {review === "publish" && errors.length > 0 && (
              <div role="alert" className="text-sm text-destructive">
                {errors.join(" ")}
              </div>
            )}
            <DialogFooter>
              <Button
                variant="outline"
                disabled={mutation.isPending}
                onClick={() => setReview(null)}
              >
                Keep editing
              </Button>
              <Button
                disabled={
                  mutation.isPending ||
                  (review === "publish" && (errors.length > 0 || publishConfirmation !== "ready"))
                }
                onClick={() => {
                  if (review === "publish") {
                    if (!reviewedPublish || errors.length > 0 || publishConfirmation !== "ready") return;
                    mutation.mutate({ action: "publish", reviewedRevision: reviewedPublish.revision });
                  } else if (review) {
                    mutation.mutate({ action: "rollback", restoreId: review });
                  }
                }}
              >
                {mutation.isPending ? "Publishing…" : "Publish website"}
              </Button>
            </DialogFooter>
          </DialogContent>
        </Dialog>
      </CardContent>
    </Card>
  );
}
