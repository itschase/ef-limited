import assert from "node:assert/strict";
import { test } from "node:test";
import { publicFeaturesListingsQuery, publicStatusQuery, resolvePublicFeaturesReadState, resolvePublicHomeReadState, shouldRefreshPublicHomeListings, shouldRefreshPublicFeaturesListings, shouldRefreshPublicPresentation } from "../../web/lib/publicPageReadState";
import type { HomeListingsResponse, PublicListingsResponse, ListingItem, MonitorStatus } from "../../web/lib/api";
import { SCHEDULED_CRON_INTERVAL_MS } from "../appConfig";

const listing: ListingItem = {
  id: "101", name: "Vehicle", description: "Native release", detectedAt: 1,
  images: [], url: "https://example.test/101", isAvailable: false,
  lastVerifiedAt: 2, soldOutAt: 3, lastHttpStatus: 200, readiness: "ready",
};
const monitor: MonitorStatus = { checkedAt: 89, lastSuccessAt: 78, listingCount: 1, authoritative: true };

test("canonical Home state keeps loading, failure, archive and recovered results distinct", () => {
  let retries = 0;
  const listingQuery = { isPending: true, isFetching: true, isError: false, refetch: () => { retries++; } };
  const waiting = resolvePublicHomeReadState({ listingsQuery: listingQuery, heartbeatQuery: { isError: false, isFetching: true } });
  assert.equal(waiting.isLoading,true);
  assert.equal(waiting.isFetching,true);
  assert.equal(waiting.hasListingsData,false);
  assert.equal(waiting.monitorHealth.state,"monitoring_pending");
  assert.equal(waiting.monitorHealth.label,"Loading status\u2026");
  assert.equal(waiting.scheduledIntervalMs,SCHEDULED_CRON_INTERVAL_MS);
  assert.deepEqual(waiting.listings,[]);

  const failure = resolvePublicHomeReadState({
    listingsQuery: { ...listingQuery,isPending:false,isFetching:false,isError:true },
    heartbeatQuery: { isError:true,isFetching:false },
  });
  assert.equal(failure.isLoading,false);
  assert.equal(failure.listingsFailed,true);
  assert.equal(failure.monitorHealth.state,"data_stale");
  assert.deepEqual(failure.listings,[]);
  failure.onRetryListings?.();
  assert.equal(retries,1);

  const archived = resolvePublicHomeReadState({
    listingsQuery: { ...listingQuery,isPending:false,data: { listings:[listing], hasMoreArchive:false, archiveFallback:true, archiveSavedAt:23 } },
    heartbeatQuery: { isError:false,isFetching:false },
    session: { archiveFallback:true, scheduledIntervalMs:90, botStatus:"online", monitorStatus:monitor },
  });
  assert.equal(archived.hasListingsData,true);
  assert.equal(archived.archiveFallback,true);
  assert.equal(archived.archiveSavedAt,23);
  assert.equal(archived.monitorHealth.state,"data_stale");
  assert.equal(archived.lastVerifiedSuccessAt,78);
  assert.equal(archived.scheduledIntervalMs,90);

  const healthy = resolvePublicHomeReadState({
    listingsQuery: { ...listingQuery,isPending:false,isFetching:false,data:{ listings:[listing], hasMoreArchive:false } },
    heartbeatQuery: { isError:false,isFetching:false,data:{ lastSuccessAt:99,lastCheckedAt:100,scheduledIntervalMs:101,botStatus:"online" } },
    session: { archiveFallback:true, scheduledIntervalMs:90, botStatus:"offline", monitorStatus:monitor },
  });
  assert.equal(healthy.listings[0],listing);
  assert.equal(healthy.listingsFailed,false);
  assert.equal(healthy.archiveFallback,undefined);
  assert.equal(healthy.lastCheckedAt,100);
  assert.equal(healthy.lastVerifiedSuccessAt,99);
  assert.equal(healthy.scheduledIntervalMs,101);
  assert.equal(healthy.botStatus,"online");
});

test("Home keeps the last loaded cards through a failed refresh without inventing an archive fallback", () => {
  const data: HomeListingsResponse = { listings:[listing], hasMoreArchive:false };
  const result = resolvePublicHomeReadState({
    listingsQuery:{ data, isPending:false, isFetching:false, isError:true },
    heartbeatQuery:{ isError:true, isFetching:false, data:{ botStatus:"online" } },
  });
  assert.equal(result.hasListingsData,true);
  assert.equal(result.isLoading,false);
  assert.equal(result.listingsFailed,true);
  assert.equal(result.archiveFallback,undefined);
  assert.deepEqual(result.listings,[listing]);
  assert.equal(result.monitorHealth.state,"data_stale");
});

test("Features has its native loading and settled-empty states with unchanged monitor precedence", () => {
  assert.deepEqual(resolvePublicFeaturesReadState({ listingsQuery:{isLoading:true} }),{
    listings:[], isPreviewLoading:true, monitorStatus:null,
  });
  assert.equal(resolvePublicFeaturesReadState({ listingsQuery:{isLoading:false}, presentationLoading:true }).isPreviewLoading,true);
  assert.deepEqual(resolvePublicFeaturesReadState({ listingsQuery:{isLoading:false} }),{
    listings:[], isPreviewLoading:false, monitorStatus:null,
  });
  const heartbeatMonitor={...monitor,checkedAt:100};
  assert.deepEqual(resolvePublicFeaturesReadState({
    listingsQuery:{ data:{ listings:[listing],monitorStatus:monitor } as PublicListingsResponse,isLoading:false },
    heartbeat:{monitorStatus:heartbeatMonitor},
  }),{listings:[listing],isPreviewLoading:false,monitorStatus:heartbeatMonitor});
  assert.deepEqual(publicFeaturesListingsQuery.queryKey,["public-listings"]);
  assert.equal(publicFeaturesListingsQuery.staleTime,Infinity);
  assert.equal(publicStatusQuery.refetchInterval,45_000);
});

test("catalog and presentation invalidation preserves each public route's different version rules", () => {
  assert.equal(shouldRefreshPublicHomeListings(undefined,{catalogVersion:4}),false);
  assert.equal(shouldRefreshPublicHomeListings({catalogVersion:8},{catalogVersion:4}),true);
  assert.equal(shouldRefreshPublicHomeListings({catalogVersion:3},{catalogVersion:4}),false);
  assert.equal(shouldRefreshPublicHomeListings({historyPending:true},{catalogVersion:4}),true);
  assert.equal(shouldRefreshPublicHomeListings({historyPending:true},{ catalogVersion:4,archiveFallback:true }),false);
  assert.equal(shouldRefreshPublicHomeListings({historyPending:true},{ catalogVersion:4,liveFallback:true }),false);
  assert.equal(shouldRefreshPublicFeaturesListings({catalogVersion:3},{catalogVersion:4}),true);
  assert.equal(shouldRefreshPublicFeaturesListings({catalogVersion:3},{ catalogVersion:0 }),false);
  assert.equal(shouldRefreshPublicFeaturesListings({catalogVersion:3},{ catalogVersion:3 }),false);
  assert.equal(shouldRefreshPublicPresentation({presentationVersion:2},{version:3},"home"),false);
  assert.equal(shouldRefreshPublicPresentation({presentationVersion:2},{version:3},"features"),true);
  assert.equal(shouldRefreshPublicPresentation({presentationVersion:1},{version:0},"home"),true);
  assert.equal(shouldRefreshPublicPresentation({presentationVersion:1},{version:0},"features"),false);
});

test("Home status and archive retries read only their own source without cancelling an in-flight read", () => {
  const calls: Array<[string, boolean]> = [];
  const state = resolvePublicHomeReadState({
    listingsQuery: { isPending: false, isFetching: false, isError: false,
      data: { listings: [listing], hasMoreArchive: false },
      refetch: ({ cancelRefetch }) => calls.push(["catalog", cancelRefetch]) },
    heartbeatQuery: { isError: true, isFetching: false,
      data: { lastCheckedAt: 100, lastSuccessAt: 90 },
      refetch: ({ cancelRefetch }) => calls.push(["status", cancelRefetch]) },
  });
  assert.equal(state.statusFailed, true);
  assert.equal(state.listingsFailed, false);
  assert.equal(state.monitorHealth.state, "data_stale");
  assert.equal(state.lastVerifiedSuccessAt, 90);
  assert.deepEqual(state.listings, [listing]);
  state.onRetryStatus?.();
  assert.deepEqual(calls, [["status", false]]);
  state.onRetryListings?.();
  assert.deepEqual(calls, [["status", false], ["catalog", false]]);
});
