import { StudioInspectorDisclosure } from "./StudioInspectorDisclosure";
import { DashboardServerSummary } from "@/features/dashboard/DashboardServerSummary";
import { useId } from "react";
import type { DashboardSummaryLayout } from "../../../shared/nativeDashboardSummary";

export function StudioDashboardSummary({ layout, onChange }: { layout?: DashboardSummaryLayout; onChange: (value: DashboardSummaryLayout | null) => void }) {
  const id = useId();
  return <StudioInspectorDisclosure disclosureId="dashboard-summary" className="min-w-0 rounded-lg border border-border bg-card p-2.5">
    <summary className="cursor-pointer text-xs font-semibold">Dashboard summary</summary>
    <p id={id + "-help"} className="my-2 text-xs text-muted-foreground">The sample below shows placement. Use your Server Manager preview to see the layout with your authorized server list. Changes do not affect server settings or access.</p>
    <label htmlFor={id} className="text-xs">Dashboard summary layout</label>
    <select id={id} aria-describedby={id + "-help"} value={layout ?? ""} className="my-2 block min-h-8 w-full rounded border border-border bg-background px-2 text-xs"
      onChange={event => onChange(event.currentTarget.value === "stacked" ? "stacked" : event.currentTarget.value === "setup-first" ? "setup-first" : null)}>
      <option value="">Use original layout</option>
      <option value="stacked">Stack summary cards</option>
      <option value="setup-first">Show setup required first</option>
    </select>
    <section aria-label="Dashboard summary layout sample" className="@container/main">
      <DashboardServerSummary counts={{ total: 3, active: 1, setupRequired: 2, notInstalled: 1 }} layout={layout} />
    </section>
  </StudioInspectorDisclosure>;
}
