import { Component, type ReactNode, useCallback, useMemo, useState, useSyncExternalStore } from "react";
import { AlertTriangle } from "lucide-react";
import { getStateOnlyRootState, hasAudienceAccess } from "../../../shared/pageGraph";
import type {
  AudienceRole,
  GraphNode,
  PageGraphDocument,
  RuntimeViewState,
  ShellTemplate,
  SiteGraphDocument,
  ViewportBreakpoint,
} from "../../../shared/pageGraph";
import {
  getEffectiveInstanceNode,
  collectChildSlotNames,
  createScopeChildrenIndex,
  resolveSlotChildren,
} from "../../../shared/graphResolution";
import {
  buildPortalBridgeVars,
  compileNodeStyles,
  nodeContainerQueryNames,
  type CompiledNodeStyleResult,
} from "../../../shared/styleCompiler";
import { PUBLIC_SHELL_ID, PUBLIC_SHELL_NAVBAR, resolveNativePublicShell } from "../../../shared/nativePublicShell";
import type { WebsiteLink } from "../../../shared/website";
import { PrimitiveSlotView, type SlotRenderContext } from "./SlotPrimitives";

class SlotErrorBoundary extends Component<
  { slotName: string; children: ReactNode },
  { hasError: boolean; message: string }
> {
  constructor(props: { slotName: string; children: ReactNode }) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error) {
    return { hasError: true, message: error.message || "Unexpected slot error" };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="status"
          data-ef-slot-error={this.props.slotName}
          className="rounded-lg border border-amber-500/40 bg-amber-950/20 p-3 text-xs text-amber-200"
        >
          <div className="flex items-center gap-1.5 font-medium">
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Slot &ldquo;{this.props.slotName}&rdquo; encountered a render error and was isolated.</span>
          </div>
          <p className="mt-1 text-[11px] text-amber-300/80">{this.state.message}</p>
        </div>
      );
    }
    return this.props.children;
  }
}

export interface GraphRendererProps {
  document: PageGraphDocument;
  graph: SiteGraphDocument;
  shell?: ShellTemplate;
  renderShellChrome?: boolean;
  audience?: AudienceRole;
  runtimeState?: RuntimeViewState;
  releaseRead?: import("@/lib/customReleaseReadState").CustomReleaseRead;
  breakpoint?: ViewportBreakpoint;
  records?: Array<{ id: string } & Record<string, unknown>>;
  activeRecord?: ({ id: string } & Record<string, unknown>) | null;
  previewMode?: boolean;
  selectedNodeId?: string | null;
  onSelectNode?: (nodeId: string) => void;
  simulatedNowMs?: number;
  reducedMotion?: boolean;
  forcedColors?: boolean;
  interactionState?: "default" | "hover" | "focusVisible";
}

function subscribeViewport(view: Window | null, callback: () => void) {
  if (!view) return () => {};
  view.addEventListener("resize", callback);
  const queries = ["(forced-colors: active)", "(prefers-reduced-motion: reduce)", "print"]
    .map((query) => view.matchMedia(query));
  for (const query of queries) query.addEventListener("change", callback);
  return () => {
    view.removeEventListener("resize", callback);
    for (const query of queries) query.removeEventListener("change", callback);
  };
}

function readViewport(view: Window | null) {
  if (!view) return 2;
  const width = view.innerWidth;
  return (width < 640 ? 0 : width < 1024 ? 1 : 2) |
    (view.matchMedia("(prefers-reduced-motion: reduce)").matches ? 4 : 0) |
    (view.matchMedia("(forced-colors: active)").matches ? 8 : 0) |
    (view.matchMedia("print").matches ? 16 : 0);
}

export function GraphRenderer({
  document,
  graph,
  shell,
  renderShellChrome = false,
  audience = "anonymous",
  runtimeState = "default",
  releaseRead,
  breakpoint: previewBreakpoint,
  records = [],
  activeRecord = null,
  previewMode = false,
  selectedNodeId = null,
  onSelectNode,
  simulatedNowMs,
  reducedMotion = false,
  forcedColors = false,
  interactionState = "default",
}: GraphRendererProps) {
  const [simulatedNotice, setSimulatedNotice] = useState<string | null>(null);

  // An isolated Studio portal has its own viewport and media settings.
  // A single reader serves both visitor rendering and authored previews.
  const [ownerView, setOwnerView] = useState<Window | null>(null);
  const captureViewport = useCallback((node: HTMLDivElement | null) => {
    if (node) setOwnerView(node.ownerDocument.defaultView);
  }, []);
  const subscribe = useCallback((listener: () => void) => subscribeViewport(ownerView, listener), [ownerView]);
  const read = useCallback(() => readViewport(ownerView), [ownerView]);
  const viewport = useSyncExternalStore(subscribe, read, () => 2);
  const breakpoint = previewBreakpoint ?? (["mobile", "tablet", "desktop"] as const)[viewport & 3];
  const compileContext = useMemo(
    () => ({
      breakpoint,
      interactionState,
      reducedMotion: reducedMotion || Boolean(viewport & 4),
      forcedColors: forcedColors || Boolean(viewport & 8),
      printMode: Boolean(viewport & 16),
      tokens: graph.tokenSets,
      activeTokenSetId: graph.activeTokenSetId,
      sharedClasses: graph.sharedClasses,
      definitions: graph.definitions,
    }),
    [viewport, breakpoint, interactionState, reducedMotion, forcedColors, graph.tokenSets, graph.activeTokenSetId, graph.sharedClasses, graph.definitions],
  );

  const previewMobileLinks = useMemo(() => {
    if (!previewMode || !renderShellChrome || shell?.id !== PUBLIC_SHELL_ID || shell.kind !== "public") return undefined;
    const raw = shell.nodes[PUBLIC_SHELL_NAVBAR]?.props.links;
    if (!Array.isArray(raw)) return undefined;
    const links = raw.filter((link): link is WebsiteLink => Boolean(link && typeof link.id === "string" &&
      typeof link.url === "string" && Array.isArray(link.placements) && typeof link.label === "string"));
    return resolveNativePublicShell("published", { ...graph, shells: { ...graph.shells, [PUBLIC_SHELL_ID]: shell } }, links).mobileLinks;
  }, [previewMode, renderShellChrome, graph, shell]);
  const compiledMap = useMemo(() => {
    const out = new Map<string, CompiledNodeStyleResult>();
    for (const node of Object.values(document.nodes)) {
      out.set(node.id, compileNodeStyles(node, compileContext));
    }
    return out;
  }, [document.nodes, graph, compileContext]);

  const portalVars = useMemo(
    () => buildPortalBridgeVars(compileContext) as React.CSSProperties,
    [compileContext],
  );

  // Explicit empty stateBranches[] (A01/G28) stays empty without silently falling back to rootNodeIds
  const activeBranchRootIds = useMemo(() => {
    const branch = runtimeState !== "default" ? document.stateBranches?.[runtimeState] : undefined;
    const ids = Array.isArray(branch) ? branch : document.rootNodeIds;
    if (!previewMode) return ids;
    const defaults = new Set(document.rootNodeIds);
    return ids.filter(id => {
      const node = document.nodes[id];
      if (!node || node.parentId !== null) return false;
      if (node.slotName === "root") return defaults.has(id) || Array.isArray(branch);
      return Array.isArray(branch) && getStateOnlyRootState(node) === runtimeState;
    });
  }, [document.nodes, document.rootNodeIds, document.stateBranches, runtimeState, previewMode]);

  const childrenInScope = createScopeChildrenIndex();
  const renderNodeInScope = (
    node: GraphNode,
    scopeNodesById: Record<string, GraphNode>,
    recordOverride?: ({ id: string } & Record<string, unknown>) | null,
    visitedDefs: Set<string> = new Set(),
  ): ReactNode => {
    const effectiveNode = getEffectiveInstanceNode(graph, node);
    const containerNamesKey = nodeContainerQueryNames(node, compileContext).join(" ");
    const compiled =
      (scopeNodesById === document.nodes ? compiledMap.get(node.id) : undefined) ?? compileNodeStyles(node, compileContext);

    const ctx: SlotRenderContext = {
      sourceDocumentId: scopeNodesById === document.nodes ? document.id : undefined,
      graph,
      slotNames: node.kind === "component_instance"
        ? collectChildSlotNames({ graph, scopeNodesById, parentNode: node, childrenInScope })
        : undefined,
      audience,
      runtimeState,
      releaseRead,
      records,
      activeRecord: recordOverride ?? activeRecord,
      previewMode,
      shellPreview: previewMode && renderShellChrome && shell && scopeNodesById === shell.nodes ? {
        mobile: breakpoint === "mobile",
        mobileNavMode: shell.id === "shell-public" && shell.kind === "public" &&
          shell.nodes["shell-public-navbar"]?.props.publicShellMobileAuthored !== true
          ? "inline" : shell.mobileNavMode,
        navigationStyle: shell.navigationStyle,
        mobileLinks: previewMobileLinks,
      } : undefined,
      simulatedNowMs,
      selectedNodeId,
      onSelectNode,
      onSimulatedAction: (notice) => setSimulatedNotice(notice),
      getSlotMode: (parentId, slotName = "default") => {
        const res = resolveSlotChildren({
          graph,
          scopeNodesById,
          parentId,
          slotName,
          visitedDefs,
          childrenInScope,
        });
        if (slotName === "itemTemplate" && res.mode === "replace" && res.children.length === 0) {
          return "blank";
        }
        if (res.mode === "authored" && res.children.length === 0) {
          return "empty";
        }
        return res.mode;
      },
      renderChildren: (parentId, slotName = "default", nextRecord) => {
        const resolvedSlot = resolveSlotChildren({
          graph,
          scopeNodesById,
          parentId,
          slotName,
          visitedDefs,
          childrenInScope,
        });

        if (resolvedSlot.revisionMismatch) {
          return (
            <div
              role="status"
              data-ef-revision-mismatch={slotName}
              className="rounded-lg border border-amber-500/40 bg-amber-950/20 px-3 py-2 text-xs text-amber-200"
            >
              Component definition revision mismatch detected for slot &ldquo;{slotName}&rdquo;.
            </div>
          );
        }

        if (resolvedSlot.mode === "blank" || resolvedSlot.mode === "cycle_blocked") {
          return null;
        }

        return resolvedSlot.children.map((entry) => (
          <SlotErrorBoundary key={entry.node.id} slotName={slotName}>
            {renderNodeInScope(
              entry.node,
              entry.scopeNodesById,
              nextRecord ?? recordOverride,
              entry.definitionId
                ? new Set(visitedDefs).add(entry.definitionId + "@" + entry.definitionVersion)
                : visitedDefs,
            )}
          </SlotErrorBoundary>
        ));
      },
    };

    return (
      <SlotErrorBoundary key={node.id} slotName={node.slotName || node.name}>
        <PrimitiveSlotView
          node={effectiveNode}
          ctx={ctx}
          containerNamesKey={containerNamesKey}
          compileContainerCss={containerNamesKey ? widths => ({
            ...(node.tokenContextId ? compiled.inlineVars : {}),
            ...compileNodeStyles(node, { ...compileContext, containerWidths: widths }).cssDeclarations,
          }) as React.CSSProperties : undefined}
          compiledCss={{
            ...(node.tokenContextId ? compiled.inlineVars : {}),
            ...compiled.cssDeclarations,
          } as React.CSSProperties}
        />
      </SlotErrorBoundary>
    );
  };

  const previewRoute = previewMode ? graph.routes[document.routeId] : undefined;
  if (previewRoute && !hasAudienceAccess(audience, previewRoute.minAudience)) {
    return (
      <div ref={captureViewport} data-ef-authored-scope="" data-ef-document={document.id} className="p-4 text-sm text-muted-foreground">
        <div role="status"><h2 className="font-medium text-foreground">Access Restricted</h2><p>This preview hides the page body for the selected role.</p></div>
      </div>
    );
  }
  const chromePreview = previewMode && renderShellChrome ? shell : undefined;
  const hasPreviewNavbar = chromePreview?.headerNodeIds.some(id => chromePreview.nodes[id]?.kind === "navbar") === true;
  const publicWidth = chromePreview?.nodes[PUBLIC_SHELL_NAVBAR]?.props.publicShellWidthAuthored === true
    ? chromePreview.maxWidth : "standard";
  const chromeWidth = chromePreview?.id === PUBLIC_SHELL_ID
    ? (publicWidth === "wide" ? "mx-auto max-w-[100rem]" : publicWidth === "full" ? "" : "mx-auto max-w-7xl")
    : chromePreview?.maxWidth === "standard" ? "mx-auto max-w-5xl" :
      chromePreview?.maxWidth === "wide" ? "mx-auto max-w-7xl" : "";
  const renderShellNodes = (nodeIds: string[]): ReactNode => {
    if (!shell) return null;
    return nodeIds.map((nodeId) => {
      const shellNode = shell.nodes[nodeId];
      if (!shellNode || (chromePreview && shellNode.kind === "mobile_menu" && (hasPreviewNavbar || chromePreview.mobileNavMode !== "drawer"))) return null;
      return renderNodeInScope(shellNode, shell.nodes);
    });
  };

  return (
    <div
      ref={captureViewport}
      data-ef-authored-scope=""
      data-ef-document={document.id}
      data-ef-shell={shell?.id}
      style={portalVars}
      className="w-full min-w-0 text-foreground"
    >
      {previewMode && simulatedNotice && (
        <div
          role="status"
          className="mx-auto my-2 flex max-w-xl items-center justify-between gap-2 rounded-lg border border-border bg-card px-3 py-2 text-xs text-zinc-200"
        >
          <span>{simulatedNotice}</span>
          <button
            type="button"
            onClick={() => setSimulatedNotice(null)}
            className="text-zinc-400 hover:text-white cursor-pointer"
          >
            Dismiss
          </button>
        </div>
      )}
      {renderShellChrome && shell && shell.headerNodeIds.length > 0 && (
        <div data-ef-shell-region="header" className={chromePreview?.stickyHeader ? "sticky top-0 z-20 bg-background" : undefined}><div className={chromeWidth || undefined}>{renderShellNodes(shell.headerNodeIds)}</div></div>
      )}
      {activeBranchRootIds.map((rootId) => {
        const rootNode = document.nodes[rootId];
        return rootNode ? renderNodeInScope(rootNode, document.nodes) : null;
      })}
      {renderShellChrome && shell && shell.footerNodeIds.length > 0 && (
        <div data-ef-shell-region="footer" className={chromeWidth || undefined}>{renderShellNodes(shell.footerNodeIds)}</div>
      )}
    </div>
  );
}
