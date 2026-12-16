import { resolveNativeEditorialLayout, resolveNativeEditorialContactBanner } from "../../../shared/nativeEditorialLayout";
import { useQuery } from "@tanstack/react-query";
import { apiFetch, PublicPresentationResponse } from "@/lib/api";
import { DEFAULT_SITE_PAGES_CONFIG } from "../../../shared/presentation";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { PageSeo } from "@/components/seo/PageSeo";
import { LegalPageSections } from "./LegalPageSections";
import { useSession } from "@/features/auth/useAuthActions";

export function TermsPage() {
  const { data: session } = useSession();
  const { data } = useQuery<PublicPresentationResponse>({
    queryKey: ["public-presentation"],
    queryFn: () => apiFetch<PublicPresentationResponse>("/api/public/presentation"),
    staleTime: 60_000,
    refetchOnWindowFocus: false,
  });
  const config = data?.pages?.terms || DEFAULT_SITE_PAGES_CONFIG.terms;
  return (
    <PublicLayout>
      <PageSeo title={`${config.heading} | Everfall Limited Watcher`} description={config.subheading || config.heading} />
      <LegalPageSections
        kind="terms"
        config={config}
        nativeLayout={resolveNativeEditorialLayout(data?.source, data?.graph, "terms")}
        contactBannerHeight={resolveNativeEditorialContactBanner(data?.source, data?.graph, "terms")}
        creator={session?.creatorProfile}
      />
    </PublicLayout>
  );
}
