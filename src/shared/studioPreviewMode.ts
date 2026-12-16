import { getDashboardSummaryAnchor } from "./nativeDashboardSummary";
import type { RouteManifestEntry, RuntimeViewState, SiteGraphDocument } from "./pageGraph";

export type StudioPreviewMode = "component" | "sandbox" | "native" | "simulation" | "experimental" | "composition" | "custom";

export function resolveStudioPreviewMode(input: {
  componentComparison: boolean;
  sandbox: boolean;
  native: boolean;
  nativeAvailable: boolean;
  builtIn: boolean;
  explicitComposition: boolean;
  runtimeState: RuntimeViewState;
}): StudioPreviewMode {
  if (input.componentComparison) return "component";
  if (input.sandbox) return "sandbox";
  if (input.runtimeState !== "default") return "simulation";
  if (input.native) return "native";
  if (input.explicitComposition) return "experimental";
  if (input.nativeAvailable) return "simulation";
  return input.builtIn ? "composition" : "custom";
}

const siteNativePaths = new Map<RouteManifestEntry["builtInKey"], string>([
  ["home", "/"], ["features", "/features"], ["history", "/history"],
  ["history_detail", "/history/:packageId"], ["changelog", "/changelog"],
  ["about", "/about"], ["terms", "/terms-of-service"], ["privacy", "/privacy-policy"],
  ["error_not_found", "/_errors/not_found"], ["error_denied", "/_errors/denied"],
  ["error_unavailable", "/_errors/unavailable"],
]);

const workspaceLivePaths = new Map<RouteManifestEntry["builtInKey"], string>([
  ["dashboard", "/dashboard"], ["admin_overview", "/admin"], ["admin_servers", "/admin/servers"],
  ["admin_onboarding", "/admin/onboarding"], ["admin_embeds", "/admin/embeds"], ["admin_monitor", "/admin/monitor"],
  ["admin_dispatch", "/admin/dispatch"], ["admin_testing", "/admin/testing"], ["admin_images", "/admin/images"],
  ["admin_bot", "/admin/bot"], ["admin_widgets", "/admin/widgets"], ["admin_metadata", "/admin/metadata"],
  ["admin_pages", "/admin/pages"], ["admin_hero", "/admin/hero"], ["admin_changelog", "/admin/changelog"],
]);

export function studioRouteCoverage(graph: SiteGraphDocument, route: RouteManifestEntry): "native" | "workspace-body" | "custom" | "structure" | "unavailable" {
  const doc = Object.hasOwn(graph.documents, route.documentId) ? graph.documents[route.documentId] : null;
  if (graph.isSyntheticSandbox || route.isSyntheticFixture || !route.enabled || !doc || doc.routeId !== route.id) return "unavailable";
  if (!route.builtInKey) return route.minAudience === "anonymous" ? "custom" : "structure";
  if (route.id === "route-dashboard" && route.builtInKey === "dashboard" && route.path === "/dashboard" &&
      route.documentId === "doc-dashboard" && route.minAudience === "member" &&
      getDashboardSummaryAnchor(graph)) return "workspace-body";
  return siteNativePaths.get(route.builtInKey) === route.path ? "native" : "structure";
}

/** Open the original authenticated workspace without mounting its operations in a Studio frame. */
export function studioLiveWorkspacePath(graph: SiteGraphDocument, route: RouteManifestEntry): string | undefined {
  const coverage = studioRouteCoverage(graph, route);
  if ((coverage !== "structure" && coverage !== "workspace-body") || !route.builtInKey) return;
  const path = workspaceLivePaths.get(route.builtInKey);
  return path === route.path ? path : undefined;
}