import { useState, type ComponentProps, type MouseEvent } from "react";
import { IsRestoringProvider, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ResponsivePreview, type ResponsivePreviewWidth } from "@/components/common/ResponsivePreview";
import { WebsiteBoundary } from "@/components/layout/WebsiteBoundary";
import { PublicLayout } from "@/components/layout/PublicLayout";
import type { SessionResponse } from "@/lib/api";
import type { SiteGraphDocument } from "../../../shared/pageGraph";
import { FeaturesPageSections } from "@/features/features/FeaturesPageSections";
import { DEFAULT_FEATURES_SECTION_ORDER } from "../../../shared/presentation";
import { projectStudioGalleryArtwork, projectStudioFeatureListings } from "../../../shared/studioFeaturePreviewData";

type NativeFeaturesProps = ComponentProps<typeof FeaturesPageSections>;
export type StudioFeaturesFocus = "metadata_demo" | "galleries" | "widget_showcase" | "archive_showcase";

type StudioFeaturesReferenceProps = Omit<NativeFeaturesProps, "previewMode" | "inviteUrl"> & {
  focusSection?: StudioFeaturesFocus;
  viewportWidth?: ResponsivePreviewWidth;
  viewportHeight?: number;
  viewportScale?: "fit" | "actual";
  viewportMotion?: "system" | "reduce";
  shell?: { graph?: SiteGraphDocument; creator?: SessionResponse["creatorProfile"] };
};

const visibilityKey = {
  metadata_demo: "showMetadataDemo",
  galleries: "showGalleries",
  widget_showcase: "showWidgetShowcase",
  archive_showcase: "showArchiveShowcase",
} as const;

export function scopeStudioFeaturesCopy(
  copy: NativeFeaturesProps["featuresCopy"], focus?: StudioFeaturesFocus,
): NativeFeaturesProps["featuresCopy"] {
  if (!focus) return copy;
  const order = copy.initializedBlank
    ? (copy.sectionOrder ?? [])
    : copy.sectionOrder?.length ? copy.sectionOrder : DEFAULT_FEATURES_SECTION_ORDER;
  const visible = order.includes(focus) && copy[visibilityKey[focus]] !== false;
  return { ...copy, initializedBlank: true, sectionOrder: visible ? [focus] : [], extraSections: [] };
}

function suppressLink(event: MouseEvent<HTMLDivElement>) {
  // The preview renders the actual labels. Keep links inert without also
  // disabling native tabs and galleries or changing their authored copy.
  const target = event.target as Element | null;
  if (!target?.closest?.("a, area")) return;
  event.preventDefault();
  event.stopPropagation();
}

// Dedicated editor facade: use only input already loaded by Studio. Even
// embeds that derive a Discord emoji URL internally remain inside the preview
// frame's same-origin image policy. Never call the live Features data hooks.
export function StudioFeaturesReference({
  featuresCopy,
  focusSection,
  viewportWidth = 1280,
  viewportHeight,
  viewportScale,
  viewportMotion,
  shell,
  listings,
  galleryArtwork,
  publicOrigin,
  ...nativeProps
}: StudioFeaturesReferenceProps) {
  const [queryClient] = useState(() => new QueryClient({
    defaultOptions: { queries: { enabled: false, retry: false } },
  }));
  const scoped = scopeStudioFeaturesCopy(featuresCopy, focusSection);
  if (focusSection && !scoped.sectionOrder?.length) {
    return <p role="status" className="p-3 text-xs text-muted-foreground">This section is hidden or absent in the selected version.</p>;
  }
  const projectedListings = projectStudioFeatureListings(listings ?? [], publicOrigin);
  const projectedArtwork = projectStudioGalleryArtwork(galleryArtwork, publicOrigin);
  // Discord payload builders accept only absolute HTTP media URLs. Rebase the
  // already allowlisted paths onto this editor's origin, never the source host.
  // The frame CSP still allows only same-origin media (and no connections).
  const localMedia = (path: string) => typeof window === "undefined" ? path : new URL(path, window.location.origin).href;
  const page = <FeaturesPageSections
    {...nativeProps}
    featuresCopy={scoped}
    listings={projectedListings.map(listing => ({
      ...listing, images: listing.images.map(localMedia),
    }))}
    galleryArtwork={projectedArtwork && {
      banner: projectedArtwork.banner && localMedia(projectedArtwork.banner),
      widget: Object.fromEntries(Object.entries(projectedArtwork.widget).map(([id, item]) =>
        [id, { ...item, url: item.url && localMedia(item.url) }])),
    }}
    publicOrigin={publicOrigin}
    showReadOnlyLinks
    previewMode
  />;
  return (
    <ResponsivePreview title="Native Features page preview" width={viewportWidth} height={viewportHeight}
      scaleMode={viewportScale} motion={viewportMotion} isolated>
      <div
        onClickCapture={suppressLink}
        onAuxClickCapture={suppressLink}
        onContextMenuCapture={suppressLink}
        onSubmitCapture={(event) => { event.preventDefault(); event.stopPropagation(); }}
      >
        <QueryClientProvider client={queryClient}><IsRestoringProvider value={true}>
          {shell ? <WebsiteBoundary>{!focusSection
            ? <PublicLayout readOnlyPreview={{ ...shell, currentPath: "/features" }}>{page}</PublicLayout>
            : page}</WebsiteBoundary> : page}
        </IsRestoringProvider></QueryClientProvider>
      </div>
    </ResponsivePreview>
  );
}
