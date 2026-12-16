import type { GraphNode, SiteGraphDocument } from "./pageGraph";

export const nativeEditorialLayoutRoutes = {
  about: { routeId: "route-about", documentId: "doc-about", nodeId: "about-header", path: "/about" },
  terms: { routeId: "route-terms", documentId: "doc-terms", nodeId: "terms-header", path: "/terms-of-service" },
  privacy: { routeId: "route-privacy", documentId: "doc-privacy", nodeId: "privacy-header", path: "/privacy-policy" },
} as const;

export type NativeEditorialLayoutPage = keyof typeof nativeEditorialLayoutRoutes;
const contactIds = { about: "about-creator-credit", terms: "terms-contact", privacy: "privacy-contact" } as const;
export type ContactBannerHeight = "compact" | "spacious";

export function sanitizeContactBannerHeight(value: unknown): ContactBannerHeight | undefined {
  return value === "compact" || value === "spacious" ? value : undefined;
}

export function getNativeEditorialContact(graph: SiteGraphDocument | undefined, page: NativeEditorialLayoutPage) {
  const { routeId, documentId, path } = nativeEditorialLayoutRoutes[page];
  const route = graph?.routes?.[routeId];
  if (!route || graph?.isSyntheticSandbox || route.id !== routeId || route.path !== path ||
      route.builtInKey !== page || route.documentId !== documentId || route.enabled !== true ||
      route.minAudience !== "anonymous") return;
  const doc = graph?.documents?.[documentId];
  const id = contactIds[page];
  if (doc?.id !== documentId || doc.routeId !== routeId ||
      !Array.isArray(doc.rootNodeIds) || !doc.rootNodeIds.includes(id)) return;
  const node = doc.nodes?.[id];
  if (node?.id !== id || node.kind !== "creator_contact" || node.parentId !== null ||
      node.slotName !== "root" || node.props?.visible === false ||
      node.disposition === "explicit_blank" || node.disposition === "intentionally_deleted" ||
      (node.visibleAudiences !== undefined && (!Array.isArray(node.visibleAudiences) ||
        (node.visibleAudiences.length && !node.visibleAudiences.includes("anonymous"))))) return;
  return node;
}

export function resolveNativeEditorialContactBanner(
  source: string | undefined, graph: SiteGraphDocument | undefined, page: NativeEditorialLayoutPage,
) {
  return source === "published"
    ? sanitizeContactBannerHeight(getNativeEditorialContact(graph, page)?.props?.nativeContactBannerHeight)
    : undefined;
}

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
  const result: GraphNode["props"] = {};
  if (candidate && getNativeEditorialLayoutAnchor(graph, candidate) === node) {
    const layout = sanitizeNativeEditorialLayout(node.props?.nativeEditorialLayout);
    if (layout) result.nativeEditorialLayout = layout;
  }
  const contactPage = (Object.keys(contactIds) as NativeEditorialLayoutPage[]).find(page => contactIds[page] === node.id);
  if (contactPage && getNativeEditorialContact(graph, contactPage) === node) {
    const height = sanitizeContactBannerHeight(node.props?.nativeContactBannerHeight);
    if (height) result.nativeContactBannerHeight = height;
  }
  return result;
}
