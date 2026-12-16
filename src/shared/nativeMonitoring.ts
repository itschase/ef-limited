import type { MonitoringAppearance } from "./website";

export const monitoringPlacements = ["telemetry", "beforeListings", "afterListings", "end"] as const;
export type MonitoringPlacement = typeof monitoringPlacements[number];
export const MAX_MONITORING_INSTANCES = 16;

/** Layout and displayed facts only. Heartbeat state, timestamps and cadence belong to the reader. */
export interface NativeMonitoringInstance {
  id: string;
  kind: "schedule" | "status";
  placement: MonitoringPlacement;
  hidden?: boolean;
  label?: string;
  density?: "compact" | "spacious";
  mobileDensity?: "compact" | "spacious";
  align?: "left" | "center";
  width?: "full" | "auto";
  tone?: "muted" | "contrast";
  showIcon?: boolean;
  showLastCheck?: boolean;
  showLastVerified?: boolean;
  showCadence?: boolean;
  showPending?: boolean;
  timeFormat?: MonitoringAppearance["timeFormat"];
  timeZone?: MonitoringAppearance["timeZone"];
}

export function defaultMonitoringInstances(): NativeMonitoringInstance[] {
  return [
    { id: "home-scheduled-store-check", kind: "schedule", placement: "telemetry" },
    { id: "home-store-monitoring", kind: "status", placement: "telemetry" },
  ];
}

/** Reject ambiguous identities or invalid destinations as a unit. Only a literal [] removes all cards. */
export function sanitizeMonitoringInstances(value: unknown): NativeMonitoringInstance[] | undefined {
  if (!Array.isArray(value) || value.length > MAX_MONITORING_INSTANCES) return;
  const ids = new Set<string>();
  const result: NativeMonitoringInstance[] = [];
  for (const entry of value) {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return;
    const own = (key: keyof NativeMonitoringInstance): unknown => Object.hasOwn(entry, key) ? entry[key] : undefined;
    const id = own("id");
    const kind = own("kind");
    const placement = monitoringPlacements.find(slot => slot === own("placement"));
    if (typeof id !== "string" || !/^[a-zA-Z0-9_-]{1,80}$/.test(id) || ids.has(id) ||
        (kind !== "schedule" && kind !== "status") || !placement) return;
    ids.add(id);
    const clean: NativeMonitoringInstance = { id, kind, placement };
    const label = own("label");
    if (typeof label === "string" && label.trim() && label.length <= 160 && !/[\x00-\x1f\x7f]/.test(label)) clean.label = label;
    for (const key of ["hidden", "showIcon", "showLastCheck", "showCadence", "showLastVerified", "showPending"] as const) {
      if (kind === "schedule" && (key === "showLastVerified" || key === "showPending")) continue;
      const flag = own(key);
      if (typeof flag === "boolean") clean[key] = flag;
    }
    const density = own("density");
    if (density === "compact" || density === "spacious") clean.density = density;
    const mobileDensity = own("mobileDensity");
    if (mobileDensity === "compact" || mobileDensity === "spacious") clean.mobileDensity = mobileDensity;
    const align = own("align");
    if (align === "left" || align === "center") clean.align = align;
    const width = own("width");
    if (width === "full" || width === "auto") clean.width = width;
    const tone = own("tone");
    if (tone === "muted" || tone === "contrast") clean.tone = tone;
    const format = own("timeFormat");
    if (format === "12h" || format === "24h") clean.timeFormat = format;
    const zone = own("timeZone");
    if (zone === "local" || zone === "America/New_York" || zone === "UTC") clean.timeZone = zone;
    result.push(clean);
  }
  return result;
}

export function monitoringAt(
  instances: readonly NativeMonitoringInstance[] | undefined,
  placement: MonitoringPlacement,
  showScheduled = true,
  showStatus = true,
) {
  return (instances ?? defaultMonitoringInstances()).filter(card =>
    !card.hidden && card.placement === placement && (card.kind === "schedule" ? showScheduled : showStatus),
  );
}

export function hasMonitoringAt(
  instances: readonly NativeMonitoringInstance[] | undefined,
  placement: MonitoringPlacement,
  showScheduled = true,
  showStatus = true,
) {
  // Preserve the exact legacy wrapper even when its two original children are both disabled.
  return instances === undefined ? placement === "telemetry" :
    monitoringAt(instances, placement, showScheduled, showStatus).length > 0;
}
