import { resolveNativeFeaturesPresentation } from "../../../shared/nativeFeaturesPresentation";
import { SERVER_MANAGER_INVITE_PATH } from "../../../shared/discordInstall";
import { useEffect, useMemo } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  apiFetch,
  PublicPresentationResponse,
} from "@/lib/api";
import {
  DEFAULT_IN_STOCK_TEMPLATE,
  DEFAULT_SITE_PAGES_CONFIG,
  DEFAULT_SOLD_OUT_TEMPLATE,
  DEFAULT_WIDGET_TEMPLATE,
} from "../../../shared/presentation";
import { featuresGalleryPreviewRequest } from "../../../shared/galleryPreview";
import { publicFeaturesListingsQuery, publicStatusQuery, resolvePublicFeaturesReadState, shouldRefreshPublicFeaturesListings, shouldRefreshPublicPresentation } from "@/lib/publicPageReadState";
import { galleryArtworkRecovery, useGalleryPreviewArtwork } from "@/lib/useGalleryPreviewArtwork";
import { useSession } from "@/features/auth/useAuthActions";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { PageSeo } from "@/components/seo/PageSeo";
import { FeaturesPageSections } from "./FeaturesPageSections";
import { resolveFeaturesTabsPresentation, resolveFeaturesWidgetPresentation } from "../../../shared/featuresWidgetPresentation";
import { getStoreCheckIntervalMs } from "../../../shared/appConfig";

export function FeaturesPage() {
  const queryClient = useQueryClient();
  const { data: session } = useSession();

  const listingsQuery = useQuery(publicFeaturesListingsQuery);
  const { data: listingsData } = listingsQuery;

  const { data: presentationData, isLoading: isPresentationLoading } = useQuery({
    queryKey: ["public-presentation"],
    queryFn: () => apiFetch<PublicPresentationResponse>("/api/public/presentation"),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });

  const { data: statusHeartbeat } = useQuery(publicStatusQuery);

  useEffect(() => {
    if (shouldRefreshPublicFeaturesListings(statusHeartbeat, listingsData)) {
      void queryClient.invalidateQueries({ queryKey: ["public-listings"] });
    }
  }, [statusHeartbeat, listingsData, queryClient]);

  useEffect(() => {
    if (shouldRefreshPublicPresentation(statusHeartbeat, presentationData, "features")) {
      void queryClient.invalidateQueries({ queryKey: ["public-presentation"] });
    }
  }, [statusHeartbeat, presentationData, queryClient]);

  const inviteUrl = SERVER_MANAGER_INVITE_PATH;

  const publicOrigin =
    presentationData?.publicOrigin ||
    session?.publicOrigin ||
    (typeof window !== "undefined"
      ? window.location.origin
      : "https://everfall-limited-watcher.itschase.workers.dev");

  const readState = resolvePublicFeaturesReadState({ listingsQuery, presentationLoading: isPresentationLoading, heartbeat: statusHeartbeat });
  const { listings } = readState;
  const inStockTemplate =
    presentationData?.announcements?.inStock || DEFAULT_IN_STOCK_TEMPLATE;
  const soldOutTemplate =
    presentationData?.announcements?.soldOut || DEFAULT_SOLD_OUT_TEMPLATE;
  const widgetTemplate =
    presentationData?.widgetDefault || DEFAULT_WIDGET_TEMPLATE;
  const previewTabs = resolveFeaturesTabsPresentation(presentationData?.source, presentationData?.graph, inStockTemplate, soldOutTemplate, widgetTemplate);
  const widgetShowcase = resolveFeaturesWidgetPresentation(presentationData?.source, presentationData?.graph, widgetTemplate);
  const artworkQuery = useGalleryPreviewArtwork(
    readState.isPreviewLoading ? { ids: "", banner: false } :
      featuresGalleryPreviewRequest(listings, { widget: widgetTemplate, inStock: inStockTemplate, soldOut: soldOutTemplate }, previewTabs, widgetShowcase),
    listingsData?.catalogVersion,
    presentationData?.version,
  );
  const featuresCopy =
    presentationData?.pages?.features ||
    statusHeartbeat?.pages?.features ||
    DEFAULT_SITE_PAGES_CONFIG.features;

  const featuresCanonical = `${publicOrigin.replace(/\/+$/, "")}/features`;
  const featuresJsonLd = useMemo(
    () => ({
      "@context": "https://schema.org",
      "@type": "WebPage",
      name: `${featuresCopy.heading} | Everfall Limited Watcher`,
      url: featuresCanonical,
      description:
        "Discover how Everfall Limited Watcher tracks limited vehicle releases with automated Discord embeds, in-place sold-out updates, multi-image galleries, live server status widgets, and preserved drop history.",
      mainEntity: {
        "@type": "SoftwareApplication",
        name: "Everfall Limited Watcher",
        applicationCategory: "UtilitiesApplication",
        operatingSystem: "Discord, Web",
        isAccessibleForFree: true,
        url: publicOrigin,
      },
    }),
    [featuresCanonical, featuresCopy.heading, publicOrigin]
  );

  return (
    <PublicLayout>
      <PageSeo
        title="Features | Everfall Limited Watcher — Discord Limited Vehicle Alerts"
        description="See what your Discord server receives: instant In Stock embeds, in-place Sold Out updates, multi-image galleries, live /widget status boards, and preserved drop history."
        canonicalUrl={featuresCanonical}
        jsonLd={featuresJsonLd}
      />

      <FeaturesPageSections
        featuresCopy={featuresCopy}
        scheduledIntervalMs={getStoreCheckIntervalMs(presentationData?.pages?.site || statusHeartbeat?.pages?.site)}
        {...readState}
        inStockTemplate={inStockTemplate}
        soldOutTemplate={soldOutTemplate}
        widgetTemplate={widgetTemplate}
        previewTabs={previewTabs}
        widgetShowcase={widgetShowcase}
        nativePresentation={resolveNativeFeaturesPresentation(presentationData?.source, presentationData?.graph)}
        galleryArtwork={artworkQuery.data}
        artworkRecovery={galleryArtworkRecovery(artworkQuery, artworkQuery.data)}
        publicOrigin={publicOrigin}
        inviteUrl={inviteUrl}
      />
    </PublicLayout>
  );
}
