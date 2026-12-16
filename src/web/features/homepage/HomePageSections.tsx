import { HomeCommunitySection } from "./HomeCommunitySection";
import { inheritedHomeReleaseCardCount } from "../../../shared/homeReleasePresentation";
import { applyNativeHomeHero, applyNativeHomeMonitoring, type NativeHomePresentation } from "../../../shared/nativeHomePresentation";
import { homeCommunityInviteOverride, normalizeCommunityInvite } from "../../../shared/platformServer";
import { SERVER_MANAGER_INVITE_PATH } from "../../../shared/discordInstall";

import { LiveStatusDot } from "@/components/common/LiveStatusDot";
import { fillWebsiteValues } from "../../../shared/website";
import { DEFAULT_SITE_CONTENT, type SiteContentConfig } from "../../../shared/siteContent";
import { MonitoringCardLayout, websiteTime, type MonitoringSnapshot } from "@/components/common/MonitoringDisplay";
import { isNativeHomeSectionHidden, resolveHomeSectionOrder } from "../../../shared/nativeHomeSections";
import { PublicExtraSections } from "@/components/common/PublicExtraSections";
import { Fragment, useContext, useRef } from "react";
import { NativeCanvasSelectionContext } from "@/components/common/nativeCanvasHit";
import { hasMonitoringAt, monitoringPlacements, type MonitoringPlacement } from "../../../shared/nativeMonitoring";
import { Link } from "@tanstack/react-router";
import {
  Activity,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  History,
  Loader2,
  Plus,
} from "lucide-react";
import type {
  BotStatus,
  HeroConfig,
  HomePageContentConfig,
  ListingItem,
  MonitorHealth,
} from "@/lib/api";
import {
  formatScheduledCadence,
  SCHEDULED_CRON_INTERVAL_MS,
} from "../../../shared/appConfig";
import { formatStoreCheckEastern } from "../../../shared/storeMonitoring";
import {
  DEFAULT_SITE_PAGES_CONFIG,
} from "../../../shared/presentation";
import { cn, formatLocalTime } from "@/lib/utils";
import { AnimatedHero, HeroBackdrop } from "@/components/hero/AnimatedHero";
import { SlashCommandsSection } from "@/components/discord/SlashCommandsSection";
import { VehicleCard } from "@/components/listings/VehicleCard";
import { SavedArchiveNotice } from "@/components/listings/SavedArchiveNotice";
import { SiteIcon } from "@/components/common/SiteIcon";
import {
  getHeaderAlignmentClasses,
  getSpacingClasses,
  getSurfaceCardClass,
} from "@/components/common/pageLayoutPresets";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";

function BotHealthBadge({ status, online, offline }: { status: BotStatus; online: string; offline: string }) {
  if (status === "offline") {
    return (
      <span className="inline-flex items-center gap-2 rounded-full border border-red-500/35 bg-red-950/60 px-3 py-1 text-xs font-medium text-red-300 backdrop-blur-sm">
        <span className="h-2 w-2 rounded-full bg-red-400" />
        {offline}
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-emerald-500/35 bg-emerald-950/60 px-3 py-1 text-xs font-semibold text-emerald-300 backdrop-blur-sm shadow-[0_0_12px_rgba(16,185,129,0.25)]">
      <LiveStatusDot />
      {online}
    </span>
  );
}

export function HomePageSections({
  releasePresentation,
  nativePresentation,
  homePageCopy,
  siteContent = DEFAULT_SITE_CONTENT,
  heroConfig,
  communityJoinUrl,
  listings = [],
  isLoading = false,
  isFetching = false,
  listingsFailed = false,
  onRetryListings,
  archiveFallback = false,
  archiveSavedAt,
  isStatusFetching = false,
  statusFailed = false,
  onRetryStatus,
  hasListingsData = true,
  botStatus = "online",
  monitorHealth = { state: "monitoring_pending", label: "Awaiting first check" },
  historyPending = false,
  scheduledIntervalMs = SCHEDULED_CRON_INTERVAL_MS,
  lastCheckedAt = null,
  lastVerifiedSuccessAt = null,
  botInstallUrl = SERVER_MANAGER_INVITE_PATH,
  isAuthenticated = false,
  isAdmin = false,
  isLoggingIn = false,
  onStartLogin,
  onInspectListing,
  previewMode = false,
  previewHeroSelection,
  previewReplayNonce = 0,
}: {
  homePageCopy: HomePageContentConfig;
  nativePresentation?: NativeHomePresentation;
  releasePresentation?: import("../../../shared/homeReleasePresentation").HomeReleasePresentation;
  siteContent?: SiteContentConfig;
  heroConfig?: HeroConfig;
  communityJoinUrl?: string | null;
  listings?: ListingItem[];
  isLoading?: boolean;
  isFetching?: boolean;
  listingsFailed?: boolean;
  onRetryListings?: () => void;
  archiveFallback?: boolean;
  archiveSavedAt?: number;
  isStatusFetching?: boolean;
  statusFailed?: boolean;
  onRetryStatus?: () => void;
  hasListingsData?: boolean;
  botStatus?: BotStatus;
  monitorHealth?: MonitorHealth;
  historyPending?: boolean;
  scheduledIntervalMs?: number;
  lastCheckedAt?: number | null;
  lastVerifiedSuccessAt?: number | null;
  botInstallUrl?: string;
  isAuthenticated?: boolean;
  isAdmin?: boolean;
  isLoggingIn?: boolean;
  onStartLogin?: (targetAfter: string) => void;
  onInspectListing?: (listing: ListingItem) => void;
  previewMode?: boolean;
  previewHeroSelection?: number;
  previewReplayNonce?: number;
}) {
  const site = siteContent;
  const canvasSelection = useContext(NativeCanvasSelectionContext);
  const selectReleaseHeading = previewMode && canvasSelection;
  const selectHeroBadge = previewMode && canvasSelection;
  const joinUrl = homeCommunityInviteOverride(homePageCopy) || normalizeCommunityInvite(communityJoinUrl);
  const carouselRef = useRef<HTMLDivElement | null>(null);

  const spacing = getSpacingClasses(homePageCopy.spacingPreset);
  const alignment = getHeaderAlignmentClasses(homePageCopy.sectionAlignment);
  const surfaceCls = getSurfaceCardClass(homePageCopy.surfaceStyle);
  const heroAlignmentValue = nativePresentation?.hero?.alignment ?? homePageCopy.sectionAlignment;
  const heroAlignment = getHeaderAlignmentClasses(heroAlignmentValue);
  const heroSpacing = getSpacingClasses(nativePresentation?.hero?.spacing ?? homePageCopy.spacingPreset);
  const heroBadgeStyle = nativePresentation?.hero?.badgeStyle ?? homePageCopy.heroBadgeStyle;
  const heroBadgeText = nativePresentation?.hero?.badgeText ?? homePageCopy.badgeText;
  const displayHeroConfig = applyNativeHomeHero(heroConfig, nativePresentation?.hero);
  const telemetrySettings = applyNativeHomeMonitoring(site.monitoring, nativePresentation?.monitoring);

  const recentLimit = releasePresentation?.limit ?? inheritedHomeReleaseCardCount(homePageCopy.listingsLimit);
  const releaseBadge = releasePresentation?.copy?.sectionBadge ?? homePageCopy.sectionBadge;
  const releaseTitle = releasePresentation?.copy?.sectionTitle ?? homePageCopy.sectionTitle;
  const releaseSubtitle = releasePresentation?.copy?.sectionSubtitle ?? homePageCopy.sectionSubtitle;
  const recentListings = [...listings].sort((a, b) => b.detectedAt - a.detectedAt).slice(0, recentLimit);
  const inStockCount = listings.filter((c) => c.isAvailable === true).length;
  const soldOutCount = listings.filter((c) => c.isAvailable === false).length;
  const displayValues = { site_title: "Everfall Limited Watcher", check_interval: `${Math.round(scheduledIntervalMs / 60_000)} minutes`, last_checked_at: websiteTime(lastCheckedAt, site.monitoring), last_verified_at: websiteTime(lastVerifiedSuccessAt, site.monitoring), total_count: listings.length, in_stock_count: archiveFallback || listingsFailed || !hasListingsData ? null : inStockCount, sold_out_count: soldOutCount };
  const copy = Object.fromEntries(Object.entries(site.monitoring.copy).map(([key, value]) => [key, fillWebsiteValues(value, displayValues)])) as typeof site.monitoring.copy;

  const featureCards = (
    homePageCopy.featureCards ?? DEFAULT_SITE_PAGES_CONFIG.home.featureCards ?? []
  ).filter((f) => f.enabled !== false);

  const showHero = homePageCopy.showHero !== false;
  const showTelemetry = homePageCopy.showTelemetry !== false;
  const showListings = homePageCopy.showListingsSection !== false;
  const showFeatures = homePageCopy.showFeaturesSection !== false;
  const showSlashCommands = homePageCopy.showSlashCommands !== false;
  const heroActions = nativePresentation?.hero?.actionOrder === "features-first"
    ? ["features", "install"] as const : ["install", "features"] as const;
  const monitoringOnline = monitorHealth.state === "verification_successful";
  const monitoringUnavailable = monitorHealth.state === "data_stale" || monitorHealth.state === "verification_blocked";


  const scrollCarousel = (direction: "left" | "right") => {
    if (!carouselRef.current) return;
    carouselRef.current.scrollBy({
      left: direction === "left" ? -320 : 320,
      behavior: "smooth",
    });
  };

  const layout = nativePresentation?.sections;
  const order = resolveHomeSectionOrder(homePageCopy, layout).filter(key => !isNativeHomeSectionHidden(layout, key));
  const monitoringSnapshot: MonitoringSnapshot = {
    state: isStatusFetching && !lastCheckedAt ? "loading" : monitorHealth.state,
    intervalMs: scheduledIntervalMs,
    lastCheckedAt,
    lastSuccessAt: lastVerifiedSuccessAt,
    pending: historyPending,
    refreshing: isStatusFetching,
  };
  const instances = nativePresentation?.monitoring?.instances;
  const showScheduled = homePageCopy.showScheduledCheck !== false;
  const visibleAt = (placement: MonitoringPlacement) =>
    showTelemetry && order.includes("telemetry") &&
    hasMonitoringAt(instances, placement, showScheduled, telemetrySettings.showStatus);
  const statusRetryPlacement = monitoringPlacements.find(visibleAt);
  const renderTelemetryGrid = (withTopBorder: boolean, placement: MonitoringPlacement = "telemetry") => (
    <div className={cn("mx-auto w-full max-w-xl", withTopBorder && "mt-10 border-t border-border pt-6")}>
      <MonitoringCardLayout settings={telemetrySettings} snapshot={monitoringSnapshot}
        instances={instances} placement={placement} showScheduled={showScheduled}
        canvasPropsFor={previewMode && canvasSelection ? card => {
          const marker = "home-monitoring:" + card.id;
          return {
            "data-ef-native-selection": marker,
            tabIndex: 0,
            onClick: event => {
              if (!event.defaultPrevented && event.button === 0) canvasSelection(marker);
            },
            onKeyDown: event => {
              if (event.target === event.currentTarget && !event.defaultPrevented &&
                  (event.key === "Enter" || event.key === " ") && canvasSelection(marker)) event.preventDefault();
            },
          };
        } : undefined}
        scheduledLabel={nativePresentation?.monitoring?.scheduledLabel ?? homePageCopy.scheduledCheckLabel ?? "Scheduled Store Check"} />
      {placement === statusRetryPlacement && statusFailed && onRetryStatus && (
        <div className="mt-3 flex justify-center">
          <Button type="button" variant="outline" size="sm" disabled={isStatusFetching} onClick={onRetryStatus}>
            {isStatusFetching ? "Retrying status." : "Retry monitoring status"}
          </Button>
        </div>
      )}
    </div>
  );

  // Pair hero + telemetry seamlessly when telemetry immediately follows hero in sectionOrder
  const heroIdx = order.indexOf("hero");
  const telemetryIdx = order.indexOf("telemetry");
  // An untouched migration keeps old layout and empty wrappers, even when a
  // legacy section order omitted the hero. Authored layouts may relocate cards.
  const legacyTelemetryTopology = !layout && instances === undefined;
  const combineHeroAndTelemetry = showHero && telemetryIdx === heroIdx + 1 &&
    (legacyTelemetryTopology ? showTelemetry : heroIdx >= 0 && visibleAt("telemetry"));
  const placedCards = (placement: MonitoringPlacement) => visibleAt(placement) ? (
    <section key={placement} data-home-monitoring={placement}
      className="w-full overflow-x-clip border-b border-border bg-zinc-950/70">
      <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
        {renderTelemetryGrid(false, placement)}
      </div>
    </section>
  ) : null;

  const selectHomeMarker = (marker: string) =>
    previewMode && canvasSelection
      ? {
          "data-ef-native-selection": marker,
          onClick: (event: React.MouseEvent) => {
            if (!event.defaultPrevented && event.button === 0 && canvasSelection(marker)) event.stopPropagation();
          },
        }
      : undefined;

  const cardStyle = releasePresentation?.cardStyle;
  const mobileStacked = cardStyle?.mobileLayout === "stack" || cardStyle?.mobileLayout === "2col";
  const desktopColsCls =
    cardStyle?.gridColumns === 2 ? "md:grid-cols-2"
      : cardStyle?.gridColumns === 4 ? "md:grid-cols-4"
      : "md:grid-cols-3";
  const gridGapCls =
    cardStyle?.gridGap === "tight" ? "md:gap-4"
      : cardStyle?.gridGap === "roomy" ? "md:gap-8"
      : "md:gap-6";

  return (
    <>
      {order.map((sectionKey) => {
        if (sectionKey.startsWith("extra:")) return <PublicExtraSections key={sectionKey} sections={(homePageCopy.extraSections || []).filter(item => `extra:${item.id}` === sectionKey)} previewMode={previewMode} />;
        if (sectionKey === "hero") {
          if (!showHero) return null;
          return (
            <section
              key="hero"
              {...selectHomeMarker("home-hero")}
              className="relative w-full overflow-hidden overflow-x-clip border-b border-border bg-background"
            >
              <HeroBackdrop config={displayHeroConfig} />

              <div
                className={cn(
                  "relative mx-auto max-w-4xl px-4 sm:px-6 lg:px-8",
                  heroSpacing.heroPadding,
                  heroAlignment.container
                )}
              >
                {homePageCopy.showHeroBadge !== false && Boolean(homePageCopy.badgeText) && <div
                  className={cn(
                    "mb-4 flex",
                    heroAlignmentValue === "left" ? "justify-start" : "justify-center"
                  )}
                >
                  <span data-ef-native-selection={selectHeroBadge ? "home-hero-badge" : undefined}
                    tabIndex={selectHeroBadge ? 0 : undefined}
                    aria-label={selectHeroBadge ? "Select Home hero badge appearance" : undefined}
                    role={selectHeroBadge ? "button" : undefined}
                    onClick={selectHeroBadge ? event => {
                      if (!event.defaultPrevented && event.button === 0 && selectHeroBadge("home-hero-badge")) event.stopPropagation();
                    } : undefined}
                    onKeyDown={selectHeroBadge ? event => {
                      if (!event.defaultPrevented && (event.key === "Enter" || event.key === " ") &&
                          selectHeroBadge("home-hero-badge")) event.preventDefault();
                    } : undefined}
                    className={cn("inline-flex max-w-full items-center gap-2 rounded-full border border-border px-3.5 py-1 text-xs font-medium", heroBadgeStyle === "solid" ? "bg-zinc-200 text-zinc-950" : heroBadgeStyle === "outline" ? "bg-transparent text-zinc-300" : "bg-card/80 text-zinc-300")}><SiteIcon name={homePageCopy.heroBadgeIcon || "none"} className="h-3.5 w-3.5 shrink-0" />
                    {heroBadgeText}
                  </span>
                </div>}

                <AnimatedHero
                  config={displayHeroConfig}
                  alignment={nativePresentation?.hero?.alignment}
                  previewIndex={previewHeroSelection}
                  replayNonce={previewReplayNonce}
                />

                <div className={cn("mt-8 flex flex-wrap items-center gap-3", heroAlignment.ctaRow)}>
                  {heroActions.map(action => {
                    const installLabel = homePageCopy.primaryCtaLabel ?? "Add to Discord";
                    if (action === "install") {
                      if (!installLabel) return null;
                      return previewMode ? (
                        <span key={action} className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-lg">
                          <Plus className="h-4 w-4" />
                          {installLabel}
                        </span>
                      ) : (
                        <a key={action}
                          href={botInstallUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-6 py-3 text-sm font-semibold text-primary-foreground shadow-lg transition-all duration-150 hover:bg-zinc-200 hover:shadow-white/10"
                        >
                          <Plus className="h-4 w-4" />
                          {installLabel}
                        </a>
                      );
                    }
                    if (homePageCopy.featuresCtaLabel === "") return null;
                    return previewMode ? (
                      <span key={action} className="inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-secondary px-5 py-3 text-sm font-semibold text-zinc-100">
                        {homePageCopy.featuresCtaLabel}
                        <ArrowRight className="h-4 w-4" />
                      </span>
                    ) : (
                        <Link key={action}
                          to={(homePageCopy.secondaryCtaUrl || "/features") as any}
                          className="inline-flex items-center justify-center gap-2 rounded-lg border border-border bg-secondary px-5 py-3 text-sm font-semibold text-zinc-100 transition hover:bg-zinc-800 hover:text-white"
                        >
                          {homePageCopy.featuresCtaLabel}
                          <ArrowRight className="h-4 w-4" />
                        </Link>
                    );
                  })}
                </div>

                {combineHeroAndTelemetry && renderTelemetryGrid(true)}
              </div>
            </section>
          );
        }

        if (sectionKey === "telemetry") {
          if (!(legacyTelemetryTopology ? showTelemetry : visibleAt("telemetry")) || combineHeroAndTelemetry) return null;
          return (
            <section
              key="telemetry"
              className="w-full overflow-x-clip border-b border-border bg-zinc-950/70"
            >
              <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
                {renderTelemetryGrid(false)}
              </div>
            </section>
          );
        }

        if (sectionKey === "community") {
          if (homePageCopy.showCommunity === false || !joinUrl) return null;
          const copy = { ...DEFAULT_SITE_PAGES_CONFIG.home.sectionText, ...homePageCopy.sectionText };
          const sectionNode = <HomeCommunitySection key="community" invite={joinUrl} title={copy["community-title"]}
            description={copy["community-description"]} buttonLabel={copy["community-button"]} previewMode={previewMode} />;
          return previewMode && canvasSelection ? (
            <div key="community" {...selectHomeMarker("home-community-section")}>{sectionNode}</div>
          ) : sectionNode;
        }

        if (sectionKey === "listings") {
          const before = placedCards("beforeListings");
          const after = placedCards("afterListings");
          if (!showListings || releasePresentation?.hideSection) {
            return <Fragment key="listings">{before}{after}</Fragment>;
          }
          return (
            <Fragment key="listings">
            {before}
            <section
              key="listings"
              {...selectHomeMarker("home-listings-section")}
              className={cn("mx-auto w-full min-w-0 max-w-7xl overflow-x-clip px-4 sm:px-6 lg:px-8", spacing.sectionPadding)}
            >
              <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  {releasePresentation?.copy?.sectionBadge !== "" && <p className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                    {releaseBadge}
                  </p>}
                  {releasePresentation?.copy?.sectionTitle !== "" && <h2 data-ef-native-selection={selectReleaseHeading ? "home-release-heading" : undefined}
                    tabIndex={selectReleaseHeading ? 0 : undefined}
                    onClick={selectReleaseHeading ? event => {
                      if (!event.defaultPrevented && event.button === 0 && selectReleaseHeading("home-release-heading")) event.stopPropagation();
                    } : undefined}
                    onKeyDown={selectReleaseHeading ? event => {
                      if (!event.defaultPrevented && (event.key === "Enter" || event.key === " ") &&
                          selectReleaseHeading("home-release-heading")) event.preventDefault();
                    } : undefined}
                    className="mt-1 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                    {releaseTitle}
                  </h2>}
                  {releasePresentation?.copy?.sectionSubtitle !== "" && <p className="mt-1.5 text-sm text-muted-foreground">
                    {releaseSubtitle}
                  </p>}
                  <div className="mt-3 flex flex-wrap items-center gap-2.5">
                    <span className="inline-flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1 text-xs font-medium text-zinc-300 tabular-nums">
                      {(isFetching || isStatusFetching) && hasListingsData ? (
                        <Loader2 className="h-3 w-3 animate-spin text-zinc-400" />
                      ) : null}
                      {site.monitoring.showLastCheck && (lastCheckedAt ? copy.lastCheck.replace("{last_checked_at}", websiteTime(lastCheckedAt, site.monitoring)) : copy.noCheck)}
                    </span>
                    {!archiveFallback && site.monitoring.showBot && <BotHealthBadge status={botStatus} online={copy.botOnline} offline={copy.botOffline} />}
                  </div>
                </div>

                {!cardStyle?.hideViewHistory && (
                  <div className="flex flex-wrap items-center gap-2">
                    {previewMode ? (
                      <Button variant="outline" size="sm" type="button">
                        <History className="h-4 w-4" />
                        {copy.viewHistory}
                      </Button>
                    ) : isAuthenticated ? (
                      <Button variant="outline" size="sm" asChild>
                        <Link to="/history">
                          <History className="h-4 w-4" />
                          {copy.viewHistory}
                        </Link>
                      </Button>
                    ) : (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onStartLogin?.("/history")}
                        disabled={isLoggingIn}
                      >
                        <History className="h-4 w-4" />
                        {copy.viewHistory}
                      </Button>
                    )}
                  </div>
                )}
              </div>

              {archiveFallback && onRetryListings && <SavedArchiveNotice savedAt={archiveSavedAt} fetching={isFetching} onRetry={onRetryListings} />}

              {listingsFailed && !archiveFallback && (
                <Card className="mt-6 flex flex-wrap items-center justify-between gap-3 p-4" role="status">
                  <p className="text-sm text-muted-foreground">
                    {hasListingsData ? "Couldn’t refresh the archive. Showing the last loaded vehicles." : "Couldn’t load vehicles."}
                  </p>
                  <Button variant="outline" size="sm" disabled={isFetching} onClick={onRetryListings}>
                    {isFetching ? "Retrying…" : "Retry"}
                  </Button>
                </Card>
              )}

              {releasePresentation?.hideCards ? null : isLoading ? (
                <div className={cn("mt-8 grid gap-6", desktopColsCls, gridGapCls)} aria-busy="true" aria-label="Loading vehicles">
                  {[0, 1, 2].map((skeleton) => (
                    <Skeleton key={skeleton} className="h-[420px] w-full rounded-xl" />
                  ))}
                </div>
              ) : listingsFailed && !hasListingsData ? null : recentListings.length === 0 ? (
                <Card className={cn("mt-8 p-10 text-center", surfaceCls)}>
                  <p className="text-sm font-semibold text-white">
                    {releasePresentation?.copy?.archiveEmptyTitle ?? homePageCopy.archiveEmptyTitle}
                  </p>
                  <p className="mt-1.5 text-sm text-muted-foreground">
                    {releasePresentation?.copy?.archiveEmptyDescription ?? homePageCopy.archiveEmptyDescription}
                  </p>
                </Card>
              ) : (
                <>
                  {recentListings.length > 1 && !mobileStacked && (
                    <div className="mt-6 flex items-center justify-between md:hidden">
                      <span className="text-xs text-muted-foreground">
                        Swipe to browse ({recentListings.length})
                      </span>
                      <div className="flex items-center gap-1.5">
                        <Button type="button" variant="outline" size="icon" aria-label="Scroll left" onClick={() => scrollCarousel("left")}>
                          <ChevronLeft className="h-4 w-4" />
                        </Button>
                        <Button type="button" variant="outline" size="icon" aria-label="Scroll right" onClick={() => scrollCarousel("right")}>
                          <ChevronRight className="h-4 w-4" />
                        </Button>
                      </div>
                    </div>
                  )}
                  <div
                    ref={carouselRef}
                    className={cn(
                      mobileStacked
                        ? cn("mt-4 grid w-full min-w-0", cardStyle?.mobileLayout === "2col" ? "grid-cols-2 gap-3" : "grid-cols-1 gap-4", "md:mt-8", desktopColsCls, gridGapCls)
                        : cn("thin-scrollbar mt-4 flex w-full min-w-0 snap-x snap-mandatory gap-4 overflow-x-auto overscroll-x-contain pb-3 md:mt-8 md:grid md:snap-none md:overflow-visible md:pb-0", desktopColsCls, gridGapCls)
                    )}
                  >
                    {recentListings.map((car) => (
                      <div key={car.id} className={mobileStacked ? "min-w-0 w-full" : "w-[82vw] max-w-[340px] min-w-0 shrink-0 snap-start md:w-auto md:max-w-none"}>
                        <VehicleCard
                          previewMode={previewMode}
                          onCanvasSelect={previewMode && canvasSelection ? canvasSelection : undefined}
                          listing={car}
                          releaseFields={releasePresentation?.cardFields}
                          releaseSlots={releasePresentation?.cardSlots}
                          releaseStyle={releasePresentation?.cardStyle}
                          isRefreshing={false}
                          onInspect={previewMode ? undefined : onInspectListing}
                          editImagesHref={
                            !previewMode && isAdmin
                              ? "/admin/images?listingId=" + encodeURIComponent(car.id)
                              : undefined
                          }
                          editMetadataHref={
                            !previewMode && isAdmin
                              ? "/admin/metadata?listingId=" + encodeURIComponent(car.id)
                              : undefined
                          }
                        />
                      </div>
                    ))}
                  </div>
                </>
              )}
            </section>
            {after}
            </Fragment>
          );
        }

        if (sectionKey === "features") {
          if (!showFeatures || featureCards.length === 0) return null;
          return (
            <section key="features" {...selectHomeMarker("home-features-section")} className="w-full overflow-x-clip border-t border-border bg-zinc-950/70">
              <div className={cn("mx-auto max-w-7xl px-4 sm:px-6 lg:px-8", spacing.sectionPadding)}>
                <div
                  className={cn(
                    "grid gap-6",
                    homePageCopy.featureColumns === 2 ? "md:grid-cols-2" : "md:grid-cols-3"
                  )}
                >
                  {featureCards.map((feature, idx) => (
                    <Card
                      key={feature.id || `${feature.title}-${idx}`}
                      className={cn(
                        "flex flex-col p-6 transition-all duration-200 hover:border-zinc-700 hover:bg-card/90 hover:shadow-lg",
                        surfaceCls
                      )}
                    >
                      <div className="flex h-11 w-11 items-center justify-center rounded-lg border border-border bg-zinc-950">
                        <SiteIcon
                          name={feature.icon}
                          fallback={idx === 0 ? "bell" : idx === 1 ? "images" : "users"}
                          className="h-5 w-5 text-white"
                          strokeWidth={1.75}
                        />
                      </div>
                      <h3 className="mt-4 text-lg font-semibold text-white">{feature.title}</h3>
                      <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                        {feature.description}
                      </p>
                    </Card>
                  ))}
                </div>
              </div>
            </section>
          );
        }

        if (sectionKey === "slash_commands") {
          if (!showSlashCommands) return null;
          return (
            <section
              key="slash_commands"
              {...selectHomeMarker("home-commands-section")}
              className={cn("mx-auto w-full min-w-0 max-w-7xl overflow-x-clip px-4 sm:px-6 lg:px-8", spacing.sectionPadding)}
            >
              <SlashCommandsSection variant="compact" />
            </section>
          );
        }

        return null;
      })}
      {!order.includes("listings") && placedCards("beforeListings")}
      {!order.includes("listings") && placedCards("afterListings")}
      {placedCards("end")}
    </>
  );
}
