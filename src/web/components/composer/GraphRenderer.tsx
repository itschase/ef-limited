import { Component, type ReactNode, useMemo, useState } from "react";
import { AlertTriangle } from "lucide-react";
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
  resolveSlotChildren,
} from "../../../shared/graphResolution";
import {
  buildPortalBridgeVars,
  compileNodeStyles,
  type CompiledNodeStyleResult,
} from "../../../shared/styleCompiler";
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
  breakpoint?: ViewportBreakpoint;
  records?: Array<{ id: string } & Record<string, unknown>>;
  activeRecord?: ({ id: string } & Record<string, unknown>) | null;
  previewMode?: boolean;
  selectedNodeId?: string | null;
  onSelectNode?: (nodeId: string) => void;
  simulatedNowMs?: number;
  containerWidths?: Record<string, number>;
  reducedMotion?: boolean;
  forcedColors?: boolean;
}

export function GraphRenderer({
  document,
  graph,
  shell,
  renderShellChrome = false,
  audience = "anonymous",
  runtimeState = "default",
  breakpoint = "desktop",
  records = [],
  activeRecord = null,
  previewMode = false,
  selectedNodeId = null,
  onSelectNode,
  simulatedNowMs,
  containerWidths,
  reducedMotion = false,
  forcedColors = false,
}: GraphRendererProps) {
  const [simulatedNotice, setSimulatedNotice] = useState<string | null>(null);

  const compileContext = useMemo(
    () => ({
      breakpoint,
      containerWidths,
      reducedMotion,
      forcedColors,
      tokens: graph.tokenSets,
      activeTokenSetId: graph.activeTokenSetId,
      sharedClasses: graph.sharedClasses,
      definitions: graph.definitions,
    }),
    [breakpoint, containerWidths, reducedMotion, forcedColors, graph.tokenSets, graph.activeTokenSetId, graph.sharedClasses, graph.definitions],
  );

  const compiledMap = useMemo(() => {
    const out = new Map<string, CompiledNodeStyleResult>();
    for (const node of Object.values(document.nodes)) {
      const effectiveNode = getEffectiveInstanceNode(graph, node);
      out.set(node.id, compileNodeStyles(effectiveNode, compileContext));
    }
    return out;
  }, [document.nodes, graph, compileContext]);

  const portalVars = useMemo(
    () => buildPortalBridgeVars(compileContext) as React.CSSProperties,
    [compileContext],
  );

  const scopedStyleCss = useMemo(() => {
    const lines: string[] = [];
    for (const compiled of compiledMap.values()) {
      if (compiled.scopedCssText) lines.push(compiled.scopedCssText);
    }
    return lines.join("\n");
  }, [compiledMap]);

  // Explicit empty stateBranches[] (A01/G28) stays empty without silently falling back to rootNodeIds
  const activeBranchRootIds = useMemo(() => {
    const branch = runtimeState !== "default" ? document.stateBranches?.[runtimeState] : undefined;
    return Array.isArray(branch) ? branch : document.rootNodeIds;
  }, [document.rootNodeIds, document.stateBranches, runtimeState]);

  const renderNodeInScope = (
    node: GraphNode,
    scopeNodesById: Record<string, GraphNode>,
    recordOverride?: ({ id: string } & Record<string, unknown>) | null,
    visitedDefs: Set<string> = new Set(),
  ): ReactNode => {
    const effectiveNode = getEffectiveInstanceNode(graph, node);
    const compiled =
      compiledMap.get(node.id) ?? compileNodeStyles(effectiveNode, compileContext);

    const nextVisited = new Set(visitedDefs);
    if (node.definitionRef) {
      nextVisited.add(node.definitionRef.definitionId);
      nextVisited.add(`${node.definitionRef.definitionId}@${node.definitionRef.version}`);
    }

    const ctx: SlotRenderContext = {
      graph,
      audience,
      runtimeState,
      records,
      activeRecord: recordOverride ?? activeRecord,
      previewMode,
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
          visitedDefs: nextVisited,
        });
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
          visitedDefs: nextVisited,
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
              nextVisited,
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
          compiledCss={compiled.cssDeclarations as React.CSSProperties | undefined}
        />
      </SlotErrorBoundary>
    );
  };

  const renderShellNodes = (nodeIds: string[]): ReactNode => {
    if (!shell) return null;
    return nodeIds.map((nodeId) => {
      const shellNode = shell.nodes[nodeId];
      if (!shellNode) return null;
      return renderNodeInScope(shellNode, shell.nodes);
    });
  };

  return (
    <div
      data-ef-authored-scope=""
      data-ef-document={document.id}
      data-ef-shell={shell?.id}
      style={portalVars}
      className="w-full min-w-0 text-foreground"
    >
      {scopedStyleCss ? <style>{scopedStyleCss}</style> : null}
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
        <div data-ef-shell-region="header">{renderShellNodes(shell.headerNodeIds)}</div>
      )}
      {activeBranchRootIds.map((rootId) => {
        const rootNode = document.nodes[rootId];
        return rootNode ? renderNodeInScope(rootNode, document.nodes) : null;
      })}
      {renderShellChrome && shell && shell.footerNodeIds.length > 0 && (
        <div data-ef-shell-region="footer">{renderShellNodes(shell.footerNodeIds)}</div>
      )}
    </div>
  );
}
