import { useId, useRef, useState, type ReactNode } from "react";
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
  mergeReleaseTimeline,
  projectRecordForAudience,
  resolveCollectionView,
} from "../../../shared/dataBindings";
import { safeExternalUrl } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";

export interface SlotRenderContext {
  graph: SiteGraphDocument;
  audience: AudienceRole;
  runtimeState: RuntimeViewState;
  records: Array<{ id: string } & Record<string, unknown>>;
  activeRecord?: ({ id: string } & Record<string, unknown>) | null;
  previewMode?: boolean;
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

function isSafeHref(href: string): string | null {
  const trimmed = href.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("/") || trimmed.startsWith("#")) return trimmed;
  return safeExternalUrl(trimmed);
}

function formatAvailabilityStatus(isAvailable: unknown): {
  label: "In Stock" | "Sold Out" | "Status Unknown";
  variant: "default" | "secondary" | "outline";
} {
  if (isAvailable === true) {
    return { label: "In Stock", variant: "default" };
  }
  if (isAvailable === false) {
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

export function PrimitiveSlotView({
  node,
  ctx,
  compiledCss,
}: {
  node: GraphNode;
  ctx: SlotRenderContext;
  compiledCss?: React.CSSProperties;
}) {
  const uniqueId = useId();
  const tabButtonRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const dialogTriggerRef = useRef<HTMLButtonElement | null>(null);
  const [openDisclosure, setOpenDisclosure] = useState(Boolean(node.props.defaultOpen));
  const [openDialog, setOpenDialog] = useState(false);
  const [activeTabIdx, setActiveTabIdx] = useState(0);
  const [galleryIdx, setGalleryIdx] = useState(0);
  const [toastOpen, setToastOpen] = useState(false);
  const [imgBroken, setImgBroken] = useState(false);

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
    style: compiledCss,
    ...selectableProps,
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
      const heading = asString(node.props.sectionTitle) || asString(node.props.heading) || legacySec?.title || "";
      const subtitle = asString(node.props.sectionSubtitle) || legacySec?.body || "";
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
          {subtitle ? (
            <p className="mt-2 max-w-prose text-sm leading-relaxed text-muted-foreground">{subtitle}</p>
          ) : null}
          {legacySec?.buttonLabel && (
            <div className="mt-4">
              {ctx.previewMode ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => triggerActionOrNotice(`Simulated navigation to ${legacySec.buttonUrl || "/"}`)}
                >
                  {legacySec.buttonLabel}
                </Button>
              ) : (
                <Button asChild size="sm">
                  <a href={isSafeHref(legacySec.buttonUrl || "") || "/"}>{legacySec.buttonLabel}</a>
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
          <Badge {...frameAttrs} variant={status.variant} className="text-[10px]">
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
      if (!safeSrc || imgBroken) {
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
          alt={
            isDec
              ? ""
              : (ctx.activeRecord?.name ? `${String(ctx.activeRecord.name)} preview` : "") ||
                node.altText ||
                asString(node.props.alt) ||
                node.name
          }
          aria-hidden={isDec ? "true" : undefined}
          referrerPolicy="no-referrer"
          onError={() => setImgBroken(true)}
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
      const images = Array.isArray(node.props.images) ? (node.props.images as string[]) : [];
      if (images.length === 0) {
        return (
          <div
            {...frameAttrs}
            className="rounded-lg border border-dashed border-border bg-zinc-950 p-6 text-center text-xs text-muted-foreground"
          >
            No archived images attached to this gallery slot.
          </div>
        );
      }
      const idx = Math.min(galleryIdx, images.length - 1);
      return (
        <div {...frameAttrs} className="relative overflow-hidden rounded-xl border border-border bg-zinc-950">
          <img
            src={images[idx]}
            alt={node.altText || `Gallery angle ${idx + 1}`}
            referrerPolicy="no-referrer"
            className="aspect-video w-full object-cover"
          />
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
                      moveTabFocus((idx + 1) % rawTabs.length);
                    } else if (e.key === "ArrowLeft") {
                      e.preventDefault();
                      e.stopPropagation();
                      moveTabFocus((idx - 1 + rawTabs.length) % rawTabs.length);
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
            if (idx !== safeIdx) return null;
            return (
              <div
                key={`${uniqueId}-tabpanel-${idx}`}
                id={`${uniqueId}-tabpanel-${idx}`}
                role="tabpanel"
                aria-labelledby={`${uniqueId}-tab-${idx}`}
                tabIndex={0}
                className="text-sm text-zinc-300"
              >
                {tab.body ?? tab.content ?? ""}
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
      const closeDialog = () => {
        setOpenDialog(false);
        if (typeof requestAnimationFrame === "function") {
          requestAnimationFrame(() => dialogTriggerRef.current?.focus());
        } else {
          dialogTriggerRef.current?.focus();
        }
      };
      return (
        <div {...frameAttrs} className="inline-block">
          <Button
            ref={dialogTriggerRef}
            type="button"
            variant="outline"
            size="sm"
            aria-expanded={openDialog}
            onClick={(e) => {
              e.stopPropagation();
              setOpenDialog(true);
            }}
          >
            {triggerLabel}
          </Button>
          {openDialog && (
            <div
              role="dialog"
              aria-modal="true"
              aria-labelledby={`${uniqueId}-dlg-title`}
              tabIndex={-1}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  e.preventDefault();
                  e.stopPropagation();
                  closeDialog();
                }
              }}
              className="mt-2 rounded-xl border border-border bg-popover p-4 shadow-lg"
            >
              <div className="flex items-center justify-between gap-2">
                <h3 id={`${uniqueId}-dlg-title`} className="text-sm font-semibold text-white">
                  {title}
                </h3>
                <Button type="button" variant="ghost" size="sm" onClick={closeDialog}>
                  Close
                </Button>
              </div>
              <p className="mt-2 text-xs text-muted-foreground">{asString(node.props.body)}</p>
              {ctx.renderChildren(node.id, "default")}
            </div>
          )}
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
      if (ctx.runtimeState === "loading") {
        return (
          <div {...frameAttrs} className="rounded-xl border border-border bg-card p-6 text-xs text-muted-foreground">
            Loading collection items…
          </div>
        );
      }
      if (ctx.runtimeState === "unavailable") {
        return (
          <div {...frameAttrs} className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-950/20 p-5 text-xs text-amber-200">
            <span>Source temporarily unavailable. Saved archive remains preserved.</span>
            {ctx.onRetry && (
              <Button type="button" size="sm" variant="outline" onClick={ctx.onRetry}>
                Retry
              </Button>
            )}
          </div>
        );
      }
      if (ctx.runtimeState === "denied") {
        return (
          <div {...frameAttrs} className="rounded-xl border border-border bg-card p-5 text-xs text-muted-foreground">
            Sign in with authorized permissions to view this protected feed.
          </div>
        );
      }
      const view =
        ctx.runtimeState === "empty"
          ? { items: [], denied: false, deniedReason: undefined }
          : resolveCollectionView(ctx.records, binding, ctx.audience);

      if (view.denied) {
        return (
          <div {...frameAttrs} className="rounded-xl border border-border bg-card p-4 text-xs text-muted-foreground">
            {view.deniedReason || "Collection query restricted for this role."}
          </div>
        );
      }
      if (view.items.length === 0) {
        return (
          <div {...frameAttrs} className="rounded-xl border border-border bg-card p-6 text-center text-xs text-muted-foreground">
            {asString(node.props.emptyText, "No items matched this collection view.")}
          </div>
        );
      }

      const templateSlotMode = ctx.getSlotMode?.(node.id, "itemTemplate") ?? "empty";
      if (templateSlotMode === "blank") {
        return <div {...frameAttrs} data-ef-collection-template="blank" />;
      }
      if (templateSlotMode !== "empty") {
        return (
          <div {...frameAttrs} data-ef-collection-template="authored" className="grid gap-4 md:grid-cols-3">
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
                    <Badge variant={stock.variant} className="text-[10px]">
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
                    {ctx.runtimeState === "stale" ? "Saved Archive" : "Live"}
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
          {ctx.renderChildren(node.id, "default", record as { id: string } & Record<string, unknown>)}
        </div>
      );
    }

    case "field_binding": {
      const record = ctx.activeRecord || ctx.records[0] || {};
      const binding = node.binding;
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
      const listingId = String(record.id || "7815813");
      const verified = [
        {
          id: "ev-detected",
          label: "First Detected",
          timestamp: typeof record.detectedAt === "number" ? record.detectedAt : null,
        },
        {
          id: "ev-verified",
          label: "Last Verified",
          timestamp: typeof record.lastVerifiedAt === "number" ? record.lastVerifiedAt : null,
        },
        ...(typeof record.soldOutAt === "number"
          ? [{ id: "ev-sold", label: "Confirmed Sold Out", timestamp: record.soldOutAt }]
          : []),
      ];
      const annotation: CuratedReleaseAnnotation | undefined = ctx.graph.curatedAnnotations[listingId];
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
                {formatBoundValue(ev.timestamp, { kind: "date", emptyText: "Pending" }).text}
              </span>
            </li>
          ))}
        </ol>
      );
    }

    case "counters": {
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
                {annotation?.editorialBadge ? (
                  <Badge variant="outline" className="text-[10px]">
                    {annotation.editorialBadge}
                  </Badge>
                ) : null}
              </div>
            </div>
            <div className="space-y-1.5">
              {ctx.renderChildren(node.id, "default", rec)}
              {annotation?.ownerNote ? (
                <p className="rounded border border-border bg-zinc-950 px-2 py-1 text-[11px] text-zinc-300">
                  {annotation.ownerNote}
                </p>
              ) : null}
            </div>
          </div>
          <div className="space-y-2 border-t border-border pt-2">
            {ctx.renderChildren(node.id, "metadata", rec)}
            <div className="flex flex-wrap items-center justify-between gap-2">
              {ctx.renderChildren(node.id, "actions", rec)}
            </div>
          </div>
        </Card>
      );
    }

    case "data_table":
    case "vehicle_detail":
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
        !docHasActionChild &&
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
            <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-5xl">
              Everfall Limited Watcher
            </h1>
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
              {featuresLabel && (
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

    case "widget_preview":
      return (
        <Card {...frameAttrs} className="p-5 bg-card border-border space-y-2">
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
        </Card>
      );

    case "setup_panel": {
      const targetRecord = ctx.activeRecord || ctx.records[0] || null;
      const isGuardedSettings =
        node.binding?.providerId === "server_settings" ||
        node.action?.requiredContext === "guildId";
      if (isGuardedSettings) {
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
      const rawLinks = Array.isArray(node.props.links)
        ? (node.props.links as Array<{ id?: string; label?: string; url?: string; audience?: string }>)
        : [];
      const visibleLinks = rawLinks.filter((link) => {
        if (!link.label || !link.url) return false;
        if (link.audience === "admin") return ctx.audience === "admin";
        if (link.audience === "signed_in") return hasAudienceAccess(ctx.audience, "member");
        return true;
      });
      return (
        <header
          {...frameAttrs}
          className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-background/95 px-4 py-3 text-xs"
        >
          <span className="font-semibold text-white">{brandTitle}</span>
          <nav aria-label="Primary navigation" className="flex flex-wrap items-center gap-3">
            {visibleLinks.map((link, idx) =>
              ctx.previewMode ? (
                <button
                  key={link.id || idx}
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    triggerActionOrNotice(`Simulated nav to ${link.url || "/"}`);
                  }}
                  className="text-zinc-300 hover:text-white cursor-pointer"
                >
                  {link.label}
                </button>
              ) : (
                <a
                  key={link.id || idx}
                  href={isSafeHref(link.url || "/") || "/"}
                  className="text-zinc-300 hover:text-white"
                >
                  {link.label}
                </a>
              ),
            )}
          </nav>
        </header>
      );
    }

    case "footer": {
      const brandTitle = asString(node.props.brandTitle, "Everfall Limited Watcher");
      const footerText = asString(node.props.footerText);
      const rawLinks = Array.isArray(node.props.links)
        ? (node.props.links as Array<{ id?: string; label?: string; url?: string }>)
        : [];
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
    default:
      return (
        <div {...frameAttrs} className="min-w-0">
          {ctx.renderChildren(node.id, "default")}
        </div>
      );
  }
}
