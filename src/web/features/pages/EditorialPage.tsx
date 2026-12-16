import { useLocation, useParams } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { apiFetch, type PublicListingsResponse, type PublicPresentationResponse } from "@/lib/api";
import { useSiteContent } from "@/lib/useSiteContent";
import { useSession } from "@/features/auth/useAuthActions";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { PublicExtraSections } from "@/components/common/PublicExtraSections";
import { PageSeo } from "@/components/seo/PageSeo";
import { RouteState } from "@/components/common/RouteState";
import { GraphRenderer } from "@/components/composer/GraphRenderer";
import { resolveNativeErrorLayout } from "../../../shared/nativeErrorLayout";
import { hasAudienceAccess } from "../../../shared/pageGraph";
import { normalizeRoutePath } from "../../../shared/pageGraphValidation";
import { resolveViewerAudience } from "../../../shared/routePolicy";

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

  const targetPath = normalizeRoutePath(
    explicitPath || (slug ? `/pages/${slug}` : location.pathname || "/"),
  );
  const viewerAudience = resolveViewerAudience(session?.user);
  const graph = presentationData?.graph;
  const missingLayout = resolveNativeErrorLayout(presentationData?.source, graph, "not_found");

  const graphRoute = graph
    ? Object.values(graph.routes).find(
        (r) => r.enabled && normalizeRoutePath(r.path) === targetPath,
      )
    : undefined;

  if (graphRoute && !graphRoute.builtInKey) {
    if (!hasAudienceAccess(viewerAudience, graphRoute.minAudience)) {
      return <RouteState missing graph={graph} nativeLayout={missingLayout} />;
    }
    const doc = graph?.documents[graphRoute.documentId];
    const shell = graph?.shells[graphRoute.shellId];
    const records = (listingsData?.listings || []) as unknown as Array<
      { id: string } & Record<string, unknown>
    >;
    const body = doc ? (
      <GraphRenderer
        document={doc}
        graph={graph!}
        shell={shell}
        audience={viewerAudience}
        records={records}
      />
    ) : null;

    if (shell?.kind === "blank" || shell?.kind === "minimal") {
      return (
        <div className="min-h-screen bg-background text-foreground">
          <PageSeo
            title={graphRoute.title}
            description={graphRoute.description || graphRoute.title}
          />
          <main id="public-content">{body}</main>
        </div>
      );
    }

    return (
      <PublicLayout>
        <PageSeo
          title={graphRoute.title}
          description={graphRoute.description || graphRoute.title}
        />
        {body}
      </PublicLayout>
    );
  }

  const page = site.customPages.find(
    (item) => item.slug === slug && item.enabled,
  );
  if (!page) return <RouteState missing graph={graph} nativeLayout={missingLayout} />;
  return (
    <PublicLayout>
      <PageSeo
        title={`${page.title} | Everfall Limited Watcher`}
        description={page.description || page.title}
      />
      <section className="mx-auto max-w-5xl space-y-3 px-4 py-10 sm:px-6">
        <h1 className="text-3xl font-semibold">{page.title}</h1>
        {page.description && (
          <p className="max-w-prose text-muted-foreground">
            {page.description}
          </p>
        )}
      </section>
      <PublicExtraSections sections={[...page.sections.filter(section => section.after === "start"), ...page.sections.filter(section => section.after !== "start")]} />
    </PublicLayout>
  );
}

