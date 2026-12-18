import { defaultMonitoringInstances } from "./nativeMonitoring";
import { homeMonitoringNodeId, readHomeMonitoringNodes } from "./homeMonitoringNodes";
import { getNativeHomePresentationAnchor, resolveNativeHomeMonitoring } from "./nativeHomePresentation";
import { getNativeEditorialContact } from "./nativeEditorialLayout";
import type { GraphNode, PageGraphDocument, SiteGraphDocument } from "./pageGraph";
import { isFeaturesWidgetSection, isFeaturesWidgetSlot, isFeaturesPreviewsSection, matchFeaturesTab } from "./featuresWidgetPresentation";
import { historyNativeFields, isHistoryNativeInspectorTarget } from "./historyNativePresentation";

export function classifyStudioInspector(graph: SiteGraphDocument, document?: PageGraphDocument, node?: GraphNode) {
  const route = document && graph.routes[document.routeId];
  const active = Boolean(route?.enabled && route.documentId === document?.id && !graph.isSyntheticSandbox);
  const persisted = Boolean(active && node && document?.nodes[node.id]);
  const builtIn = route?.builtInKey;
  const nativePublic = persisted && route?.minAudience === "anonymous" &&
    (!node?.visibleAudiences?.length || node.visibleAudiences.includes("anonymous")) &&
    node?.disposition !== "explicit_blank" && node?.disposition !== "intentionally_deleted";
  const owner = node?.parentId ? document?.nodes[node.parentId] : undefined;
  const homeReleaseHeading = Boolean(nativePublic && builtIn === "home" && route?.path === "/" &&
    document?.id === "doc-home" && node?.id === "home-listings-section" && node.kind === "section" &&
    node.parentId === null && node.slotName === "root" && document.rootNodeIds.includes(node.id));
  const homeReleaseCount = Boolean(nativePublic && builtIn === "home" && route?.path === "/" &&
    document?.id === "doc-home" && node?.id === "home-listings-collection" && node.kind === "collection" &&
    node.parentId === "home-listings-section" && node.slotName === "default" &&
    owner?.kind === "section" && owner.parentId === null && document.rootNodeIds.includes(owner.id) &&
    owner.disposition !== "explicit_blank" && owner.disposition !== "intentionally_deleted" &&
    (!owner.visibleAudiences?.length || owner.visibleAudiences.includes("anonymous")) &&
    node.binding?.providerId === "releases" && node.binding.requiredAudience === "anonymous");
  const featureTab = matchFeaturesTab(node);
  const featuresExample = Boolean(nativePublic && builtIn === "features" && document?.id === "doc-features" && route?.path === "/features" &&
    owner && document.rootNodeIds.includes(owner.id) &&
    owner.disposition !== "explicit_blank" && owner.disposition !== "intentionally_deleted" &&
    (!owner.visibleAudiences?.length || owner.visibleAudiences.includes("anonymous")) &&
    ((isFeaturesWidgetSlot(node) && isFeaturesWidgetSection(owner) && node.props.featuresExampleMode === "widget") ||
      (isFeaturesPreviewsSection(owner) && node && featureTab && featureTab.mode === node.props.featuresExampleMode)));
  const history = Boolean(nativePublic && (builtIn === "history" || builtIn === "history_detail") && document && node &&
    historyNativeFields(document.id, node.id).length && isHistoryNativeInspectorTarget(graph, document, node.id));
  const editorialContact = Boolean(nativePublic && node &&
    (builtIn === "about" || builtIn === "terms" || builtIn === "privacy") &&
    getNativeEditorialContact(graph, builtIn) === node);
  return {
    general: !active ? "preview-only" : builtIn ? "preview-only" : "custom-published",
    manageChangelog: Boolean(active && builtIn === "changelog"),
    homeReleaseHeading, homeReleaseCount, featuresExample, history, editorialContact,
  } as const;
}

/** A rendered monitoring instance can target a retained legacy card or its exact adopted node. */
export function resolveNativeHomeMonitoringSelection(graph: SiteGraphDocument, document: PageGraphDocument | undefined, marker: string | null) {
  const anchor = getNativeHomePresentationAnchor(graph, "monitoring");
  if (!anchor || document?.id !== "doc-home" || document.nodes[anchor.id] !== anchor ||
      !marker?.startsWith("home-monitoring:")) return;
  const cardId = marker.slice("home-monitoring:".length);
  const cards = resolveNativeHomeMonitoring(graph)?.instances ?? defaultMonitoringInstances();
  if (!cards.some(card => card.id === cardId && !card.hidden)) return;
  const nodeId = readHomeMonitoringNodes(graph, anchor)?.some(card => card.id === cardId)
    ? homeMonitoringNodeId(cardId) : anchor.id;
  return { nodeId, cardId };
}

/** Map native Working-canvas markers to their doc-home node IDs. */
export function resolveNativeHomeSelection(graph: SiteGraphDocument, document: PageGraphDocument | undefined, marker: string | null): string | undefined {
  if (!marker || document?.id !== "doc-home") return;
  if (marker === "home-hero-badge" || marker === "home-hero" || marker === "home-hero-actions") {
    const anchor = getNativeHomePresentationAnchor(graph, "hero");
    return anchor && anchor.originTag !== "synthetic_fixture" && document.nodes[anchor.id] === anchor ? anchor.id : undefined;
  }
  if (marker === "home-release-heading" || marker === "home-listings-section") {
    const node = document.nodes["home-listings-section"];
    return node && node.originTag !== "synthetic_fixture" && classifyStudioInspector(graph, document, node).homeReleaseHeading ? node.id : undefined;
  }
  if (
    marker === "home-listings-collection" ||
    marker === "home-listings-item-template" ||
    marker === "home-listings-card-media" ||
    marker === "home-listings-card-title" ||
    marker === "home-listings-card-desc" ||
    marker === "home-listings-card-metadata" ||
    marker === "home-listings-card-price" ||
    marker === "home-listings-card-badge"
  ) {
    const direct = document.nodes[marker];
    if (direct && direct.originTag !== "synthetic_fixture" && direct.disposition !== "explicit_blank" && direct.disposition !== "intentionally_deleted") {
      return direct.id;
    }
    const fallback = document.nodes["home-listings-item-template"];
    return fallback && fallback.originTag !== "synthetic_fixture" ? fallback.id : undefined;
  }
  const mappedId = marker === "home-community-section"
    ? (document.nodes["home-community"] ? "home-community" : marker)
    : marker === "home-commands-section"
      ? (document.nodes["home-slash-commands"] ? "home-slash-commands" : marker)
      : marker;
  if (
    mappedId === "home-features-section" ||
    mappedId === "home-slash-commands" ||
    mappedId === "home-commands-section" ||
    mappedId === "home-community" ||
    mappedId === "home-community-section"
  ) {
    const node = document.nodes[mappedId];
    return node && node.originTag !== "synthetic_fixture" && node.disposition !== "explicit_blank" ? node.id : undefined;
  }
  return;
}
