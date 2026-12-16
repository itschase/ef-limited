import { useLocation, useParams } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import type { ComponentProps } from "react";
import { apiFetch, type PublicListingsResponse, type PublicPresentationResponse } from "@/lib/api";
import { useSiteContent } from "@/lib/useSiteContent";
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
  graph, pages, path, audience, requestedRouteId, legacySnapshot = false,
}: {
  graph?: SiteGraphDocument;
  pages: readonly LegacyPage[];
  path: string;
  audience: AudienceRole;
  requestedRouteId?: string;
  legacySnapshot?: boolean;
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
    if (!legacySnapshot) return { kind: "graph" as const, graph, route, doc, shell: graph.shells[route.shellId] };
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
  selectedNodeId, onSelectNode, breakpoint, reducedMotion, legacyReadState, previewMode = false }: {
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
  previewMode?: boolean;
}) {
  if (target.kind === "missing") return <RouteState missing graph={graph}
    nativeLayout={resolveNativeErrorLayout(source, graph, "not_found")} />;

  if (target.kind === "graph") {
    const { route, doc, shell } = target;
    const body = <GraphRenderer document={doc} graph={target.graph} shell={shell} audience={audience} records={records}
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
  const site = useSiteContent();
  const { data: session } = useSession();
  const { data: presentationData } = useQuery<PublicPresentationResponse>({
    queryKey: ["public-presentation"],
    queryFn: () => apiFetch<PublicPresentationResponse>("/api/public/presentation"),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
  const { data: listingsData } = useQuery<PublicListingsResponse>({
    queryKey: ["public-listings"],
    queryFn: () => apiFetch<PublicListingsResponse>("/api/public/listings"),
    staleTime: 120_000,
    refetchOnWindowFocus: false,
  });

  const audience = resolveViewerAudience(session?.user);
  const graph = presentationData?.graph;
  const target = resolveNativeCustomPage({
    graph, pages: site.customPages, audience,
    path: explicitPath || (slug ? `/pages/${slug}` : location.pathname || "/"),
  });
  return <NativeCustomPageView target={target} source={presentationData?.source} graph={graph} audience={audience}
    records={(listingsData?.listings || []) as unknown as GraphRendererProps["records"]} />;
}
