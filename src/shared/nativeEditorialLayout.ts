import type { GraphNode, SiteGraphDocument } from "./pageGraph";

export const nativeEditorialLayoutRoutes = {
  about: { routeId: "route-about", documentId: "doc-about", nodeId: "about-header", path: "/about" },
  terms: { routeId: "route-terms", documentId: "doc-terms", nodeId: "terms-header", path: "/terms-of-service" },
  privacy: { routeId: "route-privacy", documentId: "doc-privacy", nodeId: "privacy-header", path: "/privacy-policy" },
} as const;

export type NativeEditorialLayoutPage = keyof typeof nativeEditorialLayoutRoutes;
const aboutSecondaryRoots: readonly { id: string; kind: GraphNode["kind"] }[] = [
  { id: "about-mission", kind: "rich_article" },
  { id: "about-workflow", kind: "grid" },
  { id: "about-architecture-disclaimer", kind: "grid" },
  { id: "about-creator-credit", kind: "creator_contact" },
];
export interface NativeEditorialLayout {
  width?: "narrow" | "standard" | "wide";
  spacing?: "compact" | "standard" | "spacious";
  alignment?: "left" | "center";
  surface?: "elevated" | "subtle" | "bordered";
}

export function sanitizeNativeEditorialLayout(input: unknown): NativeEditorialLayout | undefined {
  if (!input || typeof input !== "object" || Array.isArray(input)) return;
  const record = input as Record<string, unknown>;
  const own = (key: string) => Object.hasOwn(record, key) ? record[key] : undefined;
  const [width, spacing, alignment, surface] = ["width", "spacing", "alignment", "surface"].map(own);
  const result: NativeEditorialLayout = {};
  if (width === "narrow" || width === "standard" || width === "wide") result.width = width;
  if (spacing === "compact" || spacing === "standard" || spacing === "spacious") result.spacing = spacing;
  if (alignment === "left" || alignment === "center") result.alignment = alignment;
  if (surface === "elevated" || surface === "subtle" || surface === "bordered") result.surface = surface;
  return Object.keys(result).length ? result : undefined;
}

export function getNativeEditorialLayoutAnchor(graph: SiteGraphDocument | undefined, page: NativeEditorialLayoutPage) {
  const { routeId, documentId, nodeId, path } = nativeEditorialLayoutRoutes[page];
  const route = graph?.routes?.[routeId];
  if (graph?.isSyntheticSandbox || !route || route.id !== routeId || route.path !== path ||
      route.builtInKey !== page || route.documentId !== documentId || route.enabled !== true ||
      route.minAudience !== "anonymous") return;
  const doc = graph?.documents?.[documentId];
  if (doc?.id !== documentId || doc.routeId !== routeId || !Array.isArray(doc.rootNodeIds)) return;
  const candidates: { id: string; kind: GraphNode["kind"] }[] = [{ id: nodeId, kind: "heading" }];
  if (page === "about") candidates.push(...aboutSecondaryRoots);
  const anchors = candidates.flatMap(({id, kind}) => {
    if (!doc.rootNodeIds.includes(id)) return [];
    const node = doc.nodes?.[id];
    if (!node || node.id !== id || node.kind !== kind || node.parentId !== null || node.slotName !== "root" ||
        node.props?.visible === false ||
        node.disposition === "explicit_blank" || node.disposition === "intentionally_deleted" ||
        (node.visibleAudiences !== undefined &&
          (!Array.isArray(node.visibleAudiences) || (node.visibleAudiences.length && !node.visibleAudiences.includes("anonymous"))))) return [];
    return [node];
  });
  // Keep a previous authored anchor stable if the optional About header
  // becomes visible again. The layout control never adds a visible node.
  return anchors.find(node => sanitizeNativeEditorialLayout(node.props?.nativeEditorialLayout)) ?? anchors[0];
}

export function resolveNativeEditorialLayout(
  source: string | undefined, graph: SiteGraphDocument | undefined, page: NativeEditorialLayoutPage,
): NativeEditorialLayout | undefined {
  if (source !== "published") return;
  return sanitizeNativeEditorialLayout(getNativeEditorialLayoutAnchor(graph, page)?.props?.nativeEditorialLayout);
}

export function projectNativeEditorialLayoutProps(graph: SiteGraphDocument, node: GraphNode): GraphNode["props"] {
  const candidate = (Object.keys(nativeEditorialLayoutRoutes) as NativeEditorialLayoutPage[])
    .find(page => nativeEditorialLayoutRoutes[page].nodeId === node.id ||
      (page === "about" && aboutSecondaryRoots.some(root => root.id === node.id)));
  if (!candidate || getNativeEditorialLayoutAnchor(graph, candidate) !== node) return {};
  const layout = sanitizeNativeEditorialLayout(node.props?.nativeEditorialLayout);
  return layout ? { nativeEditorialLayout: layout } : {};
}
