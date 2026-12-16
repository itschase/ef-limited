import { useQuery } from "@tanstack/react-query";
import { apiFetch, PublicPresentationResponse } from "./api";
import { DEFAULT_SITE_CONTENT } from "../../shared/siteContent";
import { useContext } from "react";
import { WebsitePreviewContext } from "@/components/layout/WebsiteBoundary";

export function useSitePresentation() {
  const preview = useContext(WebsitePreviewContext);
  const { data, isLoading } = useQuery<PublicPresentationResponse>({
    queryKey: ["public-presentation"],
    queryFn: () => apiFetch<PublicPresentationResponse>("/api/public/presentation", { credentials: "omit", cache: "default" }),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
  return { site: preview ?? data?.pages?.site ?? DEFAULT_SITE_CONTENT, presentation: preview ? undefined : data, isLoading };
}

export function useSiteContent() {
  return useSitePresentation().site;
}
