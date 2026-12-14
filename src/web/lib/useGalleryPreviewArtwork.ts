import { useQuery } from "@tanstack/react-query";
import type { GalleryPreviewArtwork } from "../../shared/galleryPreview";
import { apiFetch } from "./api";

export function useGalleryPreviewArtwork(
  { ids, banner }: { ids: string; banner: boolean },
  catalogVersion?: number,
  presentationVersion?: number,
) {
  return useQuery({
    queryKey: ["public-gallery-artwork", ids, banner, catalogVersion, presentationVersion],
    queryFn: ({ signal }) => apiFetch<GalleryPreviewArtwork>(
      "/api/public/gallery-artwork?ids=" + encodeURIComponent(ids) + "&banner=" + (banner ? 1 : 0),
      { signal },
    ),
    enabled: Boolean(ids || banner),
    staleTime: 30_000,
    retry: false,
  });
}

