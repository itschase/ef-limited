import { useLocation, useParams } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import type { ComponentProps } from "react";
import { apiFetch } from "@/lib/api";
import { resolveCustomReleaseReadState, type CustomReleaseCatalog, type CustomReleaseRead } from "@/lib/customReleaseReadState";
import { useSitePresentation } from "@/lib/useSiteContent";
import { useSession } from "@/features/auth/useAuthActions";
import { PublicLayout } from "@/components/layout/PublicLayout";
import type { FeatureModuleReadState } from "@/components/common/FeatureModule";
import { PublicExtraSections } from "@/components/common/PublicExtraSections";
import { PageSeo } from "@/components/seo/PageSeo";
import { RouteState } from "@/components/common/RouteState";
import { GraphRenderer, type GraphRendererProps } from "@/components/composer/GraphRenderer";
import { resolveNativeErrorLayout } from "../../../shared/nativeErrorLayout";
import { hasAudienceAccess, type AudienceRole, type SiteGraphDocument } from "../../../shared/pageGraph";
import { normalizeRoutePath } from "../../../shared/pageGraphValidation";
import { resolveViewerAudience } from "../../../shared/routePolicy";
import type { EditorialPage as LegacyPage } from "../../../shared/website";

export function resolveNativeCustomPage({
  graph, pages, path, audience, requestedRouteId, legacySnapshot = false, legacyCustomRouteIds,
}: {
  graph?: SiteGraphDocument;
  pages: readonly LegacyPage[];
  path: string;
  audience: AudienceRole;
  requestedRouteId?: string;
  legacySnapshot?: boolean;
  legacyCustomRouteIds?: readonly string[];
}) {
  const target = normalizeRoutePath(path);
  const candidates = Object.values(graph?.routes ?? {}).filter(route => normalizeRoutePath(route.path) === target);
  if (graph?.isSyntheticSandbox || candidates.length > 1) return { kind: "missing" as const };
  const route = candidates[0];
  if (route) {
    if (route.builtInKey || !route.enabled || route.isSyntheticFixture ||
        !hasAudienceAccess(audience, route.minAudience) ||
        (requestedRouteId !== undefined && route.id !== requestedRouteId)) return { kind: "missing" as const };
    const doc = graph?.documents[route.documentId];
    if (!doc || doc.id !== route.documentId || doc.routeId !== route.id || !graph) return { kind: "missing" as const };
    if (!legacySnapshot && !legacyCustomRouteIds?.includes(route.id))
      return { kind: "graph" as const, graph, route, doc, shell: graph.shells[route.shellId] };
    if (route.minAudience !== "anonymous") return { kind: "missing" as const };
    requestedRouteId = route.id;
  } else if (graph && requestedRouteId !== undefined) {
    // A selected route absent from this revision is never replaced by a slug match.
    return { kind: "missing" as const };
  }

  const slug = /^\/pages\/([^/]+)$/.exec(target)?.[1];
  if (!slug) return { kind: "missing" as const };
  const matches = pages.filter(page => page.slug.toLowerCase() === slug && page.enabled);
  if (matches.length !== 1 || (requestedRouteId !== undefined && requestedRouteId !== "route-custom-" + matches[0].id))
    return { kind: "missing" as const };
  return { kind: "legacy" as const, page: matches[0] };
}

export function NativeLegacyCustomContent({ page, previewMode = false, readState }: { page: LegacyPage; previewMode?: boolean; readState?: FeatureModuleReadState }) {
  return <>
    <section className="mx-auto max-w-5xl space-y-3 px-4 py-10 sm:px-6">
      <h1 className="text-3xl font-semibold">{page.title}</h1>
      {page.description && (
        <p className="max-w-prose text-muted-foreground">{page.description}</p>
      )}
    </section>
    <PublicExtraSections previewMode={previewMode} readState={readState} sections={[
      ...page.sections.filter(section => section.after === "start"),
      ...page.sections.filter(section => section.after !== "start"),
    ]} />
  </>;
}

export function NativeCustomPageView({ target, graph, source, audience, records, readOnlyShell,
  selectedNodeId, onSelectNode, breakpoint, reducedMotion, legacyReadState, releaseRead, previewMode = false }: {
  target: ReturnType<typeof resolveNativeCustomPage>;
  graph?: SiteGraphDocument;
  source?: string;
  audience: AudienceRole;
  records?: GraphRendererProps["records"];
  readOnlyShell?: ComponentProps<typeof PublicLayout>["readOnlyPreview"];
  selectedNodeId?: string | null;
  onSelectNode?: (id: string) => void;
  breakpoint?: GraphRendererProps["breakpoint"];
  reducedMotion?: boolean;
  legacyReadState?: FeatureModuleReadState;
  releaseRead?: CustomReleaseRead;
  previewMode?: boolean;
}) {
  if (target.kind === "missing") return <RouteState missing graph={graph}
    nativeLayout={resolveNativeErrorLayout(source, graph, "not_found")} />;

  if (target.kind === "graph") {
    const { route, doc, shell } = target;
    const body = <GraphRenderer document={doc} graph={target.graph} shell={shell} audience={audience} records={records}
      releaseRead={releaseRead}
      previewMode={previewMode} selectedNodeId={selectedNodeId} onSelectNode={onSelectNode} breakpoint={breakpoint} reducedMotion={reducedMotion} />;
    const seo = previewMode ? null : <PageSeo title={route.title} description={route.description || route.title} />;

    if (shell?.kind === "blank" || shell?.kind === "minimal") {
      return <div className="min-h-screen bg-background text-foreground">
        {seo}
        <main id="public-content">{body}</main>
      </div>;
    }
    return <PublicLayout readOnlyPreview={readOnlyShell}>{seo}{body}</PublicLayout>;
  }

  const { page } = target;
  return <PublicLayout readOnlyPreview={readOnlyShell}>
    {!previewMode && <PageSeo title={`${page.title} | Everfall Limited Watcher`} description={page.description || page.title} />}
    <NativeLegacyCustomContent page={page} previewMode={previewMode} readState={legacyReadState} />
  </PublicLayout>;
}

export function EditorialPage({ explicitPath }: { explicitPath?: string } = {}) {
  const { slug } = useParams({ strict: false }) as { slug?: string };
  const location = useLocation();
  const { site, presentation } = useSitePresentation();
  const { data: session } = useSession();
  const audience = resolveViewerAudience(session?.user);
  const graph = presentation?.graph;
  const target = resolveNativeCustomPage({
    graph, pages: site.customPages, audience, legacyCustomRouteIds: presentation?.legacyCustomRouteIds,
    path: explicitPath || (slug ? `/pages/${slug}` : location.pathname || "/"),
  });

  // Only graph rendering consumes this catalog. Native legacy modules
  // independently request their own heartbeat or Home feed when mounted.
  const listingsQuery = useQuery<CustomReleaseCatalog>({
    queryKey: ["public-listings"],
    queryFn: async ({ signal }) => {
      const result = await apiFetch<CustomReleaseCatalog>("/api/public/listings", { signal });
      if (!Array.isArray(result?.listings)) throw new Error("Collection response unavailable");
      return result;
    },
    enabled: target.kind === "graph",
    staleTime: 120_000,
    refetchOnWindowFocus: false,
  });
  const releaseRead = target.kind === "graph" ? {
    state: resolveCustomReleaseReadState(listingsQuery),
    retry: listingsQuery.isFetching ? undefined : () => { void listingsQuery.refetch({ cancelRefetch: false }); },
  } : undefined;
  return <NativeCustomPageView target={target} source={presentation?.source} graph={graph} audience={audience}
    releaseRead={releaseRead}
    records={releaseRead ? listingsQuery.data?.listings as unknown as GraphRendererProps["records"] : undefined} />;
}
