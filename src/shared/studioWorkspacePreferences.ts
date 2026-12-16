import { getStateOnlyRootState, type PageGraphDocument, type ViewportBreakpoint } from "./pageGraph";

type WorkspaceView = {
  breakpoint: ViewportBreakpoint;
  desktopWidth: "fluid" | 1280;
  scale: "fit" | "actual";
};
export type StudioWorkspaceRoutePreference = WorkspaceView & { documentId: string; selection: string[] };
export type StudioWorkspacePreferences = { disclosures?: StudioDisclosures; rails?: StudioRailPreferences; lastRoute: string | null; routes: Record<string, StudioWorkspaceRoutePreference> };
export const defaultWorkspaceView: WorkspaceView = { breakpoint: "desktop", desktopWidth: "fluid", scale: "fit" };
export const emptyWorkspacePreferences = (): StudioWorkspacePreferences => ({ lastRoute: null, routes: {} });

const MAX_ROUTES = 48;
const MAX_STORED_LENGTH = 65_536;
const MAX_TRAIL = 32;
const validId = (value: unknown): value is string =>
  typeof value === "string" && /^[a-z0-9][a-z0-9_.:-]{0,199}$/i.test(value) &&
  !Object.hasOwn(Object.prototype, value);
const record = (value: unknown): value is Record<string, unknown> => Boolean(value && typeof value === "object" && !Array.isArray(value));

export const studioRailLimits = {
  outline: { min: 208, max: 352, initial: 256 },
  inspector: { min: 240, max: 384, initial: 304 },
} as const;
export type StudioRailId = keyof typeof studioRailLimits;
export type StudioRailPreference = { collapsed?: boolean; width?: number };
export type StudioRailPreferences = Partial<Record<StudioRailId, StudioRailPreference>>;
function sanitizeRails(input: unknown): StudioRailPreferences | undefined {
  if (!record(input)) return;
  const result: StudioRailPreferences = {};
  for (const id of ["outline", "inspector"] as const) {
    const value = input[id];
    if (!Object.hasOwn(input, id) || !record(value)) continue;
    const { min, max } = studioRailLimits[id];
    const item: StudioRailPreference = {};
    if (Object.hasOwn(value, "collapsed") && typeof value.collapsed === "boolean") item.collapsed = value.collapsed;
    if (Object.hasOwn(value, "width") && typeof value.width === "number" && Number.isFinite(value.width))
      item.width = Math.min(max, Math.max(min, Math.round(value.width)));
    if (Object.keys(item).length) result[id] = item;
  }
  return Object.keys(result).length ? result : undefined;
}
export function updateWorkspaceRail(prefs: StudioWorkspacePreferences, id: StudioRailId,
  patch: StudioRailPreference): StudioWorkspacePreferences {
  return { ...prefs, rails: sanitizeRails({ ...prefs.rails, [id]: { ...prefs.rails?.[id], ...patch } }) };
}

export const studioDisclosureIds = [
  "home-hero", "home-monitoring", "home-cards", "home-sections", "monitoring-instances",
  "features", "features-header", "features-previews", "features-workflow", "features-metadata_demo",
  "features-galleries", "features-widget_showcase", "features-archive_showcase", "features-server_controls",
  "features-capabilities", "features-slash_commands", "features-cta",
  "editorial-layout", "dashboard-summary", "state-controls", "shared-shell", "shell-headerNodeIds", "shell-footerNodeIds",
] as const;
export type StudioDisclosureId = typeof studioDisclosureIds[number];
export type StudioDisclosures = Partial<Record<StudioDisclosureId, boolean>>;
function sanitizeDisclosures(value: unknown): StudioDisclosures | undefined {
  if (!record(value)) return;
  const entries = studioDisclosureIds.flatMap(id =>
    Object.hasOwn(value, id) && typeof value[id] === "boolean" ? [[id, value[id]]] : []);
  return entries.length ? Object.fromEntries(entries) : undefined;
}
export function updateWorkspaceDisclosure(prefs: StudioWorkspacePreferences, id: StudioDisclosureId, open: boolean): StudioWorkspacePreferences {
  const disclosures = sanitizeDisclosures({ ...prefs.disclosures, [id]: open });
  return { ...prefs, disclosures };
}

export function parseWorkspacePreferences(raw: string | null): StudioWorkspacePreferences {
  if (!raw || raw.length > MAX_STORED_LENGTH) return emptyWorkspacePreferences();
  try {
    const data: unknown = JSON.parse(raw);
    if (!record(data) || data.version !== 1 || !record(data.routes)) return emptyWorkspacePreferences();
    const routes = Object.fromEntries(Object.entries(data.routes).slice(-MAX_ROUTES).flatMap(([key, route]) => {
      if (!validId(key) || !record(route) || !validId(route.documentId)) return [];
      const view: StudioWorkspaceRoutePreference = {
        documentId: route.documentId,
        breakpoint: route.breakpoint === "mobile" || route.breakpoint === "tablet" ? route.breakpoint : "desktop",
        desktopWidth: route.desktopWidth === 1280 ? 1280 : "fluid",
        scale: route.scale === "actual" ? "actual" : "fit",
        selection: Array.isArray(route.selection)
          ? [...new Set(route.selection.slice(0, MAX_TRAIL).filter(validId))]
          : [],
      };
      return [[key, view]];
    }));
    const disclosures = sanitizeDisclosures(data.disclosures);
    const rails = sanitizeRails(data.rails);
    return { lastRoute: validId(data.lastRoute) ? data.lastRoute : null, routes, ...(disclosures && { disclosures }), ...(rails && { rails }) };
  } catch {
    return emptyWorkspacePreferences();
  }
}

export function serializeWorkspacePreferences(prefs: StudioWorkspacePreferences): string {
  const entries = Object.entries(prefs.routes).slice(-MAX_ROUTES);
  do {
    const encoded = JSON.stringify({ version: 1, lastRoute: prefs.lastRoute, disclosures: sanitizeDisclosures(prefs.disclosures), rails: sanitizeRails(prefs.rails), routes: Object.fromEntries(entries) });
    if (encoded.length <= MAX_STORED_LENGTH) return encoded;
    entries.shift();
  } while (entries.length);
  return JSON.stringify({ version: 1, lastRoute: prefs.lastRoute, disclosures: sanitizeDisclosures(prefs.disclosures), rails: sanitizeRails(prefs.rails), routes: {} });
}

export function workspaceRoutePreference(prefs: StudioWorkspacePreferences, routeId: string, documentId?: string) {
  const route = Object.hasOwn(prefs.routes, routeId) ? prefs.routes[routeId] : undefined;
  return route && route.documentId === documentId ? route : undefined;
}

export function updateWorkspacePreferences(prefs: StudioWorkspacePreferences, routeId: string,
  preference: StudioWorkspaceRoutePreference): StudioWorkspacePreferences {
  if (!validId(routeId) || !validId(preference.documentId)) return prefs;
  const rest = Object.entries(prefs.routes).filter(([key]) => key !== routeId).slice(1 - MAX_ROUTES);
  return { ...prefs, lastRoute: routeId, routes: Object.fromEntries([...rest, [routeId, preference]]) };
}

// Save IDs only, ordered most specific to least specific. Do not capture copy,
// binding values, preview audience, simulated items or document contents.
export function workspaceNodeTrail(doc: PageGraphDocument, nodeId: string | null): string[] {
  if (!nodeId) return [];
  const ids = new Set<string>();
  let id: string | null = nodeId;
  while (id && validId(id) && !ids.has(id) && ids.size < MAX_TRAIL && Object.hasOwn(doc.nodes, id)) {
    ids.add(id);
    id = doc.nodes[id].parentId;
  }
  return [...ids];
}

export function restoreWorkspaceSelection(doc: PageGraphDocument | undefined, selection: readonly string[] = []): string | null {
  if (!doc) return null;
  for (const candidate of selection) {
    const trail = workspaceNodeTrail(doc, candidate);
    const root = trail.at(-1);
    if (!root || doc.nodes[root].parentId !== null || !doc.rootNodeIds.includes(root)) continue;
    if (trail.every(id => {
      const node = doc.nodes[id];
      return node.originTag !== "synthetic_fixture" && getStateOnlyRootState(node) === null &&
        node.disposition !== "explicit_blank" && node.disposition !== "intentionally_deleted";
    })) return candidate;
  }
  return null;
}
