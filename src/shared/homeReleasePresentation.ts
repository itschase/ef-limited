import { readNativeReleaseSlots, type NativeReleaseSlots } from "./nativeReleaseSlots";
import type { GraphNode, SiteGraphDocument } from "./pageGraph";

export const HOME_RELEASE_DOCUMENT = "doc-home";
export const HOME_RELEASE_SECTION = "home-listings-section";
export const HOME_RELEASE_COLLECTION = "home-listings-collection";
export const HOME_RELEASE_TEMPLATE = "home-listings-item-template";

export const HOME_RELEASE_BADGE_NODE = "home-listings-card-badge";
export const HOME_RELEASE_METADATA_NODE = "home-listings-card-metadata";
export const HOME_RELEASE_PRICE_NODE = "home-listings-card-price";
const badgePlacements = {
  badge: "media",
  "availability-media": "media",
  "availability-before-title": "before-title",
  "availability-after-title": "after-title",
  "availability-after-times": "after-times",
  "availability-hidden": "hidden",
} as const;
export const HOME_RELEASE_BADGE_SLOTS = Object.keys(badgePlacements).filter(slot => slot !== "badge");
const badgeSlotLabels: Record<keyof typeof badgePlacements, string> = {
  badge: "On image",
  "availability-media": "On image",
  "availability-before-title": "Before title",
  "availability-after-title": "After title",
  "availability-after-times": "After dates",
  "availability-hidden": "Hidden",
};

export function isHomeReleaseBadgeSlot(slot: string): slot is keyof typeof badgePlacements {
  return Object.hasOwn(badgePlacements, slot);
}
export function homeReleaseBadgeSlotLabel(slot: string) {
  return isHomeReleaseBadgeSlot(slot) ? badgeSlotLabels[slot] : slot;
}
export function homeReleaseBadgeSlotForPlacement(value: unknown) {
  return HOME_RELEASE_BADGE_SLOTS.find(slot => isHomeReleaseBadgeSlot(slot) && badgePlacements[slot] === value);
}

export function isCanonicalHomeReleaseBadge(node: GraphNode | undefined): node is GraphNode {
  return Boolean(node?.id === HOME_RELEASE_BADGE_NODE && node.kind === "badge" &&
    node.parentId === HOME_RELEASE_TEMPLATE && node.binding?.providerId === "releases" &&
    node.binding.fieldPath === "isAvailable" && node.binding.requiredAudience === "anonymous" &&
    publicAudience(node) && !blank(node) && node.originTag !== "synthetic_fixture");
}

const copyFields = [
  ["sectionBadge", "homeReleaseBadgeAuthored", 160],
  ["sectionTitle", "homeReleaseTitleAuthored", 250],
  ["sectionSubtitle", "homeReleaseSubtitleAuthored", 1000],
  ["archiveEmptyTitle", "homeReleaseEmptyTitleAuthored", 120],
  ["archiveEmptyDescription", "homeReleaseEmptyDescriptionAuthored", 340],
] as const;
const cardFields = [
  { field: "media", id: "home-listings-card-media", kind: "image", slot: "media", marker: "homeReleaseHideMedia" },
  { field: "badge", id: HOME_RELEASE_BADGE_NODE, kind: "badge", slot: "badge", marker: "homeReleaseHideBadge" },
  { field: "title", id: "home-listings-card-title", kind: "heading", slot: "default", marker: "homeReleaseHideTitle" },
  { field: "summary", id: "home-listings-card-desc", kind: "text", slot: "default", marker: "homeReleaseHideSummary" },
  { field: "metadata", id: HOME_RELEASE_METADATA_NODE, kind: "metadata_pair", slot: "metadata", marker: "homeReleaseHideMetadata" },
  { field: "price", id: HOME_RELEASE_PRICE_NODE, kind: "field_binding", slot: "metadata", marker: "homeReleasePriceDeleted" },
] as const;

export const homeReleaseMediaPositions = { center: "50% 50%", top: "50% 0%", bottom: "50% 100%", left: "0% 50%", right: "100% 50%" } as const;

export type HomeReleaseCardStyle = {
  mediaFocus?: keyof typeof homeReleaseMediaPositions;
  mediaFit?: "cover" | "contain";
  density?: "compact" | "comfortable";
  mobileDensity?: "compact" | "comfortable";
  surface?: "outline" | "muted";
  gridColumns?: 2 | 3 | 4;
  mobileLayout?: "carousel" | "stack" | "2col";
  gridGap?: "tight" | "standard" | "roomy";
  mediaAspect?: "16/10" | "16/9" | "4/3" | "1/1";
  mediaRadius?: "none" | "sm" | "md" | "lg";
  mediaBorder?: "default" | "none";
  actionsAlign?: "stretch" | "start" | "center" | "end";
  badgeVariant?: "default" | "compact" | "minimal";
  hideTimestamps?: true;
  hidePrice?: true;
  hideViewHistory?: true;
};

export function sanitizeHomeReleaseCardStyleProps(input: GraphNode["props"]): GraphNode["props"] {
  const style = readCardStyle(input);
  const clean: GraphNode["props"] = {};
  const slots = readCardSlots(input);
  if (slots?.badge !== undefined) clean.homeReleaseBadgePlacement = slots.badge;
  if (slots?.metadata !== undefined) clean.homeReleaseMetadataPlacement = slots.metadata;
  if (style.mediaFocus !== undefined) clean.homeReleaseMediaFocus = style.mediaFocus;
  if (style.mediaFit !== undefined) clean.homeReleaseMediaFit = style.mediaFit;
  if (style.density !== undefined) clean.homeReleaseCardDensity = style.density;
  if (style.mobileDensity !== undefined) clean.homeReleaseMobileCardDensity = style.mobileDensity;
  if (style.surface !== undefined) clean.homeReleaseCardSurface = style.surface;
  if (style.gridColumns !== undefined) clean.homeReleaseGridColumns = style.gridColumns;
  if (style.mobileLayout !== undefined) clean.homeReleaseMobileLayout = style.mobileLayout;
  if (style.gridGap !== undefined) clean.homeReleaseGridGap = style.gridGap;
  if (style.mediaAspect !== undefined) clean.homeReleaseMediaAspect = style.mediaAspect;
  if (style.mediaRadius !== undefined) clean.homeReleaseMediaRadius = style.mediaRadius;
  if (style.mediaBorder !== undefined) clean.homeReleaseMediaBorder = style.mediaBorder;
  if (style.actionsAlign !== undefined) clean.homeReleaseActionsAlign = style.actionsAlign;
  if (style.badgeVariant !== undefined) clean.homeReleaseBadgeVariant = style.badgeVariant;
  if (style.hideTimestamps === true) clean.homeReleaseHideTimestamps = true;
  if (style.hidePrice === true) clean.homeReleaseHidePrice = true;
  if (style.hideViewHistory === true) clean.homeReleaseHideViewHistory = true;
  return clean;
}

function readCardSlots(input: GraphNode["props"]) {
  return readNativeReleaseSlots({
    badge: input?.homeReleaseBadgePlacement,
    metadata: input?.homeReleaseMetadataPlacement,
  });
}

function readCardStyle(input: GraphNode["props"]): HomeReleaseCardStyle {
  const {
    homeReleaseMediaFocus,
    homeReleaseMediaFit,
    homeReleaseCardDensity,
    homeReleaseMobileCardDensity,
    homeReleaseCardSurface,
    homeReleaseGridColumns,
    homeReleaseMobileLayout,
    homeReleaseGridGap,
    homeReleaseMediaAspect,
    homeReleaseMediaRadius,
    homeReleaseMediaBorder,
    homeReleaseActionsAlign,
    homeReleaseBadgeVariant,
    homeReleaseHideTimestamps,
    homeReleaseHidePrice,
    homeReleaseHideViewHistory,
  } = input ?? {};
  const style: HomeReleaseCardStyle = {};
  if (typeof homeReleaseMediaFocus === "string" && Object.hasOwn(homeReleaseMediaPositions, homeReleaseMediaFocus)) {
    style.mediaFocus = homeReleaseMediaFocus as keyof typeof homeReleaseMediaPositions;
  }
  if (homeReleaseMediaFit === "cover" || homeReleaseMediaFit === "contain") style.mediaFit = homeReleaseMediaFit;
  if (homeReleaseCardDensity === "compact" || homeReleaseCardDensity === "comfortable") style.density = homeReleaseCardDensity;
  if (homeReleaseMobileCardDensity === "compact" || homeReleaseMobileCardDensity === "comfortable") style.mobileDensity = homeReleaseMobileCardDensity;
  if (homeReleaseCardSurface === "outline" || homeReleaseCardSurface === "muted") style.surface = homeReleaseCardSurface;
  if (homeReleaseGridColumns === 2 || homeReleaseGridColumns === 3 || homeReleaseGridColumns === 4) style.gridColumns = homeReleaseGridColumns;
  if (homeReleaseMobileLayout === "carousel" || homeReleaseMobileLayout === "stack" || homeReleaseMobileLayout === "2col") style.mobileLayout = homeReleaseMobileLayout;
  if (homeReleaseGridGap === "tight" || homeReleaseGridGap === "standard" || homeReleaseGridGap === "roomy") style.gridGap = homeReleaseGridGap;
  if (homeReleaseMediaAspect === "16/10" || homeReleaseMediaAspect === "16/9" || homeReleaseMediaAspect === "4/3" || homeReleaseMediaAspect === "1/1") style.mediaAspect = homeReleaseMediaAspect;
  if (homeReleaseMediaRadius === "none" || homeReleaseMediaRadius === "sm" || homeReleaseMediaRadius === "md" || homeReleaseMediaRadius === "lg") style.mediaRadius = homeReleaseMediaRadius;
  if (homeReleaseMediaBorder === "default" || homeReleaseMediaBorder === "none") style.mediaBorder = homeReleaseMediaBorder;
  if (homeReleaseActionsAlign === "stretch" || homeReleaseActionsAlign === "start" || homeReleaseActionsAlign === "center" || homeReleaseActionsAlign === "end") style.actionsAlign = homeReleaseActionsAlign;
  if (homeReleaseBadgeVariant === "default" || homeReleaseBadgeVariant === "compact" || homeReleaseBadgeVariant === "minimal") style.badgeVariant = homeReleaseBadgeVariant;
  if (homeReleaseHideTimestamps === true) style.hideTimestamps = true;
  if (homeReleaseHidePrice === true) style.hidePrice = true;
  if (homeReleaseHideViewHistory === true) style.hideViewHistory = true;
  return style;
}
export function describeHomeReleaseCardStyle(input: Readonly<Record<string, unknown>>) {
  const style = readCardStyle(input as GraphNode["props"]);
  const spacing = (value: HomeReleaseCardStyle["density"]) =>
    value === "compact" ? "Compact (12px)" : value === "comfortable" ? "Comfortable (24px)" : "Standard (20px)";
  const desktop = spanning(spacing(style.density), style.density ? "Authored base" : "Native default");
  const mobile = spanning(spacing(style.mobileDensity ?? style.density),
    style.mobileDensity ? "Authored mobile override" : style.density ? "Inherited from authored base" : "Inherited native default");
  return {
    homeReleaseMediaFocus: spanning(style.mediaFocus ?? "Center", style.mediaFocus ? "Authored" : "Native default"),
    homeReleaseMediaFit: spanning(style.mediaFit === "contain" ? "Contain" : "Cover", style.mediaFit ? "Authored" : "Native default"),
    homeReleaseCardDensity: `Desktop (640px and up): ${desktop}. Below 640px: ${mobile}.`,
    homeReleaseMobileCardDensity: `Below 640px: ${mobile}.`,
    homeReleaseCardSurface: spanning(style.surface === "outline" ? "Outline (transparent background)" :
      style.surface === "muted" ? "Muted surface" : "Standard card surface", style.surface ? "Authored" : "Native default"),
    homeReleaseGridColumns: spanning(style.gridColumns ? `${style.gridColumns} columns` : "3 columns (Responsive 1->2->3)", style.gridColumns ? "Authored" : "Native default"),
    homeReleaseMobileLayout: spanning(style.mobileLayout === "stack" ? "Stacked (1 column)" : style.mobileLayout === "2col" ? "2-column grid" : "Horizontal carousel", style.mobileLayout ? "Authored" : "Native default"),
    homeReleaseGridGap: spanning(style.gridGap === "tight" ? "Tight (16px)" : style.gridGap === "roomy" ? "Roomy (32px)" : "Standard (24px)", style.gridGap ? "Authored" : "Native default"),
    homeReleaseMediaAspect: spanning(style.mediaAspect ?? "16/10", style.mediaAspect ? "Authored" : "Native default"),
    homeReleaseMediaRadius: spanning(style.mediaRadius ?? "Card inner radius", style.mediaRadius ? "Authored" : "Native default"),
    homeReleaseMediaBorder: spanning(style.mediaBorder === "none" ? "Borderless" : "Default frame", style.mediaBorder ? "Authored" : "Native default"),
    homeReleaseActionsAlign: spanning(style.actionsAlign ?? "Full-width bottom", style.actionsAlign ? "Authored" : "Native default"),
    homeReleaseBadgeVariant: spanning(style.badgeVariant ?? "Default badge", style.badgeVariant ? "Authored" : "Native default"),
    homeReleaseMetadataPlacement: spanning(readCardSlots(input as GraphNode["props"])?.metadata ?? "After summary", readCardSlots(input as GraphNode["props"])?.metadata ? "Authored" : "Native default"),
    homeReleaseHideTimestamps: spanning(style.hideTimestamps ? "Hidden" : "Shown", style.hideTimestamps ? "Authored" : "Native default"),
    homeReleaseHidePrice: spanning(style.hidePrice ? "Hidden" : "Shown (members when priced)", style.hidePrice ? "Authored" : "Native default"),
    homeReleaseHideViewHistory: spanning(style.hideViewHistory ? "Hidden" : "Shown", style.hideViewHistory ? "Authored" : "Native default"),
  } satisfies Record<string, string>;

  function spanning(value: string, source: string) { return `${value} · ${source}`; }
}

export type HomeReleaseCardFields = Partial<Record<typeof cardFields[number]["field"], false>>;
export interface HomeReleasePresentation {
  hideSection?: true;
  hideCards?: true;
  copy?: Partial<Record<typeof copyFields[number][0], string>>;
  limit?: number;
  cardFields?: HomeReleaseCardFields;
  cardStyle?: HomeReleaseCardStyle;
  cardSlots?: NativeReleaseSlots;
}

const blank = (node: GraphNode) => node.disposition === "explicit_blank" || node.disposition === "intentionally_deleted";
const publicAudience = (node: GraphNode) => node.visibleAudiences === undefined ||
  (Array.isArray(node.visibleAudiences) && (!node.visibleAudiences.length || node.visibleAudiences.includes("anonymous")));

function section(node: GraphNode | undefined): node is GraphNode & { id: typeof HOME_RELEASE_SECTION; kind: "section" } {
  return node?.id === HOME_RELEASE_SECTION && node.kind === "section" && node.parentId === null && node.slotName === "root";
}
function collection(node: GraphNode | undefined): node is GraphNode & { id: typeof HOME_RELEASE_COLLECTION; kind: "collection" } {
  return node?.id === HOME_RELEASE_COLLECTION && node.kind === "collection" &&
    node.parentId === HOME_RELEASE_SECTION && node.slotName === "default";
}
function template(node: GraphNode | undefined): node is GraphNode & { id: typeof HOME_RELEASE_TEMPLATE; kind: "release_card" } {
  return node?.id === HOME_RELEASE_TEMPLATE && node.kind === "release_card" &&
    node.parentId === HOME_RELEASE_COLLECTION && node.slotName === "itemTemplate";
}
function fieldRule(node: GraphNode | undefined) {
  if (!node || node.parentId !== HOME_RELEASE_TEMPLATE || node.originTag === "synthetic_fixture") return;
  if (node.id === HOME_RELEASE_PRICE_NODE &&
      (node.binding?.providerId !== "releases" || node.binding.fieldPath !== "price" ||
        node.binding.requiredAudience !== "member" || publicAudience(node))) return;
  return cardFields.find(rule => rule.id === node.id && rule.kind === node.kind && (rule.field === "badge" ? isHomeReleaseBadgeSlot(node.slotName) : rule.slot === node.slotName));
}
function readCopy(node: GraphNode): NonNullable<HomeReleasePresentation["copy"]> {
  const copy: NonNullable<HomeReleasePresentation["copy"]> = {};
  for (const [key, authored, max] of copyFields) {
    const value = node.props?.[key];
    if (node.props?.[authored] === true && typeof value === "string" && value.length <= max &&
        !/[\x00-\x08\x0b-\x1f\x7f]/.test(value)) copy[key] = value;
  }
  return copy;
}
function readLimit(node: GraphNode) {
  const limit = node.binding?.limit;
  return node.props?.homeReleaseCountAuthored === true && node.binding?.providerId === "releases" &&
    node.binding.requiredAudience === "anonymous" && typeof limit === "number" && Number.isInteger(limit) &&
    limit >= 1 && limit <= 10 ? limit : undefined;
}
export function getHomeReleaseCardTemplate(graph: SiteGraphDocument): GraphNode | undefined {
  const route = graph.routes?.["route-home"];
  if (graph.isSyntheticSandbox || route?.id !== "route-home" || route.path !== "/" ||
      route.builtInKey !== "home" || route.enabled !== true || route.documentId !== HOME_RELEASE_DOCUMENT ||
      route.minAudience !== "anonymous") return;
  const doc = graph.documents?.[HOME_RELEASE_DOCUMENT];
  if (doc?.routeId !== route.id || !doc.rootNodeIds.includes(HOME_RELEASE_SECTION)) return;
  const heading = doc.nodes[HOME_RELEASE_SECTION];
  const feed = doc.nodes[HOME_RELEASE_COLLECTION];
  const card = doc.nodes[HOME_RELEASE_TEMPLATE];
  if (!section(heading) || !collection(feed) || !template(card) ||
      [heading, feed, card].some(node => blank(node) || !publicAudience(node)) ||
      heading.slotOverrides?.default?.mode === "blank" || feed.slotOverrides?.itemTemplate?.mode === "blank") return;
  return card;
}
/** The native legacy page setting may allow more cards than a Studio override. */
export function inheritedHomeReleaseCardCount(limit: unknown): number {
  return typeof limit === "number" && limit > 0 ? Math.min(12, Math.round(limit)) : 3;
}

export function getHomeReleaseCardCountOverride(graph: SiteGraphDocument): number | undefined {
  if (!getHomeReleaseCardTemplate(graph)) return;
  return readLimit(graph.documents[HOME_RELEASE_DOCUMENT].nodes[HOME_RELEASE_COLLECTION]);
}

export function homeReleaseDeletionMarker(node: GraphNode, owner: GraphNode | undefined) {
  return template(owner) ? fieldRule(node)?.marker : undefined;
}
export function projectHomeReleaseProps(node: GraphNode, nodes: Record<string, GraphNode>): GraphNode["props"] {
  const clean: GraphNode["props"] = {};
  if (section(node)) {
    const copy = readCopy(node);
    for (const [key, marker] of copyFields) {
      if (!Object.hasOwn(copy, key)) continue;
      clean[marker] = true;
      if (key === "archiveEmptyTitle" || key === "archiveEmptyDescription") clean[key] = copy[key]!;
    }
  } else if (collection(node) && readLimit(node) !== undefined) {
    clean.homeReleaseCountAuthored = true;
  } else if (template(node)) {
    Object.assign(clean, sanitizeHomeReleaseCardStyleProps(node.props));
    const badge = nodes[HOME_RELEASE_BADGE_NODE];
    // Compatibility read only: a structural badge never carries a shadow placement prop.
    if (badge && badge.parentId === node.id && badge.slotName !== "badge" && isHomeReleaseBadgeSlot(badge.slotName)) delete clean.homeReleaseBadgePlacement;
    for (const rule of cardFields) {
      const original = nodes[rule.id];
      if (node.props?.[rule.marker] === true && !original) clean[rule.marker] = true;
      // The member binding is not exported. Preserve only its explicit hide decision.
      if (rule.field === "price" && original && fieldRule(original) === rule && blank(original)) clean[rule.marker] = true;
    }
  }
  return clean;
}

export function resolveHomeReleasePresentation(
  source: string | undefined, graph: SiteGraphDocument | undefined,
): HomeReleasePresentation | undefined {
  const route = graph?.routes?.["route-home"];
  if (source !== "published" || graph?.isSyntheticSandbox || route?.id !== "route-home" ||
      route.path !== "/" || route.builtInKey !== "home" || route.enabled !== true ||
      route.documentId !== HOME_RELEASE_DOCUMENT || route.minAudience !== "anonymous") return;
  const doc = graph?.documents?.[HOME_RELEASE_DOCUMENT];
  if (doc?.routeId !== route.id || !Array.isArray(doc.rootNodeIds) || !doc.rootNodeIds.includes(HOME_RELEASE_SECTION)) return;
  const heading = doc.nodes?.[HOME_RELEASE_SECTION];
  if (!section(heading) || !publicAudience(heading)) return;
  if (blank(heading)) return { hideSection: true };
  const view: HomeReleasePresentation = { copy: readCopy(heading) };
  const feed = doc.nodes[HOME_RELEASE_COLLECTION];
  if (!collection(feed) || !publicAudience(feed)) return view;
  if (blank(feed)) return { ...view, hideCards: true };
  view.limit = readLimit(feed);
  const card = doc.nodes[HOME_RELEASE_TEMPLATE];
  const slot = feed.slotOverrides?.itemTemplate;
  if (slot?.mode === "blank" && slot.disposition === "explicit_blank") return { ...view, hideCards: true };
  if (!card) {
    const hasReplacement = Object.values(doc.nodes).some(node => node.parentId === feed.id && node.slotName === "itemTemplate");
    if (slot?.mode === "replace" && slot.disposition === "authored" && !hasReplacement) view.hideCards = true;
    return view;
  }
  if (!template(card) || !publicAudience(card)) return view;
  if (blank(card)) return { ...view, hideCards: true };
  const fields: HomeReleaseCardFields = {};
  for (const rule of cardFields) {
    const node = doc.nodes[rule.id];
    const activeSlot = rule.field === "badge" && node && fieldRule(node) === rule ? node.slotName : rule.slot;
    const slotOverride = card.slotOverrides?.[activeSlot];
    if ((slotOverride?.mode === "blank" && slotOverride.disposition === "explicit_blank") ||
        (!node && card.props?.[rule.marker] === true) ||
        (fieldRule(node) === rule && (rule.field === "price" || publicAudience(node)) && blank(node))) fields[rule.field] = false;
  }
  view.cardFields = fields;
  const slots = readCardSlots(card.props) ?? {};
  const badge = doc.nodes[HOME_RELEASE_BADGE_NODE];
  if (badge && badge.parentId === card.id && badge.slotName !== "badge" && isHomeReleaseBadgeSlot(badge.slotName)) {
    delete slots.badge;
    if (isCanonicalHomeReleaseBadge(badge) && fields.badge !== false &&
        badgePlacements[badge.slotName] !== "media") slots.badge = badgePlacements[badge.slotName];
  }
  if (Object.keys(slots).length) view.cardSlots = slots;
  const style = readCardStyle(card.props);
  if (Object.keys(style).length) view.cardStyle = style;
  return view;
}
