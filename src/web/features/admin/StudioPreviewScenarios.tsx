import type { AudienceRole, RuntimeViewState } from "../../../shared/pageGraph";
import { Button } from "@/components/ui/button";

export interface StudioPreviewScenario {
  id: string;
  label: string;
  audience: AudienceRole;
  state: RuntimeViewState;
}

const visitor: StudioPreviewScenario = {
  id: "public", label: "Public visitor", audience: "anonymous", state: "default",
};
const empty: StudioPreviewScenario = {
  id: "empty", label: "No records", audience: "anonymous", state: "empty",
};
const loading: StudioPreviewScenario = {
  id: "loading", label: "Loading", audience: "anonymous", state: "loading",
};
const unavailable: StudioPreviewScenario = {
  id: "unavailable", label: "Source unavailable", audience: "anonymous", state: "unavailable",
};
const archive: StudioPreviewScenario = {
  id: "archive", label: "Saved archive", audience: "anonymous", state: "stale",
};
const member: StudioPreviewScenario = {
  id: "member", label: "Signed-in member", audience: "member", state: "default",
};
const denied: StudioPreviewScenario = {
  id: "denied", label: "Access denied", audience: "anonymous", state: "denied",
};

export function getStudioPreviewScenarios(routeKey?: string): readonly StudioPreviewScenario[] {
  switch (routeKey) {
    case "home":
    case "history":
    case "history_detail":
      return [visitor, member, loading, empty, archive, unavailable];
    case "features":
      return [visitor, loading, empty, unavailable];
    case "changelog":
      return [visitor, member];
    case "dashboard":
      return [visitor, { id: "actual", label: "My Server Manager view", audience: "admin", state: "default" }];
    case "server_settings":
      return [member, denied];
    default:
      return [visitor, unavailable];
  }
}

export function StudioPreviewScenarios({
  routeKey,
  currentAudience,
  currentState,
  onApply,
}: {
  routeKey?: string;
  currentAudience?: AudienceRole;
  currentState?: RuntimeViewState;
  onApply: (scenario: StudioPreviewScenario) => void;
}) {
  const options = getStudioPreviewScenarios(routeKey);
  return (
    <details className="group rounded-md border border-border bg-card px-2 py-1 text-xs">
      <summary className="cursor-pointer rounded-sm font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">
        Preview scenarios
      </summary>
      <p className="mt-2 text-muted-foreground">{routeKey === "dashboard" ? "Choose the signed-out gate or your own authorized server list. Preview cannot manage servers." : "Simulates a role and state without editing the page or changing access."}</p>
      <div aria-label="Preview scenarios" className="mt-2 flex flex-wrap gap-1" role="group">
        {options.map((scenario) => {
          const selected = scenario.audience === currentAudience && scenario.state === currentState;
          return (
            <Button
              key={scenario.id}
              variant={selected ? "secondary" : "outline"}
              type="button"
              size="sm"
              aria-pressed={currentAudience && currentState ? selected : undefined}
              onClick={() => onApply(scenario)}
            >
              {scenario.label}
            </Button>
          );
        })}
      </div>
    </details>
  );
}
