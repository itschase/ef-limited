import { queryOptions } from "@tanstack/react-query";
import {
  apiFetch, fetchPublicHeartbeat,
  type BotStatus, type HomeListingsResponse, type MonitorHealth, type PublicListingsResponse, type SessionResponse,
} from "./api";
import { SCHEDULED_CRON_INTERVAL_MS } from "../../shared/appConfig";

type PublicHeartbeat = Awaited<ReturnType<typeof fetchPublicHeartbeat>>;

/** Keep the public Features storefront and Home monitor observers at their
 * existing cadence. Studio can override only enabled to avoid hidden reads. */
export const publicFeaturesListingsQuery = queryOptions({
  queryKey: ["public-listings"],
  queryFn: () => apiFetch<PublicListingsResponse>("/api/public/listings"),
  staleTime: Infinity,
  refetchOnWindowFocus: false,
  refetchOnReconnect: false,
});

export const publicStatusQuery = queryOptions({
  queryKey: ["public-status"],
  queryFn: ({ signal }) => fetchPublicHeartbeat(signal),
  staleTime: 30_000,
  refetchInterval: 45_000,
  refetchIntervalInBackground: false,
  refetchOnWindowFocus: false,
});

type HomeListingsRead = {
  data?: HomeListingsResponse;
  isPending: boolean;
  isFetching: boolean;
  isError: boolean;
  refetch?: (options: { cancelRefetch: boolean }) => unknown;
};
type HomeHeartbeatRead = { data?: PublicHeartbeat; isError: boolean; isFetching: boolean; refetch?: (options: { cancelRefetch: boolean }) => unknown };
export type PublicHomeSessionFallback = Pick<SessionResponse,
  "archiveFallback" | "botStatus" | "scheduledIntervalMs" | "monitorStatus">;

export function resolvePublicHomeReadState({ listingsQuery, heartbeatQuery, session }: {
  listingsQuery: HomeListingsRead;
  heartbeatQuery: HomeHeartbeatRead;
  session?: PublicHomeSessionFallback;
}) {
  const listingsData = listingsQuery.data;
  const { data: heartbeat } = heartbeatQuery;
  const retry = listingsQuery.refetch;
  const botStatus: BotStatus = heartbeat?.botStatus || session?.botStatus || "offline";
  const monitorHealth: MonitorHealth = heartbeatQuery.isError || (!heartbeat && session?.archiveFallback)
    ? { state: "data_stale", label: "Temporarily unavailable" }
    : heartbeat?.monitorHealth || { state: "monitoring_pending", label: "Loading status…" };

  return {
    listings: listingsData?.listings || [],
    isLoading: listingsQuery.isPending,
    isFetching: listingsQuery.isFetching,
    listingsFailed: listingsQuery.isError,
    onRetryListings: retry ? () => { void retry({ cancelRefetch: false }); } : undefined,
    statusFailed: heartbeatQuery.isError || heartbeat?.monitorHealth?.state === "data_stale",
    onRetryStatus: heartbeatQuery.refetch ? () => { void heartbeatQuery.refetch?.({ cancelRefetch: false }); } : undefined,
    archiveFallback: listingsData?.archiveFallback,
    archiveSavedAt: listingsData?.archiveSavedAt,
    isStatusFetching: heartbeatQuery.isFetching,
    hasListingsData: Boolean(listingsData),
    botStatus,
    monitorHealth,
    historyPending: heartbeat?.historyPending,
    scheduledIntervalMs: heartbeat?.scheduledIntervalMs || session?.scheduledIntervalMs || SCHEDULED_CRON_INTERVAL_MS,
    lastCheckedAt: heartbeat?.lastCheckedAt || session?.monitorStatus?.checkedAt || null,
    lastVerifiedSuccessAt: heartbeat?.lastSuccessAt || session?.monitorStatus?.lastSuccessAt || null,
  };
}

export function resolvePublicFeaturesReadState({ listingsQuery, presentationLoading = false, heartbeat }: {
  listingsQuery: { data?: PublicListingsResponse; isLoading: boolean };
  presentationLoading?: boolean;
  heartbeat?: PublicHeartbeat;
}) {
  return {
    listings: listingsQuery.data?.listings || [],
    isPreviewLoading: listingsQuery.isLoading || presentationLoading,
    monitorStatus: heartbeat?.monitorStatus || listingsQuery.data?.monitorStatus || null,
  };
}
/** Version invalidation is deliberately route-specific: Home only moves
 * forward, while Features replays a known version mismatch in either direction. */
export function shouldRefreshPublicHomeListings(
  heartbeat: Pick<PublicHeartbeat, "catalogVersion" | "historyPending"> | undefined,
  listings: Pick<HomeListingsResponse, "catalogVersion" | "archiveFallback" | "liveFallback"> | undefined,
): boolean {
  if (!heartbeat || !listings) return false;
  const next = heartbeat.catalogVersion || 0;
  const previous = listings.catalogVersion || 0;
  return next > previous ||
    Boolean(heartbeat.historyPending && !next && !listings.archiveFallback && !listings.liveFallback);
}

export function shouldRefreshPublicFeaturesListings(
  heartbeat: Pick<PublicHeartbeat, "catalogVersion"> | undefined,
  listings: Pick<PublicListingsResponse, "catalogVersion"> | undefined,
): boolean {
  if (!heartbeat || !listings) return false;
  const next = heartbeat.catalogVersion || 0;
  const previous = listings.catalogVersion || 0;
  return next > 0 && previous > 0 && next !== previous;
}

export function shouldRefreshPublicPresentation(
  heartbeat: Pick<PublicHeartbeat, "presentationVersion"> | undefined,
  presentation: { version: number } | undefined,
  route: "home" | "features",
): boolean {
  if (!presentation) return false;
  const next = heartbeat?.presentationVersion ?? 0;
  const previous = presentation.version;
  return route === "home" ? next > previous : next > 0 && previous > 0 && next !== previous;
}
