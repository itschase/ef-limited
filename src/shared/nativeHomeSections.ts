import type { SiteGraphDocument } from "./pageGraph";
import { orderedPageSections } from "./pageSections";
import { DEFAULT_HOME_SECTION_ORDER, type HomePageContentConfig, type HomeSectionKey } from "./presentation";

export const NATIVE_HOME_DOCUMENT = "doc-home";

export interface NativeHomeSections {
  order?: string[];
  hidden?: string[];
}

const builtIns = new Set<string>(DEFAULT_HOME_SECTION_ORDER);
// The existing page settings allow six built-in sections and up to sixteen extras.
const maxSections = builtIns.size + 16;

function isSectionKey(key: unknown): key is string {
  return typeof key === "string" && (builtIns.has(key) ||
    (key.startsWith("extra:") && key.length > 6 && key.length <= 70 && !/[\x00-\x1f\x7f]/.test(key)));
}

function readKeys(value: unknown): string[] | undefined {
  if (!Array.isArray(value) || value.length > maxSections || !value.every(isSectionKey)) return;
  if (new Set(value).size !== value.length) return;
  return [...value];
}

export function sanitizeNativeHomeSections(value: unknown): NativeHomeSections | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return;
  const props = value as Record<string, unknown>;
  const order = Object.hasOwn(props, "order") ? readKeys(props.order) : undefined;
  const hidden = Object.hasOwn(props, "hidden") ? readKeys(props.hidden) : undefined;
  if ((Object.hasOwn(props, "order") && !order) || (Object.hasOwn(props, "hidden") && !hidden)) return;
  if (!order?.length && !hidden?.length) return;
  return {
    ...(order?.length ? { order } : {}),
    ...(hidden?.length ? { hidden } : {}),
  };
}

export function getNativeHomeSectionDocument(graph: SiteGraphDocument | undefined) {
  const route = graph?.routes?.["route-home"];
  if (graph?.isSyntheticSandbox || route?.isSyntheticFixture || route?.id !== "route-home" ||
      route.path !== "/" || route.builtInKey !== "home" || route.minAudience !== "anonymous" ||
      !route.enabled || route.documentId !== NATIVE_HOME_DOCUMENT) return;
  const doc = graph?.documents?.[NATIVE_HOME_DOCUMENT];
  return doc?.id === NATIVE_HOME_DOCUMENT && doc.routeId === route.id ? doc : undefined;
}

export function resolveNativeHomeSections(graph: SiteGraphDocument | undefined) {
  return sanitizeNativeHomeSections(getNativeHomeSectionDocument(graph)?.nativeHomeSections);
}

export function isNativeHomeSectionHidden(layout: NativeHomeSections | undefined, key: string) {
  return layout?.hidden?.includes(key) ?? false;
}

function originalOrder(home: HomePageContentConfig): string[] {
  const order: readonly HomeSectionKey[] = home.initializedBlank
    ? home.sectionOrder ?? []
    : home.sectionOrder?.length ? home.sectionOrder : DEFAULT_HOME_SECTION_ORDER;
  return orderedPageSections(order, home.extraSections);
}

/** Project only actual identifiers in the selected native content revision. */
export function projectNativeHomeSections(graph: SiteGraphDocument | undefined, home: HomePageContentConfig) {
  const layout = resolveNativeHomeSections(graph);
  if (!layout) return;
  const keys = new Set(originalOrder(home));
  const order = layout.order?.filter(key => keys.has(key));
  const hidden = layout.hidden?.filter(key => keys.has(key));
  return sanitizeNativeHomeSections({ ...(order ? { order } : {}), ...(hidden ? { hidden } : {}) });
}

export function resolveHomeSectionOrder(home: HomePageContentConfig, layout?: NativeHomeSections): string[] {
  const original = originalOrder(home);
  if (!layout?.order?.length) return original;
  const known = new Set(original);
  const placed = layout.order.filter(key => known.has(key));
  if (!placed.length) return original;

  // Entries introduced by later page-settings edits keep their native
  // relative position beside the nearest preceding section with a placement.
  const placedKeys = new Set(placed);
  const beforeFirst: string[] = [];
  const after = new Map<string, string[]>();
  let current = beforeFirst;
  for (const key of original) {
    if (placedKeys.has(key)) {
      current = [];
      after.set(key, current);
    } else {
      current.push(key);
    }
  }
  return [...beforeFirst, ...placed.flatMap(key => [key, ...(after.get(key) ?? [])])];
}
