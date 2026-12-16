import { StudioInspectorDisclosure } from "./StudioInspectorDisclosure";
import { useId } from "react";
import type { NativeEditorialLayout, NativeEditorialLayoutPage } from "../../../shared/nativeEditorialLayout";

const panels = [
  { field: "width", label: "Content width", options: ["narrow", "standard", "wide"] },
  { field: "spacing", label: "Section spacing", options: ["compact", "standard", "spacious"] },
  { field: "alignment", label: "Heading alignment", options: ["left", "center"] },
  { field: "surface", label: "Card surface", options: ["elevated", "subtle", "bordered"] },
] as const;

export function StudioEditorialLayoutControls({ page, layout, onEdit }: {
  page: NativeEditorialLayoutPage;
  layout?: NativeEditorialLayout;
  onEdit: (field: keyof NativeEditorialLayout, value: string | null) => void;
}) {
  const title = page === "terms" ? "Terms" : page === "privacy" ? "Privacy" : "About";
  return <StudioNativeLayoutControls title={title} layout={layout} onEdit={onEdit} />;
}

export function StudioNativeLayoutControls({ title, layout, onEdit, fallback = false }: {
  title: string;
  layout?: NativeEditorialLayout;
  onEdit: (field: keyof NativeEditorialLayout, value: string | null) => void;
  fallback?: boolean;
}) {
  const uid = useId();
  return (
    <StudioInspectorDisclosure disclosureId="editorial-layout" className="min-w-0 rounded-lg border border-border bg-card p-2.5">
      <summary className="cursor-pointer text-xs font-semibold focus-visible:outline-2 focus-visible:outline-ring">
        {title} {fallback ? "fallback layout" : "page layout"}
      </summary>
      <fieldset className="mt-2 space-y-2">
        <legend className="sr-only">{title} page layout settings</legend>
        <p className="text-xs font-medium text-foreground">Publishes here</p>
        <p className="text-xs text-muted-foreground">{fallback ? "Changes affect appearance only. Access, status codes, wording, and actions stay the same." : "Changes affect presentation only. Existing wording, links, and contacts stay the same."}</p>
        {panels.map(({ field, label, options }) => (
          <div key={field} className="grid gap-1 text-xs">
            <label htmlFor={uid + "-" + field}>{label}</label>
            <select id={uid + "-" + field} value={layout?.[field] ?? ""}
              onChange={event => onEdit(field, event.currentTarget.value || null)}
              className="w-full rounded-md border border-input bg-background px-2 py-1.5">
              <option value="">{fallback ? "Use original fallback setting" : "Use current page setting"}</option>
              {options.map(option => <option key={option} value={option}>{option[0].toUpperCase() + option.slice(1)}</option>)}
            </select>
          </div>
        ))}
      </fieldset>
    </StudioInspectorDisclosure>
  );
}
