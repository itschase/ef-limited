import { Clock, ShieldCheck } from "lucide-react";
import { formatLocalDateTime } from "@/lib/utils";

export function VehicleTimelineFields({
  detectedAt, lastVerifiedAt, soldOutAt,
  detectedLabel = "First Recorded", verifiedLabel = "Last Checked", soldOutLabel = "Confirmed Unavailable",
}: {
  detectedAt?: number | null; lastVerifiedAt?: number | null; soldOutAt?: number | null;
  detectedLabel?: string; verifiedLabel?: string; soldOutLabel?: string;
}) {
  return <>
    <div>
      <span className="flex items-center gap-1.5 text-muted-foreground">
        <Clock className="h-3.5 w-3.5 text-zinc-500" />
        {detectedLabel}
      </span>
      <p className="mt-1 font-medium text-white">{formatLocalDateTime(detectedAt)}</p>
    </div>
    <div>
      <span className="flex items-center gap-1.5 text-muted-foreground">
        <ShieldCheck className="h-3.5 w-3.5 text-zinc-500" />
        {verifiedLabel}
      </span>
      <p className="mt-1 font-medium text-white">{formatLocalDateTime(lastVerifiedAt)}</p>
    </div>
    {soldOutAt ? (
      <div>
        <span className="text-muted-foreground">{soldOutLabel}</span>
        <p className="mt-1 font-medium text-red-300">{formatLocalDateTime(soldOutAt)}</p>
      </div>
    ) : null}
  </>;
}
