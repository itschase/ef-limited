import { migratePresentationToGraph } from "./graphMigration";
import type { SiteGraphDocument } from "./pageGraph";
import type { PresentationConfigBundle } from "./presentation";

type CustomRendererSource = Pick<PresentationConfigBundle, "hero" | "pages" | "graph" | "legacyCustomRouteIds">;
const same = (a: unknown, b: unknown) => a === b || JSON.stringify(a) === JSON.stringify(b);

/** A route can retain its legacy renderer only if it used it before and the
 * authored graph has not changed that route, document, or shared input. */
export function retainedLegacyCustomRouteIds(previous: CustomRendererSource, next: CustomRendererSource): string[] {
  if (!next.graph || next.graph.isSyntheticSandbox || !previous.pages || !next.pages ||
      previous.graph?.isSyntheticSandbox) return [];
  const baseline = previous.graph ?? migratePresentationToGraph(previous);
  const graph = next.graph;
  for (const key of ["rendererCapabilityVersion", "activeTokenSetId", "tokenSets", "sharedClasses",
    "definitions", "collections", "curatedAnnotations"] as const) {
    if (!same(baseline[key], graph[key])) return [];
  }
  const retained = new Set(previous.legacyCustomRouteIds);
  return previous.pages.site.customPages.flatMap(page => {
    const id = "route-custom-" + page.id;
    const oldRoute = baseline.routes[id];
    const route = graph.routes[id];
    if (!page.enabled || (previous.graph && !retained.has(id)) || !oldRoute || !route ||
        route.builtInKey || !route.enabled || route.isSyntheticFixture ||
        route.minAudience !== "anonymous" || route.path !== "/pages/" + page.slug ||
        !same(oldRoute, route) || !graph.documents[route.documentId] ||
        !same(baseline.documents[route.documentId], graph.documents[route.documentId]) ||
        !same(baseline.shells[route.shellId], graph.shells[route.shellId])) return [];
    const matchingPages = next.pages!.site.customPages.filter(item => item.slug.toLowerCase() === page.slug.toLowerCase());
    const original = matchingPages[0];
    // The legacy editor still owns its native fields. Changing them does not
    // implicitly adopt the graph; only a graph edit to this route can do that.
    return matchingPages.length === 1 && original.enabled && original.id === page.id &&
      original.slug === page.slug ? [id] : [];
  });
}
