import { useSitePresentation } from "@/lib/useSiteContent";
import { HISTORY_BROWSE_CARD_TEMPLATE, resolveHistoryNativePresentation } from "../../../shared/historyNativePresentation";
import { useCallback, useEffect, useState, type ComponentProps } from "react";
import { projectStudioFeatureListings } from "../../../shared/studioFeaturePreviewData";
import { normalizeHistorySearch } from "../../../shared/historySearch";
import { nativeCanvasHit } from "@/components/common/nativeCanvasHit";
import type { AudienceRole } from "../../../shared/pageGraph";
import { useQuery } from "@tanstack/react-query";
import {
  Link,
  Outlet,
  useNavigate,
  useParams,
  useSearch,
} from "@tanstack/react-router";
import { AlertCircle, ArrowLeft, Search } from "lucide-react";
import {
  apiFetch,
  ApiError,
  HistoryResponse,
  ListingItem,
  PublicHistoryDetailResponse,
} from "@/lib/api";
import { useSession } from "@/features/auth/useAuthActions";
import { AppShell, HistorySignInGate, WorkspacePageBody } from "@/components/layout/AppShell";
import { PublicLayout } from "@/components/layout/PublicLayout";
import { VehicleCard } from "@/components/listings/VehicleCard";
import { VehicleDetailCard } from "@/components/listings/VehicleDetailCard";
import { SavedArchiveNotice } from "@/components/listings/SavedArchiveNotice";
import { homeListingsQuery } from "@/lib/homeListings";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

type HistoryFilters = ReturnType<typeof normalizeHistorySearch>;
type HistoryPresentation = ReturnType<typeof resolveHistoryNativePresentation>;
type ReadOnlyShell = ComponentProps<typeof PublicLayout>["readOnlyPreview"];
type HistoryStudioSelection = { selectedNodeId?: string | null; canSelect(id: string): boolean; onSelectNode(id: string): void };
const historySelectionAttr = "data-native-history-node";

function historyMark(selection: HistoryStudioSelection | undefined, id: string) {
  return selection?.canSelect(id) ? {
    [historySelectionAttr]: id, tabIndex: 0,
    style: selection.selectedNodeId === id ? { outline: "2px solid var(--ring)", outlineOffset: "2px" } : undefined,
  } : {};
}

export function HistoryPage() {
  const navigate = useNavigate();
  const params = useParams({ strict: false }) as { packageId?: string };
  const activePackageId = params.packageId?.trim() || "";
  const filters = useSearch({ from: "/history" });
  const onNavigate = useCallback((id: string, search: HistoryFilters, replace?: boolean) => {
    if (id) void navigate({ to: "/history/$packageId", params: { packageId: id }, search, replace });
    else void navigate({ to: "/history", search, replace });
  }, [navigate]);
  return <HistorySurface activePackageId={activePackageId} showDetail={Boolean(activePackageId)} filters={filters} onNavigate={onNavigate} />;
}

export function HistoryStudioReference({ audience, packageId, isDetail, historyPresentation, readOnlyShell, publicOrigin, selection }: {
  audience: AudienceRole;
  packageId?: string;
  isDetail?: boolean;
  historyPresentation: HistoryPresentation;
  readOnlyShell?: ReadOnlyShell;
  publicOrigin?: string;
  selection?: HistoryStudioSelection;
}) {
  return <HistoryStudioSession key={(isDetail ? "detail:" : "browse:") + (packageId ?? "")}
    {...{ audience, packageId, isDetail, historyPresentation, readOnlyShell, publicOrigin, selection }} />;
}

function HistoryStudioSession({ audience, packageId, isDetail, historyPresentation, readOnlyShell, publicOrigin, selection }: {
  audience: AudienceRole;
  packageId?: string;
  isDetail?: boolean;
  historyPresentation: HistoryPresentation;
  readOnlyShell?: ReadOnlyShell;
  publicOrigin?: string;
  selection?: HistoryStudioSelection;
}) {
  const [view, setView] = useState(() => ({
    id: packageId?.trim() || "", detail: Boolean(isDetail || packageId), filters: normalizeHistorySearch({}),
  }));
  const onNavigate = useCallback((id: string, filters: HistoryFilters) => setView({ id, detail: Boolean(id), filters: normalizeHistorySearch(filters) }), []);
  const surface = <HistorySurface activePackageId={view.id} showDetail={view.detail} filters={view.filters} onNavigate={onNavigate}
    studio={{ audience, historyPresentation, readOnlyShell: readOnlyShell ?? {}, publicOrigin, selection }} />;
  if (!selection) return surface;
  const select = (target: EventTarget | null, scope: HTMLDivElement, keyboard: boolean) => {
    const id = nativeCanvasHit(target, scope, historySelectionAttr, keyboard);
    if (!id || !selection.canSelect(id)) return false;
    selection.onSelectNode(id);
    return true;
  };
  return <div className="contents"
    onClickCapture={event => { if (select(event.target, event.currentTarget, false)) { event.preventDefault(); event.stopPropagation(); } }}
    onKeyDownCapture={event => { if ((event.key === "Enter" || event.key === " ") && select(event.target, event.currentTarget, true)) {
      event.preventDefault(); event.stopPropagation();
    } }}>
    {surface}
  </div>;
}

function HistorySurface({ activePackageId, showDetail, filters, onNavigate, studio }: {
  activePackageId: string;
  showDetail: boolean;
  filters: HistoryFilters;
  onNavigate: (id: string, search: HistoryFilters, replace?: boolean) => void;
  studio?: { audience: AudienceRole; historyPresentation: HistoryPresentation; readOnlyShell: NonNullable<ReadOnlyShell>; publicOrigin?: string; selection?: HistoryStudioSelection };
}) {
  const { site: siteCopy, presentation } = useSitePresentation();
  const history = studio?.historyPresentation ?? resolveHistoryNativePresentation(presentation?.source, presentation?.graph);
  const { browse, detail } = history;
  const mark = (id: string) => historyMark(studio?.selection, id);
  const archiveGridGap = browse("history-collection", "historyGridGap");
  const archiveGridClass = `grid @2xl/main:grid-cols-2 @5xl/main:grid-cols-3 ${archiveGridGap === "tight" ? "gap-4" : archiveGridGap === "roomy" ? "gap-8" : "gap-6"}`;
  const detailBackLabel = detail("history-detail-back","label");
  const archiveCopy = (isDetail: boolean) => {
    const get = isDetail ? detail : browse;
    const id = isDetail ? "history-detail-archive-notice" : "history-archive-notice";
    return { title: get(id,"sectionTitle"), message: get(id,"sectionSubtitle"), retryLabel: get(id + "-retry","label") };
  };
  const { data: session, isLoading: isSessionLoading } = useSession();
  const { q: search, status, page } = filters;
  const [searchInput, setSearchInput] = useState(search);
  useEffect(() => setSearchInput(search), [search]);
  useEffect(() => {
    if (searchInput === search) return;
    const timer = window.setTimeout(
      () => onNavigate(activePackageId, { ...filters, q: searchInput, page: 1 }, true),
      350,
    );
    return () => window.clearTimeout(timer);
  }, [searchInput, search, status, page, activePackageId, onNavigate]);

  const isAuthenticated = Boolean(session?.user) && (!studio || studio.audience !== "anonymous");
  const sessionLoading = (!studio || studio.audience !== "anonymous") && isSessionLoading;
  const Workspace = studio ? WorkspacePageBody : AppShell;
  const isAdmin = !studio && Boolean(session?.user?.isAdmin);

  const queryParams = new URLSearchParams({
    q: search,
    status,
    page: String(page),
    pageSize: "12",
  });

  const { data, isLoading, isFetching, isError, error, refetch } = useQuery({
    queryKey: studio ? ["studio-history", isAuthenticated ? session?.user?.id : "anonymous", search, status, page] : ["history", session?.user?.id, search, status, page],
    queryFn: ({ signal }) =>
      apiFetch<HistoryResponse>(`/api/history?${queryParams.toString()}`, { signal }),
    enabled: isAuthenticated && !showDetail,
    refetchInterval: query => query.state.data?.archiveFallback ? 60_000 : false,
  });
  const guestArchive = useQuery({
    ...homeListingsQuery,
    enabled: Boolean(session?.archiveFallback && !isAuthenticated && !showDetail),
    refetchOnMount: "always",
  });

  const canonicalOrigin = studio?.publicOrigin || presentation?.publicOrigin || session?.publicOrigin;
  const projectListings = (listings: ListingItem[], trustedOrigin = canonicalOrigin) => studio ? projectStudioFeatureListings(listings, trustedOrigin) : listings;
  const items = studio && !isAuthenticated ? [] : projectListings(data?.items || []);
  const counts = data?.counts || { all: 0, inStock: 0, soldOut: 0 };

  const detailQuery = useQuery({
    queryKey: studio ? ["studio-history-detail", isAuthenticated ? session?.user?.id : "anonymous", activePackageId] : ["public-history-detail", activePackageId],
    queryFn: ({ signal }) =>
      apiFetch<PublicHistoryDetailResponse>(
        `/api/public/history/${encodeURIComponent(activePackageId)}`,
        studio && !isAuthenticated ? { signal, credentials: "omit", cache: "no-store" } : { signal },
      ),
    enabled: Boolean(activePackageId) && (!studio || !sessionLoading),
    retry: false,
    refetchInterval: query => query.state.data?.archiveFallback ? 60_000 : false,
  });

  const openInspect = (listing: ListingItem) => onNavigate(listing.id, filters);
  const closeInspect = () => onNavigate("", filters);

  // Expanded individual historical listing view (/history/{packageId})
  if (showDetail) {
    const rawListing = detailQuery.data?.listing;
    const receivedListing = rawListing && projectListings([rawListing], detailQuery.data?.publicOrigin || canonicalOrigin)[0];
    const detailError = detailQuery.error as ApiError | Error | null;
    const isInvalidOrMissing =
      !activePackageId || detailError instanceof ApiError &&
      (detailError.status === 400 || detailError.status === 404);

    // A browse row is not authoritative for the detail route. Only a verified
    // matching response may render, and a later 404 must win over cached data.
    const inspectedListing = !isInvalidOrMissing && receivedListing?.id === activePackageId &&
      (!detailQuery.isError || detailQuery.data?.archiveFallback) ? receivedListing : null;
    const stateId = isInvalidOrMissing ? "history-detail-missing" : "history-detail-unavailable";
    const detailContent =
      detailQuery.isLoading && !inspectedListing ? (
        <div className="space-y-4">
          <div className="flex items-center gap-3">
            <Skeleton className="h-9 w-56 rounded-lg" />
          </div>
          <Skeleton className="h-[560px] w-full rounded-xl" />
        </div>
      ) : inspectedListing ? (
        <>
          {detailQuery.data?.archiveFallback && <SavedArchiveNotice {...archiveCopy(true)} savedAt={detailQuery.data.archiveSavedAt} fetching={detailQuery.isFetching} onRetry={() => void detailQuery.refetch()} />}
          <VehicleDetailCard listing={inspectedListing} onClose={closeInspect} closeLabel={detailBackLabel}
            isAdmin={isAdmin} readOnly={Boolean(studio)} showMemberPrice={!studio || isAuthenticated} historyPresentation={history} studioSelectionAttrs={studio?.selection ? mark : undefined} />
        </>
      ) : (
        <div className="space-y-4">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={closeInspect}
          >
            <ArrowLeft className="h-4 w-4" />
            {detailBackLabel ?? "Back to Limited Drop History"}
          </Button>
          <Card {...mark(stateId)} className="mx-auto max-w-2xl p-8 text-center">
            <AlertCircle className="mx-auto mb-3 h-10 w-10 text-red-400" />
            <h2 className="text-lg font-bold text-white">
              {!activePackageId || detailError instanceof ApiError && detailError.status === 400
                ? "Invalid Package ID"
                : detail(stateId,"sectionTitle") ?? (isInvalidOrMissing ? "Historical Listing Not Found" : "Couldn’t load vehicle history")}
            </h2>
            <p className="mt-2 text-sm text-muted-foreground">
              {detail(stateId,"sectionSubtitle") ?? (detailError?.message ||
                (activePackageId ? `We couldn’t find vehicle #${activePackageId} in the archive.` : "Historical Listing Not Found"))}
            </p>
            <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
              {studio ? <Button onClick={closeInspect}>{detail(stateId + "-return","label") ?? "Return to Drop History"}</Button> : <Button asChild>
                <Link to="/history" search={filters}>
                  {detail(stateId + "-return","label") ?? "Return to Drop History"}
                </Link>
              </Button>}
              {!isInvalidOrMissing && (
                <Button
                  variant="outline"
                  disabled={detailQuery.isFetching}
                  onClick={() => void detailQuery.refetch()}
                >
                  {detail(stateId + "-retry","label") ?? "Retry"}
                </Button>
              )}
              {!isAuthenticated && (
                <Button variant="ghost" asChild>
                  <Link to="/">{detail(stateId + "-home","label") ?? "Return Home"}</Link>
                </Button>
              )}
            </div>
          </Card>
        </div>
      );

    if (sessionLoading) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-background text-muted-foreground">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
          {!studio && <Outlet />}
        </div>
      );
    }

    if (isAuthenticated) {
      return (
        <Workspace
          title={siteCopy.historyHeading}
          description={siteCopy.historyDescription}
        >
          {detailContent}
          {!studio && <Outlet />}
        </Workspace>
      );
    }

    return (
      <PublicLayout readOnlyPreview={studio?.readOnlyShell}>
        <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
          <div {...mark("history-detail-guest-heading")} className="mb-6 border-b border-border pb-4">
            <h1 className="text-2xl font-bold tracking-tight text-white">
              {detail("history-detail-guest-heading","text") ?? "Limited Drop History"}
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {detail("history-detail-guest-heading","subheading") ?? "Preserved archive record for an Everfall Limited Edition vehicle drop."}
            </p>
          </div>
          {detailContent}
        </div>
        {!studio && <Outlet />}
      </PublicLayout>
    );
  }

  if (session?.archiveFallback && !isAuthenticated) {
    const archive = guestArchive.data?.archiveFallback ? guestArchive.data : null;
    return (
      <PublicLayout readOnlyPreview={studio?.readOnlyShell}>
        <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-6 lg:px-8">
          <h1 className="text-2xl font-bold">{browse("history-header","text") ?? "Limited Drop History"}</h1>
          <SavedArchiveNotice {...archiveCopy(false)} savedAt={archive?.archiveSavedAt} fetching={guestArchive.isFetching} onRetry={() => void guestArchive.refetch()} />
          {archive && (
            <div className="grid gap-6 sm:grid-cols-2">
              {projectListings(archive.listings).map(item => (
                <VehicleCard key={item.id} listing={item} releaseSlots={history.cardSlots}
                  studioSelection={mark(HISTORY_BROWSE_CARD_TEMPLATE)}
                  onInspect={openInspect} previewMode={Boolean(studio)} />
              ))}
            </div>
          )}
        </div>
      </PublicLayout>
    );
  }

  if (studio && sessionLoading) return <div className="flex min-h-screen items-center justify-center bg-background text-muted-foreground"><div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" /></div>;
  if (studio && !isAuthenticated) return <HistorySignInGate />;

  return (
    <Workspace
      title={browse("history-header","text") ?? siteCopy.historyHeading}
      description={browse("history-header","description") ?? siteCopy.historyDescription}
    >
      {data?.archiveFallback && <SavedArchiveNotice {...archiveCopy(false)} savedAt={data.archiveSavedAt} fetching={isFetching} onRetry={() => void refetch()} />}
      {/* Filters & Search */}
      <div {...mark("history-filter-bar")} className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <Tabs
          value={status}
          onValueChange={(val) => {
            onNavigate("", { ...filters, q: searchInput, status: val as typeof status, page: 1 });
          }}
        >
          <TabsList className="h-auto flex-wrap">
            <TabsTrigger value="all">{browse("history-filter-bar","allLabel") ?? "All"} ({counts.all})</TabsTrigger>
            <TabsTrigger value="in_stock" disabled={data?.archiveFallback}>
              {data?.archiveFallback ? (browse("history-filter-bar","staleInStockLabel") ?? "Live stock unavailable") : `${browse("history-filter-bar","inStockLabel") ?? "In Stock"} (${counts.inStock})`}
            </TabsTrigger>
            <TabsTrigger value="sold_out">
              {browse("history-filter-bar","soldOutLabel") ?? "Sold Out"} ({counts.soldOut})
            </TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <Input
            value={searchInput}
            onChange={(e) => {
              setSearchInput(e.target.value);
            }}
            placeholder={browse("history-filter-bar","searchPlaceholder") ?? "Search by vehicle name or ID..."}
            className="pl-9"
          />
        </div>
      </div>

      {/* Results Grid */}
      {isLoading ? (
        <div {...mark("history-collection")} data-history-results-grid="loading" className={archiveGridClass}>
          {[0, 1, 2].map((s) => (
            <Skeleton key={s} className="h-[400px] w-full rounded-xl" />
          ))}
        </div>
      ) : isError && !data ? (
        <Card {...mark("history-unavailable-copy")} className="p-8 text-center">
          <p className="text-sm text-red-400">
            {browse("history-unavailable-copy","sectionSubtitle") ?? ((error as Error)?.message || "Failed to load historical archive.")}
          </p>
          <Button
            variant="secondary"
            size="sm"
            className="mt-4"
            disabled={isFetching}
            onClick={() => void refetch()}
          >
            {browse("history-unavailable-copy-retry","label") ?? "Retry"}
          </Button>
        </Card>
      ) : items.length === 0 ? (
        <Card {...mark("history-empty-copy")} className="p-10 text-center">
          <p className="text-sm text-muted-foreground">
            {data?.archiveFallback && status === "in_stock" ? (browse("history-collection","staleInStockEmptyText") ?? "Live stock is temporarily unavailable. Select All to see saved vehicles.") : (browse("history-empty-copy","text") ?? "No vehicles match your search. Try another name or vehicle ID.")}
          </p>
        </Card>
      ) : (
        <>
          <div {...mark("history-collection")} data-history-results-grid="results" className={archiveGridClass}>
            {items.map((item) => (
              <VehicleCard
                key={item.id}
                listing={item}
                releaseSlots={history.cardSlots}
                studioSelection={mark(HISTORY_BROWSE_CARD_TEMPLATE)}
                onInspect={openInspect}
                previewMode={Boolean(studio)}
                showMemberPrice={!studio || isAuthenticated}
                editImagesHref={
                  isAdmin
                    ? `/admin/images?listingId=${encodeURIComponent(item.id)}`
                    : undefined
                }
                editMetadataHref={
                  isAdmin
                    ? `/admin/metadata?listingId=${encodeURIComponent(item.id)}`
                    : undefined
                }
              />
            ))}
          </div>

          {data && data.totalPages > 1 && (
            <div className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 text-xs text-muted-foreground">
              <span>
                Page {data.page} of {data.totalPages} ({data.total} listings)
              </span>
              <div className="flex items-center gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  disabled={data.page <= 1}
                  onClick={() =>
                    onNavigate("", { ...filters, page: Math.max(1, page - 1) })
                  }
                >
                  {browse("history-collection","previousPageLabel") ?? "Previous"}
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  disabled={data.page >= data.totalPages}
                  onClick={() =>
                    onNavigate("", { ...filters, page: page + 1 })
                  }
                >
                  {browse("history-collection","nextPageLabel") ?? "Next"}
                </Button>
              </div>
            </div>
          )}
        </>
      )}
      {!studio && <Outlet />}
    </Workspace>
  );
}
