import { useQuery } from "@tanstack/react-query";
import { apiFetch, PublicPresentationResponse } from "@/lib/api";
import { DEFAULT_SITE_PAGES_CONFIG } from "../../../shared/presentation";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { PageSeo } from "@/components/seo/PageSeo";
import { LegalPageSections } from "./LegalPageSections";
import { LEGAL_ADDITIONAL_COPY } from "../../../shared/legalContent";

export function TermsPage() {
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
        signInNotice={[config.signInNotice ?? LEGAL_ADDITIONAL_COPY.terms.signInNotice, "If embedded sign-in cannot finish in your browser, open the site in a regular browser tab and sign in there."].filter(Boolean).join(" ")}
        setupNotice="You can request a welcome DM and a separate delayed reminder before installation or through /help. Each requires its own opt-in. Setting a channel cancels pending automatic messages. Cancel before installation in Server Manager or afterwards in /help. When Discord tells us you revoked access, we cancel your outstanding setup requests across servers. Setup links open settings only for servers your signed-in account can manage. Server installers and owners may also request one manual private setup message within seven days through /help and cancel there before dispatch. Delivery depends on Discord settings and is not guaranteed. A new request is required for another message."
        platformServerNotice="Joining the public Discord server gives you access to its channels under that server’s rules. Installing Everfall Limited Watcher in a server you manage is a separate action. Discord shows the requested bot permissions before you authorize installation."
        notificationNotice={config.notificationNotice ?? LEGAL_ADDITIONAL_COPY.terms.notificationNotice}
        notificationSourceNotice={config.notificationSourceNotice ?? LEGAL_ADDITIONAL_COPY.terms.notificationSourceNotice}
      />
    </PublicLayout>
  );
}
