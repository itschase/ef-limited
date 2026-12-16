import type { RuntimeViewState } from "../../shared/pageGraph";
import type { PublicListingsResponse, SavedArchiveState } from "./api";

export type CustomReleaseCatalog = PublicListingsResponse & SavedArchiveState;
export type CustomReleaseReadState = Exclude<RuntimeViewState, "denied">;
export type CustomReleaseRead = { state: CustomReleaseReadState; retry?: () => void };

// No data from a failed read is not a real empty archive. Keep previously read
// records available during a refresh, but never present a failed snapshot as live.
export function resolveCustomReleaseReadState(query: {
  data?: CustomReleaseCatalog;
  isPending: boolean;
  isFetching: boolean;
  isError: boolean;
}): CustomReleaseReadState {
  const data = query.data;
  if (data && Array.isArray(data.listings)) {
    if (data.archiveFallback || query.isError && data.listings.length > 0) return "stale";
    if (query.isError) return "unavailable";
    return data.listings.length ? "default" : "empty";
  }
  if (query.isPending || query.isFetching) return "loading";
  return "unavailable";
}
