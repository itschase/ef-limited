import type { GraphNode, SiteGraphDocument } from "./pageGraph";
import type { AnnouncementTemplate, WidgetTemplateConfig } from "./presentation";

export const FEATURES_WIDGET_DOCUMENT = "doc-features";
export const FEATURES_WIDGET_SECTION = "features-widget_showcase";
export const FEATURES_WIDGET_NODE = "features-widget_showcase-widget";
export const FEATURES_WIDGET_REMOVED = "featuresShowcaseWidgetRemoved";

export function isFeaturesWidgetSection(node: GraphNode | undefined): node is GraphNode & { id: typeof FEATURES_WIDGET_SECTION; kind: "section" } {
  return node?.id === FEATURES_WIDGET_SECTION && node.kind === "section" &&
    node.parentId === null && node.slotName === "root";
}

export function isFeaturesWidgetSlot(node: GraphNode | undefined): node is GraphNode & { id: typeof FEATURES_WIDGET_NODE; kind: "widget_preview" } {
  return node?.id === FEATURES_WIDGET_NODE && node.kind === "widget_preview" &&
    node.parentId === FEATURES_WIDGET_SECTION && node.slotName === "default";
}

export const FEATURES_PREVIEWS_SECTION = "features-previews";
const tabs = [
  { mode: "in_stock", id: "features-previews-in_stock", removed: "featuresInStockPreviewRemoved" },
  { mode: "sold_out", id: "features-previews-sold_out", removed: "featuresSoldOutPreviewRemoved" },
  { mode: "widget", id: "features-previews-widget", removed: "featuresLiveWidgetPreviewRemoved" },
] as const;
const showcase = { mode: "widget", id: FEATURES_WIDGET_NODE, removed: FEATURES_WIDGET_REMOVED } as const;

export function matchFeaturesTab(node: GraphNode | undefined) {
  if (node?.kind !== "widget_preview" || node.parentId !== FEATURES_PREVIEWS_SECTION || node.slotName !== "default") return;
  return tabs.find(tab => tab.id === node.id);
}

export function isFeaturesPreviewsSection(node: GraphNode | undefined): node is GraphNode & { id: typeof FEATURES_PREVIEWS_SECTION; kind: "widget_preview" } {
  return node?.id === FEATURES_PREVIEWS_SECTION && node.kind === "widget_preview" &&
    node.parentId === null && node.slotName === "root" && node.binding?.providerId === "features_examples";
}

const blankDisposition = (node: GraphNode) =>
  node.disposition === "explicit_blank" || node.disposition === "intentionally_deleted";
const publicAudience = (node: GraphNode) =>
  node.visibleAudiences === undefined ||
  (Array.isArray(node.visibleAudiences) &&
    (!node.visibleAudiences.length || node.visibleAudiences.includes("anonymous")));

const textFields = { exampleTitle: 200, exampleSubtitle: 500, exampleFooter: 500 } as const;

export function projectFeaturesWidgetProps(props: GraphNode["props"], mode: typeof tabs[number]["mode"] = "widget"): GraphNode["props"] {
  if (props?.featuresExampleMode !== mode) return {};
  const clean: GraphNode["props"] = { featuresExampleMode: mode };
  for (const [name, limit] of Object.entries(textFields)) {
    const value = props[name];
    if (typeof value === "string" && value.trim() && value.length <= limit &&
        !/[\x00-\x1f\x7f]|<|>|https?:\/\/|\]\(/i.test(value)) clean[name] = value;
  }
  const color = props.exampleAccentColor;
  if (typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color)) clean.exampleAccentColor = color;
  return clean;
}


type PreviewPresentation<T> =
  | { mode: "default" }
  | { mode: "blank" }
  | { mode: "override"; template: T };

export function effectiveFeaturesExampleTemplate<T>(choice: PreviewPresentation<T> | undefined, inherited: T): T | undefined {
  if (choice?.mode === "blank") return undefined;
  return choice?.mode === "override" ? choice.template : inherited;
}

export type FeaturesWidgetPresentation = PreviewPresentation<WidgetTemplateConfig>;
export interface FeaturesTabsPresentation {
  in_stock: PreviewPresentation<AnnouncementTemplate>;
  sold_out: PreviewPresentation<AnnouncementTemplate>;
  widget: FeaturesWidgetPresentation;
}
const fallback = { mode: "default" } as const;

function findFeaturesDocument(source: string | undefined, graph: SiteGraphDocument | undefined) {
  if (source !== "published" || graph?.isSyntheticSandbox) return;
  const route = graph?.routes?.["route-features"];
  if (!route || route.path !== "/features" || route.builtInKey !== "features" ||
      route.documentId !== FEATURES_WIDGET_DOCUMENT || route.enabled !== true || route.minAudience !== "anonymous") return;
  const doc = graph?.documents?.[FEATURES_WIDGET_DOCUMENT];
  if (doc?.routeId === route.id && Array.isArray(doc.rootNodeIds)) return doc;
}

function previewSelection(
  doc: ReturnType<typeof findFeaturesDocument>,
  sectionId: string,
  slot: typeof showcase | typeof tabs[number],
) {
  if (!doc?.rootNodeIds.includes(sectionId)) return fallback;
  const section = doc.nodes?.[sectionId];
  if (sectionId === FEATURES_PREVIEWS_SECTION ? !isFeaturesPreviewsSection(section) : !isFeaturesWidgetSection(section)) return fallback;
  if (!section || !publicAudience(section) || blankDisposition(section)) return fallback;
  const node = doc.nodes?.[slot.id];
  if (!node) return section.props?.[slot.removed] === true ? { mode: "blank" as const } : fallback;
  if (sectionId === FEATURES_PREVIEWS_SECTION ? matchFeaturesTab(node)?.id !== slot.id : !isFeaturesWidgetSlot(node)) return fallback;
  if (!publicAudience(node)) return fallback;
  if (blankDisposition(node)) return { mode: "blank" as const };
  const props = projectFeaturesWidgetProps(node.props, slot.mode);
  return Object.keys(props).length > 1 ? { mode: "override" as const, props } : fallback;
}

function widgetPreview(
  chosen: ReturnType<typeof previewSelection>, template: WidgetTemplateConfig,
): FeaturesWidgetPresentation {
  if (chosen.mode !== "override") return chosen;
  const props = chosen.props;
  return { mode: "override", template: {
    ...template,
    ...(typeof props.exampleTitle === "string" ? { title: props.exampleTitle } : {}),
    ...(typeof props.exampleSubtitle === "string" ? { subtitle: props.exampleSubtitle } : {}),
    ...(typeof props.exampleFooter === "string" ? { footerText: props.exampleFooter } : {}),
    ...(typeof props.exampleAccentColor === "string" ? { accentColor: props.exampleAccentColor, useDynamicStockColor: false } : {}),
  } };
}

function announcementPreview(
  chosen: ReturnType<typeof previewSelection>, template: AnnouncementTemplate,
): PreviewPresentation<AnnouncementTemplate> {
  if (chosen.mode !== "override") return chosen;
  const props = chosen.props;
  return { mode: "override", template: {
    ...template,
    ...(typeof props.exampleTitle === "string" ? { titlePrefix: props.exampleTitle } : {}),
    ...(typeof props.exampleSubtitle === "string" ? { availabilityHeading: props.exampleSubtitle } : {}),
    ...(typeof props.exampleFooter === "string" ? { footerText: props.exampleFooter } : {}),
    ...(typeof props.exampleAccentColor === "string" ? { accentColor: props.exampleAccentColor } : {}),
  } };
}

export function resolveFeaturesWidgetPresentation(
  source: string | undefined, graph: SiteGraphDocument | undefined, template: WidgetTemplateConfig,
): FeaturesWidgetPresentation {
  return widgetPreview(previewSelection(findFeaturesDocument(source, graph), FEATURES_WIDGET_SECTION, showcase), template);
}

export function resolveFeaturesTabsPresentation(
  source: string | undefined, graph: SiteGraphDocument | undefined,
  inStock: AnnouncementTemplate, soldOut: AnnouncementTemplate, widget: WidgetTemplateConfig,
): FeaturesTabsPresentation {
  const doc = findFeaturesDocument(source, graph);
  return {
    in_stock: announcementPreview(previewSelection(doc, FEATURES_PREVIEWS_SECTION, tabs[0]), inStock),
    sold_out: announcementPreview(previewSelection(doc, FEATURES_PREVIEWS_SECTION, tabs[1]), soldOut),
    widget: widgetPreview(previewSelection(doc, FEATURES_PREVIEWS_SECTION, tabs[2]), widget),
  };
}

export function featuresPreviewDeletionMarker(node: GraphNode, owner: GraphNode | undefined): string | undefined {
  if (isFeaturesWidgetSection(owner) && isFeaturesWidgetSlot(node)) return FEATURES_WIDGET_REMOVED;
  if (isFeaturesPreviewsSection(owner)) return matchFeaturesTab(node)?.removed;
}

export function projectFeaturesPreviewNodeProps(node: GraphNode, nodes: Record<string, GraphNode>) {
  const clean: GraphNode["props"] = {};
  if (isFeaturesWidgetSection(node) || isFeaturesPreviewsSection(node)) {
    const slots = node.id === FEATURES_WIDGET_SECTION ? [showcase] : tabs;
    for (const slot of slots) {
      if (node.props?.[slot.removed] === true && !Object.hasOwn(nodes, slot.id)) clean[slot.removed] = true;
    }
    return clean;
  }
  if (isFeaturesWidgetSection(nodes[FEATURES_WIDGET_SECTION]) && isFeaturesWidgetSlot(node)) {
    return projectFeaturesWidgetProps(node.props);
  }
  const tab = isFeaturesPreviewsSection(nodes[FEATURES_PREVIEWS_SECTION]) && matchFeaturesTab(node);
  return tab ? projectFeaturesWidgetProps(node.props, tab.mode) : clean;
}
