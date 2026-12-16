import { useContext, type ComponentProps } from "react";
import { NativeCanvasSelectionContext, nativeCanvasHit } from "@/components/common/nativeCanvasHit";
import { useViewPreferences } from "@/components/layout/InterfaceTools";
import { useSiteContent } from "@/lib/useSiteContent";
import { useQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import { apiFetch } from "@/lib/api";
import { useSession } from "@/features/auth/useAuthActions";
import { AppShell, HistorySignInGate, WorkspacePageBody } from "@/components/layout/AppShell";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { PublicReleaseNote } from "../../../shared/releaseNotes";
import { ReleaseNoteCard } from "./ReleaseNoteCard";
import type { AudienceRole } from "../../../shared/pageGraph";
import type { SiteContentConfig } from "../../../shared/siteContent";

export function ChangelogPage() {
  const siteCopy = useSiteContent();
  return <ChangelogSurface site={siteCopy} />;
}

export function ChangelogStudioReference({ audience, site }: { audience: AudienceRole; site: SiteContentConfig }) {
  return <ChangelogSurface site={site} previewAudience={audience} />;
}

/** Mirror member workspace density and width without importing live account actions or navigation. */
function ChangelogPreviewFrame(props: ComponentProps<typeof WorkspacePageBody>) {
  const view = useViewPreferences();
  const select = useContext(NativeCanvasSelectionContext);
  return (
    <div data-density={view.density} className="workspace-shell flex min-h-screen bg-background text-foreground">
      <WorkspacePageBody {...props} width={view.width} previewHeadingAttributes={select ? {
        "data-ef-native-selection": "changelog:heading",
        tabIndex: 0,
        role: "group",
        "aria-label": "Changelog heading and introduction",
        "aria-keyshortcuts": "Enter Space",
        onClick: event => {
          if (!event.defaultPrevented && event.button === 0)
            select(nativeCanvasHit(event.target, event.currentTarget, "data-ef-native-selection", false));
        },
        onKeyDown: event => {
          if (!event.defaultPrevented && (event.key === "Enter" || event.key === " ") &&
              select(nativeCanvasHit(event.target, event.currentTarget, "data-ef-native-selection", true))) event.preventDefault();
        },
      } : undefined} />
    </div>
  );
}

function ChangelogSurface({ site, previewAudience }: { site: SiteContentConfig; previewAudience?: AudienceRole }) {
  const { data: session, isLoading: sessionLoading } = useSession();
  const preview = previewAudience !== undefined;
  const member = Boolean(session?.user) && (!preview || (session?.authenticated === true && previewAudience !== "anonymous"));
  const Frame = preview ? ChangelogPreviewFrame : AppShell;
  const notes = useQuery<{ entries: PublicReleaseNote[] }>({
    queryKey: preview ? ["studio-release-notes", member ? session?.user?.id : "anonymous"] : ["release-notes"],
    queryFn: () => apiFetch("/api/changelog"),
    enabled: member,
    staleTime: 60_000,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
    refetchOnReconnect: true,
  });
  if (preview && previewAudience !== "anonymous" && sessionLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-background text-muted-foreground">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
      </div>
    );
  }
  if (preview && !member) return <HistorySignInGate />;

  return (
    <Frame
      title={site.changelogHeading}
      description={site.changelogDescription}
      actions={
        <>
          <Button
            size="sm"
            variant="outline"
            disabled={notes.isFetching}
            onClick={() => void notes.refetch()}
          >
            {notes.isFetching ? "Refreshing…" : "Refresh Changelog"}
          </Button>
          {!preview && session?.user?.isAdmin && (
            <Button size="sm" variant="outline" asChild>
              <Link to="/admin/changelog">Manage Release Notes</Link>
            </Button>
          )}
        </>
      }
    >
      {notes.dataUpdatedAt > 0 && (
        <p role="status" className="mb-4 text-xs text-muted-foreground">
          Last refreshed {new Date(notes.dataUpdatedAt).toLocaleTimeString()}.
          Checks for new updates every minute while this page is open.
        </p>
      )}
      {notes.isLoading ? (
        <Skeleton className="h-64 w-full" />
      ) : notes.isError ? (
        <div role="alert" className="space-y-3 text-sm">
          <p>{notes.error.message}</p>
          <Button variant="outline" onClick={() => void notes.refetch()}>
            Retry
          </Button>
        </div>
      ) : (
        <div className="mx-auto max-w-4xl space-y-6">
          {notes.data?.entries.length ? (
            notes.data.entries.map((note) => (
              <ReleaseNoteCard key={note.version} note={note} />
            ))
          ) : (
            <p className="text-sm text-muted-foreground">
              New release notes will appear here when an update is published.
            </p>
          )}
        </div>
      )}
    </Frame>
  );
}
