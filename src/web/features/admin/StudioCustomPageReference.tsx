import { useEffect, useMemo, useRef, useState } from "react";
import { IsRestoringProvider, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { CreatorProfile, ListingItem } from "@/lib/api";
import type { FeatureModuleReadState } from "@/components/common/FeatureModule";
import type { GraphRendererProps } from "@/components/composer/GraphRenderer";
import { NativeCustomPageView, NativeLegacyCustomContent, resolveNativeCustomPage } from "@/features/pages/EditorialPage";
import type { AudienceRole, RouteManifestEntry, SiteGraphDocument, ViewportBreakpoint } from "../../../shared/pageGraph";
import { projectRecordForAudience } from "../../../shared/dataBindings";
import type { SiteContentConfig } from "../../../shared/siteContent";
import { projectVisitorGraph } from "../../../shared/publicGraphProjection";
import type { HomePageContentConfig } from "../../../shared/presentation";
import { getStudioLocalMediaPath } from "../../../shared/studioFeaturePreviewData";
import { projectStudioEditorialCreator } from "./StudioEditorialReference";
import { StudioHistoryFrame } from "./StudioHistoryFrame";
import type { StudioHistoryFrame as FrameOptions } from "./StudioWorkspace";
import type { EditorialPage } from "../../../shared/website";

type ReferenceRoute = { id?: string; slug?: string; path?: string };

export function findStudioCustomPageReference(
  pages: readonly EditorialPage[],
  route: ReferenceRoute,
): EditorialPage | undefined {
  const legacyPrefix = "route-custom-";
  if (route.id) {
    if (!route.id.startsWith(legacyPrefix)) return undefined;
    // A missing legacy ID is a real absence in this snapshot, not a slug match.
    const legacyId = route.id.slice(legacyPrefix.length);
    const matches = pages.filter((page) => page.id === legacyId);
    return matches.length === 1 ? matches[0] : undefined;
  }
  const pathSlug = route.path?.match(/^\/pages\/([^/?#]+)\/?$/)?.[1];
  if (route.path && !pathSlug) return undefined;
  if (pathSlug && route.slug && pathSlug !== route.slug) return undefined;
  const slug = pathSlug ?? route.slug;
  if (!slug) return undefined;
  const matches = pages.filter((page) => page.slug === slug);
  return matches.length === 1 ? matches[0] : undefined;
}

export function StudioCustomPageReference({
  pages, route,
}: {
  pages: readonly EditorialPage[];
  route: ReferenceRoute;
}) {
  // The shared native sections may mount query observers for live modules.
  // Do not inherit the studio cache or subscribe to (and fetch) those sources.
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: { queries: { enabled: false, retry: false } },
  }));
  const page = findStudioCustomPageReference(pages, route);
  if (!page) return null;
  if (!page.enabled) return <p role="status">This custom page is hidden in the selected version.</p>;
  const hasRuntimeSections = page.sections.some((section) => section.enabled && section.kind && section.kind !== "text");
  return (
    <>
      {hasRuntimeSections && (
        <p role="status" className="text-xs text-muted-foreground">
          Original layout only. Live module values are not fetched in this comparison.
        </p>
      )}
      <div inert aria-label="Original custom page layout" data-studio-custom-page-reference={page.id}>
        <QueryClientProvider client={queryClient}>
          <IsRestoringProvider value={true}>
          <NativeLegacyCustomContent page={page} previewMode />
          </IsRestoringProvider>
        </QueryClientProvider>
      </div>
    </>
  );
}

type NativeCustomFrameProps = {
  site: SiteContentConfig;
  home: HomePageContentConfig;
  route: RouteManifestEntry;
  graph?: SiteGraphDocument;
  audience?: AudienceRole;
  legacySnapshot?: boolean;
  legacyReadState?: FeatureModuleReadState;
  frame: FrameOptions;
  records?: GraphRendererProps["records"];
  listings?: readonly ListingItem[];
  creator?: CreatorProfile;
  publicOrigin?: string;
  selectedNodeId?: string | null;
  onSelectNode?: (id: string) => void;
};

function allowedText(value: unknown) {
  return typeof value === "string" ? value : undefined;
}
export function projectStudioCustomRecords(records: NonNullable<GraphRendererProps["records"]>, publicOrigin?: string): NonNullable<GraphRendererProps["records"]> {
  return records.filter(record => typeof record.id === "string" && /^\d{1,64}$/.test(record.id) && !("guildId" in record))
    .map(record => {
      const clean = projectRecordForAudience("releases",record,"anonymous");
      const media = (value: unknown) => getStudioLocalMediaPath(value,publicOrigin);
      const effective = (record.presentation as { effective?: Record<string,unknown> } | undefined)?.effective;
      const { images, coverUrl, ...safe } = clean;
      const scalarFields = Object.fromEntries(Object.entries(safe).filter(([,value]) =>
        value === null || typeof value === "string" || typeof value === "number" || typeof value === "boolean"));
      return {
        ...scalarFields, id: record.id,
        ...(Array.isArray(images) ? { images: images.map(media).filter((path): path is string => Boolean(path)) } : {}),
        ...(media(coverUrl) ? { coverUrl: media(coverUrl) } : {}),
        ...(effective ? { presentation: { effective: {
          name: allowedText(effective.name), shortDescription: allowedText(effective.shortDescription),
          fullDescription: allowedText(effective.fullDescription),
        } } } : {}),
      };
    });
}

function widthBreakpoint(width: number): ViewportBreakpoint {
  return width < 640 ? "mobile" : width < 1024 ? "tablet" : "desktop";
}

function StudioNativeCustomBody({ site, home, route, graph, audience = "anonymous", legacySnapshot,
  listings, records, creator, publicOrigin, frame, legacyReadState, selectedNodeId, onSelectNode }: NativeCustomFrameProps) {
  const mount = useRef<HTMLDivElement>(null);
  const [actualWidth, setActualWidth] = useState<number>();
  useEffect(() => {
    const viewport = mount.current?.ownerDocument.defaultView;
    if (!viewport) return;
    const measure = () => setActualWidth(viewport.innerWidth);
    measure();
    viewport.addEventListener("resize",measure);
    return () => viewport.removeEventListener("resize",measure);
  }, []);
  const rawTarget = !route.enabled || route.builtInKey || route.minAudience !== "anonymous" || route.isSyntheticFixture
    ? { kind:"missing" as const }
    : resolveNativeCustomPage({ graph, pages:site.customPages, path:route.path, audience,
      requestedRouteId:route.id, legacySnapshot });
  // Use the same reachable public data as the visitor. Resolve ownership before
  // filtering so an absent or private raw route never reveals a legacy slug.
  const visitorGraph = useMemo(() => graph && !graph.isSyntheticSandbox ? projectVisitorGraph(graph, home) : undefined, [graph, home]);
  const projectedRoute = visitorGraph?.routes[route.id];
  const target = rawTarget.kind !== "graph" ? rawTarget
    : projectedRoute && visitorGraph?.documents[projectedRoute.documentId]
      ? resolveNativeCustomPage({ graph: visitorGraph, pages: [], path: route.path,
        audience: "anonymous", requestedRouteId: route.id })
      : { kind: "missing" as const };
  const visibleRecords = useMemo(() => projectStudioCustomRecords(
    records ?? [...(listings ?? [])] as unknown as NonNullable<GraphRendererProps["records"]>,publicOrigin,
  ),[records,listings,publicOrigin]);
  const width = actualWidth ?? (typeof frame.width === "number" ? frame.width : 1280);
  return <div ref={mount}>
    <NativeCustomPageView target={target} graph={visitorGraph} source="published" previewMode audience="anonymous"
      records={visibleRecords} selectedNodeId={selectedNodeId} onSelectNode={onSelectNode}
      legacyReadState={legacyReadState ?? { listings: { isError: false }, heartbeat: { isError: false } }}
      breakpoint={widthBreakpoint(width)} reducedMotion={frame.motion === "reduce"}
      readOnlyShell={{ graph: visitorGraph, creator, anonymousCreatorMedia:true, currentPath:route.path }} />
  </div>;
}

export function StudioNativeCustomPage(props: NativeCustomFrameProps) {
  // All listing data arrives from the owning Studio. The iframe observes no
  // live session, provider, site, or presentation queries.
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions:{ queries:{ enabled:false,retry:false } },
  }));
  const creator = useMemo(() => projectStudioEditorialCreator(props.creator,props.publicOrigin),
    [props.creator,props.publicOrigin]);
  const discordPublicImagePaths = [creator?.avatarUrl,creator?.profile?.bannerUrl,
    creator?.profile?.avatarDecorationUrl,creator?.profile?.primaryGuild?.badgeUrl]
    .filter((value): value is string => Boolean(value?.startsWith("https://cdn.discordapp.com/")))
    .map(value => new URL(value).pathname);
  return <QueryClientProvider client={queryClient}>
    <StudioHistoryFrame site={props.site} frame={props.frame} title="Native custom page preview" discordPublicImagePaths={discordPublicImagePaths}>
      <StudioNativeCustomBody {...props} creator={creator} />
    </StudioHistoryFrame>
  </QueryClientProvider>;
}

export const StudioNativeCustomPageReference = StudioNativeCustomPage;
