import { StudioInspectorDisclosure } from "./StudioInspectorDisclosure";
import { useRef, useState } from "react";
import { ArrowDown, ArrowUp, Eye, EyeOff, GripVertical } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  isNativeHomeSectionHidden,
  resolveHomeSectionOrder,
  type NativeHomeSections,
} from "../../../shared/nativeHomeSections";
import type { HomePageContentConfig, HomeSectionKey } from "../../../shared/presentation";

const builtInSections = {
  hero: { label: "Home hero", visibility: "showHero" },
  telemetry: { label: "Monitoring area", visibility: "showTelemetry" },
  community: { label: "Discord community", visibility: "showCommunity" },
  listings: { label: "Recent releases", visibility: "showListingsSection" },
  features: { label: "Feature highlights", visibility: "showFeaturesSection" },
  slash_commands: { label: "Slash commands", visibility: "showSlashCommands" },
} as const satisfies Record<HomeSectionKey, { label: string; visibility: keyof HomePageContentConfig }>;

function describeSection(home: HomePageContentConfig, key: string) {
  if (Object.hasOwn(builtInSections, key)) {
    const { label, visibility } = builtInSections[key as HomeSectionKey];
    return { label, enabled: home[visibility] !== false };
  }
  const extra = home.extraSections?.find(section => key === "extra:" + section.id);
  return { label: extra?.title || "Additional section", enabled: extra?.enabled === true };
}

export function StudioNativeHomeSections({
  home,
  sections,
  onChange,
}: {
  home: HomePageContentConfig;
  sections?: NativeHomeSections;
  onChange: (sections: NativeHomeSections | null) => void;
}) {
  const order = resolveHomeSectionOrder(home, sections);
  const dragging = useRef<string | null>(null);
  const [dropTarget, setDropTarget] = useState<string | null>(null);
  const [announcement, setAnnouncement] = useState("");

  const move = (key: string, index: number) => {
    const from = order.indexOf(key);
    if (from === index || from < 0 || index < 0 || index >= order.length) return;
    const arranged = [...order];
    arranged.splice(from, 1);
    arranged.splice(index, 0, key);
    onChange({ ...sections, order: arranged });
    setAnnouncement(describeSection(home, key).label + " moved to position " + (index + 1) + ".");
  };

  const toggleVisibility = (key: string) => {
    const hidden = new Set(sections?.hidden);
    const label = describeSection(home, key).label;
    const show = hidden.delete(key);
    if (!show) hidden.add(key);
    onChange(hidden.size || sections?.order?.length ? { ...sections, hidden: [...hidden] } : null);
    setAnnouncement(show ? label + " follows page visibility settings." : label + " hidden.");
  };

  const clearDrag = () => {
    dragging.current = null;
    setDropTarget(null);
  };

  return (
    <StudioInspectorDisclosure disclosureId="home-sections" className="min-w-0 rounded-lg border border-border bg-card p-2.5">
      <summary className="cursor-pointer text-xs font-semibold focus-visible:outline-2 focus-visible:outline-ring">
        Home section layout
      </summary>
      <p className="mt-2 text-xs text-muted-foreground">
        Move or hide existing sections. The community section appears when an invite is available.
      </p>
      {order.length ? (
        <ol className="mt-2 space-y-1.5">
          {order.map((key, index) => {
            const { label, enabled } = describeSection(home, key);
            const hidden = isNativeHomeSectionHidden(sections, key);
            return (
              <li
                key={key}
                className={cn("flex flex-wrap items-center justify-between gap-1 rounded-md border border-border p-1.5",
                  dropTarget === key && "border-ring bg-muted")}
                onDragOver={event => {
                  if (!dragging.current || dragging.current === key) return;
                  event.preventDefault();
                  event.dataTransfer.dropEffect = "move";
                  setDropTarget(key);
                }}
                onDragLeave={event => {
                  if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
                  if (dropTarget === key) setDropTarget(null);
                }}
                onDrop={event => {
                  if (!dragging.current) return;
                  event.preventDefault();
                  move(dragging.current, index);
                  clearDrag();
                }}
              >
                <div className="flex min-w-0 items-center gap-1">
                  <span
                    draggable
                    aria-hidden="true"
                    className="hidden cursor-grab px-1 sm:block"
                    onDragStart={event => {
                      dragging.current = key;
                      event.dataTransfer.effectAllowed = "move";
                      event.dataTransfer.setData("text/plain", key);
                    }}
                    onDragEnd={clearDrag}
                  >
                    <GripVertical className="size-4 text-muted-foreground" />
                  </span>
                  <div className="min-w-0 break-words text-xs">
                    <div>{label}</div>
                    {(!enabled || hidden) && (
                      <div className="text-muted-foreground">
                        {hidden ? "Hidden in this layout" : "Hidden in page settings"}
                      </div>
                    )}
                  </div>
                </div>
                <div className="flex items-center gap-0.5">
                  <Button type="button" size="icon" variant="ghost"
                    aria-label={"Move " + label + " up"} aria-disabled={index === 0}
                    className="aria-disabled:opacity-40" onClick={() => move(key, index - 1)}>
                    <ArrowUp aria-hidden="true" className="size-4" />
                  </Button>
                  <Button type="button" size="icon" variant="ghost"
                    aria-label={"Move " + label + " down"} aria-disabled={index === order.length - 1}
                    className="aria-disabled:opacity-40" onClick={() => move(key, index + 1)}>
                    <ArrowDown aria-hidden="true" className="size-4" />
                  </Button>
                  <Button type="button" size="icon" variant="ghost"
                    aria-label={hidden ? "Use page visibility for " + label : "Hide " + label}
                    onClick={() => toggleVisibility(key)}>
                    {hidden ? <EyeOff aria-hidden="true" className="size-4" /> : <Eye aria-hidden="true" className="size-4" />}
                  </Button>
                </div>
              </li>
            );
          })}
        </ol>
      ) : <p className="mt-2 text-xs text-muted-foreground">This Home layout has no configured sections.</p>}
      <Button type="button" variant="outline" size="sm" className="mt-2 aria-disabled:opacity-40"
        aria-disabled={!sections} onClick={() => {
          if (!sections) return;
          onChange(null);
          setAnnouncement("Section order and visibility restored from page settings.");
        }}>
        Restore page layout
      </Button>
      <p role="status" className="sr-only">{announcement}</p>
    </StudioInspectorDisclosure>
  );
}
