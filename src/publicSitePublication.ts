import type { PublicationGraphImpact, PublicationGraphImpactRoute } from "./shared/publicationGraphImpact";
import { migratePresentationToGraph } from "./shared/graphMigration";
import { projectNativeFeaturesPresentationProps, resolveNativeFeaturesPresentation } from "./shared/nativeFeaturesPresentation";
import { projectNativeHomeSections } from "./shared/nativeHomeSections";
import { projectNativeHomePresentationProps, resolveNativeHomePresentation } from "./shared/nativeHomePresentation";
import { projectNativeErrorLayoutProps, resolveNativeErrorLayout } from "./shared/nativeErrorLayout";
import { projectNativeEditorialLayoutProps, resolveNativeEditorialLayout } from "./shared/nativeEditorialLayout";
import { PUBLIC_SHELL_ID, projectPublicNativeShellProps } from "./shared/nativePublicShell";
import { HISTORY_BROWSE_DOC, HISTORY_DETAIL_DOC, projectHistoryNativeProps, resolveHistoryNativePresentation, historyNativeFields } from "./shared/historyNativePresentation";
import { HOME_RELEASE_DOCUMENT, HOME_RELEASE_COLLECTION, HOME_RELEASE_SECTION, projectHomeReleaseProps, resolveHomeReleasePresentation } from "./shared/homeReleasePresentation";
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
import { getStateOnlyRootState, hasAudienceAccess, STATE_ONLY_ROOT_SLOT, type GraphNode, type SiteGraphDocument, type RouteManifestEntry } from "./shared/pageGraph";
import { PROVIDER_CAPABILITY_REGISTRY } from "./shared/dataBindings";
import { collectChildSlotNames, resolveComponentDefinition, resolveSlotChildren } from "./shared/graphResolution";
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

// Public graph data crosses a shared cache boundary. Build a new graph from
// reachable rendering inputs. Do not send the editor's whole dependency store.
function pick<T extends object, K extends keyof T>(source: T, ...keys: K[]): Pick<T, K> {
  return Object.fromEntries(keys.filter(key => Object.hasOwn(source, key))
    .map(key => [key, source[key]])) as Pick<T, K>;
}

const renderKeys = new Set(`allLabel alt badgeText body brandTitle code columns contactText defaultOpen
  description email emptyText featuresCtaLabel footerText heading hint href hrefTemplate inStockLabel
  kind label legend message modalNotice ordered placeholder placeholderLabel primaryActionHref
  primaryActionLabel primaryCtaDisposition primaryCtaLabel provenanceLabel saveLabel sectionBadge
  sectionSubtitle sectionTitle showHeroBadge signInLabel slotName soldOutLabel src subheading text
  tip title triggerLabel value useVehicleNameAsAlt buttonLabel buttonUrl itemLimit pageSize
  secondaryActionLabel primaryCtaUrl secondaryCtaLabel secondaryCtaUrl logoUrl icon visible
  showArtwork showLinks showGallery showTimeline showPriceForMembers showFilterTabs
  hasMessageSlots hasActionSlots emptyTitle`.split(/\s+/));

const styleKeys = new Set(`desktop tablet mobile hover focusVisible forcedColors reducedMotion print
  id styles minWidthPx maxWidthPx display flexDirection flexWrap alignItems justifyContent gap rowGap columnGap
  gridTemplateColumns subgridColumns subgridRows gridColumnSpan maxInlineSize minBlockSize viewportUnitFallback
  preferred fallback containerType containerName margin padding blockStart blockEnd inlineStart inlineEnd
  color backgroundLayers kind angleDeg stops offsetPct imageUrl size opacity blendMode borderColor borderWidth
  borderRadius shadows x y blur spread inset outline clipMask fontSize min max fontWeight lineHeight letterSpacing
  textAlign measureCh zIndex position insetBlockStart overflow aspectRatio objectFit objectPosition transitionMs`.split(/\s+/));

function publicStyles<T>(input: T): T {
  if (Array.isArray(input)) return input.map(publicStyles) as T;
  if (!input || typeof input !== "object") return input;
  return Object.fromEntries(Object.entries(input).filter(([key]) => styleKeys.has(key))
    .map(([key, value]) => [key, publicStyles(value)])) as T;
}

function publicProps(props: GraphNode["props"]) {
  const out: GraphNode["props"] = {};
  for (const [key, value] of Object.entries(props)) {
    if (renderKeys.has(key) && ["string", "boolean", "number"].includes(typeof value)) out[key] = value;
    if (key === "legacySection" && value && typeof value === "object") {
      out[key] = pick(value as Record<string, unknown>, "title", "body", "buttonLabel", "buttonUrl", "style", "alignment", "spacing", "icon");
    }
    if (!Array.isArray(value)) continue;
    if (key === "links") {
      out.links = value.filter(link => link && link.enabled !== false &&
        (link.audience === undefined || link.audience === "everyone") && !link.action)
        .map(link => pick(link, "id", "label", "url", "icon", "audience"));
    }
    if (key === "images") out.images = value.filter(item => typeof item === "string");
    if (key === "tabs" || key === "items") {
      out[key] = value.filter(Boolean).map(item => typeof item === "string" ? item : pick(item, "label", "body", "content"));
    }
  }
  return out;
}

function sanitizePublicGraph(graph: SiteGraphDocument, home: SitePagesConfig["home"]): SiteGraphDocument {
  const error = (key: keyof SiteGraphDocument["errorVariants"]) =>
    pick(graph.errorVariants[key], "kind", "httpStatus", "heading", "body", "primaryActionLabel",
      "primaryActionHref", "secondaryActionLabel", "documentId");
  const view: SiteGraphDocument = {
    ...pick(graph, "schemaVersion", "documentRevision", "rendererCapabilityVersion", "activeTokenSetId"),
    routes: {}, documents: {}, shells: {}, folders: {}, definitions: {}, collections: {},
    tokenSets: {}, sharedClasses: {}, curatedAnnotations: {}, migrationLedger: [], sourceLegacyDigest: "",
    errorVariants: { not_found: error("not_found"), unavailable: error("unavailable"), denied: error("denied") },
  };
  const includeTokens = (id: string) => {
    const tokenSet = graph.tokenSets[id];
    if (tokenSet && !Object.hasOwn(view.tokenSets, id)) {
      view.tokenSets[id] = { id, name: "", tokens: Object.fromEntries(
        Object.entries(tokenSet.tokens).filter(([name, value]) => name.startsWith("--") && typeof value === "string"),
      ) };
    }
  };
  includeTokens(graph.activeTokenSetId);

  function allowBinding(binding: NonNullable<GraphNode["binding"]>) {
    if (binding.providerId === "server_summary" || binding.providerId === "server_settings" ||
        !hasAudienceAccess("anonymous", binding.requiredAudience) ||
        !hasAudienceAccess("anonymous", binding.calculation?.minimumAudience)) return false;
    const keys = [binding.fieldPath, binding.sortKey, ...(binding.calculation?.inputs ?? []),
      ...(binding.filters ?? []).map(filter => filter.field)].filter((key): key is string => !!key);
    if (binding.filters?.some(filter => !hasAudienceAccess("anonymous", filter.minimumAudience))) return false;
    if (binding.providerId !== "user_collection") {
      const provider = PROVIDER_CAPABILITY_REGISTRY[binding.providerId];
      if (!provider?.fields || !keys.every(key => Object.hasOwn(provider.fields, key) &&
          hasAudienceAccess("anonymous", provider.fields[key].minimumAudience))) return false;
      return true;
    }
    const source = binding.collectionId && graph.collections[binding.collectionId];
    if (!source) return false;
    const fields = source.fields.filter(field => hasAudienceAccess("anonymous", field.minimumAudience));
    if (!keys.every(key => fields.some(field => field.key === key))) return false;
    view.collections[source.id] = {
      ...pick(source, "id", "name", "version"),
      fields: fields.map(field => pick(field, "id", "label", "key", "type", "many", "enumValues")),
      rows: source.rows.filter(row => row.status === "published").map(row => ({
        ...pick(row, "id", "locale", "status"),
        values: Object.fromEntries(fields.flatMap(field => {
          const value = row.values[field.key];
          const scalar = (item: unknown) => ["string", "number", "boolean"].includes(typeof item);
          return scalar(value) || (field.many && Array.isArray(value) && value.every(scalar)) ?
            [[field.key, value]] : [];
        })),
      })),
    };
    return true;
  }

  type Nodes = Record<string, GraphNode>;
  function visit(source: Nodes, target: Nodes, id: string, rootOnly = false) {
    const node = source[id];
    if (!node || Object.hasOwn(target, id) || node.originTag === "synthetic_fixture" ||
        (node.visibleAudiences?.length && !node.visibleAudiences.includes("anonymous"))) return;
    if (node.disposition === "explicit_blank" || node.disposition === "intentionally_deleted") {
      target[id] = { ...pick(node, "id", "kind", "parentId", "slotName", "order", "disposition"), name: "", props: {} };
      return;
    }
    if (
        (node.action && (!hasAudienceAccess("anonymous", node.action.minimumAudience) ||
          !["navigate", "open_modal", "close_modal", "login_oauth", "setup_invite", "copy_contact_email", "retry_provider"].includes(node.action.actionId))) ||
        (node.binding && !allowBinding(node.binding))) return;
    const card = node.kind === "release_card" || (node.kind === "collection" && node.binding?.providerId === "releases");
    if (card || node.binding?.providerId === "curated_annotations") {
      for (const [key, note] of Object.entries(graph.curatedAnnotations)) {
        const field = node.binding?.fieldPath;
        view.curatedAnnotations[key] = {
          ...view.curatedAnnotations[key], ...pick(note, "listingId", "updatedAt"),
          ...(card || field === "editorialBadge" ? pick(note, "editorialBadge") : {}),
          ...(card || field === "ownerNote" ? pick(note, "ownerNote") : {}),
          ...(field === "attribution" ? pick(note, "attribution") : {}),
        };
      }
    }
    const clean: GraphNode = {
      ...pick(node, "id", "kind", "name", "parentId", "slotName", "order", "disposition", "variantId",
        "sharedClassIds", "headingLevel", "decorative", "altText", "visibleAudiences", "tokenContextId"),
      styles: publicStyles(node.styles), responsiveStyles: publicStyles(node.responsiveStyles),
      containerRules: publicStyles(node.containerRules), interactionStyles: publicStyles(node.interactionStyles),
      props: {
        ...publicProps(node.props),
        ...projectNativeEditorialLayoutProps(graph, node),
        ...projectNativeErrorLayoutProps(graph, node),
        ...projectNativeHomePresentationProps(graph, node),
        ...projectNativeFeaturesPresentationProps(graph, node),
        ...(graph.shells?.[PUBLIC_SHELL_ID]?.nodes === source
          ? projectPublicNativeShellProps(graph.shells[PUBLIC_SHELL_ID], node) : {}),
        ...(graph.documents?.[FEATURES_WIDGET_DOCUMENT]?.nodes[id] === node
          ? projectFeaturesPreviewNodeProps(node, graph.documents[FEATURES_WIDGET_DOCUMENT].nodes) : {}),
        ...(graph.documents?.[HOME_RELEASE_DOCUMENT]?.nodes[id] === node
          ? projectHomeReleaseProps(node, graph.documents[HOME_RELEASE_DOCUMENT].nodes) : {}),
        ...([HISTORY_BROWSE_DOC, HISTORY_DETAIL_DOC].reduce<GraphNode["props"]>((out, docId) => {
          const nodes = graph.documents?.[docId]?.nodes;
          return nodes?.[id] === node ? projectHistoryNativeProps(docId, node, nodes) : out;
        }, {})),
      },
    };
    target[id] = clean;
    if (node.binding) clean.binding = pick(node.binding, "providerId", "collectionId", "queryId", "fieldPath",
      "rowScopeName", "limit", "pinnedIds", "sortKey", "sortDir",
      "fallbackDisposition", "fallbackValue", "requiredAudience");
    if (clean.binding && node.binding) {
      const { filters, formatter, calculation } = node.binding;
      clean.binding.filters = filters?.map(filter => pick(filter, "id", "field", "op", "value", "minimumAudience"));
      if (formatter) clean.binding.formatter = pick(formatter, "kind", "locale", "timeZone", "hourCycle", "currency",
        "singularLabel", "pluralLabel", "emptyText", "zeroText", "omitWhenMissing");
      if (calculation) clean.binding.calculation = pick(calculation, "id", "label", "op", "inputs", "outputType", "minimumAudience");
    }
    if (node.action) clean.action = pick(node.action, "actionId", "label", "target", "requiredContext", "minimumAudience");
    if (node.slotOverrides) clean.slotOverrides = Object.fromEntries(Object.entries(node.slotOverrides)
      .map(([name, slot]) => [name, pick(slot, "mode", "disposition")]));
    if (id === HOME_RELEASE_COLLECTION &&
        graph.documents?.[HOME_RELEASE_DOCUMENT]?.nodes[id] === node &&
        clean.slotOverrides?.itemTemplate?.mode === "replace" &&
        Object.values(source).some(child => child.parentId === id && child.slotName === "itemTemplate")) {
      // A private/unknown replacement filtered out of the public graph is
      // not evidence that the editor deliberately left the slot empty.
      delete clean.slotOverrides.itemTemplate;
    }
    if (node.tokenContextId) includeTokens(node.tokenContextId);
    for (const classId of node.sharedClassIds ?? []) {
      const style = graph.sharedClasses[classId];
      if (style) view.sharedClasses[classId] = {
        id: style.id, name: style.name, styles: publicStyles(style.styles), responsive: publicStyles(style.responsive),
        containerRules: publicStyles(style.containerRules), interaction: publicStyles(style.interaction),
      };
    }
    if (rootOnly) return;
    let definitionNodes: Nodes | undefined;
    if (node.definitionRef) {
      const def = resolveComponentDefinition(graph, node.definitionRef).definition;
      if (!def) return;
      clean.definitionRef = pick(node.definitionRef, "definitionId", "version");
      const publicDef = {
        ...pick(def, "id", "version", "name", "category", "rootNodeIds"),
        slots: def.slots.map(slot => pick(slot, "name", "label")), nodes: {} as Nodes,
      };
      // The first referenced revision can itself be archived. Never include an
      // unreferenced current revision merely to make the version map work.
      const base = view.definitions[def.id] ??= publicDef;
      const exact = base.version === def.version ? base : ((base.versions ??= {})[def.version] ??= publicDef);
      definitionNodes = exact.nodes;
      if (def.rootNodeIds[0]) visit(def.nodes, definitionNodes, def.rootNodeIds[0], true);
      const preset = def.variantPresets?.find(item => item.id === node.variantId);
      if (preset && !exact.variantPresets?.some(item => item.id === preset.id)) {
        (exact.variantPresets ??= []).push({ id: preset.id, label: preset.label, styles: publicStyles(preset.styles) });
      }
    }
    for (const slotName of collectChildSlotNames({ graph, scopeNodesById: source, parentNode: node })) {
      const slot = resolveSlotChildren({ graph, scopeNodesById: source, parentId: id, slotName });
      for (const child of slot.children) {
        const dest = child.source === "definition" ? definitionNodes : target;
        if (dest) visit(child.scopeNodesById, dest, child.node.id);
      }
    }
  }

  for (const [id, route] of Object.entries(graph.routes)) {
    if (!route.enabled || route.isSyntheticFixture || route.minAudience !== "anonymous") continue;
    const doc = graph.documents[route.documentId];
    const shell = graph.shells[route.shellId];
    if (doc?.routeId !== id || shell?.kind === "workspace") continue;
    view.routes[id] = { ...pick(route, "id", "slug", "path", "aliases", "locale", "order", "shellId",
      "documentId", "title", "description", "robots", "canonicalMode", "canonicalCustom", "socialImageRef",
      "minAudience", "dynamicKey", "enabled", "builtInKey", "initializedBlank", "errorDocs"), folderId: null };
    const nodes: Nodes = {};
    const roots = (ids: string[]) => {
      for (const root of ids) visit(doc.nodes, nodes, root);
      return ids.filter(root => Object.hasOwn(nodes, root));
    };
    const defaults = doc.rootNodeIds.filter((id) => {
      const node = doc.nodes[id];
      return node?.parentId === null && node.slotName !== STATE_ONLY_ROOT_SLOT &&
        !node.slotName.startsWith(STATE_ONLY_ROOT_SLOT + ":");
    });
    const defaultIds = new Set(defaults);
    const homeSections = route.builtInKey === "home" ? projectNativeHomeSections(graph, home) : undefined;
    view.documents[doc.id] = {
      ...(homeSections ? { nativeHomeSections: homeSections } : {}),
      id: doc.id, routeId: id, nodes, salvagedNodes: {}, rootNodeIds: roots(defaults),
      stateBranches: Object.fromEntries(Object.entries(doc.stateBranches ?? {}).map(([key, ids]) => [
        key,
        roots(ids.filter((id) => {
          const node = doc.nodes[id];
          const state = getStateOnlyRootState(node);
          return defaultIds.has(id) || (node?.parentId === null && node.slotName === "root") || (state !== null && state === key && !doc.rootNodeIds.includes(id));
        })),
      ])),
    };
    if (shell && !view.shells[shell.id]) {
      const shellNodes: Nodes = {};
      for (const root of [...shell.headerNodeIds, ...shell.footerNodeIds]) visit(shell.nodes, shellNodes, root);
      view.shells[shell.id] = {
        ...pick(shell, "id", "name", "kind", "mobileNavMode", "stickyHeader", "navigationStyle", "maxWidth"),
        headerNodeIds: shell.headerNodeIds.filter(key => Object.hasOwn(shellNodes, key)),
        footerNodeIds: shell.footerNodeIds.filter(key => Object.hasOwn(shellNodes, key)),
        nodes: shellNodes,
      };
    }
  }
  return view;
}

export function publicSiteView(content: PublicSiteContent): PublicSiteContent {
  const pages = currentPolicyCopy(content.pages);
  const graph = content.graph && !content.graph.isSyntheticSandbox ? content.graph : undefined;
  return {
    ...content,
    pages: {
      ...pages,
      site: {
        ...pages.site,
        customPages: publicLegacyCustomPages(pages, graph),
      },
    },
    graph: graph ? sanitizePublicGraph(graph, pages.home) : undefined,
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
    case "privacy": return resolveNativeEditorialLayout("published", graph, route.builtInKey);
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
    case "changelog": return null; // Its native body has no graph-driven editor properties.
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
function nativeImpactProps(route: RouteManifestEntry, graph: SiteGraphDocument | undefined, id: string): GraphNode["props"] {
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

export function reviewPublicationGraphImpact(state: SiteEditorState): PublicationGraphImpact | undefined {
  const saved = state.draft.graph;
  if (!saved || saved.isSyntheticSandbox || sameImpactValue(state.published.graph, saved)) return undefined;
  // Migration is pure. Comparing to the migrated native baseline prevents a first
  // Save from falsely reporting every scaffold property as an author edit.
  const before = state.published.graph ?? migratePresentationToGraph(state.published);
  if (sameImpactValue(before, saved)) return { routes: [], truncated: false };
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
    if (sameImpactValue(oldRoute, newRoute) && sameImpactValue(oldDoc, newDoc)) continue;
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
    if (!sameImpactValue(oldRoute,newRoute)) note("unverifiedChanges","route");
    if (!sameImpactValue(oldDoc?.rootNodeIds,newDoc?.rootNodeIds)) note("unverifiedChanges","document.rootNodeIds");
    if (!sameImpactValue(oldDoc?.stateBranches,newDoc?.stateBranches)) note("unverifiedChanges","document.stateBranches");
    if (route.builtInKey === "home" && !sameImpactValue(oldDoc?.nativeHomeSections, newDoc?.nativeHomeSections)) {
      note(!baselineNativeAnchored ? "unverifiedChanges" :
        sameImpactValue(oldPublicDoc?.nativeHomeSections, newPublicDoc?.nativeHomeSections)
          ? "nonPublishedChanges" : "projectedChanges", "document.nativeHomeSections");
    }
    for (const id of new Set([...Object.keys(oldDoc?.nodes ?? {}), ...Object.keys(newDoc?.nodes ?? {})])) {
      if (measured >= IMPACT_FIELD_LIMIT) { output.truncated = true; break; }
      const oldNode = oldDoc?.nodes[id], newNode = newDoc?.nodes[id];
      if (sameImpactValue(oldNode,newNode)) continue;
      const pubOld = oldPublicDoc?.nodes[id], pubNew = newPublicDoc?.nodes[id];
      if (!oldNode || !newNode) { note("unverifiedChanges", "nodes." + id); continue; }
      const oldProps = isNative ? nativeImpactProps(oldRoute ?? route,publicBefore.graph,id) : pubOld?.props;
      const newProps = isNative ? nativeImpactProps(newRoute ?? route,publicAfter.graph,id) : pubNew?.props;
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
        // Pure editor metadata is not a saved rendering edit.
        if (["originTag", "legacySourceKey", "locked", "schemaVersion"].includes(key)) return;
        const projected = key === "props" ? !sameImpactValue(impactValue(oldProps,path.slice(1)), impactValue(newProps,path.slice(1))) :
          !sameImpactValue(impactValue(pubOld,path),impactValue(pubNew,path));
        if (isNative) {
          if (key === "props" && projected && nativeChanged && baselineNativeAnchored) note("projectedChanges",label);
          else if (key === "props" && !projected && baselineNativeAnchored &&
            !["kind", "httpStatus", "anchorId"].includes(path[1] ?? "") &&
            /^([A-Za-z0-9_-]+)$/.test(path[1] ?? "")) note("nonPublishedChanges",label);
          else if (ignoredNativeFields.has(key) && baselineNativeAnchored) note("nonPublishedChanges",label);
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

  // A shared definition or shell can affect many pages. Without a route-local
  // witness, report that it changed but never guess its distribution or impact.
  const shared = ["definitions", "shells", "tokenSets", "sharedClasses", "collections", "errorVariants", "curatedAnnotations", "activeTokenSetId"] as const;
  const changedShared = shared.filter(key => !sameImpactValue(before[key], saved[key]));
  if (changedShared.length) {
    if (output.routes.length >= IMPACT_ROUTE_LIMIT || measured + changedShared.length > IMPACT_FIELD_LIMIT) output.truncated = true;
    else output.routes.push({ routeId: "shared", path: "Shared site graph", projectedChanges: 0,
      nonPublishedChanges: 0, unverifiedChanges: changedShared.length, examples: changedShared.slice(0,5) });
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
  return {
    ...createDefaultPresentationConfig(),
    ...state.published,
    pages: currentPolicyCopy(state.draft.pages),
    hero: state.draft.hero,
    ...(state.draft.graph ? { graph: state.draft.graph } : {}),
  };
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
    draft = {
      pages: old.content.pages,
      hero: old.content.hero,
      ...(old.content.graph ? { graph: old.content.graph } : {}),
    };
  }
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
  const content: PublicSiteContent = {
    ...saved.state.published,
    pages: draft.pages,
    hero: draft.hero,
    ...(draft.graph ? { graph: draft.graph } : {}),
    version: Math.max(Date.now(), saved.state.published.version + 1),
    updatedAt: Date.now(),
  };
  if (!draft.graph) delete content.graph;
  const preserveDraft = Boolean(restoreId) && publicationSummary(saved.state, false).hasDraft;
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
