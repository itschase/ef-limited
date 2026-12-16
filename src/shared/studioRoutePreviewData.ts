import { projectRecordForAudience } from "./dataBindings";
import { hasAudienceAccess, type AudienceRole, type RouteManifestEntry, type RuntimeViewState } from "./pageGraph";

type PreviewRecord = { id: string } & Record<string, unknown>;
type PreviewRoute = Pick<RouteManifestEntry, "builtInKey" | "minAudience">;
type PreviewInput = {
  route: PreviewRoute | undefined;
  audience: AudienceRole;
  state: RuntimeViewState;
  listings: readonly PreviewRecord[];
  /** Explicitly isolated samples only; never pass production records as sandbox input. */
  sandboxRecords?: readonly PreviewRecord[];
  detailId?: string;
  allowPublicReleaseCollections?: boolean;
  simulateServerContext?: boolean;
};

function projectVehicle(record: PreviewRecord, audience: AudienceRole, detail: boolean): PreviewRecord {
  const fields = projectRecordForAudience(detail ? "release_detail" : "releases", record, audience);
  const projected: PreviewRecord = { id: record.id };
  for (const [field, value] of Object.entries(fields)) {
    if (value === null || typeof value === "string" || typeof value === "number" || typeof value === "boolean") {
      projected[field] = value;
    } else if (field === "images" && Array.isArray(value)) {
      projected.images = value.filter((item): item is string => typeof item === "string");
    }
  }
  return projected;
}

export function resolveStudioRoutePreviewData(input: PreviewInput) {
  const { route, audience, state, detailId } = input;
  const kind = route?.builtInKey;
  const isServerRoute = kind === "dashboard" || kind === "server_settings";
  const isDetail = kind === "history_detail";
  const authorized = Boolean(route && hasAudienceAccess(audience, route.minAudience));
  const canSimulateServer = authorized && isServerRoute && hasAudienceAccess(audience, "manager");

  const editorialCollection = input.allowPublicReleaseCollections && (!kind || kind === "features" || kind === "about");
  const vehicleRecords = authorized && (kind === "home" || kind === "history" || isDetail || editorialCollection)
    ? (input.sandboxRecords ?? input.listings)
      .filter(record => typeof record.id === "string" && record.id.length > 0 && !("guildId" in record))
      .map(record => projectVehicle(record, audience, isDetail))
    : [];
  const detailRecord = isDetail
    ? (detailId ? vehicleRecords.find(record => record.id === detailId) : vehicleRecords[0])
    : undefined;
  const missingDetailSelection = authorized && isDetail && Boolean(detailId) && !detailRecord;
  const allowsData = authorized && (state === "default" || state === "stale");
  // Never copy real or sandbox guild identifiers into the server preview/action context.
  const serverFixture: PreviewRecord | undefined = canSimulateServer && input.simulateServerContext
    ? kind === "dashboard"
      ? { id: "studio-server-fixture", name: "Studio sample server", configured: false }
      : { id: "studio-server-fixture", guildId: "studio-fixture", name: "Studio sample server" }
    : undefined;
  const activeRecord = isServerRoute ? (kind === "server_settings" ? serverFixture : undefined) : detailRecord;
  return {
    vehicleRecords, detailRecord, canSimulateServer, missingDetailSelection,
    previewRecord: allowsData ? activeRecord : undefined,
    previewRecords: allowsData
      ? (isDetail || isServerRoute
          ? ((isDetail ? detailRecord : serverFixture) ? [(isDetail ? detailRecord : serverFixture)!] : [])
          : vehicleRecords)
      : [],
  };
}
