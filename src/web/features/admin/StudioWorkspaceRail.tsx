import { useId, type ReactNode } from "react";
import { studioRailLimits, type StudioRailId, type StudioRailPreference } from "../../../shared/studioWorkspacePreferences";

export function StudioWorkspaceRail({ rail, preference, onChange, children }: {
  rail: StudioRailId;
  preference?: StudioRailPreference;
  onChange: (patch: StudioRailPreference) => void;
  children: ReactNode;
}) {
  const contentId = useId();
  const collapsed = preference?.collapsed === true;
  const label = rail === "outline" ? "Outline" : "Inspector";
  const limits = studioRailLimits[rail];
  const width = preference?.width ?? limits.initial;
  return <>
    <div className="flex min-w-0 flex-wrap items-center gap-2 rounded-md border border-border p-1 text-xs">
      <button type="button" aria-expanded={!collapsed} aria-controls={contentId}
        aria-label={(collapsed ? "Expand " : "Collapse ") + rail + " rail"}
        className="min-h-8 min-w-0 rounded px-2 text-start font-medium focus-visible:outline-2 focus-visible:outline-ring"
        onClick={() => onChange({ collapsed: !collapsed })}>
        {collapsed ? "Show " : "Hide "}{label}
      </button>
      {!collapsed && <label className="hidden min-w-0 flex-1 items-center gap-1 @[62rem]/studio:flex">
        <span className="sr-only">{label} rail width</span>
        <input type="range" min={limits.min} max={limits.max} value={width}
          aria-valuetext={width + " pixels"} onChange={event => onChange({ width: event.currentTarget.valueAsNumber })}
          className="h-8 w-full min-w-0 cursor-ew-resize accent-foreground focus-visible:outline-2 focus-visible:outline-ring" />
      </label>}
    </div>
    <div id={contentId} hidden={collapsed} className={collapsed ? "hidden" : "flex min-w-0 flex-col gap-2"}>
      {children}
    </div>
  </>;
}
