import type { GraphNode, SiteGraphDocument, PageGraphDocument } from "./pageGraph";
import { readNativeReleaseSlots, releaseBadgeSlots, releaseMetadataSlots } from "./nativeReleaseSlots";

export const HISTORY_BROWSE_DOC = "doc-history";
export const HISTORY_DETAIL_DOC = "doc-history-detail";
export const HISTORY_BROWSE_CARD_TEMPLATE = "history-listings-item-template";
type Descriptor = { prop: string; label: string } & (
  | { type: "text"; allowEmpty?: boolean }
  | { type: "boolean" }
  | { type: "choice"; choices: readonly string[]; inheritedLabel?: string; choiceLabels?: Readonly<Record<string, string>> }
);
const text = (prop: string, label: string, allowEmpty = false): Descriptor => ({ prop, label, type: "text", allowEmpty });
const rule = (kind: GraphNode["kind"], parentId: string | null, slot: string, ...fields: Descriptor[]) =>
  ({ kind, parentId, slot, fields });
const browse = {
  "history-header": rule("heading", null, "root", text("text","History heading"), text("description","History introduction",true)),
  "history-filter-bar": rule("filter_bar", null, "root", text("allLabel","All filter"), text("inStockLabel","In Stock filter"),
    text("soldOutLabel","Sold Out filter"), text("searchPlaceholder","Search placeholder"), text("staleInStockLabel","Unavailable live stock filter")),
  "history-collection": rule("collection", null, "root", text("previousPageLabel","Previous page label"), text("nextPageLabel","Next page label"), text("staleInStockEmptyText","Saved archive stock notice"),
    { prop: "historyGridGap", label: "Archive card spacing", type: "choice", choices: ["tight", "roomy"] }),
  [HISTORY_BROWSE_CARD_TEMPLATE]: rule("release_card", "history-collection", "itemTemplate",
    { prop: "historyCardBadgePlacement", label: "Status badge placement", type: "choice", choices: releaseBadgeSlots },
    { prop: "historyCardMetadataPlacement", label: "Metadata and specs placement", type: "choice", choices: releaseMetadataSlots }),
  "history-empty-copy": rule("text","history-collection","empty",text("text","No results message")),
  "history-archive-notice": rule("section","history-collection","stale",text("sectionTitle","Saved archive heading"),text("sectionSubtitle","Saved archive message")),
  "history-archive-notice-retry": rule("button","history-archive-notice","default",text("label","Retry live history label")),
  "history-unavailable-copy": rule("section","history-collection","unavailable",text("sectionSubtitle","Archive failure fallback")),
  "history-unavailable-copy-retry": rule("button","history-unavailable-copy","default",text("label","Retry label")),
};
const detailRoot = "history-detail-root";
const galleryFitOptions = {
  type: "choice" as const,
  choices: ["cover", "contain"],
  inheritedLabel: "Use original fit (crop to fill)",
  choiceLabels: { cover: "Crop to fill", contain: "Show whole image" },
};
const galleryFocusCss: Readonly<Record<string, string>> = {
  center: "50% 50%", top: "50% 0%", bottom: "50% 100%", left: "0% 50%", right: "100% 50%",
};
const detail = {
  "history-detail-guest-heading": rule("heading",null,"root",text("text","Public detail heading"),text("subheading","Public detail introduction",true)),
  [detailRoot]: rule("vehicle_detail",null,"root",{ prop:"showGallery",label:"Show gallery",type:"boolean" }, { prop:"showTimeline",label:"Show timestamps",type:"boolean" }),
  "history-detail-back": rule("link",detailRoot,"default",text("label","Back to History label")),
  "history-detail-badge": rule("badge",detailRoot,"default",text("availableLabel","Available label"),text("soldOutLabel","Sold out label")),
  "history-detail-gallery": rule("gallery",detailRoot,"default",text("emptyText","Missing artwork message"),
    { ...galleryFitOptions, prop: "historyGalleryFit", label: "Gallery image fit" },
    { prop: "historyGalleryFocus", label: "Gallery focal position", type: "choice",
      choices: Object.keys(galleryFocusCss), inheritedLabel: "Use original focus (center)",
      choiceLabels: { center: "Center", top: "Top", bottom: "Bottom", left: "Left", right: "Right" } },
    { ...galleryFitOptions, prop: "historyThumbnailFit", label: "Thumbnail image fit" }),
  "history-detail-description-heading": rule("heading",detailRoot,"default",text("text","Description heading")),
  "history-detail-description": rule("text",detailRoot,"default",text("text","Missing description message")),
  "history-detail-timeline": rule("timeline",detailRoot,"default",text("detectedLabel","First recorded label"),text("verifiedLabel","Last checked label"),text("soldOutLabel","Confirmed unavailable label")),
  "history-detail-archive-notice": rule("section",detailRoot,"stale",text("sectionTitle","Saved archive heading"),text("sectionSubtitle","Saved archive message")),
  "history-detail-archive-notice-retry": rule("button","history-detail-archive-notice","default",text("label","Retry live history label")),
  "history-detail-missing": rule("section",detailRoot,"empty",text("sectionTitle","Missing vehicle heading"),text("sectionSubtitle","Missing vehicle message")),
  "history-detail-unavailable": rule("section",detailRoot,"unavailable",text("sectionTitle","Unavailable vehicle heading"),text("sectionSubtitle","Unavailable vehicle message")),
  "history-detail-unavailable-retry": rule("button","history-detail-unavailable","default",text("label","Retry label")),
  "history-detail-missing-return": rule("link","history-detail-missing","default",text("label","Return to History label")),
  "history-detail-unavailable-return": rule("link","history-detail-unavailable","default",text("label","Return to History label")),
  "history-detail-missing-home": rule("link","history-detail-missing","default",text("label","Return Home label")),
  "history-detail-unavailable-home": rule("link","history-detail-unavailable","default",text("label","Return Home label")),
};
function getRule(doc: string, id: string): ReturnType<typeof rule> | undefined {
  const rules: Record<string, ReturnType<typeof rule>> = doc === HISTORY_BROWSE_DOC ? browse : doc === HISTORY_DETAIL_DOC ? detail : {};
  return Object.hasOwn(rules,id) ? rules[id] : undefined;
}
export function historyNativeFields(documentId: string, nodeId: string): readonly Descriptor[] {
  return getRule(documentId,nodeId)?.fields ?? [];
}
export const historyNativeMarker = (prop: string) => "historyNative_" + prop;

const optionalDetailNodes: Record<string,string> = {
  "history-detail-gallery": "historyNative_hideGallery",
  "history-detail-timeline": "historyNative_hideTimeline",
  "history-detail-description": "historyNative_hideDescription",
  "history-detail-description-heading": "historyNative_hideDescriptionHeading",
};

function matches(docId: string, node: GraphNode | undefined) {
  if (!node) return false;
  const spec = getRule(docId,node.id);
  return spec && node.kind === spec.kind && node.parentId === spec.parentId && node.slotName === spec.slot;
}
function hasPublicAudience(node: GraphNode) {
  return node.visibleAudiences === undefined ||
    (Array.isArray(node.visibleAudiences) && (!node.visibleAudiences.length || node.visibleAudiences.includes("anonymous")));
}
const blank = (node: GraphNode) => node.disposition === "explicit_blank" || node.disposition === "intentionally_deleted";
function validValue(props: GraphNode["props"], spec: Descriptor) {
  if (props?.[historyNativeMarker(spec.prop)] !== true) return;
  const value = props[spec.prop];
  if (spec.type === "boolean") return typeof value === "boolean" ? value : undefined;
  if (spec.type === "choice") return typeof value === "string" && spec.choices.includes(value) ? value : undefined;
  return typeof value === "string" && (spec.allowEmpty || value.trim().length > 0) &&
    value.length <= 1000 && !/[\x00-\x08\x0b-\x1f\x7f]/.test(value) ? value : undefined;
}

export function projectHistoryNativeProps(doc: string, node: GraphNode, nodes: Record<string,GraphNode>) {
  const clean: GraphNode["props"] = {};
  if (!matches(doc,node)) return clean;
  for (const spec of historyNativeFields(doc,node.id)) {
    const value = validValue(node.props,spec);
    if (value !== undefined) {
      clean[spec.prop] = value;
      clean[historyNativeMarker(spec.prop)] = true;
    }
  }
  if (doc === HISTORY_DETAIL_DOC && node.id === detailRoot) {
    for (const [id, marker] of Object.entries(optionalDetailNodes)) {
      if (node.props?.[marker] === true && !Object.hasOwn(nodes,id)) clean[marker] = true;
    }
  }
  return clean;
}

export function historyDetailDeletionMarker(doc: string, node: GraphNode, owner: GraphNode | undefined) {
  if (doc !== HISTORY_DETAIL_DOC || owner?.id !== detailRoot || !matches(doc,owner) || !matches(doc,node)) return;
  return Object.hasOwn(optionalDetailNodes,node.id) ? optionalDetailNodes[node.id] : undefined;
}

function findDocument(source: string | undefined, graph: SiteGraphDocument | undefined, docId: string) {
  if (source !== "published" || graph?.isSyntheticSandbox) return;
  const isDetail = docId === HISTORY_DETAIL_DOC;
  const routeId = isDetail ? "route-history-detail" : "route-history";
  const route = graph?.routes?.[routeId];
  if (route?.id !== routeId || route.documentId !== docId || route.enabled !== true || route.minAudience !== "anonymous" ||
      route.path !== (isDetail ? "/history/:packageId" : "/history") ||
      route.builtInKey !== (isDetail ? "history_detail" : "history") ||
      (isDetail && route.dynamicKey !== "packageId")) return;
  const doc = graph?.documents?.[docId];
  if (doc?.id === docId && doc.routeId === routeId && Array.isArray(doc.rootNodeIds)) return doc;
}
function visibleNode(doc: PageGraphDocument | undefined, id: string): GraphNode | undefined {
  const node = doc?.nodes?.[id];
  if (!doc || !node || node.id !== id || !matches(doc.id,node) || !hasPublicAudience(node) || blank(node)) return;
  if (id === HISTORY_BROWSE_CARD_TEMPLATE && doc.nodes["history-collection"]?.slotOverrides?.itemTemplate?.mode === "blank") return;
  return (node.parentId ? visibleNode(doc,node.parentId) : doc.rootNodeIds.includes(id)) ? node : undefined;
}

export function isHistoryNativeInspectorTarget(graph: SiteGraphDocument, document: PageGraphDocument, nodeId: string): boolean {
  if (document.id !== HISTORY_BROWSE_DOC && document.id !== HISTORY_DETAIL_DOC) return false;
  const eligible = findDocument("published", graph, document.id);
  return Boolean(eligible?.id === document.id && visibleNode(eligible, nodeId));
}
export function resolveHistoryNativePresentation(source: string | undefined, graph: SiteGraphDocument | undefined) {
  const bind = (doc: PageGraphDocument | undefined) => (id: string, field: string): string | undefined => {
    const node = visibleNode(doc,id);
    const spec = node && doc && historyNativeFields(doc.id,id).find(item => item.prop === field);
    const value = node && spec ? validValue(node.props,spec) : undefined;
    return typeof value === "string" ? value : undefined;
  };
  const browse = bind(findDocument(source, graph, HISTORY_BROWSE_DOC));
  const detailDoc = findDocument(source,graph,HISTORY_DETAIL_DOC);
  const root = visibleNode(detailDoc,detailRoot);
  const readDetail = bind(detailDoc);
  const gallery = (field: string) => readDetail("history-detail-gallery", field);
  const focus = gallery("historyGalleryFocus");
  const hideOptional = (id: string, toggle?: string) => {
    if (!root || !detailDoc) return false;
    const spec = toggle && historyNativeFields(HISTORY_DETAIL_DOC,detailRoot).find(item => item.prop === toggle);
    if (spec && validValue(root.props,spec) === false) return true;
    const node = detailDoc.nodes?.[id];
    if (!node) return root.props?.[optionalDetailNodes[id]] === true;
    return node.id === id && matches(HISTORY_DETAIL_DOC,node) && hasPublicAudience(node) && blank(node);
  };
  return {
    browse,
    cardSlots: readNativeReleaseSlots({
      badge: browse(HISTORY_BROWSE_CARD_TEMPLATE, "historyCardBadgePlacement"),
      metadata: browse(HISTORY_BROWSE_CARD_TEMPLATE, "historyCardMetadataPlacement"),
    }),
    detail: readDetail,
    galleryStyle: {
      containImage: gallery("historyGalleryFit") === "contain",
      imagePosition: focus ? galleryFocusCss[focus] : undefined,
      containThumbnail: gallery("historyThumbnailFit") === "contain",
    },
    hideGallery: hideOptional("history-detail-gallery","showGallery"),
    hideTimeline: hideOptional("history-detail-timeline","showTimeline"),
    hideDescription: hideOptional("history-detail-description"),
    hideDescriptionHeading: hideOptional("history-detail-description-heading"),
  };
}
