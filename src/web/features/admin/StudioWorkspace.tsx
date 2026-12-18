import { CHANGELOG_NATIVE_DOCUMENT, getNativeChangelogHeading } from "../../../shared/nativeChangelogPresentation";
import { hasNativePublicFooter, hasNativePublicHeader, PUBLIC_SHELL_FOOTER, PUBLIC_SHELL_NAVBAR } from "../../../shared/nativePublicShell";
import { resolveNativeFeaturesSelection } from "../../../shared/nativeFeaturesPresentation";
import { discardStudioRecovery, listStudioRecovery, recoveryPrefix, saveStudioRecovery, type RecoveryEntry, type RecoveryPayload } from "../../../shared/studioRecovery";
import { studioInsertScope } from "@/studioInsertCatalog";
import { resolveNativeHomeMonitoringSelection, resolveNativeHomeSelection } from "../../../shared/studioInspectorApplicability";
import { NativeCanvasSelectionContext } from "@/components/common/nativeCanvasHit";
import { StudioWorkspaceRail } from "./StudioWorkspaceRail";
import { StudioDashboardSummary } from "./StudioDashboardSummary";
import { DASHBOARD_SUMMARY_DOCUMENT, DASHBOARD_SUMMARY_LAYOUT_PROP, getDashboardSummaryAnchor, sanitizeDashboardSummaryLayout } from "../../../shared/nativeDashboardSummary";
import { StudioDisclosureContext, StudioInspectorDisclosure } from "./StudioInspectorDisclosure";
import { type CSSProperties, type KeyboardEvent as ReactKeyboardEvent, type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { defaultWorkspaceView, emptyWorkspacePreferences, parseWorkspacePreferences, restoreWorkspaceSelection, serializeWorkspacePreferences,
  studioRailLimits, updateWorkspaceRail, type StudioRailId, type StudioRailPreference, updateWorkspaceDisclosure, type StudioDisclosureId, updateWorkspacePreferences, workspaceNodeTrail, workspaceRoutePreference, type StudioWorkspaceRoutePreference } from "../../../shared/studioWorkspacePreferences";
import { resolveStudioHomeCanvas, resolveStudioPreviewMode, studioLiveWorkspacePath } from "../../../shared/studioPreviewMode";
import {
  AlertTriangle,
  Columns2,
  Command,
  FlaskConical,
  Globe,
  Laptop,
  Redo2,
  Replace,
  Save,
  Smartphone,
  Tablet,
  Undo2,
} from "lucide-react";
import { toast } from "sonner";
import { getStateOnlyRootState, hasAudienceAccess } from "../../../shared/pageGraph";
import type {
  AudienceRole,

  GraphNode,
  RouteManifestEntry,
  RuntimeViewState,
  SemanticElementKind,
  SiteGraphDocument,
  PageGraphDocument,
  ViewportBreakpoint,
} from "../../../shared/pageGraph";
import {
  type CommandHistoryEntry,
  type CommandResult,
  executeCrossDocumentMove,
  executeDeleteNode,
  executeDetachInstance,
  executeExtractDefinition,
  executeInsertLinkedDefinition,
  executeInsertStateOnlyNode,
  executeInsertNode,
  executeMoveNode,
  executeCreateCustomStudioRoute,
  executeRenameRoute,
  executeDuplicateStudioRoute,
  canDuplicateStudioRoute,
  isStudioCustomPagePath,
  executeScopedFindReplace,
  executeSetSlotOverride,
  executeSetInstanceVariant,
  executeCaptureInstanceVariant,
  executeUnwrapNode,
  executeUpdateNode,
  executeSetNativeEditorialLayout,
  executeSetNativeHomeMonitoringInstances,
  executeAdoptNativeHomeMonitoringDefaults,
  executeSetNativeHomeSections,
  executeSetNativeHomePresentation,
  executeSetNativeFeaturesAppearance,
  getStudioNativeHomeAnchor,
  executeSetNativeErrorLayout,
  executeWrapNodes,
  pasteFragmentWithRemap,
} from "../../../shared/graphCommands";
import { validateSiteGraph } from "../../../shared/pageGraphValidation";
import { buildSyntheticSandboxFixtures } from "../../../shared/syntheticFixtures";
import type { ListingItem } from "@/lib/api";
import { ResponsivePreview, type ResponsivePreviewWidth } from "@/components/common/ResponsivePreview";
import { GraphRenderer } from "@/components/composer/GraphRenderer";
import { StudioFeatureExamples, type StudioFeatureExampleData } from "@/components/composer/StudioFeatureExample";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StudioOutlineTree } from "./StudioOutlineTree";
import { StudioEditorialLayoutControls, StudioNativeLayoutControls } from "./StudioEditorialLayoutControls";
import { StudioNativeFeaturesControls } from "./StudioNativeFeaturesControls";
import { StudioNativeHomeControls } from "./StudioNativeHomeControls";
import { StudioMonitoringInstances } from "./StudioMonitoringInstances";
import { StudioNativeHomeSections } from "./StudioNativeHomeSections";
import { getNativeHomePresentationAnchor, nativeHomePresentationAnchors, sanitizeNativeHomeHero, resolveNativeHomeMonitoring } from "../../../shared/nativeHomePresentation";
import { getHomeReleaseCardCountOverride, inheritedHomeReleaseCardCount, sanitizeHomeReleaseCardStyleProps } from "../../../shared/homeReleasePresentation";
import { HOME_MONITORING_CODEC } from "../../../shared/homeMonitoringNodes";
import { isNativeHomeSectionHidden, resolveHomeSectionOrder, resolveNativeHomeSections } from "../../../shared/nativeHomeSections";
import type { HomePageContentConfig } from "../../../shared/presentation";
import { StudioNativeErrorPreview } from "./StudioErrorLayouts";
import { getNativeErrorLayoutAnchor, sanitizeNativeErrorLayout } from "../../../shared/nativeErrorLayout";
import { getNativeEditorialContact, getNativeEditorialLayoutAnchor, resolveNativeEditorialLayout, type NativeEditorialLayout } from "../../../shared/nativeEditorialLayout";
import { StudioShellControls } from "./StudioShellControls";
import { StudioInspectors } from "./StudioInspectors";
import { StudioStateControls } from "./StudioStateControls";
import { StudioPreviewScenarios } from "./StudioPreviewScenarios";
import { planPageStateBranch } from "../../../shared/studioPageStates";
import { resolveStudioRoutePreviewData } from "../../../shared/studioRoutePreviewData";
import { executeStudioComponentUpgrade, planStudioComponentUpgrade } from "../../../shared/studioComponentUpgrade";
import {
  StudioCommandFinderModal,
  StudioFindReplaceModal,
  StudioRoutesAndErrorsModal,
  StudioSandboxAndRecoveryModal,
} from "./StudioModals";

const ORIGINAL_PAGE_NAMES = {
  home: "Home", about: "About", features: "Features",
  privacy: "Privacy", terms: "Terms", changelog: "Changelog",
} as const;
type OriginalPage = keyof typeof ORIGINAL_PAGE_NAMES;
export type StudioHistoryRoute = "history" | "history_detail";
export type StudioHistoryFrame = { width: ResponsivePreviewWidth; scale?: "fit" | "actual"; motion?: "system" | "reduce"; height?: number };

function StudioNativeComparison({
  viewport,
  baselineLabel,
  pageLabel,
  baseline,
  draft,
}: {
  viewport: StudioHistoryFrame;
  baselineLabel: string;
  pageLabel: string;
  baseline: ReactNode;
  draft: ReactNode;
}) {
  const host = useRef<HTMLElement>(null);
  const [canvasWidth, setCanvasWidth] = useState(1280);
  const fluid = viewport.width === "fluid";

  useEffect(() => {
    const element = host.current;
    if (!element || !fluid) return;
    const measure = () => {
      if (element.clientWidth > 0) setCanvasWidth(element.clientWidth);
    };
    measure();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [fluid]);

  // Measure the shared canvas once. Each pane scales the same CSS viewport to fit its own box.
  const sharedWidth = fluid ? canvasWidth : viewport.width;
  return (
    <section ref={host} aria-label={pageLabel + " comparison"} className="min-w-0">
      <p className="mb-2 text-xs text-muted-foreground">Both previews use a {sharedWidth} px viewport.</p>
      <div className="grid min-w-0 gap-2 md:grid-cols-2">
        {[
          { key: "Baseline", label: baselineLabel, body: baseline, headingColor: "text-zinc-400" },
          { key: "Draft", label: "Working Draft", body: draft, headingColor: "text-amber-300" },
        ].map(pane => (
          <div key={pane.key} aria-label={pane.key + " " + pageLabel} className="min-w-0 overflow-hidden rounded-lg border border-border bg-background">
            <h3 className={"border-b border-border bg-zinc-950/90 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider " + pane.headingColor}>
              {pane.label}
            </h3>
            <ResponsivePreview title={pane.label + " " + pageLabel} width={sharedWidth}
              height={viewport.height} scaleMode={fluid ? "fit" : viewport.scale} motion={viewport.motion} isolated>
              <div className="min-h-[640px] bg-background text-foreground">{pane.body}</div>
            </ResponsivePreview>
          </div>
        ))}
      </div>
    </section>
  );
}

function useScrollablePanel<T extends HTMLElement>() {
  const host = useRef<T>(null);
  const body = useRef<HTMLDivElement>(null);
  const [scrollable, setScrollable] = useState(false);

  useEffect(() => {
    const panel = host.current;
    const content = body.current;
    if (!panel || !content) return;
    const measure = () => {
      setScrollable(getComputedStyle(panel).overflowY === "auto" && panel.scrollHeight > panel.clientHeight + 1);
    };
    measure();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", measure);
      return () => window.removeEventListener("resize", measure);
    }
    const observer = new ResizeObserver(measure);
    observer.observe(panel);
    observer.observe(content);
    return () => observer.disconnect();
  }, []);

  return { host, body, scrollable };
}

/** Narrow and very short layouts use regular page scrolling. */
function WorkspaceSidePanel({ label, children }: { label: string; children: ReactNode }) {
  const { host, body, scrollable } = useScrollablePanel<HTMLElement>();
  return (
    <aside
      ref={host}
      aria-label={label}
      tabIndex={scrollable ? 0 : undefined}
      className="min-w-0 scroll-mt-20 scroll-py-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring [@media(min-height:440px)]:@[62rem]/studio:pr-1 [@media(min-height:440px)]:@[62rem]/studio:sticky [@media(min-height:440px)]:@[62rem]/studio:top-[4.5rem] [@media(min-height:440px)]:@[62rem]/studio:max-h-[var(--studio-rail-height,calc(100dvh-5.25rem))] [@media(min-height:440px)]:@[62rem]/studio:overflow-y-auto [@media(min-height:440px)]:@[62rem]/studio:overscroll-y-contain thin-scrollbar"
    >
      <div ref={body} className="flex min-w-0 flex-col gap-2">{children}</div>
    </aside>
  );
}

/** Native comparison frames own the vertical scroll; inline graph panes do not have a frame. */
function WorkspaceComparisonPane({ label, draft, framed, children }: {
  label: string; draft?: boolean; framed: boolean; children: ReactNode;
}) {
  const { host, body, scrollable } = useScrollablePanel<HTMLElement>();
  return (
    <section
      ref={host}
      aria-label={label}
      tabIndex={scrollable ? 0 : undefined}
      className={"min-w-0 rounded-lg border border-border bg-[#09090B] thin-scrollbar " +
        (framed ? "" : "[@media(min-height:440px)]:@[62rem]/studio:max-h-[calc(100dvh-5.25rem)] [@media(min-height:440px)]:@[62rem]/studio:overflow-y-auto overscroll-y-contain scroll-py-8 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring")}
    >
      <div ref={body} className="min-w-0">
        <h3 className={"border-b border-border bg-zinc-950/90 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider " +
          (draft ? "text-amber-300 " : "text-zinc-400 ") + (framed ? "" : "sticky top-0 z-10")}>
          {label}
        </h3>
        {children}
      </div>
    </section>
  );
}

const historyPackageId = (id: string | undefined | null) => id && /^\d{1,64}$/.test(id) ? id : undefined;
type FeaturesReferenceSection = "metadata_demo" | "galleries" | "widget_showcase" | "archive_showcase";
const FEATURES_REFERENCE_OPTIONS = {
  metadata_demo: "Metadata example", galleries: "Gallery example",
  widget_showcase: "Widget example", archive_showcase: "Archive example",
} as const;
const isOriginalPage = (value: string | undefined): value is OriginalPage =>
  Boolean(value && Object.hasOwn(ORIGINAL_PAGE_NAMES, value));

function defaultPropsForKind(kind: SemanticElementKind): {
  name: string;
  props: Record<string, unknown>;
  headingLevel?: 1 | 2 | 3 | 4 | 5 | 6;
  binding?: GraphNode["binding"];
} {
  switch (kind) {
    case "section":
      return {
        name: "Section Band",
        props: {
          sectionBadge: "Update",
          sectionTitle: "New Section Heading",
          sectionSubtitle: "Describe what collectors and server owners see here.",
        },
      };
    case "container":
      return { name: "Container", props: {} };
    case "stack":
      return { name: "Vertical Stack", props: {} };
    case "grid":
      return { name: "Responsive Grid", props: { columns: 2 } };
    case "divider":
      return { name: "Divider", props: {} };
    case "heading":
      return { name: "Heading", headingLevel: 2, props: { text: "New Section Title" } };
    case "text":
      return { name: "Body Copy", props: { text: "Add concise plain-text explanation here." } };
    case "rich_article":
      return { name: "Article Block", props: { heading: "Article Heading", body: "Article details." } };
    case "disclosure":
      return {
        name: "Disclosure",
        props: { summary: "More details", body: "Additional context revealed on expand." },
      };
    case "tabs":
      return {
        name: "Tabs Panel",
        props: {
          tabs: [
            { id: "tab-1", label: "Overview", content: "Overview panel content." },
            { id: "tab-2", label: "Details", content: "Additional configuration notes." },
          ],
        },
      };
    case "button":
      return { name: "Action Button", props: { label: "Learn More", href: "/features" } };
    case "link":
      return { name: "Navigation Link", props: { label: "View Archive", href: "/history" } };
    case "image":
      return { name: "Image Slot", props: { src: "/icon.webp" } };
    case "collection":
      return {
        name: "Release Collection",
        props: { itemLimit: 3 },
        binding: { providerId: "releases", limit: 3, sortKey: "detectedAt", sortDir: "desc" },
      };
    case "badge":
      return { name: "Badge", props: { text: "Badge" } };
    case "metadata_pair":
      return { name: "Metadata", props: { label: "Label", value: "—" } };
    case "field_binding":
      return {
        name: "Field Binding",
        props: { label: "Field" },
        binding: { providerId: "release_detail", fieldPath: "name", requiredAudience: "anonymous" },
      };
    case "timeline":
      return {
        name: "Release Timeline",
        props: {},
        binding: { providerId: "release_timeline", requiredAudience: "anonymous" },
      };
    case "state_panel":
      return {
        name: "State Panel",
        props: { heading: "Status Note", body: "Operational state details." },
      };
    default:
      return { name: `Element (${kind})`, props: {} };
  }
}

function previewNeedsReleaseCatalog(graph: SiteGraphDocument, doc: PageGraphDocument | undefined): boolean {
  const seen = new Set<string>();
  function inspect(nodes: Record<string, GraphNode>): boolean {
    for (const node of Object.values(nodes)) {
      if (node.binding?.providerId === "releases" || (node.kind === "collection" && !node.binding)) return true;
      const ref = node.definitionRef;
      if (!ref) continue;
      const key = ref.definitionId + ":" + ref.version;
      if (seen.has(key)) continue;
      seen.add(key);
      const entry = graph.definitions[ref.definitionId];
      const definition = entry?.version === ref.version ? entry : entry?.versions?.[ref.version];
      if (definition && inspect(definition.nodes)) return true;
    }
    return false;
  }
  return doc ? inspect(doc.nodes) : false;
}

export function StudioWorkspace({
  accountId,
  serverRevision,
  baseServerRevision,
  onRestoreGraph,
  saveBlocked = false,
  publishedGraph,
  savedGraph,
  featureExampleData,
  legacyPage,
  legacyCustomPage,
  nativeCustomPreview,
  nativeDashboardPreview,
  nativeHistoryPreview,
  nativeHomePage,
  onPreviewReadTarget,
  onOpenPageFields,
  hasPublishedBaseline,
  workingGraph,
  listings,
  dirty,
  saving,
  initialFocusHero = false,
  standalonePreviewId = null,
  onChangeGraph,
  onSaveDraft,
}: {
  accountId?: string;
  serverRevision?: number;
  baseServerRevision?: number;
  saveBlocked?: boolean;
  onRestoreGraph?: (graph: SiteGraphDocument, baseRevision: number | undefined) => void;
  publishedGraph: SiteGraphDocument;
  savedGraph: SiteGraphDocument;
  featureExampleData?: (source: "saved" | "active") => StudioFeatureExampleData;
  legacyPage: (page: OriginalPage, source: "active" | "saved", audience: AudienceRole, featureSection?: FeaturesReferenceSection, viewportWidth?: ResponsivePreviewWidth, nativeLayout?: NativeEditorialLayout, liveShapeGraph?: SiteGraphDocument, frame?: { scale?: "fit" | "actual"; motion?: "system" | "reduce"; height?: number }) => React.ReactNode;
  legacyCustomPage?: (route: RouteManifestEntry, source: "active" | "saved", frame: StudioHistoryFrame) => React.ReactNode;
  nativeCustomPreview?: (params: { route: RouteManifestEntry; source: "active" | "saved"; graph: SiteGraphDocument;
    frame: StudioHistoryFrame; working?: boolean; selectedNodeId?: string | null; onSelectNode?: (id: string) => void }) => React.ReactNode;
  nativeDashboardPreview?: (params: { source: "active" | "saved"; audience: AudienceRole;
    graph: SiteGraphDocument; frame: StudioHistoryFrame; onSelectNode?: (id: string) => void }) => ReactNode;
  nativeHistoryPreview?: (params: { route: StudioHistoryRoute; source: "active" | "saved"; audience: AudienceRole;
    packageId?: string; graph: SiteGraphDocument; frame: StudioHistoryFrame; selectedNodeId?: string | null; onSelectNode?: (id: string) => void }) => React.ReactNode;
  nativeHomePage?: HomePageContentConfig;
  onPreviewReadTarget?: (target: { id: string; path: string; builtInKey: RouteManifestEntry["builtInKey"]; releaseCatalog: boolean; publicCustom: boolean; legacyCustomSource?: "active" | "saved"; workingDraft: boolean }) => void;
  onOpenPageFields?: (page: OriginalPage) => void;
  hasPublishedBaseline: boolean;
  workingGraph: SiteGraphDocument;
  listings: ListingItem[];
  dirty: boolean;
  saving: boolean;
  initialFocusHero?: boolean;
  standalonePreviewId?: string | null;
  onChangeGraph: (next: SiteGraphDocument) => void;
  onSaveDraft: (graph: SiteGraphDocument) => void;
}) {
  const [recoverySessionId] = useState(() => crypto.randomUUID());
  const preferencesKey = accountId && standalonePreviewId === null && !initialFocusHero
    ? "ef-studio-view-v1:" + accountId : null;
  const [preferences] = useState(() => {
    try { return preferencesKey ? parseWorkspacePreferences(window.localStorage.getItem(preferencesKey)) : emptyWorkspacePreferences(); }
    catch { return emptyWorkspacePreferences(); }
  });
  const preferencesRef = useRef(preferences);
  const [disclosures, setDisclosures] = useState(preferences.disclosures);
  const [sandboxDisclosures, setSandboxDisclosures] = useState(preferences.disclosures);
  useEffect(() => {
    if (workingGraph.isSyntheticSandbox) setSandboxDisclosures(preferencesRef.current.disclosures);
  }, [workingGraph.isSyntheticSandbox]);
  function onDisclosure(id: StudioDisclosureId, open: boolean) {
    if (workingGraph.isSyntheticSandbox) {
      setSandboxDisclosures(previous => ({ ...previous, [id]: open }));
      return;
    }
    const updated = updateWorkspaceDisclosure(preferencesRef.current, id, open);
    preferencesRef.current = updated;
    setDisclosures(updated.disclosures);
    if (!preferencesKey) return;
    try { window.localStorage.setItem(preferencesKey, serializeWorkspacePreferences(updated)); }
    catch { /* Browser storage is optional. */ }
  }
  const [rails, setRails] = useState(preferences.rails);
  const [sandboxRails, setSandboxRails] = useState(preferences.rails);
  useEffect(() => {
    if (workingGraph.isSyntheticSandbox) setSandboxRails(preferencesRef.current.rails);
  }, [workingGraph.isSyntheticSandbox]);
  const activeRails = workingGraph.isSyntheticSandbox ? sandboxRails : rails;
  function changeRail(id: StudioRailId, patch: StudioRailPreference) {
    if (workingGraph.isSyntheticSandbox) {
      setSandboxRails(previous => updateWorkspaceRail({ ...emptyWorkspacePreferences(), rails: previous }, id, patch).rails);
      return;
    }
    const updated = updateWorkspaceRail(preferencesRef.current, id, patch);
    preferencesRef.current = updated;
    setRails(updated.rails);
    if (!preferencesKey) return;
    try { window.localStorage.setItem(preferencesKey, serializeWorkspacePreferences(updated)); }
    catch { /* Browser storage is optional. */ }
  }
  const railWidth = (id: StudioRailId) => activeRails?.[id]?.collapsed ? "8rem"
    : (activeRails?.[id]?.width ?? studioRailLimits[id].initial) + "px";
  const railStyle = {
    "--studio-outline-width": railWidth("outline"), "--studio-inspector-width": railWidth("inspector"),
  } as CSSProperties;
  const [activeRouteId, setActiveRouteId] = useState<string>(() => {
    if (standalonePreviewId !== null) return Object.hasOwn(workingGraph.routes, standalonePreviewId) ? standalonePreviewId : "";
    if (!initialFocusHero && typeof window !== "undefined" && /^\/admin\/pages\/?$/.test(window.location.pathname)) {
      const requested = new URLSearchParams(window.location.search).get("studioRoute");
      if (requested && Object.hasOwn(workingGraph.routes, requested)) return requested;
    }
    if (preferences.lastRoute && Object.hasOwn(workingGraph.routes, preferences.lastRoute) && !initialFocusHero &&
        !workingGraph.routes[preferences.lastRoute].isSyntheticFixture) return preferences.lastRoute;
    if (workingGraph.routes["route-home"]) return "route-home";
    return Object.keys(workingGraph.routes)[0] || "route-home";
  });
  const initialDocumentId = workingGraph.routes[activeRouteId]?.documentId;
  const initialRoutePreference = workspaceRoutePreference(preferences, activeRouteId, initialDocumentId);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(() => {
    if (initialFocusHero && workingGraph.documents["doc-home"]?.nodes["home-hero"]) {
      return "home-hero";
    }
    return initialDocumentId ? restoreWorkspaceSelection(workingGraph.documents[initialDocumentId], initialRoutePreference?.selection) : null;
  });
  const [bookmarkedNodeIds, setBookmarkedNodeIds] = useState<string[]>(["home-hero"]);
  const [undoStack, setUndoStack] = useState<CommandHistoryEntry[]>([]);
  const [redoStack, setRedoStack] = useState<CommandHistoryEntry[]>([]);
  const [historyStatus, setHistoryStatus] = useState<{ id: number; message: string } | null>(null);
  const [clipboardNodes, setClipboardNodes] = useState<GraphNode[]>([]);

  const [breakpoint, setBreakpoint] = useState<ViewportBreakpoint>(initialRoutePreference?.breakpoint ?? "desktop");
  const [comparePane, setComparePane] = useState(false);
  const [showHomeGraphDiagnostics, setShowHomeGraphDiagnostics] = useState(false);
  const [showChangelogComposition, setShowChangelogComposition] = useState(false);
  const [showFeaturesComposition, setShowFeaturesComposition] = useState(false);
  const [showHistoryComposition, setShowHistoryComposition] = useState(false);
  const [upgradeReview, setUpgradeReview] = useState<{
    graph: SiteGraphDocument;
    routeId: string;
    documentId: string;
    nodeId: string;
    from: number;
    to: number;
    receipt: string;
  } | null>(null);
  const [previewAudience, setPreviewAudience] = useState<AudienceRole>("anonymous");
  const [previewState, setPreviewState] = useState<RuntimeViewState>("default");
  const [simulatedNowMs, setSimulatedNowMs] = useState<number | undefined>(undefined);
  const [sandboxRecords, setSandboxRecords] = useState<
    Array<{ id: string } & Record<string, unknown>> | null
  >(null);

  const [finderOpen, setFinderOpen] = useState(false);
  const finderButton = useRef<HTMLButtonElement>(null);
  const finderOpener = useRef<HTMLElement | null>(null);
  const openFinder = useCallback((opener: HTMLElement) => {
    finderOpener.current = opener;
    setFinderOpen(true);
  }, []);
  const restoreFinderFocus = useCallback((event: Event) => {
    event.preventDefault();
    const opener = finderOpener.current;
    const fallback = finderButton.current;
    finderOpener.current = null;
    const target = opener?.isConnected && opener.getClientRects().length && !opener.matches(':disabled') ? opener : fallback;
    if (!target) return;
    target.focus({ preventScroll: true });
    const bounds = target.getBoundingClientRect();
    const parentPanel = target.closest("aside[aria-label]");
    const panelBounds = parentPanel?.getBoundingClientRect();
    if (bounds.top < Math.max(64, panelBounds?.top ?? 0) ||
        bounds.bottom > Math.min(window.innerHeight, panelBounds?.bottom ?? window.innerHeight)) {
      target.scrollIntoView({ block: "center", inline: "nearest", behavior: "instant" });
    }
  }, []);
  const [routesModalOpen, setRoutesModalOpen] = useState(false);
  const [routesModalFocus, setRoutesModalFocus] = useState<"create" | "duplicate" | null>(null);
  const [findReplaceOpen, setFindReplaceOpen] = useState(false);
  const [sandboxModalOpen, setSandboxModalOpen] = useState(false);
  const [interactionState, setInteractionState] = useState<"default" | "hover" | "focusVisible">("default");

  const preSandboxHistory = useRef<{undo: CommandHistoryEntry[]; redo: CommandHistoryEntry[]; route: string; selected: string | null;
    view: Pick<StudioWorkspaceRoutePreference, "breakpoint" | "desktopWidth" | "scale"> } | null>(null);
  const preSandboxGraphRef = useRef<SiteGraphDocument | null>(null);
  const [recoveryEntries, setRecoveryEntries] = useState<RecoveryEntry[]>([]);
  const [selectedRecoveryKey, setSelectedRecoveryKey] = useState<string | null>(null);
  const refreshRecovery = useCallback(() => {
    try {
      const entries = accountId ? listStudioRecovery(window.localStorage, accountId) : [];
      setRecoveryEntries(entries);
      // Keep the selected backup stable even when another tab writes a newer snapshot.
      setSelectedRecoveryKey(key => entries.some(entry => entry.key === key) ? key : entries[0]?.key ?? null);
    } catch {
      setRecoveryEntries([]);
      setSelectedRecoveryKey(null);
    }
  }, [accountId]);
  useEffect(() => {
    if (!sandboxModalOpen || !accountId) return;
    refreshRecovery();
    const listen = (event: StorageEvent) => {
      if (event.storageArea === window.localStorage && (event.key === null ||
          event.key.startsWith(recoveryPrefix(accountId)) || event.key === "ef-studio-recovery-v3:" + accountId))
        refreshRecovery();
    };
    window.addEventListener("storage", listen);
    return () => window.removeEventListener("storage", listen);
  }, [sandboxModalOpen, accountId, refreshRecovery]);
  const scopedRecoveryEntries = accountId ? recoveryEntries.filter(({ key }) =>
    key.startsWith(recoveryPrefix(accountId)) || key === "ef-studio-recovery-v3:" + accountId) : [];
  const selectedRecovery = scopedRecoveryEntries.find(entry => entry.key === selectedRecoveryKey) ?? scopedRecoveryEntries[0];
  const localRecovery = selectedRecovery?.payload;

  // Sync route validity if graph resets or imports
  useEffect(() => {
    if (standalonePreviewId === null && !workingGraph.routes[activeRouteId]) {
      const firstId = Object.keys(workingGraph.routes)[0];
      if (firstId) {
        setActiveRouteId(firstId);
        setSelectedNodeId(null);
      }
    }
  }, [workingGraph.routes, activeRouteId, standalonePreviewId]);

  const activeRoute = workingGraph.routes[activeRouteId];
  const activeDocument = activeRoute ? workingGraph.documents[activeRoute.documentId] : undefined;
  const [legacyComparisonByRoute, setLegacyComparisonByRoute] = useState<Record<string, boolean>>({});
  const [editorialCompositionByRoute, setEditorialCompositionByRoute] = useState<Record<string, boolean>>({});
  const activePageKey = activeRoute?.builtInKey;
  const editorialPage = activePageKey === "about" || activePageKey === "terms" || activePageKey === "privacy" ? activePageKey : undefined;
  const editorialAnchor = editorialPage && getNativeEditorialLayoutAnchor(workingGraph, editorialPage);
  const editorialDraft = editorialPage && resolveNativeEditorialLayout("published", workingGraph, editorialPage);
  const showNativeEditorial = Boolean(editorialPage && activeRoute && !workingGraph.isSyntheticSandbox &&
    !editorialCompositionByRoute[activeRouteId] && previewAudience === "anonymous" &&
    previewState === "default" && hasAudienceAccess("anonymous", activeRoute.minAudience));
  const errorKind = activePageKey === "error_not_found" ? "not_found"
    : activePageKey === "error_denied" ? "denied"
      : activePageKey === "error_unavailable" ? "unavailable" : undefined;
  const nativeErrorAvailable = Boolean(errorKind && activeDocument && activeDocument.id === workingGraph.errorVariants[errorKind]?.documentId && !workingGraph.isSyntheticSandbox);
  const errorAnchor = errorKind && nativeErrorAvailable
    ? getNativeErrorLayoutAnchor(workingGraph, errorKind) : undefined;
  const [showErrorDocumentByRoute, setShowErrorDocumentByRoute] = useState<Record<string, boolean>>({});
  const showNativeError = Boolean(nativeErrorAvailable && !showErrorDocumentByRoute[activeRouteId] && previewState === "default");
  const [detailId, setDetailId] = useState(() => typeof window === "undefined" ? ""
    : historyPackageId(new URLSearchParams(window.location.search).get("vehicle")) ?? "");
  const [enteredHistoryId, setEnteredHistoryId] = useState("");
  const [previewScale, setPreviewScale] = useState<"fit" | "actual">(initialRoutePreference?.scale ?? "fit");
  const [desktopWidth, setDesktopWidth] = useState<"fluid" | 1280>(initialRoutePreference?.desktopWidth ?? "fluid");
  function persistWorkspaceView(route: RouteManifestEntry, patch: Partial<StudioWorkspaceRoutePreference>) {
    if (!preferencesKey || workingGraph.isSyntheticSandbox || route.isSyntheticFixture) return;
    const previous = workspaceRoutePreference(preferencesRef.current, route.id, route.documentId);
    const preference: StudioWorkspaceRoutePreference = {
      ...defaultWorkspaceView, selection: [], ...previous, ...patch, documentId: route.documentId,
    };
    preferencesRef.current = updateWorkspacePreferences(preferencesRef.current, route.id, preference);
    try {
      window.localStorage.setItem(preferencesKey, serializeWorkspacePreferences(preferencesRef.current));
    } catch {
      // A private or full browser store must not prevent editing.
    }
  }
  function selectWorkspaceNode(nodeId: string | null) {
    setSelectedNodeId(nodeId);
    if (!activeRoute || !activeDocument || previewState !== "default") return;
    const trail = workspaceNodeTrail(activeDocument, nodeId);
    if (!nodeId || restoreWorkspaceSelection(activeDocument, trail) === nodeId)
      persistWorkspaceView(activeRoute, { selection: trail });
  }
  const [monitoringCanvasSelection, setMonitoringCanvasSelection] = useState<{ cardId: string }>();
  function selectNativeFooterMarker(marker: string | null) {
    if (!activeRoute) return false;
    if (marker === PUBLIC_SHELL_NAVBAR && hasNativePublicHeader(workingGraph.shells[activeRoute.shellId])) {
      onDisclosure("shared-shell", true);
      onDisclosure("shell-headerNodeIds", true);
      return true;
    }
    if (marker === PUBLIC_SHELL_FOOTER && hasNativePublicFooter(workingGraph.shells[activeRoute.shellId])) {
      onDisclosure("shared-shell", true);
      onDisclosure("shell-footerNodeIds", true);
      return true;
    }
    return false;
  }
  function selectNativeHomeMarker(marker: string | null) {
    if (selectNativeFooterMarker(marker)) return true;
    const monitoring = resolveNativeHomeMonitoringSelection(workingGraph, activeDocument, marker);
    if (monitoring) {
      selectWorkspaceNode(monitoring.nodeId);
      setMonitoringCanvasSelection({ cardId: monitoring.cardId });
      onDisclosure("monitoring-instances", true);
      return true;
    }
    const nodeId = resolveNativeHomeSelection(workingGraph, activeDocument, marker);
    if (!nodeId) return false;
    selectWorkspaceNode(nodeId);
    if (marker === "home-hero-badge") onDisclosure("home-hero", true);
    return true;
  }
  function selectNativeFeaturesMarker(marker: string | null) {
    if (selectNativeFooterMarker(marker)) return true;
    const target = resolveNativeFeaturesSelection(workingGraph, activeDocument?.id, marker);
    if (!target) return false;
    selectWorkspaceNode(target.nodeId);
    onDisclosure("features", true);
    onDisclosure(`features-${target.section}`, true);
    return true;
  }
  function selectNativeEditorialMarker(marker: string | null) {
    if (selectNativeFooterMarker(marker)) return true;
    if (!marker || !editorialPage || !activeDocument ||
        (marker !== getNativeEditorialLayoutAnchor(workingGraph, editorialPage)?.id &&
         marker !== getNativeEditorialContact(workingGraph, editorialPage)?.id)) return false;
    selectWorkspaceNode(marker);
    return true;
  }
  function selectNativeChangelogMarker(marker: string | null) {
    if (marker !== "changelog:heading" || activeDocument?.id !== CHANGELOG_NATIVE_DOCUMENT) return false;
    const heading = getNativeChangelogHeading(workingGraph);
    if (!heading) return false;
    selectWorkspaceNode(heading.id);
    return true;
  }
  const restoreHistoryEntry = useRef(false);
  function isWorkspaceHistoryLocation() {
    return standalonePreviewId === null && !initialFocusHero && !workingGraph.isSyntheticSandbox &&
      typeof window !== "undefined" && /^\/admin\/pages\/?$/.test(window.location.pathname) &&
      !new URLSearchParams(window.location.search).has("savedPreview");
  }
  function openWorkspaceRoute(routeId: string, nodeId?: string, fromHistory = false) {
    if (!Object.hasOwn(workingGraph.routes, routeId)) return;
    const route = workingGraph.routes[routeId];
    const doc = workingGraph.documents[route.documentId];
    const remembered = workingGraph.isSyntheticSandbox ? undefined :
      workspaceRoutePreference(preferencesRef.current, routeId, route.documentId);
    const view = remembered ?? (fromHistory ? defaultWorkspaceView : { breakpoint, desktopWidth, scale: previewScale });
    const selection = nodeId && doc ? workspaceNodeTrail(doc, nodeId) : remembered?.selection ?? [];
    const fallback = restoreWorkspaceSelection(doc, selection);
    if (!fromHistory && routeId !== activeRouteId && !route.isSyntheticFixture && isWorkspaceHistoryLocation()) {
      const url = new URL(window.location.href);
      url.searchParams.set("studioRoute", routeId);
      const vehicle = route.builtInKey === "history_detail" ? historyPackageId(detailId) : null;
      if (vehicle) url.searchParams.set("vehicle", vehicle);
      else url.searchParams.delete("vehicle");
      if (url.href !== window.location.href) window.history.pushState(window.history.state, "", url);
    }
    setActiveRouteId(routeId);
    setSelectedNodeId(nodeId && doc && Object.hasOwn(doc.nodes, nodeId) ? nodeId : fallback);
    setBreakpoint(view.breakpoint);
    setDesktopWidth(view.desktopWidth);
    setPreviewScale(view.scale);
    if (!fromHistory) persistWorkspaceView(route, { ...view, selection: fallback && doc ? workspaceNodeTrail(doc, fallback) : [] });
  }
  function changeWorkspaceView(patch: Partial<Pick<StudioWorkspaceRoutePreference, "breakpoint" | "desktopWidth" | "scale">>) {
    if (patch.breakpoint) setBreakpoint(patch.breakpoint);
    if (patch.desktopWidth) setDesktopWidth(patch.desktopWidth);
    if (patch.scale) setPreviewScale(patch.scale);
    if (activeRoute) persistWorkspaceView(activeRoute, {
      breakpoint, desktopWidth, scale: previewScale, ...patch,
    });
  }
  const [reducePreviewMotion, setReducePreviewMotion] = useState(false);
  const [simulateServerContext, setSimulateServerContext] = useState(false);
  const [compareSaved, setCompareSaved] = useState(false);
  const [featuresReferenceSection, setFeaturesReferenceSection] = useState<FeaturesReferenceSection | undefined>();
  const useSaved = compareSaved || !hasPublishedBaseline;
  const baseline = useSaved ? savedGraph : publishedGraph;
  const baselineRoute = baseline.routes[activeRouteId];
  const activePublishedDocument = baselineRoute ? baseline.documents[baselineRoute.documentId] : undefined;
  const readTargetId = workingGraph.isSyntheticSandbox ? "" : activeRoute?.id ?? "";
  const readTargetPath = activeRoute?.path ?? "";
  const readBuiltInKey = activeRoute?.builtInKey;
  const nativeHistoryRoute = readBuiltInKey === "history" || readBuiltInKey === "history_detail" ? readBuiltInKey : undefined;
  // The native archive owns the guest sign-in screen. Experimental composition
  // may not substitute public release-catalog records for a signed-out archive.
  const guestHistoryGate = nativeHistoryRoute === "history" && readTargetId === "route-history" &&
    readTargetPath === "/history" && previewAudience === "anonymous";
  const showNativeHistory = Boolean(nativeHistoryRoute && nativeHistoryPreview && activeRoute && !workingGraph.isSyntheticSandbox &&
    (!showHistoryComposition || guestHistoryGate) && previewState === "default" && hasAudienceAccess(previewAudience, activeRoute.minAudience));
  const isPublicCustomRead = (route: RouteManifestEntry | undefined) =>
    Boolean(route?.enabled && !route.builtInKey && route.minAudience === "anonymous" && !route.isSyntheticFixture);
  const legacyCustomSource = comparePane && !workingGraph.isSyntheticSandbox && !baseline.isSyntheticSandbox &&
    isPublicCustomRead(activeRoute) && isPublicCustomRead(baselineRoute) && legacyComparisonByRoute[activeRouteId]
    ? (useSaved ? "saved" : "active") : undefined;
  const readPublicCustom = isPublicCustomRead(activeRoute) || (comparePane && isPublicCustomRead(baselineRoute));
  const workingNeedsCatalog = useMemo(() => previewNeedsReleaseCatalog(workingGraph, activeDocument), [workingGraph, activeDocument]);
  const baselineNeedsCatalog = useMemo(() => comparePane && previewNeedsReleaseCatalog(baseline, activePublishedDocument), [comparePane, baseline, activePublishedDocument]);
  const workingReleaseRead = activeRoute?.enabled && hasAudienceAccess(previewAudience, activeRoute.minAudience) &&
    workingNeedsCatalog;
  const compareReleaseRead = comparePane && baselineRoute?.enabled && hasAudienceAccess(previewAudience, baselineRoute.minAudience) &&
    baselineNeedsCatalog;
  // Native History owns its gated archive/detail reader; only the graph composition uses the public catalog.
  const readsReleaseCatalog = Boolean(!showNativeHistory &&
    (readBuiltInKey !== "home" || previewState !== "default") &&
    (workingReleaseRead || compareReleaseRead));
  useEffect(() => {
    onPreviewReadTarget?.({ id:readTargetId, path:readTargetPath, builtInKey:readBuiltInKey, publicCustom:readPublicCustom, legacyCustomSource, releaseCatalog:readsReleaseCatalog, workingDraft:dirty });
  }, [onPreviewReadTarget, readTargetId, readTargetPath, readBuiltInKey, readPublicCustom, legacyCustomSource, readsReleaseCatalog, dirty]);
  const selectedNode =
    activeDocument && selectedNodeId ? activeDocument.nodes[selectedNodeId] : undefined;
  const selectionTrail: GraphNode[] = [];
  const seenTrail = new Set<string>();
  let trailNode = selectedNode;
  while (trailNode && !seenTrail.has(trailNode.id)) {
    seenTrail.add(trailNode.id);
    selectionTrail.unshift(trailNode);
    trailNode = trailNode.parentId ? activeDocument?.nodes[trailNode.parentId] : undefined;
  }
  const activeUpgrade = upgradeReview && upgradeReview.graph === workingGraph &&
    upgradeReview.routeId === activeRouteId && upgradeReview.documentId === activeDocument?.id &&
    upgradeReview.nodeId === selectedNodeId ? upgradeReview : null;
  const candidateGraph = useMemo(() => {
    if (!activeUpgrade) return undefined;
    const result = executeStudioComponentUpgrade(workingGraph, {
      documentId: activeUpgrade.documentId,
      nodeId: activeUpgrade.nodeId,
      expectedFromVersion: activeUpgrade.from,
      expectedToVersion: activeUpgrade.to,
      expectedReceipt: activeUpgrade.receipt,
    });
    return result.ok ? result.graph : undefined;
  }, [activeUpgrade, workingGraph]);
  useEffect(() => {
    if (upgradeReview && !activeUpgrade) setUpgradeReview(null);
  }, [upgradeReview, activeUpgrade]);

  const isListingDetail = activeRoute?.builtInKey === "history_detail";
  const { vehicleRecords, detailRecord, previewRecords, previewRecord, missingDetailSelection, canSimulateServer } =
    resolveStudioRoutePreviewData({
      route: activeRoute,
      audience: previewAudience,
      state: previewState,
      listings: listings.map(record => ({ ...record })),
      allowPublicReleaseCollections: workingNeedsCatalog,
      detailId,
      simulateServerContext,
      sandboxRecords: workingGraph.isSyntheticSandbox ? sandboxRecords ?? undefined : undefined,
    });
  const builtInKey = activeRoute?.builtInKey;
  const nativeCustom = Boolean(activeRoute && !builtInKey && !workingGraph.isSyntheticSandbox && nativeCustomPreview);
  const showNativeCustom = Boolean(
    nativeCustom &&
    activeRoute?.enabled &&
    previewAudience === "anonymous" &&
    previewState === "default" &&
    interactionState === "default"
  );
  const homeCanvas = resolveStudioHomeCanvas({
    route: activeRoute, audience: previewAudience, runtimeState: previewState,
    sandbox: Boolean(workingGraph.isSyntheticSandbox), diagnosticsRequested: showHomeGraphDiagnostics,
    standalone: standalonePreviewId !== null, componentComparison: Boolean(candidateGraph),
  });
  const showNativeHome = homeCanvas.primaryNative;
  const compareHomeCanvas = resolveStudioHomeCanvas({
    route: baselineRoute, audience: previewAudience, runtimeState: previewState,
    sandbox: Boolean(baseline.isSyntheticSandbox), diagnosticsRequested: false,
    standalone: false, componentComparison: Boolean(candidateGraph),
  });
  const showNativeFeatures = builtInKey === "features" && !showFeaturesComposition && !workingGraph.isSyntheticSandbox &&
    previewAudience === "anonymous" && previewState === "default" && hasAudienceAccess("anonymous", activeRoute.minAudience);
  const savedPreviewPackage = standalonePreviewId !== null && typeof window !== "undefined"
    ? new URLSearchParams(window.location.search).get("vehicle") : null;
  const historyId = savedPreviewPackage === null
    ? historyPackageId(detailId) ?? historyPackageId(detailRecord?.id)
    : historyPackageId(savedPreviewPackage);
  useEffect(() => {
    if (!isWorkspaceHistoryLocation()) return;
    function onPopState() {
      if (!isWorkspaceHistoryLocation()) return;
      const params = new URLSearchParams(window.location.search);
      if (params.get("mode") === "sections") return;
      const target = params.get("studioRoute");
      if (!target || !Object.hasOwn(workingGraph.routes, target) || workingGraph.routes[target].isSyntheticFixture) return;
      const vehicle = workingGraph.routes[target].builtInKey === "history_detail"
        ? historyPackageId(params.get("vehicle")) ?? "" : "";
      if (activeRouteId !== target || detailId !== vehicle) restoreHistoryEntry.current = true;
      if (activeRouteId !== target) openWorkspaceRoute(target, undefined, true);
      setDetailId(vehicle);
      setEnteredHistoryId("");
    }
    window.addEventListener("popstate", onPopState);
    return () => window.removeEventListener("popstate", onPopState);
  });

  useEffect(() => {
    if (restoreHistoryEntry.current) {
      restoreHistoryEntry.current = false;
      return;
    }
    if (standalonePreviewId !== null || initialFocusHero || !activeRoute || workingGraph.isSyntheticSandbox ||
        typeof window === "undefined" || !/^\/admin\/pages\/?$/.test(window.location.pathname)) return;
    const url = new URL(window.location.href);
    url.searchParams.set("studioRoute", activeRouteId);
    const explicitVehicle = isListingDetail && historyPackageId(detailId);
    if (explicitVehicle) url.searchParams.set("vehicle", explicitVehicle);
    else url.searchParams.delete("vehicle");
    if (url.href !== window.location.href) window.history.replaceState(window.history.state, "", url);
  }, [activeRoute, activeRouteId, standalonePreviewId, initialFocusHero, workingGraph.isSyntheticSandbox, isListingDetail, detailId]);
  const nativeChangelog = builtInKey === "changelog" && !workingGraph.isSyntheticSandbox &&
    activeRoute.id === "route-changelog" && activeRoute.documentId === "doc-changelog" &&
    activeRoute.path === "/changelog" && activeRoute.enabled === true;
  const showNativeChangelog = nativeChangelog && !showChangelogComposition && previewState === "default";
  const changelogAudience = nativeChangelog && hasAudienceAccess(previewAudience, activeRoute.minAudience)
    ? previewAudience : "anonymous";
  const publicRoute = publishedGraph.routes[activeRouteId];
  const liveWorkspacePath = activeRoute ? studioLiveWorkspacePath(workingGraph, activeRoute) : undefined;
  const livePath = (() => {
    if (workingGraph.isSyntheticSandbox || !activeRoute) return undefined;
    if (liveWorkspacePath) return liveWorkspacePath;
    if (builtInKey === "history_detail") {
      return historyId ? "/history/" + historyId : undefined;
    }
    if (builtInKey === "error_not_found") return "/_errors/404";
    if (builtInKey === "error_denied") return "/_errors/403";
    if (builtInKey === "error_unavailable") return "/_errors/503";
    if (builtInKey && ["/", "/features", "/history", "/about", "/terms-of-service", "/privacy-policy", "/changelog"].includes(activeRoute.path))
      return activeRoute.path;
    if (!builtInKey && hasPublishedBaseline && activeRoute.enabled && activeRoute.minAudience === "anonymous" &&
        publicRoute?.enabled && publicRoute.minAudience === "anonymous" &&
        publicRoute.path === activeRoute.path && isStudioCustomPagePath(publicRoute.path))
      return publicRoute.path;
    return undefined;
  })();
  const originalPage =
    !workingGraph.isSyntheticSandbox && !baseline.isSyntheticSandbox &&
    activeRoute && baselineRoute && activePublishedDocument && baselineRoute.builtInKey === builtInKey &&
    hasAudienceAccess(previewAudience, activeRoute.minAudience) &&
    hasAudienceAccess(previewAudience, baselineRoute.minAudience) &&
    isOriginalPage(builtInKey)
      ? builtInKey
      : null;
  const comparisonSource = useSaved ? "saved" : "active";
  const originalCustom = comparePane && legacyCustomPage && !workingGraph.isSyntheticSandbox && !baseline.isSyntheticSandbox &&
    activeRoute && baselineRoute && isPublicCustomRead(activeRoute) && isPublicCustomRead(baselineRoute) && activePublishedDocument &&
    hasAudienceAccess(previewAudience, activeRoute.minAudience) && hasAudienceAccess(previewAudience, baselineRoute.minAudience)
      ? legacyCustomPage(baselineRoute, comparisonSource, {
          width: breakpoint === "mobile" ? 375 : breakpoint === "tablet" ? 768 : desktopWidth,
          scale: previewScale, motion: reducePreviewMotion ? "reduce" : "system",
        })
      : null;
  const hasOriginalReference = Boolean(originalPage || originalCustom);
  const legacyComparison = hasOriginalReference && Boolean(legacyComparisonByRoute[activeRouteId]);
  const nativeDashboard = Boolean(activeRouteId === "route-dashboard" && activeDocument?.id === DASHBOARD_SUMMARY_DOCUMENT &&
    getDashboardSummaryAnchor(workingGraph) && nativeDashboardPreview);
  const showNativeDashboard = nativeDashboard && previewState === "default";
  const framedComparison = Boolean(showNativeDashboard || showNativeFeatures || showNativeHistory || showNativeChangelog || showNativeEditorial || showNativeCustom);
  const framedLegacyComparison = legacyComparison && (originalPage === "features" || Boolean(editorialPage || originalCustom));
  const originalPageName = originalPage ? ORIGINAL_PAGE_NAMES[originalPage] : "";
  const supportsSavedPreview = Boolean(activeRoute && activeDocument && !workingGraph.isSyntheticSandbox &&
    (nativeDashboard || (nativeChangelog && activeRoute.minAudience === "member") ||
      (hasAudienceAccess("anonymous", activeRoute.minAudience) &&
       ((!builtInKey && activeRoute.enabled) || builtInKey === "home" || builtInKey === "features" || Boolean(nativeHistoryRoute && nativeHistoryPreview) || Boolean(editorialPage) || Boolean(errorKind)))));
  const savedPreviewHref = supportsSavedPreview && activeRoute
    ? "/admin/pages?savedPreview=" + encodeURIComponent(activeRoute.id) +
      (isListingDetail && historyId ? "&vehicle=" + encodeURIComponent(historyId) : "") : undefined;
  const validationIssues = useMemo(() => validateSiteGraph(workingGraph), [workingGraph]);
  const errorCount = validationIssues.filter((i) => i.severity === "error").length;
  const warningCount = validationIssues.filter((i) => i.severity === "warning").length;

  const persistLocalBackup = useCallback((graph: SiteGraphDocument, undo: CommandHistoryEntry[], redo: CommandHistoryEntry[]) => {
    if (!accountId || standalonePreviewId || graph.isSyntheticSandbox) return;
    // Keep the newest operations within the browser's storage quota.
    for (const depth of [8, 4, 2, 1, 0]) {
      const payload: RecoveryPayload = {
        routeId: activeRouteId, baseRevision: onRestoreGraph ? baseServerRevision : serverRevision,
        documentRevision: graph.documentRevision, savedAt: Date.now(), graph,
        undo: depth ? undo.slice(-depth) : [], redo: depth ? redo.slice(-depth) : [],
      };
      try {
        const result = saveStudioRecovery(window.localStorage, accountId, recoverySessionId, payload);
        if (result === "limit") {
          toast.error("Recovery storage is full. Save your draft or discard a specific backup in Draft Recovery.");
          return;
        }
        if (sandboxModalOpen) refreshRecovery();
        if (!depth) toast.warning("Only the current draft fits in local storage.");
        return;
      } catch {
        // Retry with less history before warning the author.
      }
    }
    toast.error("Local recovery unavailable. Save a draft before leaving.");
  }, [accountId, standalonePreviewId, recoverySessionId, activeRouteId, baseServerRevision, serverRevision, onRestoreGraph, sandboxModalOpen, refreshRecovery]);

  const applyCommand = useCallback(
    (result: CommandResult, customNotice?: string) => {
      if (!result.ok) {
        toast.error(result.error || "Operation blocked to protect page integrity.");
        return;
      }
      if (result.historyEntry) {
        setUndoStack((prev) => [...prev.slice(-39), result.historyEntry!]);
        setRedoStack([]);
      }
      if (result.receipt?.unresolvedRemaps?.length) {
        toast.warning(result.receipt.unresolvedRemaps[0]);
      } else if (customNotice) {
        toast.success(customNotice);
      }
      setSelectedNodeId(result.selectedNodeId);
      persistLocalBackup(result.graph, result.historyEntry ? [...undoStack, result.historyEntry] : undoStack, result.historyEntry ? [] : redoStack);
      onChangeGraph(result.graph);
    },
    [onChangeGraph, persistLocalBackup, undoStack, redoStack],
  );

  const pushDirectMutation = useCallback(
    (label: string, scopeLabel: string, mutate: (clone: SiteGraphDocument) => void) => {
      const beforeGraph = workingGraph;
      const afterGraph = structuredClone(workingGraph);
      mutate(afterGraph);
      afterGraph.documentRevision = beforeGraph.documentRevision + 1;
      const entry: CommandHistoryEntry = {
        id: `cmd-${afterGraph.documentRevision}`,
        label,
        scopeLabel,
        beforeGraph,
        afterGraph,
        selectedBefore: selectedNodeId,
        selectedAfter: selectedNodeId,
      };
      setUndoStack((prev) => [...prev.slice(-39), entry]);
      setRedoStack([]);
      persistLocalBackup(afterGraph, [...undoStack, entry], []);
      onChangeGraph(afterGraph);
    },
    [workingGraph, selectedNodeId, onChangeGraph, persistLocalBackup, undoStack],
  );

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const entry = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev, entry]);
    setSelectedNodeId(entry.selectedBefore);
    setHistoryStatus(previous => ({ id: (previous?.id ?? 0) + 1, message: `Undid: ${entry.label}` }));
    persistLocalBackup(entry.beforeGraph, undoStack.slice(0, -1), [...redoStack, entry]);
    onChangeGraph(entry.beforeGraph);
  }, [undoStack, redoStack, onChangeGraph, persistLocalBackup]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const entry = redoStack[redoStack.length - 1];
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [...prev, entry]);
    setSelectedNodeId(entry.selectedAfter);
    setHistoryStatus(previous => ({ id: (previous?.id ?? 0) + 1, message: `Redid: ${entry.label}` }));
    persistLocalBackup(entry.afterGraph, [...undoStack, entry], redoStack.slice(0, -1));
    onChangeGraph(entry.afterGraph);
  }, [redoStack, undoStack, onChangeGraph, persistLocalBackup]);

  // React portal events may cross an iframe or dialog even though DOM focus does not.
  // Only the editor's own non-text controls may consume workspace shortcuts.
  const handleWorkspaceShortcut = (event: ReactKeyboardEvent<HTMLDivElement>) => {
    const target = event.target;
    if (!(target instanceof HTMLElement) || !event.currentTarget.contains(target) ||
        target.closest('input, textarea, select, [role="textbox"], [role="combobox"], [role="dialog"], iframe') ||
        target.isContentEditable || event.nativeEvent.isComposing || event.keyCode === 229 ||
        event.defaultPrevented || event.repeat || event.altKey || !(event.metaKey || event.ctrlKey)) return;
    const key = event.key.toLowerCase();
    if (key === "k" && !event.shiftKey) {
      event.preventDefault();
      openFinder(target);
    } else if (key === "z" && !event.shiftKey && undoStack.length > 0) {
      event.preventDefault();
      handleUndo();
    } else if (((key === "z" && event.shiftKey) || (key === "y" && !event.shiftKey)) && redoStack.length > 0) {
      event.preventDefault();
      handleRedo();
    }
  };

  const previewWidth: ResponsivePreviewWidth = breakpoint === "mobile" ? 375 : breakpoint === "tablet" ? 768 : desktopWidth;
  const frame = { scale: previewScale, motion: reducePreviewMotion ? "reduce" : "system" } as const;
  const compareNativeHomeOrError = comparePane && (
    showNativeHome || (Boolean(activePublishedDocument) && showNativeError && Boolean(errorKind))
  );
  const nativeCanvas = !candidateGraph && (showNativeDashboard || showNativeHome || showNativeFeatures || showNativeHistory ||
    showNativeChangelog || showNativeEditorial || showNativeError || showNativeCustom);
  const canReturnToNative = Boolean(nativeDashboard || builtInKey === "home" || builtInKey === "features" || nativeHistoryRoute ||
    nativeChangelog || editorialPage || nativeErrorAvailable || nativeCustom);
  const previewMode = resolveStudioPreviewMode({
    componentComparison: Boolean(candidateGraph), sandbox: Boolean(workingGraph.isSyntheticSandbox),
    native: nativeCanvas, nativeAvailable: canReturnToNative, builtIn: Boolean(builtInKey),
    explicitComposition:
      (builtInKey === "features" && showFeaturesComposition) ||
      (Boolean(nativeHistoryRoute) && showHistoryComposition) ||
      (builtInKey === "changelog" && showChangelogComposition) ||
      Boolean(editorialPage && editorialCompositionByRoute[activeRouteId]) ||
      Boolean(nativeErrorAvailable && showErrorDocumentByRoute[activeRouteId]),
    runtimeState: previewState,
  });
  const previewModeLabel = {
    component: "Component comparison", sandbox: "Sandbox", native: "Native preview",
    simulation: "Simulated preview", experimental: "Experimental composition",
    composition: "Studio composition", custom: "Custom layout",
  }[previewMode];
  const compositionWarning = previewMode === "experimental" || previewMode === "composition" || previewMode === "simulation";
  const resetPreviewMode = useCallback(() => {
    setShowHomeGraphDiagnostics(false);
    setShowFeaturesComposition(false);
    setShowHistoryComposition(false);
    setShowChangelogComposition(false);
    setEditorialCompositionByRoute({});
    setShowErrorDocumentByRoute({});
    setPreviewState("default");
    setSimulatedNowMs(undefined);
    setSimulateServerContext(false);
  }, []);
  const previewRoute = useRef({ id: activeRouteId, sandbox: Boolean(workingGraph.isSyntheticSandbox) });
  useEffect(() => {
    const sandbox = Boolean(workingGraph.isSyntheticSandbox);
    if (previewRoute.current.id === activeRouteId && previewRoute.current.sandbox === sandbox) return;
    previewRoute.current = { id: activeRouteId, sandbox };
    resetPreviewMode();
    // Keep compatible role and framing preferences. This does not touch draft/history.
    if (editorialPage || builtInKey === "features" || nativeCustom) setPreviewAudience("anonymous");
  }, [activeRouteId, workingGraph.isSyntheticSandbox, resetPreviewMode, editorialPage, builtInKey, nativeCustom]);
  const returnToNative = () => {
    resetPreviewMode();
    if (editorialPage || builtInKey === "features" || nativeCustom || (activeRoute && !hasAudienceAccess(previewAudience, activeRoute.minAudience)))
      setPreviewAudience("anonymous");
  };

  const renderHistory = (source: "active" | "saved", graph: SiteGraphDocument, audience: AudienceRole, dimensions: StudioHistoryFrame, working = false) =>
    nativeHistoryRoute && nativeHistoryPreview?.({
      route: nativeHistoryRoute, source, graph, audience,
      packageId: nativeHistoryRoute === "history_detail" ? historyId : undefined,
      frame: dimensions,
      ...(working ? { selectedNodeId, onSelectNode: selectWorkspaceNode } : {}),
    });

  const renderDashboard = (source: "active" | "saved", graph: SiteGraphDocument, audience: AudienceRole,
    dimensions: StudioHistoryFrame, working = false) => getDashboardSummaryAnchor(graph) ? nativeDashboardPreview?.({
      source, graph, audience, frame: dimensions, onSelectNode: working ? selectWorkspaceNode : undefined,
    }) : null;

  const renderCustom = (route: RouteManifestEntry, source: "active" | "saved", graph: SiteGraphDocument,
    dimensions: StudioHistoryFrame, working = false) => nativeCustomPreview?.({
      route, source, graph, frame: dimensions, working,
      ...(working ? { selectedNodeId, onSelectNode: selectWorkspaceNode } : {}),
    });

  const workspaceGrid = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const grid = workspaceGrid.current;
    if (!grid) return;
    let pending = 0;
    const measure = () => {
      pending = 0;
      const rootFont = Number.parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const top = Math.max(4.5 * rootFont, grid.getBoundingClientRect().top);
      const next = Math.max(180, Math.floor(window.innerHeight - top - 0.75 * rootFont)) + "px";
      if (grid.style.getPropertyValue("--studio-rail-height") !== next)
        grid.style.setProperty("--studio-rail-height", next);
    };
    const schedule = () => { if (!pending) pending = window.requestAnimationFrame(measure); };
    measure();
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(schedule);
    observer?.observe(grid);
    if (grid.parentElement?.previousElementSibling) observer?.observe(grid.parentElement.previousElementSibling);
    window.addEventListener("resize", schedule);
    window.addEventListener("scroll", schedule, { passive: true });
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", schedule);
      window.removeEventListener("scroll", schedule);
      if (pending) window.cancelAnimationFrame(pending);
    };
  }, [standalonePreviewId]);

  useEffect(() => {
    if (standalonePreviewId !== null) return;
    const grid = workspaceGrid.current;
    if (!grid) return;

    const escapeSelector = (val: string) =>
      typeof CSS !== "undefined" && typeof CSS.escape === "function"
        ? CSS.escape(val)
        : val.replace(/["\\]/g, "\\$&");

    const collectDocuments = (): Document[] => {
      const docs: Document[] = [document];
      const frames = grid.querySelectorAll("iframe");
      frames.forEach(frame => {
        try {
          if (frame.contentDocument) docs.push(frame.contentDocument);
        } catch {
          // Ignore unreadable cross-origin iframes cleanly
        }
      });
      return docs;
    };

    const syncSelectionHighlight = () => {
      const docs = collectDocuments();
      for (const doc of docs) {
        doc.querySelectorAll("[data-ef-native-selected]").forEach(el => {
          el.removeAttribute("data-ef-native-selected");
        });
      }
      if (!selectedNodeId) return;

      const heroAnchorId = getNativeHomePresentationAnchor(workingGraph, "hero")?.id;
      const monitoringAnchorId = getNativeHomePresentationAnchor(workingGraph, "monitoring")?.id;
      const candidateMarkers = [selectedNodeId];
      if (selectedNodeId === "home-listings-section" || selectedNodeId === "home-release-heading") {
        candidateMarkers.push("home-release-heading", "home-listings-section");
      }
      if (selectedNodeId === "home-community") {
        candidateMarkers.push("home-community-section");
      }
      if (selectedNodeId === "home-slash-commands") {
        candidateMarkers.push("home-commands-section");
      }
      if (heroAnchorId && selectedNodeId === heroAnchorId) {
        candidateMarkers.push("home-hero", "home-hero-badge", "home-hero-actions");
      }
      if (monitoringAnchorId && selectedNodeId === monitoringAnchorId) {
        candidateMarkers.push("home-monitoring:latest-drops");
      }
      if (selectedNodeId.startsWith("home-monitoring-card-")) {
        candidateMarkers.push("home-monitoring:" + selectedNodeId.slice("home-monitoring-card-".length));
      }

      const escapedNode = escapeSelector(selectedNodeId);
      let firstMatched: Element | null = null;
      for (const doc of docs) {
        const directGraphEl = doc.querySelector(`[data-ef-node="${escapedNode}"]`);
        if (directGraphEl) {
          if (!firstMatched) firstMatched = directGraphEl;
          continue;
        }
        const nativeHistoryEl = doc.querySelector(`[data-native-history-node="${escapedNode}"]`);
        if (nativeHistoryEl) {
          nativeHistoryEl.setAttribute("data-ef-native-selected", "true");
          if (!firstMatched) firstMatched = nativeHistoryEl;
          continue;
        }
        for (const marker of candidateMarkers) {
          const escapedMarker = escapeSelector(marker);
          const markerEl = doc.querySelector(`[data-ef-native-selection="${escapedMarker}"]`);
          if (markerEl) {
            markerEl.setAttribute("data-ef-native-selected", "true");
            if (!firstMatched) firstMatched = markerEl;
            break;
          }
        }
      }

      if (firstMatched && typeof (firstMatched as HTMLElement).scrollIntoView === "function") {
        (firstMatched as HTMLElement).scrollIntoView({ behavior: "smooth", block: "nearest", inline: "nearest" });
      }
    };

    const rafId = window.requestAnimationFrame(syncSelectionHighlight);
    return () => window.cancelAnimationFrame(rafId);
  }, [selectedNodeId, activeRouteId, standalonePreviewId, workingGraph]);
  const savedPreviewToolbar = useRef<HTMLElement>(null);
  const [savedFrameHeight, setSavedFrameHeight] = useState(780);
  useEffect(() => {
    const toolbar = savedPreviewToolbar.current;
    if (standalonePreviewId === null || !toolbar) return;
    const measure = () => setSavedFrameHeight(Math.max(1, Math.floor(window.innerHeight - toolbar.getBoundingClientRect().height)));
    measure();
    window.addEventListener("resize", measure);
    const observer = typeof ResizeObserver === "undefined" ? undefined : new ResizeObserver(measure);
    observer?.observe(toolbar);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [standalonePreviewId]);

  if (standalonePreviewId !== null) {
    return (
      <div className="min-h-dvh min-w-0 bg-background text-foreground">
        <header ref={savedPreviewToolbar} className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-2 text-sm">
          <div><strong>Saved draft preview</strong> <span className="text-muted-foreground">· Private, read only</span><p className="text-muted-foreground">Last saved draft, not unsaved canvas changes. Uses the width of this tab and the default page state.</p></div>
          <div className="flex gap-3">
            {livePath && <a className="underline" href={livePath} target="_blank" rel="noopener noreferrer">Open published page</a>}
            <a href={supportsSavedPreview && activeRoute
              ? "/admin/pages?mode=studio&studioRoute=" + encodeURIComponent(activeRoute.id) +
                (isListingDetail && historyId ? "&vehicle=" + encodeURIComponent(historyId) : "")
              : "/admin/pages?mode=studio"} className="underline">Back to Studio</a>
          </div>
        </header>
        {!supportsSavedPreview || !activeRoute || !activeDocument ? <main className="p-6" role="status">
          No saved preview is available for this page.
        </main> : nativeDashboard ? (
          renderDashboard("saved", workingGraph, "admin", { width: "fluid", height: savedFrameHeight })
        ) : nativeHistoryRoute ? (
          renderHistory("saved", workingGraph, "anonymous",
            { width: "fluid", height: savedFrameHeight })
        ) : nativeChangelog ? (
          legacyPage("changelog", "saved", "member", undefined, "fluid", undefined, workingGraph,
            { height: savedFrameHeight })
        ) : nativeCustom ? (
          renderCustom(activeRoute, "saved", workingGraph, { width: "fluid",
            height: savedFrameHeight })
        ) : builtInKey === "features" || editorialPage ? (
          legacyPage(editorialPage ?? "features", "saved", "anonymous", undefined, "fluid", editorialDraft || undefined, workingGraph,
            { height: savedFrameHeight })
        ) : (
          <ResponsivePreview width="fluid" height={savedFrameHeight} isolated>
            <div className="min-w-0" inert={builtInKey !== "home"}>
              {builtInKey === "home" ? legacyPage("home", "saved", "anonymous", undefined, "fluid", undefined, workingGraph)
                : errorKind ? <StudioNativeErrorPreview kind={errorKind} graph={workingGraph} />
                : <GraphRenderer document={activeDocument} graph={workingGraph} shell={workingGraph.shells[activeRoute.shellId]}
                    renderShellChrome audience="anonymous" previewMode />}
            </div>
          </ResponsivePreview>
        )}
      </div>
    );
  }

  return (
    <div onKeyDown={handleWorkspaceShortcut} className="ef-studio-chrome space-y-3 rounded-xl border border-border bg-[#09090B] p-3 text-[#FAFAFA]">
      {/* Synthetic Sandbox Isolation Banner */}
      {workingGraph.isSyntheticSandbox && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/50 bg-amber-950/30 px-3 py-2 text-xs text-amber-200"
        >
          <div className="flex items-center gap-2">
            <FlaskConical className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
            <span>
              <strong>Synthetic Sandbox Active:</strong> Experimental fixtures are isolated in preview memory and blocked from production publication.
            </span>
          </div>
          <Button
            type="button"
            size="sm"
            variant="outline"
            className="h-7 border-amber-500/40 bg-zinc-950 text-xs text-amber-100 hover:bg-zinc-900"
            onClick={() => {
              const restored = preSandboxGraphRef.current || structuredClone(savedGraph);

              preSandboxGraphRef.current = null;
              setSandboxRecords(null);
              const previous = preSandboxHistory.current;
              setUndoStack(previous?.undo ?? []);
              setRedoStack(previous?.redo ?? []);
              setSelectedNodeId(previous?.selected ?? null);
              if (previous) {
                setActiveRouteId(previous.route);
                setBreakpoint(previous.view.breakpoint);
                setDesktopWidth(previous.view.desktopWidth);
                setPreviewScale(previous.view.scale);
              }
              preSandboxHistory.current = null;
              onChangeGraph(restored);
              toast.info("Exited synthetic sandbox cleanly.");
            }}
          >
            Exit Sandbox &amp; Discard
          </Button>
        </div>
      )}

      <div role="status" aria-atomic="true" className="sr-only">
        {historyStatus && <span key={historyStatus.id}>{historyStatus.message}</span>}
      </div>
      {/* Top Studio Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-[#121215] px-3 py-2">
        <div role="group" aria-label="Editing commands" className="flex min-w-0 flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 px-2 text-xs aria-disabled:opacity-50"
            aria-label={undoStack.length > 0 ? `Undo: ${undoStack[undoStack.length - 1].label}` : "Undo"}
            aria-disabled={undoStack.length === 0}
            onClick={handleUndo}
            title={undoStack.length > 0 ? `Undo: ${undoStack[undoStack.length - 1].label}` : "Nothing to undo"}
          >
            <Undo2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden xl:inline max-w-[140px] truncate">
              {undoStack.length > 0 ? `Undo: ${undoStack[undoStack.length - 1].label}` : "Undo"}
            </span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 px-2 text-xs aria-disabled:opacity-50"
            aria-label={redoStack.length > 0 ? `Redo: ${redoStack[redoStack.length - 1].label}` : "Redo"}
            aria-disabled={redoStack.length === 0}
            onClick={handleRedo}
            title={redoStack.length > 0 ? `Redo: ${redoStack[redoStack.length - 1].label}` : "Nothing to redo"}
          >
            <Redo2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden xl:inline max-w-[140px] truncate">
              {redoStack.length > 0 ? `Redo: ${redoStack[redoStack.length - 1].label}` : "Redo"}
            </span>
          </Button>

          <div className="mx-1 h-4 w-px bg-border" />

          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 px-2 text-xs"
            ref={finderButton}
            onClick={(event) => openFinder(event.currentTarget)}
            aria-keyshortcuts="Control+K Meta+K"
            title="Quick Finder (Ctrl+K)"
          >
            <Command className="h-3.5 w-3.5" />
            <span>Quick Find</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={() => {
              setRoutesModalFocus(null);
              setRoutesModalOpen(true);
            }}
          >
            <Globe className="h-3.5 w-3.5" />
            <span>Routes &amp; Errors</span>
          </Button>
          {canDuplicateStudioRoute(workingGraph, activeRoute) && <Button
            type="button" variant="outline" size="sm" className="h-7 px-2 text-xs"
            onClick={() => {
              setRoutesModalFocus("duplicate");
              setRoutesModalOpen(true);
            }} aria-label="Duplicate current page">
            Duplicate
          </Button>}
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 px-2 text-xs"
            aria-label="Find and replace"
            onClick={() => setFindReplaceOpen(true)}
          >
            <Replace className="h-3.5 w-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Replace</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 px-2 text-xs"
            aria-label="Sandbox and draft recovery"
            onClick={() => setSandboxModalOpen(true)}
          >
            <FlaskConical className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Sandbox</span>
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          {/* Validation summary pill-free badge */}
          {errorCount > 0 ? (
            <Badge variant="destructive" className="text-[10px]">
              <AlertTriangle className="mr-1 h-3 w-3" aria-hidden="true" />
              {errorCount} Graph Error{errorCount === 1 ? "" : "s"}
            </Badge>
          ) : warningCount > 0 ? (
            <Badge variant="warning" className="text-[10px]">
              {warningCount} Notice{warningCount === 1 ? "" : "s"}
            </Badge>
          ) : (
            <Badge variant="secondary" className="text-[10px]">
              Valid Graph · r{workingGraph.documentRevision}
            </Badge>
          )}

          {/* Breakpoint switcher */}
          <div role="group" aria-label="Canvas viewport" className="inline-flex rounded-md border border-border bg-zinc-950 p-0.5">
            {(
              [
                ["desktop", Laptop, "Desktop preview"],
                ["tablet", Tablet, "Tablet 768px"],
                ["mobile", Smartphone, "Mobile 375px"],
              ] as const
            ).map(([bp, Icon, title]) => (
              <Button
                key={bp}
                type="button"
                size="sm"
                variant={breakpoint === bp ? "secondary" : "ghost"}
                className="h-6 px-2 text-[11px]"
                onClick={() => changeWorkspaceView({ breakpoint: bp })}
                aria-label={title}
                aria-pressed={breakpoint === bp}
                title={title}
              >
                <Icon aria-hidden="true" className="h-3.5 w-3.5" />
              </Button>
            ))}
          </div>

          <Button
            type="button"
            size="sm"
            variant={comparePane ? "secondary" : "outline"}
            className="h-7 px-2 text-xs"
            onClick={() => setComparePane((prev) => !prev)}
            aria-label="Compare" title="Compare against working draft" aria-pressed={comparePane}
          >
            <Columns2 className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Compare</span>
          </Button>

          <Button
            type="button"
            size="sm"
            className="h-7 px-2.5 text-xs"
            disabled={saving || saveBlocked || !dirty || Boolean(workingGraph.isSyntheticSandbox) || errorCount > 0}
            onClick={() => onSaveDraft(workingGraph)}
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saveBlocked ? "Save paused (conflict)" : saving ? "Saving…" : dirty ? "Save Graph Draft" : "Saved"}</span>
          </Button>
        </div>
      </div>

      {/* 3-Column Studio Workspace Grid */}
      <div className="@container/studio min-w-0">
      <div ref={workspaceGrid} data-studio-workspace-grid style={railStyle} data-studio-rail-outline={activeRails?.outline?.collapsed ? "collapsed" : "expanded"} data-studio-rail-inspector={activeRails?.inspector?.collapsed ? "collapsed" : "expanded"} className="grid min-w-0 items-start gap-3 @[62rem]/studio:grid-cols-[minmax(0,var(--studio-outline-width))_minmax(0,1fr)_minmax(0,var(--studio-inspector-width))]">
        {/* Left Pane: Route & Outline Tree */}
        <WorkspaceSidePanel label="Page outline">
          <StudioWorkspaceRail rail="outline" preference={activeRails?.outline} onChange={patch => changeRail("outline", patch)}>
          <StudioOutlineTree
            graph={workingGraph}
            activeRouteId={activeRouteId}
            previewState={previewState}
            selectedNodeId={selectedNodeId}
            bookmarkedNodeIds={bookmarkedNodeIds}
            hasClipboard={clipboardNodes.length > 0}
            onSelectRoute={openWorkspaceRoute}
            onSelectNode={selectWorkspaceNode}
            onToggleBookmark={(nodeId) =>
              setBookmarkedNodeIds((prev) =>
                prev.includes(nodeId) ? prev.filter((id) => id !== nodeId) : [...prev, nodeId],
              )
            }
            onMoveNode={(nodeId, targetParentId, targetSlotName, targetIndex, inputSource) => {
              if (!activeDocument) return;
              applyCommand(
                executeMoveNode(workingGraph, {
                  documentId: activeDocument.id,
                  nodeId,
                  targetParentId,
                  targetSlotName,
                  targetIndex,
                  expectedRevision: workingGraph.documentRevision,
                  inputSource,
                }),
              );
            }}
            onToggleLock={(nodeId) => {
              if (!activeDocument) return;
              const node = activeDocument.nodes[nodeId];
              if (!node) return;
              applyCommand(
                executeUpdateNode(workingGraph, {
                  documentId: activeDocument.id,
                  nodeId,
                  label: node.locked ? `Unlock ${node.name}` : `Lock ${node.name}`,
                  patchFields: { locked: !node.locked },
                }),
              );
            }}
            onInsertNode={(kind, targetParentId, slotName = "default") => {
              if (!activeDocument) return;
              if (kind === "divider" && studioInsertScope(activeRoute, workingGraph.isSyntheticSandbox) !== "custom-visitor") return;
              const defaults = defaultPropsForKind(kind);
              const nodeId = `node-${kind}-${Date.now()}`;
              applyCommand(
                executeInsertNode(workingGraph, {
                  documentId: activeDocument.id,
                  targetParentId,
                  targetSlotName: slotName,
                  node: {
                    id: nodeId,
                    kind,
                    name: defaults.name,
                    parentId: targetParentId,
                    slotName: targetParentId === null ? "root" : slotName,
                    order: 0,
                    disposition: "authored",
                    props: defaults.props,
                    headingLevel: defaults.headingLevel,
                    binding: defaults.binding,
                    originTag: "authored",
                  },
                }),
              );
            }}
            onInsertDefinition={(definitionId, targetParentId, slotName) => {
              if (!activeDocument) return;
              applyCommand(
                executeInsertLinkedDefinition(workingGraph, {
                  documentId: activeDocument.id,
                  definitionId,
                  instanceId: `linked-${crypto.randomUUID()}`,
                  targetParentId,
                  targetSlotName: slotName,
                }),
                "Linked component inserted in the working draft.",
              );
            }}
            onDeleteNode={(nodeId, salvageChildren) => {
              if (!activeDocument) return;
              applyCommand(
                executeDeleteNode(workingGraph, {
                  documentId: activeDocument.id,
                  nodeId,
                  salvageChildren,
                }),
              );
            }}
            onWrapNode={(nodeId) => {
              if (!activeDocument) return;
              applyCommand(
                executeWrapNodes(workingGraph, {
                  documentId: activeDocument.id,
                  nodeIds: [nodeId],
                  wrapperId: `wrap-${Date.now()}`,
                }),
              );
            }}
            onUnwrapNode={(nodeId) => {
              if (!activeDocument) return;
              applyCommand(
                executeUnwrapNode(workingGraph, {
                  documentId: activeDocument.id,
                  wrapperNodeId: nodeId,
                }),
              );
            }}
            onExtractDefinition={(nodeId) => {
              if (!activeDocument) return;
              const src = activeDocument.nodes[nodeId];
              if (!src) return;
              applyCommand(
                executeExtractDefinition(workingGraph, {
                  documentId: activeDocument.id,
                  nodeId,
                  definitionId: `def-user-${Date.now()}`,
                  name: `${src.name} Component`,
                }),
                `Extracted "${src.name}" as a reusable component.`,
              );
            }}
            onDetachInstance={(nodeId) => {
              if (!activeDocument) return;
              applyCommand(
                executeDetachInstance(workingGraph, {
                  documentId: activeDocument.id,
                  nodeId,
                }),
              );
            }}
            onCopyFragment={(nodeId) => {
              if (!activeDocument) return;
              const collected: GraphNode[] = [];
              const queue = [nodeId];
              const seen = new Set<string>();
              while (queue.length > 0) {
                const currentId = queue.shift()!;
                if (seen.has(currentId)) continue;
                seen.add(currentId);
                const item = activeDocument.nodes[currentId];
                if (!item) continue;
                collected.push(structuredClone(item));
                for (const child of Object.values(activeDocument.nodes)) {
                  if (child.parentId === currentId) queue.push(child.id);
                }
              }
              setClipboardNodes(collected);
              toast.success(`Copied ${collected.length} element(s) to studio clipboard.`);
            }}
            onPasteFragment={(selected) => {
              if (!activeDocument || clipboardNodes.length === 0) return;
              applyCommand(
                pasteFragmentWithRemap(workingGraph, {
                  targetDocumentId: activeDocument.id,
                  fragmentNodes: clipboardNodes,
                  targetParentId: selected.parentId,
                  targetSlotName: selected.slotName,
                  afterSiblingId: selected.id,
                  idPrefix: `paste-${Date.now()}`,
                }),
              );
            }}
            onDuplicateNode={(nodeId) => {
              if (!activeDocument) return;
              const root = activeDocument.nodes[nodeId];
              if (!root) return;
              const collected: GraphNode[] = [];
              const queue = [nodeId];
              const seen = new Set<string>();
              while (queue.length > 0) {
                const currentId = queue.shift()!;
                if (seen.has(currentId)) continue;
                seen.add(currentId);
                const item = activeDocument.nodes[currentId];
                if (!item) continue;
                collected.push(structuredClone(item));
                for (const child of Object.values(activeDocument.nodes)) {
                  if (child.parentId === currentId) queue.push(child.id);
                }
              }
              applyCommand(
                pasteFragmentWithRemap(workingGraph, {
                  targetDocumentId: activeDocument.id,
                  fragmentNodes: collected,
                  targetParentId: root.parentId,
                  targetSlotName: root.slotName,
                  afterSiblingId: root.id,
                  idPrefix: `dup-${Date.now()}`,
                }),
                `Duplicated "${root.name}".`,
              );
            }}
            onRestoreSalvaged={(salvagedId) => {
              if (!activeDocument || !activeDocument.salvagedNodes[salvagedId]) return;
              pushDirectMutation("Restore salvaged element", activeDocument.id, (next) => {
                const doc = next.documents[activeDocument.id];
                const salvaged = doc.salvagedNodes[salvagedId];
                if (!salvaged) return;
                const restored = structuredClone(salvaged.node);
                const parentExists =
                  salvaged.removedFromParentId && Boolean(doc.nodes[salvaged.removedFromParentId]);
                restored.parentId = parentExists ? salvaged.removedFromParentId : null;
                restored.slotName = parentExists ? salvaged.removedFromSlot : "root";
                restored.order = doc.rootNodeIds.length;
                doc.nodes[restored.id] = restored;
                if (restored.parentId === null && !doc.rootNodeIds.includes(restored.id)) {
                  doc.rootNodeIds.push(restored.id);
                }
                delete doc.salvagedNodes[salvagedId];
              });
              setSelectedNodeId(salvagedId);
            }}
            onCrossDocMove={(nodeId, targetDocumentId) => {
              if (!activeDocument) return;
              applyCommand(
                executeCrossDocumentMove(workingGraph, {
                  sourceDocumentId: activeDocument.id,
                  nodeId,
                  targetDocumentId,
                  targetParentId: null,
                }),
                "Moved element to target page.",
              );
            }}
          />
        </StudioWorkspaceRail>
        </WorkspaceSidePanel>
        {/* Center Pane: Responsive Isolated Preview Stage */}
        <div className="min-w-0">
          <div className="rounded-xl border border-border bg-[#121215] p-2.5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
              <span>
                Previewing <strong className="font-mono text-zinc-100">{activeRoute?.path || "/"}</strong> ·{" "}
                {previewAudience} · {previewState} ({previewWidth === "fluid" ? "fits canvas" : `${previewWidth}px`})
              </span>
              {activeRoute && <Badge variant="outline" className={compositionWarning ? "border-amber-500/50 text-amber-200" : "text-zinc-200"}>
                {previewModeLabel}
              </Badge>}
              {savedPreviewHref && <a href={savedPreviewHref} target="_blank" rel="noopener noreferrer"
                className="rounded-md border border-border px-2 py-1 font-medium text-foreground hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                aria-label="Open saved draft preview in a new tab" aria-describedby="studio-saved-preview-source">Open saved draft ↗</a>}
              {livePath && <a href={livePath} target="_blank" rel="noopener noreferrer"
                className="rounded-md border border-border px-2 py-1 font-medium text-foreground hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
                aria-label="Open live page in a new tab" title={liveWorkspacePath ? "Opens the original workspace using your real permissions" : "Opens the visitor URL, not the Studio draft"}>{liveWorkspacePath ? "Open live workspace" : "Open published page"} ↗</a>}
              {activeRoute?.initializedBlank && (
                <Badge variant="outline" className="text-[10px]">
                  Initialized Blank (Zero Resurrection)
                </Badge>
              )}
            </div>

            {savedPreviewHref && <p id="studio-saved-preview-source" className="mb-2 text-xs text-muted-foreground">
              The new tab opens the last saved draft at its own width, not this canvas. Unsaved edits, Compare, and simulations do not carry over.
              {builtInKey && <> It shows the {nativeChangelog ? "member" : "visitor"} page using the live layout, not Experimental Composition.</>}
            </p>}
            {compositionWarning && (
              <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-100">
                <p role="status"><strong>Preview only.</strong> This model can look different from the live page.
                  {previewMode === "simulation" ? " The selected role or state is a simulation, not the live page." :
                    " On built-in pages, only supported native fields affect what publishes."}</p>
                {canReturnToNative && <Button type="button" size="sm" variant="outline" onClick={returnToNative}>Return to native preview</Button>}
              </div>
            )}
            {activeRoute && !workingGraph.isSyntheticSandbox && !compositionWarning && (
              <p className="mb-2 rounded-md border border-border bg-muted/30 px-2.5 py-1.5 text-xs text-muted-foreground">
                {!activeRoute.builtInKey
                  ? "Custom page: the public page reads this page's published layout."
                  : activeRoute.builtInKey.startsWith("error_")
                    ? "Fallback page: the native preview shows what visitors see. Generic canvas edits are not applied to the native fallback."
                    : activeRoute.builtInKey === "home"
                      ? "Home uses the native hero, monitoring display, and release cards. Appearance controls do not change actions, status, or release data."
                      : activeRoute.builtInKey === "features"
                        ? "Features uses the existing page layout and examples. Section appearance changes do not replace copy, data, or interactions."
                        : activeRoute.builtInKey === "history" || activeRoute.builtInKey === "history_detail"
                          ? "History uses the existing archive and detail layouts. Search, paging, and gallery controls stay native; access rules remain unchanged."
                          : nativeDashboard ? "This read-only preview shows the native Server Manager content. Server controls run only in the live workspace."
                          : nativeChangelog ? "Changelog uses the native member feed. Release note authoring stays in Manage Release Notes."
                          : editorialPage ? "This preview uses the existing public layout. The layout controls do not rewrite published text, dates, or contact details."
                            : "Built-in page: this canvas edits the Studio draft. The live page still uses its existing layout."}
              </p>
            )}
            {activeRoute && !hasAudienceAccess(previewAudience, activeRoute.minAudience) && (
              <p role="status" className="mb-2 flex items-start gap-2 rounded-md border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-100">
                <AlertTriangle aria-hidden="true" className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                <span>
                  This page requires {({
                    anonymous: "Anonymous Guest",
                    member: "Signed-In Member",
                    manager: "Server Manager",
                    admin: "Master Admin",
                  } satisfies Record<AudienceRole, string>)[activeRoute.minAudience]}. To preview its protected content, choose that role or higher in Simulator: Role &amp; State.
                </span>
              </p>
            )}

            {isOriginalPage(builtInKey) && onOpenPageFields && !workingGraph.isSyntheticSandbox && (
              <div className="mb-2 flex flex-wrap items-center gap-2 text-xs">
                <Button type="button" size="sm" variant="outline" disabled={dirty || saving}
                  onClick={() => onOpenPageFields(builtInKey)}>
                  Open {ORIGINAL_PAGE_NAMES[builtInKey]} page fields
                </Button>
                {dirty && <span className="text-muted-foreground">Save your Studio draft before switching editors.</span>}
              </div>
            )}
            {activeDocument && (!comparePane || candidateGraph || compareNativeHomeOrError) && (
              <div className="mb-2 flex flex-wrap items-center gap-3 text-xs">
                {breakpoint === "desktop" && <label className="flex items-center gap-1.5">
                  Desktop width
                  <select className="rounded border border-border bg-background p-1"
                    aria-label="Desktop width"
                    value={desktopWidth}
                    onChange={event => changeWorkspaceView({ desktopWidth: event.currentTarget.value === "1280" ? 1280 : "fluid" })}>
                    <option value="fluid">Fit available space</option>
                    <option value="1280">Fixed 1280 px</option>
                  </select>
                </label>}
                {previewWidth !== "fluid" && <label className="flex items-center gap-1.5">
                  Preview scale
                  <select
                    className="rounded border border-border bg-background p-1"
                    aria-label="Preview scale"
                    value={previewScale}
                    onChange={event => changeWorkspaceView({ scale: event.currentTarget.value === "actual" ? "actual" : "fit" })}
                  >
                    <option value="fit">Fit</option>
                    <option value="actual">Actual size</option>
                  </select>
                </label>}
                <label className="flex items-center gap-1.5">
                  <input type="checkbox" checked={reducePreviewMotion} onChange={event => setReducePreviewMotion(event.target.checked)} />
                  Reduce motion in preview
                </label>
              </div>
            )}

            {activeDocument && (
              <div className="mb-2">
                <StudioPreviewScenarios
                  routeKey={activeRoute?.builtInKey}
                  currentAudience={previewAudience}
                  currentState={previewState}
                  onApply={({ audience, state }) => {
                    setPreviewAudience(audience);
                    setPreviewState(state);
                  }}
                />
              </div>
            )}

            {canSimulateServer && (
              <label className="mb-2 flex items-center gap-2 text-xs">
                <input type="checkbox" checked={simulateServerContext} onChange={event => setSimulateServerContext(event.target.checked)} />
                Use a sample server (simulation only)
              </label>
            )}

            {isListingDetail && (vehicleRecords.length > 0 || missingDetailSelection) && (
              <label className="mb-2 block text-xs">Preview vehicle{" "}
                <select className="max-w-full rounded border border-border bg-background p-1" value={missingDetailSelection ? detailId : detailRecord?.id ?? ""} onChange={event => setDetailId(event.target.value)}>
                  {missingDetailSelection && <option value={detailId}>{showNativeHistory ? "Package #" + detailId : "Previously selected vehicle is unavailable"}</option>}
                  {vehicleRecords.map(record => <option key={record.id} value={record.id}>{String(record.name ?? record.id)} · #{record.id}</option>)}
                </select>
              </label>
            )}
            {isListingDetail && showNativeHistory && !candidateGraph && (
              <form className="mb-2 flex flex-wrap items-end gap-2 text-xs" onSubmit={event => {
                event.preventDefault();
                const id = historyPackageId(enteredHistoryId.trim());
                if (id) {
                  setDetailId(id);
                  setEnteredHistoryId("");
                }
              }}>
                <label className="grid gap-1">
                  Preview another package ID
                  <input value={enteredHistoryId} onChange={event => setEnteredHistoryId(event.currentTarget.value)}
                    maxLength={64} inputMode="numeric" pattern="[0-9]+" required
                    className="rounded border border-border bg-background px-2 py-1" />
                </label>
                <Button type="submit" size="sm" variant="outline" disabled={!historyPackageId(enteredHistoryId.trim())}>
                  Preview package
                </Button>
              </form>
            )}
            {homeCanvas.diagnosticsAvailable && (
              <label className="mb-2 flex items-center gap-2 text-xs">
                <input type="checkbox" checked={homeCanvas.showDiagnostics}
                  aria-controls="studio-home-graph-diagnostics"
                  onChange={event => setShowHomeGraphDiagnostics(event.currentTarget.checked)} />
                Show Home graph diagnostics
              </label>
            )}
            {builtInKey === "features" && !workingGraph.isSyntheticSandbox && !candidateGraph && (
              <label className="mb-2 flex items-center gap-2 text-xs">
                <input type="checkbox" checked={showFeaturesComposition}
                  onChange={event => setShowFeaturesComposition(event.currentTarget.checked)} />
                Show experimental Features composition
              </label>
            )}
            {nativeHistoryRoute && !workingGraph.isSyntheticSandbox && !candidateGraph && (
              <label className="mb-2 flex items-center gap-2 text-xs">
                <input type="checkbox" checked={showHistoryComposition}
                  onChange={event => setShowHistoryComposition(event.currentTarget.checked)} />
                Show experimental History composition
              </label>
            )}
            {nativeChangelog && !candidateGraph && (
              <label className="mb-2 flex items-center gap-2 text-xs">
                <input type="checkbox" checked={showChangelogComposition}
                  onChange={event => setShowChangelogComposition(event.currentTarget.checked)} />
                Show experimental Changelog composition
              </label>
            )}
            {!candidateGraph && nativeErrorAvailable && (
              <label className="mb-2 flex items-center gap-2 text-xs">
                <input type="checkbox" checked={showNativeError} onChange={event => {
                  const showDocument = !event.currentTarget.checked;
                  setShowErrorDocumentByRoute(current => ({ ...current, [activeRouteId]: showDocument }));
                }} />
                Preview native fallback layout
              </label>
            )}
            {editorialPage && !workingGraph.isSyntheticSandbox && !candidateGraph && (
              <label className="mb-2 flex items-center gap-2 text-xs">
                <input type="checkbox" checked={Boolean(editorialCompositionByRoute[activeRouteId])} onChange={event => {
                  const checked = event.currentTarget.checked;
                  setEditorialCompositionByRoute(current => ({ ...current, [activeRouteId]: checked }));
                }} />
                Show experimental page composition
              </label>
            )}
            {comparePane && !candidateGraph && (
              <div className="mb-2 flex items-center gap-2 text-xs">
                <label>Compare draft with{" "}
                  <select className="rounded border border-border bg-background p-1" value={useSaved ? "saved" : "active"} onChange={event => setCompareSaved(event.target.value === "saved")}>
                    {hasPublishedBaseline && <option value="active">Published</option>}
                    <option value="saved">Saved draft</option>
                  </select>
                </label>
                {hasOriginalReference && !showNativeHome && <label className="flex items-center gap-1"><input type="checkbox" checked={legacyComparison} onChange={event => { const checked = event.target.checked; setLegacyComparisonByRoute(previous => ({ ...previous, [activeRouteId]: checked })); }} /> {originalPage ? "Original " + originalPageName + " layout" : "Original custom page layout"}</label>}
                {originalPage === "features" && (showNativeFeatures || legacyComparison) && (
                  <label className="flex flex-wrap items-center gap-1">Features reference section
                    <select className="rounded border border-border bg-background p-1"
                      value={featuresReferenceSection ?? ""}
                      onChange={event => {
                        const section = event.target.value;
                        setFeaturesReferenceSection(Object.hasOwn(FEATURES_REFERENCE_OPTIONS, section) ? section as FeaturesReferenceSection : undefined);
                      }}>
                      <option value="">Full page</option>
                      {Object.entries(FEATURES_REFERENCE_OPTIONS).map(([key, label]) => <option key={key} value={key}>{label}</option>)}
                    </select>
                  </label>
                )}
                {!activePublishedDocument && <span role="status">This route is absent from that version.</span>}
              </div>
            )}
            {activeDocument ? (
              candidateGraph && activeUpgrade ? (
                <section aria-label="Component revision comparison" className="grid min-w-0 gap-2 sm:grid-cols-2">
                  <p role="status" className="text-xs text-muted-foreground sm:col-span-2">
                    Preview only. The linked instance stays on its current revision until you apply the change.
                  </p>
                  {([
                    ["Current", activeUpgrade.from, workingGraph],
                    ["Proposed", activeUpgrade.to, candidateGraph],
                  ] as const).map(([label, version, graph]) => (
                    <div key={label} className="min-w-0 overflow-hidden rounded-lg border border-border">
                      <h3 className="border-b border-border bg-card px-2.5 py-1 text-xs font-medium">{label} revision v{version}</h3>
                      <ResponsivePreview
                        title={label + " component revision preview"}
                        width={previewWidth}
                        scaleMode={previewScale}
                        motion={reducePreviewMotion ? "reduce" : "system"}
                        isolated
                      >
                        <div className="min-h-[640px] bg-background text-foreground">
                          <GraphRenderer
                            document={graph.documents[activeDocument.id]}
                            graph={graph}
                            shell={activeRoute ? graph.shells[activeRoute.shellId] : undefined}
                            renderShellChrome
                            audience={previewAudience}
                            runtimeState={previewState}
                            breakpoint={breakpoint}
                            records={previewRecords}
                            activeRecord={previewRecord}
                            previewMode
                            selectedNodeId={activeUpgrade.nodeId}
                            simulatedNowMs={simulatedNowMs}
                          />
                        </div>
                      </ResponsivePreview>
                    </div>
                  ))}
                </section>
              ) : compareNativeHomeOrError && showNativeHome ? (
                <StudioNativeComparison
                  viewport={{ width: previewWidth, ...frame }}
                  baselineLabel={useSaved ? "Saved draft" : "Published"}
                  pageLabel="native Home page"
                  baseline={compareHomeCanvas.primaryNative && activePublishedDocument
                    ? legacyPage("home", comparisonSource, previewAudience, undefined, previewWidth, undefined, baseline)
                    : <p role="status" className="p-4 text-sm text-muted-foreground">Home is unavailable in this version or audience.</p>}
                  draft={<NativeCanvasSelectionContext.Provider value={selectNativeHomeMarker}>
                    {legacyPage("home", "saved", previewAudience, undefined, previewWidth, undefined, workingGraph)}
                  </NativeCanvasSelectionContext.Provider>}
                />
              ) : compareNativeHomeOrError && errorKind ? (
                <StudioNativeComparison
                  viewport={{ width: previewWidth, ...frame }}
                  baselineLabel={useSaved ? "Saved draft" : "Published"}
                  pageLabel="native error preview"
                  baseline={<div inert>
                    <StudioNativeErrorPreview kind={errorKind} graph={baseline} />
                  </div>}
                  draft={<div inert>
                    <StudioNativeErrorPreview kind={errorKind} graph={workingGraph} />
                  </div>}
                />
              ) : comparePane && activePublishedDocument ? (
                <div className="grid min-w-0 items-start gap-2 md:grid-cols-2">
                  <WorkspaceComparisonPane label={useSaved ? "Saved draft" : "Published"} framed={framedComparison || framedLegacyComparison}>
                    {showNativeFeatures ? (
                      <div aria-label="Baseline native Features page">
                        {legacyPage("features", comparisonSource, "anonymous", featuresReferenceSection, previewWidth, undefined, baseline, frame)}
                      </div>
                    ) : showNativeDashboard ? (
                      renderDashboard(comparisonSource, baseline, previewAudience, { width: previewWidth, ...frame })
                    ) : showNativeHistory ? (
                      <div aria-label="Baseline native History page">
                        {renderHistory(comparisonSource, baseline, previewAudience, { width: previewWidth, ...frame })}
                      </div>
                    ) : showNativeChangelog ? (
                      <div aria-label="Baseline native Changelog page">
                        {legacyPage("changelog", comparisonSource, hasAudienceAccess(changelogAudience, baselineRoute.minAudience) ? changelogAudience : "anonymous",
                          undefined, previewWidth, undefined, baseline, frame)}
                      </div>
                    ) : showNativeEditorial && editorialPage ? (
                      <div aria-label="Baseline native editorial page">
                        {legacyPage(editorialPage, comparisonSource, "anonymous", undefined, previewWidth,
                          resolveNativeEditorialLayout("published", baseline, editorialPage), baseline, frame)}
                      </div>
                    ) : legacyComparison ? (
                      <div inert={originalPage !== "features" && !editorialPage}>{originalPage
                        ? legacyPage(originalPage, comparisonSource, previewAudience, originalPage === "features" ? featuresReferenceSection : undefined, previewWidth,
                            editorialPage ? resolveNativeEditorialLayout("published", baseline, editorialPage) || undefined : undefined)
                        : originalCustom}</div>
                    ) : showNativeCustom ? (
                      <div aria-label="Baseline native custom page">
                        {renderCustom(baselineRoute, comparisonSource, baseline, { width: previewWidth, ...frame })}
                      </div>
                    ) : <StudioFeatureExamples.Provider value={featureExampleData?.(useSaved ? "saved" : "active") ?? null}><GraphRenderer
                      document={activePublishedDocument}
                      graph={baseline}
                      shell={baseline.shells[baselineRoute.shellId]}
                      renderShellChrome
                      audience={previewAudience}
                      runtimeState={previewState}
                      breakpoint={breakpoint}
                      records={previewRecords}
                      activeRecord={previewRecord}
                      previewMode
                      simulatedNowMs={simulatedNowMs}
                    /></StudioFeatureExamples.Provider>}
                  </WorkspaceComparisonPane>
                  <WorkspaceComparisonPane label="Working Draft" draft framed={framedComparison}>
                    {showNativeCustom ? (
                      <div aria-label="Draft native custom page">
                        {activeRoute && renderCustom(activeRoute, "saved", workingGraph, { width: previewWidth, ...frame }, true)}
                      </div>
                    ) : showNativeFeatures ? (
                      <div aria-label="Draft native Features page">
                        <NativeCanvasSelectionContext.Provider value={selectNativeFeaturesMarker}>
                          {legacyPage("features", "saved", "anonymous", featuresReferenceSection, previewWidth, undefined, workingGraph, frame)}
                        </NativeCanvasSelectionContext.Provider>
                      </div>
                    ) : showNativeDashboard ? (
                      renderDashboard("saved", workingGraph, previewAudience, { width: previewWidth, ...frame }, true)
                    ) : showNativeHistory ? (
                      <div aria-label="Draft native History page">
                        {renderHistory("saved", workingGraph, previewAudience, { width: previewWidth, ...frame }, true)}
                      </div>
                    ) : showNativeChangelog ? (
                      <div aria-label="Draft native Changelog page">
                        <NativeCanvasSelectionContext.Provider value={getNativeChangelogHeading(workingGraph) ? selectNativeChangelogMarker : null}>
                          {legacyPage("changelog", "saved", changelogAudience, undefined, previewWidth, undefined, workingGraph, frame)}
                        </NativeCanvasSelectionContext.Provider>
                      </div>
                    ) : showNativeEditorial && editorialPage ? (
                      <div aria-label="Draft native editorial page">
                        {legacyPage(editorialPage, "saved", "anonymous", undefined, previewWidth, editorialDraft || undefined, workingGraph, frame)}
                      </div>
                    ) : <GraphRenderer
                      document={activeDocument}
                      graph={workingGraph}
                      shell={activeRoute ? workingGraph.shells[activeRoute.shellId] : undefined}
                      renderShellChrome
                      audience={previewAudience}
                      runtimeState={previewState}
                      breakpoint={breakpoint}
                      records={previewRecords}
                      activeRecord={previewRecord}
                      previewMode
                      selectedNodeId={selectedNodeId}
                      onSelectNode={selectWorkspaceNode}
                      simulatedNowMs={simulatedNowMs}
                    />}
                  </WorkspaceComparisonPane>
                </div>
              ) : showNativeCustom && activeRoute ? (
                <div aria-label="Studio native custom page">
                  {renderCustom(activeRoute, "saved", workingGraph, { width: previewWidth, ...frame }, true)}
                </div>
              ) : showNativeChangelog ? (
                <div aria-label="Native Changelog page preview">
                  <NativeCanvasSelectionContext.Provider value={getNativeChangelogHeading(workingGraph) ? selectNativeChangelogMarker : null}>
                    {legacyPage("changelog", "saved", changelogAudience, undefined, previewWidth, undefined, workingGraph, frame)}
                  </NativeCanvasSelectionContext.Provider>
                </div>
              ) : showNativeEditorial && editorialPage ? (
                <div aria-label="Native editorial page preview">
                  <NativeCanvasSelectionContext.Provider value={selectNativeEditorialMarker}>
                    {legacyPage(editorialPage, "saved", "anonymous", undefined, previewWidth, editorialDraft || undefined, workingGraph, frame)}
                  </NativeCanvasSelectionContext.Provider>
                </div>
              ) : showNativeDashboard ? (
                renderDashboard("saved", workingGraph, previewAudience, { width: previewWidth, ...frame }, true)
              ) : showNativeHistory ? (
                <div aria-label="Native History page preview">
                  {renderHistory("saved", workingGraph, previewAudience, { width: previewWidth, ...frame }, true)}
                </div>
              ) : showNativeFeatures ? (
                <div aria-label="Native Features page preview">
                  <NativeCanvasSelectionContext.Provider value={selectNativeFeaturesMarker}>
                    {legacyPage("features", "saved", "anonymous", undefined, previewWidth, undefined, workingGraph, frame)}
                  </NativeCanvasSelectionContext.Provider>
                </div>
              ) : (
                <ResponsivePreview width={previewWidth} scaleMode={previewScale} motion={reducePreviewMotion ? "reduce" : "system"} isolated showSelectionStyles>
                  <div className="min-h-[640px] bg-[#09090B] text-[#FAFAFA]">
                    {showNativeHome ? <div aria-label="Native Home page preview">
                      <NativeCanvasSelectionContext.Provider value={selectNativeHomeMarker}>
                        {legacyPage("home", "saved", previewAudience, undefined, previewWidth, undefined, workingGraph)}
                      </NativeCanvasSelectionContext.Provider>
                    </div> : showNativeError && errorKind ? <div aria-label="Native error layout preview">
                      <StudioNativeErrorPreview kind={errorKind} graph={workingGraph}
                        selectedNodeId={selectedNodeId} onSelectNode={selectWorkspaceNode} />
                    </div> : <GraphRenderer
                      document={activeDocument}
                      graph={workingGraph}
                      shell={activeRoute ? workingGraph.shells[activeRoute.shellId] : undefined}
                      renderShellChrome
                      audience={previewAudience}
                      runtimeState={previewState}
                      breakpoint={breakpoint}
                      interactionState={interactionState}
                      records={previewRecords}
                      activeRecord={previewRecord}
                      previewMode
                      selectedNodeId={selectedNodeId}
                      onSelectNode={selectWorkspaceNode}
                      simulatedNowMs={simulatedNowMs}
                    />}
                  </div>
                </ResponsivePreview>
              )
            ) : (
              <div className="flex h-[480px] items-center justify-center rounded-lg border border-dashed border-border text-xs text-muted-foreground">
                Select a route on the left to preview its composed document.
              </div>
            )}
          </div>
          {homeCanvas.showDiagnostics && activeDocument && activeRoute && (
            <section id="studio-home-graph-diagnostics" aria-label="Home graph diagnostics"
              className="mt-3 space-y-2 rounded-xl border border-amber-500/40 bg-[#121215] p-2.5">
              <p role="status" className="text-xs text-amber-100">
                <strong>Graph diagnostics only.</strong> This separate rendering helps inspect elements that are not yet connected to the native Home page.
                The visitor preview above stays authoritative; an edit shown only here is not reflected on live Home.
              </p>
              <ResponsivePreview title="Home graph diagnostics" width={previewWidth} scaleMode={previewScale}
                motion={frame.motion} isolated showSelectionStyles>
                <GraphRenderer document={activeDocument} graph={workingGraph} shell={workingGraph.shells[activeRoute.shellId]}
                  renderShellChrome audience={previewAudience} runtimeState={previewState} breakpoint={breakpoint}
                  interactionState={interactionState} records={previewRecords} activeRecord={previewRecord} previewMode
                  selectedNodeId={selectedNodeId} onSelectNode={selectWorkspaceNode} simulatedNowMs={simulatedNowMs} />
              </ResponsivePreview>
            </section>
          )}
        </div>

        {/* Right Pane: Content / Styles / Data & Role Simulator Inspectors */}
        <WorkspaceSidePanel label="Editor inspector">
          <StudioWorkspaceRail rail="inspector" preference={activeRails?.inspector} onChange={patch => changeRail("inspector", patch)}>
          <StudioDisclosureContext.Provider value={{ values: workingGraph.isSyntheticSandbox ? sandboxDisclosures : disclosures, onDisclosure }}>
          {activeRoute && (
            <nav aria-label="Selected element path" className="rounded-lg border border-border bg-card px-2.5 py-2">
              <ol className="flex min-w-0 flex-wrap items-center gap-x-1 gap-y-1 text-xs">
                <li>
                  <button
                    type="button"
                    aria-current={selectedNode ? undefined : "location"}
                    onClick={() => selectWorkspaceNode(null)}
                    className="rounded px-1 py-0.5 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    {activeRoute.title || activeRoute.path}
                  </button>
                </li>
                {selectionTrail.map((part, index) => (
                  <li key={part.id} className="flex min-w-0 max-w-full items-center gap-1">
                    <span aria-hidden="true" className="text-muted-foreground">/</span>
                    <button
                      type="button"
                      aria-current={index === selectionTrail.length - 1 ? "location" : undefined}
                      onClick={() => selectWorkspaceNode(part.id)}
                      className="min-w-0 rounded px-1 py-0.5 text-start text-muted-foreground [overflow-wrap:anywhere] hover:bg-muted hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring aria-[current=location]:bg-muted aria-[current=location]:font-medium aria-[current=location]:text-foreground"
                    >
                      {part.name || part.kind}
                    </button>
                  </li>
                ))}
              </ol>
            </nav>
          )}
          {builtInKey === "home" && !workingGraph.isSyntheticSandbox && (["hero", "monitoring", "cards"] as const).map(group => {
            const anchor = getStudioNativeHomeAnchor(workingGraph, group);
            if (!anchor) return null;
            const monitoring = group === "monitoring"
              ? resolveNativeHomeMonitoring(workingGraph)
              : undefined;
            const homeLayout = group === "monitoring" ? resolveNativeHomeSections(workingGraph) : undefined;
            const homeOrder = group === "monitoring" && nativeHomePage
              ? resolveHomeSectionOrder(nativeHomePage, homeLayout)
              : [];
            const values = group === "hero" ? sanitizeNativeHomeHero(anchor.props[nativeHomePresentationAnchors.hero.prop])
              : group === "monitoring" ? monitoring
                : { ...sanitizeHomeReleaseCardStyleProps(anchor.props), homeReleaseCount: getHomeReleaseCardCountOverride(workingGraph) };
            return (
              <div key={group} className="grid min-w-0 gap-2">
                <StudioNativeHomeControls group={group} values={{ ...values }}
                  inheritedReleaseCount={group === "cards" && nativeHomePage ? inheritedHomeReleaseCardCount(nativeHomePage.listingsLimit) : undefined}
                  onEdit={(field, value) => applyCommand(executeSetNativeHomePresentation(workingGraph, {
                    group, field, value, selectedNodeId,
                    inheritedReleaseCount: nativeHomePage ? inheritedHomeReleaseCardCount(nativeHomePage.listingsLimit) : undefined,
                  }))} />
                {group === "monitoring" && (
                  <StudioMonitoringInstances instances={monitoring?.instances} canvasSelection={monitoringCanvasSelection}
                    monitoringVisible={nativeHomePage?.showTelemetry !== false && homeOrder.includes("telemetry")
                      && !isNativeHomeSectionHidden(homeLayout, "telemetry")}
                    releasesVisible={nativeHomePage?.showListingsSection !== false && homeOrder.includes("listings")
                      && !isNativeHomeSectionHidden(homeLayout, "listings")}
                    adoptedDefaults={anchor.props[HOME_MONITORING_CODEC] === 1 && monitoring?.instances === undefined}
                    onAdopt={monitoring?.instances === undefined && !Object.hasOwn(anchor.props, HOME_MONITORING_CODEC)
                      ? () => applyCommand(executeAdoptNativeHomeMonitoringDefaults(workingGraph, { selectedNodeId }))
                      : undefined}
                    onChange={instances => applyCommand(executeSetNativeHomeMonitoringInstances(workingGraph, {
                      instances, selectedNodeId,
                    }))} />
                )}
              </div>
            );
          })}
          {builtInKey === "home" && nativeHomePage && !workingGraph.isSyntheticSandbox && (
            <StudioNativeHomeSections home={nativeHomePage} sections={resolveNativeHomeSections(workingGraph)}
              onChange={sections => applyCommand(executeSetNativeHomeSections(workingGraph, {
                sections, selectedNodeId,
              }))} />
          )}
          {builtInKey === "dashboard" && (() => {
            const anchor = getDashboardSummaryAnchor(workingGraph);
            if (!anchor) return null;
            return <StudioDashboardSummary layout={sanitizeDashboardSummaryLayout(anchor.props[DASHBOARD_SUMMARY_LAYOUT_PROP])}
              onChange={layout => applyCommand(executeUpdateNode(workingGraph, {
                documentId: DASHBOARD_SUMMARY_DOCUMENT, nodeId: anchor.id, label: "Edit Dashboard summary layout",
                patchProps: { [DASHBOARD_SUMMARY_LAYOUT_PROP]: layout },
              }))} />;
          })()}
          {builtInKey === "features" && !workingGraph.isSyntheticSandbox && (
            <StudioNativeFeaturesControls graph={workingGraph} onEdit={(section, field, value) =>
              applyCommand(executeSetNativeFeaturesAppearance(workingGraph, { section, field, value, selectedNodeId }))} />
          )}
          {errorKind && errorAnchor && activeDocument && (
            <StudioNativeLayoutControls title={"HTTP " + workingGraph.errorVariants[errorKind].httpStatus} fallback
              layout={sanitizeNativeErrorLayout(errorAnchor.props.nativeErrorLayout)}
              onEdit={(field, value) => applyCommand(executeSetNativeErrorLayout(workingGraph, {
                kind: errorKind, documentId: activeDocument.id, field, value, selectedNodeId,
              }))} />
          )}
          {editorialPage && editorialAnchor && activeDocument && (
            <StudioEditorialLayoutControls page={editorialPage} layout={editorialDraft || undefined}
              onEdit={(field, value) => applyCommand(executeSetNativeEditorialLayout(workingGraph, {
                documentId: activeDocument.id, field, value, selectedNodeId,
              }))} />
          )}
          <div className="min-w-0">
          <StudioInspectors
            graph={workingGraph}
            document={activeDocument}
            node={selectedNode}
            breakpoint={breakpoint}
            previewAudience={previewAudience}
            previewState={previewState}
            simulatedNowMs={simulatedNowMs}
            interactionState={interactionState}
            onChangeInteractionState={setInteractionState}
            onChangeAudience={setPreviewAudience}
            onChangeRuntimeState={setPreviewState}
            onChangeSimulatedNow={setSimulatedNowMs}
            onUpdateNode={(params) => {
              if (!activeDocument) return;
              applyCommand(
                executeUpdateNode(workingGraph, {
                  documentId: activeDocument.id,
                  ...params,
                }),
              );
            }}
            upgradingPreviewNodeId={candidateGraph ? activeUpgrade?.nodeId : undefined}
            onPreviewInstanceUpgrade={(nodeId) => {
              if (!nodeId) {
                setUpgradeReview(null);
                return;
              }
              if (!activeDocument || nodeId !== selectedNodeId || workingGraph.isSyntheticSandbox) return;
              const plan = planStudioComponentUpgrade(workingGraph, { documentId: activeDocument.id, nodeId });
              if (!plan.ok || plan.fromVersion === undefined || plan.toVersion === undefined || !plan.receipt) {
                toast.error(plan.reason ?? "This linked revision cannot be reviewed.");
                return;
              }
              setUpgradeReview({
                graph: workingGraph, routeId: activeRouteId, documentId: activeDocument.id, nodeId,
                from: plan.fromVersion, to: plan.toVersion, receipt: plan.receipt,
              });
            }}
            onUpgradeInstance={(nodeId, expectedFromVersion, expectedToVersion, expectedReceipt) => {
              if (!activeDocument || !activeUpgrade || !candidateGraph || activeUpgrade.nodeId !== nodeId ||
                  activeUpgrade.from !== expectedFromVersion || activeUpgrade.to !== expectedToVersion ||
                  activeUpgrade.receipt !== expectedReceipt) {
                toast.error("Preview the current proposal before applying it.");
                return;
              }
              const result = executeStudioComponentUpgrade(workingGraph, {
                documentId: activeDocument.id, nodeId, expectedFromVersion, expectedToVersion, expectedReceipt,
              });
              applyCommand(result, "Linked component upgraded in the working draft.");
              if (result.ok) {
                setUpgradeReview(null);
                requestAnimationFrame(() => document.querySelector<HTMLElement>(
                  '[data-tree-node-id="' + CSS.escape(nodeId) + '"]',
                )?.focus());
              }
            }}
            onCaptureInstanceVariant={(nodeId, label) => {
              if (!activeDocument || workingGraph.isSyntheticSandbox) return;
              applyCommand(executeCaptureInstanceVariant(workingGraph, {
                documentId: activeDocument.id, nodeId, label,
              }));
            }}
            onSetInstanceVariant={(nodeId, variantId) => {
              if (!activeDocument || workingGraph.isSyntheticSandbox) return;
              applyCommand(executeSetInstanceVariant(workingGraph, {
                documentId: activeDocument.id, nodeId, variantId,
              }));
            }}
            onSetSlotOverride={(nodeId, slotName, mode) => {
              if (!activeDocument) return;
              applyCommand(
                executeSetSlotOverride(workingGraph, {
                  documentId: activeDocument.id,
                  nodeId,
                  slotName,
                  mode,
                }),
              );
            }}
            onUpdateCuratedAnnotation={(listingId, patch) => {
              if (!listingId.trim()) return;
              pushDirectMutation(`Annotate #${listingId}`, "curatedAnnotations", (next) => {
                const existing = next.curatedAnnotations[listingId] || {
                  listingId,
                  updatedAt: Date.now(),
                };
                next.curatedAnnotations[listingId] = {
                  ...existing,
                  ...patch,
                  updatedAt: Date.now(),
                };
              });
            }}
          />
          </div>
          {activeDocument && (
            <div className="min-w-0">
            <StudioStateControls
              key={activeDocument.id}
              document={activeDocument}
              previewState={previewState}
              disabled={Boolean(workingGraph.isSyntheticSandbox)}
              onSelectNode={selectWorkspaceNode}
              onPreviewState={setPreviewState}
              onAddElement={(state, kind) => {
                if (workingGraph.isSyntheticSandbox) return;
                const names = { heading: "Heading", text: "Text", divider: "Divider", section: "Section" } as const;
                if (!Object.hasOwn(names, kind)) return;
                const result = executeInsertStateOnlyNode(workingGraph, {
                  documentId: activeDocument.id,
                  state,
                  node: {
                    id: "state-element-" + crypto.randomUUID(), kind, name: names[kind as keyof typeof names],
                    parentId: null, slotName: "root", order: 0, disposition: "authored",
                    headingLevel: kind === "heading" ? 2 : undefined,
                    props: kind === "heading" || kind === "text" ? { text: "" } : {},
                    originTag: "authored",
                  },
                });
                applyCommand(result);
                if (result.ok) setPreviewState(state);
              }}
              onRemoveElement={(state, nodeId) => {
                if (workingGraph.isSyntheticSandbox ||
                  getStateOnlyRootState(activeDocument.nodes[nodeId]) !== state ||
                  Object.values(activeDocument.stateBranches ?? {}).some(ids => ids?.includes(nodeId))) return;
                applyCommand(executeDeleteNode(workingGraph, {
                  documentId: activeDocument.id, nodeId, salvageChildren: true,
                }));
              }}
              onChange={(state, roots, description) => {
                if (workingGraph.isSyntheticSandbox) return;
                const change = planPageStateBranch(activeDocument, state, roots);
                if (!change.ok) {
                  toast.error(change.error);
                  return;
                }
                if (!change.changed) return;
                pushDirectMutation(description, activeDocument.id, graph => {
                  const target = graph.documents[activeDocument.id];
                  if (change.branches) target.stateBranches = structuredClone(change.branches);
                  else delete target.stateBranches;
                });
              }}
            />
            </div>
          )}
          {activeRoute && workingGraph.shells[activeRoute.shellId] && (
            <StudioInspectorDisclosure disclosureId="shared-shell" className="min-w-0 rounded-lg border border-border bg-card">
              <summary className="cursor-pointer rounded-lg px-3 py-2.5 text-sm font-medium focus-visible:outline-2 focus-visible:outline-ring">
                Shared navigation and footer
              </summary>
              <StudioShellControls
              shell={workingGraph.shells[activeRoute.shellId]}
              disabled={Boolean(workingGraph.isSyntheticSandbox)}
              onChange={(nextShell, description) => {
                if (workingGraph.isSyntheticSandbox || nextShell.id !== activeRoute.shellId) return;
                pushDirectMutation(description, "Shared layout", (graph) => {
                  graph.shells[nextShell.id] = nextShell;
                });
              }}
              />
            </StudioInspectorDisclosure>
          )}
        </StudioDisclosureContext.Provider>
        </StudioWorkspaceRail>
        </WorkspaceSidePanel>
      </div>
      </div>

      {/* Studio Dialogs */}
      <StudioCommandFinderModal
        open={finderOpen}
        onOpenChange={setFinderOpen}
        onCloseAutoFocus={restoreFinderFocus}
        graph={workingGraph}
        onSelectRouteAndNode={(routeId, nodeId) => openWorkspaceRoute(routeId, nodeId ?? undefined)}
      />

      <StudioRoutesAndErrorsModal
        open={routesModalOpen}
        onOpenChange={(open) => {
          setRoutesModalOpen(open);
          if (!open) setRoutesModalFocus(null);
        }}
        initialFocusSection={routesModalFocus}
        graph={workingGraph}
        onCreateCustomRoute={(params) => {
          const result = executeCreateCustomStudioRoute(workingGraph, params);
          if (!result.ok || !result.newRouteId) return result.error || "Could not create page.";
          applyCommand(result, "Created custom page in Working Draft.");
          setActiveRouteId(result.newRouteId);
          setSelectedNodeId(result.selectedNodeId);
          setRoutesModalOpen(false);
        }}
        activeRouteId={activeRouteId}
        onDuplicateRoute={(routeId, newPath, title, startPrivateDraft) => {
          const result = executeDuplicateStudioRoute(workingGraph, {
            routeId,
            newPath,
            title,
            selectedNodeId,
            startPrivateDraft,
          });
          if (!result.ok || !result.newRouteId) return result.error || "Could not duplicate the page.";
          applyCommand(
            result,
            startPrivateDraft
              ? "Page copied as a private disabled draft in Working Draft."
              : "Page copied to Working Draft. Save to open its private preview.",
          );
          setActiveRouteId(result.newRouteId);
          setRoutesModalOpen(false);
          setRoutesModalFocus(null);
        }}
        onRenameRoute={(routeId, newPath, keepOldPathAsAlias) => {
          const normalized = newPath.startsWith("/") ? newPath : `/pages/${newPath}`;
          applyCommand(
            executeRenameRoute(workingGraph, {
              routeId,
              newPath: normalized,
              keepOldPathAsAlias,
            }),
            `Updated route to ${normalized}.`,
          );
        }}
        onToggleRouteEnabled={(routeId, enabled) => {
          pushDirectMutation(enabled ? "Enable route" : "Set route draft", routeId, (next) => {
            if (next.routes[routeId]) {
              next.routes[routeId].enabled = enabled;
            }
          });
        }}
        onUpdateRouteMeta={(routeId, patch: Partial<RouteManifestEntry>) => {
          pushDirectMutation("Update route settings", routeId, (next) => {
            if (next.routes[routeId]) {
              next.routes[routeId] = { ...next.routes[routeId], ...patch };
            }
          });
        }}
        onOpenErrorDocument={(routeId) => {
          const route = workingGraph.routes[routeId];
          if (!route || !workingGraph.documents[route.documentId]) return;
          openWorkspaceRoute(routeId);
          setPreviewAudience("anonymous");
          setPreviewState("default");
          setRoutesModalOpen(false);
        }}
      />

      <StudioFindReplaceModal
        open={findReplaceOpen}
        onOpenChange={setFindReplaceOpen}
        document={activeDocument}
        selectedNodeId={selectedNodeId}
        onRunReplace={(searchText, replaceText, targetNodeIds) => {
          if (!activeDocument) return;
          applyCommand(
            executeScopedFindReplace(workingGraph, {
              searchText,
              replaceText,
              targetNodeIds,
              documentId: activeDocument.id,
            }),
          );
        }}
      />

      <StudioSandboxAndRecoveryModal
        open={sandboxModalOpen}
        onOpenChange={setSandboxModalOpen}
        recoveryEntries={scopedRecoveryEntries}
        selectedRecoveryKey={selectedRecovery?.key}
        onSelectRecovery={setSelectedRecoveryKey}
        backupMatchesSaved={Boolean(sandboxModalOpen && localRecovery && JSON.stringify(localRecovery.graph) === JSON.stringify(savedGraph))}
        recoveryComparison={sandboxModalOpen && localRecovery && (
          <div className="grid gap-2 sm:grid-cols-2">
            {[savedGraph, localRecovery.graph].map((version, index) => {
              const route = version.routes[localRecovery.routeId];
              return <section key={index} className="min-w-0">
                <h3 className="mb-1 text-sm font-medium">{index ? "Local copy" : "Saved draft"} · {route?.path ?? "Route absent"}</h3>
                <div className="max-h-60 overflow-auto rounded border border-border" inert>
                  {route && <GraphRenderer graph={version} document={version.documents[route.documentId]} audience="anonymous" records={[]} previewMode />}
                </div>
              </section>;
            })}
          </div>
        )}
        recoveryConflict={localRecovery?.baseRevision !== serverRevision}
        localBackupRevision={localRecovery?.documentRevision ?? null}
        localBackupSavedAt={localRecovery?.savedAt ?? null}
        onLoadSyntheticFixture={(fixtureId) => {
          const fixtures = buildSyntheticSandboxFixtures();
          const fx = fixtures[fixtureId];
          if (!fx) return;
          if (!workingGraph.isSyntheticSandbox) {
            preSandboxGraphRef.current = structuredClone(workingGraph);
            preSandboxHistory.current = {undo: undoStack, redo: redoStack, route: activeRouteId, selected: selectedNodeId,
              view: { breakpoint, desktopWidth, scale: previewScale } };
          }
          setSandboxRecords(fx.sampleRecords || null);
          setUndoStack([]);
          setRedoStack([]);
          setSelectedNodeId(null);
          onChangeGraph(structuredClone(fx.graph));
          toast.info(`Loaded isolated sandbox fixture: ${fx.label}`);
        }}
        onRestoreLocalBackup={() => {
          if (!localRecovery?.graph || localRecovery.graph.isSyntheticSandbox) return;
          setSelectedNodeId(null);
          resetPreviewMode();
          setPreviewAudience("anonymous");
          setActiveRouteId(localRecovery.routeId);
          setUndoStack(localRecovery.undo);
          setRedoStack(localRecovery.redo);
          setSandboxRecords(null);
          if (onRestoreGraph) onRestoreGraph(structuredClone(localRecovery.graph), localRecovery.baseRevision);
          else onChangeGraph(structuredClone(localRecovery.graph));
          toast.success(`Recovered local draft snapshot r${localRecovery.documentRevision}.`);
        }}
        onDiscardLocalBackup={() => {
          try {
            if (!accountId || !selectedRecovery || !discardStudioRecovery(window.localStorage, accountId, selectedRecovery.key)) return;
          } catch {
            toast.error("Could not clear the local backup.");
            return;
          }
          setSelectedRecoveryKey(null);
          refreshRecovery();
          toast.info("Cleared local crash-recovery backup.");
        }}
      />
    </div>
  );
}
