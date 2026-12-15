import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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
import type {
  AudienceRole,
  ErrorDocVariant,
  GraphNode,
  RouteManifestEntry,
  RuntimeViewState,
  SemanticElementKind,
  SiteGraphDocument,
  ViewportBreakpoint,
} from "../../../shared/pageGraph";
import {
  type CommandHistoryEntry,
  type CommandResult,
  executeCrossDocumentMove,
  executeDeleteNode,
  executeDetachInstance,
  executeExtractDefinition,
  executeInsertNode,
  executeMoveNode,
  executeRenameRoute,
  executeScopedFindReplace,
  executeSetSlotOverride,
  executeUnwrapNode,
  executeUpdateNode,
  executeWrapNodes,
  pasteFragmentWithRemap,
} from "../../../shared/graphCommands";
import { validateSiteGraph } from "../../../shared/pageGraphValidation";
import { buildSyntheticSandboxFixtures } from "../../../shared/syntheticFixtures";
import type { ListingItem } from "@/lib/api";
import { ResponsivePreview } from "@/components/common/ResponsivePreview";
import { GraphRenderer } from "@/components/composer/GraphRenderer";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { StudioOutlineTree } from "./StudioOutlineTree";
import { StudioInspectors } from "./StudioInspectors";
import {
  StudioCommandFinderModal,
  StudioFindReplaceModal,
  StudioRoutesAndErrorsModal,
  StudioSandboxAndRecoveryModal,
} from "./StudioModals";

function getRecoveryStorageKey(): string {
  if (typeof window !== "undefined" && window.location?.origin) {
    return `ef-studio-recovery-v2:${window.location.origin}`;
  }
  return "ef-studio-recovery-v2";
}

interface RecoveryPayload {
  documentRevision: number;
  savedAt: number;
  graph: SiteGraphDocument;
}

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

export function StudioWorkspace({
  publishedGraph,
  workingGraph,
  listings,
  dirty,
  saving,
  initialFocusHero = false,
  onChangeGraph,
  onSaveDraft,
}: {
  publishedGraph: SiteGraphDocument;
  workingGraph: SiteGraphDocument;
  listings: ListingItem[];
  dirty: boolean;
  saving: boolean;
  initialFocusHero?: boolean;
  onChangeGraph: (next: SiteGraphDocument) => void;
  onSaveDraft: (graph: SiteGraphDocument) => void;
}) {
  const [activeRouteId, setActiveRouteId] = useState<string>(() => {
    if (workingGraph.routes["route-home"]) return "route-home";
    return Object.keys(workingGraph.routes)[0] || "route-home";
  });
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(() => {
    if (initialFocusHero && workingGraph.documents["doc-home"]?.nodes["home-hero"]) {
      return "home-hero";
    }
    return null;
  });
  const [bookmarkedNodeIds, setBookmarkedNodeIds] = useState<string[]>(["home-hero"]);
  const [undoStack, setUndoStack] = useState<CommandHistoryEntry[]>([]);
  const [redoStack, setRedoStack] = useState<CommandHistoryEntry[]>([]);
  const [clipboardNodes, setClipboardNodes] = useState<GraphNode[]>([]);

  const [breakpoint, setBreakpoint] = useState<ViewportBreakpoint>("desktop");
  const [comparePane, setComparePane] = useState(false);
  const [previewAudience, setPreviewAudience] = useState<AudienceRole>("anonymous");
  const [previewState, setPreviewState] = useState<RuntimeViewState>("default");
  const [simulatedNowMs, setSimulatedNowMs] = useState<number | undefined>(undefined);
  const [sandboxRecords, setSandboxRecords] = useState<
    Array<{ id: string } & Record<string, unknown>> | null
  >(null);

  const [finderOpen, setFinderOpen] = useState(false);
  const [routesModalOpen, setRoutesModalOpen] = useState(false);
  const [findReplaceOpen, setFindReplaceOpen] = useState(false);
  const [sandboxModalOpen, setSandboxModalOpen] = useState(false);

  const preSandboxGraphRef = useRef<SiteGraphDocument | null>(null);
  const [localRecovery, setLocalRecovery] = useState<RecoveryPayload | null>(() => {
    try {
      const raw = window.localStorage.getItem(getRecoveryStorageKey());
      if (!raw) return null;
      const parsed = JSON.parse(raw) as RecoveryPayload;
      if (
        parsed &&
        parsed.graph &&
        !parsed.graph.isSyntheticSandbox &&
        typeof parsed.documentRevision === "number"
      ) {
        return parsed;
      }
    } catch {
      // Ignore storage parsing errors cleanly
    }
    return null;
  });

  // Sync route validity if graph resets or imports
  useEffect(() => {
    if (!workingGraph.routes[activeRouteId]) {
      const firstId = Object.keys(workingGraph.routes)[0];
      if (firstId) setActiveRouteId(firstId);
    }
  }, [workingGraph.routes, activeRouteId]);

  const activeRoute = workingGraph.routes[activeRouteId];
  const activeDocument = activeRoute ? workingGraph.documents[activeRoute.documentId] : undefined;
  const activePublishedDocument = activeRoute
    ? publishedGraph.documents[activeRoute.documentId]
    : undefined;
  const selectedNode =
    activeDocument && selectedNodeId ? activeDocument.nodes[selectedNodeId] : undefined;

  const liveRecords = useMemo<Array<{ id: string } & Record<string, unknown>>>(() => {
    if (workingGraph.isSyntheticSandbox && sandboxRecords) {
      return sandboxRecords;
    }
    return listings.map((item) => ({ ...item }));
  }, [workingGraph.isSyntheticSandbox, sandboxRecords, listings]);

  const validationIssues = useMemo(() => validateSiteGraph(workingGraph), [workingGraph]);
  const errorCount = validationIssues.filter((i) => i.severity === "error").length;
  const warningCount = validationIssues.filter((i) => i.severity === "warning").length;

  // Persist crash-recovery snapshot when graph changes
  const persistLocalBackup = useCallback((graph: SiteGraphDocument) => {
    if (graph.isSyntheticSandbox) return;
    try {
      const payload: RecoveryPayload = {
        documentRevision: graph.documentRevision,
        savedAt: Date.now(),
        graph,
      };
      window.localStorage.setItem(getRecoveryStorageKey(), JSON.stringify(payload));
      setLocalRecovery(payload);
    } catch {
      // Ignore quota failures silently
    }
  }, []);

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
      persistLocalBackup(result.graph);
      onChangeGraph(result.graph);
    },
    [onChangeGraph, persistLocalBackup],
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
      persistLocalBackup(afterGraph);
      onChangeGraph(afterGraph);
    },
    [workingGraph, selectedNodeId, onChangeGraph, persistLocalBackup],
  );

  const handleUndo = useCallback(() => {
    if (undoStack.length === 0) return;
    const entry = undoStack[undoStack.length - 1];
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev, entry]);
    setSelectedNodeId(entry.selectedBefore);
    persistLocalBackup(entry.beforeGraph);
    onChangeGraph(entry.beforeGraph);
  }, [undoStack, onChangeGraph, persistLocalBackup]);

  const handleRedo = useCallback(() => {
    if (redoStack.length === 0) return;
    const entry = redoStack[redoStack.length - 1];
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [...prev, entry]);
    setSelectedNodeId(entry.selectedAfter);
    persistLocalBackup(entry.afterGraph);
    onChangeGraph(entry.afterGraph);
  }, [redoStack, onChangeGraph, persistLocalBackup]);

  // Global Studio keyboard shortcuts (Cmd/Ctrl+K, Cmd/Ctrl+Z, Cmd/Ctrl+Shift+Z)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.isComposing) return;
      const mod = e.metaKey || e.ctrlKey;
      if (!mod) return;
      const target = e.target as HTMLElement | null;
      const isEditableTarget = Boolean(
        target &&
          (["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || target.isContentEditable),
      );
      if (e.key.toLowerCase() === "k") {
        e.preventDefault();
        setFinderOpen((open) => !open);
      } else if (e.key.toLowerCase() === "z" && !e.shiftKey) {
        if (isEditableTarget) return;
        e.preventDefault();
        handleUndo();
      } else if ((e.key.toLowerCase() === "z" && e.shiftKey) || e.key.toLowerCase() === "y") {
        if (isEditableTarget) return;
        e.preventDefault();
        handleRedo();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [handleUndo, handleRedo]);

  const previewWidth = breakpoint === "mobile" ? 375 : breakpoint === "tablet" ? 768 : 1280;

  return (
    <div className="ef-studio-chrome space-y-3 rounded-xl border border-border bg-[#09090B] p-3 text-[#FAFAFA]">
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
              const restored = preSandboxGraphRef.current || structuredClone(publishedGraph);
              restored.isSyntheticSandbox = false;
              preSandboxGraphRef.current = null;
              setSandboxRecords(null);
              setUndoStack([]);
              setRedoStack([]);
              onChangeGraph(restored);
              toast.info("Exited synthetic sandbox cleanly.");
            }}
          >
            Exit Sandbox &amp; Discard
          </Button>
        </div>
      )}

      {/* Top Studio Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-border bg-[#121215] px-3 py-2">
        <div className="flex flex-wrap items-center gap-1.5">
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 px-2 text-xs"
            disabled={undoStack.length === 0}
            onClick={handleUndo}
            title={undoStack.length > 0 ? `Undo: ${undoStack[undoStack.length - 1].label}` : "Nothing to undo"}
          >
            <Undo2 className="h-3.5 w-3.5" />
            <span className="hidden xl:inline max-w-[140px] truncate">
              {undoStack.length > 0 ? `Undo: ${undoStack[undoStack.length - 1].label}` : "Undo"}
            </span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 px-2 text-xs"
            disabled={redoStack.length === 0}
            onClick={handleRedo}
            title={redoStack.length > 0 ? `Redo: ${redoStack[redoStack.length - 1].label}` : "Nothing to redo"}
          >
            <Redo2 className="h-3.5 w-3.5" />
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
            onClick={() => setFinderOpen(true)}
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
            onClick={() => setRoutesModalOpen(true)}
          >
            <Globe className="h-3.5 w-3.5" />
            <span>Routes &amp; Errors</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={() => setFindReplaceOpen(true)}
          >
            <Replace className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Replace</span>
          </Button>
          <Button
            type="button"
            variant="outline"
            size="sm"
            className="h-7 px-2 text-xs"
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
          <div className="inline-flex rounded-md border border-border bg-zinc-950 p-0.5">
            {(
              [
                ["desktop", Laptop, "Desktop 1280px"],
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
                onClick={() => setBreakpoint(bp)}
                title={title}
              >
                <Icon className="h-3.5 w-3.5" />
              </Button>
            ))}
          </div>

          <Button
            type="button"
            size="sm"
            variant={comparePane ? "secondary" : "outline"}
            className="h-7 px-2 text-xs"
            onClick={() => setComparePane((prev) => !prev)}
            title="Compare published baseline against working draft"
          >
            <Columns2 className="h-3.5 w-3.5" />
            <span className="hidden md:inline">Compare</span>
          </Button>

          <Button
            type="button"
            size="sm"
            className="h-7 px-2.5 text-xs"
            disabled={saving || !dirty || Boolean(workingGraph.isSyntheticSandbox) || errorCount > 0}
            onClick={() => onSaveDraft(workingGraph)}
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? "Saving…" : dirty ? "Save Graph Draft" : "Saved"}</span>
          </Button>
        </div>
      </div>

      {/* 3-Column Studio Workspace Grid */}
      <div className="grid gap-3 lg:grid-cols-12">
        {/* Left Pane: Route & Outline Tree */}
        <div className="lg:col-span-3 lg:h-[680px]">
          <StudioOutlineTree
            graph={workingGraph}
            activeRouteId={activeRouteId}
            selectedNodeId={selectedNodeId}
            bookmarkedNodeIds={bookmarkedNodeIds}
            hasClipboard={clipboardNodes.length > 0}
            onSelectRoute={(routeId) => {
              setActiveRouteId(routeId);
              setSelectedNodeId(null);
            }}
            onSelectNode={(nodeId) => setSelectedNodeId(nodeId)}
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
            onInsertNode={(kind, targetParentId) => {
              if (!activeDocument) return;
              const defaults = defaultPropsForKind(kind);
              const nodeId = `node-${kind}-${Date.now()}`;
              applyCommand(
                executeInsertNode(workingGraph, {
                  documentId: activeDocument.id,
                  targetParentId,
                  node: {
                    id: nodeId,
                    kind,
                    name: defaults.name,
                    parentId: targetParentId,
                    slotName: targetParentId === null ? "root" : "default",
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
            onPasteFragment={(targetParentId) => {
              if (!activeDocument || clipboardNodes.length === 0) return;
              applyCommand(
                pasteFragmentWithRemap(workingGraph, {
                  targetDocumentId: activeDocument.id,
                  fragmentNodes: clipboardNodes,
                  targetParentId,
                  idPrefix: `paste-${Date.now()}`,
                }),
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
        </div>

        {/* Center Pane: Responsive Isolated Preview Stage */}
        <div className="lg:col-span-6">
          <div className="rounded-xl border border-border bg-[#121215] p-2.5">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400">
              <span>
                Previewing <strong className="font-mono text-zinc-100">{activeRoute?.path || "/"}</strong> ·{" "}
                {previewAudience} · {previewState} ({previewWidth}px)
              </span>
              {activeRoute?.initializedBlank && (
                <Badge variant="outline" className="text-[10px]">
                  Initialized Blank (Zero Resurrection)
                </Badge>
              )}
            </div>

            {activeDocument ? (
              comparePane && activePublishedDocument ? (
                <div className="grid gap-2 md:grid-cols-2">
                  <div className="h-[640px] overflow-y-auto rounded-lg border border-border bg-[#09090B] thin-scrollbar">
                    <div className="sticky top-0 z-10 border-b border-border bg-zinc-950/90 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-zinc-400">
                      Current Published
                    </div>
                    <GraphRenderer
                      document={activePublishedDocument}
                      graph={publishedGraph}
                      shell={activeRoute ? publishedGraph.shells[activeRoute.shellId] : undefined}
                      renderShellChrome
                      audience={previewAudience}
                      runtimeState={previewState}
                      breakpoint={breakpoint}
                      records={liveRecords}
                      previewMode
                      simulatedNowMs={simulatedNowMs}
                    />
                  </div>
                  <div className="h-[640px] overflow-y-auto rounded-lg border border-border bg-[#09090B] thin-scrollbar">
                    <div className="sticky top-0 z-10 border-b border-border bg-zinc-950/90 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wider text-amber-300">
                      Working Draft
                    </div>
                    <GraphRenderer
                      document={activeDocument}
                      graph={workingGraph}
                      shell={activeRoute ? workingGraph.shells[activeRoute.shellId] : undefined}
                      renderShellChrome
                      audience={previewAudience}
                      runtimeState={previewState}
                      breakpoint={breakpoint}
                      records={liveRecords}
                      previewMode
                      selectedNodeId={selectedNodeId}
                      onSelectNode={(id) => setSelectedNodeId(id)}
                      simulatedNowMs={simulatedNowMs}
                    />
                  </div>
                </div>
              ) : (
                <ResponsivePreview width={previewWidth}>
                  <div className="min-h-[640px] bg-[#09090B] text-[#FAFAFA]">
                    <GraphRenderer
                      document={activeDocument}
                      graph={workingGraph}
                      shell={activeRoute ? workingGraph.shells[activeRoute.shellId] : undefined}
                      renderShellChrome
                      audience={previewAudience}
                      runtimeState={previewState}
                      breakpoint={breakpoint}
                      records={liveRecords}
                      previewMode
                      selectedNodeId={selectedNodeId}
                      onSelectNode={(id) => setSelectedNodeId(id)}
                      simulatedNowMs={simulatedNowMs}
                    />
                  </div>
                </ResponsivePreview>
              )
            ) : (
              <div className="flex h-[480px] items-center justify-center rounded-lg border border-dashed border-border text-xs text-muted-foreground">
                Select a route on the left to preview its composed document.
              </div>
            )}
          </div>
        </div>

        {/* Right Pane: Content / Styles / Data & Role Simulator Inspectors */}
        <div className="lg:col-span-3 lg:h-[680px]">
          <StudioInspectors
            graph={workingGraph}
            document={activeDocument}
            node={selectedNode}
            breakpoint={breakpoint}
            previewAudience={previewAudience}
            previewState={previewState}
            simulatedNowMs={simulatedNowMs}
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
      </div>

      {/* Studio Dialogs */}
      <StudioCommandFinderModal
        open={finderOpen}
        onOpenChange={setFinderOpen}
        graph={workingGraph}
        onSelectRouteAndNode={(routeId, nodeId) => {
          setActiveRouteId(routeId);
          setSelectedNodeId(nodeId);
        }}
      />

      <StudioRoutesAndErrorsModal
        open={routesModalOpen}
        onOpenChange={setRoutesModalOpen}
        graph={workingGraph}
        onCreateCustomRoute={(slug, title, shellId) => {
          const cleanSlug = slug
            .toLowerCase()
            .replace(/[^a-z0-9-]+/g, "-")
            .replace(/^-|-$/g, "");
          if (!cleanSlug) {
            toast.error("Enter a valid lowercase slug.");
            return;
          }
          const routeId = `route-custom-${cleanSlug}-${Date.now()}`;
          const docId = `doc-custom-${cleanSlug}-${Date.now()}`;
          const path = `/pages/${cleanSlug}`;
          pushDirectMutation(`Create route ${path}`, routeId, (next) => {
            next.documents[docId] = {
              id: docId,
              routeId,
              rootNodeIds: [`${docId}-heading`],
              nodes: {
                [`${docId}-heading`]: {
                  id: `${docId}-heading`,
                  kind: "heading",
                  headingLevel: 1,
                  name: title,
                  parentId: null,
                  slotName: "root",
                  order: 0,
                  disposition: "authored",
                  props: { text: title },
                  originTag: "authored",
                },
              },
              salvagedNodes: {},
            };
            next.routes[routeId] = {
              id: routeId,
              slug: cleanSlug,
              path,
              aliases: [],
              locale: "en-US",
              folderId: "folder-public",
              order: Object.keys(next.routes).length,
              shellId,
              documentId: docId,
              title: `${title} | Everfall Limited Watcher`,
              description: title,
              robots: "index,follow",
              canonicalMode: "self",
              minAudience: "anonymous",
              enabled: true,
            };
          });
          setActiveRouteId(routeId);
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
        onUpdateErrorVariant={(kind, patch: Partial<ErrorDocVariant>) => {
          pushDirectMutation(`Edit HTTP ${kind} error shell`, "errorVariants", (next) => {
            next.errorVariants[kind] = { ...next.errorVariants[kind], ...patch };
          });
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
        localBackupRevision={localRecovery?.documentRevision ?? null}
        localBackupSavedAt={localRecovery?.savedAt ?? null}
        onLoadSyntheticFixture={(fixtureId) => {
          const fixtures = buildSyntheticSandboxFixtures();
          const fx = fixtures[fixtureId];
          if (!fx) return;
          if (!workingGraph.isSyntheticSandbox) {
            preSandboxGraphRef.current = structuredClone(workingGraph);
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
          onChangeGraph(structuredClone(localRecovery.graph));
          toast.success(`Recovered local draft snapshot r${localRecovery.documentRevision}.`);
        }}
        onDiscardLocalBackup={() => {
          try {
            window.localStorage.removeItem(getRecoveryStorageKey());
          } catch {
            // ignore
          }
          setLocalRecovery(null);
          toast.info("Cleared local crash-recovery backup.");
        }}
      />
    </div>
  );
}
