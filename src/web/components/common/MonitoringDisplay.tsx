import { LiveStatusDot } from "./LiveStatusDot";
import type { HTMLAttributes } from "react";
import { Activity, Clock } from "lucide-react";
import {
  fillWebsiteValues,
  type MonitoringAppearance,
} from "../../../shared/website";
import { monitoringAt, type MonitoringPlacement, type NativeMonitoringInstance } from "../../../shared/nativeMonitoring";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { formatScheduledCadence } from "../../../shared/appConfig";

export function websiteTime(
  value: number | null | undefined,
  settings: MonitoringAppearance,
) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("en-US", {
    ...(settings.timeZone === "local" ? {} : { timeZone: settings.timeZone }),
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZoneName: "short",
    hourCycle: settings.timeFormat === "24h" ? "h23" : "h12",
  }).format(value);
}
export type MonitoringSnapshot = Readonly<{
  state: "loading" | "verification_successful" | "verification_blocked" | "data_stale" | "monitoring_pending";
  intervalMs: number;
  lastCheckedAt?: number | null;
  lastSuccessAt?: number | null;
  pending?: boolean;
  refreshing?: boolean;
}>;

type MonitoringCardProps = { settings: MonitoringAppearance; snapshot: MonitoringSnapshot };
type MonitoringCanvasProps = Pick<HTMLAttributes<HTMLDivElement>, "onClick" | "onKeyDown" | "tabIndex"> & { "data-ef-native-selection"?: string };
type MonitoringInstanceProps = MonitoringCardProps & { instance?: NativeMonitoringInstance; canvasProps?: MonitoringCanvasProps };

function monitoringCardSurface(settings: MonitoringAppearance, instance?: NativeMonitoringInstance) {
  const base = settings.layout === "inline"
    ? "flex flex-wrap items-center justify-center gap-x-4 gap-y-1 p-3 text-center"
    : "grid min-w-0 content-center justify-items-center gap-1.5 p-2.5 text-center [overflow-wrap:anywhere] sm:p-4";
  return cn(base,
    instance?.density === "compact" && "gap-y-1 p-2 sm:p-2",
    instance?.density === "spacious" && "gap-y-3 p-4 sm:p-6",
    instance?.mobileDensity === "compact" && "max-sm:gap-y-1 max-sm:p-2",
    instance?.mobileDensity === "spacious" && "max-sm:gap-y-3 max-sm:p-4",
    instance?.width === "full" && "col-span-full",
    instance?.align === "left" && "justify-start justify-items-start text-left",
    instance?.tone === "muted" && "bg-zinc-900",
    instance?.tone === "contrast" && "border-zinc-500 bg-zinc-950",
  );
}

function timeSettings(settings: MonitoringAppearance, instance?: NativeMonitoringInstance) {
  return {
    ...settings,
    timeFormat: instance?.timeFormat ?? settings.timeFormat,
    timeZone: instance?.timeZone ?? settings.timeZone,
  };
}

function monitoringValues(settings: MonitoringAppearance, snapshot: MonitoringSnapshot) {
  return {
    site_title: "Everfall Limited Watcher",
    check_interval: `${Math.round(snapshot.intervalMs / 60_000)} minutes`,
    last_checked_at: websiteTime(snapshot.lastCheckedAt, settings),
    last_verified_at: websiteTime(snapshot.lastSuccessAt, settings),
  };
}

export function ScheduledStoreCheckCard({
  settings, snapshot, instance, canvasProps, scheduledLabel = "Scheduled Store Check",
}: MonitoringInstanceProps & { scheduledLabel?: string }) {
  const { copy } = settings;
  const { intervalMs, lastCheckedAt } = snapshot;
  const values = monitoringValues(timeSettings(settings, instance), snapshot);
  const text = (value: string) => fillWebsiteValues(value, values);
  const timestampToken = "{last_checked_at}";
  const timestampIndex = copy.lastCheck.indexOf(timestampToken);
  const checkPrefix = timestampIndex < 0 ? "" : copy.lastCheck.slice(0, timestampIndex).trimEnd().replace(/[\u00b7:\u2013\u2014-]$/, "").trimEnd();
  const checkSuffix = timestampIndex < 0 ? "" : copy.lastCheck.slice(timestampIndex + timestampToken.length).trim();
  const surface = monitoringCardSurface(settings, instance);
  return (
    <Card className={surface} {...canvasProps}>
      <div className={cn("flex min-w-0 items-center justify-center gap-1.5 text-xs text-muted-foreground", instance?.align === "left" && "justify-start")}>
        {instance?.showIcon !== false && <Clock aria-hidden="true" className="h-4 w-4 shrink-0" />}
        {instance?.label ?? scheduledLabel}
      </div>
      {instance?.showCadence !== false && (
        <p className="text-sm font-semibold tabular-nums">
          {formatScheduledCadence(intervalMs, true)}
        </p>
      )}
      {(instance?.showLastCheck ?? settings.showLastCheck) && (
        <p className="min-w-0 text-xs text-muted-foreground">
          {!lastCheckedAt ? copy.noCheck : timestampIndex < 0 ? text(copy.lastCheck) : (
            <>
              {checkPrefix && <span className="block">{text(checkPrefix)}</span>}
              <time className="block tabular-nums" dateTime={new Date(lastCheckedAt).toISOString()}>
                {values.last_checked_at}
              </time>
              {checkSuffix && <span className="block">{text(checkSuffix)}</span>}
            </>
          )}
        </p>
      )}
    </Card>
  );
}

export function StoreMonitoringStatusCard({
  settings, snapshot, instance, canvasProps, pairedWithSchedule = false,
}: MonitoringInstanceProps & { pairedWithSchedule?: boolean }) {
  const { copy } = settings;
  const { state, lastCheckedAt, lastSuccessAt, pending, refreshing } = snapshot;
  const values = monitoringValues(timeSettings(settings, instance), snapshot);
  const text = (value: string) => fillWebsiteValues(value, values);
  const healthy = state === "verification_successful";
  const unavailable = state === "data_stale" || state === "verification_blocked";
  const label = state === "loading" ? copy.loading
    : healthy ? copy.healthy
    : state === "verification_blocked" ? copy.blocked
    : state === "data_stale" ? copy.stale
    : copy.waiting;
  const surface = monitoringCardSurface(settings, instance);
  return (
    <Card className={surface} {...canvasProps}>
      <div className={cn("flex min-w-0 items-center justify-center gap-1.5 text-xs text-muted-foreground", instance?.align === "left" && "justify-start")}>
        {instance?.showIcon !== false && <Activity aria-hidden="true" className="h-4 w-4 shrink-0" />}
        {instance?.label ?? copy.title}
      </div>
      <div role="status" className="space-y-1">
        <p className={cn("flex items-center justify-center gap-1.5 text-sm font-semibold", instance?.align === "left" && "justify-start")}>
          {healthy && <LiveStatusDot />}
          {label}
        </p>
        {refreshing && (
          <p className="text-xs text-muted-foreground">{copy.refreshing}</p>
        )}
        {(instance?.showLastCheck ?? (!pairedWithSchedule && settings.showLastCheck)) && (
          <p className="text-xs text-muted-foreground">
            {lastCheckedAt ? text(copy.lastCheck) : copy.noCheck}
          </p>
        )}
        {(instance?.showLastVerified ?? settings.showLastVerified) && lastSuccessAt && unavailable ? (
          <p className="text-xs text-muted-foreground">
            {text(copy.lastVerified)}
          </p>
        ) : null}
        {(instance?.showCadence ?? (!pairedWithSchedule && settings.showCadence)) && healthy && (
          <p className="text-xs text-muted-foreground">
            {text(copy.cadence)}
          </p>
        )}
        {(instance?.showPending ?? settings.showPending) && pending && (
          <p className="text-xs text-amber-300">{copy.pending}</p>
        )}
      </div>
    </Card>
  );
}

export function MonitoringCardLayout({
  settings, snapshot, showScheduled = true, showStatus = settings.showStatus, scheduledLabel,
  instances, placement = "telemetry", canvasPropsFor,
}: MonitoringCardProps & {
  showScheduled?: boolean;
  showStatus?: boolean;
  scheduledLabel?: string;
  instances?: readonly NativeMonitoringInstance[];
  placement?: MonitoringPlacement;
  canvasPropsFor?: (card: NativeMonitoringInstance) => MonitoringCanvasProps;
}) {
  const cards = monitoringAt(instances, placement, showScheduled, showStatus);
  if (!cards.length && (instances !== undefined || placement !== "telemetry")) return null;
  const paired = cards.some(card => card.kind === "schedule");
  return (
    <div className={cn("grid gap-2.5 sm:gap-3", settings.layout === "cards" && cards.length > 1 && "grid-cols-2")}>
      {cards.map(card => card.kind === "schedule"
        ? <ScheduledStoreCheckCard key={card.id} instance={card} canvasProps={canvasPropsFor?.(card)} settings={settings} snapshot={snapshot} scheduledLabel={scheduledLabel} />
        : <StoreMonitoringStatusCard key={card.id} instance={card} canvasProps={canvasPropsFor?.(card)} settings={settings} snapshot={snapshot} pairedWithSchedule={paired} />
      )}
    </div>
  );
}

// Existing consumers keep their original inputs and layout contract.
export function MonitoringDisplay({
  settings, state, showScheduled = true, scheduledLabel, mode = "both", ...readings
}: Omit<MonitoringSnapshot, "state"> & {
  state: string;
  settings: MonitoringAppearance;
  showScheduled?: boolean;
  scheduledLabel?: string;
  mode?: "both" | "status" | "cadence";
}) {
  const normalizedState = state === "loading" || state === "verification_successful" ||
    state === "verification_blocked" || state === "data_stale" ? state : "monitoring_pending";
  return <MonitoringCardLayout
    settings={settings}
    snapshot={{ ...readings, state: normalizedState }}
    showScheduled={showScheduled && mode !== "status"}
    showStatus={settings.showStatus && mode !== "cadence"}
    scheduledLabel={scheduledLabel}
  />;
}
