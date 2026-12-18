import { StudioInspectorDisclosure } from "./StudioInspectorDisclosure";
import { describeHomeReleaseCardStyle } from "../../../shared/homeReleasePresentation";
import { useId, useState } from "react";
import { Input } from "@/components/ui/input";

export type HomeControlGroup = "hero" | "monitoring" | "cards";
type Field = {
  key: string; label: string; options?: readonly string[];
  numeric?: boolean; numericOptions?: boolean; booleanToggle?: boolean; maxLength?: number; placeholder?: string;
};
const hero: readonly Field[] = [
  { key: "actionOrder", label: "Hero action order", options: ["features-first"] },
  { key: "badgeText", label: "Existing hero badge text", maxLength: 120 },
  { key: "badgeStyle", label: "Hero badge style", options: ["subtle", "outline", "solid"] },
  { key: "fontSizePreset", label: "Hero heading size", options: ["compact", "standard", "display"] },
  { key: "alignment", label: "Hero alignment", options: ["left", "center"] },
  { key: "spacing", label: "Hero section spacing", options: ["compact", "standard", "spacious"] },
  { key: "textWeight", label: "Hero heading weight", options: ["semibold", "bold", "extra-bold"] },
  { key: "gradientStart", label: "Hero gradient start", placeholder: "#112233", maxLength: 7 },
  { key: "gradientEnd", label: "Hero gradient end", placeholder: "#112233", maxLength: 7 },
  { key: "gradientAngle", label: "Hero gradient angle in degrees", numeric: true },
  { key: "highlightColor", label: "Hero text highlight color", placeholder: "#112233", maxLength: 7 },
];
const monitoring: readonly Field[] = [
  { key: "layout", label: "Monitoring layout", options: ["cards", "inline", "stacked"] },
  { key: "title", label: "Monitoring title", maxLength: 160 },
  { key: "scheduledLabel", label: "Scheduled check label", maxLength: 160 },
  { key: "healthy", label: "Healthy status label", maxLength: 160 },
  { key: "blocked", label: "Blocked status label", maxLength: 160 },
  { key: "stale", label: "Stale status label", maxLength: 160 },
  { key: "waiting", label: "Waiting status label", maxLength: 160 },
  { key: "loading", label: "Loading status label", maxLength: 160 },
  { key: "refreshing", label: "Refreshing status label", maxLength: 160 },
  { key: "noCheck", label: "No check recorded label", maxLength: 160 },
];
const cards: readonly Field[] = [
  { key: "homeReleaseGridColumns", label: "Desktop grid columns", options: ["2", "3", "4"], numericOptions: true },
  { key: "homeReleaseMobileLayout", label: "Mobile card layout", options: ["carousel", "stack", "2col"] },
  { key: "homeReleaseGridGap", label: "Grid gap spacing", options: ["tight", "standard", "roomy"] },
  { key: "homeReleaseMediaFocus", label: "Vehicle image focal position", options: ["center", "top", "bottom", "left", "right"] },
  { key: "homeReleaseMediaFit", label: "Vehicle image fit", options: ["cover", "contain"] },
  { key: "homeReleaseMediaAspect", label: "Vehicle image aspect ratio", options: ["16/10", "16/9", "4/3", "1/1"] },
  { key: "homeReleaseMediaRadius", label: "Vehicle image rounded corners", options: ["none", "sm", "md", "lg"] },
  { key: "homeReleaseMediaBorder", label: "Vehicle image frame border", options: ["default", "none"] },
  { key: "homeReleaseCardDensity", label: "Release card spacing", options: ["compact", "comfortable"] },
  { key: "homeReleaseMobileCardDensity", label: "Release card spacing on mobile", options: ["compact", "comfortable"] },
  { key: "homeReleaseCardSurface", label: "Release card surface", options: ["outline", "muted"] },
  { key: "homeReleaseActionsAlign", label: "Card action button alignment", options: ["stretch", "start", "center", "end"] },
  { key: "homeReleaseBadgeVariant", label: "Stock badge appearance", options: ["default", "compact", "minimal"] },
  { key: "homeReleaseMetadataPlacement", label: "Metadata & Specs placement", options: ["before-times", "before-summary", "after-summary", "hidden"] },
  { key: "homeReleaseHideTimestamps", label: "Timestamps visibility", booleanToggle: true },
  { key: "homeReleaseHidePrice", label: "Member price visibility", booleanToggle: true },
  { key: "homeReleaseHideViewHistory", label: "View Full History button", booleanToggle: true },
];
const panels = {
  hero: { title: "Home hero", fields: hero, help: "Applies to the existing hero only. Hidden elements, links, and animation timing stay as configured." },
  monitoring: { title: "Home monitoring", fields: monitoring, help: "Labels and layout only. The check cadence, timestamps, availability, and retry behavior are unchanged." },
  cards: { title: "Home release card appearance", fields: cards, help: "Styles the existing release cards and grid. The carousel, gallery, inspection, and prices keep their native behavior." },
} as const;

function OverrideField({ id, field, current, effective, onCommit }: {
  id: string; field: Field; current: unknown; effective?: string; onCommit: (value: string | number | boolean | null) => void;
}) {
  const stored = typeof current === "string" || typeof current === "number" ? String(current) : "";
  const [pending, setPending] = useState(stored);
  const commit = () => {
    const trimmed = pending.trim();
    if (trimmed === stored) return;
    onCommit(!trimmed ? null : field.numeric ? Number(trimmed) : trimmed);
  };
  return (
    <div className="grid gap-1 text-xs">
      <label htmlFor={id}>{field.label}</label>
      {field.booleanToggle ? (
        <select id={id} aria-describedby={effective ? id + "-effective" : undefined} value={current === true ? "hide" : ""}
          onChange={event => onCommit(event.currentTarget.value === "hide" ? true : null)}
          className="w-full rounded-md border border-input bg-background px-2 py-1.5">
          <option value="">Show (Native default)</option>
          <option value="hide">Hide on Home</option>
        </select>
      ) : field.options ? (
        <select id={id} aria-describedby={effective ? id + "-effective" : undefined} value={stored}
          onChange={event => {
            const raw = event.currentTarget.value;
            onCommit(!raw ? null : field.numericOptions ? Number(raw) : raw);
          }}
          className="w-full rounded-md border border-input bg-background px-2 py-1.5">
          <option value="">{effective ? "Inherit" : "Use current page setting"}</option>
          {field.options.map(option => (
            <option key={option} value={option}>
              {field.key === "actionOrder" ? "Features action first" : field.key === "homeReleaseGridColumns" ? `${option} columns` : option.replace("-", " ")}
            </option>
          ))}
        </select>
      ) : (
        <Input id={id} type={field.numeric ? "number" : "text"} min={field.numeric ? 0 : undefined}
          max={field.numeric ? 360 : undefined} step={field.numeric ? 1 : undefined} maxLength={field.maxLength}
          placeholder={field.placeholder ?? "Use current page setting"} className="h-8 text-xs"
          value={pending} onChange={e => setPending(e.target.value)} onBlur={commit}
          onKeyDown={event => { if (event.key === "Enter" && !event.nativeEvent.isComposing) event.currentTarget.blur(); }} />
      )}
      {effective && <p id={id + "-effective"} className="text-muted-foreground">Effective: {effective}</p>}
    </div>
  );
}

export function StudioNativeHomeControls({ group, values, inheritedReleaseCount, onEdit }: {
  group: HomeControlGroup; values: Readonly<Record<string, unknown>>;
  inheritedReleaseCount?: number;
  onEdit: (key: string, value: string | number | boolean | null) => void;
}) {
  const uid = useId();
  const { title, fields, help } = panels[group];
  const effective: Readonly<Record<string, string>> | undefined = group === "cards" ? describeHomeReleaseCardStyle(values) : undefined;
  return (
    <StudioInspectorDisclosure disclosureId={`home-${group}`} className="min-w-0 rounded-lg border border-border bg-card p-2.5">
      <summary className="cursor-pointer text-xs font-semibold focus-visible:outline-2 focus-visible:outline-ring">{title}</summary>
      <fieldset className="mt-2 space-y-2">
        <legend className="sr-only">{title} settings</legend>
        <p className="text-xs font-medium text-foreground">Publishes here</p>
        <p className="text-xs text-muted-foreground">{help}</p>
        {group === "cards" && inheritedReleaseCount !== undefined && (
          <div className="grid gap-1 text-xs">
            <label htmlFor={uid + "-release-count"}>Home release card count</label>
            <select id={uid + "-release-count"} aria-describedby={uid + "-release-count-help"}
              value={typeof values.homeReleaseCount === "number" ? values.homeReleaseCount : ""}
              onChange={event => onEdit("homeReleaseCount", event.currentTarget.value ? Number(event.currentTarget.value) : null)}
              className="w-full rounded-md border border-input bg-background px-2 py-1.5">
              <option value="">Inherit page setting ({inheritedReleaseCount})</option>
              {Array.from({ length: 10 }, (_, index) => index + 1).map(count =>
                <option key={count} value={count}>{count}</option>)}
            </select>
            <p id={uid + "-release-count-help"} className="text-muted-foreground">
              Maximum shown: {typeof values.homeReleaseCount === "number" ? values.homeReleaseCount : inheritedReleaseCount}.
              Actual count depends on the available releases.
            </p>
          </div>
        )}
        {fields.map(field => (
          <OverrideField key={field.key + ":" + String(values[field.key] ?? "")} id={uid + "-" + field.key}
            field={field} current={values[field.key]} effective={effective?.[field.key]} onCommit={value => onEdit(field.key, value)} />
        ))}
      </fieldset>
    </StudioInspectorDisclosure>
  );
}
