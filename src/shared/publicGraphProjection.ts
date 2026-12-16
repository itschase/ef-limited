import { FEATURES_WIDGET_DOCUMENT, projectFeaturesPreviewNodeProps } from "./featuresWidgetPresentation";
import { HISTORY_BROWSE_DOC, HISTORY_DETAIL_DOC, projectHistoryNativeProps } from "./historyNativePresentation";
import { HOME_RELEASE_COLLECTION, HOME_RELEASE_DOCUMENT, projectHomeReleaseProps } from "./homeReleasePresentation";
import { projectNativeHomeSections } from "./nativeHomeSections";
import { HOME_MONITORING_CODEC, HOME_MONITORING_DOC, HOME_MONITORING_NODE, isHomeMonitoringCard } from "./homeMonitoringNodes";
import { projectNativeHomePresentationProps } from "./nativeHomePresentation";
import { projectNativeErrorLayoutProps } from "./nativeErrorLayout";
import { projectNativeEditorialLayoutProps } from "./nativeEditorialLayout";
import { projectNativeFeaturesPresentationProps } from "./nativeFeaturesPresentation";
import { PUBLIC_SHELL_ID, projectPublicNativeShellProps } from "./nativePublicShell";
import { getStateOnlyRootState, hasAudienceAccess, STATE_ONLY_ROOT_SLOT, type GraphNode, type SiteGraphDocument } from "./pageGraph";
import { PROVIDER_CAPABILITY_REGISTRY } from "./dataBindings";
import { projectGraphMediaPlacement } from "./graphMediaPlacement";
import { collectChildSlotNames, resolveComponentDefinition, resolveSlotChildren } from "./graphResolution";
import type { HomePageContentConfig } from "./presentation";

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

export function projectVisitorGraph(graph: SiteGraphDocument, home: HomePageContentConfig, options?: { routeId?: string }): SiteGraphDocument {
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
    // Native Home serializes the safe card presentation once on the monitoring
    // anchor. Child editors and their structural metadata are not visitor nodes.
    if (source === graph.documents[HOME_MONITORING_DOC]?.nodes &&
        source[HOME_MONITORING_NODE]?.props[HOME_MONITORING_CODEC] === 1 && isHomeMonitoringCard(node)) return;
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
        ...projectGraphMediaPlacement(node),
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
    if (options?.routeId !== undefined && options.routeId !== id) continue;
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
