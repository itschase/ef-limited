import { LiveStatusDot } from "./LiveStatusDot";
import { Activity, Clock } from "lucide-react";
import {
  fillWebsiteValues,
  type MonitoringAppearance,
} from "../../../shared/website";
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

function monitoringCardSurface(settings: MonitoringAppearance) {
  return settings.layout === "inline"
    ? "flex flex-wrap items-center justify-center gap-x-4 gap-y-1 p-3 text-center"
    : "grid min-w-0 content-center justify-items-center gap-1.5 p-2.5 text-center [overflow-wrap:anywhere] sm:p-4";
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
  settings, snapshot, scheduledLabel = "Scheduled Store Check",
}: MonitoringCardProps & { scheduledLabel?: string }) {
  const { copy } = settings;
  const { intervalMs, lastCheckedAt } = snapshot;
  const values = monitoringValues(settings, snapshot);
  const text = (value: string) => fillWebsiteValues(value, values);
  const timestampToken = "{last_checked_at}";
  const timestampIndex = copy.lastCheck.indexOf(timestampToken);
  const checkPrefix = timestampIndex < 0 ? "" : copy.lastCheck.slice(0, timestampIndex).trimEnd().replace(/[\u00b7:\u2013\u2014-]$/, "").trimEnd();
  const checkSuffix = timestampIndex < 0 ? "" : copy.lastCheck.slice(timestampIndex + timestampToken.length).trim();
  const surface = monitoringCardSurface(settings);
  return (
    <Card className={surface}>
      <div className="flex min-w-0 items-center justify-center gap-1.5 text-xs text-muted-foreground">
        <Clock aria-hidden="true" className="h-4 w-4 shrink-0" />
        {scheduledLabel}
      </div>
      <p className="text-sm font-semibold tabular-nums">
        {formatScheduledCadence(intervalMs, true)}
      </p>
      {settings.showLastCheck && (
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
  settings, snapshot, pairedWithSchedule = false,
}: MonitoringCardProps & { pairedWithSchedule?: boolean }) {
  const { copy } = settings;
  const { state, lastCheckedAt, lastSuccessAt, pending, refreshing } = snapshot;
  const values = monitoringValues(settings, snapshot);
  const text = (value: string) => fillWebsiteValues(value, values);
  const healthy = state === "verification_successful";
  const unavailable = state === "data_stale" || state === "verification_blocked";
  const label = state === "loading" ? copy.loading
    : healthy ? copy.healthy
    : state === "verification_blocked" ? copy.blocked
    : state === "data_stale" ? copy.stale
    : copy.waiting;
  const surface = monitoringCardSurface(settings);
  return (
    <Card className={surface}>
      <div className="flex min-w-0 items-center justify-center gap-1.5 text-xs text-muted-foreground">
        <Activity aria-hidden="true" className="h-4 w-4 shrink-0" />
        {copy.title}
      </div>
      <div role="status" className="space-y-1">
        <p className="flex items-center justify-center gap-1.5 text-sm font-semibold">
          {healthy && <LiveStatusDot />}
          {label}
        </p>
        {refreshing && (
          <p className="text-xs text-muted-foreground">{copy.refreshing}</p>
        )}
        {!pairedWithSchedule && settings.showLastCheck && (
          <p className="text-xs text-muted-foreground">
            {lastCheckedAt ? text(copy.lastCheck) : copy.noCheck}
          </p>
        )}
        {settings.showLastVerified && lastSuccessAt && unavailable ? (
          <p className="text-xs text-muted-foreground">
            {text(copy.lastVerified)}
          </p>
        ) : null}
        {!pairedWithSchedule && settings.showCadence && healthy && (
          <p className="text-xs text-muted-foreground">
            {text(copy.cadence)}
          </p>
        )}
        {settings.showPending && pending && (
          <p className="text-xs text-amber-300">{copy.pending}</p>
        )}
      </div>
    </Card>
  );
}

export function MonitoringCardLayout({
  settings, snapshot, showScheduled = true, showStatus = settings.showStatus, scheduledLabel,
}: MonitoringCardProps & { showScheduled?: boolean; showStatus?: boolean; scheduledLabel?: string }) {
  return (
    <div className={cn("grid gap-2.5 sm:gap-3", settings.layout === "cards" && showScheduled && showStatus && "grid-cols-2")}>
      {showScheduled && <ScheduledStoreCheckCard settings={settings} snapshot={snapshot} scheduledLabel={scheduledLabel} />}
      {showStatus && <StoreMonitoringStatusCard settings={settings} snapshot={snapshot} pairedWithSchedule={showScheduled} />}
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