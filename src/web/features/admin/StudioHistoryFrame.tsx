import type { MouseEvent, ReactNode } from "react";
import { ResponsivePreview } from "@/components/common/ResponsivePreview";
import { WebsiteBoundary, WebsitePreviewContext } from "@/components/layout/WebsiteBoundary";
import type { SiteContentConfig } from "../../../shared/siteContent";
import type { StudioHistoryFrame as FrameOptions } from "./StudioWorkspace";

function blockExternalAction(event: MouseEvent<HTMLDivElement>) {
  const target = event.target as Element | null;
  if (!target?.closest?.("a, area")) return;
  event.preventDefault();
  event.stopPropagation();
}

/** Native editor previews may handle local controls but cannot navigate or submit. */
export function StudioReadOnlyActions({ children }: { children: ReactNode }) {
  return <div onClickCapture={blockExternalAction} onAuxClickCapture={blockExternalAction}
    onContextMenuCapture={blockExternalAction}
    onSubmitCapture={event => { event.preventDefault(); event.stopPropagation(); }}>
    {children}
  </div>;
}

/** The iframe has no network connections; data hooks stay in the owning app.
 * Local filter/gallery interactions are allowed, but links and form sends are not. */
export function StudioHistoryFrame({ children, site, frame, detail, title, allowDiscordPublicImages, discordPublicImagePaths, showSelectionStyles }: {
  children: ReactNode;
  site: SiteContentConfig;
  frame: FrameOptions;
  detail?: boolean;
  title?: string;
  allowDiscordPublicImages?: boolean;
  discordPublicImagePaths?: readonly string[];
  showSelectionStyles?: boolean;
}) {
  return <ResponsivePreview title={title ?? (detail ? "Native vehicle detail preview" : "Native History page preview")}
    width={frame.width} height={frame.height} motion={frame.motion} scaleMode={frame.scale} isolated allowDiscordPublicImages={allowDiscordPublicImages}
    discordPublicImagePaths={discordPublicImagePaths} showSelectionStyles={showSelectionStyles}>
    <WebsitePreviewContext.Provider value={site}>
      <StudioReadOnlyActions><WebsiteBoundary>{children}</WebsiteBoundary></StudioReadOnlyActions>
    </WebsitePreviewContext.Provider>
  </ResponsivePreview>;
}
