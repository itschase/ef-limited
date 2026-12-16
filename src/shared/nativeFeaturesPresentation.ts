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
export interface NativeFeaturesSectionAppearance {
  width?: "narrow" | "standard" | "wide";
  spacing?: "compact" | "standard" | "spacious";
  surface?: "plain" | "muted";
}
export type NativeFeaturesPresentation = Partial<Record<NativeFeaturesPresentationKind, NativeFeaturesSectionAppearance>>;

export function sanitizeNativeFeaturesSectionAppearance(input: unknown): NativeFeaturesSectionAppearance | undefined {
  if (!input || typeof input !== "object" || Array.isArray(input)) return;
  const source = input as Record<string, unknown>;
  const own = (key: string) => Object.hasOwn(source,key) ? source[key] : undefined;
  const width = own("width"), spacing = own("spacing"), surface = own("surface");
  const clean: NativeFeaturesSectionAppearance = {};
  if (width === "narrow" || width === "standard" || width === "wide") clean.width = width;
  if (spacing === "compact" || spacing === "standard" || spacing === "spacious") clean.spacing = spacing;
  if (surface === "plain" || surface === "muted") clean.surface = surface;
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

export function resolveNativeFeaturesPresentation(
  source: string | undefined, graph: SiteGraphDocument | undefined,
): NativeFeaturesPresentation | undefined {
  if (source !== "published") return;
  const result: NativeFeaturesPresentation = {};
  for (const key of Object.keys(nativeFeaturesPresentationAnchors) as NativeFeaturesPresentationKind[]) {
    const appearance = sanitizeNativeFeaturesSectionAppearance(getNativeFeaturesPresentationAnchor(graph,key)?.props?.nativeFeaturesAppearance);
    if (appearance) result[key] = appearance;
  }
  return Object.keys(result).length ? result : undefined;
}

export function projectNativeFeaturesPresentationProps(graph: SiteGraphDocument, node: GraphNode): GraphNode["props"] {
  for (const key of Object.keys(nativeFeaturesPresentationAnchors) as NativeFeaturesPresentationKind[]) {
    if (node.id === nativeFeaturesPresentationAnchors[key].nodeId && getNativeFeaturesPresentationAnchor(graph,key) === node) {
      const appearance = sanitizeNativeFeaturesSectionAppearance(node.props?.nativeFeaturesAppearance);
      return appearance ? { nativeFeaturesAppearance: appearance } : {};
    }
  }
  return {};
}
