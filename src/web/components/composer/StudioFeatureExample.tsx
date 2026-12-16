import { createContext, useContext, type ReactNode } from "react";
import { AnnouncementPreviewCard, WidgetPreviewCard } from "@/components/discord/DiscordMessagePreview";
import { projectFeaturesWidgetProps } from "../../../shared/featuresWidgetPresentation";
import { resolveAnnouncementPreviewArtwork, resolveWidgetPreviewArtwork, type GalleryPreviewArtwork } from "../../../shared/galleryPreview";
import type { AnnouncementTemplate, WidgetTemplateConfig } from "../../../shared/presentation";
import type { ListingItem, MonitorStatus } from "@/lib/api";

export type FeatureExampleMode = "in_stock" | "sold_out" | "widget";
export type StudioFeatureExampleData = {
  listings: ListingItem[];
  in_stock: AnnouncementTemplate;
  sold_out: AnnouncementTemplate;
  widget: WidgetTemplateConfig;
  monitorStatus: MonitorStatus | null;
  galleryArtwork?: GalleryPreviewArtwork;
};
export const StudioFeatureExamples = createContext<StudioFeatureExampleData | null>(null);

function localEmojiTemplate<T extends object>(template: T): T {
  return Object.fromEntries(Object.entries(template).map(([key, value]) =>
    [key, key.endsWith("Emoji") && value?.kind === "custom" ? null : value])) as T;
}

export function StudioFeatureExample({ mode, empty, accent, title, subtitle, footer }: {
  mode: FeatureExampleMode;
  empty: ReactNode;
  accent?: string;
  title?: string;
  subtitle?: string;
  footer?: string;
}) {
  const data = useContext(StudioFeatureExamples);
  if (!data) return null;
  const listings = data.listings;
  const latest = [...listings].sort((a, b) => b.detectedAt - a.detectedAt)[0];
  const allowed = projectFeaturesWidgetProps({
    featuresExampleMode: mode, exampleAccentColor: accent,
    exampleTitle: title, exampleSubtitle: subtitle, exampleFooter: footer,
  }, mode);
  title = typeof allowed.exampleTitle === "string" ? allowed.exampleTitle : undefined;
  subtitle = typeof allowed.exampleSubtitle === "string" ? allowed.exampleSubtitle : undefined;
  footer = typeof allowed.exampleFooter === "string" ? allowed.exampleFooter : undefined;
  const patch = typeof allowed.exampleAccentColor === "string" ? { accentColor: allowed.exampleAccentColor } : {};
  const widget = { ...localEmojiTemplate(data.widget), ...patch,
    ...(patch.accentColor ? { useDynamicStockColor: false } : {}),
    ...(title ? { title } : {}), ...(subtitle ? { subtitle } : {}), ...(footer ? { footerText: footer } : {}) };
  const announcement = mode === "widget" ? undefined : {
    ...localEmojiTemplate(data[mode]), ...patch,
    ...(title ? { titlePrefix: title } : {}), ...(subtitle ? { availabilityHeading: subtitle } : {}),
    ...(footer ? { footerText: footer } : {}),
  };
  return <div onClickCapture={event => {
    if ((event.target as Element | null)?.closest?.("a, area")) event.preventDefault();
  }} onAuxClickCapture={event => {
    if ((event.target as Element | null)?.closest?.("a, area")) event.preventDefault();
  }} onContextMenuCapture={event => {
    if ((event.target as Element | null)?.closest?.("a, area")) event.preventDefault();
  }}>
    {mode === "widget" ? <WidgetPreviewCard
      template={widget}
      listings={listings}
      monitorStatus={data.monitorStatus}
      featuredArtworkUrl={resolveWidgetPreviewArtwork(widget, listings, data.galleryArtwork)}
    /> : latest && announcement ? <AnnouncementPreviewCard
      mode={mode}
      template={announcement}
      listing={latest}
      widgetArtworkUrl={resolveAnnouncementPreviewArtwork(announcement, latest, mode === "sold_out", data.galleryArtwork)}
    /> : empty}
  </div>;
}
