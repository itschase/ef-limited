import { HomeCommunityInviteContext, HomeCommunitySection } from "@/features/homepage/HomeCommunitySection";
import { normalizeCommunityInvite } from "../../../shared/platformServer";
import { DEFAULT_SITE_PAGES_CONFIG } from "../../../shared/presentation";
import { MonitoringCardLayout } from "@/components/common/MonitoringDisplay";
import { getStoreCheckIntervalMs } from "../../../shared/appConfig";
import { HOME_MONITORING_DOC, HOME_MONITORING_NODE } from "../../../shared/homeMonitoringNodes";
import { applyNativeHomeMonitoring, getNativeHomePresentationAnchor, resolveNativeHomeMonitoring } from "../../../shared/nativeHomePresentation";
import { normalizeMonitoring, type MonitoringAppearance } from "../../../shared/website";
import { VehicleTimelineFields } from "@/components/listings/VehicleTimelineFields";
import { RouteState } from "@/components/common/RouteState";
import { getNativeErrorLayoutAnchor, nativeErrorLayoutVariants, sanitizeNativeErrorLayout } from "../../../shared/nativeErrorLayout";
import { graphMediaImageStyle } from "../../../shared/graphMediaPlacement";
import { useContext, useId, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import {
  AlertTriangle,
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock,
  Copy,
  FileCode2,
  ImageOff,
  Info,
  Lock,
  SearchX,
  ServerCrash,
  Sparkles,
  Upload,
} from "lucide-react";
import {
  hasAudienceAccess,
  type AudienceRole,
  type CuratedReleaseAnnotation,
  type GraphNode,
  type RuntimeViewState,
  type SiteGraphDocument,
} from "../../../shared/pageGraph";
import {
  evaluateCalculation,
  evaluateConditionPredicate,
  evaluateServerSettingsContext,
  formatBoundValue,
  formatHistoryDataTimestamp,
  normalizeHistoryAvailability,
  mergeReleaseTimeline,
  projectRecordForAudience,
  resolveCollectionView,
} from "../../../shared/dataBindings";
import { HOME_RELEASE_TEMPLATE } from "../../../shared/homeReleasePresentation";
import { resolveListingPresentation } from "../../../shared/features";
import { safeExternalUrl } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StudioFeatureExample, StudioFeatureExamples } from "./StudioFeatureExample";

export interface SlotRenderContext {
  sourceDocumentId?: string;
  graph: SiteGraphDocument;
  slotNames?: string[];
  audience: AudienceRole;
  runtimeState: RuntimeViewState;
  releaseRead?: import("@/lib/customReleaseReadState").CustomReleaseRead;
  records: Array<{ id: string } & Record<string, unknown>>;
  activeRecord?: ({ id: string } & Record<string, unknown>) | null;
  previewMode?: boolean;
  shellPreview?: { mobile: boolean; mobileNavMode: "drawer" | "inline" | "none"; navigationStyle: "links" | "pills"; mobileLinks?: unknown };
  simulatedNowMs?: number;
  selectedNodeId?: string | null;
  onSelectNode?: (nodeId: string) => void;
  onSimulatedAction?: (notice: string) => void;
  onRetry?: () => void;
  getSlotMode?: (
    parentId: string,
    slotName?: string,
  ) => "blank" | "replace" | "inherit" | "authored" | "cycle_blocked" | "revision_mismatch" | "empty";
  renderChildren: (
    parentId: string,
    slotName?: string,
    recordScope?: ({ id: string } & Record<string, unknown>) | null,
  ) => ReactNode;
}

function asString(value: unknown, fallback = ""): string {
  return typeof value === "string" ? value : fallback;
}

// Resolve editorial copy before the provider projection drops the presentation
// object. Only copy the fields used by the legacy vehicle views.
function releaseCopy(record: SlotRenderContext["records"][number], detail: boolean) {
  const supplied = (record.presentation as { effective?: Record<string, unknown> } | undefined)?.effective;
  const effective = supplied ?? resolveListingPresentation({
    id: record.id,
    name: asString(record.name),
    description: asString(record.description),
  }).effective;
  return {
    ...record,
    name: asString(effective.name, asString(record.name)),
    description: asString(detail ? effective.fullDescription : effective.shortDescription, asString(record.description)),
  };
}

function shellLinks(value: unknown, audience: AudienceRole) {
  type Link = { id?: string; label?: string; url?: string; audience?: string; enabled?: boolean };
  const links: Link[] = Array.isArray(value) ? value : [];
  return links.filter((link) => {
    if (!link?.label || !link.url || link.enabled === false) return false;
    if (link.audience === "admin") return audience === "admin";
    if (link.audience === "members" || link.audience === "signed_in") return hasAudienceAccess(audience, "member");
    return link.audience === undefined || link.audience === "everyone";
  });
}

function isSafeHref(href: string): string | null {
  const trimmed = href.trim();
  if (!trimmed) return null;
  if (/^\/(?![\/\\])/.test(trimmed) || trimmed.startsWith("#")) return trimmed;
  return safeExternalUrl(trimmed);
}

function formatAvailabilityStatus(isAvailable: unknown): {
  label: "In Stock" | "Sold Out" | "Status Unknown";
  variant: "default" | "secondary" | "outline";
} {
  const availability = normalizeHistoryAvailability(isAvailable);
  if (availability === "in-stock") {
    return { label: "In Stock", variant: "default" };
  }
  if (availability === "sold-out") {
    return { label: "Sold Out", variant: "secondary" };
  }
  return { label: "Status Unknown", variant: "outline" };
}

function expandHrefTemplate(template: string, record?: Record<string, unknown> | null): string {
  if (!template) return "/";
  const id = record?.id ? encodeURIComponent(String(record.id)) : "";
  return template.replace(/\{id\}/g, id);
}

function renderHeadingElement(
  level: 1 | 2 | 3 | 4 | 5 | 6,
  className: string,
  children: ReactNode,
  id?: string,
) {
  switch (level) {
    case 1:
      return (
        <h1 id={id} className={className}>
          {children}
        </h1>
      );
    case 2:
      return (
        <h2 id={id} className={className}>
          {children}
        </h2>
      );
    case 3:
      return (
        <h3 id={id} className={className}>
          {children}
        </h3>
      );
    case 4:
      return (
        <h4 id={id} className={className}>
          {children}
        </h4>
      );
    case 5:
      return (
        <h5 id={id} className={className}>
          {children}
        </h5>
      );
    case 6:
      return (
        <h6 id={id} className={className}>
          {children}
        </h6>
      );
  }
}

/** Match real nearest eligible width containers, not the canvas's visual transform.
 * ResizeObserver contentRect is in the element's owner-document CSS pixels. */
function useAuthoredContainerWidths(element: Element | null, namesKey: string) {
  const [widths, setWidths] = useState<Record<string, number>>();
  useLayoutEffect(() => {
    const win = element?.ownerDocument.defaultView;
    setWidths(undefined);
    if (!element || !namesKey || !win || !win.ResizeObserver) return;
    const names = namesKey.split(" ");
    let current = new Map<Element, string[]>();
    const observer = new win.ResizeObserver(entries => {
      setWidths(previous => {
        const next = Object.assign(Object.create(null) as Record<string, number>, previous);
        for (const { target, contentRect } of entries) {
          for (const name of current.get(target) ?? []) next[name] = contentRect.width;
        }
        return previous && Object.keys(next).length === Object.keys(previous).length &&
          Object.keys(next).every(key => next[key] === previous[key]) ? previous : next;
      });
    });
    function bind() {
      if (!element || !win) return;
      const wanted = new Set(names);
      const found = new Map<Element, string[]>();
      for (let ancestor = element.parentElement; ancestor && wanted.size; ancestor = ancestor.parentElement) {
        const style = win.getComputedStyle(ancestor);
        // Inline-size provides a width query only when its inline axis is horizontal.
        if (style.containerType !== "size" &&
            (style.containerType !== "inline-size" || !style.writingMode.startsWith("horizontal"))) continue;
        const matched = style.containerName.split(/\s+/).filter(name => wanted.delete(name));
        if (matched.length) found.set(ancestor, matched);
      }
      if (found.size === current.size && [...found].every(([node, keys]) =>
        current.get(node)?.join(" ") === keys.join(" "))) return;
      observer.disconnect();
      current = found;
      setWidths(undefined);
      for (const ancestor of current.keys()) observer.observe(ancestor);
    }
    bind();
    const mutations = new win.MutationObserver(bind);
    for (let ancestor = element.parentElement; ancestor; ancestor = ancestor.parentElement)
      mutations.observe(ancestor, { attributes: true, attributeFilter: ["style", "class", "hidden", "dir"] });
    win.addEventListener("resize", bind);
    return () => {
      observer.disconnect();
      mutations.disconnect();
      win.removeEventListener("resize", bind);
    };
  }, [element, namesKey]);
  return widths;
}

export function PrimitiveSlotView({
  node,
  ctx,
  compiledCss,
  containerNamesKey = "",
  compileContainerCss,
}: {
  node: GraphNode;
  ctx: SlotRenderContext;
  compiledCss?: React.CSSProperties;
  containerNamesKey?: string;
  compileContainerCss?: (widths: Record<string, number>) => React.CSSProperties;
}) {
  const [containerElement, setContainerElement] = useState<Element | null>(null);
  const containerWidths = useAuthoredContainerWidths(containerElement, containerNamesKey);
  const uniqueId = useId();
  const studioFeatureExamples = useContext(StudioFeatureExamples);
  const visitorCommunityInvite = useContext(HomeCommunityInviteContext);
  const tabButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const dialogTriggerRef = useRef<HTMLButtonElement | null>(null);
  const [openDisclosure, setOpenDisclosure] = useState(Boolean(node.props.defaultOpen));
  const [openDialog, setOpenDialog] = useState(false);
  const [activeTabIdx, setActiveTabIdx] = useState(0);
  const [galleryIdx, setGalleryIdx] = useState(0);
  const [toastOpen, setToastOpen] = useState(false);
  const [failedImageSrc, setFailedImageSrc] = useState<string>();

  const isSelected = ctx.selectedNodeId === node.id;
  const selectableProps = ctx.onSelectNode
    ? {
        onClick: (e: React.MouseEvent) => {
          e.stopPropagation();
          ctx.onSelectNode?.(node.id);
        },
      }
    : {};

  const frameAttrs = {
    "data-ef-node": node.id,
    "data-ef-kind": node.kind,
    "data-ef-selected": isSelected ? "true" : undefined,
    ...(containerNamesKey ? { ref: setContainerElement } : {}),
    style: containerWidths && compileContainerCss ? compileContainerCss(containerWidths) : compiledCss,
    ...selectableProps,
  };

  // State copy is a graph child when authored; explicit blank is not a
  // placeholder request. Keep state children isolated from record payloads.
  const renderHistoryState = (
    state: "loading" | "empty" | "stale" | "unavailable" | "denied",
    fallbackText?: string,
    fallbackTitle?: string,
    scopedRetry?: () => void,
  ): React.ReactNode => {
    const mode = ctx.getSlotMode?.(node.id, state) ?? "empty";
    if (mode === "blank" || mode === "cycle_blocked" || mode === "revision_mismatch") {
      return null;
    }
    if (mode !== "empty") return ctx.renderChildren(node.id, state, null);
    const title = asString(node.props[`${state}Title`], fallbackTitle);
    const body = asString(node.props[`${state}Text`], fallbackText);
    const retry = scopedRetry ?? (state === "unavailable" ? ctx.onRetry : undefined);
    const showRetry = !ctx.previewMode && retry;
    if (!title && !body && !showRetry) return null;
    return (
      <Card role={state === "unavailable" ? "alert" : "status"} className="space-y-2 border-border bg-card p-5 text-xs text-muted-foreground">
        {title && <p className="text-sm font-semibold text-card-foreground">{title}</p>}
        {body && <p>{body}</p>}
        {showRetry && <Button type="button" size="sm" variant="outline" onClick={retry}>Retry</Button>}
      </Card>
    );
  };

  const triggerActionOrNotice = (fallbackNotice: string) => {
    const label = node.action?.simulationOnlyNotice || fallbackNotice;
    if (ctx.previewMode) {
      ctx.onSimulatedAction?.(label);
      return true;
    }
    return false;
  };

  // Explicit blank or intentionally deleted dispositions render empty without silent fallback
  if (node.disposition === "explicit_blank" || node.disposition === "intentionally_deleted") {
    return null;
  }

  // Audience check at primitive level
  if (
    node.visibleAudiences &&
    node.visibleAudiences.length > 0 &&
    !node.visibleAudiences.some((a) => hasAudienceAccess(ctx.audience, a) && a === ctx.audience)
  ) {
    // Allow access if viewer meets any declared audience role directly or higher admin preview
    if (!node.visibleAudiences.includes(ctx.audience)) {
      return null;
    }
  }

  // A guarded preview may explain denial without rendering fields, records or actions.
  if (ctx.previewMode && node.kind === "setup_panel" && node.binding?.providerId === "server_settings"
      && node.binding.requiredAudience && !hasAudienceAccess(ctx.audience, node.binding.requiredAudience)) {
    return (
      <Card role="status" className="p-5 bg-card border-border">
        <span className="flex items-center gap-2 text-sm font-semibold">
          <Lock className="size-4" aria-hidden="true" />
          Access Restricted
        </span>
      </Card>
    );
  }

  // Binding audience guard
  if (node.binding?.requiredAudience && !hasAudienceAccess(ctx.audience, node.binding.requiredAudience)) {
    return null;
  }

  // Conditional visibility group (C04)
  if (node.kind === "conditional_group") {
    const predicates = node.binding?.filters || [];
    const targetRecord = ctx.activeRecord || {};
    const allMatch = predicates.every(
      (p) => evaluateConditionPredicate(p, targetRecord, ctx.audience).matched,
    );
    if (!allMatch) return null;
    return (
      <div {...frameAttrs} className="space-y-2">
        {ctx.renderChildren(node.id, "default")}
      </div>
    );
  }

  // Layout Primitives L01-L10
  switch (node.kind) {
    case "section": {
      const legacySec = node.props.legacySection as
        | { title?: string; body?: string; buttonLabel?: string; buttonUrl?: string }
        | undefined;
      const children = ctx.renderChildren(node.id, "default");
      const sourceDoc = ctx.sourceDocumentId ? ctx.graph.documents[ctx.sourceDocumentId] : undefined;
      const sourceRoute = sourceDoc ? ctx.graph.routes[sourceDoc.routeId] : undefined;
      const editorial = Boolean(legacySec && sourceDoc && sourceRoute && !sourceRoute.builtInKey &&
        sourceRoute.documentId === sourceDoc.id && sourceDoc.nodes[node.id] === node &&
        node.parentId === null && node.slotName === "root" && sourceDoc.rootNodeIds.includes(node.id));
      // A copied page has a new document ID, not new nested field IDs. Use the
      // same live custom-section fields and paragraph markup in either renderer.
      const hasNativeParagraphs = editorial;
      const heading = editorial && typeof node.props.heading === "string" ? node.props.heading
        : asString(node.props.sectionTitle) || asString(node.props.heading) || legacySec?.title || "";
      const subtitle = editorial && typeof node.props.body === "string" ? node.props.body
        : asString(node.props.sectionSubtitle) || legacySec?.body || "";
      const buttonLabel = editorial && typeof node.props.buttonLabel === "string" ? node.props.buttonLabel : legacySec?.buttonLabel;
      const buttonUrl = editorial && typeof node.props.buttonUrl === "string" ? node.props.buttonUrl : legacySec?.buttonUrl;
      const eligibleButton = editorial ? Boolean(buttonLabel && isSafeHref(buttonUrl ?? "")) : Boolean(buttonLabel);
      return (
        <section
          {...frameAttrs}
          className="mx-auto w-full max-w-6xl border-b border-border/60 px-4 py-8 sm:px-6 lg:px-8"
        >
          {node.props.sectionBadge ? (
            <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
              {asString(node.props.sectionBadge)}
            </p>
          ) : null}
          {heading ? (
            <h2 className="mt-1 text-2xl font-bold tracking-tight text-white">{heading}</h2>
          ) : null}
          {subtitle ? hasNativeParagraphs ? (
            <div className="mt-3 space-y-3 text-sm leading-relaxed text-muted-foreground">
              {subtitle.split(/\n\s*\n/).map((paragraph, index) => (
                <p key={index} className="whitespace-pre-line break-words [overflow-wrap:anywhere]">{paragraph}</p>
              ))}
            </div>
          ) : (
            <p className="mt-2 max-w-prose text-sm leading-relaxed text-muted-foreground">{subtitle}</p>
          ) : null}
          {eligibleButton && (
            <div className="mt-4">
              {ctx.previewMode ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => triggerActionOrNotice("Simulated navigation to " + (buttonUrl || "/"))}
                >
                  {buttonLabel}
                </Button>
              ) : (
                <Button asChild size="sm">
                  <a href={isSafeHref(buttonUrl || "") || "/"}>{buttonLabel}</a>
                </Button>
              )}
            </div>
          )}
          <div className="mt-4 space-y-4">{children}</div>
        </section>
      );
    }

    case "container":
      return (
        <div {...frameAttrs} className="mx-auto w-full max-w-5xl px-4 py-4 sm:px-6">
          {ctx.renderChildren(node.id, "default")}
        </div>
      );

    case "stack":
      return (
        <div {...frameAttrs} className="flex min-w-0 flex-col gap-3">
          {ctx.renderChildren(node.id, "default")}
        </div>
      );

    case "cluster":
      return (
        <div {...frameAttrs} className="flex min-w-0 flex-wrap items-center gap-2.5">
          {ctx.renderChildren(node.id, "default")}
        </div>
      );

    case "grid": {
      const heading = asString(node.props.heading);
      const subheading = asString(node.props.subheading);
      const cols = Number(node.props.columns) || 3;
      return (
        <div {...frameAttrs} className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
          {asString(node.props.sectionBadge) && <p className="text-xs font-medium text-muted-foreground">{asString(node.props.sectionBadge)}</p>}
          {heading && <h2 className="text-xl font-bold text-white">{heading}</h2>}
          {subheading && <p className="mt-1 text-sm text-muted-foreground">{subheading}</p>}
          <div
            className={`mt-4 grid gap-4 ${
              cols === 2 ? "md:grid-cols-2" : cols === 4 ? "sm:grid-cols-2 lg:grid-cols-4" : "md:grid-cols-3"
            }`}
          >
            {ctx.renderChildren(node.id, "default")}
          </div>
        </div>
      );
    }

    case "column":
    case "grid_item":
      return (
        <div {...frameAttrs} className="min-w-0">
          {ctx.renderChildren(node.id, "default")}
        </div>
      );

    case "overlay":
      return (
        <div {...frameAttrs} className="relative overflow-hidden rounded-xl border border-border">
          {ctx.renderChildren(node.id, "default")}
        </div>
      );

    case "sticky":
      return (
        <div {...frameAttrs} className="sticky top-16 z-20 bg-background/95 py-2 backdrop-blur-sm">
          {ctx.renderChildren(node.id, "default")}
        </div>
      );

    case "divider":
      return <hr {...frameAttrs} className="my-4 border-t border-border" />;

    // Text & Status T01-T08
    case "heading": {
      const level = node.headingLevel || 2;
      const boundHeading =
        ctx.activeRecord && node.binding?.fieldPath
          ? ctx.activeRecord[node.binding.fieldPath]
          : undefined;
      const text =
        (boundHeading !== undefined && boundHeading !== null ? String(boundHeading) : "") ||
        asString(node.props.text) ||
        asString(node.props.heading);
      const sub = asString(node.props.subheading) || asString(node.props.description);
      const badge = asString(node.props.badgeText);
      const cls =
        level === 1
          ? "text-3xl font-extrabold tracking-tight text-white sm:text-4xl"
          : level === 2
            ? "text-2xl font-bold tracking-tight text-white"
            : "text-lg font-semibold text-white";
      return (
        <div {...frameAttrs} className="space-y-2">
          {badge && (
            <span className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-zinc-300">
              <Sparkles className="h-3.5 w-3.5 text-zinc-300" aria-hidden="true" />
              {badge}
            </span>
          )}
          {renderHeadingElement(level, cls, text || node.name, node.id)}
          {sub && <p className="max-w-prose text-sm leading-relaxed text-muted-foreground">{sub}</p>}
          {ctx.renderChildren(node.id, "default")}
        </div>
      );
    }

    case "text": {
      const boundText =
        ctx.activeRecord && node.binding?.fieldPath
          ? ctx.activeRecord[node.binding.fieldPath]
          : undefined;
      const displayText =
        boundText !== undefined && boundText !== null
          ? String(boundText)
          : asString(node.props.text);
      if (!displayText) return null;
      return (
        <p {...frameAttrs} className="max-w-prose whitespace-pre-line text-sm leading-relaxed text-zinc-300">
          {displayText}
        </p>
      );
    }

    case "rich_article": {
      const heading = asString(node.props.heading);
      const body = asString(node.props.body);
      return (
        <article {...frameAttrs} className="rounded-xl border border-border bg-card p-5 space-y-2.5">
          {heading && (
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-white">{heading}</h3>
              {node.locked && (
                <Badge variant="secondary" className="text-[10px]">
                  <Lock className="mr-1 h-3 w-3" aria-hidden="true" />
                  Protected
                </Badge>
              )}
            </div>
          )}
          <div className="space-y-2 text-sm leading-relaxed text-zinc-300 whitespace-pre-line [overflow-wrap:anywhere]">
            {body}
          </div>
          {ctx.renderChildren(node.id, "default")}
        </article>
      );
    }

    case "list": {
      const items = Array.isArray(node.props.items)
        ? (node.props.items as string[])
        : asString(node.props.text)
            .split("\n")
            .filter(Boolean);
      const ordered = Boolean(node.props.ordered);
      const ListTag = ordered ? "ol" : "ul";
      return (
        <ListTag
          {...frameAttrs}
          className={`space-y-1.5 pl-5 text-sm text-zinc-300 ${ordered ? "list-decimal" : "list-disc"}`}
        >
          {items.map((item, idx) => (
            <li key={`${uniqueId}-${idx}`}>{item}</li>
          ))}
        </ListTag>
      );
    }

    case "quote": {
      if (ctx.sourceDocumentId === HOME_MONITORING_DOC && node.id === "home-community" &&
          node.legacySourceKey === "home.community" && node.parentId === null && node.slotName === "root" &&
          ctx.graph.documents[HOME_MONITORING_DOC]?.nodes[node.id] === node) {
        const invite = normalizeCommunityInvite(node.props.communityCtaUrl) || normalizeCommunityInvite(visitorCommunityInvite);
        if (!invite) return null;
        const nodes = ctx.graph.documents[HOME_MONITORING_DOC]?.nodes;
        const children = Object.values(nodes ?? {}).filter(child => child.parentId === node.id);
        const originalJoin = children.find(child => child.id === "home-community-join");
        const hasExtraChildren = children.some(child => child !== originalJoin);
        if (!hasExtraChildren) {
          const defaults = DEFAULT_SITE_PAGES_CONFIG.home.sectionText ?? {};
          const showButton = !originalJoin || (originalJoin.disposition !== "explicit_blank" &&
            originalJoin.disposition !== "intentionally_deleted" &&
            (!originalJoin.visibleAudiences?.length || originalJoin.visibleAudiences.includes(ctx.audience)) &&
            hasAudienceAccess(ctx.audience, originalJoin.action?.minimumAudience ?? "anonymous"));
          return <HomeCommunitySection
            sectionProps={frameAttrs} invite={invite}
            title={asString(node.props.title)} description={asString(node.props.description)}
            buttonLabel={asString(originalJoin?.props.label, asString(node.props.buttonLabel, defaults["community-button"] ?? ""))}
            showButton={showButton} previewMode />;
        }
      }
      const title = asString(node.props.title);
      const desc = asString(node.props.description);
      const notice = asString(node.props.modalNotice);
      return (
        <Card {...frameAttrs} className="p-4 bg-card border-border space-y-1.5">
          {title && <h3 className="text-sm font-semibold text-white">{title}</h3>}
          {desc && <p className="text-xs leading-relaxed text-muted-foreground">{desc}</p>}
          {notice && <p className="text-xs text-zinc-300">{notice}</p>}
          {ctx.renderChildren(node.id, "default")}
        </Card>
      );
    }

    case "code_snippet":
      return (
        <pre
          {...frameAttrs}
          className="overflow-x-auto rounded-lg border border-border bg-zinc-950 p-3 font-mono text-xs text-zinc-200 select-text"
        >
          <code>{asString(node.props.code) || asString(node.props.text)}</code>
        </pre>
      );

    case "metadata_pair":
      // The Home disclosure is rendered by its real vehicle card, not as a text fixture.
      if (node.id === "home-listings-card-metadata" && node.parentId === "home-listings-item-template") return null;
      return (
        <dl {...frameAttrs} className="grid grid-cols-[auto_1fr] items-baseline gap-x-3 gap-y-1 text-xs">
          <dt className="text-muted-foreground">{asString(node.props.label, "Label")}</dt>
          <dd className="font-medium text-white tabular-nums">{asString(node.props.value, "—")}</dd>
        </dl>
      );

    case "badge": {
      if (ctx.activeRecord && node.binding?.fieldPath === "isAvailable") {
        const status = formatAvailabilityStatus(ctx.activeRecord.isAvailable);
        return (
          <Badge {...frameAttrs} data-ef-stock-badge="true" variant={status.variant} className="text-[10px]">
            {status.label}
          </Badge>
        );
      }
      const boundBadge =
        ctx.activeRecord && node.binding?.fieldPath
          ? ctx.activeRecord[node.binding.fieldPath]
          : undefined;
      return (
        <Badge {...frameAttrs} variant="secondary" className="text-xs">
          {(boundBadge !== undefined && boundBadge !== null ? String(boundBadge) : "") ||
            asString(node.props.text) ||
            asString(node.props.label) ||
            node.name}
        </Badge>
      );
    }

    // Media & Assets M01-M08
    case "image": {
      const boundImg =
        ctx.activeRecord && node.binding?.fieldPath
          ? ctx.activeRecord[node.binding.fieldPath] ||
            (Array.isArray(ctx.activeRecord.images) ? ctx.activeRecord.images[0] : undefined)
          : undefined;
      const src =
        (typeof boundImg === "string" && boundImg ? boundImg : "") || asString(node.props.src);
      const safeSrc = isSafeHref(src);
      const isDec = Boolean(node.decorative);
      if (!safeSrc || failedImageSrc === safeSrc) {
        return (
          <div
            {...frameAttrs}
            className="flex aspect-video w-full items-center justify-center rounded-lg border border-dashed border-border bg-zinc-950 p-4 text-xs text-muted-foreground"
          >
            <ImageOff className="mr-2 h-4 w-4" aria-hidden="true" />
            <span>{asString(node.props.placeholderLabel, "Image slot awaiting verified asset")}</span>
          </div>
        );
      }
      return (
        <img
          {...frameAttrs}
          src={safeSrc}
          alt={isDec ? "" : node.altText ?? asString(
            node.props.alt, asString(ctx.activeRecord?.name, node.name),
          )}
          aria-hidden={isDec ? "true" : undefined}
          referrerPolicy="no-referrer"
          onError={() => setFailedImageSrc(safeSrc)}
          style={{ ...graphMediaImageStyle(node), ...frameAttrs.style }}
          className="w-full rounded-lg border border-border object-cover aspect-video"
        />
      );
    }

    case "asset_placeholder":
    case "video_preview":
      return (
        <div
          {...frameAttrs}
          className="flex aspect-video w-full flex-col items-center justify-center gap-1.5 rounded-lg border border-dashed border-border bg-zinc-950/70 p-4 text-center text-xs text-muted-foreground"
        >
          <FileCode2 className="h-5 w-5 text-zinc-400" aria-hidden="true" />
          <span className="font-medium text-zinc-300">
            {asString(node.props.label, "Reserved Media Slot")}
          </span>
          {node.props.hint ? <span>{asString(node.props.hint)}</span> : null}
        </div>
      );

    case "gallery": {
      const source = node.binding?.fieldPath === "images" ? ctx.activeRecord?.images : node.props.images;
      const images = Array.isArray(source)
        ? source.filter((src): src is string => typeof src === "string" && Boolean(isSafeHref(src)))
        : [];
      if (images.length === 0) {
        return (
          <div
            {...frameAttrs}
            className="rounded-lg border border-dashed border-border bg-zinc-950 p-6 text-center text-xs text-muted-foreground"
          >
            {asString(node.props.emptyText, "No archived images attached to this gallery slot.")}
          </div>
        );
      }
      const idx = Math.min(galleryIdx, images.length - 1);
      return (
        <div {...frameAttrs} className="relative overflow-hidden rounded-xl border border-border bg-zinc-950">
          {failedImageSrc === images[idx] ? (
            <div role="status" className="flex aspect-video w-full items-center justify-center p-4 text-center text-xs text-muted-foreground">
              {asString(node.props.emptyText, "No archived images attached to this gallery slot.")}
            </div>
          ) : <img
            key={images[idx]}
            src={images[idx]}
            alt={node.decorative ? "" : node.altText ?? asString(ctx.activeRecord?.name, `Gallery angle ${idx + 1}`)}
            referrerPolicy="no-referrer"
            className="aspect-video w-full object-cover"
            style={graphMediaImageStyle(node)}
            onError={() => setFailedImageSrc(images[idx])}
          />}
          {images.length > 1 && (
            <div className="flex items-center justify-between border-t border-border bg-card px-3 py-2 text-xs">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setGalleryIdx((p) => (p - 1 + images.length) % images.length)}
                aria-label="Previous gallery item"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
              </Button>
              <span className="font-mono text-zinc-300 tabular-nums">
                {idx + 1} / {images.length}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => setGalleryIdx((p) => (p + 1) % images.length)}
                aria-label="Next gallery item"
              >
                <ChevronRight className="h-3.5 w-3.5" />
              </Button>
            </div>
          )}
        </div>
      );
    }

    case "carousel_slide":
      return (
        <div {...frameAttrs} className="rounded-lg border border-border bg-card p-3">
          {ctx.renderChildren(node.id, "default")}
        </div>
      );

    case "icon":
      return (
        <span {...frameAttrs} className="inline-flex h-8 w-8 items-center justify-center rounded-md border border-border bg-zinc-950">
          <Sparkles className="h-4 w-4 text-zinc-200" aria-hidden="true" />
        </span>
      );

    case "avatar":
      return (
        <img
          {...frameAttrs}
          src={isSafeHref(asString(node.props.src, "/icon.webp")) || "/icon.webp"}
          alt={node.decorative ? "" : node.altText || "Avatar"}
          className="h-10 w-10 rounded-full border border-border object-cover"
        />
      );

    // Interactive & Navigation A01-A12 (Never nested interactive controls F13!)
    case "link": {
      const label = asString(node.props.label) || asString(node.props.text) || node.name;
      const rawHref = node.props.hrefTemplate
        ? expandHrefTemplate(asString(node.props.hrefTemplate), ctx.activeRecord)
        : asString(node.props.href, "/");
      const href = isSafeHref(rawHref) || "/";
      if (ctx.previewMode) {
        return (
          <button
            type="button"
            {...frameAttrs}
            onClick={(e) => {
              e.stopPropagation();
              ctx.onSelectNode?.(node.id);
              triggerActionOrNotice(`Preview blocked external/navigation link to "${href}"`);
            }}
            className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-100 underline decoration-zinc-600 underline-offset-4 hover:text-white cursor-pointer"
          >
            <span>{label}</span>
            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        );
      }
      return (
        <a
          {...frameAttrs}
          href={href}
          className="inline-flex items-center gap-1.5 text-sm font-medium text-zinc-100 underline decoration-zinc-600 underline-offset-4 hover:text-white"
        >
          <span>{label}</span>
          <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
        </a>
      );
    }

    case "button": {
      const label = asString(node.props.label) || asString(node.action?.label) || node.name;
      const href = isSafeHref(asString(node.props.href));
      return (
        <Button
          type="button"
          size="sm"
          {...frameAttrs}
          onClick={(e) => {
            e.stopPropagation();
            ctx.onSelectNode?.(node.id);
            if (!triggerActionOrNotice(`Simulated action: ${node.action?.actionId || label}`) && href) {
              window.location.assign(href);
            }
          }}
        >
          {label}
        </Button>
      );
    }

    case "button_group":
      return (
        <div {...frameAttrs} role="group" className="flex flex-wrap items-center gap-2">
          {ctx.renderChildren(node.id, "default")}
        </div>
      );

    case "disclosure": {
      const triggerId = `${uniqueId}-btn`;
      const panelId = `${uniqueId}-panel`;
      const triggerLabel = asString(node.props.triggerLabel) || node.name;
      const body = asString(node.props.body);
      return (
        <div {...frameAttrs} className="rounded-lg border border-border bg-card">
          <button
            type="button"
            id={triggerId}
            aria-expanded={openDisclosure}
            aria-controls={panelId}
            onClick={(e) => {
              e.stopPropagation();
              setOpenDisclosure((v) => !v);
            }}
            className="flex w-full items-center justify-between px-4 py-3 text-left text-sm font-medium text-white cursor-pointer"
          >
            <span>{triggerLabel}</span>
            <ChevronDown
              className={`h-4 w-4 text-zinc-400 transition-transform ${openDisclosure ? "rotate-180" : ""}`}
              aria-hidden="true"
            />
          </button>
          {openDisclosure && (
            <div id={panelId} aria-labelledby={triggerId} className="border-t border-border px-4 py-3 text-sm text-zinc-300">
              {body && <p>{body}</p>}
              {ctx.renderChildren(node.id, "default")}
            </div>
          )}
        </div>
      );
    }

    case "tabs": {
      const rawTabs = Array.isArray(node.props.tabs)
        ? (node.props.tabs as Array<{ label: string; body?: string; content?: string }>)
        : Array.isArray(node.props.items)
          ? (node.props.items as Array<{ label: string; body?: string; content?: string }>)
          : [
              { label: "Overview", body: asString(node.props.body, "Tab panel content") },
              { label: "Details", body: "Secondary tab view" },
            ];
      const safeIdx = Math.min(activeTabIdx, Math.max(0, rawTabs.length - 1));
      const moveTabFocus = (nextIdx: number) => {
        setActiveTabIdx(nextIdx);
        tabButtonRefs.current[nextIdx]?.focus();
      };
      return (
        <div {...frameAttrs} className="space-y-3 rounded-xl border border-border bg-card p-4">
          <div role="tablist" aria-label={node.name} className="flex flex-wrap gap-1.5 border-b border-border pb-2">
            {rawTabs.map((tab, idx) => {
              const tabId = `${uniqueId}-tab-${idx}`;
              const panelId = `${uniqueId}-tabpanel-${idx}`;
              const active = idx === safeIdx;
              return (
                <button
                  key={tabId}
                  ref={(el) => {
                    tabButtonRefs.current[idx] = el;
                  }}
                  id={tabId}
                  type="button"
                  role="tab"
                  tabIndex={active ? 0 : -1}
                  aria-selected={active}
                  aria-controls={panelId}
                  onKeyDown={(e) => {
                    if (rawTabs.length === 0) return;
                    if (e.key === "ArrowRight") {
                      e.preventDefault();
                      e.stopPropagation();
                      const rtl = e.currentTarget.matches(":dir(rtl)");
                      moveTabFocus((idx + (rtl ? -1 : 1) + rawTabs.length) % rawTabs.length);
                    } else if (e.key === "ArrowLeft") {
                      e.preventDefault();
                      e.stopPropagation();
                      const rtl = e.currentTarget.matches(":dir(rtl)");
                      moveTabFocus((idx + (rtl ? 1 : -1) + rawTabs.length) % rawTabs.length);
                    } else if (e.key === "Home") {
                      e.preventDefault();
                      e.stopPropagation();
                      moveTabFocus(0);
                    } else if (e.key === "End") {
                      e.preventDefault();
                      e.stopPropagation();
                      moveTabFocus(rawTabs.length - 1);
                    }
                  }}
                  onClick={(e) => {
                    e.stopPropagation();
                    setActiveTabIdx(idx);
                  }}
                  className={`rounded-md px-3 py-1.5 text-xs font-medium cursor-pointer ${
                    active ? "bg-zinc-100 text-zinc-950" : "bg-zinc-900 text-zinc-300 hover:bg-zinc-800"
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
          {rawTabs.map((tab, idx) => {
            const active = idx === safeIdx;
            return (
              <div
                key={`${uniqueId}-tabpanel-${idx}`}
                id={`${uniqueId}-tabpanel-${idx}`}
                role="tabpanel"
                aria-labelledby={`${uniqueId}-tab-${idx}`}
                hidden={!active}
                tabIndex={active ? 0 : -1}
                className="text-sm text-zinc-300"
              >
                {active ? (tab.body ?? tab.content ?? "") : null}
              </div>
            );
          })}
        </div>
      );
    }

    case "dialog":
    case "lightbox": {
      const title = asString(node.props.title, node.name);
      const triggerLabel = asString(node.props.triggerLabel, "Open dialog");
      // Native modality uses this element's owner document, preserving the
      // graph scope in the preview iframe without a portal into editor chrome.
      return (
        <div {...frameAttrs} className="inline-block">
          <Button
            ref={dialogTriggerRef}
            type="button"
            variant="outline"
            size="sm"
            aria-haspopup="dialog"
            aria-controls={`${uniqueId}-dialog`}
            onClick={(e) => {
              e.stopPropagation();
              const dialog = dialogRef.current;
              if (!dialog || dialog.open) return;
              dialog.showModal();
              setOpenDialog(true);
            }}
          >
            {triggerLabel}
          </Button>
          <dialog
            ref={dialogRef}
            id={`${uniqueId}-dialog`}
            aria-labelledby={`${uniqueId}-dlg-title`}
            onClose={() => setOpenDialog(false)}
            onClick={(e) => e.stopPropagation()}
            className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-1.5rem)] max-w-lg overflow-y-auto rounded-xl border border-border bg-popover p-4 text-popover-foreground shadow-lg backdrop:bg-black/70"
          >
            <div className="flex items-center justify-between gap-2">
                  <h3 id={`${uniqueId}-dlg-title`} className="text-sm font-semibold text-white">
                    {title}
              </h3>
                  <Button type="button" variant="ghost" size="sm" onClick={() => dialogRef.current?.close()}>
                    Close
              </Button>
            </div>
            <p className="mt-2 text-xs text-muted-foreground">{asString(node.props.body)}</p>
            {openDialog ? ctx.renderChildren(node.id, "default") : null}
          </dialog>
        </div>
      );
    }

    case "tooltip":
      return (
        <span
          {...frameAttrs}
          title={asString(node.props.tip, node.name)}
          className="inline-flex items-center gap-1 text-xs text-muted-foreground underline decoration-dotted"
        >
          <Info className="h-3.5 w-3.5" aria-hidden="true" />
          <span>{asString(node.props.label, node.name)}</span>
        </span>
      );

    case "popover":
    case "menu":
    case "pagination":
      return (
        <nav {...frameAttrs} aria-label={node.name} className="flex items-center gap-2 text-xs text-zinc-300">
          <span>{asString(node.props.label, node.name)}</span>
          {ctx.renderChildren(node.id, "default")}
        </nav>
      );

    case "toast":
      return (
        <div {...frameAttrs} className="flex items-center gap-2">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={(e) => {
              e.stopPropagation();
              setToastOpen((v) => !v);
            }}
          >
            {asString(node.props.triggerLabel, "Preview status toast")}
          </Button>
          {toastOpen && (
            <span role="status" className="rounded-md border border-border bg-card px-2.5 py-1 text-xs text-zinc-200">
              {asString(node.props.message, "Changes saved to private draft.")}
            </span>
          )}
        </div>
      );

    case "skip_link":
      if (ctx.previewMode) {
        return (
          <button
            type="button"
            {...frameAttrs}
            onClick={(e) => {
              e.stopPropagation();
              triggerActionOrNotice("Simulated Skip to content anchor");
            }}
            className="skip-link"
          >
            {asString(node.props.label, "Skip to content")}
          </button>
        );
      }
      return (
        <a {...frameAttrs} href="#public-content" className="skip-link">
          {asString(node.props.label, "Skip to content")}
        </a>
      );

    // Forms & Controls R01-R09 (never submit real mutations in previewMode)
    case "form":
      return (
        <form
          {...frameAttrs}
          onSubmit={(e) => {
            e.preventDefault();
            triggerActionOrNotice(`Preview blocked real submission of "${node.name}"`);
          }}
          className="space-y-3 rounded-xl border border-border bg-card p-4"
        >
          {ctx.renderChildren(node.id, "default")}
        </form>
      );

    case "fieldset":
      return (
        <fieldset {...frameAttrs} className="space-y-2 rounded-lg border border-border/70 p-3">
          {node.props.legend ? (
            <legend className="px-1 text-xs font-medium text-zinc-300">{asString(node.props.legend)}</legend>
          ) : null}
          {ctx.renderChildren(node.id, "default")}
        </fieldset>
      );

    case "field_label":
      return (
        <label {...frameAttrs} htmlFor={`${uniqueId}-input`} className="block text-xs font-medium text-zinc-200">
          {asString(node.props.label, node.name)}
        </label>
      );

    case "input":
    case "textarea":
    case "select":
    case "checkbox":
      return (
        <div {...frameAttrs} className="space-y-1 text-xs">
          <label htmlFor={`${uniqueId}-ctrl`} className="block font-medium text-zinc-300">
            {asString(node.props.label, node.name)}
          </label>
          <input
            id={`${uniqueId}-ctrl`}
            type={node.kind === "checkbox" ? "checkbox" : "text"}
            readOnly
            value={asString(node.props.placeholder, "")}
            className="rounded-md border border-input bg-background px-2.5 py-1.5 text-xs text-zinc-300"
          />
        </div>
      );

    case "file_upload":
      return (
        <div {...frameAttrs} className="flex items-center gap-2 rounded-lg border border-dashed border-border p-3 text-xs text-muted-foreground">
          <Upload className="h-4 w-4" aria-hidden="true" />
          <span>{asString(node.props.label, "Upload slot")}</span>
        </div>
      );

    case "validation_summary":
      return (
        <div {...frameAttrs} role="alert" className="rounded-lg border border-red-500/40 bg-red-950/30 p-3 text-xs text-red-200">
          {asString(node.props.message, "Validation summary slot")}
        </div>
      );

    // Collections & Records C01-C11
    case "collection": {
      const binding = node.binding || { providerId: "releases", limit: 3, requiredAudience: "anonymous" as const };
      const releaseRead = binding.providerId === "releases" ? ctx.releaseRead : undefined;
      const state = ctx.runtimeState === "default" ? releaseRead?.state ?? "default" : ctx.runtimeState;
      const renderStateOnly = (body: React.ReactNode) => <div {...frameAttrs} data-ef-collection-state={state}>{body}</div>;
      if (ctx.runtimeState === "denied" || !hasAudienceAccess(ctx.audience, binding.requiredAudience ?? "anonymous")) {
        return renderStateOnly(renderHistoryState("denied", "Sign in with authorized permissions to view this protected feed."));
      }
      if (state === "loading") {
        return renderStateOnly(renderHistoryState("loading", "Loading collection items."));
      }
      if (state === "unavailable") {
        return renderStateOnly(renderHistoryState("unavailable", "Source temporarily unavailable. Saved archive remains preserved.", undefined, releaseRead?.retry));
      }
      const stale = state === "stale" ? renderHistoryState(
        "stale", releaseRead ? "Source temporarily unavailable. Saved archive remains preserved." : undefined,
        releaseRead ? "Saved Archive" : undefined, releaseRead?.retry,
      ) : null;
      const releaseRecords = () => ctx.records.map(record => {
        const projected = releaseCopy(record, false);
        if (!releaseRead || state !== "stale") return projected;
        // Do not derive live stock or live-stock filters from the saved records.
        return { ...projected, isAvailable: undefined };
      });
      const view =
        state === "empty"
          ? { items: [], denied: false, deniedReason: undefined }
          : resolveCollectionView(
              binding.providerId === "releases" ? releaseRecords() : ctx.records,
              binding, ctx.audience,
            );

      if (view.denied) {
        return renderStateOnly(renderHistoryState("denied", view.deniedReason || "Collection query restricted for this role."));
      }
      if (view.items.length === 0) {
        return renderStateOnly(<>{stale}{renderHistoryState("empty", "No items matched this collection view.")}</>);
      }

      const templateSlotMode = ctx.getSlotMode?.(node.id, "itemTemplate") ?? "empty";
      if (templateSlotMode === "blank") {
        return <div {...frameAttrs} data-ef-collection-template="blank">{stale}</div>;
      }
      if (templateSlotMode !== "empty") {
        return (
          <div {...frameAttrs} data-ef-collection-template="authored" className="grid gap-4 md:grid-cols-3">
            {stale && <div className="col-span-full">{stale}</div>}
            {view.items.map((item, idx) => {
              const rec = item as { id: string } & Record<string, unknown>;
              const id = String(rec.id || idx);
              return (
                <div key={id} className="min-w-0">
                  {ctx.renderChildren(node.id, "itemTemplate", rec)}
                </div>
              );
            })}
          </div>
        );
      }

      return (
        <div {...frameAttrs} className="grid gap-4 md:grid-cols-3">
          {stale && <div className="col-span-full">{stale}</div>}
          {view.items.map((item, idx) => {
            const id = String((item as Record<string, unknown>).id || idx);
            const name = String((item as Record<string, unknown>).name || `Item ${id}`);
            const desc = String((item as Record<string, unknown>).description || "");
            const stock = formatAvailabilityStatus((item as Record<string, unknown>).isAvailable);
            const price = (item as Record<string, unknown>).price;
            const annotation = ctx.graph.curatedAnnotations[id];
            return (
              <Card key={id} className="flex flex-col justify-between gap-3 border-border bg-card p-4">
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[11px] text-muted-foreground">#{id}</span>
                    <Badge data-ef-stock-badge="true" variant={stock.variant} className="text-[10px]">
                      {stock.label}
                    </Badge>
                  </div>
                  {annotation?.editorialBadge && (
                    <Badge variant="outline" className="text-[10px]">
                      {annotation.editorialBadge}
                    </Badge>
                  )}
                  <h3 className="text-sm font-semibold text-white">{name}</h3>
                  {desc && <p className="line-clamp-2 text-xs text-muted-foreground">{desc}</p>}
                  {annotation?.ownerNote && (
                    <p className="rounded border border-border bg-zinc-950 px-2 py-1 text-[11px] text-zinc-300">
                      {annotation.ownerNote}
                    </p>
                  )}
                </div>
                <div className="flex items-center justify-between border-t border-border pt-2 text-xs">
                  <span className="text-muted-foreground tabular-nums">
                    {hasAudienceAccess(ctx.audience, "member") && price !== undefined
                      ? formatBoundValue(price, { kind: "currency", currency: "USD", zeroText: "$0.00 (Free)" }).text
                      : "Public record"}
                  </span>
                  <span className="font-mono text-[10px] text-zinc-500">
                    {state === "stale" ? "Saved Archive" : "Live"}
                  </span>
                </div>
              </Card>
            );
          })}
        </div>
      );
    }

    case "record_scope": {
      const record = ctx.activeRecord || ctx.records[0] || {};
      const projected = projectRecordForAudience(
        node.binding?.providerId || "release_detail",
        record,
        ctx.audience,
      );
      return (
        <div {...frameAttrs} className="space-y-3 rounded-xl border border-border bg-card p-4">
          <div className="text-xs font-mono text-muted-foreground">
            Record #{String(projected.id || "—")}
          </div>
          {ctx.renderChildren(node.id, "default", { ...projected, id: String(projected.id ?? "") })}
        </div>
      );
    }

    case "field_binding": {
      const input = ctx.activeRecord || ctx.records[0] || {};
      const binding = node.binding;
      const record: Record<string, unknown> = binding
        ? projectRecordForAudience(binding.providerId, input, ctx.audience)
        : {};
      let val: unknown = binding?.fieldPath ? record[binding.fieldPath] : undefined;
      if (binding?.calculation) {
        const calc = evaluateCalculation(binding.calculation, record, ctx.audience);
        if (calc.status === "denied") return null;
        val = calc.value;
      }
      const formatted = formatBoundValue(val, binding?.formatter);
      if (formatted.omitted) return null;
      return (
        <div {...frameAttrs} className="flex items-center justify-between gap-3 text-xs">
          <span className="text-muted-foreground">{asString(node.props.label, binding?.fieldPath || node.name)}</span>
          <span className="font-medium text-white tabular-nums">
            {formatted.text}
          </span>
        </div>
      );
    }

    case "timeline": {
      const record = ctx.activeRecord || ctx.records[0] || {};
      const listingId = typeof record.id === "string" ? record.id : undefined;
      const verified = [
        {
          id: "ev-detected",
          label: asString(node.props.detectedLabel, "First Detected"),
          timestamp: typeof record.detectedAt === "number" ? record.detectedAt : null,
        },
        {
          id: "ev-verified",
          label: asString(node.props.verifiedLabel, "Last Verified"),
          timestamp: typeof record.lastVerifiedAt === "number" ? record.lastVerifiedAt : null,
        },
        ...(typeof record.soldOutAt === "number"
          ? [{ id: "ev-sold", label: asString(node.props.soldOutLabel, "Confirmed Sold Out"), timestamp: record.soldOutAt }]
          : []),
      ];
      const annotation: CuratedReleaseAnnotation | undefined = listingId ? ctx.graph.curatedAnnotations[listingId] : undefined;
      if (node.id === "history-detail-timeline" && !annotation) {
        const timestamp = (value: unknown) => typeof value === "number" ? value : undefined;
        return (
          <div {...frameAttrs} className="grid gap-3 rounded-lg border border-border bg-zinc-950 p-4 text-xs sm:grid-cols-2 lg:grid-cols-3 sm:p-5 tabular-nums">
            <VehicleTimelineFields detectedAt={timestamp(record.detectedAt)}
              lastVerifiedAt={timestamp(record.lastVerifiedAt)} soldOutAt={timestamp(record.soldOutAt)}
              detectedLabel={asString(node.props.detectedLabel, "First Recorded")}
              verifiedLabel={asString(node.props.verifiedLabel, "Last Checked")}
              soldOutLabel={asString(node.props.soldOutLabel, "Confirmed Unavailable")} />
          </div>
        );
      }
      const merged = mergeReleaseTimeline(verified, annotation);
      return (
        <ol {...frameAttrs} className="space-y-2 rounded-xl border border-border bg-card p-4 text-xs">
          {merged.map((ev) => (
            <li key={ev.id} className="flex items-center justify-between gap-2 border-b border-border/50 pb-1.5 last:border-0 last:pb-0">
              <div>
                <span className="font-medium text-white">{ev.label}</span>
                <span className="ml-2 rounded border border-border px-1.5 py-0.5 text-[10px] text-zinc-400">
                  {ev.provenanceLabel}
                </span>
              </div>
              <span className="font-mono text-zinc-400 tabular-nums">
                {formatHistoryDataTimestamp(ev.timestamp, { kind: "date", emptyText: "Pending" }).text}
              </span>
            </li>
          ))}
        </ol>
      );
    }

    case "counters": {
      if (ctx.sourceDocumentId === HOME_MONITORING_DOC && node.id === HOME_MONITORING_NODE &&
          getNativeHomePresentationAnchor(ctx.graph, "monitoring") === node) {
        const authored = resolveNativeHomeMonitoring(ctx.graph);
        const settings = applyNativeHomeMonitoring(
          normalizeMonitoring(node.props.monitoring as Partial<MonitoringAppearance> | undefined), authored,
        );
        const cadence = typeof node.props.storeCheckIntervalMinutes === "number" ? node.props.storeCheckIntervalMinutes : undefined;
        // Composition does not fetch heartbeat data. Show the native pending or
        // unavailable state rather than presenting derived counts as real monitoring.
        return (
          <section {...frameAttrs} className="w-full overflow-x-clip border-b border-border bg-zinc-950/70">
            <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
              <div className="mx-auto w-full max-w-xl">
                <MonitoringCardLayout settings={settings} instances={authored?.instances}
                  showScheduled={node.props.showScheduledCheck !== false}
                  scheduledLabel={authored?.scheduledLabel ?? asString(node.props.scheduledCheckLabel, "Scheduled Store Check")}
                  snapshot={{
                    state: ctx.runtimeState === "loading" ? "loading" : ctx.runtimeState === "unavailable" ? "verification_blocked" : ctx.runtimeState === "stale" ? "data_stale" : "monitoring_pending",
                    intervalMs: getStoreCheckIntervalMs({ storeCheckIntervalMinutes: cadence }),
                  }} />
              </div>
            </div>
          </section>
        );
      }
      const now = ctx.simulatedNowMs ?? Date.now();
      return (
        <div {...frameAttrs} className="mx-auto grid w-full max-w-4xl gap-3 px-4 py-4 sm:grid-cols-3">
          <Card className="p-3.5 bg-card border-border">
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <Clock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Archive Snapshot</span>
            </div>
            <p className="mt-1 text-base font-semibold text-white tabular-nums">
              {ctx.records.length} drops tracked
            </p>
          </Card>
          <Card className="p-3.5 bg-card border-border">
            <div className="text-xs text-muted-foreground">In Stock Now</div>
            <p className="mt-1 text-base font-semibold text-white tabular-nums">
              {ctx.records.filter((r) => r.isAvailable === true).length} active
            </p>
          </Card>
          <Card className="p-3.5 bg-card border-border">
            <div className="text-xs text-muted-foreground">Evaluation Clock</div>
            <p className="mt-1 text-xs font-mono text-zinc-300 tabular-nums">
              {formatBoundValue(now, { kind: "date" }).text}
            </p>
          </Card>
        </div>
      );
    }

    case "filter_bar":
      return (
        <div {...frameAttrs} className="flex flex-wrap items-center gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs">
          <Badge variant="secondary">{asString(node.props.allLabel, "All")}</Badge>
          <Badge variant="outline">{asString(node.props.inStockLabel, "In Stock")}</Badge>
          <Badge variant="outline">{asString(node.props.soldOutLabel, "Sold Out")}</Badge>
        </div>
      );

    case "release_card": {
      const rec = ctx.activeRecord;
      const recId = rec?.id ? String(rec.id) : "";
      const annotation = recId ? ctx.graph.curatedAnnotations[recId] : undefined;
      return (
        <Card {...frameAttrs} className="flex h-full flex-col justify-between gap-3 border-border bg-card p-4">
          <div className="space-y-2.5">
            {ctx.renderChildren(node.id, "media", rec)}
            <div className="flex flex-wrap items-center justify-between gap-2">
              {recId ? (
                <span className="font-mono text-[11px] text-muted-foreground">#{recId}</span>
              ) : (
                <span className="text-xs font-semibold text-white">{node.name}</span>
              )}
              <div className="flex flex-wrap items-center gap-1.5">
                {ctx.renderChildren(node.id, "badge", rec)}
                {node.id === HOME_RELEASE_TEMPLATE && ctx.renderChildren(node.id, "availability-media", rec)}
                {annotation?.editorialBadge ? (
                  <Badge variant="outline" className="text-[10px]">
                    {annotation.editorialBadge}
                  </Badge>
                ) : null}
              </div>
            </div>
            <div className="space-y-1.5">
              {node.id === HOME_RELEASE_TEMPLATE && ctx.renderChildren(node.id, "availability-before-title", rec)}
              {ctx.renderChildren(node.id, "default", rec)}
              {node.id === HOME_RELEASE_TEMPLATE && ctx.renderChildren(node.id, "availability-after-title", rec)}
              {annotation?.ownerNote ? (
                <p className="rounded border border-border bg-zinc-950 px-2 py-1 text-[11px] text-zinc-300">
                  {annotation.ownerNote}
                </p>
              ) : null}
            </div>
          </div>
          <div className="space-y-2 border-t border-border pt-2">
            {ctx.renderChildren(node.id, "metadata", rec)}
            {node.id === HOME_RELEASE_TEMPLATE && ctx.renderChildren(node.id, "availability-after-times", rec)}
            <div className="flex flex-wrap items-center justify-between gap-2">
              {ctx.renderChildren(node.id, "actions", rec)}
            </div>
          </div>
        </Card>
      );
    }

    case "vehicle_detail": {
      // The route supplies its exact selection. Preview may supply a single
      // synthetic row, but must never substitute a different live vehicle.
      const selected = ctx.activeRecord ?? (ctx.previewMode && ctx.records.length === 1 ? ctx.records[0] : null);
      const renderDetailState = (body: React.ReactNode) => <div {...frameAttrs} data-ef-history-detail-state={ctx.runtimeState}>{body}</div>;
      if (ctx.runtimeState === "denied" || !hasAudienceAccess(ctx.audience, node.binding?.requiredAudience ?? "anonymous")) {
        return renderDetailState(renderHistoryState("denied", "Sign in with authorized permissions to view this record."));
      }
      if (ctx.runtimeState === "loading") {
        return renderDetailState(renderHistoryState("loading", "Loading vehicle history."));
      }
      if (ctx.runtimeState === "unavailable") {
        return renderDetailState(renderHistoryState("unavailable", undefined, "Couldn't load vehicle history"));
      }
      if (!selected || ctx.runtimeState === "empty") {
        return renderDetailState(<>{ctx.runtimeState === "stale" && renderHistoryState("stale")}{renderHistoryState("empty", undefined, "Historical Listing Not Found")}</>);
      }
      const projected = projectRecordForAudience("release_detail", releaseCopy(selected, true), ctx.audience);
      const record = { ...projected, id: selected.id };
      return (
        <Card {...frameAttrs} className="space-y-4 border-border bg-card p-4">
          {ctx.runtimeState === "stale" && renderHistoryState("stale")}
          {ctx.renderChildren(node.id, "default", record)}
          {ctx.renderChildren(node.id, "metadata", record)}
        </Card>
      );
    }
    case "data_table":
      return (
        <Card {...frameAttrs} className="p-4 bg-card border-border space-y-2">
          <div className="text-sm font-semibold text-white">{node.name}</div>
          {ctx.renderChildren(node.id, "default")}
          {ctx.renderChildren(node.id, "metadata")}
        </Card>
      );

    case "state_panel":
      return (
        <Card {...frameAttrs} className="p-4 bg-card border-border text-xs text-zinc-300 space-y-1.5">
          <div className="font-semibold text-white">{asString(node.props.title, node.name)}</div>
          {node.props.body ? <p className="text-muted-foreground">{asString(node.props.body)}</p> : null}
          {ctx.renderChildren(node.id, "default")}
        </Card>
      );

    // Site Shells & Recipes S01-S09
    case "error_shell": {
      const kind = node.props.kind === "denied" || node.props.kind === "unavailable" ? node.props.kind : "not_found";
      // Keep the original visitor card for arbitrary or linked custom-page nodes.
      // Only the proven migrated HTTP fallback anchor uses the native fallback.
      if (ctx.sourceDocumentId !== nativeErrorLayoutVariants[kind].documentId || getNativeErrorLayoutAnchor(ctx.graph, kind) !== node) {
        const kind = (asString(node.props.kind, "not_found") as "not_found" | "unavailable" | "denied");
        const heading = asString(node.props.heading, "This page could not be found");
        const body = asString(node.props.body);
        const primaryLabel = asString(node.props.primaryActionLabel, "Go to homepage");
        const primaryHref = asString(node.props.primaryActionHref, "/");
        const IconComp = kind === "denied" ? Lock : kind === "unavailable" ? ServerCrash : SearchX;
        return (
          <div {...frameAttrs} className="mx-auto my-8 w-full max-w-md rounded-xl border border-border bg-card p-6">
            <IconComp className="mb-4 h-6 w-6 text-muted-foreground" aria-hidden="true" />
            <p className="text-xs text-muted-foreground">Everfall Limited Watcher</p>
            <h1 className="mt-2 text-xl font-semibold text-white">{heading}</h1>
            {body && <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>}
            <div className="mt-5 flex flex-wrap gap-2">
              {ctx.previewMode ? (
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => triggerActionOrNotice(`Simulated error action: ${primaryLabel}`)}
                >
                  {primaryLabel}
                </Button>
              ) : (
                <Button size="sm" variant="outline" asChild>
                  <a href={isSafeHref(primaryHref) || "/"}>{primaryLabel}</a>
                </Button>
              )}
            </div>
          </div>
        );
      }
      const authored = ctx.graph.errorVariants?.[kind];
      const readCopy = (value: unknown, inherited?: string) => typeof value === "string" ? value : inherited;
      const copy = {
        heading: readCopy(node.props.heading, authored?.heading),
        body: readCopy(node.props.body, authored?.body),
        primaryActionLabel: readCopy(node.props.primaryActionLabel, authored?.primaryActionLabel),
        primaryActionHref: isSafeHref(readCopy(node.props.primaryActionHref, authored?.primaryActionHref) ?? "") || "/",
        secondaryActionLabel: readCopy(node.props.secondaryActionLabel, authored?.secondaryActionLabel),
      };
      return <div {...frameAttrs}>
        <RouteState kind={kind} embedded copy={copy}
          nativeLayout={sanitizeNativeErrorLayout(node.props.nativeErrorLayout)}
          simulateAction={ctx.previewMode ? (label) => triggerActionOrNotice(`Simulated error action: ${label}`) : undefined} />
      </div>;
    }

    case "hero_recipe": {
      const badgeText = asString(node.props.badgeText);
      const primaryLabel = asString(node.props.primaryCtaLabel);
      const featuresLabel = asString(node.props.featuresCtaLabel);
      const docHasActionChild = Object.values(ctx.graph.documents).some(
        (d) =>
          Boolean(d.nodes[node.id]) &&
          Object.values(d.nodes).some((c) => c.parentId === node.id && c.slotName === "actions"),
      );
      const showInlinePrimary =
        !node.props.hasActionSlots && !docHasActionChild &&
        node.props.primaryCtaDisposition !== "explicit_blank" &&
        primaryLabel !== "";
      return (
        <section {...frameAttrs} className="w-full border-b border-border bg-background px-4 py-12 text-center sm:px-6">
          <div className="mx-auto max-w-4xl space-y-5">
            {node.props.showHeroBadge !== false && badgeText && (
              <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3.5 py-1 text-xs font-medium text-zinc-300">
                {badgeText}
              </span>
            )}
            {node.props.hasMessageSlots ? ctx.renderChildren(node.id, "default") : (
              <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
                Everfall Limited Watcher
              </h1>
            )}
            <div className="flex flex-wrap justify-center gap-3">
              {showInlinePrimary && (
                <Button
                  type="button"
                  onClick={() => triggerActionOrNotice(`Simulated CTA: ${primaryLabel}`)}
                >
                  {primaryLabel}
                </Button>
              )}
              {ctx.renderChildren(node.id, "actions")}
              {!node.props.hasActionSlots && featuresLabel && (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => triggerActionOrNotice(`Simulated navigation: ${featuresLabel}`)}
                >
                  {featuresLabel}
                </Button>
              )}
            </div>
          </div>
        </section>
      );
    }

    case "creator_contact": {
      if (node.props.visible === false) return null;
      const heading = asString(node.props.heading, "Creator & Support Contact");
      const email = asString(node.props.email);
      const contactText = asString(node.props.contactText);
      return (
        <Card {...frameAttrs} className="p-5 bg-card border-border space-y-2.5">
          <h3 className="text-base font-semibold text-white">{heading}</h3>
          {contactText && <p className="text-sm text-muted-foreground">{contactText}</p>}
          {email && (
            <div className="flex items-center gap-2 text-xs font-mono text-zinc-200 select-all">
              <Copy className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
              <span>{email}</span>
            </div>
          )}
          {ctx.renderChildren(node.id, "avatar")}
          {ctx.renderChildren(node.id, "links")}
        </Card>
      );
    }

    case "widget_preview": {
      const exampleMode = node.props.featuresExampleMode;
      if (exampleMode === "in_stock" || exampleMode === "sold_out" || exampleMode === "widget") {
        if (!ctx.previewMode || !studioFeatureExamples) return null;
        const owner = Object.values(ctx.graph.documents)
          .find(doc => doc.nodes[node.id])?.nodes["features-previews"];
        const prefix = exampleMode === "sold_out" ? "soldOut" : "inStock";
        const heading = asString(owner?.props[prefix + "EmptyHeading"]);
        const body = asString(owner?.props[prefix + "EmptyBody"]);
        return <div {...frameAttrs} className="my-3 min-w-0">
          <StudioFeatureExample mode={exampleMode} accent={asString(node.props.exampleAccentColor)} title={asString(node.props.exampleTitle)}
            subtitle={asString(node.props.exampleSubtitle)} footer={asString(node.props.exampleFooter)}
            empty={<>{heading && <p className="text-sm font-semibold">{heading}</p>}{body && <p className="text-xs text-muted-foreground">{body}</p>}</>} />
        </div>;
      }
      const isFeaturesPreview = node.binding?.providerId === "features_examples";
      const anchorId = isFeaturesPreview && !ctx.previewMode && node.props.anchorId === "discord-showcase" ? "discord-showcase" : undefined;
      const hasListing = Boolean(ctx.activeRecord || ctx.records.length);
      const showEmptyCopy = isFeaturesPreview && !hasListing && (ctx.runtimeState === "default" || ctx.runtimeState === "empty");
      return (
        <Card {...frameAttrs} id={anchorId} className="p-5 bg-card border-border space-y-2">
          {asString(node.props.sectionBadge) && <p className="text-xs text-muted-foreground">{asString(node.props.sectionBadge)}</p>}
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-base font-semibold text-white">
              {asString(node.props.heading, "Discord Preview")}
            </h3>
            <Badge variant="outline" className="text-[10px]">
              {asString(node.props.provenanceLabel, "Illustrative Example Data")}
            </Badge>
          </div>
          {node.props.subheading ? (
            <p className="text-xs text-muted-foreground">{asString(node.props.subheading)}</p>
          ) : null}
          {ctx.previewMode && ctx.renderChildren(node.id)}
          {showEmptyCopy && (!ctx.previewMode || !studioFeatureExamples || node.props.featuresExamplesImported !== true) && (
            <Tabs defaultValue="in_stock" className="mt-3">
              <TabsList aria-label={asString(node.props.heading, node.name)}>
                <TabsTrigger value="in_stock">In Stock</TabsTrigger>
                <TabsTrigger value="sold_out">Sold Out</TabsTrigger>
              </TabsList>
              <TabsContent value="in_stock">
                {asString(node.props.inStockEmptyHeading) && <p className="text-sm font-semibold text-white">{asString(node.props.inStockEmptyHeading)}</p>}
                {asString(node.props.inStockEmptyBody) && <p className="text-xs text-muted-foreground">{asString(node.props.inStockEmptyBody)}</p>}
              </TabsContent>
              <TabsContent value="sold_out">
                {asString(node.props.soldOutEmptyHeading) && <p className="text-sm font-semibold text-white">{asString(node.props.soldOutEmptyHeading)}</p>}
                {asString(node.props.soldOutEmptyBody) && <p className="text-xs text-muted-foreground">{asString(node.props.soldOutEmptyBody)}</p>}
              </TabsContent>
            </Tabs>
          )}
        </Card>
      );
    }

    case "setup_panel": {
      const targetRecord = ctx.activeRecord || ctx.records[0] || null;
      const isGuardedSettings =
        node.binding?.providerId === "server_settings" ||
        node.action?.requiredContext === "guildId";
      if (isGuardedSettings) {
        if (!ctx.previewMode) return null;
        const evalCtx = evaluateServerSettingsContext(targetRecord, ctx.audience);
        if (!evalCtx.authorized) {
          return (
            <Card {...frameAttrs} className="p-5 bg-card border-border space-y-2">
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Lock className="h-4 w-4 text-muted-foreground" aria-hidden="true" />
                <span>Access Restricted</span>
              </div>
              <p className="text-xs text-muted-foreground">{evalCtx.reason}</p>
            </Card>
          );
        }
        const saveLabel = asString(node.props.saveLabel, node.action?.label || "Save server settings");
        return (
          <Card {...frameAttrs} className="p-5 bg-card border-border space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-base font-semibold text-white">{node.name}</h3>
              {!evalCtx.hasGuildContext ? (
                <Badge variant="warning" className="text-[10px]">
                  <AlertTriangle className="mr-1 h-3 w-3" aria-hidden="true" />
                  Select server context
                </Badge>
              ) : (
                <Badge variant="secondary" className="font-mono text-[10px]">
                  Guild {evalCtx.guildId}
                </Badge>
              )}
            </div>
            {!evalCtx.hasGuildContext && evalCtx.reason ? (
              <p className="text-xs text-amber-200">{evalCtx.reason}</p>
            ) : null}
            {ctx.renderChildren(node.id, "default", targetRecord as ({ id: string } & Record<string, unknown>) | null)}
            <div className="pt-1">
              <Button
                type="button"
                size="sm"
                disabled={!evalCtx.hasGuildContext}
                onClick={(e) => {
                  e.stopPropagation();
                  triggerActionOrNotice(
                    node.action?.simulationOnlyNotice ||
                      `Simulated save for guild ${evalCtx.guildId || "unknown"}`,
                  );
                }}
              >
                {saveLabel}
              </Button>
            </div>
          </Card>
        );
      }

      return (
        <Card {...frameAttrs} className="p-5 bg-card border-border space-y-3">
          <h3 className="text-base font-semibold text-white">{node.name}</h3>
          {ctx.renderChildren(node.id, "default")}
        </Card>
      );
    }

    case "navbar": {
      const brandTitle = asString(node.props.brandTitle, "Everfall Limited Watcher");
      const isMobile = ctx.shellPreview?.mobile === true;
      const visibleLinks = shellLinks(isMobile ? ctx.shellPreview?.mobileLinks ?? node.props.links : node.props.links, ctx.audience);
      const mobileMode = ctx.shellPreview?.mobileNavMode;
      const pillLinks = ctx.shellPreview?.navigationStyle === "pills";
      const linkClass = pillLinks
        ? "rounded-full border border-border px-2.5 py-1 text-zinc-300 hover:text-white"
        : "text-zinc-300 hover:text-white";
      const navigation = (
        <nav aria-label="Primary navigation" className="flex flex-wrap items-center gap-3">
          {visibleLinks.map((link, idx) =>
            ctx.previewMode ? (
              <button
                key={link.id || idx}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  triggerActionOrNotice("Simulated nav to " + (link.url || "/"));
                }}
                className={linkClass + " cursor-pointer"}
              >
                {link.label}
              </button>
            ) : (
              <a
                key={link.id || idx}
                href={isSafeHref(link.url || "/") || "/"}
                className={linkClass}
              >
                {link.label}
              </a>
            ),
          )}
        </nav>
      );
      return (
        <header
          {...frameAttrs}
          className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-background/95 px-4 py-3 text-xs"
        >
          <span className="font-semibold text-white">{brandTitle}</span>
          {!isMobile || mobileMode === "inline" || (mobileMode === "none" && ctx.shellPreview?.mobileLinks && visibleLinks.length > 0) ? navigation :
            mobileMode === "drawer" ? (
              <details data-ef-shell-mobile-menu="" className="relative rounded border border-border px-2.5 py-1.5">
                <summary className="cursor-pointer text-zinc-200">Menu</summary>
                <div className="mt-2">{navigation}</div>
              </details>
            ) : null}
        </header>
      );
    }

    case "footer": {
      const brandTitle = asString(node.props.brandTitle, "Everfall Limited Watcher");
      const footerText = asString(node.props.footerText);
      const rawLinks = shellLinks(node.props.links, ctx.audience);
      return (
        <footer
          {...frameAttrs}
          className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border bg-background px-4 py-5 text-xs text-muted-foreground"
        >
          <div className="space-y-1">
            <span className="font-medium text-zinc-200">{brandTitle}</span>
            {footerText ? <p className="text-[11px]">{footerText}</p> : null}
          </div>
          <nav aria-label="Footer navigation" className="flex flex-wrap items-center gap-3">
            {rawLinks.map((link, idx) =>
              ctx.previewMode ? (
                <button
                  key={link.id || idx}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    triggerActionOrNotice(`Simulated footer nav to ${link.url || "/"}`);
                  }}
                  className="text-zinc-400 hover:text-white cursor-pointer"
                >
                  {link.label}
                </button>
              ) : (
                <a
                  key={link.id || idx}
                  href={isSafeHref(link.url || "/") || "/"}
                  className="text-zinc-400 hover:text-white"
                >
                  {link.label}
                </a>
              ),
            )}
          </nav>
        </footer>
      );
    }

    case "account_menu":
    case "mobile_menu":
      return (
        <div {...frameAttrs} className="inline-flex items-center px-3 py-1.5 text-xs text-muted-foreground">
          {ctx.previewMode ? (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                triggerActionOrNotice(`Simulated ${node.kind.replace("_", " ")}: ${node.name}`);
              }}
              className="rounded border border-border px-2 py-1 text-[11px] text-zinc-300 hover:bg-zinc-900 cursor-pointer"
            >
              {asString(node.props.signInLabel || node.props.triggerLabel || node.props.brandTitle, node.name)}
            </button>
          ) : (
            <span>{asString(node.props.brandTitle, node.name)}</span>
          )}
        </div>
      );

    case "component_instance":
      return (
        <div {...frameAttrs} className="min-w-0">
          {(ctx.slotNames ?? ["default"]).map((slot) => ctx.renderChildren(node.id, slot))}
        </div>
      );
    default:
      return (
        <div {...frameAttrs} className="min-w-0">
          {ctx.renderChildren(node.id, "default")}
        </div>
      );
  }
}
