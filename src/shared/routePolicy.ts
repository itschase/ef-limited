import { hasAudienceAccess, type AudienceRole, type SiteGraphDocument } from "./pageGraph";
import type { SitePagesConfig } from "./presentation";
import { normalizeRoutePath, isReservedSystemPath } from "./pageGraphValidation";

export interface DocumentHttpPolicy {
  status: 200 | 302 | 403 | 404 | 503;
  redirectLocation?: string;
  errorKind?: "not_found" | "unavailable" | "denied";
  routeId?: string;
}

const STATIC_BUILTIN_PATHS = new Set([
  "/",
  "/features",
  "/about",
  "/privacy-policy",
  "/terms-of-service",
  "/history",
  "/changelog",
  "/dashboard",
]);

const ADMIN_SPA_PATHS = new Set([
  "/admin",
  "/admin/servers",
  "/admin/onboarding",
  "/admin/embeds",
  "/admin/monitor",
  "/admin/dispatch",
  "/admin/testing",
  "/admin/images",
  "/admin/bot",
  "/admin/widgets",
  "/admin/metadata",
  "/admin/pages",
  "/admin/hero",
  "/admin/changelog",
]);

export function resolveViewerAudience(
  user: { id?: string; isAdmin?: boolean } | null | undefined,
  options?: { hasManagedGuilds?: boolean },
): AudienceRole {
  if (!user) return "anonymous";
  if (user.isAdmin) return "admin";
  if (options?.hasManagedGuilds) return "manager";
  return "member";
}

function isBuiltInSpaPath(normalizedPath: string): boolean {
  if (STATIC_BUILTIN_PATHS.has(normalizedPath)) return true;
  if (ADMIN_SPA_PATHS.has(normalizedPath)) return true;
  if (/^\/history\/[a-zA-Z0-9_-]{1,64}$/.test(normalizedPath)) return true;
  if (/^\/dashboard\/servers\/\d{17,22}\/settings$/.test(normalizedPath)) return true;
  return false;
}

/** The public graph drops hidden routes; do not let their legacy pages reappear as a fallback. */
export function publicLegacyCustomPages(pages: SitePagesConfig, graph?: SiteGraphDocument) {
  const claims = new Map<string, boolean>();
  for (const route of Object.values(graph?.routes ?? {})) {
    const path = normalizeRoutePath(route.path);
    const visible = !claims.has(path) && route.enabled === true && !route.isSyntheticFixture &&
      hasAudienceAccess("anonymous", route.minAudience);
    claims.set(path, visible);
  }
  return pages.site.customPages.filter(page => {
    const path = `/pages/${page.slug}`;
    return page.enabled && claims.get(normalizeRoutePath(path)) !== false &&
      resolveDocumentHttpPolicy(path, { pages, graph }, "anonymous").status === 200;
  });
}

export function resolveDocumentHttpPolicy(
  rawPathname: string,
  publishedSite: {
    pages?: SitePagesConfig;
    graph?: SiteGraphDocument;
  } | null | undefined,
  viewerAudience: AudienceRole = "anonymous",
): DocumentHttpPolicy {
  const norm = normalizeRoutePath(rawPathname);

  // Reserved system routes are handled before HTML fallback; never hijack.
  if (isReservedSystemPath(norm) && !ADMIN_SPA_PATHS.has(norm)) {
    return { status: 404, errorKind: "not_found" };
  }

  // Authored error preview/direct paths
  if (norm === "/_errors/404") return { status: 404, errorKind: "not_found" };
  if (norm === "/_errors/503") return { status: 503, errorKind: "unavailable" };
  if (norm === "/_errors/403") return { status: 403, errorKind: "denied" };

  // These paths identify authored editor documents, not visitor routes.
  if (norm === "/_errors/not_found" || norm === "/_errors/unavailable" || norm === "/_errors/denied") {
    return { status: 404, errorKind: "not_found" };
  }

  // Graph route aliases & authored custom routes
  const graph = publishedSite?.graph;
  if (graph) {
    const routes = Object.values(graph.routes);
    // Check alias match first (redirect only for enabled routes the viewer can access)
    for (const route of routes) {
      if (!route.enabled) continue;
      if ((route.aliases || []).some((a) => normalizeRoutePath(a) === norm)) {
        // Security: never leak restricted/draft route existence to lower-privilege callers via alias redirects (F19/F26)
        if (!hasAudienceAccess(viewerAudience, route.minAudience)) {
          return { status: 404, errorKind: "not_found" };
        }
        return {
          status: 302,
          redirectLocation: route.path,
          routeId: route.id,
        };
      }
    }

    const directGraphRoute = routes.find((r) => normalizeRoutePath(r.path) === norm);
    if (directGraphRoute) {
      if (!directGraphRoute.enabled) {
        return { status: 404, errorKind: "not_found" };
      }
      // The original member shells show their own sign-in gate; their API and
      // content have separate audience checks. Retain any stricter authored gate.
      if (directGraphRoute.minAudience === "member" &&
          ((norm === "/changelog" && directGraphRoute.id === "route-changelog" && directGraphRoute.builtInKey === "changelog") ||
           (norm === "/dashboard" && directGraphRoute.id === "route-dashboard" && directGraphRoute.builtInKey === "dashboard"))) {
        return { status: 200, routeId: directGraphRoute.id };
      }
      if (!hasAudienceAccess(viewerAudience, directGraphRoute.minAudience)) {
        // Do not leak private route existence on custom paths if restricted; built-in workspaces may return 403.
        if (!directGraphRoute.builtInKey) {
          return { status: 404, errorKind: "not_found" };
        }
        return { status: 403, errorKind: "denied", routeId: directGraphRoute.id };
      }
      return { status: 200, routeId: directGraphRoute.id };
    }
  }

  // Built-in SPA routes (including admin SPA shells and dynamic routes)
  if (isBuiltInSpaPath(norm)) {
    if (ADMIN_SPA_PATHS.has(norm) && viewerAudience !== "admin") {
      return { status: 403, errorKind: "denied" };
    }
    return { status: 200 };
  }

  // Custom /pages/:slug lookup from SitePagesConfig when not already resolved via graph
  const pageMatch = norm.match(/^\/pages\/([^/]+)$/);
  if (pageMatch) {
    const slug = pageMatch[1];
    const page = publishedSite?.pages?.site?.customPages?.find(
      (item) => item.slug.toLowerCase() === slug && item.enabled,
    );
    if (page) return { status: 200 };
    return { status: 404, errorKind: "not_found" };
  }

  // Any other unknown HTML route returns raw HTTP 404 (not silent HTTP 200 soft-404)
  return { status: 404, errorKind: "not_found" };
}
