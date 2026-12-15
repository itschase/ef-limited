import { useState } from "react";
import {
  AlertTriangle,
  Command,
  FileWarning,
  FlaskConical,
  Globe,
  History,
  Plus,
  Replace,
  Search,
  Trash2,
} from "lucide-react";
import type {
  ErrorDocVariant,
  PageGraphDocument,
  RouteManifestEntry,
  SiteGraphDocument,
} from "../../../shared/pageGraph";
import { validateSiteGraph } from "../../../shared/pageGraphValidation";
import { buildSyntheticSandboxFixtures } from "../../../shared/syntheticFixtures";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function StudioCommandFinderModal({
  open,
  onOpenChange,
  graph,
  onSelectRouteAndNode,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  graph: SiteGraphDocument;
  onSelectRouteAndNode: (routeId: string, nodeId: string | null) => void;
}) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();

  const routeHits = Object.values(graph.routes).filter(
    (r) =>
      !q ||
      r.path.toLowerCase().includes(q) ||
      r.title.toLowerCase().includes(q),
  );

  const nodeHits: Array<{ routeId: string; routePath: string; nodeId: string; name: string; kind: string }> = [];
  for (const r of Object.values(graph.routes)) {
    const doc = graph.documents[r.documentId];
    if (!doc) continue;
    for (const node of Object.values(doc.nodes)) {
      if (
        !q ||
        node.name.toLowerCase().includes(q) ||
        node.kind.toLowerCase().includes(q) ||
        JSON.stringify(node.props).toLowerCase().includes(q)
      ) {
        nodeHits.push({ routeId: r.id, routePath: r.path, nodeId: node.id, name: node.name, kind: node.kind });
      }
      if (nodeHits.length >= 25) break;
    }
    if (nodeHits.length >= 25) break;
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Command className="h-4 w-4" aria-hidden="true" />
            Studio Quick Finder
          </DialogTitle>
          <DialogDescription>Jump directly to any route, element, or component across the site graph.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" aria-hidden="true" />
            <Input
              autoFocus
              className="pl-8"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search routes (/features), headings, CTAs, collections…"
            />
          </div>
          <div className="max-h-72 space-y-1.5 overflow-y-auto thin-scrollbar">
            {routeHits.slice(0, 8).map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => {
                  onSelectRouteAndNode(r.id, null);
                  onOpenChange(false);
                }}
                className="flex w-full items-center justify-between rounded-md border border-border bg-zinc-950 px-3 py-2 text-left text-xs hover:bg-zinc-900 cursor-pointer"
              >
                <span className="font-medium text-white">{r.title.split("|")[0].trim()}</span>
                <span className="font-mono text-zinc-400">{r.path}</span>
              </button>
            ))}
            {nodeHits.map((hit) => (
              <button
                key={`${hit.routeId}-${hit.nodeId}`}
                type="button"
                onClick={() => {
                  onSelectRouteAndNode(hit.routeId, hit.nodeId);
                  onOpenChange(false);
                }}
                className="flex w-full items-center justify-between rounded-md border border-border/60 bg-card px-3 py-1.5 text-left text-xs hover:bg-zinc-900 cursor-pointer"
              >
                <span>
                  <span className="text-zinc-200">{hit.name}</span>{" "}
                  <span className="font-mono text-[10px] text-zinc-500">({hit.kind})</span>
                </span>
                <span className="font-mono text-[10px] text-zinc-400">{hit.routePath}</span>
              </button>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function StudioRoutesAndErrorsModal({
  open,
  onOpenChange,
  graph,
  onCreateCustomRoute,
  onRenameRoute,
  onToggleRouteEnabled,
  onUpdateRouteMeta,
  onUpdateErrorVariant,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  graph: SiteGraphDocument;
  onCreateCustomRoute: (slug: string, title: string, shellId: string) => void;
  onRenameRoute: (routeId: string, newPath: string, keepOldPathAsAlias: boolean) => void;
  onToggleRouteEnabled: (routeId: string, enabled: boolean) => void;
  onUpdateRouteMeta: (routeId: string, patch: Partial<RouteManifestEntry>) => void;
  onUpdateErrorVariant: (kind: "not_found" | "unavailable" | "denied", patch: Partial<ErrorDocVariant>) => void;
}) {
  const [newSlug, setNewSlug] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newShell, setNewShell] = useState("shell-public");
  const [renameTargetId, setRenameTargetId] = useState("route-home");
  const [renamePath, setRenamePath] = useState("");
  const [keepAlias, setKeepAlias] = useState(true);

  const issues = validateSiteGraph(graph);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-3xl max-h-[85vh] overflow-y-auto thin-scrollbar">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Globe className="h-4 w-4" aria-hidden="true" />
            Routes, Aliases &amp; Error Documents
          </DialogTitle>
          <DialogDescription>
            Manage custom routes, redirect aliases, shell chrome assignments, and HTTP 404 / 403 / 503 error shells.
          </DialogDescription>
        </DialogHeader>

        {issues.length > 0 && (
          <div className="space-y-1 rounded-lg border border-amber-500/40 bg-amber-950/25 p-3 text-xs text-amber-200">
            <div className="font-semibold">Graph Validation Notices ({issues.length})</div>
            {issues.slice(0, 6).map((issue, idx) => (
              <div key={idx} className="flex items-center gap-1.5">
                <AlertTriangle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>[{issue.code}] {issue.message}</span>
              </div>
            ))}
          </div>
        )}

        {/* Create New Custom Route */}
        <div className="space-y-2 rounded-lg border border-border bg-zinc-950/70 p-3 text-xs">
          <div className="font-semibold text-white">Add Standalone Page Route</div>
          <div className="grid gap-2 sm:grid-cols-3">
            <Input
              className="h-8 text-xs font-mono"
              placeholder="campaign-drop"
              value={newSlug}
              onChange={(e) => setNewSlug(e.target.value)}
            />
            <Input
              className="h-8 text-xs"
              placeholder="Page title"
              value={newTitle}
              onChange={(e) => setNewTitle(e.target.value)}
            />
            <div className="flex gap-1.5">
              <Select value={newShell} onValueChange={setNewShell}>
                <SelectTrigger className="h-8 flex-1 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.values(graph.shells).map((sh) => (
                    <SelectItem key={sh.id} value={sh.id}>{sh.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Button
                type="button"
                size="sm"
                className="h-8"
                disabled={!newSlug.trim() || !newTitle.trim()}
                onClick={() => {
                  onCreateCustomRoute(newSlug.trim(), newTitle.trim(), newShell);
                  setNewSlug("");
                  setNewTitle("");
                }}
              >
                <Plus className="h-3.5 w-3.5" />
                Create
              </Button>
            </div>
          </div>
        </div>

        {/* Rename Route + Alias */}
        <div className="space-y-2 rounded-lg border border-border bg-zinc-950/70 p-3 text-xs">
          <div className="font-semibold text-white">Rename Route Path &amp; Preserve Redirect Alias</div>
          <div className="grid gap-2 sm:grid-cols-3">
            <Select value={renameTargetId} onValueChange={setRenameTargetId}>
              <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
              <SelectContent>
                {Object.values(graph.routes)
                  .filter((r) => !r.builtInKey)
                  .map((r) => (
                    <SelectItem key={r.id} value={r.id}>{r.path}</SelectItem>
                  ))}
              </SelectContent>
            </Select>
            <Input
              className="h-8 text-xs font-mono"
              placeholder="/pages/new-path"
              value={renamePath}
              onChange={(e) => setRenamePath(e.target.value)}
            />
            <Button
              type="button"
              size="sm"
              variant="secondary"
              className="h-8"
              disabled={!renamePath.trim() || Boolean(graph.routes[renameTargetId]?.builtInKey)}
              onClick={() => {
                onRenameRoute(renameTargetId, renamePath.trim(), keepAlias);
                setRenamePath("");
              }}
            >
              Rename &amp; Redirect
            </Button>
          </div>
          <label className="flex items-center gap-2 text-[11px] text-muted-foreground">
            <input
              type="checkbox"
              checked={keepAlias}
              onChange={(e) => setKeepAlias(e.target.checked)}
            />
            <span>Keep old path as HTTP 302 alias redirect (A05)</span>
          </label>
        </div>

        {/* Existing Routes Shell & Audience Controls */}
        <div className="space-y-1.5 text-xs">
          <div className="font-semibold text-white">Route Inventory ({Object.keys(graph.routes).length})</div>
          <div className="max-h-48 space-y-1.5 overflow-y-auto thin-scrollbar pr-1">
            {Object.values(graph.routes)
              .sort((a, b) => a.order - b.order)
              .map((route) => (
                <div key={route.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-card px-2.5 py-2">
                  <div className="min-w-0">
                    <div className="font-mono text-zinc-100">{route.path}</div>
                    <div className="text-[10px] text-muted-foreground">
                      Min Role: {route.minAudience} · Aliases: {route.aliases.length}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Select
                      value={route.shellId}
                      onValueChange={(shellId) => onUpdateRouteMeta(route.id, { shellId })}
                    >
                      <SelectTrigger className="h-7 w-36 text-[11px]"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {Object.values(graph.shells).map((sh) => (
                          <SelectItem key={sh.id} value={sh.id}>{sh.name}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                    {!route.builtInKey && (
                      <Button
                        type="button"
                        size="sm"
                        variant={route.enabled ? "secondary" : "outline"}
                        className="h-7 text-[11px]"
                        onClick={() => onToggleRouteEnabled(route.id, !route.enabled)}
                      >
                        {route.enabled ? "Enabled" : "Draft"}
                      </Button>
                    )}
                  </div>
                </div>
              ))}
          </div>
        </div>

        {/* Authored Error Documents (G28) */}
        <div className="space-y-2 border-t border-border pt-3 text-xs">
          <div className="font-semibold text-white">Authored HTTP Error Documents (404 / 403 / 503)</div>
          {(["not_found", "denied", "unavailable"] as const).map((errKind) => {
            const v = graph.errorVariants[errKind];
            return (
              <div key={errKind} className="grid gap-2 rounded-lg border border-border bg-zinc-950/60 p-2.5 sm:grid-cols-3">
                <div className="space-y-1">
                  <Label className="text-[10px]">HTTP {v.httpStatus} Heading</Label>
                  <Input
                    className="h-7 text-xs"
                    value={v.heading}
                    onChange={(e) => onUpdateErrorVariant(errKind, { heading: e.target.value })}
                  />
                </div>
                <div className="space-y-1 sm:col-span-2">
                  <Label className="text-[10px]">Body Copy</Label>
                  <Input
                    className="h-7 text-xs"
                    value={v.body}
                    onChange={(e) => onUpdateErrorVariant(errKind, { body: e.target.value })}
                  />
                </div>
              </div>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
}

export function StudioFindReplaceModal({
  open,
  onOpenChange,
  document,
  selectedNodeId,
  onRunReplace,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  document: PageGraphDocument | undefined;
  selectedNodeId: string | null;
  onRunReplace: (searchText: string, replaceText: string, targetNodeIds: string[]) => void;
}) {
  const [searchText, setSearchText] = useState("");
  const [replaceText, setReplaceText] = useState("");
  const [scope, setScope] = useState<"document" | "selection">("document");

  const docNodes = document ? Object.values(document.nodes) : [];
  const candidateNodes =
    scope === "selection" && selectedNodeId && document?.nodes[selectedNodeId]
      ? [document.nodes[selectedNodeId]]
      : docNodes;

  const matchingIds = searchText
    ? candidateNodes
        .filter((n) => !n.locked && JSON.stringify(n.props).toLowerCase().includes(searchText.toLowerCase()))
        .map((n) => n.id)
    : [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <Replace className="h-4 w-4" aria-hidden="true" />
            Scoped Find &amp; Replace (C21)
          </DialogTitle>
          <DialogDescription>
            Preview exact unlocked element matches before applying an atomic replacement receipt.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-3 text-xs">
          <div className="grid gap-2 sm:grid-cols-2">
            <div className="space-y-1">
              <Label className="text-[11px]">Find Text</Label>
              <Input value={searchText} onChange={(e) => setSearchText(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label className="text-[11px]">Replace With</Label>
              <Input value={replaceText} onChange={(e) => setReplaceText(e.target.value)} />
            </div>
          </div>
          <Select value={scope} onValueChange={(v) => setScope(v as "document" | "selection")}>
            <SelectTrigger className="h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="document">Active Document ({docNodes.length} nodes)</SelectItem>
              <SelectItem value="selection">Selected Node Only</SelectItem>
            </SelectContent>
          </Select>
          <div className="rounded-md border border-border bg-zinc-950 p-2.5 text-[11px] text-zinc-300">
            {matchingIds.length} unlocked node(s) matched.
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button
            disabled={matchingIds.length === 0}
            onClick={() => {
              onRunReplace(searchText, replaceText, matchingIds);
              onOpenChange(false);
            }}
          >
            Replace in {matchingIds.length} node(s)
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function StudioSandboxAndRecoveryModal({
  open,
  onOpenChange,
  localBackupRevision,
  localBackupSavedAt,
  onLoadSyntheticFixture,
  onRestoreLocalBackup,
  onDiscardLocalBackup,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  localBackupRevision: number | null;
  localBackupSavedAt: number | null;
  onLoadSyntheticFixture: (fixtureId: string) => void;
  onRestoreLocalBackup: () => void;
  onDiscardLocalBackup: () => void;
}) {
  const fixtures = buildSyntheticSandboxFixtures();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <FlaskConical className="h-4 w-4" aria-hidden="true" />
            Synthetic Sandbox Fixtures &amp; Draft Recovery
          </DialogTitle>
          <DialogDescription>
            Load isolated synthetic layouts for preview testing, or recover an unsaved browser crash backup.
          </DialogDescription>
        </DialogHeader>

        {localBackupRevision !== null && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/40 bg-amber-950/20 p-3 text-xs text-amber-200">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                Unsaved recovery snapshot from revision #{localBackupRevision}
                {localBackupSavedAt ? ` (${new Date(localBackupSavedAt).toLocaleTimeString()})` : ""}.
              </span>
            </div>
            <div className="flex gap-1.5">
              <Button size="sm" variant="secondary" className="h-7 text-[11px]" onClick={() => { onRestoreLocalBackup(); onOpenChange(false); }}>
                Restore Backup
              </Button>
              <Button size="sm" variant="outline" className="h-7 text-[11px]" onClick={onDiscardLocalBackup}>
                <Trash2 className="h-3 w-3" />
              </Button>
            </div>
          </div>
        )}

        <div className="space-y-2 text-xs">
          <div className="flex items-center gap-1.5 font-semibold text-white">
            <FileWarning className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            Isolated Synthetic Test Layouts (Never Auto-Published)
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            {Object.values(fixtures).map((fx) => (
              <div key={fx.id} className="flex flex-col justify-between gap-2 rounded-lg border border-border bg-card p-3">
                <div>
                  <div className="flex items-center justify-between gap-1">
                    <span className="font-semibold text-white">{fx.label}</span>
                    <Badge variant="warning" className="text-[9px]">Synthetic</Badge>
                  </div>
                  <p className="mt-1 text-[11px] text-muted-foreground">{fx.description}</p>
                </div>
                <Button
                  size="sm"
                  variant="outline"
                  className="h-7 text-[11px]"
                  onClick={() => {
                    onLoadSyntheticFixture(fx.id);
                    onOpenChange(false);
                  }}
                >
                  Load into Sandbox
                </Button>
              </div>
            ))}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
