import { studioRouteCoverage } from "../../../shared/studioPreviewMode";
import { canDuplicateStudioRoute, getDuplicateRouteRestriction } from "../../../shared/graphCommands";
import type { RecoveryEntry } from "../../../shared/studioRecovery";
import { StudioErrorLayouts } from "./StudioErrorLayouts";
import { useEffect, useId, useRef, useState } from "react";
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
  PageGraphDocument,
  RouteManifestEntry,
  SiteGraphDocument,
} from "../../../shared/pageGraph";
import { validateSiteGraph } from "../../../shared/pageGraphValidation";
import { STUDIO_STARTER_TEMPLATES, type StudioStarterTemplateId } from "../../../shared/studioStarters";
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
  onCloseAutoFocus,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  graph: SiteGraphDocument;
  onCloseAutoFocus?: (event: Event) => void;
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
      <DialogContent className="max-w-xl" onCloseAutoFocus={onCloseAutoFocus}>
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



const studioRouteCoverageLabels = {
  native: "Native preview available",
  "workspace-body": "Native content preview (read-only)",
  custom: "Custom page preview available",
  structure: "Structure only",
  unavailable: "No visitor preview",
} as const;

export function StudioRoutesAndErrorsModal({
  open,
  onOpenChange,
  initialFocusSection = null,
  graph,
  onCreateCustomRoute,
  onRenameRoute,
  activeRouteId,
  onDuplicateRoute,
  onToggleRouteEnabled,
  onUpdateRouteMeta,
  onOpenErrorDocument,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialFocusSection?: "create" | "duplicate" | null;
  graph: SiteGraphDocument;
  onCreateCustomRoute: (params: {
    rawPath: string;
    title: string;
    shellId: string;
    templateId: StudioStarterTemplateId;
    startPrivateDraft: boolean;
  }) => string | void;
  onRenameRoute: (routeId: string, newPath: string, keepOldPathAsAlias: boolean) => void;
  activeRouteId: string;
  onDuplicateRoute: (routeId: string, newPath: string, title: string, startPrivateDraft?: boolean) => string | void;
  onToggleRouteEnabled: (routeId: string, enabled: boolean) => void;
  onUpdateRouteMeta: (routeId: string, patch: Partial<RouteManifestEntry>) => void;
  onOpenErrorDocument?: (routeId: string) => void;
}) {
  const duplicateFormRef = useRef<HTMLFormElement | null>(null);
  const duplicateTitleInputRef = useRef<HTMLInputElement | null>(null);
  const [newSlug, setNewSlug] = useState("");
  const [newTitle, setNewTitle] = useState("");
  const [newShell, setNewShell] = useState("shell-public");
  const [newTemplateId, setNewTemplateId] = useState<StudioStarterTemplateId>("blank");
  const [startPrivateDraft, setStartPrivateDraft] = useState(false);
  const [createError, setCreateError] = useState("");
  const [renameTargetId, setRenameTargetId] = useState(() =>
    Object.values(graph.routes).find((r) => !r.builtInKey)?.id ?? ""
  );
  const [renamePath, setRenamePath] = useState("");
  const [keepAlias, setKeepAlias] = useState(true);
  const [duplicateTarget, setDuplicateTarget] = useState("");
  const [duplicatePath, setDuplicatePath] = useState("");
  const [duplicateTitle, setDuplicateTitle] = useState("");
  const [duplicatePrivateDraft, setDuplicatePrivateDraft] = useState(false);
  const [duplicateError, setDuplicateError] = useState("");
  const activeStarterMeta = STUDIO_STARTER_TEMPLATES.find((t) => t.id === newTemplateId) ?? STUDIO_STARTER_TEMPLATES[0];
  const copyableRoutes = Object.values(graph.routes)
    .filter(route => canDuplicateStudioRoute(graph, route))
    .sort((a, b) => a.order - b.order);
  const copyTarget = copyableRoutes.find(route => route.id === duplicateTarget)?.id ??
    copyableRoutes.find(route => route.id === activeRouteId)?.id ?? copyableRoutes[0]?.id;
  const activeCopyRoute = copyTarget ? graph.routes[copyTarget] : undefined;
  const activeRestriction = getDuplicateRouteRestriction(graph, graph.routes[activeRouteId]);
  const customCopyRoutes = copyableRoutes.filter(r => !r.builtInKey);
  const publicBuiltInCopyRoutes = copyableRoutes.filter(r => r.builtInKey && !r.dynamicKey && !r.builtInKey.startsWith("error_"));
  const templateAndErrorCopyRoutes = copyableRoutes.filter(r => Boolean(r.dynamicKey || r.builtInKey?.startsWith("error_")));

  const suggestCopyValues = (route: RouteManifestEntry | undefined) => {
    if (!route) return { title: "", path: "" };
    const rawBase =
      route.slug ||
      route.builtInKey?.replace(/_/g, "-") ||
      route.path.split("/").filter(Boolean)[0] ||
      "page";
    const cleanBase = rawBase
      .toLowerCase()
      .replace(/[^a-z0-9-]+/g, "-")
      .replace(/^-+|-+$/g, "") || "page";
    const baseTitle = route.builtInKey === "history_detail"
      ? "Vehicle Detail Template (Copy)"
      : route.builtInKey === "home"
        ? "Home Copy"
        : `${route.title || "Page"} (Copy)`;
    let candidate = `/showcase/${cleanBase}-copy`;
    let counter = 2;
    const used = new Set(Object.values(graph.routes).flatMap(r => [r.path, ...(r.aliases ?? [])]));
    while (used.has(candidate) && counter < 50) {
      candidate = `/showcase/${cleanBase}-copy-${counter++}`;
    }
    return { title: baseTitle.slice(0, 150), path: candidate };
  };

  useEffect(() => {
    if (!open || initialFocusSection !== "duplicate") return;
    const preferred = copyableRoutes.find(route => route.id === activeRouteId) ?? copyableRoutes[0];
    if (preferred) {
      setDuplicateTarget(preferred.id);
      const suggested = suggestCopyValues(preferred);
      setDuplicateTitle(prev => prev || suggested.title);
      setDuplicatePath(prev => prev || suggested.path);
      setDuplicateError("");
    }
    const timer = window.setTimeout(() => {
      duplicateFormRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
      duplicateTitleInputRef.current?.focus();
    }, 60);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialFocusSection, activeRouteId]);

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
        <form
          className="space-y-2.5 rounded-lg border border-border bg-zinc-950/70 p-3 text-xs"
          onSubmit={(e) => {
            e.preventDefault();
            if (!newSlug.trim() || !newTitle.trim()) return;
            const err = onCreateCustomRoute({
              rawPath: newSlug.trim(),
              title: newTitle.trim(),
              shellId: newShell,
              templateId: newTemplateId,
              startPrivateDraft,
            });
            if (err) {
              setCreateError(err);
              return;
            }
            setCreateError("");
            setNewSlug("");
            setNewTitle("");
          }}
        >
          <div className="font-semibold text-white">Create New Custom Page</div>
          <div className="space-y-1">
            <label className="block text-[11px] text-zinc-400">Starting structure</label>
            <select
              aria-label="Starting page template"
              value={newTemplateId}
              onChange={(e) => setNewTemplateId(e.target.value as StudioStarterTemplateId)}
              className="h-8 w-full rounded-md border border-border bg-background px-2 text-xs"
            >
              {STUDIO_STARTER_TEMPLATES.map((tpl) => (
                <option key={tpl.id} value={tpl.id}>{tpl.label}</option>
              ))}
            </select>
            <p className="text-[11px] text-muted-foreground">{activeStarterMeta.description}</p>
          </div>
          <div className="grid gap-2 sm:grid-cols-3">
            <Input
              aria-label="Page URL path or slug"
              className="h-8 text-xs font-mono"
              placeholder={activeStarterMeta.defaultPathHint}
              value={newSlug}
              onChange={(e) => {
                setNewSlug(e.target.value);
                if (createError) setCreateError("");
              }}
            />
            <Input
              aria-label="Page title"
              className="h-8 text-xs"
              placeholder={activeStarterMeta.defaultTitle}
              value={newTitle}
              onChange={(e) => {
                setNewTitle(e.target.value);
                if (createError) setCreateError("");
              }}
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
                type="submit"
                size="sm"
                className="h-8"
                disabled={!newSlug.trim() || !newTitle.trim()}
              >
                <Plus className="h-3.5 w-3.5" />
                Create
              </Button>
            </div>
          </div>
          <label className="flex items-center gap-2 text-[11px] text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={startPrivateDraft}
              onChange={(e) => setStartPrivateDraft(e.target.checked)}
              className="rounded border-border"
            />
            Start as private draft (disable public route until ready to publish)
          </label>
          {createError && (
            <p role="alert" className="text-[11px] text-red-400">{createError}</p>
          )}
        </form>

        <form
          ref={duplicateFormRef}
          className="space-y-2.5 rounded-lg border border-border bg-zinc-950/70 p-3 text-xs"
          onSubmit={event => {
            event.preventDefault();
            if (!copyTarget || !duplicatePath.trim() || !duplicateTitle.trim()) return;
            const error = onDuplicateRoute(copyTarget, duplicatePath, duplicateTitle, duplicatePrivateDraft);
            setDuplicateError(error || "");
            if (!error) {
              setDuplicateTarget("");
              setDuplicatePath("");
              setDuplicateTitle("");
              setDuplicatePrivateDraft(false);
            }
          }}>
          <div className="font-semibold text-white">Duplicate a page to a new URL</div>
          <p className="text-muted-foreground">
            Copy any custom page, public/editorial page, template, or error page to an independent URL (including nested paths).
            The copy preserves layout, content, access level, and shared components without touching the original.
            Guarded operational workspaces (/dashboard, server settings, /admin/*) stay locked to their native routes.
          </p>
          {activeRestriction && (
            <p className="rounded border border-amber-500/30 bg-amber-950/20 px-2.5 py-1.5 text-[11px] text-amber-200">
              Current page note: {activeRestriction}
            </p>
          )}
          <div className="grid gap-2 sm:grid-cols-3">
            <label className="space-y-1">Source page
              <select
                aria-label="Source page to duplicate"
                className="h-8 w-full rounded-md border border-border bg-background px-2"
                value={copyTarget ?? ""}
                disabled={!copyTarget}
                onChange={event => {
                  const nextId = event.target.value;
                  setDuplicateTarget(nextId);
                  setDuplicateError("");
                  const suggested = suggestCopyValues(graph.routes[nextId]);
                  setDuplicateTitle(suggested.title);
                  setDuplicatePath(suggested.path);
                }}
              >
                {!copyTarget && <option value="">No eligible pages</option>}
                {customCopyRoutes.length > 0 && (
                  <optgroup label="Custom pages">
                    {customCopyRoutes.map(route => (
                      <option key={route.id} value={route.id}>
                        {route.path} ({route.minAudience === "anonymous" ? "Public" : route.minAudience})
                      </option>
                    ))}
                  </optgroup>
                )}
                {publicBuiltInCopyRoutes.length > 0 && (
                  <optgroup label="Built-in pages">
                    {publicBuiltInCopyRoutes.map(route => (
                      <option key={route.id} value={route.id}>
                        {route.path} — {route.title} ({route.minAudience === "anonymous" ? "Public" : route.minAudience})
                      </option>
                    ))}
                  </optgroup>
                )}
                {templateAndErrorCopyRoutes.length > 0 && (
                  <optgroup label="Templates & fallbacks">
                    {templateAndErrorCopyRoutes.map(route => (
                      <option key={route.id} value={route.id}>
                        {route.builtInKey === "history_detail" ? `${route.path} (Reusable vehicle-detail template)` : `${route.path} — ${route.title}`}
                      </option>
                    ))}
                  </optgroup>
                )}
              </select>
            </label>
            <label className="space-y-1">Copy name
              <Input
                ref={duplicateTitleInputRef}
                aria-label="Duplicate page name"
                className="h-8 text-xs"
                value={duplicateTitle}
                onChange={event => {
                  setDuplicateTitle(event.target.value);
                  if (duplicateError) setDuplicateError("");
                }}
                maxLength={150}
              />
            </label>
            <label className="space-y-1">Copy URL path
              <Input
                aria-label="Duplicate page URL path"
                className="h-8 text-xs font-mono"
                placeholder="/showcase/spring/drop-one"
                value={duplicatePath}
                onChange={event => {
                  setDuplicatePath(event.target.value);
                  if (duplicateError) setDuplicateError("");
                }}
                maxLength={180}
              />
            </label>
          </div>
          {activeCopyRoute && (
            <p className="text-[11px] text-zinc-400">
              Source access: <span className="font-mono text-zinc-200">{activeCopyRoute.minAudience}</span> (never lowered) ·
              Shell: <span className="font-mono text-zinc-200">{graph.shells[activeCopyRoute.shellId]?.name ?? activeCopyRoute.shellId}</span>
              {activeCopyRoute.builtInKey === "history_detail" && " · Copies the reusable vehicle-detail template layout, not a single vehicle snapshot."}
              {activeCopyRoute.builtInKey && !activeCopyRoute.dynamicKey && " · Creates an editable custom page copy initialized from this route's Studio structure (noindex by default)."}
            </p>
          )}
          <label className="flex items-center gap-2 text-[11px] text-zinc-300 cursor-pointer">
            <input
              type="checkbox"
              checked={duplicatePrivateDraft}
              onChange={(e) => setDuplicatePrivateDraft(e.target.checked)}
              className="rounded border-border"
            />
            Start copy as private draft (disabled until ready to publish)
          </label>
          {duplicateError && <p role="alert" className="text-[11px] text-red-400">{duplicateError}</p>}
          <Button type="submit" size="sm" disabled={!copyTarget || !duplicatePath.trim() || !duplicateTitle.trim()}>
            Duplicate page
          </Button>
        </form>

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
          <p className="text-muted-foreground">A listed route is not necessarily an editable native page. Preview coverage does not certify publication parity.</p>
          <div className="max-h-48 space-y-1.5 overflow-y-auto thin-scrollbar pr-1">
            {Object.values(graph.routes)
              .sort((a, b) => a.order - b.order)
              .map((route) => (
                <div key={route.id} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-border bg-card px-2.5 py-2">
                  <div className="min-w-0">
                    <div className="font-mono text-zinc-100">{route.path}</div>
                    <div className="text-[10px] text-muted-foreground">
                      Min Role: {route.minAudience} · Aliases: {route.aliases.length}
                      <span className="block">{studioRouteCoverageLabels[studioRouteCoverage(graph, route)]}</span>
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

        <StudioErrorLayouts graph={graph} onOpen={onOpenErrorDocument} />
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
  const inputId = useId();
  const returnFocusRef = useRef<HTMLElement | null>(null);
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
      <DialogContent className="max-w-lg"
        onOpenAutoFocus={(event) => {
          if (!(event.target instanceof HTMLElement)) return;
          const owner = event.target.ownerDocument;
          const opener = owner.activeElement;
          returnFocusRef.current = opener instanceof HTMLElement && opener !== owner.body && !event.target.contains(opener)
            ? opener : null;
        }}
        onCloseAutoFocus={(event) => {
          const opener = returnFocusRef.current;
          returnFocusRef.current = null;
          if (!opener?.isConnected || opener.matches(":disabled")) return;
          event.preventDefault();
          opener.focus({ preventScroll: true });
        }}>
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
              <Label htmlFor={inputId + "-find"} className="text-[11px]">Find Text</Label>
              <Input id={inputId + "-find"} value={searchText} onChange={(e) => setSearchText(e.target.value)} />
            </div>
            <div className="space-y-1">
              <Label htmlFor={inputId + "-replace"} className="text-[11px]">Replace With</Label>
              <Input id={inputId + "-replace"} value={replaceText} onChange={(e) => setReplaceText(e.target.value)} />
            </div>
          </div>
          <Select value={scope} onValueChange={(v) => setScope(v as "document" | "selection")}>
            <SelectTrigger aria-label="Replacement scope" className="h-8 text-xs"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="document">Active Document ({docNodes.length} nodes)</SelectItem>
              <SelectItem value="selection">Selected Node Only</SelectItem>
            </SelectContent>
          </Select>
          <div role="status" className="rounded-md border border-border bg-zinc-950 p-2.5 text-[11px] text-zinc-300">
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
  backupMatchesSaved,
  recoveryEntries,
  selectedRecoveryKey,
  onSelectRecovery,
  recoveryConflict,
  recoveryComparison,
  localBackupRevision,
  localBackupSavedAt,
  onLoadSyntheticFixture,
  onRestoreLocalBackup,
  onDiscardLocalBackup,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  backupMatchesSaved: boolean;
  recoveryEntries: RecoveryEntry[];
  selectedRecoveryKey?: string;
  onSelectRecovery: (key: string) => void;
  recoveryConflict: boolean;
  recoveryComparison: React.ReactNode;
  localBackupRevision: number | null;
  localBackupSavedAt: number | null;
  onLoadSyntheticFixture: (fixtureId: string) => void;
  onRestoreLocalBackup: () => void;
  onDiscardLocalBackup: () => void;
}) {
  const fixtures = buildSyntheticSandboxFixtures();

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto max-w-4xl">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <FlaskConical className="h-4 w-4" aria-hidden="true" />
            Synthetic Sandbox Fixtures &amp; Draft Recovery
          </DialogTitle>
          <DialogDescription>
            Load isolated synthetic layouts for preview testing, or recover an unsaved browser crash backup.
          </DialogDescription>
        </DialogHeader>

        {recoveryEntries.length > 1 && (
          <label className="grid gap-1 text-sm">
            Recoverable session
            <select aria-label="Recoverable session" className="w-full rounded-md border border-border bg-card p-2" value={selectedRecoveryKey ?? ""}
              onChange={event => onSelectRecovery(event.target.value)}>
              {recoveryEntries.map(({ key, payload }, index) => (
                <option key={key} value={key}>
                  {index + 1}. {key.startsWith("ef-studio-recovery-v3:") ? "Legacy backup" : "Session backup"} · {new Date(payload.savedAt).toLocaleString()} · revision #{payload.documentRevision}
                </option>
              ))}
            </select>
          </label>
        )}
        {recoveryComparison}
        {recoveryConflict && !backupMatchesSaved && localBackupRevision !== null && <p role="alert">The saved version changed. Review both copies before restoring. Restoring only changes the local workspace.</p>}
        {localBackupRevision !== null && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-500/40 bg-amber-950/20 p-3 text-xs text-amber-200">
            <div className="flex items-center gap-2">
              <History className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {backupMatchesSaved ? "Matches the saved draft" : "Local backup"} · revision #{localBackupRevision}
                {localBackupSavedAt ? ` (${new Date(localBackupSavedAt).toLocaleString()})` : ""}.
              </span>
            </div>
            <div className="flex gap-1.5">
              <Button size="sm" variant="secondary" className="h-7 text-[11px]" onClick={() => { onRestoreLocalBackup(); onOpenChange(false); }}>
                Restore Backup
              </Button>
              <Button size="sm" variant="outline" className="h-7 text-[11px]" aria-label="Discard local backup" onClick={onDiscardLocalBackup}>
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
