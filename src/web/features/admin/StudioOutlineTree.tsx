import { useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Bookmark,
  Boxes,
  ClipboardCopy,
  ClipboardPaste,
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
import type {
  GraphNode,
  PageGraphDocument,
  RouteManifestEntry,
  SemanticElementKind,
  SiteGraphDocument,
} from "../../../shared/pageGraph";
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
  { kind: "heading", label: "Heading", category: "Text" },
  { kind: "text", label: "Body Text", category: "Text" },
  { kind: "rich_article", label: "Rich Article", category: "Text" },
  { kind: "disclosure", label: "Disclosure", category: "Interactive" },
  { kind: "tabs", label: "Tabs", category: "Interactive" },
  { kind: "button", label: "Action Button", category: "Interactive" },
  { kind: "link", label: "Navigation Link", category: "Interactive" },
  { kind: "image", label: "Image Slot", category: "Media" },
  { kind: "collection", label: "Bound Collection", category: "Data" },
  { kind: "field_binding", label: "Field Binding", category: "Data" },
  { kind: "timeline", label: "Release Timeline", category: "Data" },
  { kind: "state_panel", label: "State Panel", category: "Data" },
];

const NAMED_SLOTS = ["default", "media", "badge", "metadata", "actions", "itemTemplate"] as const;

export function StudioOutlineTree({
  graph,
  activeRouteId,
  selectedNodeId,
  bookmarkedNodeIds,
  hasClipboard,
  onSelectRoute,
  onSelectNode,
  onToggleBookmark,
  onMoveNode,
  onToggleLock,
  onInsertNode,
  onDeleteNode,
  onWrapNode,
  onUnwrapNode,
  onExtractDefinition,
  onDetachInstance,
  onCopyFragment,
  onPasteFragment,
  onRestoreSalvaged,
  onCrossDocMove,
}: {
  graph: SiteGraphDocument;
  activeRouteId: string;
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
    inputSource: "tap" | "keyboard",
  ) => void;
  onToggleLock: (nodeId: string) => void;
  onInsertNode: (kind: SemanticElementKind, targetParentId: string | null) => void;
  onDeleteNode: (nodeId: string, salvageChildren: boolean) => void;
  onWrapNode: (nodeId: string) => void;
  onUnwrapNode: (nodeId: string) => void;
  onExtractDefinition: (nodeId: string) => void;
  onDetachInstance: (nodeId: string) => void;
  onCopyFragment: (nodeId: string) => void;
  onPasteFragment: (targetParentId: string | null) => void;
  onRestoreSalvaged: (salvagedId: string) => void;
  onCrossDocMove: (nodeId: string, targetDocumentId: string) => void;
}) {
  const treeRef = useRef<HTMLDivElement | null>(null);
  const [filterText, setFilterText] = useState("");
  const [insertKind, setInsertKind] = useState<SemanticElementKind>("section");
  const [moveTargetParent, setMoveTargetParent] = useState<string>("__root__");
  const [moveTargetSlot, setMoveTargetSlot] = useState<string>("default");
  const [crossDocTarget, setCrossDocTarget] = useState<string>("");

  const activeRoute: RouteManifestEntry | undefined = graph.routes[activeRouteId];
  const doc: PageGraphDocument | undefined = activeRoute
    ? graph.documents[activeRoute.documentId]
    : undefined;

  const sortedRoutes = Object.values(graph.routes).sort((a, b) => a.order - b.order);
  const query = filterText.trim().toLowerCase();

  const containersList = doc
    ? Object.values(doc.nodes).filter((n) =>
        [
          "section",
          "container",
          "stack",
          "cluster",
          "grid",
          "column",
          "grid_item",
          "overlay",
          "conditional_group",
          "record_scope",
          "collection",
          "release_card",
          "creator_contact",
          "hero_recipe",
          "setup_panel",
          "component_instance",
        ].includes(n.kind),
      )
    : [];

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
    const targetId = target?.getAttribute("data-tree-node-id");
    if (targetId) onSelectNode(targetId);
  };

  const renderTreeNodes = (parentId: string | null, slotName: string, depth: number) => {
    if (!doc) return null;
    const children = Object.values(doc.nodes)
      .filter((n) => n.parentId === parentId && n.slotName === (parentId === null ? "root" : slotName))
      .sort((a, b) => a.order - b.order);

    return children.map((node, idx) => {
      const matchesFilter =
        !query ||
        node.name.toLowerCase().includes(query) ||
        node.kind.toLowerCase().includes(query) ||
        node.id.toLowerCase().includes(query);

      const isSelected = selectedNodeId === node.id;
      const isBookmarked = bookmarkedNodeIds.includes(node.id);
      const unresolvedNotes = (node.localNotes || []).filter((n) => !n.resolved).length;
      const subNodes = Object.values(doc.nodes).filter((c) => c.parentId === node.id);

      return (
        <div key={node.id} className="space-y-0.5">
          {matchesFilter && (
            <div
              role="treeitem"
              data-tree-node-id={node.id}
              aria-selected={isSelected}
              tabIndex={isSelected || (!selectedNodeId && depth === 0 && idx === 0) ? 0 : -1}
              onClick={() => onSelectNode(node.id)}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSelectNode(node.id);
                } else if (e.altKey && e.key === "ArrowUp" && idx > 0) {
                  e.preventDefault();
                  onMoveNode(node.id, parentId, slotName, idx - 1, "keyboard");
                } else if (e.altKey && e.key === "ArrowDown" && idx < children.length - 1) {
                  e.preventDefault();
                  onMoveNode(node.id, parentId, slotName, idx + 1, "keyboard");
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
                "group flex items-center justify-between gap-1.5 rounded-md border px-2 py-1.5 text-xs cursor-pointer transition",
                isSelected
                  ? "border-zinc-400 bg-zinc-800 text-white"
                  : "border-transparent bg-transparent text-zinc-300 hover:border-border hover:bg-zinc-900/70",
              )}
            >
              <div className="flex min-w-0 items-center gap-1.5">
                {depth > 0 && <CornerDownRight className="h-3 w-3 shrink-0 text-zinc-500" aria-hidden="true" />}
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
                    onMoveNode(node.id, parentId, slotName, idx - 1, "tap");
                  }}
                  className="rounded p-0.5 hover:bg-zinc-700 disabled:opacity-30 cursor-pointer"
                >
                  <ArrowUp className="h-3 w-3" />
                </button>
                <button
                  type="button"
                  title="Move down (Alt+Down)"
                  disabled={idx === children.length - 1 || Boolean(node.locked)}
                  onClick={(e) => {
                    e.stopPropagation();
                    onMoveNode(node.id, parentId, slotName, idx + 1, "tap");
                  }}
                  className="rounded p-0.5 hover:bg-zinc-700 disabled:opacity-30 cursor-pointer"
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
                    "rounded p-0.5 hover:bg-zinc-700 cursor-pointer",
                    isBookmarked && "text-amber-400",
                  )}
                >
                  <Bookmark className="h-3 w-3" />
                </button>
              </div>
            </div>
          )}

          {subNodes.length > 0 &&
            Array.from(new Set(subNodes.map((s) => s.slotName))).map((subSlot) => (
              <div key={`${node.id}-${subSlot}`}>{renderTreeNodes(node.id, subSlot, depth + 1)}</div>
            ))}
        </div>
      );
    });
  };

  const selectedNode: GraphNode | undefined =
    doc && selectedNodeId ? doc.nodes[selectedNodeId] : undefined;

  const salvagedList = doc ? Object.values(doc.salvagedNodes || {}) : [];

  return (
    <div className="flex h-full flex-col gap-3 rounded-xl border border-border bg-card p-3">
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
          <SelectTrigger className="h-8 text-xs">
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
            value={filterText}
            onChange={(e) => setFilterText(e.target.value)}
            placeholder="Filter outline nodes…"
            className="h-7 pl-7 text-xs"
          />
        </div>
        <div className="flex items-center gap-1.5">
          <Select value={insertKind} onValueChange={(v) => setInsertKind(v as SemanticElementKind)}>
            <SelectTrigger className="h-7 flex-1 text-[11px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {INSERTABLE_PRIMITIVES.map((item) => (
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
            onClick={() =>
              onInsertNode(
                insertKind,
                selectedNode && ["section", "container", "stack", "cluster", "grid", "column"].includes(selectedNode.kind)
                  ? selectedNode.id
                  : null,
              )
            }
          >
            <Plus className="h-3.5 w-3.5" />
            Add
          </Button>
        </div>
      </div>

      {/* Tree */}
      <div ref={treeRef} role="tree" aria-label="Document structure outline" className="min-h-0 flex-1 space-y-0.5 overflow-y-auto thin-scrollbar pr-1">
        {doc && doc.rootNodeIds.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-muted-foreground">
            Blank document (0 root elements). Add a primitive above.
          </div>
        ) : (
          renderTreeNodes(null, "root", 0)
        )}
      </div>

      {/* Selected Node Command Strip (Touch + Keyboard Parity F07) */}
      {selectedNode && (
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
            {hasClipboard && (
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-6 px-2 text-[10px]"
                onClick={() => onPasteFragment(selectedNode.parentId)}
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

          {/* Touch "Move to..." destination + named slot picker (F07) */}
          <div className="flex flex-wrap items-center gap-1">
            <Select value={moveTargetParent} onValueChange={setMoveTargetParent}>
              <SelectTrigger aria-label="Move target container" className="h-7 flex-1 text-[10px]">
                <SelectValue placeholder="Move to container…" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="__root__">Document Root</SelectItem>
                {containersList
                  .filter((c) => c.id !== selectedNode.id)
                  .map((c) => (
                    <SelectItem key={c.id} value={c.id}>
                      Into: {c.name}
                    </SelectItem>
                  ))}
              </SelectContent>
            </Select>
            {moveTargetParent !== "__root__" && (
              <Select value={moveTargetSlot} onValueChange={setMoveTargetSlot}>
                <SelectTrigger aria-label="Move target slot" className="h-7 w-24 text-[10px] font-mono">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {NAMED_SLOTS.map((slot) => (
                    <SelectItem key={slot} value={slot}>
                      {slot}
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
              disabled={Boolean(selectedNode.locked)}
              onClick={() =>
                onMoveNode(
                  selectedNode.id,
                  moveTargetParent === "__root__" ? null : moveTargetParent,
                  moveTargetParent === "__root__" ? "root" : moveTargetSlot,
                  0,
                  "tap",
                )
              }
            >
              Move
            </Button>
          </div>

          {/* Cross-document move (A25) */}
          <div className="flex items-center gap-1">
            <Select value={crossDocTarget} onValueChange={setCrossDocTarget}>
              <SelectTrigger className="h-7 flex-1 text-[10px]">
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
              disabled={!crossDocTarget || Boolean(selectedNode.locked)}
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
          <div className="max-h-24 space-y-1 overflow-y-auto thin-scrollbar">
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
