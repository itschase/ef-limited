import type { SiteGraphDocument } from "./pageGraph";

export const DASHBOARD_SUMMARY_DOCUMENT = "doc-dashboard";
export const DASHBOARD_SUMMARY_ANCHOR = "dashboard-header";
export const DASHBOARD_SUMMARY_LAYOUT_PROP = "nativeDashboardSummaryLayout";
export const dashboardSummaryLayouts = ["stacked", "setup-first"] as const;
export type DashboardSummaryLayout = typeof dashboardSummaryLayouts[number];

export function sanitizeDashboardSummaryLayout(input: unknown): DashboardSummaryLayout | undefined {
  return dashboardSummaryLayouts.find(value => value === input);
}

/** Only the pre-existing member dashboard owns this display preference. It
 * is not a grant, and the associated source document is never public. */
export function getDashboardSummaryAnchor(graph: SiteGraphDocument | undefined) {
  const route = graph?.routes["route-dashboard"];
  if (!graph || graph.isSyntheticSandbox || !route || route.id !== "route-dashboard" ||
      route.documentId !== DASHBOARD_SUMMARY_DOCUMENT || route.builtInKey !== "dashboard" ||
      route.path !== "/dashboard" || route.minAudience !== "member" || !route.enabled ||
      route.isSyntheticFixture || graph.shells[route.shellId]?.kind !== "workspace") return undefined;
  const doc = graph.documents[route.documentId];
  const anchor = doc?.nodes[DASHBOARD_SUMMARY_ANCHOR];
  if (doc?.id !== DASHBOARD_SUMMARY_DOCUMENT || doc.routeId !== route.id ||
      !doc.rootNodeIds.includes(DASHBOARD_SUMMARY_ANCHOR) || anchor?.id !== DASHBOARD_SUMMARY_ANCHOR ||
      anchor.kind !== "heading" || anchor.parentId !== null || anchor.slotName !== "root" ||
      anchor.disposition === "explicit_blank" || anchor.disposition === "intentionally_deleted" ||
      anchor.action || anchor.binding || anchor.visibleAudiences?.length) return undefined;
  return anchor;
}
