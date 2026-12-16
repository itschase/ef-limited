import { type KeyboardEvent, type MouseEvent, type ReactNode, useContext, useRef } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useSitePresentation } from "@/lib/useSiteContent";
import { Menu } from "lucide-react";
import type { SiteGraphDocument } from "../../../shared/pageGraph";
import type { SessionResponse } from "@/lib/api";
import { hasNativePublicFooter, hasNativePublicHeader, PUBLIC_SHELL_FOOTER, PUBLIC_SHELL_ID, PUBLIC_SHELL_NAVBAR, resolveNativePublicShell } from "../../../shared/nativePublicShell";
import {
  useAuthActions,
  useSession,
  useSessionSync,
} from "@/features/auth/useAuthActions";
import { DiscordMark } from "@/components/common/DiscordMark";
import { Button } from "@/components/ui/button";
import { UserAccountMenu } from "./UserAccountMenu";
import { CreatorProfileCard } from "./CreatorProfileCard";
import { WebsiteNavigation } from "./WebsiteNavigation";
import { nativeCanvasHit, NativeCanvasSelectionContext } from "@/components/common/nativeCanvasHit";
import { WebsitePreviewContext } from "./WebsiteBoundary";

export function PublicLayout({ children, readOnlyPreview }: {
  children: ReactNode;
  readOnlyPreview?: { graph?: SiteGraphDocument; creator?: SessionResponse["creatorProfile"]; currentPath?: string; anonymousCreatorMedia?: boolean };
}) {
  const { site, presentation } = useSitePresentation();
  const chrome = resolveNativePublicShell(readOnlyPreview ? "published" : presentation?.source,
    readOnlyPreview ? readOnlyPreview.graph : presentation?.graph, site.navigation);
  const shellWidth = chrome.width === "full" ? "max-w-none" : chrome.width === "wide" ? "max-w-[100rem]" : "max-w-7xl";
  const sticky = chrome.sticky ?? site.appearance.header === "sticky";
  const pills = (chrome.style ?? site.appearance.navigation) === "pills";
  const separateMobile = chrome.mobile === "drawer" || chrome.mobile === "none" || chrome.mobileLinks !== chrome.headerLinks;
  const navClasses = "flex min-w-0 items-center gap-1 max-sm:max-w-[calc(100vw-7.5rem)] max-sm:overflow-x-auto sm:flex-wrap sm:justify-end";
  const drawerRef = useRef<HTMLDetailsElement>(null);
  const preview = useContext(WebsitePreviewContext);
  const selectNativeNode = useContext(NativeCanvasSelectionContext);
  const selectHeader = readOnlyPreview && selectNativeNode && hasNativePublicHeader(readOnlyPreview.graph?.shells[PUBLIC_SHELL_ID])
    ? selectNativeNode : undefined;
  const selectFooter = readOnlyPreview && selectNativeNode && hasNativePublicFooter(readOnlyPreview.graph?.shells[PUBLIC_SHELL_ID])
    ? selectNativeNode : undefined;
  useSessionSync();
  const navigate = useNavigate();
  const { data: session, isLoading } = useSession();
  const { startLogin, logout, isLoggingIn } = useAuthActions((dest) => {
    if (dest) void navigate({ to: dest as any });
  });
  const user = readOnlyPreview ? null : session?.user;
  const hasMobileLinks = chrome.mobileLinks.some(link => link.enabled && !link.action && link.url && link.placements.includes("header") &&
    (link.audience === "everyone" || (Boolean(user) && (link.audience !== "admin" || user?.isAdmin))));
  const profile = readOnlyPreview ? readOnlyPreview.creator : session?.creatorProfile;
  const creator =
    profile && user?.id === profile.id
      ? {
          ...profile,
          username: user.username || profile.username,
          avatarUrl: user.avatarUrl || profile.avatarUrl,
          profile: user.profile ?? profile.profile,
        }
      : profile;
  return (
    <div className="public-shell relative flex min-h-screen w-full max-w-full flex-col overflow-x-clip bg-background text-foreground">
      <a href="#public-content" className="skip-link">
        Skip to content
      </a>
      <header
        {...(selectHeader ? {
          "data-ef-native-selection": PUBLIC_SHELL_NAVBAR,
          tabIndex: 0,
          "aria-label": "Edit shared header",
          "aria-keyshortcuts": "Enter Space",
          onClick: (event: MouseEvent<HTMLElement>) => {
            if (!event.defaultPrevented && event.button === 0)
              selectHeader(nativeCanvasHit(event.target, event.currentTarget, "data-ef-native-selection", false));
          },
          onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
            if (!event.defaultPrevented && (event.key === "Enter" || event.key === " ") &&
                selectHeader(nativeCanvasHit(event.target, event.currentTarget, "data-ef-native-selection", true)))
              event.preventDefault();
          },
        } : {})}
        className={`${sticky ? "sticky top-0" : "relative"} z-40 w-full border-b border-border bg-background`}
      >
        <div className={`mx-auto grid min-h-16 ${shellWidth} grid-cols-[minmax(2.75rem,1fr)_auto_minmax(2.75rem,1fr)] items-center gap-1 px-4 py-2 sm:flex sm:flex-wrap sm:justify-between sm:gap-3 sm:px-6 sm:py-3 lg:px-8`}>
          <Link
            to="/"
            aria-label="Everfall Limited Watcher homepage"
            className="flex min-w-0 items-center gap-3 text-sm font-bold max-sm:size-11 max-sm:justify-center"
          >
            <img src="/icon.webp" alt="" className="h-8 w-8 shrink-0" />
            <span className="max-sm:sr-only">Everfall Limited Watcher</span>
          </Link>
          <div className="contents sm:ml-auto sm:flex sm:min-w-0 sm:flex-wrap sm:items-center sm:justify-end sm:gap-2">
            <WebsiteNavigation
              links={chrome.headerLinks}
              previewPath={readOnlyPreview?.currentPath}
              placement="header"
              user={user}
              pills={pills}
              className={navClasses + (separateMobile ? " max-sm:hidden" : "")}
            />
            {separateMobile && (!hasMobileLinks ? <span aria-hidden="true" className="sm:hidden" /> : chrome.mobile === "drawer" ? (
              <details ref={drawerRef} className="relative justify-self-center sm:hidden" onKeyDown={event => {
                if (event.key !== "Escape" || !event.currentTarget.open) return;
                event.stopPropagation();
                event.currentTarget.open = false;
                event.currentTarget.querySelector("summary")?.focus();
              }}>
                <summary className="grid size-11 cursor-pointer list-none place-items-center rounded-md hover:bg-secondary focus-visible:outline-2 focus-visible:outline-ring marker:hidden">
                  <Menu className="size-5" aria-hidden="true" /><span className="sr-only">Menu</span>
                </summary>
                <WebsiteNavigation links={chrome.mobileLinks} placement="header" user={user} pills={pills} mobileLabels previewPath={readOnlyPreview?.currentPath}
                  className="absolute left-1/2 top-full mt-2 flex w-56 max-w-[calc(100vw-2rem)] -translate-x-1/2 flex-col gap-1 rounded-lg border border-border bg-background p-2 shadow-lg"
                  onNavigate={() => { if (drawerRef.current) drawerRef.current.open = false; }} />
              </details>
            ) : (
              <WebsiteNavigation links={chrome.mobileLinks} placement="header" user={user} pills={pills} previewPath={readOnlyPreview?.currentPath}
                className={navClasses + " sm:hidden"} />
            ))}
            <div className="flex justify-self-end sm:contents">
            {isLoading && !readOnlyPreview ? (
              <span className="text-xs text-muted-foreground max-sm:sr-only">
                Loading account…
              </span>
            ) : user ? (
              <UserAccountMenu
                user={user}
                compactOnMobile
                onLogout={preview ? () => {} : logout}
              />
            ) : (
              <Button
                size="sm"
                className="max-sm:size-11 max-sm:px-0"
                aria-label={isLoggingIn ? "Connecting to Discord" : "Sign in with Discord"}
                title="Sign in with Discord"
                disabled={isLoggingIn || (Boolean(preview) && !readOnlyPreview)}
                aria-disabled={readOnlyPreview ? true : undefined}
                onClick={readOnlyPreview ? undefined : () => void startLogin()}
              >
                <DiscordMark className="size-5 sm:hidden" />
                <span className="max-sm:sr-only">{isLoggingIn ? "Connecting…" : "Sign in with Discord"}</span>
              </Button>
            )}
            </div>
          </div>
        </div>
      </header>
      <main
        id="public-content"
        tabIndex={-1}
        className="w-full min-w-0 flex-1 outline-none"
      >
        {children}
      </main>
      <footer {...(selectFooter ? {
        "data-ef-native-selection": PUBLIC_SHELL_FOOTER,
        tabIndex: 0,
        "aria-label": "Edit shared footer",
        "aria-keyshortcuts": "Enter Space",
        onClick: (event: MouseEvent<HTMLElement>) => {
          if (!event.defaultPrevented && event.button === 0)
            selectFooter(nativeCanvasHit(event.target, event.currentTarget, "data-ef-native-selection", false));
        },
        onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
          if (!event.defaultPrevented && (event.key === "Enter" || event.key === " ") &&
              selectFooter(nativeCanvasHit(event.target, event.currentTarget, "data-ef-native-selection", true)))
            event.preventDefault();
        },
      } : {})} className="w-full min-w-0 border-t border-border bg-background">
        <div className={`mx-auto grid ${shellWidth} items-start gap-4 px-4 py-6 sm:grid-cols-[minmax(0,1fr)_auto] sm:px-6 lg:px-8`}>
          <div className="min-w-0 space-y-2">
          <div className="text-sm font-semibold">Everfall Limited Watcher</div>
          {site.footerText && (
            <p className="max-w-prose text-xs text-muted-foreground">
              {site.footerText}
            </p>
          )}
          <WebsiteNavigation
            links={chrome.footerLinks}
            previewPath={readOnlyPreview?.currentPath}
            placement="footer"
            user={user}
            className="flex flex-wrap items-center gap-x-4 gap-y-1"
          />
          </div>
          {site.showCreatorFooter && creator && (
            <CreatorProfileCard creator={creator} anonymousMedia={readOnlyPreview?.anonymousCreatorMedia} className="justify-self-start sm:justify-self-end" />
          )}
        </div>
      </footer>
    </div>
  );
}
