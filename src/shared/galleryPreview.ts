import { getWidgetGalleryMode, pickValidListingImage, usesAnnouncementWidgetArtwork } from "./presentation";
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
) {
  const mode = widget ? getWidgetGalleryMode(widget) : undefined;
  const banner = [mode, inStock?.galleryMode, soldOut?.galleryMode].includes("generated_banner");
  const { latest, active } = previewSources(listings);
  const ids = new Set<string>();
  if (latest && ((inStock && usesAnnouncementWidgetArtwork(inStock, false)) ||
    (soldOut && usesAnnouncementWidgetArtwork(soldOut, true)))) ids.add(latest.id);
  if (mode === "widget_slot" && (active || latest)) ids.add((active ?? latest)!.id);
  return { ids: [...ids].sort().join(","), banner };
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

