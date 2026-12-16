import { HOME_MONITORING_CODEC, readHomeMonitoringNodes, retainsInheritedHomeMonitoringTopology } from "./homeMonitoringNodes";
import { resolveNativeHomeSections, type NativeHomeSections } from "./nativeHomeSections";
import { sanitizeMonitoringInstances, type NativeMonitoringInstance } from "./nativeMonitoring";
import type { GraphNode, SiteGraphDocument } from "./pageGraph";
import { DEFAULT_HERO_CONFIG, normalizeHeroAppearance, type HeroAppearance, type HeroConfig, type PageLayoutSpacing, type PageSectionAlignment } from "./presentation";
import type { MonitoringAppearance } from "./website";

export const nativeHomePresentationAnchors = {
  hero: { nodeId: "home-hero", kind: "hero_recipe", prop: "nativeHomeHero" },
  monitoring: { nodeId: "home-telemetry", kind: "counters", prop: "nativeHomeMonitoring" },
} as const;

export type NativeHomePresentationKind = keyof typeof nativeHomePresentationAnchors;
export interface NativeHomeHero extends Partial<Pick<HeroAppearance, "gradientStart" | "gradientEnd" | "gradientAngle" | "textWeight" | "highlightColor">> {
  badgeText?: string;
  actionOrder?: "features-first";
  badgeStyle?: "subtle" | "outline" | "solid";
  fontSizePreset?: HeroConfig["fontSizePreset"];
  alignment?: PageSectionAlignment;
  spacing?: PageLayoutSpacing;
}

const monitoringLabels = ["title", "healthy", "blocked", "stale", "waiting", "loading", "refreshing", "noCheck"] as const;
export type NativeHomeMonitoring = Partial<Record<typeof monitoringLabels[number] | "scheduledLabel", string>> &
  { layout?: MonitoringAppearance["layout"]; instances?: NativeMonitoringInstance[] };

export interface NativeHomePresentation {
  hero?: NativeHomeHero;
  monitoring?: NativeHomeMonitoring;
  sections?: NativeHomeSections;
}

const asObject = (input: unknown): Record<string, unknown> | undefined =>
  input && typeof input === "object" && !Array.isArray(input) ? input as Record<string, unknown> : undefined;
const field = (input: Record<string, unknown>, name: string) => Object.hasOwn(input, name) ? input[name] : undefined;
const label = (value: unknown, max: number): value is string =>
  typeof value === "string" && value.trim().length > 0 && value.length <= max && !/[\x00-\x1f\x7f]/.test(value);
const hex = (value: unknown): value is string => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);

export function sanitizeNativeHomeHero(input: unknown): NativeHomeHero | undefined {
  const props = asObject(input);
  if (!props) return;
  const clean: NativeHomeHero = {};
  const badgeText = field(props,"badgeText");
  if (field(props,"actionOrder") === "features-first") clean.actionOrder = "features-first";
  if (label(badgeText,120)) clean.badgeText = badgeText;
  const badgeStyle = field(props,"badgeStyle");
  if (badgeStyle === "subtle" || badgeStyle === "outline" || badgeStyle === "solid") clean.badgeStyle = badgeStyle;
  const fontSize = field(props,"fontSizePreset");
  if (fontSize === "compact" || fontSize === "standard" || fontSize === "display") clean.fontSizePreset = fontSize;
  const alignment = field(props,"alignment");
  if (alignment === "left" || alignment === "center") clean.alignment = alignment;
  const spacing = field(props,"spacing");
  if (spacing === "compact" || spacing === "standard" || spacing === "spacious") clean.spacing = spacing;
  const weight = field(props,"textWeight");
  if (weight === "semibold" || weight === "bold" || weight === "extra-bold") clean.textWeight = weight;
  const angle = field(props,"gradientAngle");
  if (typeof angle === "number" && Number.isInteger(angle) && angle >= 0 && angle <= 360) clean.gradientAngle = angle;
  for (const key of ["gradientStart","gradientEnd","highlightColor"] as const) {
    const color = field(props,key);
    if (hex(color)) clean[key] = color.toLowerCase();
  }
  return Object.keys(clean).length ? clean : undefined;
}

export function sanitizeNativeHomeMonitoring(input: unknown): NativeHomeMonitoring | undefined {
  const props = asObject(input);
  if (!props) return;
  const clean: NativeHomeMonitoring = {};
  const instances = sanitizeMonitoringInstances(field(props, "instances"));
  if (instances !== undefined) clean.instances = instances;
  const layout = field(props,"layout");
  if (layout === "cards" || layout === "inline" || layout === "stacked") clean.layout = layout;
  for (const key of [...monitoringLabels, "scheduledLabel"] as const) {
    const text = field(props,key);
    if (label(text,160)) clean[key] = text;
  }
  return Object.keys(clean).length ? clean : undefined;
}

export function getNativeHomePresentationAnchor(graph: SiteGraphDocument | undefined, kind: NativeHomePresentationKind) {
  if (!Object.hasOwn(nativeHomePresentationAnchors,kind)) return;
  const spec = nativeHomePresentationAnchors[kind];
  const route = graph?.routes?.["route-home"];
  if (graph?.isSyntheticSandbox || route?.id !== "route-home" || route.path !== "/" ||
      route.documentId !== "doc-home" || route.builtInKey !== "home" || route.enabled !== true ||
      route.minAudience !== "anonymous") return;
  const doc = graph?.documents?.["doc-home"];
  if (doc?.id !== "doc-home" || doc.routeId !== route.id || !Array.isArray(doc.rootNodeIds) ||
      !doc.rootNodeIds.includes(spec.nodeId)) return;
  const node = doc.nodes?.[spec.nodeId];
  if (!node || node.id !== spec.nodeId || node.kind !== spec.kind || node.parentId !== null || node.slotName !== "root" ||
      node.disposition === "explicit_blank" || node.disposition === "intentionally_deleted" ||
      (node.visibleAudiences !== undefined && (!Array.isArray(node.visibleAudiences) ||
        (node.visibleAudiences.length && !node.visibleAudiences.includes("anonymous"))))) return;
  if (kind === "monitoring" && (node.binding?.providerId !== "monitoring_status" ||
      node.binding.requiredAudience !== "anonymous")) return;
  return node;
}

export function resolveNativeHomeMonitoring(graph: SiteGraphDocument | undefined): NativeHomeMonitoring | undefined {
  const anchor = getNativeHomePresentationAnchor(graph, "monitoring");
  if (!graph || !anchor) return;
  const monitoring = sanitizeNativeHomeMonitoring(anchor.props?.nativeHomeMonitoring);
  if (!Object.hasOwn(anchor.props, HOME_MONITORING_CODEC)) return monitoring;
  const { instances: _legacy, ...appearance } = monitoring ?? {};
  const instances = readHomeMonitoringNodes(graph, anchor);
  if (instances !== undefined && !retainsInheritedHomeMonitoringTopology(graph, anchor, instances))
    return { ...appearance, instances };
  return Object.keys(appearance).length ? appearance : undefined;
}

export function resolveNativeHomePresentation(
  source: string | undefined, graph: SiteGraphDocument | undefined,
): NativeHomePresentation | undefined {
  if (source !== "published") return;
  const hero = sanitizeNativeHomeHero(getNativeHomePresentationAnchor(graph,"hero")?.props?.nativeHomeHero);
  const monitoring = resolveNativeHomeMonitoring(graph);
  const sections = resolveNativeHomeSections(graph);
  return hero || monitoring || sections ? { hero, monitoring, ...(sections ? { sections } : {}) } : undefined;
}

export function projectNativeHomePresentationProps(graph: SiteGraphDocument, node: GraphNode): GraphNode["props"] {
  if (node.id === nativeHomePresentationAnchors.hero.nodeId && getNativeHomePresentationAnchor(graph,"hero") === node) {
    const hero = sanitizeNativeHomeHero(node.props?.nativeHomeHero);
    return hero ? { nativeHomeHero: hero } : {};
  }
  if (node.id === nativeHomePresentationAnchors.monitoring.nodeId && getNativeHomePresentationAnchor(graph,"monitoring") === node) {
    const monitoring = resolveNativeHomeMonitoring(graph);
    return monitoring ? { nativeHomeMonitoring: monitoring } : {};
  }
  return {};
}

/** Copy only present style properties; messages, links, rotation and all
 * timing stay on the native configuration object. */
export function applyNativeHomeHero(base: HeroConfig | undefined, patch: NativeHomeHero | undefined) {
  if (!patch) return base;
  const { fontSizePreset, gradientStart, gradientEnd, gradientAngle, textWeight, highlightColor } = patch;
  if (fontSizePreset === undefined && gradientStart === undefined && gradientEnd === undefined &&
      gradientAngle === undefined && textWeight === undefined && highlightColor === undefined) return base;
  const original = base ?? DEFAULT_HERO_CONFIG;
  return {
    ...original,
    ...(fontSizePreset !== undefined ? { fontSizePreset } : {}),
    appearance: normalizeHeroAppearance({ gradientStart, gradientEnd, gradientAngle, textWeight, highlightColor },
      normalizeHeroAppearance(original.appearance)),
  };
}

export function applyNativeHomeMonitoring(base: MonitoringAppearance, patch: NativeHomeMonitoring | undefined) {
  if (!patch) return base;
  const copy = { ...base.copy };
  for (const key of monitoringLabels) if (typeof patch[key] === "string") copy[key] = patch[key];
  return { ...base, layout: patch.layout ?? base.layout, copy };
}
