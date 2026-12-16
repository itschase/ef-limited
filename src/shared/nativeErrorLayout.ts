import type { ErrorDocVariant, GraphNode, SiteGraphDocument } from "./pageGraph";
import { sanitizeNativeEditorialLayout, type NativeEditorialLayout } from "./nativeEditorialLayout";

export type NativeErrorLayout = NativeEditorialLayout;
export const sanitizeNativeErrorLayout = sanitizeNativeEditorialLayout;
export const nativeErrorLayoutVariants = {
  not_found: { status: 404, documentId: "doc-error-not-found", routeId: "route-error-not_found", nodeId: "error-not_found-shell" },
  denied: { status: 403, documentId: "doc-error-denied", routeId: "route-error-denied", nodeId: "error-denied-shell" },
  unavailable: { status: 503, documentId: "doc-error-unavailable", routeId: "route-error-unavailable", nodeId: "error-unavailable-shell" },
} as const;

export function getNativeErrorLayoutAnchor(graph: SiteGraphDocument | undefined, kind: ErrorDocVariant["kind"]) {
  if (!graph || graph.isSyntheticSandbox || !Object.hasOwn(nativeErrorLayoutVariants,kind)) return;
  const spec = nativeErrorLayoutVariants[kind];
  const variant = graph.errorVariants?.[kind];
  if (variant?.kind !== kind || variant.httpStatus !== spec.status || variant.documentId !== spec.documentId) return;
  const route = graph.routes?.[spec.routeId];
  if (!route || route.id !== spec.routeId || route.path !== "/_errors/" + kind ||
      route.documentId !== spec.documentId || route.builtInKey !== "error_" + kind ||
      route.enabled !== true || route.minAudience !== "anonymous" || route.shellId !== "shell-minimal") return;
  const doc = graph.documents?.[spec.documentId];
  if (doc?.id !== spec.documentId || doc.routeId !== spec.routeId ||
      !Array.isArray(doc.rootNodeIds) || !doc.rootNodeIds.includes(spec.nodeId)) return;
  const node = doc.nodes?.[spec.nodeId];
  if (!node || node.id !== spec.nodeId || node.kind !== "error_shell" || node.slotName !== "root" || node.parentId !== null ||
      node.props?.kind !== kind || (node.props.httpStatus !== undefined && node.props.httpStatus !== spec.status) ||
      node.disposition === "explicit_blank" || node.disposition === "intentionally_deleted" ||
      (node.visibleAudiences !== undefined &&
        (!Array.isArray(node.visibleAudiences) || (node.visibleAudiences.length && !node.visibleAudiences.includes("anonymous"))))) return;
  return node;
}

export function resolveNativeErrorLayout(
  source: string | undefined, graph: SiteGraphDocument | undefined, kind: ErrorDocVariant["kind"],
): NativeErrorLayout | undefined {
  if (source !== "published") return;
  return sanitizeNativeErrorLayout(getNativeErrorLayoutAnchor(graph, kind)?.props.nativeErrorLayout);
}

export function projectNativeErrorLayoutProps(graph: SiteGraphDocument, node: GraphNode): GraphNode["props"] {
  if (node.kind !== "error_shell") return {};
  const kind = (Object.keys(nativeErrorLayoutVariants) as ErrorDocVariant["kind"][])
    .find(key => nativeErrorLayoutVariants[key].nodeId === node.id);
  if (!kind || getNativeErrorLayoutAnchor(graph, kind) !== node) return {};
  const layout = sanitizeNativeErrorLayout(node.props?.nativeErrorLayout);
  return layout ? { nativeErrorLayout: layout } : {};
}
