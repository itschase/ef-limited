import { SummaryGrid, SummaryMetric } from "@/components/common/DashboardSummary";
import type { DashboardSummaryLayout } from "../../../shared/nativeDashboardSummary";

export type DashboardCounts = { total: number; active: number; setupRequired: number; notInstalled: number };
export function DashboardServerSummary({ counts, layout }: { counts: DashboardCounts; layout?: DashboardSummaryLayout }) {
  const management = <SummaryMetric label="Managed servers" value={counts.total} />;
  const active = <SummaryMetric label="Active & configured" value={counts.active} tone={counts.active ? "success" : "neutral"} />;
  const setup = <SummaryMetric label="Setup required" value={counts.setupRequired}
    hint={counts.notInstalled ? counts.notInstalled + " need bot installation" : "No pending installations"}
    tone={counts.setupRequired ? "warning" : "neutral"} />;
  return <SummaryGrid columns={3} stacked={layout === "stacked"} className="mb-4">
    {layout === "setup-first" ? <>{setup}{management}{active}</> : <>{management}{active}{setup}</>}
  </SummaryGrid>;
}
