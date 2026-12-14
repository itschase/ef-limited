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
        setupNotice="Installers and owners can request private setup help through /help and cancel there before dispatch. When the setup message notice is shown in Server Manager, clicking Invite Bot gives permission for one welcome DM at installation and one reminder if no alert channel is configured after the delay. An administrator may manually dispatch an already-authorized reminder once its delay has passed, only if the server still has no alert channel. For an older installation, the primary administrator can send one setup reminder after confirming that the verified recipient explicitly agreed to that DM. Delivery depends on Discord settings. Revoking access cancels outstanding requests when Discord notifies us. Setup links require management access to the server. After the bot is removed and reinstalled, configure the alert channel, roles, and live widgets again."
        platformServerNotice="Joining the public Discord server gives you access to its channels under that server’s rules. Installing Everfall Limited Watcher in a server you manage is a separate action. Discord shows the requested bot permissions before you authorize installation."
        notificationNotice={config.notificationNotice ?? LEGAL_ADDITIONAL_COPY.terms.notificationNotice}
        notificationSourceNotice={config.notificationSourceNotice ?? LEGAL_ADDITIONAL_COPY.terms.notificationSourceNotice}
      />
    </PublicLayout>
  );
}
