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
      out.set(node.id, compileNodeStyles(node, compileContext));
    }
    return out;
  }, [document.nodes, compileContext]);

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

  const activeBranchRootIds = useMemo(() => {
    if (runtimeState !== "default" && document.stateBranches?.[runtimeState]?.length) {
      return document.stateBranches[runtimeState]!;
    }
    return document.rootNodeIds;
  }, [document.rootNodeIds, document.stateBranches, runtimeState]);

  const renderNodeById = (
    nodeId: string,
    recordOverride?: ({ id: string } & Record<string, unknown>) | null,
  ): ReactNode => {
    const node = document.nodes[nodeId];
    if (!node) return null;
    const compiled = compiledMap.get(node.id);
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
      renderChildren: (parentId, slotName = "default", nextRecord) => {
        const parentNode = document.nodes[parentId];
        const override = parentNode?.slotOverrides?.[slotName];
        if (override?.mode === "blank") {
          return null;
        }
        const children = Object.values(document.nodes)
          .filter((n) => n.parentId === parentId && n.slotName === slotName)
          .sort((a, b) => a.order - b.order);

        if (children.length === 0 && override?.mode === "inherit" && parentNode?.definitionRef) {
          const def = graph.definitions[parentNode.definitionRef.definitionId];
          const defChildren = def
            ? Object.values(def.nodes).filter((dn) => dn.parentId !== null && dn.slotName === slotName)
            : [];
          return defChildren.map((dn) => (
            <SlotErrorBoundary key={dn.id} slotName={slotName}>
              <PrimitiveSlotView node={dn} ctx={ctx} />
            </SlotErrorBoundary>
          ));
        }

        return children.map((child) => (
          <SlotErrorBoundary key={child.id} slotName={slotName}>
            {renderNodeById(child.id, nextRecord ?? recordOverride)}
          </SlotErrorBoundary>
        ));
      },
    };

    return (
      <SlotErrorBoundary key={node.id} slotName={node.slotName || node.name}>
        <PrimitiveSlotView
          node={node}
          ctx={ctx}
          compiledCss={compiled?.cssDeclarations as React.CSSProperties | undefined}
        />
      </SlotErrorBoundary>
    );
  };

  return (
    <div
      data-ef-authored-scope=""
      data-ef-document={document.id}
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
      {activeBranchRootIds.map((rootId) => renderNodeById(rootId))}
    </div>
  );
}
