import type { ListingItem } from "../web/lib/api";
import type { VehicleFeature } from "./features";
import type { GalleryPreviewArtwork } from "./galleryPreview";

const localStudioMedia = [
  /^\/(?:icon\.webp|favicon\.ico)$/,
  /^\/assets\/(?:[\w-]+\/)*[\w.-]+\.(?:png|webp|jpe?g|gif|avif)$/i,
  /^\/media\/listings\/\d{1,64}\/\d{1,2}(?:\/cover\/\d{1,16})?$/,
  /^\/media\/widget-photo(?:-v2)?\/\d{1,20}\/(?:slot\/\d\/)?[a-f0-9]{32,64}\.png$/,
  /^\/media\/widget-selection\/\d{1,20}\/[a-f0-9]{64}$/,
  /^\/media\/widget-artwork\/[a-f0-9]{64}\.png$/,
];

/** Input must already represent published or deliberately synthetic artwork.
 * This checks its address, not authority to access a private asset. */
export function getStudioLocalMediaPath(value: unknown, trustedOrigin?: string): string | undefined {
  if (typeof value !== "string" || !value || /[\s\\%?#]/u.test(value)) return undefined;
  let pathname: string;
  if (value.startsWith("/") && !value.startsWith("//")) {
    pathname = value;
  } else {
    if (!trustedOrigin || !/^https?:\/\//.test(value)) return undefined;
    try {
      const url = new URL(value);
      const trusted = new URL(trustedOrigin);
      if (url.origin !== trusted.origin || !/^https?:$/.test(url.protocol) || url.username || url.password) return undefined;
      pathname = value.slice(value.indexOf("/", value.indexOf("://") + 3));
      if (pathname !== url.pathname) return undefined; // Reject normalization, including dot segments.
    } catch {
      return undefined;
    }
  }
  return localStudioMedia.some(pattern => pattern.test(pathname)) ? pathname : undefined;
}

export function projectStudioGalleryArtwork(
  source: GalleryPreviewArtwork | undefined,
  trustedOrigin?: string,
): GalleryPreviewArtwork | undefined {
  if (!source) return undefined;
  return {
    banner: getStudioLocalMediaPath(source.banner, trustedOrigin) ?? null,
    widget: Object.fromEntries(
      Object.entries(source.widget ?? {})
        .filter(([id, art]) => /^\d{1,64}$/.test(id) && art && typeof art === "object")
        .map(([id, art]) => [id, {
          url: getStudioLocalMediaPath(art.url, trustedOrigin) ?? null,
          slot: Number.isInteger(art.slot) ? art.slot : null,
        }]),
    ),
  };
}

function projectFeature({ key, label, value, icon, emoji, visibleOn, priority, source }: VehicleFeature): VehicleFeature {
  return {
    key, label, value, icon, priority, source, visibleOn: visibleOn ? [...visibleOn] : undefined,
    // Native custom emoji renderers may request Discord CDN images by ID.
    emoji: emoji?.kind === "unicode" ? { kind: "unicode", name: emoji.name } : null,
  };
}

export function projectStudioFeatureListings(
  listings: readonly ListingItem[],
  trustedOrigin?: string,
): ListingItem[] {
  const media = (src: unknown) => getStudioLocalMediaPath(src, trustedOrigin);
  return listings.map((listing) => {
    const { id, name, description, isAvailable, detectedAt, lastVerifiedAt, soldOutAt, lastHttpStatus, readiness } = listing;
    const url = /^\d{1,64}$/.test(id) ? `/history/${id}` : "";
    const images = listing.images.map(media).filter((path): path is string => Boolean(path));
    const coverUrl = media(listing.coverUrl);
    const presentation = listing.presentation;
    const projected: ListingItem = { id, name, description, url, images, isAvailable, detectedAt, lastVerifiedAt, soldOutAt, lastHttpStatus, readiness, coverUrl };
    if (presentation) {
      const { extracted } = presentation.source;
      const effective = presentation.effective;
      const override = presentation.override;
      projected.presentation = {
        listingId: id,
        source: {
          name: presentation.source.name, description: presentation.source.description, url, images,
          extracted: {
            quantityLimited: extracted.quantityLimited, customSound: extracted.customSound,
            customOptionsCount: extracted.customOptionsCount, customOptionsIsOver: extracted.customOptionsIsOver,
            customOptionsLabel: extracted.customOptionsLabel, tradingRestriction: extracted.tradingRestriction,
            deliveryInfo: extracted.deliveryInfo, timeLimited: extracted.timeLimited,
            shortSummary: extracted.shortSummary, features: extracted.features.map(projectFeature),
          },
        },
        // Discord builders reapply the visible per-surface edits. Retain those
        // without forwarding any author identity or storage timestamps.
        override: override ? {
          listingId: id,
          displayName: override.displayName,
          shortDescription: override.shortDescription,
          fullDescription: override.fullDescription,
          featuresOverride: override.featuresOverride?.map(projectFeature) ?? override.featuresOverride,
          hiddenFeatureKeys: override.hiddenFeatureKeys ? [...override.hiddenFeatureKeys] : undefined,
          updatedAt: 0,
        } : null,
        effective: {
          name: effective.name, shortDescription: effective.shortDescription, fullDescription: effective.fullDescription,
          tradingRestriction: effective.tradingRestriction, deliveryInfo: effective.deliveryInfo,
          hasOverrides: effective.hasOverrides, features: effective.features.map(projectFeature),
        },
      };
    }
    return projected;
  });
}
