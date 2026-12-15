import { Lock, RefreshCw, SearchX } from "lucide-react";
import type { SiteGraphDocument } from "../../../shared/pageGraph";
import { Button } from "@/components/ui/button";

export function RouteState({
  missing = false,
  kind,
  graph,
}: {
  missing?: boolean;
  kind?: "not_found" | "unavailable" | "denied";
  graph?: SiteGraphDocument;
}) {
  const resolvedKind = kind ?? (missing ? "not_found" : "unavailable");
  const authored = graph?.errorVariants?.[resolvedKind];

  const defaultHeading =
    resolvedKind === "not_found"
      ? "This page could not be found"
      : resolvedKind === "denied"
        ? "Access Restricted"
        : "This page could not be loaded";
  const defaultBody =
    resolvedKind === "not_found"
      ? "The address may have changed. Return to the homepage to find the right page."
      : resolvedKind === "denied"
        ? "Sign in with an authorized account or server Manage Server permissions to open this surface."
        : "A connection or page update may have interrupted loading. Reload to try again; saved settings are unchanged.";

  const heading = authored?.heading !== undefined ? authored.heading : defaultHeading;
  const body = authored?.body !== undefined ? authored.body : defaultBody;
  const primaryLabel =
    authored?.primaryActionLabel !== undefined
      ? authored.primaryActionLabel
      : resolvedKind === "unavailable"
        ? "Reload page"
        : "Go to homepage";
  const primaryHref =
    authored?.primaryActionHref !== undefined ? authored.primaryActionHref || "/" : "/";
  const secondaryLabel =
    authored?.secondaryActionLabel !== undefined
      ? authored.secondaryActionLabel
      : "Go to homepage";
  const IconComp = resolvedKind === "denied" ? Lock : SearchX;

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background p-5">
      <div className="w-full max-w-md rounded-xl border border-border bg-card p-6">
        <IconComp
          aria-hidden="true"
          className="mb-4 h-6 w-6 text-muted-foreground"
        />
        <p className="text-xs text-muted-foreground">
          Everfall Limited Watcher
        </p>
        {heading ? (
          <h1 className="mt-2 text-xl font-semibold">
            {heading}
          </h1>
        ) : null}
        {body ? (
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {body}
          </p>
        ) : null}
        <div className="mt-5 flex flex-wrap gap-2">
          {resolvedKind === "unavailable" && primaryLabel && (
            <Button size="sm" onClick={() => window.location.reload()}>
              <RefreshCw className="h-4 w-4" />
              {primaryLabel}
            </Button>
          )}
          {(resolvedKind === "unavailable" ? secondaryLabel : primaryLabel) ? (
            <Button size="sm" variant="outline" asChild>
              <a href={resolvedKind === "unavailable" ? "/" : primaryHref}>
                {resolvedKind === "unavailable" ? secondaryLabel : primaryLabel}
              </a>
            </Button>
          ) : null}
        </div>
      </div>
    </main>
  );
}

