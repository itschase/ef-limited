import {
  deterministicDigest,
  hasAudienceAccess,
  type AudienceRole,
  type CalculatedFieldSpec,
  type ConditionPredicateSpec,
  type CuratedReleaseAnnotation,
  type DataBindingSpec,
  type FieldFormatterSpec,
  type UserCollectionSchema,
} from "./pageGraph";

export interface ProviderFieldSpec {
  key: string;
  label: string;
  type: "string" | "number" | "currency" | "date" | "boolean" | "string[]" | "object";
  many?: boolean;
  minimumAudience: AudienceRole;
  filterable?: boolean;
  sortable?: boolean;
}

export interface ProviderCapabilitySpec {
  id: DataBindingSpec["providerId"];
  label: string;
  version: number;
  fields: Record<string, ProviderFieldSpec>;
  maxPageSize: number;
}

export const PROVIDER_CAPABILITY_REGISTRY: Record<
  DataBindingSpec["providerId"],
  ProviderCapabilitySpec
> = {
  releases: {
    id: "releases",
    label: "Everfall Limited Drops Archive",
    version: 2,
    maxPageSize: 48,
    fields: {
      id: { key: "id", label: "Package ID", type: "string", minimumAudience: "anonymous", filterable: true, sortable: true },
      name: { key: "name", label: "Vehicle Name", type: "string", minimumAudience: "anonymous", filterable: true, sortable: true },
      description: { key: "description", label: "Description", type: "string", minimumAudience: "anonymous", filterable: true },
      isAvailable: { key: "isAvailable", label: "In Stock", type: "boolean", minimumAudience: "anonymous", filterable: true, sortable: true },
      detectedAt: { key: "detectedAt", label: "First Detected", type: "date", minimumAudience: "anonymous", filterable: true, sortable: true },
      lastVerifiedAt: { key: "lastVerifiedAt", label: "Last Verified", type: "date", minimumAudience: "anonymous", sortable: true },
      soldOutAt: { key: "soldOutAt", label: "Confirmed Sold Out", type: "date", minimumAudience: "anonymous", sortable: true },
      images: { key: "images", label: "Gallery Images", type: "string[]", many: true, minimumAudience: "anonymous" },
      coverUrl: { key: "coverUrl", label: "Cover Artwork", type: "string", minimumAudience: "anonymous" },
      price: { key: "price", label: "Member Price", type: "currency", minimumAudience: "member", filterable: true, sortable: true },
      priceAmount: { key: "priceAmount", label: "Member Price Amount", type: "number", minimumAudience: "member", filterable: true, sortable: true },
    },
  },
  release_detail: {
    id: "release_detail",
    label: "Single Release Record",
    version: 2,
    maxPageSize: 1,
    fields: {
      id: { key: "id", label: "Package ID", type: "string", minimumAudience: "anonymous" },
      name: { key: "name", label: "Vehicle Name", type: "string", minimumAudience: "anonymous" },
      description: { key: "description", label: "Description", type: "string", minimumAudience: "anonymous" },
      isAvailable: { key: "isAvailable", label: "In Stock", type: "boolean", minimumAudience: "anonymous" },
      detectedAt: { key: "detectedAt", label: "First Detected", type: "date", minimumAudience: "anonymous" },
      lastVerifiedAt: { key: "lastVerifiedAt", label: "Last Verified", type: "date", minimumAudience: "anonymous" },
      soldOutAt: { key: "soldOutAt", label: "Confirmed Sold Out", type: "date", minimumAudience: "anonymous" },
      images: { key: "images", label: "Gallery Images", type: "string[]", many: true, minimumAudience: "anonymous" },
      price: { key: "price", label: "Member Price", type: "currency", minimumAudience: "member" },
      priceAmount: { key: "priceAmount", label: "Member Price Amount", type: "number", minimumAudience: "member" },
    },
  },
  curated_annotations: {
    id: "curated_annotations",
    label: "Curated Owner Annotations",
    version: 1,
    maxPageSize: 50,
    fields: {
      listingId: { key: "listingId", label: "Package ID", type: "string", minimumAudience: "anonymous", filterable: true },
      editorialBadge: { key: "editorialBadge", label: "Editorial Label", type: "string", minimumAudience: "anonymous" },
      ownerNote: { key: "ownerNote", label: "Editorial Note", type: "string", minimumAudience: "anonymous" },
      attribution: { key: "attribution", label: "Attribution", type: "string", minimumAudience: "anonymous" },
      estimatedNote: { key: "estimatedNote", label: "Estimate Commentary", type: "string", minimumAudience: "member" },
    },
  },
  release_timeline: {
    id: "release_timeline",
    label: "Drop Chronology Timeline",
    version: 1,
    maxPageSize: 100,
    fields: {
      id: { key: "id", label: "Event ID", type: "string", minimumAudience: "anonymous" },
      trust: { key: "trust", label: "Provenance", type: "string", minimumAudience: "anonymous", filterable: true },
      label: { key: "label", label: "Event Label", type: "string", minimumAudience: "anonymous" },
      timestamp: { key: "timestamp", label: "Recorded Time", type: "date", minimumAudience: "anonymous", sortable: true },
    },
  },
  monitoring_status: {
    id: "monitoring_status",
    label: "Store Monitoring Health",
    version: 1,
    maxPageSize: 1,
    fields: {
      state: { key: "state", label: "Monitor State", type: "string", minimumAudience: "anonymous" },
      lastCheckedAt: { key: "lastCheckedAt", label: "Last Check", type: "date", minimumAudience: "anonymous" },
      lastSuccessAt: { key: "lastSuccessAt", label: "Last Verified", type: "date", minimumAudience: "anonymous" },
      scheduledIntervalMs: { key: "scheduledIntervalMs", label: "Check Interval", type: "number", minimumAudience: "anonymous" },
      botStatus: { key: "botStatus", label: "Bot Status", type: "string", minimumAudience: "anonymous" },
    },
  },
  changelog: {
    id: "changelog",
    label: "Member Changelog Releases",
    version: 1,
    maxPageSize: 50,
    fields: {
      version: { key: "version", label: "Version", type: "string", minimumAudience: "member", filterable: true, sortable: true },
      date: { key: "date", label: "Release Date", type: "string", minimumAudience: "member", sortable: true },
      title: { key: "title", label: "Release Title", type: "string", minimumAudience: "member" },
      sections: { key: "sections", label: "Release Sections", type: "object", many: true, minimumAudience: "member" },
    },
  },
  features_examples: {
    id: "features_examples",
    label: "Illustrative Discord Examples",
    version: 1,
    maxPageSize: 10,
    fields: {
      id: { key: "id", label: "Example ID", type: "string", minimumAudience: "anonymous" },
      title: { key: "title", label: "Title", type: "string", minimumAudience: "anonymous" },
      provenance: { key: "provenance", label: "Fixture Provenance", type: "string", minimumAudience: "anonymous" },
    },
  },
  server_summary: {
    id: "server_summary",
    label: "Managed Discord Servers",
    version: 1,
    maxPageSize: 50,
    fields: {
      id: { key: "id", label: "Guild ID", type: "string", minimumAudience: "manager", filterable: true },
      name: { key: "name", label: "Server Name", type: "string", minimumAudience: "manager", sortable: true },
      configured: { key: "configured", label: "Configured", type: "boolean", minimumAudience: "manager", filterable: true },
    },
  },
  server_settings: {
    id: "server_settings",
    label: "Scoped Server Alert Configuration",
    version: 1,
    maxPageSize: 1,
    fields: {
      guildId: { key: "guildId", label: "Authorized Guild ID", type: "string", minimumAudience: "manager" },
      channelId: { key: "channelId", label: "Alert Channel", type: "string", minimumAudience: "manager" },
      roleIds: { key: "roleIds", label: "Mention Roles", type: "string[]", many: true, minimumAudience: "manager" },
      reminderDelayMinutes: { key: "reminderDelayMinutes", label: "Reminder Delay", type: "number", minimumAudience: "manager" },
    },
  },
  user_collection: {
    id: "user_collection",
    label: "Owner Custom Collection",
    version: 1,
    maxPageSize: 100,
    fields: {},
  },
};

export function projectRecordForAudience<T extends Record<string, unknown>>(
  providerId: DataBindingSpec["providerId"],
  record: T,
  audience: AudienceRole,
): Partial<T> {
  const provider = PROVIDER_CAPABILITY_REGISTRY[providerId];
  if (!provider) return {};
  const projected: Record<string, unknown> = {};
  for (const [key, val] of Object.entries(record)) {
    const spec = provider.fields[key];
    if (!spec) continue;
    if (!hasAudienceAccess(audience, spec.minimumAudience)) continue;
    projected[key] = val;
  }
  return projected as Partial<T>;
}

export function isQueryPermittedForAudience(
  binding: Pick<DataBindingSpec, "providerId" | "sortKey" | "filters" | "fieldPath" | "requiredAudience">,
  audience: AudienceRole,
): { allowed: boolean; reason?: string } {
  const provider = PROVIDER_CAPABILITY_REGISTRY[binding.providerId];
  if (!provider) return { allowed: false, reason: "Unknown data provider." };
  if (!hasAudienceAccess(audience, binding.requiredAudience)) {
    return { allowed: false, reason: "This collection requires an authorized viewer." };
  }

  if (binding.fieldPath) {
    const field = provider.fields[binding.fieldPath];
    if (field && !hasAudienceAccess(audience, field.minimumAudience)) {
      return {
        allowed: false,
        reason: `Field "${field.label}" requires ${field.minimumAudience} access.`,
      };
    }
  }
  if (binding.sortKey) {
    const field = provider.fields[binding.sortKey];
    if (!field || !field.sortable) {
      return {
        allowed: false,
        reason: `Sort field "${binding.sortKey}" is not supported on ${provider.label}.`,
      };
    }
    if (!hasAudienceAccess(audience, field.minimumAudience)) {
      return {
        allowed: false,
        reason: `Sorting by "${field.label}" is restricted to ${field.minimumAudience} viewers.`,
      };
    }
  }
  for (const filter of binding.filters || []) {
    const field = provider.fields[filter.field];
    if (binding.providerId !== "user_collection" && (!field || !field.filterable)) {
      return {
        allowed: false,
        reason: `Filter field "${filter.field}" is not permitted on ${provider.label}.`,
      };
    }
    const unmetAudience = [field?.minimumAudience, filter.minimumAudience].find(
      (minimum) => minimum !== undefined && !hasAudienceAccess(audience, minimum),
    );
    if (unmetAudience !== undefined) {
      return {
        allowed: false,
        reason: `Filter on "${filter.field}" is restricted to ${unmetAudience} viewers.`,
      };
    }
  }
  return { allowed: true };
}

export interface CursorPayload {
  queryDigest: string;
  offset: number;
  audience: AudienceRole;
  phase?: "pins" | "remainder";
  lastSortValue?: unknown;
  lastId?: string;
}

export function createCollectionCursor(
  querySignature: unknown,
  offset: number,
  audience: AudienceRole,
  keyset?: { phase?: "pins" | "remainder"; lastSortValue?: unknown; lastId?: string },
): string {
  const payload: CursorPayload = {
    queryDigest: deterministicDigest({ querySignature, audience }),
    offset: Math.max(0, Math.trunc(offset)),
    audience,
    ...(keyset?.phase ? { phase: keyset.phase } : {}),
    ...(keyset?.lastId !== undefined ? { lastId: keyset.lastId } : {}),
    ...(keyset?.lastSortValue !== undefined ? { lastSortValue: keyset.lastSortValue } : {}),
  };
  return JSON.stringify(payload);
}

export function parseCollectionCursor(
  token: string | undefined | null,
  expectedSignature: unknown,
  audience: AudienceRole,
): {
  valid: boolean;
  offset: number;
  phase?: "pins" | "remainder";
  lastSortValue?: unknown;
  lastId?: string;
  resetReason?: string;
} {
  if (!token) return { valid: true, offset: 0 };
  try {
    const parsed = JSON.parse(token) as Partial<CursorPayload>;
    const expectedDigest = deterministicDigest({
      querySignature: expectedSignature,
      audience,
    });
    if (
      parsed.audience !== audience ||
      parsed.queryDigest !== expectedDigest ||
      typeof parsed.offset !== "number" ||
      !Number.isSafeInteger(parsed.offset) ||
      parsed.offset < 0
    ) {
      return {
        valid: false,
        offset: 0,
        resetReason:
          "Continuation cursor invalidated because the query, pins, sort, or viewer role changed.",
      };
    }
    return {
      valid: true,
      offset: Math.trunc(parsed.offset),
      phase: parsed.phase,
      lastSortValue: parsed.lastSortValue,
      lastId: parsed.lastId,
    };
  } catch {
    return {
      valid: false,
      offset: 0,
      resetReason: "Malformed continuation cursor reset to page 1.",
    };
  }
}

export function evaluateConditionPredicate(
  predicate: ConditionPredicateSpec,
  record: Record<string, unknown>,
  audience: AudienceRole,
): { matched: boolean; trace: string; blockedByAudience?: boolean } {
  const minAud = predicate.minimumAudience || "anonymous";
  if (!hasAudienceAccess(audience, minAud)) {
    return {
      matched: false,
      blockedByAudience: true,
      trace: `Predicate on "${predicate.field}" withheld for ${audience} viewer.`,
    };
  }
  const actual = record[predicate.field];
  switch (predicate.op) {
    case "present": {
      const ok = actual !== null && actual !== undefined && actual !== "";
      return { matched: ok, trace: `${predicate.field} present => ${String(ok)}` };
    }
    case "absent": {
      const ok = actual === null || actual === undefined || actual === "";
      return { matched: ok, trace: `${predicate.field} absent => ${String(ok)}` };
    }
    case "eq": {
      const ok = actual === predicate.value;
      return { matched: ok, trace: `${predicate.field} === ${String(predicate.value)} => ${String(ok)}` };
    }
    case "neq": {
      const ok = actual !== predicate.value;
      return { matched: ok, trace: `${predicate.field} !== ${String(predicate.value)} => ${String(ok)}` };
    }
    case "gt": {
      const ok = typeof actual === "number" && typeof predicate.value === "number" && actual > predicate.value;
      return { matched: ok, trace: `${predicate.field} > ${String(predicate.value)} => ${String(ok)}` };
    }
    case "lt": {
      const ok = typeof actual === "number" && typeof predicate.value === "number" && actual < predicate.value;
      return { matched: ok, trace: `${predicate.field} < ${String(predicate.value)} => ${String(ok)}` };
    }
    case "includes": {
      const ok =
        typeof actual === "string" &&
        typeof predicate.value === "string" &&
        actual.toLowerCase().includes(predicate.value.toLowerCase());
      return { matched: ok, trace: `${predicate.field} includes "${String(predicate.value)}" => ${String(ok)}` };
    }
  }
}

function compareSortKeysAndId(
  va: unknown,
  idA: string,
  vb: unknown,
  idB: string,
  sortDir: 1 | -1,
): number {
  let primary = 0;
  if (typeof va === "number" && typeof vb === "number") {
    primary = (va - vb) * sortDir;
  } else if (typeof va === "boolean" && typeof vb === "boolean") {
    primary = (Number(va) - Number(vb)) * sortDir;
  } else {
    primary = String(va ?? "").localeCompare(String(vb ?? "")) * sortDir;
  }
  if (primary !== 0) return primary;
  return idA.localeCompare(idB) * sortDir;
}

export interface PinAndFillResult<T> {
  items: Partial<T>[];
  nextCursor: string | null;
  cursorResetReason?: string;
  totalAuthorized: number;
  denied: boolean;
  deniedReason?: string;
  budget: {
    requestsEstimated: number;
    rowsVisited: number;
    hint?: string;
  };
}

export function resolveCollectionView<T extends { id: string } & Record<string, unknown>>(
  records: T[],
  binding: DataBindingSpec,
  audience: AudienceRole,
  cursorToken?: string | null,
): PinAndFillResult<T> {
  const permission = isQueryPermittedForAudience(binding, audience);
  if (!permission.allowed) {
    return {
      items: [],
      nextCursor: null,
      totalAuthorized: 0,
      denied: true,
      deniedReason: permission.reason,
      budget: { requestsEstimated: 0, rowsVisited: 0 },
    };
  }

  const provider = PROVIDER_CAPABILITY_REGISTRY[binding.providerId];
  const limit = typeof binding.limit === "number" && Number.isFinite(binding.limit) ? Math.trunc(binding.limit) : 12;
  // Keep the existing shared ceiling as well as each provider's narrower budget.
  const pageSize = Math.max(1, Math.min(48, provider.maxPageSize, limit));
  const defaultField = provider.fields.detectedAt;
  const sortKey = binding.sortKey || (
    defaultField?.sortable && hasAudienceAccess(audience, defaultField.minimumAudience) ? defaultField.key : null
  );
  const sortValue = (record: T) => sortKey === null ? undefined : record[sortKey];
  const pinIds = Array.isArray(binding.pinnedIds) ? binding.pinnedIds : [];
  const querySig = {
    providerId: binding.providerId,
    pinnedIds: pinIds,
    sortKey,
    sortDir: binding.sortDir || "desc",
    filters: binding.filters || [],
    limit: pageSize,
  };

  const cursor = parseCollectionCursor(cursorToken, querySig, audience);

  // Filter strictly using authorized values
  const filteredAuthorized = records.filter((rec) => {
    const projected = projectRecordForAudience(binding.providerId, rec, audience);
    for (const pred of binding.filters || []) {
      const evalRes = evaluateConditionPredicate(pred, projected as Record<string, unknown>, audience);
      if (!evalRes.matched) return false;
    }
    return true;
  });

  // Separate pinned items (also filtered to authorized records only)
  const recordById = new Map(filteredAuthorized.map((r) => [r.id, r]));
  const pinnedRecords: T[] = [];
  const seenIds = new Set<string>();
  for (const id of pinIds) {
    const hit = recordById.get(id);
    if (hit && !seenIds.has(id)) {
      pinnedRecords.push(hit);
      seenIds.add(id);
    }
  }

  // Computed remainder excludes pinned IDs so pins never duplicate in continuation
  const sortDir: 1 | -1 = binding.sortDir === "asc" ? 1 : -1;
  const computedRemainder = filteredAuthorized
    .filter((r) => !seenIds.has(r.id))
    .sort((a, b) => compareSortKeysAndId(sortValue(a), a.id, sortValue(b), b.id, sortDir));

  let slice: T[] = [];
  let hasMore = false;
  let nextOffset = 0;

  if (cursor.valid && cursor.phase === "remainder" && cursor.lastId !== undefined) {
    // Keyset continuation: skip any item <= (lastSortValue, lastId) even if new records inserted ahead
    const remainderTail = computedRemainder.filter(
      (item) =>
        compareSortKeysAndId(sortValue(item), item.id, sortKey === null ? undefined : cursor.lastSortValue, cursor.lastId!, sortDir) > 0,
    );
    slice = remainderTail.slice(0, pageSize);
    hasMore = remainderTail.length > slice.length;
    nextOffset = pinnedRecords.length + (computedRemainder.length - remainderTail.length) + slice.length;
  } else if (cursor.valid && cursor.phase === "pins" && cursor.lastId !== undefined) {
    // Anchor to the requested pin sequence, not the mutable count of matching pins.
    const indexById = new Map<string, number>();
    pinIds.forEach((id, index) => {
      if (!indexById.has(id)) indexById.set(id, index);
    });
    const anchor = indexById.get(cursor.lastId);
    if (anchor === undefined) {
      return {
        ...resolveCollectionView(records, binding, audience),
        cursorResetReason: "Continuation pin no longer belongs to this query. Restarted at page 1.",
      };
    }
    const tail = [
      ...pinnedRecords.filter((record) => (indexById.get(record.id) ?? -1) > anchor),
      ...computedRemainder,
    ];
    slice = tail.slice(0, pageSize);
    hasMore = tail.length > slice.length;
    nextOffset = cursor.offset + slice.length;
  } else {
    const combined = [...pinnedRecords, ...computedRemainder];
    slice = combined.slice(cursor.offset, cursor.offset + pageSize);
    nextOffset = cursor.offset + slice.length;
    hasMore = nextOffset < combined.length;
  }

  const projectedSlice = slice.map((r) =>
    projectRecordForAudience(binding.providerId, r, audience),
  );

  let nextCursor: string | null = null;
  if (hasMore && slice.length > 0) {
    const lastItem = slice[slice.length - 1];
    const lastIsRemainder = !seenIds.has(lastItem.id);
    nextCursor = createCollectionCursor(
      querySig,
      nextOffset,
      audience,
      lastIsRemainder
        ? { phase: "remainder", lastSortValue: sortValue(lastItem), lastId: lastItem.id }
        : { phase: "pins", lastId: lastItem.id },
    );
  }

  return {
    items: projectedSlice,
    nextCursor,
    ...(cursor.resetReason ? { cursorResetReason: cursor.resetReason } : {}),
    totalAuthorized: pinnedRecords.length + computedRemainder.length,
    denied: false,
    budget: {
      requestsEstimated: 1,
      rowsVisited: records.length,
      ...(records.length > 100 && (!binding.filters || binding.filters.length === 0)
        ? { hint: "Large unfiltered scan: narrow filters or add an indexed status filter." }
        : {}),
    },
  };
}

export function evaluateServerSettingsContext(
  record: Record<string, unknown> | null | undefined,
  audience: AudienceRole,
): { authorized: boolean; hasGuildContext: boolean; guildId: string | null; reason?: string } {
  if (!hasAudienceAccess(audience, "manager")) {
    return {
      authorized: false,
      hasGuildContext: false,
      guildId: null,
      reason: "Sign in with an authorized account or server Manage Server permissions to open this surface.",
    };
  }
  const rawGuildId = typeof record?.guildId === "string" ? record.guildId.trim() : "";
  if (!rawGuildId) {
    return {
      authorized: true,
      hasGuildContext: false,
      guildId: null,
      reason: "Select a managed Discord server context before modifying alert configuration.",
    };
  }
  return {
    authorized: true,
    hasGuildContext: true,
    guildId: rawGuildId,
  };
}

export function evaluateCalculation(
  spec: CalculatedFieldSpec,
  record: Record<string, unknown>,
  audience: AudienceRole,
): { value: number | string | boolean | null; status: "ok" | "unknown" | "denied" } {
  if (!hasAudienceAccess(audience, spec.minimumAudience || "anonymous")) {
    return { value: null, status: "denied" };
  }
  switch (spec.op) {
    case "duration_between": {
      const [startKey, endKey] = spec.inputs;
      const start = record[startKey];
      const end = record[endKey];
      if (
        typeof start !== "number" ||
        typeof end !== "number" ||
        !Number.isFinite(start) ||
        !Number.isFinite(end) ||
        end < start
      ) {
        return { value: null, status: "unknown" };
      }
      return { value: end - start, status: "ok" };
    }
    case "count_items": {
      const arr = record[spec.inputs[0]];
      if (!Array.isArray(arr)) return { value: null, status: "unknown" };
      return { value: arr.length, status: "ok" };
    }
    case "concat_safe": {
      const parts = spec.inputs.map((k) => record[k]).filter((v) => v !== null && v !== undefined && v !== "");
      if (parts.length === 0) return { value: null, status: "unknown" };
      return { value: parts.map(String).join(" "), status: "ok" };
    }
    case "is_present": {
      const v = record[spec.inputs[0]];
      return { value: v !== null && v !== undefined && v !== "", status: "ok" };
    }
  }
}

export function formatBoundValue(
  raw: unknown,
  formatter?: FieldFormatterSpec,
): { text: string; omitted: boolean; isMissing: boolean } {
  // Distinguish missing vs zero vs false vs explicit blank
  if (raw === null || raw === undefined || raw === "") {
    if (formatter?.omitWhenMissing) {
      return { text: "", omitted: true, isMissing: true };
    }
    return { text: formatter?.emptyText ?? "Unknown", omitted: false, isMissing: true };
  }
  if (!formatter) {
    return { text: String(raw), omitted: false, isMissing: false };
  }
  if (raw === 0 && formatter.zeroText !== undefined) {
    return { text: formatter.zeroText, omitted: false, isMissing: false };
  }
  switch (formatter.kind) {
    case "number": {
      const n = Number(raw);
      if (!Number.isFinite(n)) return { text: formatter.emptyText ?? "Unknown", omitted: false, isMissing: true };
      return { text: new Intl.NumberFormat(formatter.locale || "en-US").format(n), omitted: false, isMissing: false };
    }
    case "currency": {
      const n = Number(raw);
      if (!Number.isFinite(n)) return { text: formatter.emptyText ?? "Unknown", omitted: false, isMissing: true };
      return {
        text: new Intl.NumberFormat(formatter.locale || "en-US", {
          style: "currency",
          currency: formatter.currency || "USD",
        }).format(n),
        omitted: false,
        isMissing: false,
      };
    }
    case "date": {
      const ts = typeof raw === "number" ? raw : Date.parse(String(raw));
      if (!Number.isFinite(ts)) return { text: formatter.emptyText ?? "Unknown", omitted: false, isMissing: true };
      return {
        text: new Intl.DateTimeFormat(formatter.locale || "en-US", {
          ...(formatter.timeZone && formatter.timeZone !== "local"
            ? { timeZone: formatter.timeZone }
            : {}),
          month: "short",
          day: "numeric",
          year: "numeric",
          hour: "numeric",
          minute: "2-digit",
          timeZoneName: "short",
          hourCycle: formatter.hourCycle === "24h" ? "h23" : "h12",
        }).format(ts),
        omitted: false,
        isMissing: false,
      };
    }
    case "duration": {
      const ms = Number(raw);
      if (!Number.isFinite(ms) || ms < 0) {
        return { text: formatter.emptyText ?? "Unknown", omitted: false, isMissing: true };
      }
      const mins = Math.round(ms / 60_000);
      if (mins < 60) return { text: `${mins} min`, omitted: false, isMissing: false };
      const hrs = Math.floor(mins / 60);
      const rem = mins % 60;
      return { text: rem ? `${hrs}h ${rem}m` : `${hrs}h`, omitted: false, isMissing: false };
    }
    case "plural": {
      const n = Number(raw);
      if (!Number.isFinite(n)) return { text: formatter.emptyText ?? "Unknown", omitted: false, isMissing: true };
      const noun = n === 1 ? formatter.singularLabel || "item" : formatter.pluralLabel || "items";
      return { text: `${n} ${noun}`, omitted: false, isMissing: false };
    }
    default:
      return { text: String(raw), omitted: false, isMissing: false };
  }
}

/** A missing or malformed source value is not a confirmed sellout. */
export function normalizeHistoryAvailability(value: unknown): "in-stock" | "sold-out" | "unknown" {
  return value === true ? "in-stock" : value === false ? "sold-out" : "unknown";
}

/** Only parse explicit ISO timestamps and finite epoch milliseconds.
 * Locale-formatted display strings are not provider values. */
export function formatHistoryDataTimestamp(value: unknown, formatter?: FieldFormatterSpec) {
  const timestamp =
    typeof value === "number"
      ? value
      : typeof value === "string" &&
          /^\d{4}-\d{2}-\d{2}(?:T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2}))?$/.test(value)
        ? Date.parse(value)
        : Number.NaN;
  const valid = Number.isFinite(timestamp) && Number.isFinite(new Date(timestamp).valueOf());
  const opts = { timeZone: "UTC", ...formatter, kind: "date" as const };
  try {
    return formatBoundValue(valid ? timestamp : undefined, opts);
  } catch (error) {
    if (!(error instanceof RangeError)) throw error;
    // Keep an invalid author formatter local to this value, not the whole collection.
    return formatBoundValue(undefined, opts);
  }
}
export function validateCollectionRow(
  schema: UserCollectionSchema,
  values: Record<string, unknown>,
  excludeRowId?: string,
): Record<string, string> {
  const errors: Record<string, string> = {};
  for (const field of schema.fields) {
    const val = values[field.key];
    const missing = val === undefined || val === null || val === "";
    if (field.required && missing) {
      errors[field.key] = `${field.label} is required.`;
      continue;
    }
    if (missing) continue;
    if (field.type === "enum" && field.enumValues && !field.enumValues.includes(String(val))) {
      errors[field.key] = `${field.label} must be one of: ${field.enumValues.join(", ")}.`;
    }
    if (field.type === "number" && !Number.isFinite(Number(val))) {
      errors[field.key] = `${field.label} must be a valid number.`;
    }
    if (field.unique) {
      const collision = schema.rows.some(
        (row) => row.id !== excludeRowId && String(row.values[field.key] ?? "") === String(val),
      );
      if (collision) {
        errors[field.key] = `${field.label} value "${String(val)}" already exists in this collection.`;
      }
    }
  }
  return errors;
}

export function mergeReleaseTimeline(
  verifiedEvents: Array<{ id: string; label: string; timestamp: number | null }>,
  annotation?: CuratedReleaseAnnotation | null,
): Array<{
  id: string;
  label: string;
  timestamp: number | null;
  trust: "verified" | "curated_note" | "estimate";
  provenanceLabel: string;
}> {
  const merged: Array<{
    id: string;
    label: string;
    timestamp: number | null;
    trust: "verified" | "curated_note" | "estimate";
    provenanceLabel: string;
  }> = verifiedEvents.map((e) => ({
    ...e,
    trust: "verified",
    provenanceLabel: "Verified Watcher Observation",
  }));
  if (annotation?.ownerNote) {
    merged.push({
      id: `note-${annotation.listingId}`,
      label: annotation.ownerNote,
      timestamp: annotation.updatedAt,
      trust: "curated_note",
      provenanceLabel: annotation.attribution || "Editorial Annotation",
    });
  }
  if (annotation?.estimatedNote) {
    merged.push({
      id: `est-${annotation.listingId}`,
      label: annotation.estimatedNote,
      timestamp: annotation.updatedAt,
      trust: "estimate",
      provenanceLabel: "Editorial Estimate",
    });
  }
  return merged.sort((a, b) => {
    if (a.timestamp === null && b.timestamp === null) return 0;
    if (a.timestamp === null) return 1;
    if (b.timestamp === null) return -1;
    return a.timestamp - b.timestamp;
  });
}
