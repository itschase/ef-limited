import { getWidgetGalleryMode, pickValidListingImage, usesAnnouncementWidgetArtwork } from "./presentation";
import { effectiveFeaturesExampleTemplate, type FeaturesTabsPresentation, type FeaturesWidgetPresentation } from "./featuresWidgetPresentation";
import type { AnnouncementTemplate, WidgetTemplateConfig } from "./presentation";

type PreviewListing = {
  id: string;
  detectedAt: number;
  isAvailable: boolean;
  images: string[];
};

export type GalleryPreviewArtwork = {
  widget: Record<string, { url: string | null; slot: number | null }>;
  banner: string | null;
};

function previewSources(listings: readonly PreviewListing[]) {
  const newestFirst = [...listings].sort((a, b) => b.detectedAt - a.detectedAt);
  return { latest: newestFirst[0], active: newestFirst.find(item => item.isAvailable) };
}

export function galleryPreviewRequest(
  listings: readonly PreviewListing[],
  widget?: WidgetTemplateConfig,
  inStock?: AnnouncementTemplate,
  soldOut?: AnnouncementTemplate,
  otherWidgets: readonly WidgetTemplateConfig[] = [],
) {
  const modes = [...(widget ? [widget] : []), ...otherWidgets].map(getWidgetGalleryMode);
  const banner = [...modes, inStock?.galleryMode, soldOut?.galleryMode].includes("generated_banner");
  const { latest, active } = previewSources(listings);
  const ids = new Set<string>();
  if (latest && ((inStock && usesAnnouncementWidgetArtwork(inStock, false)) ||
    (soldOut && usesAnnouncementWidgetArtwork(soldOut, true)))) ids.add(latest.id);
  if (modes.includes("widget_slot") && (active || latest)) ids.add((active ?? latest)!.id);
  return { ids: [...ids].sort().join(","), banner };
}

// Features has two independent widget locations. Union their requirements without
// changing which listing is used for widget and announcement artwork.
export function featuresGalleryPreviewRequest(
  listings: readonly PreviewListing[],
  inherited: { widget: WidgetTemplateConfig; inStock: AnnouncementTemplate; soldOut: AnnouncementTemplate },
  tabs?: FeaturesTabsPresentation,
  showcase?: FeaturesWidgetPresentation,
) {
  const standalone = effectiveFeaturesExampleTemplate(showcase, inherited.widget);
  return galleryPreviewRequest(listings,
    effectiveFeaturesExampleTemplate(tabs?.widget, inherited.widget),
    effectiveFeaturesExampleTemplate(tabs?.in_stock, inherited.inStock),
    effectiveFeaturesExampleTemplate(tabs?.sold_out, inherited.soldOut),
    standalone ? [standalone] : []);
}

function resolveSlot(listing: PreviewListing | undefined, slot: number, artwork?: GalleryPreviewArtwork) {
  if (!listing || !artwork) return null;
  const selected = artwork.widget[listing.id];
  return selected?.url ?? pickValidListingImage(listing.images, selected?.slot ?? slot, { listingId: listing.id }) ?? null;
}

export function resolveWidgetPreviewArtwork(
  template: WidgetTemplateConfig,
  listings: readonly PreviewListing[],
  artwork?: GalleryPreviewArtwork,
) {
  switch (getWidgetGalleryMode(template)) {
    case "generated_banner": return artwork?.banner ?? null;
    case "widget_slot": {
      const { latest, active } = previewSources(listings);
      return resolveSlot(active ?? latest, template.featuredImageSlot ?? 3, artwork);
    }
    default: return undefined;
  }
}

export function resolveAnnouncementPreviewArtwork(
  template: AnnouncementTemplate,
  listing: PreviewListing | null,
  soldOut: boolean,
  artwork?: GalleryPreviewArtwork,
) {
  return template.galleryMode === "generated_banner" ? artwork?.banner ?? null
    : usesAnnouncementWidgetArtwork(template, soldOut) ? resolveSlot(listing ?? undefined, 3, artwork)
    : undefined;
}

