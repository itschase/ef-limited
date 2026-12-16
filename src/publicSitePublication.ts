import { CHANGELOG_NATIVE_HEADING, changelogNativeFields, resolveNativeChangelogCopy } from "./shared/nativeChangelogPresentation";
import { DASHBOARD_SUMMARY_ANCHOR, DASHBOARD_SUMMARY_LAYOUT_PROP, getDashboardSummaryAnchor, sanitizeDashboardSummaryLayout } from "./shared/nativeDashboardSummary";
import { PUBLIC_SHELL_ID, PUBLIC_SHELL_FOOTER, PUBLIC_SHELL_FOOTER_HIDDEN, resolveNativePublicShell } from "./shared/nativePublicShell";
import type { PublicationGraphImpact, PublicationGraphImpactRoute } from "./shared/publicationGraphImpact";
import { migratePresentationToGraph } from "./shared/graphMigration";
import { retainedLegacyCustomRouteIds } from "./shared/legacyCustomRenderer";
import { projectNativeFeaturesPresentationProps, resolveNativeFeaturesPresentation } from "./shared/nativeFeaturesPresentation";
import { projectVisitorGraph } from "./shared/publicGraphProjection";
import { projectNativeHomePresentationProps, resolveNativeHomePresentation } from "./shared/nativeHomePresentation";
import { HOME_MONITORING_CODEC, HOME_MONITORING_INHERITED_TOPOLOGY, HOME_MONITORING_DOC, HOME_MONITORING_NODE, isHomeMonitoringCard } from "./shared/homeMonitoringNodes";
import { monitoringAt, monitoringPlacements } from "./shared/nativeMonitoring";
import { isNativeHomeSectionHidden, resolveHomeSectionOrder } from "./shared/nativeHomeSections";
import { projectNativeErrorLayoutProps, resolveNativeErrorLayout } from "./shared/nativeErrorLayout";
import { projectNativeEditorialLayoutProps, resolveNativeEditorialLayout, resolveNativeEditorialContactBanner } from "./shared/nativeEditorialLayout";
import { HISTORY_BROWSE_DOC, HISTORY_DETAIL_DOC, projectHistoryNativeProps, resolveHistoryNativePresentation, historyNativeFields } from "./shared/historyNativePresentation";
import { HOME_RELEASE_BADGE_NODE, HOME_RELEASE_BADGE_SLOTS, HOME_RELEASE_TEMPLATE, HOME_RELEASE_DOCUMENT, HOME_RELEASE_COLLECTION, HOME_RELEASE_SECTION, projectHomeReleaseProps, resolveHomeReleasePresentation } from "./shared/homeReleasePresentation";
import { FEATURES_WIDGET_DOCUMENT, projectFeaturesPreviewNodeProps, resolveFeaturesWidgetPresentation, resolveFeaturesTabsPresentation } from "./shared/featuresWidgetPresentation";
import {
  createDefaultPresentationConfig,
  normalizeHeroConfig,
  normalizeSitePagesConfig,
  type PresentationConfigBundle,
  type SitePagesConfig,
  type HeroConfig,
} from "./shared/presentation";
import { DEFAULT_LEGAL_CONTENT, LEGAL_CONTENT_VERSION, legalContentErrors, normalizeLegalPageContent } from "./shared/legalContent";
import {
  websiteDraftErrors,
  websitePublicationErrors,
} from "./shared/websiteValidation";
import { type GraphNode, type SiteGraphDocument, type RouteManifestEntry } from "./shared/pageGraph";
import { validateSiteGraph } from "./shared/pageGraphValidation";
import { publicLegacyCustomPages } from "./shared/routePolicy";

export const SITE_STATE_KEY = "website/editor-state-v1.json";
const PREFIX = "website/revisions/";
const MAX_BYTES = 2 * 1024 * 1024;
const HISTORY_LIMIT = 30;
export interface PublicSiteContent {
  version: number;
  updatedAt: number;
  announcements: PresentationConfigBundle["announcements"];
  widgetDefault: PresentationConfigBundle["widgetDefault"];
  hero: HeroConfig;
  pages: SitePagesConfig;
  graph?: SiteGraphDocument;
  legacyCustomRouteIds?: string[];
}
export interface SiteRevision {
  id: string;
  version: number;
  publishedAt: number;
  hash: string;
}
export interface SiteEditorState {
  schema: 1;
  revision: number;
  draftUpdatedAt: number;
  draft: { pages: SitePagesConfig; hero: HeroConfig; graph?: SiteGraphDocument };
  published: PublicSiteContent;
  active: SiteRevision;
  history: SiteRevision[];
  operationalSyncedVersion?: number;
  templateSourceVersion?: number;
}
export class SiteEditorError extends Error {
  constructor(
    message: string,
    public status = 409,
  ) {
    super(message);
  }
}
type SiteEnv = { MEDIA_BUCKET?: R2Bucket };
function encode(value: unknown) {
  const json = JSON.stringify(value);
  if (new TextEncoder().encode(json).byteLength > MAX_BYTES)
    throw new SiteEditorError(
      "Website content is too large. Shorten sections or remove unused modules.",
      400,
    );
  return json;
}
export function projectPublicSite(
  bundle: PresentationConfigBundle,
): PublicSiteContent {
  // Explicit projection: never serialize sessions, editor identity or server configuration.
  return {
    version: bundle.version,
    updatedAt: bundle.updatedAt,
    announcements: bundle.announcements,
    widgetDefault: bundle.widgetDefault,
    hero: normalizeHeroConfig(bundle.hero),
    pages: normalizeSitePagesConfig(bundle.pages),
    ...(bundle.graph ? { graph: bundle.graph } : {}),
  };
}


/** Migrate only the policy copy after verification, without mutating the signed
 * snapshot or publishing any pending editorial draft. */
function currentPolicyCopy(pages: SitePagesConfig): SitePagesConfig {
  const policy = (kind: "terms" | "privacy") => pages[kind].contentVersion === LEGAL_CONTENT_VERSION
    ? pages[kind]
    : normalizeLegalPageContent(pages[kind], DEFAULT_LEGAL_CONTENT[kind], kind);
  return { ...pages, terms: policy("terms"), privacy: policy("privacy") };
}

export function publicSiteView(content: PublicSiteContent): PublicSiteContent {
  const pages = currentPolicyCopy(content.pages);
  const graph = content.graph && !content.graph.isSyntheticSandbox ? content.graph : undefined;
  const visitorGraph = graph ? projectVisitorGraph(graph, pages.home) : undefined;
  const { legacyCustomRouteIds, ...publicFields } = content;
  const publicLegacyIds = legacyCustomRouteIds?.filter(id => Boolean(visitorGraph?.routes[id]));
  return {
    ...publicFields,
    ...(publicLegacyIds?.length ? { legacyCustomRouteIds: publicLegacyIds } : {}),
    pages: {
      ...pages,
      site: {
        ...pages.site,
        ...resolveNativeChangelogCopy(graph, pages.site),
        customPages: publicLegacyCustomPages(pages, graph),
      },
    },
    graph: visitorGraph,
  };
}

const IMPACT_ROUTE_LIMIT = 40;
const IMPACT_FIELD_LIMIT = 600;
const ignoredNativeFields = new Set(["styles", "responsiveStyles", "containerRules", "interactionStyles", "sharedClassIds",
  "variantId", "definitionRef", "tokenContextId", "name", "headingLevel", "altText", "decorative"]);

const asImpactRecord = (value: unknown): Record<string, unknown> => value && typeof value === "object" && !Array.isArray(value)
  ? value as Record<string, unknown> : {};
const impactValue = (value: unknown, path: string[]) => path.reduce((entry, key) =>
  Object.hasOwn(asImpactRecord(entry), key) ? asImpactRecord(entry)[key] : undefined, value);
const sameImpactValue = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

function homeMonitoringLayoutImpact(content: PublicSiteContent) {
  const native = resolveNativeHomePresentation("published", content.graph);
  const home = content.pages.home;
  const order = resolveHomeSectionOrder(home, native?.sections)
    .filter(key => !isNativeHomeSectionHidden(native?.sections, key));
  if (home.showTelemetry === false || !order.includes("telemetry")) return null;
  const instances = native?.monitoring?.instances;
  const cards = monitoringPlacements.map(placement => monitoringAt(instances, placement,
    home.showScheduledCheck !== false, content.pages.site.monitoring.showStatus)
    .map(({ id: _id, placement: _placement, hidden: _hidden, ...appearance }) => appearance));
  const legacy = native?.sections === undefined && instances === undefined;
  const hero = order.indexOf("hero");
  const paired = home.showHero !== false && order.indexOf("telemetry") === hero + 1 &&
    (legacy || (hero >= 0 && cards[0].length > 0));
  // An inherited empty frame can affect placement and spacing even with no visible cards.
  const frame = paired ? (hero < 0 ? "omitted" : "hero") : legacy || cards[0].length ? "standalone" : "none";
  return [frame, cards];
}

const homeMonitoringNodeKeys = new Set(["id", "kind", "name", "parentId", "slotName", "order", "disposition", "props", "originTag"]);
const isPlainHomeMonitoringNode = (node: GraphNode | undefined, id: string) =>
  node?.id === id && isHomeMonitoringCard(node) && node.originTag === "authored" &&
  Object.keys(node).every(key => homeMonitoringNodeKeys.has(key)) &&
  Object.keys(node.props).every(key => key === "nativeHomeMonitoringItem");

function nativeImpactFingerprint(route: RouteManifestEntry, graph: SiteGraphDocument | undefined, content: PublicSiteContent): unknown {
  switch (route.builtInKey) {
    case "home": return [
      resolveNativeHomePresentation("published", graph), resolveHomeReleasePresentation("published", graph),
    ];
    case "features": return [
      resolveNativeFeaturesPresentation("published", graph),
      resolveFeaturesWidgetPresentation("published", graph, content.widgetDefault),
      resolveFeaturesTabsPresentation("published", graph, content.announcements.inStock, content.announcements.soldOut, content.widgetDefault),
    ];
    case "about":
    case "terms":
    case "privacy": return [
      resolveNativeEditorialLayout("published", graph, route.builtInKey),
      resolveNativeEditorialContactBanner("published", graph, route.builtInKey),
    ];
    case "error_not_found":
    case "error_denied":
    case "error_unavailable": {
      const kind = route.builtInKey === "error_not_found" ? "not_found" : route.builtInKey === "error_denied" ? "denied" : "unavailable";
      return resolveNativeErrorLayout("published", graph, kind);
    }
    case "history":
    case "history_detail": {
      const history = resolveHistoryNativePresentation("published", graph);
      const detail = route.builtInKey === "history_detail";
      const docId = detail ? HISTORY_DETAIL_DOC : HISTORY_BROWSE_DOC;
      const read = detail ? history.detail : history.browse;
      return [
        detail ? [history.hideGallery, history.hideTimeline, history.hideDescription] : null,
        Object.keys(graph?.documents[docId]?.nodes ?? {}).sort().flatMap(id =>
          historyNativeFields(docId, id).flatMap(spec => {
            const value = read(id, spec.prop);
            return value === undefined ? [] : [[id, spec.prop, value]];
          })),
      ];
    }
    case "changelog": return [content.pages.site.changelogHeading, content.pages.site.changelogDescription];
    default: return undefined;
  }
}

function knownNativeImpact(route: RouteManifestEntry) {
  return ["home", "features", "history", "history_detail", "about", "terms", "privacy", "changelog",
    "error_not_found", "error_denied", "error_unavailable"].includes(route.builtInKey ?? "");
}

/** Intersect the specific native publisher projections with the already sanitized graph.
 * Generic GraphRenderer fields may be serialized for tooling and are not proof that a
 * native route actually renders them. */
function nativeImpactProps(route: RouteManifestEntry, graph: SiteGraphDocument | undefined, id: string, site: SitePagesConfig["site"]): GraphNode["props"] {
  if (route.builtInKey === "changelog" && id === CHANGELOG_NATIVE_HEADING)
    return Object.fromEntries(changelogNativeFields.map(([prop, field]) => [prop, site[field]]));
  const publicRoute = graph?.routes[route.id];
  if (!graph || publicRoute?.documentId !== route.documentId) return {};
  const nodes = graph.documents[route.documentId]?.nodes;
  const node = nodes?.[id];
  if (!nodes || !node) return {};
  switch (route.builtInKey) {
    case "home": {
      const release = resolveHomeReleasePresentation("published", graph);
      return {
        ...projectNativeHomePresentationProps(graph, node),
        ...projectHomeReleaseProps(node, nodes),
        ...(node.id === HOME_RELEASE_SECTION ? release?.copy : {}),
      };
    }
    case "features": return { ...projectNativeFeaturesPresentationProps(graph, node), ...projectFeaturesPreviewNodeProps(node, nodes) };
    case "history":
    case "history_detail": return projectHistoryNativeProps(route.documentId, node, nodes);
    case "about":
    case "terms":
    case "privacy": return projectNativeEditorialLayoutProps(graph, node);
    case "error_not_found":
    case "error_denied":
    case "error_unavailable": return projectNativeErrorLayoutProps(graph, node);
    default: return {};
  }
}

/** Only the exact untouched first scaffold can keep the graphless publication unchanged. */
function isUntouchedFirstGraphDraft(state: SiteEditorState, scaffold: SiteGraphDocument): boolean {
  const graph = state.draft.graph;
  return Boolean(!state.published.graph && graph && !graph.isSyntheticSandbox &&
    sameImpactValue(state.draft.pages, state.published.pages) &&
    sameImpactValue(state.draft.hero, state.published.hero) &&
    sameImpactValue({ ...graph, documentRevision: scaffold.documentRevision }, scaffold));
}

export function reviewPublicationGraphImpact(state: SiteEditorState): PublicationGraphImpact | undefined {
  const saved = state.draft.graph;
  if (!saved || saved.isSyntheticSandbox || sameImpactValue(state.published.graph, saved)) return undefined;
  // Migration is pure. Comparing to the migrated native baseline prevents a first
  // Save from falsely reporting every scaffold property as an author edit.
  const before = state.published.graph ?? migratePresentationToGraph(state.published);
  if (isUntouchedFirstGraphDraft(state, before)) return { routes: [], truncated: false };
  const previouslyLegacy = new Set(state.published.graph ? state.published.legacyCustomRouteIds :
    state.published.pages.site.customPages.filter(page => page.enabled).map(page => "route-custom-" + page.id));
  const retained = new Set(retainedLegacyCustomRouteIds(state.published, state.draft));
  const publicBefore = publicSiteView({ ...state.published, graph: before });
  const publicAfter = publicSiteView({ ...state.published, ...state.draft, graph: saved });
  const output: PublicationGraphImpact = { routes: [], truncated: false };
  let measured = 0;
  const routeIds = new Set([...Object.keys(before.routes), ...Object.keys(saved.routes)]);
  for (const routeId of routeIds) {
    const oldRoute = before.routes[routeId], newRoute = saved.routes[routeId];
    const route = newRoute ?? oldRoute;
    if (!route || route.isSyntheticFixture) continue;
    const oldDoc = oldRoute && before.documents[oldRoute.documentId];
    const newDoc = newRoute && saved.documents[newRoute.documentId];
    const firstCustomRendererChange = Boolean(newRoute && !newRoute.builtInKey && newRoute.enabled &&
      newRoute.minAudience === "anonymous" && previouslyLegacy.has(routeId) && !retained.has(routeId));
    if (!firstCustomRendererChange && sameImpactValue(oldRoute, newRoute) && sameImpactValue(oldDoc, newDoc)) continue;
    if (output.routes.length >= IMPACT_ROUTE_LIMIT || measured >= IMPACT_FIELD_LIMIT) {
      output.truncated = true;
      break;
    }
    const entry: PublicationGraphImpactRoute = {
      routeId, path: route.path, projectedChanges: 0, nonPublishedChanges: 0, unverifiedChanges: 0, examples: [],
    };
    const isNative = knownNativeImpact(route);
    const nativeChanged = isNative && !sameImpactValue(
      nativeImpactFingerprint(oldRoute ?? route, publicBefore.graph, publicBefore),
      nativeImpactFingerprint(newRoute ?? route, publicAfter.graph, publicAfter),
    );
    const oldPublicDoc = oldRoute && publicBefore.graph?.documents[oldRoute.documentId];
    const newPublicDoc = newRoute && publicAfter.graph?.documents[newRoute.documentId];
    const baselineNativeAnchored = Boolean(oldRoute && newRoute && oldRoute.builtInKey === newRoute.builtInKey &&
      oldRoute.path === newRoute.path && oldRoute.minAudience === newRoute.minAudience &&
      oldRoute.documentId === newRoute.documentId && oldRoute.enabled === newRoute.enabled);
    const note = (field: "projectedChanges" | "nonPublishedChanges" | "unverifiedChanges", location: string) => {
      if (measured >= IMPACT_FIELD_LIMIT) {
        output.truncated = true;
        return;
      }
      measured++;
      entry[field]++;
      if (field !== "projectedChanges" && entry.examples.length < 5)
        entry.examples.push(location.replace(/[^a-zA-Z0-9_.-]/g, "?").slice(0, 160));
    };
    if (firstCustomRendererChange) note("unverifiedChanges","legacyCustomRenderer");
    if (!sameImpactValue(oldRoute,newRoute)) note("unverifiedChanges","route");
    if (!sameImpactValue(oldDoc?.rootNodeIds,newDoc?.rootNodeIds)) note("unverifiedChanges","document.rootNodeIds");
    if (!sameImpactValue(oldDoc?.stateBranches,newDoc?.stateBranches)) note("unverifiedChanges","document.stateBranches");
    if (route.builtInKey === "home" && !sameImpactValue(oldDoc?.nativeHomeSections, newDoc?.nativeHomeSections)) {
      note(!baselineNativeAnchored ? "unverifiedChanges" :
        sameImpactValue(oldPublicDoc?.nativeHomeSections, newPublicDoc?.nativeHomeSections)
          ? "nonPublishedChanges" : "projectedChanges", "document.nativeHomeSections");
    }
    const monitoringOwner = baselineNativeAnchored && route.builtInKey === "home" && oldDoc?.id === HOME_MONITORING_DOC &&
      oldDoc.nodes[HOME_MONITORING_NODE]?.kind === "counters" &&
      newDoc?.nodes[HOME_MONITORING_NODE]?.kind === "counters";
    const cardsChanged = monitoringOwner && !sameImpactValue(
      resolveNativeHomePresentation("published", publicBefore.graph)?.monitoring?.instances,
      resolveNativeHomePresentation("published", publicAfter.graph)?.monitoring?.instances,
    );
    if (cardsChanged && !sameImpactValue(homeMonitoringLayoutImpact(publicBefore), homeMonitoringLayoutImpact(publicAfter)))
      note("projectedChanges", "document.homeMonitoringCards");
    for (const id of new Set([...Object.keys(oldDoc?.nodes ?? {}), ...Object.keys(newDoc?.nodes ?? {})])) {
      if (measured >= IMPACT_FIELD_LIMIT) { output.truncated = true; break; }
      const oldNode = oldDoc?.nodes[id], newNode = newDoc?.nodes[id];
      if (sameImpactValue(oldNode,newNode)) continue;
      const pubOld = oldPublicDoc?.nodes[id], pubNew = newPublicDoc?.nodes[id];
      if (!oldNode || !newNode) {
        if (!(monitoringOwner && isPlainHomeMonitoringNode(oldNode ?? newNode, id)))
          note("unverifiedChanges", "nodes." + id);
        continue;
      }
      if (monitoringOwner && isPlainHomeMonitoringNode(oldNode, id) && isPlainHomeMonitoringNode(newNode, id)) continue;
      const oldProps = isNative ? nativeImpactProps(oldRoute ?? route,publicBefore.graph,id,publicBefore.pages.site) : pubOld?.props;
      const newProps = isNative ? nativeImpactProps(newRoute ?? route,publicAfter.graph,id,publicAfter.pages.site) : pubNew?.props;
      const walk = (left: unknown,right: unknown,path: string[]) => {
        if (sameImpactValue(left,right)) return;
        if (measured >= IMPACT_FIELD_LIMIT) { output.truncated = true; return; }
        const leftObj = asImpactRecord(left), rightObj = asImpactRecord(right);
        const keys = new Set([...Object.keys(leftObj), ...Object.keys(rightObj)]);
        if (path.length <= 2 && keys.size && (path.length === 0 || path[0] === "props") &&
            !Array.isArray(left) && !Array.isArray(right)) {
          for (const key of keys) walk(leftObj[key], rightObj[key], [...path,key]);
          return;
        }
        const label = ["nodes", id, ...path].join(".");
        const key = path[0];
        if (route.id === "route-dashboard" && id === DASHBOARD_SUMMARY_ANCHOR &&
            key === "props" && path[1] === DASHBOARD_SUMMARY_LAYOUT_PROP && path.length === 2) {
          // This guard-specific read never passes through the anonymous graph.
          // Report only the count, not the preference or private route content.
          const oldAnchor = getDashboardSummaryAnchor(before), newAnchor = getDashboardSummaryAnchor(saved);
          const changed = !sameImpactValue(
            sanitizeDashboardSummaryLayout(oldAnchor?.props[DASHBOARD_SUMMARY_LAYOUT_PROP]),
            sanitizeDashboardSummaryLayout(newAnchor?.props[DASHBOARD_SUMMARY_LAYOUT_PROP]),
          );
          note(!baselineNativeAnchored || !oldAnchor || !newAnchor ? "unverifiedChanges" :
            changed ? "projectedChanges" : "nonPublishedChanges", label);
          return;
        }
        // Pure editor metadata is not a saved rendering edit.
        if (["originTag", "legacySourceKey", "locked", "schemaVersion"].includes(key)) return;
        if (monitoringOwner && id === HOME_MONITORING_NODE && key === "props" &&
            ((path[1] === HOME_MONITORING_CODEC && [undefined, 1].includes(left as number | undefined) &&
                [undefined, 1].includes(right as number | undefined)) ||
              (path[1] === HOME_MONITORING_INHERITED_TOPOLOGY && [undefined, 1].includes(left as number | undefined) &&
                [undefined, 1].includes(right as number | undefined)) ||
              (path[1] === "nativeHomeMonitoring" && path[2] === "instances"))) return;
        const projected = key === "props" ? !sameImpactValue(impactValue(oldProps,path.slice(1)), impactValue(newProps,path.slice(1))) :
          !sameImpactValue(impactValue(pubOld,path),impactValue(pubNew,path));
        if (isNative) {
          if (route.builtInKey === "home" && id === HOME_RELEASE_TEMPLATE && key === "props" &&
              path[1] === "homeReleaseBadgePlacement" && baselineNativeAnchored &&
              HOME_RELEASE_BADGE_SLOTS.includes(newPublicDoc?.nodes[HOME_RELEASE_BADGE_NODE]?.slotName ?? "")) {
            // Replacing an old stored selector with a move does not count twice.
            return;
          }
          else if (key === "props" && projected && nativeChanged && baselineNativeAnchored) note("projectedChanges",label);
          else if (key === "props" && !projected && baselineNativeAnchored &&
            !["kind", "httpStatus", "anchorId"].includes(path[1] ?? "") &&
            /^([A-Za-z0-9_-]+)$/.test(path[1] ?? "")) note("nonPublishedChanges",label);
          else if (ignoredNativeFields.has(key) && baselineNativeAnchored) note("nonPublishedChanges",label);
          else if (route.builtInKey === "home" && id === HOME_RELEASE_BADGE_NODE && key === "slotName" &&
            baselineNativeAnchored && projected) {
            const oldBadge = resolveHomeReleasePresentation("published", publicBefore.graph)?.cardSlots?.badge ?? "media";
            const newBadge = resolveHomeReleasePresentation("published", publicAfter.graph)?.cardSlots?.badge ?? "media";
            if (oldBadge !== newBadge) note("projectedChanges", label);
          }
          else if (route.builtInKey === "home" && id === HOME_RELEASE_COLLECTION && key === "binding" &&
            !sameImpactValue(resolveHomeReleasePresentation("published",publicBefore.graph)?.limit,
              resolveHomeReleasePresentation("published",publicAfter.graph)?.limit)) note("projectedChanges",label);
          else note("unverifiedChanges",label);
        } else if (!route.builtInKey && (pubOld || pubNew)) {
          note(projected ? "projectedChanges" : "nonPublishedChanges",label);
        } else note("unverifiedChanges",label);
      };
      walk(oldNode,newNode,[]);
    }
    if (entry.projectedChanges + entry.nonPublishedChanges + entry.unverifiedChanges) output.routes.push(entry);
  }

  // Only classify the narrow footer-slot contract; do not infer the effect of
  // arbitrary shell edits, navigation changes, or non-native consumers.
  function footerMarkerInput(graph: SiteGraphDocument) {
    const shell = graph.shells[PUBLIC_SHELL_ID];
    const node = shell?.nodes[PUBLIC_SHELL_FOOTER];
    if (!shell || shell.id !== PUBLIC_SHELL_ID || shell.kind !== "public" ||
        !Array.isArray(shell.footerNodeIds) || shell.footerNodeIds.filter(id => id === PUBLIC_SHELL_FOOTER).length !== 1 ||
        !Array.isArray(shell.headerNodeIds) || shell.headerNodeIds.includes(PUBLIC_SHELL_FOOTER) || node?.id !== PUBLIC_SHELL_FOOTER ||
        node.kind !== "footer" || node.parentId !== null || node.slotName !== "footer" || node.locked ||
        node.disposition === "explicit_blank" || node.disposition === "intentionally_deleted" ||
        !node.props || (node.visibleAudiences !== undefined && (!Array.isArray(node.visibleAudiences) ||
          (node.visibleAudiences.length && !node.visibleAudiences.includes("anonymous"))))) return;
    const marker = node.props[PUBLIC_SHELL_FOOTER_HIDDEN];
    if (marker !== undefined && (!Array.isArray(marker) || marker.length > 80 ||
        marker.some(id => typeof id !== "string" || !id || id.length > 160 || /[\u0000-\u001f\u007f]/.test(id)) ||
        new Set(marker).size !== marker.length)) return;
    const props = { ...node.props };
    delete props[PUBLIC_SHELL_FOOTER_HIDDEN];
    const remainder = { ...shell, nodes: { ...shell.nodes, [node.id]: { ...node, props } } };
    return { marker, remainder };
  }
  const oldFooter = footerMarkerInput(before);
  const newFooter = footerMarkerInput(saved);
  const navBefore = publicBefore.pages.site.navigation;
  const navAfter = publicAfter.pages.site.navigation;
  const knownFooterDelta = oldFooter && newFooter &&
    !sameImpactValue(oldFooter.marker, newFooter.marker) &&
    sameImpactValue(oldFooter.remainder, newFooter.remainder) && sameImpactValue(navBefore, navAfter);
  let otherPublicFooterConsumers = false;
  if (knownFooterDelta) {
    const beforeLinks = resolveNativePublicShell("published", publicBefore.graph, navBefore).footerLinks;
    const afterLinks = resolveNativePublicShell("published", publicAfter.graph, navAfter).footerLinks;
    if (!sameImpactValue(beforeLinks, afterLinks)) {
      const measuredFooterRoutes = new Set<string>();
      for (const [key, path] of [["home", "/"], ["features", "/features"], ["about", "/about"]] as const) {
        const id = "route-" + key, documentId = "doc-" + key;
        const stableNativeConsumer = (graph: SiteGraphDocument) => {
          const route = graph.routes[id];
          return route?.id === id && route.path === path && route.builtInKey === key &&
            route.documentId === documentId && graph.documents[documentId]?.routeId === id &&
            route.shellId === PUBLIC_SHELL_ID && route.minAudience === "anonymous" &&
            route.enabled === true && !route.isSyntheticFixture;
        };
        if (!stableNativeConsumer(before) || !stableNativeConsumer(saved)) continue;
        let entry = output.routes.find(item => item.routeId === id);
        if (measured >= IMPACT_FIELD_LIMIT || (!entry && output.routes.length >= IMPACT_ROUTE_LIMIT)) {
          output.truncated = true;
          break;
        }
        if (!entry) {
          entry = { routeId: id, path, projectedChanges: 0, nonPublishedChanges: 0, unverifiedChanges: 0, examples: [] };
          output.routes.push(entry);
        }
        measured++;
        measuredFooterRoutes.add(id);
        entry.projectedChanges++;
        if (entry.examples.length < 5) entry.examples.push("Shared footer link visibility");
      }
      otherPublicFooterConsumers = Object.values(saved.routes).some(route =>
        !measuredFooterRoutes.has(route.id) && route.enabled === true && route.minAudience === "anonymous" &&
        route.shellId === PUBLIC_SHELL_ID && !route.isSyntheticFixture &&
        saved.documents[route.documentId]?.routeId === route.id);
    }
  }

  // A shared definition or shell can affect many pages. Without a route-local
  // witness, report that it changed but never guess its distribution or impact.
  const shared = ["definitions", "shells", "tokenSets", "sharedClasses", "collections", "errorVariants", "curatedAnnotations", "activeTokenSetId"] as const;
  const changedShared = shared.filter(key => {
    if (key !== "shells" || !knownFooterDelta) return !sameImpactValue(before[key], saved[key]);
    const withoutPublic = (graph: SiteGraphDocument) => Object.fromEntries(
      Object.entries(graph.shells).filter(([id]) => id !== PUBLIC_SHELL_ID));
    return !sameImpactValue(withoutPublic(before), withoutPublic(saved));
  });
  const unverifiedSharedCount = changedShared.length + Number(otherPublicFooterConsumers);
  if (unverifiedSharedCount) {
    if (output.routes.length >= IMPACT_ROUTE_LIMIT || measured + unverifiedSharedCount > IMPACT_FIELD_LIMIT) output.truncated = true;
    else output.routes.push({ routeId: "shared", path: "Shared site graph", projectedChanges: 0,
      nonPublishedChanges: 0, unverifiedChanges: unverifiedSharedCount, examples: [...(otherPublicFooterConsumers ? ["Other public footer consumers"] : []), ...changedShared].slice(0,5) });
  }
  return output;
}

async function digest(value: unknown) {
  return Array.from(
    new Uint8Array(
      await crypto.subtle.digest(
        "SHA-256",
        new TextEncoder().encode(encode(value)),
      ),
    ),
  )
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}
async function readJson(
  bucket: R2Bucket,
  key: string,
): Promise<{ value: unknown; etag: string } | null> {
  const object = await bucket.get(key);
  if (!object) return null;
  if (object.size > MAX_BYTES) {
    await object.body.cancel();
    throw new SiteEditorError(
      "Saved website content exceeds the supported size.",
      503,
    );
  }
  return {
    value: JSON.parse(new TextDecoder().decode(await object.arrayBuffer())),
    etag: object.etag,
  };
}
function validContent(value: any): value is PublicSiteContent {
  return (
    value &&
    Number.isSafeInteger(value.version) &&
    value.hero &&
    value.pages &&
    ["home", "features", "about", "site", "privacy", "terms"].every(
      (key) => value.pages[key] && typeof value.pages[key] === "object",
    ) &&
    value.announcements?.inStock &&
    value.announcements?.soldOut &&
    value.widgetDefault
  );
}
export async function readSiteState(
  env: SiteEnv,
): Promise<{ state: SiteEditorState; etag: string } | null> {
  if (!env.MEDIA_BUCKET) return null;
  const saved = await readJson(env.MEDIA_BUCKET, SITE_STATE_KEY);
  if (!saved) return null;
  const state = saved.value as SiteEditorState;
  if (
    state.schema !== 1 ||
    !Number.isSafeInteger(state.revision) ||
    !validContent(state.published) ||
    !state.draft?.pages ||
    !state.draft.hero ||
    !Array.isArray(state.history) ||
    !state.active?.id
  )
    throw new SiteEditorError(
      "Saved website publication needs repair. Existing content has not been replaced.",
      503,
    );
  if (
    state.active.version !== state.published.version ||
    (await digest(state.published)) !== state.active.hash
  )
    throw new SiteEditorError(
      "The website publication could not be verified. Existing content has not been replaced.",
      503,
    );
  return { state, etag: saved.etag };
}
export async function readPublishedSite(
  env: SiteEnv,
): Promise<PublicSiteContent | null> {
  return (await readSiteState(env))?.state.published ?? null;
}
function requireBucket(env: SiteEnv): R2Bucket {
  if (!env.MEDIA_BUCKET)
    throw new SiteEditorError(
      "Website publishing storage is unavailable. Your current publication is unchanged.",
      503,
    );
  return env.MEDIA_BUCKET;
}
async function immutableRevision(
  bucket: R2Bucket,
  content: PublicSiteContent,
): Promise<SiteRevision> {
  const revision = {
    id: crypto.randomUUID(),
    version: content.version,
    publishedAt: Date.now(),
    hash: await digest(content),
  };
  const key = PREFIX + revision.id + ".json";
  const result = await bucket.put(
    key,
    encode({ schema: 1, revision, content }),
    {
      onlyIf: { etagDoesNotMatch: "*" },
      httpMetadata: { contentType: "application/json" },
    },
  );
  if (!result)
    throw new SiteEditorError(
      "Could not store the website revision. Please retry.",
      503,
    );
  const verify = await readJson(bucket, key);
  if (
    !verify ||
    (await digest((verify.value as any).content)) !== revision.hash
  )
    throw new SiteEditorError(
      "Website revision verification failed. Your current publication is unchanged.",
      503,
    );
  return revision;
}
export async function ensureSiteState(
  env: SiteEnv,
  loadCurrent: () => Promise<PresentationConfigBundle>,
) {
  const found = await readSiteState(env);
  if (found) return found;
  const bucket = requireBucket(env);
  // Bootstrap only from a successful read of the currently published configuration.
  // A D1 exception is propagated; it must never turn into approval of factory defaults.
  const content = projectPublicSite(await loadCurrent());
  const active = await immutableRevision(bucket, content);
  const state: SiteEditorState = {
    schema: 1,
    revision: 1,
    draftUpdatedAt: Date.now(),
    draft: { pages: content.pages, hero: content.hero, ...(content.graph ? { graph: content.graph } : {}) },
    published: content,
    active,
    history: [active],
    operationalSyncedVersion: content.version,
    templateSourceVersion: content.version,
  };
  await bucket.put(SITE_STATE_KEY, encode(state), {
    onlyIf: { etagDoesNotMatch: "*" },
    httpMetadata: { contentType: "application/json" },
  });
  const saved = await readSiteState(env);
  if (!saved)
    throw new SiteEditorError(
      "Website initialization could not be confirmed. Please retry.",
      503,
    );
  return saved;
}
export function editorBundle(state: SiteEditorState): PresentationConfigBundle {
  const bundle = {
    ...createDefaultPresentationConfig(),
    ...state.published,
    pages: currentPolicyCopy(state.draft.pages),
    hero: state.draft.hero,
  };
  // A graphless saved draft is a legacy source, not a reference to the active graph.
  if (state.draft.graph) bundle.graph = state.draft.graph;
  else delete bundle.graph;
  const retained = retainedLegacyCustomRouteIds(state.published, state.draft);
  if (retained.length) bundle.legacyCustomRouteIds = retained;
  else delete bundle.legacyCustomRouteIds;
  return bundle;
}
export function publicationSummary(state: SiteEditorState, detailed = true) {
  const changes: { field: string; before: string; after: string }[] = [];
  const compare = (before: unknown, after: unknown, path: string[]) => {
    if (JSON.stringify(before) === JSON.stringify(after) || changes.length >= 200) return;
    if (before && after && typeof before === "object" && typeof after === "object") {
      for (const key of new Set([...Object.keys(before), ...Object.keys(after)])) compare((before as Record<string, unknown>)[key], (after as Record<string, unknown>)[key], [...path, key]);
    } else changes.push({ field: path.join(" › ").replace(/([a-z])([A-Z])/g, "$1 $2"), before: String(before === undefined ? "Not set" : typeof before === "object" ? JSON.stringify(before) : before).slice(0, 800), after: String(after === undefined ? "Removed" : typeof after === "object" ? JSON.stringify(after) : after).slice(0, 800) });
  };
  if (detailed) {
    compare(
      {
        pages: state.published.pages,
        hero: state.published.hero,
        ...(state.published.graph ? { graph: state.published.graph } : {}),
      },
      state.draft,
      [],
    );
  }
  let graphImpact: PublicationGraphImpact | undefined;
  if (detailed) {
    try { graphImpact = reviewPublicationGraphImpact(state); } catch { /* impact review is optional, not a publication gate */ }
  }
  return {
    ...(detailed ? { changes, ...(graphImpact ? { graphImpact } : {}) } : {}),
    revision: state.revision,
    active: state.active,
    draftUpdatedAt: state.draftUpdatedAt,
    history: state.history,
    changedPages: Object.keys(state.draft.pages).filter(
      (key) =>
        JSON.stringify(state.draft.pages[key as keyof SitePagesConfig]) !==
        JSON.stringify(state.published.pages[key as keyof SitePagesConfig]),
    ),
    operationalSyncPending:
      state.operationalSyncedVersion !== state.published.version,
    hasDraft:
      JSON.stringify(state.draft) !==
      JSON.stringify({
        pages: state.published.pages,
        hero: state.published.hero,
        ...(state.published.graph ? { graph: state.published.graph } : {}),
      }),
    pageCount: 5 + state.draft.pages.site.customPages.length,
    moduleCount: [
      state.draft.pages.home,
      state.draft.pages.features,
      state.draft.pages.about,
    ].reduce(
      (count, page) =>
        count +
        (page.sectionOrder?.length || 0) +
        (page.extraSections?.length || 0),
      0,
    ),
  };
}
export async function markSiteOperationalSync(env: SiteEnv, version: number) {
  const saved = await readSiteState(env);
  if (!saved || saved.state.published.version !== version)
    throw new SiteEditorError(
      "A newer publication is waiting to synchronize. Retry synchronization.",
    );
  return replaceState(
    env,
    { ...saved.state, operationalSyncedVersion: version },
    saved.etag,
  );
}
async function replaceState(
  env: SiteEnv,
  state: SiteEditorState,
  etag: string,
) {
  const bucket = requireBucket(env);
  let result;
  try {
    result = await bucket.put(SITE_STATE_KEY, encode(state), {
      onlyIf: { etagMatches: etag },
      httpMetadata: { contentType: "application/json" },
    });
  } catch {
    const confirmed = await readSiteState(env).catch(() => null);
    if (confirmed && JSON.stringify(confirmed.state) === JSON.stringify(state))
      return confirmed.state;
    throw new SiteEditorError(
      "The save outcome could not be confirmed. Reload before retrying; the active publication may have changed.",
      503,
    );
  }
  if (!result)
    throw new SiteEditorError(
      "This draft changed in another tab. Reload before saving; your local edits are still here.",
    );
  return state;
}
export async function saveSiteDraft(
  env: SiteEnv,
  expected: number,
  patch: { pages?: Partial<SitePagesConfig>; hero?: HeroConfig; graph?: SiteGraphDocument },
) {
  const saved = await readSiteState(env);
  if (!saved || saved.state.revision !== expected)
    throw new SiteEditorError(
      "This draft changed in another tab. Reload before saving; your local edits are still here.",
    );
  if (!patch || typeof patch !== "object" || (!patch.pages && !patch.hero && !patch.graph))
    throw new SiteEditorError("No page changes were provided.", 400);
  if (
    patch.pages !== undefined &&
    (!patch.pages ||
      typeof patch.pages !== "object" ||
      Array.isArray(patch.pages))
  )
    throw new SiteEditorError("Page changes must be an object.", 400);
  if (patch.graph !== undefined) {
    if (!patch.graph || patch.graph.schemaVersion !== 2 || typeof patch.graph.routes !== "object") {
      throw new SiteEditorError("Page graph payload must be schemaVersion 2.", 400);
    }
    if (patch.graph.isSyntheticSandbox) {
      throw new SiteEditorError("Synthetic sandbox fixtures cannot be saved to persistent site drafts.", 400);
    }
    const graphErrors = validateSiteGraph(patch.graph).filter((i) => i.severity === "error");
    if (graphErrors.length > 0) {
      throw new SiteEditorError(graphErrors.map((e) => e.message).join(" "), 400);
    }
  }
  const draftErrors = websiteDraftErrors(patch.pages);
  if (draftErrors.length) throw new SiteEditorError(draftErrors.join(" "), 400);
  const minutes = patch.pages?.site?.storeCheckIntervalMinutes;
  if (
    minutes !== undefined &&
    (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440)
  )
    throw new SiteEditorError(
      "Expected check interval must be from 1 to 1,440 minutes.",
      400,
    );
  const pages = normalizeSitePagesConfig(
    { ...saved.state.draft.pages, ...patch.pages },
    saved.state.draft.pages,
  );
  const hero = patch.hero
    ? normalizeHeroConfig(patch.hero)
    : saved.state.draft.hero;
  const graph = patch.graph !== undefined ? patch.graph : saved.state.draft.graph;
  return replaceState(
    env,
    {
      ...saved.state,
      revision: expected + 1,
      draftUpdatedAt: Date.now(),
      draft: { pages, hero, ...(graph ? { graph } : {}) },
    },
    saved.etag,
  );
}

/** Home is the first bounded publication scope; the graph stays at its active revision. */
function scopedHomeCandidate(state: SiteEditorState): SiteEditorState["draft"] {
  const { draft, published } = state;
  const inputs = (graph: SiteGraphDocument | undefined) => {
    if (!graph) return undefined;
    const { documents, documentRevision, migrationLedger, sourceLegacyDigest, ...shared } = graph;
    // Other built-in documents can remain private. Shared data/definitions and route
    // topology are conservatively treated as dependencies instead of guessing impact.
    return { shared, home: documents[graph.routes["route-home"]?.documentId ?? "doc-home"] };
  };
  if (JSON.stringify(inputs(draft.graph)) !== JSON.stringify(inputs(published.graph)))
    throw new SiteEditorError(
      "Home or its shared graph dependencies have pending changes. Review those separately before publishing Home.",
    );
  if (
    JSON.stringify(draft.pages.home) === JSON.stringify(published.pages.home) &&
    JSON.stringify(draft.hero) === JSON.stringify(published.hero)
  ) throw new SiteEditorError("There are no saved Home or Hero changes to publish.", 400);
  return {
    pages: { ...published.pages, home: draft.pages.home },
    hero: draft.hero,
    ...(published.graph ? { graph: published.graph } : {}),
  };
}

/** Read-only review binds the exact payload and active revision to the next write. */
export async function prepareScopedHomePublish(state: SiteEditorState) {
  const candidate = scopedHomeCandidate(state);
  validatePublicationDraft(candidate);
  const scope = "home" as const;
  const revision = state.revision;
  return {
    scope,
    revision,
    digest: await digest({ scope, revision, active: state.active, candidate }),
    homeChanged: JSON.stringify(candidate.pages.home) !== JSON.stringify(state.published.pages.home),
    heroChanged: JSON.stringify(candidate.hero) !== JSON.stringify(state.published.hero),
  };
}

export async function publishScopedHome(env: SiteEnv, expected: number, expectedDigest: string) {
  const saved = await readSiteState(env);
  if (!saved || saved.state.revision !== expected)
    throw new SiteEditorError(
      "The website changed in another tab. Reload and review before publishing.",
    );
  const review = await prepareScopedHomePublish(saved.state);
  if (expectedDigest !== review.digest)
    throw new SiteEditorError("The Home review no longer matches. Review the saved changes again before publishing.");
  return activateSiteDraft(env, saved, scopedHomeCandidate(saved.state), true);
}


export async function publishSite(
  env: SiteEnv,
  expected: number,
  restoreId?: string,
) {
  const saved = await readSiteState(env);
  if (!saved || saved.state.revision !== expected)
    throw new SiteEditorError(
      "The website changed in another tab. Reload and review before publishing.",
    );
  let draft = saved.state.draft;
  let archivedLegacyRouteIds: string[] | undefined;
  if (restoreId) {
    const revision = saved.state.history.find((item) => item.id === restoreId);
    if (!revision)
      throw new SiteEditorError("That revision is no longer available.", 404);
    const old = (
      await readJson(requireBucket(env), PREFIX + restoreId + ".json")
    )?.value as any;
    if (
      !validContent(old?.content) ||
      (await digest(old.content)) !== revision.hash
    )
      throw new SiteEditorError(
        "The selected revision could not be verified.",
        503,
      );
    archivedLegacyRouteIds = old.content.legacyCustomRouteIds ?? [];
    draft = {
      pages: old.content.pages,
      hero: old.content.hero,
      ...(old.content.graph ? { graph: old.content.graph } : {}),
    };
  }
  // Do not activate an untouched scaffold merely by pressing Publish.
  if (!restoreId && !saved.state.published.graph && draft.graph &&
      isUntouchedFirstGraphDraft(saved.state, migratePresentationToGraph(saved.state.published))) {
    const { graph: _scaffold, ...legacyDraft } = draft;
    draft = legacyDraft;
  }
  validatePublicationDraft(draft);
  const preserveDraft = Boolean(restoreId) && publicationSummary(saved.state, false).hasDraft;
  return activateSiteDraft(env, saved, draft, preserveDraft, archivedLegacyRouteIds);
}

function validatePublicationDraft(draft: SiteEditorState["draft"]) {
  if (draft.graph?.isSyntheticSandbox) {
    throw new SiteEditorError("Synthetic sandbox fixtures cannot be published.", 400);
  }
  const graphErrors = draft.graph
    ? validateSiteGraph(draft.graph).filter((i) => i.severity === "error").map((i) => i.message)
    : [];
  const errors = [
    ...legalContentErrors(draft.pages),
    ...websitePublicationErrors(draft.pages),
    ...graphErrors,
  ];
  if (errors.length) throw new SiteEditorError(errors.join(" "), 400);
}

async function activateSiteDraft(
  env: SiteEnv,
  saved: NonNullable<Awaited<ReturnType<typeof readSiteState>>>,
  draft: SiteEditorState["draft"],
  preserveDraft: boolean,
  archivedLegacyRouteIds?: string[],
) {
  const expected = saved.state.revision;
  const content: PublicSiteContent = {
    ...saved.state.published,
    pages: draft.pages,
    hero: draft.hero,
    ...(draft.graph ? { graph: draft.graph } : {}),
    version: Math.max(Date.now(), saved.state.published.version + 1),
    updatedAt: Date.now(),
  };
  if (!draft.graph) delete content.graph;
  const retained = archivedLegacyRouteIds ?? retainedLegacyCustomRouteIds(saved.state.published, draft);
  if (draft.graph && retained.length) content.legacyCustomRouteIds = retained;
  else delete content.legacyCustomRouteIds;
  const active = await immutableRevision(requireBucket(env), content);
  const history = [active, ...saved.state.history].slice(0, HISTORY_LIMIT);
  const state = await replaceState(
    env,
    {
      ...saved.state,
      revision: expected + 1,
      draftUpdatedAt: preserveDraft ? saved.state.draftUpdatedAt : Date.now(),
      draft: preserveDraft ? saved.state.draft : draft,
      published: content,
      active,
      history,
    },
    saved.etag,
  );
  // A failed cleanup cannot roll back a completed activation. Orphaned revisions
  // from interrupted publications contain public content only and remain private.
  for (const old of saved.state.history.slice(HISTORY_LIMIT - 1))
    await requireBucket(env)
      .delete(PREFIX + old.id + ".json")
      .catch(() => console.warn("Website revision cleanup is pending."));
  return state;
}

/** Existing Discord template saves also update their public previews, without publishing page drafts. */
export async function syncPublishedSiteTemplates(
  env: SiteEnv,
  bundle: PresentationConfigBundle,
) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const saved = await readSiteState(env);
    if (!saved || (saved.state.templateSourceVersion ?? 0) >= bundle.version)
      return;
    const changed =
      JSON.stringify(saved.state.published.announcements) !==
        JSON.stringify(bundle.announcements) ||
      JSON.stringify(saved.state.published.widgetDefault) !==
        JSON.stringify(bundle.widgetDefault);
    if (!changed) return;
    const content = {
      ...saved.state.published,
      announcements: bundle.announcements,
      widgetDefault: bundle.widgetDefault,
      version: Math.max(Date.now(), saved.state.published.version + 1),
      updatedAt: Date.now(),
    };
    const active = await immutableRevision(requireBucket(env), content);
    try {
      await replaceState(
        env,
        {
          ...saved.state,
          revision: saved.state.revision + 1,
          templateSourceVersion: bundle.version,
          published: content,
          active,
          history: [active, ...saved.state.history].slice(0, HISTORY_LIMIT),
          operationalSyncedVersion:
            saved.state.operationalSyncedVersion ===
            saved.state.published.version
              ? content.version
              : saved.state.operationalSyncedVersion,
        },
        saved.etag,
      );
      return;
    } catch (error) {
      if (
        !(error instanceof SiteEditorError) ||
        error.status !== 409 ||
        attempt === 2
      )
        throw error;
    }
  }
}
