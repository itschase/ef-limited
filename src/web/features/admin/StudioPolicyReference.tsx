import type { NativeEditorialLayout } from "../../../shared/nativeEditorialLayout";
import { LegalPageSections } from "@/features/legal/LegalPageSections";
import { ReleaseNoteCard } from "@/features/changelog/ReleaseNoteCard";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import type { CreatorProfile, LegalPageContentConfig } from "@/lib/api";
import type { PublicReleaseNote } from "../../../shared/releaseNotes";

export function StudioLegalReference({
  kind, config, creator, nativeLayout,
}: {
  kind: "terms" | "privacy";
  config: LegalPageContentConfig;
  creator?: CreatorProfile;
  nativeLayout?: NativeEditorialLayout;
}) {
  return (
    <section inert aria-label="Original legal layout" data-studio-legal-reference={kind}>
      <LegalPageSections kind={kind} config={config} creator={creator} nativeLayout={nativeLayout} previewMode />
    </section>
  );
}

/** Editor-only reference: caller owns authorization, data, timing, and provenance. */
export function StudioChangelogReference({
  heading, description, isMember, isAdmin = false, entries, state, errorMessage, refreshedAt,
}: {
  heading: string;
  description: string;
  isMember: boolean;
  isAdmin?: boolean;
  entries?: readonly PublicReleaseNote[];
  state?: "loading" | "error" | "ready";
  errorMessage?: string;
  refreshedAt?: number;
}) {
  if (!isMember) {
    return <p role="status">Sign in as a member to preview the changelog.</p>;
  }
  const publishedEntries = entries?.filter((note) => note.published);
  return (
    <>
      {state !== "loading" && state !== "error" && !entries && (
        <p role="status">Release notes were not supplied for this comparison.</p>
      )}
      <section inert aria-label="Original changelog layout" data-studio-changelog-reference>
        <header className="mb-4 flex flex-wrap items-start justify-between gap-2">
          <div>
            <h1>{heading}</h1>
            <p>{description}</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" disabled>{state === "loading" ? "Refreshing." : "Refresh Changelog"}</Button>
            {isAdmin && <Button size="sm" variant="outline" disabled>Manage Release Notes</Button>}
          </div>
        </header>
        {refreshedAt && refreshedAt > 0 ? (
          <p role="status" className="mb-4 text-xs text-muted-foreground">
            Last refreshed {new Date(refreshedAt).toLocaleTimeString()}.
            Checks for new updates every minute while this page is open.
          </p>
        ) : null}
        {state === "loading" ? <Skeleton className="h-64 w-full" />
          : state === "error" ? (
            <div role="alert" className="space-y-3 text-sm">
              {errorMessage && <p>{errorMessage}</p>}
              <Button variant="outline" disabled>Retry</Button>
            </div>
          ) : publishedEntries ? (
            <div className="mx-auto max-w-4xl space-y-6">
              {publishedEntries.length ? publishedEntries.map((note) => (
                <ReleaseNoteCard key={note.version} note={note} />
              )) : (
                <p className="text-sm text-muted-foreground">
                  New release notes will appear here when an update is published.
                </p>
              )}
            </div>
          ) : null}
      </section>
    </>
  );
}
