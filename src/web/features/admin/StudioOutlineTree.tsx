import { useEffect, useId, useRef, useState } from "react";
import { studioInsertScope, studioInsertScopeDescription } from "@/studioInsertCatalog";
import {
  ArrowDown,
  ArrowUp,
  Bookmark,
  Boxes,
  ClipboardCopy,
  ClipboardPaste,
  ChevronDown,
  ChevronRight,
  CornerDownRight,
  FolderTree,
  Lock,
  MessageSquare,
  Plus,
  RotateCcw,
  Scissors,
  Search,
  Trash2,
  Unlock,
  Unlink,
} from "lucide-react";
import { getStateOnlyRootState } from "../../../shared/pageGraph";
import type {
  GraphNode,
  PageGraphDocument,
  RouteManifestEntry,
  RuntimeViewState,
  SemanticElementKind,
  SiteGraphDocument,
} from "../../../shared/pageGraph";
import { HOME_RELEASE_BADGE_NODE, HOME_RELEASE_BADGE_SLOTS, HOME_RELEASE_DOCUMENT, HOME_RELEASE_TEMPLATE,
  getHomeReleaseCardTemplate, homeReleaseBadgeSlotForPlacement, homeReleaseBadgeSlotLabel, isCanonicalHomeReleaseBadge } from "../../../shared/homeReleasePresentation";
import { HOME_MONITORING_CODEC, HOME_MONITORING_DOC, HOME_MONITORING_NODE, isHomeMonitoringCard } from "../../../shared/homeMonitoringNodes";
import { monitoringPlacements } from "../../../shared/nativeMonitoring";
import { validatePlacement } from "../../../shared/pageGraphValidation";
import { resolveComponentDefinition } from "../../../shared/graphResolution";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";

const INSERTABLE_PRIMITIVES: Array<{ kind: SemanticElementKind; label: string; category: string }> = [
  { kind: "section", label: "Section Band", category: "Layout" },
  { kind: "container", label: "Container", category: "Layout" },
  { kind: "stack", label: "Vertical Stack", category: "Layout" },
  { kind: "grid", label: "Responsive Grid", category: "Layout" },
  { kind: "divider", label: "Divider", category: "Layout" },
  { kind: "heading", label: "Heading", category: "Text" },
  { kind: "text", label: "Body Text", category: "Text" },
  { kind: "rich_article", label: "Rich Article", category: "Text" },
  { kind: "disclosure", label: "Disclosure", category: "Interactive" },
  { kind: "tabs", label: "Tabs", category: "Interactive" },
  { kind: "button", label: "Action Button", category: "Interactive" },
  { kind: "link", label: "Navigation Link", category: "Interactive" },
  { kind: "badge", label: "Badge", category: "Text" },
  { kind: "metadata_pair", label: "Metadata", category: "Data" },
  { kind: "image", label: "Image Slot", category: "Media" },
  { kind: "collection", label: "Bound Collection", category: "Data" },
  { kind: "field_binding", label: "Field Binding", category: "Data" },
  { kind: "timeline", label: "Release Timeline", category: "Data" },
  { kind: "state_panel", label: "State Panel", category: "Data" },
];

// Only offer destinations actually consumed by PrimitiveSlotView.
function slotsFor(graph: SiteGraphDocument, node: GraphNode): string[] {
  if (node.definitionRef) {
    const { definition, revisionMismatch } = resolveComponentDefinition(graph, node.definitionRef);
    if (revisionMismatch || !definition) return [];
    if (definition.slots.length) return definition.slots.map((slot) => slot.name);
  }
  switch (node.kind) {
    case "collection": return ["itemTemplate"];
    case "widget_preview": return node.props.featuresExamplesImported === true ? ["default"] : [];
    case "release_card": return ["media", "badge", "default", "metadata", "actions"];
    case "data_table":
    case "vehicle_detail": return ["default", "metadata"];
    case "creator_contact": return ["avatar", "links"];
    case "hero_recipe": return ["actions"];
    default:
      return [
        "section", "container", "stack", "cluster", "grid", "column", "grid_item",
        "overlay", "sticky", "rich_article", "quote", "carousel_slide", "button_group",
        "disclosure", "dialog", "lightbox", "popover", "menu", "pagination", "form",
        "fieldset", "record_scope", "conditional_group", "state_panel", "setup_panel",
        "component_instance",
      ].includes(node.kind) ? ["default"] : [];
  }
}

const monitoringSlotLabels: Record<string, string> = {
  telemetry: "Monitoring section", beforeListings: "Before recent releases", afterListings: "After recent releases", end: "End of page",
};

type MoveSource = "tap" | "keyboard" | "drag";

export function StudioOutlineTree({
  graph,
  activeRouteId,
  previewState = "default",
  selectedNodeId,
  bookmarkedNodeIds,
  hasClipboard,
  onSelectRoute,
  onSelectNode,
  onToggleBookmark,
  onMoveNode,
  onToggleLock,
  onInsertNode,
  onInsertDefinition,
  onDeleteNode,
  onWrapNode,
  onUnwrapNode,
  onExtractDefinition,
  onDetachInstance,
  onCopyFragment,
  onPasteFragment,
  onDuplicateNode,
  onRestoreSalvaged,
  onCrossDocMove,
}: {
  graph: SiteGraphDocument;
  activeRouteId: string;
  previewState?: RuntimeViewState;
  selectedNodeId: string | null;
  bookmarkedNodeIds: string[];
  hasClipboard: boolean;
  onSelectRoute: (routeId: string) => void;
  onSelectNode: (nodeId: string) => void;
  onToggleBookmark: (nodeId: string) => void;
  onMoveNode: (
    nodeId: string,
    targetParentId: string | null,
    targetSlotName: string,
    targetIndex: number,
    inputSource: MoveSource,
  ) => void;
  onToggleLock: (nodeId: string) => void;
  onInsertNode: (kind: SemanticElementKind, targetParentId: string | null, slotName: string) => void;
  onInsertDefinition: (definitionId: string, targetParentId: string | null, slotName: string) => void;
  onDeleteNode: (nodeId: string, salvageChildren: boolean) => void;
  onWrapNode: (nodeId: string) => void;
  onUnwrapNode: (nodeId: string) => void;
  onExtractDefinition: (nodeId: string) => void;
  onDetachInstance: (nodeId: string) => void;
  onCopyFragment: (nodeId: string) => void;
  onPasteFragment: (selected: Pick<GraphNode, "id" | "parentId" | "slotName">) => void;
  onDuplicateNode?: (nodeId: string) => void;
  onRestoreSalvaged: (salvagedId: string) => void;
  onCrossDocMove: (nodeId: string, targetDocumentId: string) => void;
}) {
  const treeRef = useRef<HTMLDivElement | null>(null);
  const treeGroupPrefix = useId();
  const [filterText, setFilterText] = useState("");
  const [collapsed, setCollapsed] = useState<Record<string, boolean>>({});
  const [focused, setFocused] = useState<{ route: string; id: string } | null>(null);
  const filterRef = useRef<HTMLInputElement | null>(null);
  const treeHadFocus = useRef(false);
  const [insertKind, setInsertKind] = useState<SemanticElementKind>("section");
  const [moveTargetParent, setMoveTargetParent] = useState<string>("__root__");
  const [moveTargetSlot, setMoveTargetSlot] = useState("");
  const [insertSlot, setInsertSlot] = useState("");
  const [insertDefinitionId, setInsertDefinitionId] = useState("");
  const [notice, setNotice] = useState("");
  const dragging = useRef<{ id: string; revision: number; documentId: string } | null>(null);
  const [draggingId, setDraggingId] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState<{ nodeId: string; position: "before" | "inside" | "after" } | null>(null);

  useEffect(() => {
    const tree = treeRef.current;
    const view = tree?.ownerDocument.defaultView;
    if (!draggingId || !tree || !view) return;

    let velocity = 0;
    let frame = 0;
    let previousTime = 0;
    const stop = () => {
      velocity = 0;
      if (frame) view.cancelAnimationFrame(frame);
      frame = 0;
      previousTime = 0;
    };
    const tick = (time: number) => {
      const delta = Math.min(32, previousTime ? time - previousTime : 16);
      previousTime = time;
      const before = tree.scrollTop;
      tree.scrollTop += velocity * delta;
      if (tree.scrollTop === before) {
        stop();
        return;
      }
      frame = view.requestAnimationFrame(tick);
    };
    const update = (event: DragEvent) => {
      if (!dragging.current || !(event.target instanceof Node) || !tree.contains(event.target)) {
        stop();
        return;
      }
      const rect = tree.getBoundingClientRect();
      const top = Math.max(0, rect.top);
      const bottom = Math.min(view.innerHeight, rect.bottom);
      const edge = Math.min(52, (bottom - top) / 4);
      const y = event.clientY;
      if (edge <= 0 || y < top || y >= bottom || event.clientX < rect.left || event.clientX >= rect.right) {
        stop();
        return;
      }
      const fraction = y < top + edge ? (y - top - edge) / edge
        : y > bottom - edge ? (y - bottom + edge) / edge : 0;
      if (!fraction || tree.scrollHeight <= tree.clientHeight) {
        stop();
        return;
      }
      velocity = Math.sign(fraction) * (0.08 + 0.72 * fraction ** 2);
      if (!frame) frame = view.requestAnimationFrame(tick);
    };

    // Observe the drag without claiming any drop targets.
    view.addEventListener("dragover", update, true);
    view.addEventListener("drop", stop, true);
    view.addEventListener("dragend", stop, true);
    view.addEventListener("blur", stop);
    const leaveTree = (event: DragEvent) => {
      if (!(event.relatedTarget instanceof Node) || !tree.contains(event.relatedTarget)) stop();
    };
    tree.addEventListener("dragleave", leaveTree);
    return () => {
      stop();
      view.removeEventListener("dragover", update, true);
      view.removeEventListener("drop", stop, true);
      view.removeEventListener("dragend", stop, true);
      view.removeEventListener("blur", stop);
      tree.removeEventListener("dragleave", leaveTree);
    };
  }, [draggingId, activeRouteId]);
  const [crossDocTarget, setCrossDocTarget] = useState<string>("");

  const activeRoute: RouteManifestEntry | undefined = graph.routes[activeRouteId];
  const doc: PageGraphDocument | undefined = activeRoute
    ? graph.documents[activeRoute.documentId]
    : undefined;

  const sortedRoutes = Object.values(graph.routes).sort((a, b) => a.order - b.order);
  const query = filterText.trim().toLowerCase();

  const selectedNode = doc && selectedNodeId ? doc.nodes[selectedNodeId] : undefined;
  const stateRoots = previewState === "default" ? [] : (doc?.stateBranches?.[previewState] ?? [])
    .filter(id => doc?.nodes[id] && getStateOnlyRootState(doc.nodes[id]) === previewState);
  const selectedStateRoot = selectedNode ? getStateOnlyRootState(selectedNode) : null;
  const renderStateOutline = (ids: string[], visited = new Set<string>()) => {
    if (!doc || !ids.length) return null;
    return (
      <ul className="space-y-1 pl-2">
        {ids.filter(id => !visited.has(id)).map(id => {
          const node = doc.nodes[id];
          if (!node) return null;
          const next = new Set(visited).add(id);
          const children = Object.values(doc.nodes)
            .filter(child => child.parentId === id)
            .sort((a, b) => a.order - b.order).map(child => child.id);
          return (
            <li key={id}>
              <button
                type="button"
                aria-pressed={selectedNodeId === id}
                className="w-full rounded border border-transparent px-2 py-1 text-left text-xs hover:border-border aria-pressed:border-border"
                onClick={() => onSelectNode(id)}
              >
                {node.name || id}
                <span className="ml-1 text-muted-foreground">{node.kind}</span>
              </button>
              {renderStateOutline(children, next)}
            </li>
          );
        })}
      </ul>
    );
  };
  const nodes = Object.values(doc?.nodes ?? {});
  const containersList = nodes.filter((node) => slotsFor(graph, node).length > 0);
  const insertSlots = selectedNode ? slotsFor(graph, selectedNode) : [];
  const addSlot = insertSlots.includes(insertSlot) ? insertSlot : insertSlots[0] ?? "root";
  const accepted = selectedNode?.definitionRef
    ? resolveComponentDefinition(graph, selectedNode.definitionRef).definition?.slots
        .find((slot) => slot.name === addSlot)?.allowedKinds
    : undefined;
  const insertScope = studioInsertScope(activeRoute, graph.isSyntheticSandbox);
  const insertScopeId = useId();
  const options = INSERTABLE_PRIMITIVES.filter((item) =>
    (item.kind !== "divider" || (doc && insertScope === "custom-visitor")) &&
    (!accepted?.length || accepted.includes(item.kind)));
  const addKind = options.find((item) => item.kind === insertKind)?.kind ?? options[0]?.kind;
  const nativeBadgeSelection = doc?.id === HOME_RELEASE_DOCUMENT && isCanonicalHomeReleaseBadge(selectedNode);
  const nativeBadgeParent = nativeBadgeSelection ? getHomeReleaseCardTemplate(graph) : undefined;
  const monitoringAnchor = doc?.id === HOME_MONITORING_DOC ? doc.nodes[HOME_MONITORING_NODE] : undefined;
  const nativeMonitoringParent = monitoringAnchor?.props[HOME_MONITORING_CODEC] === 1 &&
    selectedNode && isHomeMonitoringCard(selectedNode) ? monitoringAnchor : undefined;
  const nativeMoveParent = nativeBadgeParent ?? nativeMonitoringParent;
  const nativeMoveHelp = nativeBadgeParent ? "studio-home-badge" : "studio-home-monitoring";
  const moveContainer = nativeMoveParent?.id ?? moveTargetParent;
  const moveParent = doc?.nodes[moveContainer];
  const moveSlots: readonly string[] = nativeBadgeParent ? HOME_RELEASE_BADGE_SLOTS
    : nativeMonitoringParent ? monitoringPlacements : moveParent ? slotsFor(graph, moveParent) : [];
  const slotLabel = (slot: string) => nativeBadgeParent ? homeReleaseBadgeSlotLabel(slot)
    : nativeMonitoringParent ? monitoringSlotLabels[slot] ?? slot : slot;
  const priorNativeSlot = nativeBadgeParent && selectedNode?.slotName === "badge"
    ? homeReleaseBadgeSlotForPlacement(nativeBadgeParent.props.homeReleaseBadgePlacement ?? "media") : selectedNode?.slotName;
  const moveSlot = moveSlots.includes(moveTargetSlot) ? moveTargetSlot
    : nativeMoveParent && priorNativeSlot && moveSlots.includes(priorNativeSlot) ? priorNativeSlot : moveSlots[0] ?? "root";
  function nativeMoveBlockReason(node: GraphNode, parentId: string | null, slot: string) {
    if (!doc || !((doc.id === HOME_RELEASE_DOCUMENT && node.id === HOME_RELEASE_BADGE_NODE) ||
      (doc.id === HOME_MONITORING_DOC && isHomeMonitoringCard(node)))) return undefined;
    const result = validatePlacement({ graph, documentId: doc.id, targetParentId: parentId, targetSlotName: slot,
      incomingRootNodes: [node], ignoreExistingNodeIds: [node.id] });
    return result.valid ? "" : result.error ?? "This element cannot move there.";
  }
  const moveBlockReason = selectedNode ? nativeMoveBlockReason(selectedNode, moveParent?.id ?? null, moveSlot) : undefined;

  function blocked(parent: GraphNode | undefined, slot: string) {
    if (!parent) return slot !== "root" ? "Choose an available container." : "";
    if (parent.locked) return parent.lockReason || "Destination is locked.";
    if (!slotsFor(graph, parent).includes(slot)) return "This slot is unavailable.";
    const mode = parent.slotOverrides?.[slot]?.mode;
    return mode === "blank" || mode === "inherit"
      ? "Set the destination slot to Replace before adding local children."
      : "";
  }

  const reusableDefinitions = Object.values(graph.definitions)
    .filter((definition) => !definition.lockedByPolicy && definition.rootNodeIds.length === 1 && Boolean(definition.nodes[definition.rootNodeIds[0]]))
    .sort((first, second) => first.name.localeCompare(second.name) || first.id.localeCompare(second.id));
  const insertDefinition = reusableDefinitions.find((definition) => definition.id === insertDefinitionId);
  const reusableTarget = addSlot === "root" ? undefined : selectedNode;
  const reusableKind = insertDefinition?.nodes[insertDefinition.rootNodeIds[0]]?.kind;
  const reusableBlockReason = blocked(reusableTarget, addSlot) || (reusableKind && accepted?.length && !accepted.includes(reusableKind)
    ? "This slot does not accept the selected component type." : "");

  function focusRow(id: string) {
    requestAnimationFrame(() => {
      treeRef.current?.querySelector<HTMLElement>('[data-tree-node-id="' + CSS.escape(id) + '"]')?.focus();
    });
  }

  function move(id: string, parentId: string | null, slot: string, index: number, source: MoveSource) {
    const node = doc?.nodes[id];
    const parent = parentId ? doc?.nodes[parentId] : undefined;
    const reason = node?.locked ? node.lockReason || "Element is locked." : node
      ? nativeMoveBlockReason(node, parentId, slot) ?? blocked(parent, slot) : undefined;
    if (!node || reason) {
      setNotice(reason || "Element is no longer available.");
      return;
    }
    setNotice("");
    onMoveNode(id, parentId, slot, index, source);
    focusRow(id);
  }

  function drop(parentId: string | null, slot: string, index: number) {
    const source = dragging.current;
    dragging.current = null;
    setDraggingId(null);
    if (!source || source.documentId !== doc?.id || source.revision !== graph.documentRevision) {
      setNotice("The document changed. Drag the element again.");
      return;
    }
    move(source.id, parentId, slot, index, "drag");
  }

  const matches = (node: GraphNode) => !query ||
    [node.name, node.kind, node.id, node.slotName].some((value) => value.toLowerCase().includes(query));
  const isCollapsed = (id: string) => !query && collapsed[activeRouteId + ":" + id] === true;
  const childrenOf = (parentId: string | null, slotName: string) => nodes
    .filter(n => n.parentId === parentId && n.slotName === slotName)
    .sort((a, b) => a.order - b.order);
  const visibleIds: string[] = [];
  const collect = (parentId: string | null, slot: string, seen = new Set<string>()) => {
    for (const node of childrenOf(parentId, slot)) {
      if (seen.has(node.id)) continue;
      seen.add(node.id);
      if (matches(node)) visibleIds.push(node.id);
      if (!isCollapsed(node.id)) {
        for (const group of new Set(nodes.filter(child => child.parentId === node.id).map(child => child.slotName)))
          collect(node.id, group, seen);
      }
    }
  };
  collect(null, "root");
  const closestVisible = (id: string | null | undefined) => {
    const seen = new Set<string>();
    for (let current = id; current && !seen.has(current); current = doc?.nodes[current]?.parentId) {
      if (visibleIds.includes(current)) return current;
      seen.add(current);
    }
  };
  const tabbableId = closestVisible(focused?.route === activeRouteId ? focused.id : null)
    ?? closestVisible(selectedNode?.id) ?? visibleIds[0];
  const focusTreeItem = (id: string | undefined) => {
    if (!id) return;
    Array.from(treeRef.current?.querySelectorAll<HTMLElement>('[role="treeitem"]') ?? [])
      .find(item => item.dataset.treeNodeId === id)?.focus();
  };

  useEffect(() => {
    const root = treeRef.current;
    if (!root || !treeHadFocus.current) return;
    const owner = root.ownerDocument;
    // Recover only if a focused row was removed. Never pull focus from a
    // filter input, picker, or editor control that still owns it.
    if (owner.activeElement === owner.body) {
      if (tabbableId) focusTreeItem(tabbableId);
      else filterRef.current?.focus();
    }
  }, [tabbableId, doc, activeRouteId]);

  const focusAdjacentTreeItem = (currentEl: HTMLElement, delta: number | "first" | "last") => {
    const root = treeRef.current;
    if (!root) return;
    const items = Array.from(root.querySelectorAll<HTMLElement>('[role="treeitem"]'));
    if (items.length === 0) return;
    let nextIdx = 0;
    if (delta === "first") {
      nextIdx = 0;
    } else if (delta === "last") {
      nextIdx = items.length - 1;
    } else {
      const curIdx = items.indexOf(currentEl);
      nextIdx = Math.max(0, Math.min(items.length - 1, curIdx + delta));
    }
    const target = items[nextIdx];
    target?.focus();

  };

  const renderTreeNodes = (parentId: string | null, slotName: string, depth: number) => {
    if (!doc) return null;
    const children = childrenOf(parentId, slotName);

    return children.map((node, idx) => {
      const matchesFilter = matches(node);
      const isSelected = selectedNodeId === node.id;
      const isBookmarked = bookmarkedNodeIds.includes(node.id);
      const unresolvedNotes = (node.localNotes || []).filter((n) => !n.resolved).length;
      const subNodes = nodes.filter((c) => c.parentId === node.id);
      const expanded = subNodes.length > 0 && !isCollapsed(node.id);
      const childGroupId = treeGroupPrefix + "-children-" + encodeURIComponent(node.id);
      const toggleExpanded = () => setCollapsed(current => ({
        ...current, [activeRouteId + ":" + node.id]: expanded,
      }));

      return (
        <div key={node.id} className="space-y-0.5">
          {matchesFilter && (
            <div
              role="treeitem"
              data-tree-node-id={node.id}
              aria-selected={isSelected}
              aria-expanded={!query && subNodes.length > 0 ? expanded : undefined}
              aria-owns={!query && expanded ? childGroupId : undefined}
              onFocus={(e) => {
                if (e.target === e.currentTarget) setFocused({ route: activeRouteId, id: node.id });
              }}
              aria-level={query ? 1 : depth + 1}
              aria-label={[node.name, node.kind, node.slotName, node.locked && "locked"].filter(Boolean).join(", ")}
              tabIndex={node.id === tabbableId ? 0 : -1}
              draggable={!node.locked}
              onDragStart={(e) => {
                dragging.current = { id: node.id, revision: graph.documentRevision, documentId: doc.id };
                e.dataTransfer.effectAllowed = "move";
                e.dataTransfer.setData("application/x-ef-outline", node.id);
                setDraggingId(node.id);
                if ((doc.id === HOME_RELEASE_DOCUMENT && node.id === HOME_RELEASE_BADGE_NODE) ||
                  (doc.id === HOME_MONITORING_DOC && isHomeMonitoringCard(node))) onSelectNode(node.id);
              }}
              onDragEnd={() => {
                dragging.current = null;
                setDraggingId(null);
                setDragOver(null);
              }}
              onDragOver={(e) => {
                if (!dragging.current || dragging.current.id === node.id) return;
                e.preventDefault();
                const rect = e.currentTarget.getBoundingClientRect();
                const ratio = rect.height > 0 ? (e.clientY - rect.top) / rect.height : 0.5;
                const acceptsChildren = !node.locked && slotsFor(graph, node).length > 0;
                const position: "before" | "inside" | "after" = acceptsChildren
                  ? (ratio < 0.28 ? "before" : ratio > 0.72 ? "after" : "inside")
                  : (ratio >= 0.5 ? "after" : "before");
                if (dragOver?.nodeId !== node.id || dragOver.position !== position) {
                  setDragOver({ nodeId: node.id, position });
                }
              }}
              onDragLeave={() => {
                if (dragOver?.nodeId === node.id) setDragOver(null);
              }}
              onDrop={(e) => {
                if (!dragging.current || dragging.current.id === node.id) return;
                e.preventDefault();
                const rect = e.currentTarget.getBoundingClientRect();
                const ratio = rect.height > 0 ? (e.clientY - rect.top) / rect.height : 0.5;
                const targetSlots = !node.locked ? slotsFor(graph, node) : [];
                const inside = targetSlots.length > 0 && ratio >= 0.28 && ratio <= 0.72;
                setDragOver(null);
                if (inside) {
                  drop(node.id, targetSlots[0], 0);
                  return;
                }
                const after = ratio >= 0.5;
                const origin = children.findIndex((child) => child.id === dragging.current?.id);
                drop(parentId, slotName, idx + Number(after) - Number(origin >= 0 && origin < idx));
              }}
              onClick={() => onSelectNode(node.id)}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget || e.nativeEvent.isComposing) return;
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectNode(node.id);
                } else if (!e.altKey && !e.ctrlKey && !e.metaKey && !e.shiftKey && !query &&
                  (e.key === "ArrowRight" || e.key === "ArrowLeft")) {
                  e.preventDefault();
                  if (e.key === "ArrowRight") {
                    if (subNodes.length && !expanded) toggleExpanded();
                    else if (expanded) focusTreeItem(childrenOf(node.id, subNodes[0].slotName)[0]?.id);
                  } else if (expanded) toggleExpanded();
                  else focusTreeItem(parentId ?? undefined);
                } else if (e.altKey && e.key === "ArrowUp" && idx > 0) {
                  e.preventDefault();
                  move(node.id, parentId, slotName, idx - 1, "keyboard");
                } else if (e.altKey && e.key === "ArrowDown" && idx < children.length - 1) {
                  e.preventDefault();
                  move(node.id, parentId, slotName, idx + 1, "keyboard");
                } else if (!e.altKey && e.key === "ArrowUp") {
                  e.preventDefault();
                  focusAdjacentTreeItem(e.currentTarget, -1);
                } else if (!e.altKey && e.key === "ArrowDown") {
                  e.preventDefault();
                  focusAdjacentTreeItem(e.currentTarget, 1);
                } else if (e.key === "Home") {
                  e.preventDefault();
                  focusAdjacentTreeItem(e.currentTarget, "first");
                } else if (e.key === "End") {
                  e.preventDefault();
                  focusAdjacentTreeItem(e.currentTarget, "last");
                }
              }}
              style={{ paddingLeft: `${8 + depth * 12}px` }}
              className={cn(
                "group flex items-center justify-between gap-1.5 rounded-md border px-2 py-1.5 text-xs cursor-pointer transition focus-visible:ring-2 focus-visible:ring-ring",
                isSelected
                  ? "border-zinc-400 bg-zinc-800 text-white"
                  : "border-transparent bg-transparent text-zinc-300 hover:border-border hover:bg-zinc-900/70",
                dragOver?.nodeId === node.id && dragOver.position === "before" && "border-t-2 border-t-zinc-100",
                dragOver?.nodeId === node.id && dragOver.position === "after" && "border-b-2 border-b-zinc-100",
                dragOver?.nodeId === node.id && dragOver.position === "inside" && "ring-1 ring-inset ring-zinc-200 bg-zinc-800/70",
              )}
            >
              <div className="flex min-w-0 items-center gap-1.5">
                {!query && subNodes.length > 0 && (
                  <button type="button" tabIndex={-1}
                    aria-label={expanded ? "Collapse " + node.name : "Expand " + node.name}
                    className="inline-flex min-h-6 min-w-6 shrink-0 items-center justify-center rounded p-1 hover:bg-zinc-700 focus-visible:ring-2 focus-visible:ring-ring"
                    onClick={event => { event.stopPropagation(); focusTreeItem(node.id); toggleExpanded(); }}>
                    {expanded ? <ChevronDown className="h-3 w-3" aria-hidden /> : <ChevronRight className="h-3 w-3" aria-hidden />}
                  </button>
                )}
                {depth > 0 && <CornerDownRight className="h-3 w-3 shrink-0 text-zinc-500" aria-hidden="true" />}
                {depth > 0 && slotName !== "default" && (
                  <span className="text-[10px] text-zinc-400">{slotName}</span>
                )}
                <span className="truncate font-medium">{node.name}</span>
                <Badge variant="outline" className="px-1 py-0 text-[9px] font-mono text-zinc-400">
                  {node.kind}
                </Badge>
                {node.locked && <Lock className="h-3 w-3 shrink-0 text-amber-400" aria-hidden="true" />}
                {node.definitionRef && <Boxes className="h-3 w-3 shrink-0 text-sky-400" aria-hidden="true" />}
                {unresolvedNotes > 0 && (
                  <span className="inline-flex items-center gap-0.5 rounded bg-zinc-800 px-1 text-[9px] text-zinc-300">
                    <MessageSquare className="h-2.5 w-2.5" aria-hidden="true" />
                    {unresolvedNotes}
                  </span>
                )}
              </div>

              <div className="flex shrink-0 items-center gap-0.5 opacity-80 group-hover:opacity-100">
                <button
                  type="button"
                  title="Move up (Alt+Up)"
                  disabled={idx === 0 || Boolean(node.locked)}
                  onClick={(e) => {
                    e.stopPropagation();
                    move(node.id, parentId, slotName, idx - 1, "tap");
                  }}
                  className="rounded p-1.5 hover:bg-zinc-700 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowUp className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  title="Move down (Alt+Down)"
                  disabled={idx === children.length - 1 || Boolean(node.locked)}
                  onClick={(e) => {
                    e.stopPropagation();
                    move(node.id, parentId, slotName, idx + 1, "tap");
                  }}
                  className="rounded p-1.5 hover:bg-zinc-700 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowDown className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  title={isBookmarked ? "Remove bookmark" : "Bookmark node"}
                  onClick={(e) => {
                    e.stopPropagation();
                    onToggleBookmark(node.id);
                  }}
                  className={cn(
                    "rounded p-1.5 hover:bg-zinc-700 cursor-pointer",
                    isBookmarked && "text-amber-400",
                  )}
                >
                  <Bookmark className="h-3 w-3" />
                </button>
              </div>
            </div>
          )}

          {expanded && (
            <div id={query ? undefined : childGroupId} role={query ? undefined : "group"}>
              {Array.from(new Set(subNodes.map((s) => s.slotName))).map((subSlot) => (
                <div key={`${node.id}-${subSlot}`}>{renderTreeNodes(node.id, subSlot, depth + 1)}</div>
              ))}
            </div>
          )}
        </div>
      );
    });
  };

  const salvagedList = doc ? Object.values(doc.salvagedNodes || {}) : [];

  return (
    <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3">
      {/* Route Selector */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2 text-xs font-semibold text-zinc-200">
          <span className="flex items-center gap-1.5">
            <FolderTree className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
            Route &amp; Document
          </span>
          {activeRoute?.isSyntheticFixture && (
            <Badge variant="warning" className="text-[9px]">Synthetic Fixture</Badge>
          )}
        </div>
        <Select value={activeRouteId} onValueChange={onSelectRoute}>
          <SelectTrigger aria-label="Route and document" className="h-8 text-xs">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {sortedRoutes.map((route) => (
              <SelectItem key={route.id} value={route.id}>
                {route.path} — {route.title.split("|")[0].trim()}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      {/* Bookmarks Quick Jump */}
      {bookmarkedNodeIds.length > 0 && doc && (
        <div className="flex flex-wrap gap-1">
          {bookmarkedNodeIds.map((id) =>
            doc.nodes[id] ? (
              <button
                key={id}
                type="button"
                onClick={() => onSelectNode(id)}
                className="inline-flex items-center gap-1 rounded border border-border bg-zinc-950 px-1.5 py-0.5 text-[10px] text-zinc-300 hover:bg-zinc-800 cursor-pointer"
              >
                <Bookmark className="h-2.5 w-2.5 text-amber-400" aria-hidden="true" />
                {doc.nodes[id].name.slice(0, 16)}
              </button>
            ) : null,
          )}
        </div>
      )}

      {/* Search + Insert */}
      <div className="space-y-2 border-y border-border py-2.5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-2 top-2 h-3.5 w-3.5 text-zinc-500" aria-hidden="true" />
          <Input
            ref={filterRef}
            aria-label="Filter outline nodes"
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filter outline nodes…"
            className="h-7 pl-7 text-xs"
          />
        </div>
        <div className="flex items-center gap-1.5">
          <Select value={addKind ?? ""} onValueChange={(v) => setInsertKind(v as SemanticElementKind)}>
            <SelectTrigger aria-label="Element to insert" aria-describedby={insertScopeId} className="h-7 flex-1 text-[11px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {options.map((item) => (
                <SelectItem key={item.kind} value={item.kind}>
                  {item.category}: {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            type="button"
            size="sm"
            variant="secondary"
            className="h-7 px-2 text-xs"
            disabled={!addKind || Boolean(blocked(addSlot === "root" ? undefined : selectedNode, addSlot))}
            onClick={() => addKind && onInsertNode(addKind, addSlot === "root" ? null : selectedNode!.id, addSlot)}
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </Button>
        </div>
      </div>

      <p id={insertScopeId} className="text-xs text-muted-foreground">{studioInsertScopeDescription[insertScope]}</p>

      {reusableDefinitions.length > 0 && (
        <div className="space-y-1 border-b border-border pb-2.5">
          <div className="flex items-center gap-1.5">
            <Select value={insertDefinition?.id ?? ""} onValueChange={setInsertDefinitionId}>
              <SelectTrigger aria-label="Reusable component" aria-describedby="studio-reusable-destination" className="h-7 flex-1 text-[11px]">
                <SelectValue placeholder="Choose reusable component" />
              </SelectTrigger>
              <SelectContent>
                {reusableDefinitions.map((definition) => (
                  <SelectItem key={definition.id} value={definition.id}>
                    {definition.name} · v{definition.version}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button type="button" size="sm" variant="outline"
              className="h-7 px-2 text-[10px]"
              disabled={!insertDefinition || !doc || Boolean(reusableBlockReason)}
              onClick={() => {
                if (insertDefinition && !reusableBlockReason) onInsertDefinition(insertDefinition.id, reusableTarget?.id ?? null, addSlot);
              }}
            >
              Insert linked
            </Button>
          </div>
          <p id="studio-reusable-destination" className="text-[10px] text-muted-foreground">
            {reusableBlockReason || (reusableTarget ? "Destination: " + reusableTarget.name + " / " + addSlot : "Destination: document root.")}
          </p>
        </div>
      )}

      {insertSlots.length > 0 && (
        <div className="space-y-1 text-xs">
          <Select value={addSlot} onValueChange={setInsertSlot}>
            <SelectTrigger aria-label="Insert target slot" className="h-8 text-xs">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {insertSlots.map((slot) => (
                <SelectItem key={slot} value={slot}>{selectedNode?.name} / {slot}</SelectItem>
              ))}
            </SelectContent>
          </Select>
          {!addKind && <p>No compatible elements in this palette.</p>}
          {blocked(selectedNode, addSlot) && <p>{blocked(selectedNode, addSlot)}</p>}
        </div>
      )}
      <div role="status" className="text-xs text-muted-foreground empty:hidden">{notice}</div>

      {/* Tree */}
      <div ref={treeRef} role="tree" aria-label="Document structure outline"
        onFocusCapture={() => { treeHadFocus.current = true; }}
        onBlurCapture={event => {
          if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget as Node)) treeHadFocus.current = false;
        }} className="min-w-0 space-y-0.5 pr-1">
        {doc && doc.rootNodeIds.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
            Blank document (0 root elements). Add a primitive above.
          </div>
        ) : (
          renderTreeNodes(null, "root", 0)
        )}
      </div>

      {stateRoots.length > 0 && (
        <section aria-label={`State-only elements: ${previewState}`} className="border-t border-border pt-2">
          <h3 className="px-2 text-xs font-medium">State-only elements: {previewState}</h3>
          {renderStateOutline(stateRoots)}
        </section>
      )}

      {/* Selected Node Command Strip (Touch + Keyboard Parity F07) */}
      {selectedNode && !selectedStateRoot && (
        <div className="space-y-2 border-t border-border pt-2.5 text-xs">
          <div className="flex items-center justify-between gap-1">
            <span className="truncate font-semibold text-white">{selectedNode.name}</span>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-6 px-2 text-[10px]"
              onClick={() => onToggleLock(selectedNode.id)}
            >
              {selectedNode.locked ? (
                <>
                  <Unlock className="mr-1 h-3 w-3" /> Unlock
                </>
              ) : (
                <>
                  <Lock className="mr-1 h-3 w-3" /> Lock
                </>
              )}
            </Button>
          </div>

          <div className="flex flex-wrap gap-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-6 px-2 text-[10px]"
              disabled={Boolean(selectedNode.locked)}
              onClick={() => onWrapNode(selectedNode.id)}
              title="Wrap in stack container (A32/C13)"
            >
              Wrap
            </Button>
            {["stack", "container", "section", "grid"].includes(selectedNode.kind) && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-6 px-2 text-[10px]"
                disabled={Boolean(selectedNode.locked)}
                onClick={() => onUnwrapNode(selectedNode.id)}
                title="Unwrap container keeping children"
              >
                Unwrap
              </Button>
            )}
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="h-6 px-2 text-[10px]"
              onClick={() => onCopyFragment(selectedNode.id)}
              title="Copy fragment with anchor remap"
            >
              <ClipboardCopy className="mr-1 h-3 w-3" /> Copy
            </Button>
            {onDuplicateNode && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-6 px-2 text-[10px]"
                disabled={Boolean(selectedNode.locked || nativeMonitoringParent || nativeBadgeParent)}
                onClick={() => onDuplicateNode(selectedNode.id)}
                title="Duplicate selected element right below"
              >
                Duplicate
              </Button>
            )}
            {hasClipboard && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-6 px-2 text-[10px]"
                onClick={() => onPasteFragment(selectedNode)}
                aria-label="Paste after selected element"
              >
                <ClipboardPaste className="mr-1 h-3 w-3" /> Paste
              </Button>
            )}
            {selectedNode.definitionRef ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-6 px-2 text-[10px]"
                onClick={() => onDetachInstance(selectedNode.id)}
                title="Detach instance cleanly"
              >
                <Unlink className="mr-1 h-3 w-3" /> Detach
              </Button>
            ) : (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-6 px-2 text-[10px]"
                onClick={() => onExtractDefinition(selectedNode.id)}
                title="Extract as reusable component"
              >
                <Boxes className="mr-1 h-3 w-3" /> Component
              </Button>
            )}
            <Button
              type="button"
              variant="destructive"
              size="sm"
              className="h-6 px-2 text-[10px]"
              disabled={Boolean(selectedNode.locked)}
              onClick={() => onDeleteNode(selectedNode.id, true)}
              title="Delete (children salvaged cleanly)"
            >
              <Trash2 className="mr-1 h-3 w-3" /> Remove
            </Button>
          </div>

          {nativeMoveParent && priorNativeSlot && <p id={nativeMoveHelp + "-current"} className="text-xs text-muted-foreground">
            Current placement: {slotLabel(priorNativeSlot)}
          </p>}
          {/* Touch "Move to..." destination + named slot picker (F07) */}
          <div className="flex flex-wrap items-center gap-1">
            <Select value={moveContainer} onValueChange={(id) => {
              setMoveTargetParent(id);
              setMoveTargetSlot("");
            }}>
              <SelectTrigger aria-label="Move target container" className="h-7 flex-1 text-[10px]">
                <SelectValue placeholder="Move to container…" />
              </SelectTrigger>
              <SelectContent>
                {!nativeMoveParent && <SelectItem value="__root__">Document Root</SelectItem>}
                {(nativeMoveParent ? [nativeMoveParent] : containersList.filter(c => c.id !== selectedNode.id))
                  .map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      Into: {c.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
            {moveContainer !== "__root__" && (
              <Select value={moveSlot} onValueChange={setMoveTargetSlot}>
                <SelectTrigger aria-label="Move target slot"
                  aria-describedby={nativeMoveParent ? (nativeMoveHelp + "-current" + (moveBlockReason ? " " + nativeMoveHelp + "-move-reason" : "")) : undefined}
                  className={cn("h-7 text-[10px]", nativeMoveParent ? "min-w-24 flex-1" : "w-24 font-mono")}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {moveSlots.map((slot) => (
                    <SelectItem key={slot} value={slot}>
                      {slotLabel(slot)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className="h-7 px-2 text-[10px]"
              disabled={Boolean(selectedNode.locked || moveBlockReason ||
                (nativeMoveParent && selectedNode.slotName === moveSlot)) || (moveContainer !== "__root__" && !moveParent)}
              onClick={(e) => move(selectedNode.id, moveParent?.id ?? null, moveSlot, 0, e.detail ? "tap" : "keyboard")}
            >
              Move
            </Button>
          </div>

          {moveBlockReason && <p id={nativeMoveHelp + "-move-reason"} className="text-xs text-muted-foreground">{moveBlockReason}</p>}
          {draggingId === HOME_RELEASE_BADGE_NODE && nativeBadgeParent ? (
            <div className="grid gap-1" aria-hidden="true">
              {HOME_RELEASE_BADGE_SLOTS.filter(slot => !nativeMoveBlockReason(selectedNode, HOME_RELEASE_TEMPLATE, slot)).map(slot => (
                <div key={slot} data-home-badge-drop-slot={slot}
                  className="rounded border border-dashed border-zinc-500 p-2 text-xs"
                  onDragOver={event => event.preventDefault()}
                  onDrop={event => { event.preventDefault(); drop(HOME_RELEASE_TEMPLATE, slot, 0); }}>
                  Drop badge: {homeReleaseBadgeSlotLabel(slot)}
                </div>
              ))}
            </div>
          ) : draggingId === selectedNode.id && nativeMonitoringParent ? (
            <div className="grid gap-1" aria-hidden="true">
              {monitoringPlacements.filter(slot => !nativeMoveBlockReason(selectedNode, nativeMonitoringParent.id, slot)).map(slot => (
                <div key={slot} data-home-monitoring-drop-slot={slot}
                  className="rounded border border-dashed border-zinc-500 p-2 text-xs"
                  onDragOver={event => event.preventDefault()}
                  onDrop={event => { event.preventDefault(); drop(nativeMonitoringParent.id, slot, 0); }}>
                  Drop card: {slotLabel(slot)}
                </div>
              ))}
            </div>
          ) : draggingId && (
            <div
              className="rounded border border-dashed border-zinc-500 p-2 text-xs"
              onDragOver={(e) => { if (dragging.current) e.preventDefault(); }}
              onDrop={(e) => {
                e.preventDefault();
                if (moveContainer === "__root__" || moveParent) drop(moveParent?.id ?? null, moveSlot, 0);
              }}
            >
              Drop first in {moveParent?.name ?? "Document"} / {moveSlot}
            </div>
          )}

          {/* Cross-document move (A25) */}
          <div className="flex items-center gap-1">
            <Select value={crossDocTarget} onValueChange={setCrossDocTarget}>
              <SelectTrigger aria-label="Destination page" className="h-7 flex-1 text-[10px]">
                <SelectValue placeholder="Move to another page…" />
              </SelectTrigger>
              <SelectContent>
                {sortedRoutes
                  .filter((r) => doc && r.documentId !== doc.id)
                  .map((r) => (
                    <SelectItem key={r.documentId} value={r.documentId}>
                      Move → {r.path}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
            <Button
              type="button"
              size="sm"
              variant="outline"
              className="h-7 px-2 text-[10px]"
              aria-label="Move to selected page"
              disabled={!crossDocTarget || Boolean(selectedNode.locked || nativeMonitoringParent)}
              onClick={() => {
                if (crossDocTarget) onCrossDocMove(selectedNode.id, crossDocTarget);
              }}
            >
              <Scissors className="h-3 w-3" />
            </Button>
          </div>
        </div>
      )}

      {/* Salvaged Children Tray (A18) */}
      {salvagedList.length > 0 && (
        <div className="space-y-1.5 border-t border-border pt-2">
          <div className="text-[11px] font-medium text-amber-300">
            Salvaged Elements ({salvagedList.length})
          </div>
          <div className="space-y-1">
            {salvagedList.map((entry) => (
              <div
                key={entry.node.id}
                className="flex items-center justify-between gap-2 rounded border border-border bg-zinc-950 px-2 py-1 text-[10px]"
              >
                <span className="truncate text-zinc-300">{entry.node.name}</span>
                <Button
                  type="button"
                  size="sm"
                  variant="ghost"
                  className="h-5 px-1.5 text-[10px]"
                  onClick={() => onRestoreSalvaged(entry.node.id)}
                >
                  <RotateCcw className="mr-1 h-2.5 w-2.5" /> Restore
                </Button>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
