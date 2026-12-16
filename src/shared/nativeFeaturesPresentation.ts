import type { GraphNode, SiteGraphDocument } from "./pageGraph";

export const nativeFeaturesPresentationAnchors = {
  header: { nodeId: "features-header", kind: "heading" },
  previews: { nodeId: "features-previews", kind: "widget_preview" },
  workflow: { nodeId: "features-workflow", kind: "grid" },
  metadata_demo: { nodeId: "features-metadata_demo", kind: "section" },
  galleries: { nodeId: "features-galleries", kind: "section" },
  widget_showcase: { nodeId: "features-widget_showcase", kind: "section" },
  archive_showcase: { nodeId: "features-archive_showcase", kind: "section" },
  server_controls: { nodeId: "features-server-controls-grid", kind: "grid" },
  capabilities: { nodeId: "features-capabilities-grid", kind: "grid" },
  slash_commands: { nodeId: "features-slash-commands", kind: "section" },
  cta: { nodeId: "features-cta", kind: "section" },
} as const;

export type NativeFeaturesPresentationKind = keyof typeof nativeFeaturesPresentationAnchors;
export const nativeFeaturesSectionLabels = {
  header: "Features heading",
  previews: "Discord preview tabs",
  workflow: "How it works",
  metadata_demo: "Metadata example",
  galleries: "Vehicle galleries",
  widget_showcase: "Standalone widget",
  archive_showcase: "Drop archive",
  server_controls: "Server setup controls",
  capabilities: "Capabilities",
  slash_commands: "Slash commands",
  cta: "Closing call to action",
} satisfies Record<NativeFeaturesPresentationKind, string>;

export interface NativeFeaturesSectionAppearance {
  width?: "narrow" | "standard" | "wide";
  spacing?: "compact" | "standard" | "spacious";
  surface?: "plain" | "muted";
  galleryImageFit?: "cover" | "contain";
  galleryImageFocus?: "center" | "top" | "bottom" | "left" | "right";
  galleryThumbnailFit?: "cover" | "contain";
}
export type NativeFeaturesPresentation = Partial<Record<NativeFeaturesPresentationKind, NativeFeaturesSectionAppearance>>;

export const nativeFeaturesGalleryFields = {
  galleryImageFit: ["cover", "contain"],
  galleryImageFocus: ["center", "top", "bottom", "left", "right"],
  galleryThumbnailFit: ["cover", "contain"],
} as const;

export function sanitizeNativeFeaturesSectionAppearance(input: unknown, section?: NativeFeaturesPresentationKind): NativeFeaturesSectionAppearance | undefined {
  if (!input || typeof input !== "object" || Array.isArray(input)) return;
  const source = input as Record<string, unknown>;
  const own = (key: string) => Object.hasOwn(source,key) ? source[key] : undefined;
  const width = own("width"), spacing = own("spacing"), surface = own("surface");
  const clean: NativeFeaturesSectionAppearance = {};
  if (width === "narrow" || width === "standard" || width === "wide") clean.width = width;
  if (spacing === "compact" || spacing === "standard" || spacing === "spacious") clean.spacing = spacing;
  if (surface === "plain" || surface === "muted") clean.surface = surface;
  if (section === "galleries") {
    const fit = own("galleryImageFit"), focus = own("galleryImageFocus"), thumbnailFit = own("galleryThumbnailFit");
    if (fit === "cover" || fit === "contain") clean.galleryImageFit = fit;
    if (focus === "center" || focus === "top" || focus === "bottom" || focus === "left" || focus === "right") clean.galleryImageFocus = focus;
    if (thumbnailFit === "cover" || thumbnailFit === "contain") clean.galleryThumbnailFit = thumbnailFit;
  }
  return Object.keys(clean).length ? clean : undefined;
}

export function getNativeFeaturesPresentationAnchor(graph: SiteGraphDocument | undefined, key: NativeFeaturesPresentationKind) {
  if (!Object.hasOwn(nativeFeaturesPresentationAnchors,key)) return;
  const spec = nativeFeaturesPresentationAnchors[key];
  const route = graph?.routes?.["route-features"];
  if (graph?.isSyntheticSandbox || route?.id !== "route-features" || route.path !== "/features" ||
      route.documentId !== "doc-features" || route.builtInKey !== "features" || route.enabled !== true ||
      route.minAudience !== "anonymous") return;
  const doc = graph?.documents?.["doc-features"];
  if (doc?.id !== "doc-features" || doc.routeId !== route.id || !Array.isArray(doc.rootNodeIds) ||
      !doc.rootNodeIds.includes(spec.nodeId)) return;
  const node = doc.nodes?.[spec.nodeId];
  if (!node || node.id !== spec.nodeId || node.kind !== spec.kind || node.parentId !== null || node.slotName !== "root" ||
      node.originTag === "synthetic_fixture" || node.disposition === "explicit_blank" || node.disposition === "intentionally_deleted" ||
      (node.visibleAudiences !== undefined && (!Array.isArray(node.visibleAudiences) ||
        (node.visibleAudiences.length && !node.visibleAudiences.includes("anonymous"))))) return;
  return node;
}

/** Native canvas selection follows the same canonical anchor as publication. */
export function resolveNativeFeaturesSelection(
  graph: SiteGraphDocument, documentId: string | undefined, marker: string | null,
): { section: NativeFeaturesPresentationKind; nodeId: string } | undefined {
  if (documentId !== "doc-features" || !marker?.startsWith("features:")) return;
  const section = marker.slice("features:".length) as NativeFeaturesPresentationKind;
  const node = getNativeFeaturesPresentationAnchor(graph, section);
  if (node) return { section, nodeId: node.id };
}

export function resolveNativeFeaturesPresentation(
  source: string | undefined, graph: SiteGraphDocument | undefined,
): NativeFeaturesPresentation | undefined {
  if (source !== "published") return;
  const result: NativeFeaturesPresentation = {};
  for (const key of Object.keys(nativeFeaturesPresentationAnchors) as NativeFeaturesPresentationKind[]) {
    const appearance = sanitizeNativeFeaturesSectionAppearance(getNativeFeaturesPresentationAnchor(graph,key)?.props?.nativeFeaturesAppearance, key);
    if (appearance) result[key] = appearance;
  }
  return Object.keys(result).length ? result : undefined;
}

export function projectNativeFeaturesPresentationProps(graph: SiteGraphDocument, node: GraphNode): GraphNode["props"] {
  for (const key of Object.keys(nativeFeaturesPresentationAnchors) as NativeFeaturesPresentationKind[]) {
    if (node.id === nativeFeaturesPresentationAnchors[key].nodeId && getNativeFeaturesPresentationAnchor(graph,key) === node) {
      const appearance = sanitizeNativeFeaturesSectionAppearance(node.props?.nativeFeaturesAppearance, key);
      return appearance ? { nativeFeaturesAppearance: appearance } : {};
    }
  }
  return {};
}
