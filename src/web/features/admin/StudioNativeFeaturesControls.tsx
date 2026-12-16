import { StudioInspectorDisclosure } from "./StudioInspectorDisclosure";
import { useId } from "react";
import type { SiteGraphDocument } from "../../../shared/pageGraph";
import {
  getNativeFeaturesPresentationAnchor, nativeFeaturesGalleryFields, sanitizeNativeFeaturesSectionAppearance,
  type NativeFeaturesPresentationKind, type NativeFeaturesSectionAppearance,
} from "../../../shared/nativeFeaturesPresentation";

const sections = {
  header: "Features heading",
  previews: "Discord preview tabs",
  workflow: "How it works",
  metadata_demo: "Metadata example",
  galleries: "Vehicle galleries",
  widget_showcase: "Standalone widget",
  archive_showcase: "Drop archive",
  server_controls: "Server setup controls",
  capabilities: "Capabilities",
  slash_commands: "Slash commands",
  cta: "Closing call to action",
} satisfies Record<NativeFeaturesPresentationKind, string>;

const fields = {
  width: ["narrow", "standard", "wide"],
  spacing: ["compact", "standard", "spacious"],
  surface: ["plain", "muted"],
} as const;
const galleryFieldLabels = {
  galleryImageFit: "Gallery image fit",
  galleryImageFocus: "Gallery focal position",
  galleryThumbnailFit: "Thumbnail image fit",
} as const;
const allFields = { ...fields, ...nativeFeaturesGalleryFields };
const choiceLabels: Record<string,string> = { cover: "Crop to fill", contain: "Show whole image" };

export function StudioNativeFeaturesControls({ graph, onEdit }: {
  graph: SiteGraphDocument;
  onEdit: (section: NativeFeaturesPresentationKind, field: keyof NativeFeaturesSectionAppearance, value: string | null) => void;
}) {
  const uid = useId();
  const active = (Object.keys(sections) as NativeFeaturesPresentationKind[]).flatMap(section => {
    const node = getNativeFeaturesPresentationAnchor(graph, section);
    return node ? [{ section, values: sanitizeNativeFeaturesSectionAppearance(node.props.nativeFeaturesAppearance, section) ?? {} }] : [];
  });
  if (!active.length) return null;
  return <StudioInspectorDisclosure disclosureId="features" className="min-w-0 rounded-lg border border-border bg-card p-2.5">
    <summary className="cursor-pointer text-xs font-semibold focus-visible:outline-2 focus-visible:outline-ring">Features section appearance</summary>
    <p className="mt-2 text-xs text-muted-foreground">Style sections already on the page. The content, order and behavior stay unchanged.</p>
    <div className="mt-2 space-y-1.5">
      {active.map(({ section, values }) => <StudioInspectorDisclosure disclosureId={`features-${section}`} key={section} className="rounded-md border border-border p-2">
        <summary className="cursor-pointer text-xs font-medium focus-visible:outline-2 focus-visible:outline-ring">{sections[section]}</summary>
        <fieldset className="mt-2 space-y-2">
          <legend className="sr-only">{sections[section]} appearance</legend>
          <p className="text-xs font-medium text-foreground">Publishes here</p>
          {(Object.keys(section === "galleries" ? allFields : fields) as (keyof NativeFeaturesSectionAppearance)[]).map(field => {
            const id = uid + "-" + section + "-" + field;
            return <div key={field} className="grid gap-1 text-xs">
              <label htmlFor={id} className="capitalize">{galleryFieldLabels[field as keyof typeof galleryFieldLabels] ?? field}</label>
              <select id={id} value={values[field] ?? ""} onChange={event => onEdit(section, field, event.currentTarget.value || null)}
                className="w-full rounded-md border border-input bg-background px-2 py-1.5">
                <option value="">Use current page setting</option>
                {allFields[field].map(option => <option key={option} value={option}>{choiceLabels[option] ?? option}</option>)}
              </select>
            </div>;
          })}
        </fieldset>
      </StudioInspectorDisclosure>)}
    </div>
  </StudioInspectorDisclosure>;
}
