import { useMemo, useState } from "react";
import { getNativeErrorLayoutAnchor, nativeErrorLayoutVariants, resolveNativeErrorLayout } from "../../../shared/nativeErrorLayout";
import { DEFAULT_SITE_PAGES_CONFIG } from "../../../shared/presentation";
import { projectVisitorGraph } from "../../../shared/publicGraphProjection";
import { RouteState } from "@/components/common/RouteState";
import type { ErrorDocVariant, SiteGraphDocument } from "../../../shared/pageGraph";

const FALLBACKS = [
  { kind: "not_found", status: 404, label: "Not found" },
  { kind: "denied", status: 403, label: "Access restricted" },
  { kind: "unavailable", status: 503, label: "Unavailable" },
] as const;

export function resolveStudioErrorDocument(graph: SiteGraphDocument, kind: ErrorDocVariant["kind"]) {
  const spec = FALLBACKS.find(fallback => fallback.kind === kind);
  const variant = graph.errorVariants?.[kind];
  if (!variant || !spec || variant.kind !== kind || variant.httpStatus !== spec.status || !variant.documentId) return null;
  const document = graph.documents[variant.documentId];
  const route = document && graph.routes[document.routeId];
  return document && route && route.enabled && route.documentId === document.id &&
    route.builtInKey === "error_" + kind ? { document, route } : null;
}

export function StudioNativeErrorPreview({ graph, kind, selectedNodeId, onSelectNode }: {
  graph: SiteGraphDocument;
  kind: ErrorDocVariant["kind"];
  selectedNodeId?: string | null;
  onSelectNode?: (nodeId: string) => void;
}) {
  // Preview the selected revision through the same visitor filter as publication.
  // Keep raw nodes available to the inspector, not the native fallback renderer.
  const visitorGraph = useMemo(() => graph.isSyntheticSandbox ? undefined :
    projectVisitorGraph(graph, DEFAULT_SITE_PAGES_CONFIG.home, { routeId: nativeErrorLayoutVariants[kind].routeId }),
    [graph, kind]);
  const rawAnchor = getNativeErrorLayoutAnchor(graph, kind);
  const projectedAnchor = getNativeErrorLayoutAnchor(visitorGraph, kind);
  const selectable = onSelectNode && rawAnchor && rawAnchor.props.visible !== false && rawAnchor.id === projectedAnchor?.id;
  return <RouteState kind={kind} graph={visitorGraph} nativeLayout={resolveNativeErrorLayout("published", visitorGraph, kind)}
    readOnlyActions={Boolean(onSelectNode) || undefined}
    previewSelection={selectable ? { nodeId: rawAnchor.id, selected: selectedNodeId === rawAnchor.id,
      select: () => onSelectNode(rawAnchor.id) } : undefined} />;
}

export function StudioErrorLayouts({ graph, onOpen }: {
  graph: SiteGraphDocument;
  onOpen?: (routeId: string) => void;
}) {
  const [kind, setKind] = useState<ErrorDocVariant["kind"]>("not_found");
  const spec = FALLBACKS.find(fallback => fallback.kind === kind)!;
  const entry = resolveStudioErrorDocument(graph, kind);
  return (
    <section aria-label="Authored HTTP fallback layouts" className="space-y-2 border-t border-border pt-3 text-xs">
      <h3 className="font-semibold text-white">Authored HTTP fallback layouts</h3>
      <label className="flex flex-wrap items-center gap-2">
        Fallback status
        <select aria-label="Fallback status" value={kind} onChange={event => setKind(event.target.value as ErrorDocVariant["kind"])} className="rounded border border-border bg-background p-1">
          {FALLBACKS.map(item => <option key={item.kind} value={item.kind}>HTTP {item.status} · {item.label}</option>)}
        </select>
      </label>
      <p className="text-muted-foreground">These previews are inert. Editing a layout does not change the HTTP status, route access, or when the fallback is served.</p>
      {entry && onOpen ? (
        <button type="button" onClick={() => onOpen(entry.route.id)} className="rounded border border-border px-2 py-1">
          Open HTTP {spec.status} in outline
        </button>
      ) : null}
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="min-w-0 rounded border border-border">
          <h4 className="px-2 py-1 font-medium">Original fallback</h4>
          <div inert className="relative isolate max-h-64 overflow-auto [&>main]:min-h-0">
            <RouteState kind={kind} />
          </div>
        </div>
        <div className="min-w-0 rounded border border-border">
          <h4 className="px-2 py-1 font-medium">Working layout</h4>
          {entry ? (
            <div inert className="relative isolate max-h-64 overflow-auto [&>main]:min-h-0">
              <StudioNativeErrorPreview kind={kind} graph={graph} />
            </div>
          ) : (
            <p role="status" className="px-2 py-3 text-muted-foreground">No compatible working layout is registered for HTTP {spec.status}. The original fallback remains available for reference.</p>
          )}
        </div>
      </div>
    </section>
  );
}
