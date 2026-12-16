import { Lock, RefreshCw, SearchX } from "lucide-react";
import type { ErrorDocVariant, SiteGraphDocument } from "../../../shared/pageGraph";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { getSurfaceCardClass } from "./pageLayoutPresets";
import type { NativeErrorLayout } from "../../../shared/nativeErrorLayout";

export function RouteState({
  missing = false,
  kind,
  graph,
  nativeLayout,
  embedded = false,
  copy,
  simulateAction,
  previewSelection,
  readOnlyActions,
}: {
  missing?: boolean;
  kind?: "not_found" | "unavailable" | "denied";
  graph?: SiteGraphDocument;
  nativeLayout?: NativeErrorLayout;
  embedded?: boolean;
  copy?: Partial<Pick<ErrorDocVariant, "heading" | "body" | "primaryActionLabel" | "primaryActionHref" | "secondaryActionLabel">>;
  simulateAction?: (label: string) => void;
  previewSelection?: { nodeId: string; selected: boolean; select: () => void };
  readOnlyActions?: boolean;
}) {
  const resolvedKind = kind ?? (missing ? "not_found" : "unavailable");
  const authored = copy ?? graph?.errorVariants?.[resolvedKind];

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
  const width = nativeLayout?.width === "narrow" ? "max-w-sm" : nativeLayout?.width === "wide" ? "max-w-lg" : "max-w-md";
  const padding = nativeLayout?.spacing === "compact" ? "p-4" : nativeLayout?.spacing === "spacious" ? "p-8" : "p-6";
  const centered = nativeLayout?.alignment === "center";

  const Frame = embedded ? "section" : "main";
  return (
    <Frame className="flex min-h-dvh items-center justify-center bg-background p-5">
      <div className={cn("w-full rounded-xl border", width, padding,
        nativeLayout?.surface ? getSurfaceCardClass(nativeLayout.surface) : "border-border bg-card",
        centered && "text-center")}>
        <IconComp
          aria-hidden="true"
          className={cn("mb-4 h-6 w-6 text-muted-foreground", centered && "mx-auto")}
        />
        <p className="text-xs text-muted-foreground">
          Everfall Limited Watcher
        </p>
        {heading ? (
          <h1 className="mt-2 text-xl font-semibold"
            data-ef-native-selection={previewSelection?.nodeId}
            data-ef-selected={previewSelection?.selected}
            tabIndex={previewSelection ? 0 : undefined}
            onClick={previewSelection ? event => {
              if (!event.defaultPrevented && event.button === 0) previewSelection.select();
            } : undefined}
            onKeyDown={previewSelection ? event => {
              if (!event.defaultPrevented && (event.key === "Enter" || event.key === " ")) {
                event.preventDefault();
                previewSelection.select();
              }
            } : undefined}>
            {heading}
          </h1>
        ) : null}
        {body ? (
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            {body}
          </p>
        ) : null}
        <div className={cn("mt-5 flex flex-wrap gap-2", centered && "justify-center")} inert={readOnlyActions}>
          {resolvedKind === "unavailable" && primaryLabel && (
            <Button size="sm" onClick={() => simulateAction ? simulateAction(primaryLabel) : window.location.reload()}>
              <RefreshCw className="h-4 w-4" />
              {primaryLabel}
            </Button>
          )}
          {(resolvedKind === "unavailable" ? secondaryLabel : primaryLabel) ? (
            simulateAction ? <Button size="sm" variant="outline" type="button"
              onClick={() => simulateAction(resolvedKind === "unavailable" ? secondaryLabel : primaryLabel)}>
              {resolvedKind === "unavailable" ? secondaryLabel : primaryLabel}
            </Button> : <Button size="sm" variant="outline" asChild>
              <a href={resolvedKind === "unavailable" ? "/" : primaryHref}>
                {resolvedKind === "unavailable" ? secondaryLabel : primaryLabel}
              </a>
            </Button>
          ) : null}
        </div>
      </div>
    </Frame>
  );
}

