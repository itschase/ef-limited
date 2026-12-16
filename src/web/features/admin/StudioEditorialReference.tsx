import { useContext, useState } from "react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { EditorialCanvasSelection } from "@/components/common/EditorialCanvasSelection";
import { NativeCanvasSelectionContext } from "@/components/common/nativeCanvasHit";
import type { CreatorProfile } from "@/lib/api";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { AboutPageContent } from "@/features/about/AboutPageSections";
import { LegalPageSections } from "@/features/legal/LegalPageSections";
import {
  nativeEditorialLayoutRoutes,
  getNativeEditorialLayoutAnchor,
  getNativeEditorialContact,
  resolveNativeEditorialLayout,
  resolveNativeEditorialContactBanner,
  type NativeEditorialLayoutPage,
} from "../../../shared/nativeEditorialLayout";
import type { SiteGraphDocument } from "../../../shared/pageGraph";
import type { SitePagesConfig } from "../../../shared/presentation";
import { getStudioLocalMediaPath } from "../../../shared/studioFeaturePreviewData";
import { StudioHistoryFrame } from "./StudioHistoryFrame";
import type { StudioHistoryFrame as FrameOptions } from "./StudioWorkspace";

const editorialPreviewTitle = {
  about: "Native About page preview",
  terms: "Native Terms of Service preview",
  privacy: "Native Privacy Policy preview",
} as const;

const publicDiscordPaths = {
  avatar: /^\/(?:avatars\/\d{1,20}\/[a-z0-9_]{1,128}\.(?:png|webp|gif)|embed\/avatars\/[0-5]\.png)$/i,
  banner: /^\/banners\/\d{1,20}\/[a-z0-9_]{1,128}\.(?:png|webp|gif)$/i,
  decoration: /^\/avatar-decoration-presets\/[a-z0-9_]{1,128}\.png$/i,
  guild: /^\/guild-tag-badges\/\d{1,20}\/[a-z0-9_]{1,128}\.png$/i,
} as const;

function publicDiscordCreatorImage(value: unknown, kind: keyof typeof publicDiscordPaths): string | undefined {
  if (typeof value !== "string" || /[\s%#]/u.test(value) || value.includes("\\") ||
      !value.startsWith("https://cdn.discordapp.com/")) return;
  try {
    const url = new URL(value);
    if (url.href !== value || !publicDiscordPaths[kind].test(url.pathname)) return;
    const seen = new Set<string>();
    for (const [name, param] of url.searchParams) {
      if (seen.has(name)) return;
      seen.add(name);
      if (name === "size" && /^(?:16|32|64|128|256|512|1024|2048|4096)$/.test(param)) continue;
      if (name === "animated" && param === "true" && (kind === "avatar" || kind === "banner")) continue;
      return;
    }
    return url.href;
  } catch {
    return;
  }
}

/** Project only trusted local paths or precisely scoped public Discord artwork. */
export function projectStudioEditorialCreator(creator?: CreatorProfile, trustedOrigin?: string): CreatorProfile | undefined {
  if (!creator) return;
  const media = (value: unknown, kind: keyof typeof publicDiscordPaths) =>
    getStudioLocalMediaPath(value, trustedOrigin) ?? publicDiscordCreatorImage(value, kind) ?? null;
  const profile = creator.profile;
  return {
    id: creator.id,
    username: creator.username,
    profileUrl: creator.profileUrl,
    avatarUrl: media(creator.avatarUrl, "avatar") ?? "",
    profile: profile && {
      ...profile,
      bannerUrl: media(profile.bannerUrl, "banner"),
      avatarDecorationUrl: media(profile.avatarDecorationUrl, "decoration"),
      primaryGuild: profile.primaryGuild && {
        ...profile.primaryGuild, badgeUrl: media(profile.primaryGuild.badgeUrl, "guild"),
      },
    },
  };
}

export function StudioEditorialReference({ page, pages, graph, creator, publicOrigin, frame }: {
  page: NativeEditorialLayoutPage;
  pages: SitePagesConfig;
  graph?: SiteGraphDocument;
  creator?: CreatorProfile;
  publicOrigin?: string;
  frame: FrameOptions;
}) {
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { enabled: false, retry: false } } }));
  const site = pages.site;
  const nativeLayout = resolveNativeEditorialLayout("published", graph, page);
  const contactBannerHeight = resolveNativeEditorialContactBanner("published", graph, page);
  const publicCreator = projectStudioEditorialCreator(creator, publicOrigin);
  const selectCanvasNode = useContext(NativeCanvasSelectionContext);
  const layoutNode = selectCanvasNode ? getNativeEditorialLayoutAnchor(graph, page) : undefined;
  const contactNode = selectCanvasNode ? getNativeEditorialContact(graph, page) : undefined;
  const layoutKey = ({
    "about-mission": "mission", "about-workflow": "workflow",
    "about-architecture-disclaimer": "architecture_disclaimer", "about-creator-credit": "contact",
  } as Record<string, string>)[layoutNode?.id ?? ""] ?? "header";
  const markers = {
    ...(layoutNode ? { [layoutKey]: layoutNode.id } : {}),
    ...(contactNode ? { contact: contactNode.id } : {}),
  };
  return (
    <QueryClientProvider client={queryClient}><StudioHistoryFrame site={site} frame={frame} title={editorialPreviewTitle[page]} allowDiscordPublicImages>
      <PublicLayout readOnlyPreview={{ graph, creator: publicCreator, anonymousCreatorMedia: true, currentPath: nativeEditorialLayoutRoutes[page].path }}>
        <EditorialCanvasSelection.Provider value={selectCanvasNode ? { markers, select: selectCanvasNode } : null}>
        {page === "about"
          ? <AboutPageContent about={pages.about} nativeLayout={nativeLayout} contactBannerHeight={contactBannerHeight} creator={publicCreator}
              site={site} previewMode anonymousCreatorMedia />
          : <LegalPageSections kind={page} config={pages[page]} nativeLayout={nativeLayout} contactBannerHeight={contactBannerHeight} creator={publicCreator}
              previewMode anonymousCreatorMedia />}
        </EditorialCanvasSelection.Provider>
      </PublicLayout>
    </StudioHistoryFrame></QueryClientProvider>
  );
}
