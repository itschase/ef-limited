import type { PublicationGraphImpact } from "../../../shared/publicationGraphImpact";

export function PublishImpactReview({ impact }: { impact?: PublicationGraphImpact }) {
  if (!impact) return null;
  const { routes, truncated } = impact;
  return (
    <section aria-label="Publish impact" className="min-w-0 space-y-2 rounded-md border border-border p-3 text-sm">
      <h3 className="font-semibold">What the saved Studio edits affect</h3>
      <p className="text-xs text-muted-foreground">
        This checks saved Studio edits against the supported live-page fields. It does not compare screenshots or replace reviewing the native preview.
      </p>
      {routes.some(route => route.nonPublishedChanges > 0) && (
        <p className="rounded-md border border-amber-500/40 bg-amber-500/10 p-2 text-xs font-medium text-foreground">
          Draft-only changes will not appear on the live page.
        </p>
      )}
      {routes.length ? <ul className="space-y-2">
        {routes.map(route => (
          <li key={route.routeId} className="space-y-1 rounded-md border border-border p-2">
            <p className="break-all font-mono text-xs font-medium">{route.path || route.routeId}</p>
            <dl className="flex flex-wrap gap-x-4 gap-y-1 text-xs">
              {route.projectedChanges > 0 && <div className="flex gap-1"><dt>Live fields</dt><dd>{route.projectedChanges}</dd></div>}
              {route.nonPublishedChanges > 0 && <div className="flex gap-1 font-medium text-foreground"><dt>Draft only</dt><dd>{route.nonPublishedChanges}</dd></div>}
              {route.unverifiedChanges > 0 && <div className="flex gap-1"><dt>Not verified</dt><dd>{route.unverifiedChanges}</dd></div>}
            </dl>
            {route.examples.includes("legacyCustomRenderer") && (
              <p className="text-xs text-muted-foreground">This publication would switch this existing custom page from its original layout. Compare it with the live page before publishing.</p>
            )}
            {route.examples.some(example => example !== "legacyCustomRenderer") && (
              <p className="break-words text-xs text-muted-foreground">Examples to review: {route.examples.filter(example => example !== "legacyCustomRenderer").join(", ")}</p>
            )}
          </li>
        ))}
      </ul> : <p className="text-xs text-muted-foreground">No changed Studio fields were identified in this review.</p>}
      {truncated && <p role="status" className="text-xs text-muted-foreground">This is a partial list. Use the native previews to review the rest before publishing.</p>}
    </section>
  );
}
