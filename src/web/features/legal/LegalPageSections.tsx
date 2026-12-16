import type { ContactBannerHeight, NativeEditorialLayout } from "../../../shared/nativeEditorialLayout";
import { useEditorialCanvasMarker } from "@/components/common/EditorialCanvasSelection";
import { Link } from "@tanstack/react-router";
import { Fragment, type SyntheticEvent } from "react";
import { CreatorContactCard } from "@/features/about/CreatorContactCard";
import type { CreatorProfile, LegalPageContentConfig } from "@/lib/api";
import { safePageDestination } from "../../../shared/pageSections";
import { cn } from "@/lib/utils";
import { SiteIcon } from "@/components/common/SiteIcon";
import { getSpacingClasses, getSurfaceCardClass } from "@/components/common/pageLayoutPresets";
import { Card } from "@/components/ui/card";

function legalInline(text: string, previewMode: boolean) {
  return text.split(/(\*\*[^*\n]+\*\*|\[[^\]\n]+\]\([^)\n]+\))/g).map((part, index) => {
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={index}>{part.slice(2, -2)}</strong>;
    const link = /^\[([^\]]+)\]\(([^)]+)\)$/.exec(part);
    const destination = link && safePageDestination(link[2]);
    if (link && destination) {
      return previewMode ? <span role="link" aria-disabled="true" className="underline underline-offset-4" key={index}>{link[1]}</span>
        : <a href={destination} className="underline underline-offset-4" key={index}>{link[1]}</a>;
    }
    return <Fragment key={index}>{part}</Fragment>;
  });
}

function LegalBody({ text, previewMode }: { text: string; previewMode: boolean }) {
  return <div className="space-y-3">{text.split(/\n{2,}/).map((block, index) => {
    const lines = block.split("\n");
    return lines.every(line => line.startsWith("- "))
      ? <ul className="list-disc space-y-2 pl-5" key={index}>{lines.map((line, i) => <li key={i}>{legalInline(line.slice(2), previewMode)}</li>)}</ul>
      : <p className="whitespace-pre-line" key={index}>{legalInline(block, previewMode)}</p>;
  })}</div>;
}

function selectEmail(event: SyntheticEvent<HTMLSpanElement>) {
  const label = event.currentTarget;
  const selection = label?.ownerDocument.defaultView?.getSelection();
  if (!label || !selection) return;
  const range = label.ownerDocument.createRange();
  range.selectNodeContents(label);
  selection.removeAllRanges();
  selection.addRange(range);
}


export function LegalPageSections({
  kind,
  config,
  nativeLayout,
  contactBannerHeight,
  creator,
  anonymousCreatorMedia,
  previewMode = false,
}: {
  kind: "privacy" | "terms";
  config: LegalPageContentConfig;
  nativeLayout?: NativeEditorialLayout;
  contactBannerHeight?: ContactBannerHeight;
  creator?: CreatorProfile;
  anonymousCreatorMedia?: boolean;
  previewMode?: boolean;
}) {
  const canvasMarker = useEditorialCanvasMarker();
  const spacingPreset = nativeLayout?.spacing ?? config.spacingPreset;
  const spacing = getSpacingClasses(spacingPreset);
  const leftAligned = (nativeLayout?.alignment ?? config.sectionAlignment) !== "center";
  const width = nativeLayout?.width === "narrow" ? "max-w-3xl" : nativeLayout?.width === "wide" ? "max-w-5xl" : "max-w-4xl";

  const visibleSections = config.sections.filter(section => section.enabled !== false);
  const contactUrl = safePageDestination(config.contactUrl);

  return (
    <div
      className={cn(
        "mx-auto w-full min-w-0 px-4 sm:px-6 lg:px-8", width,
        spacingPreset === "compact"
          ? "py-8"
          : spacingPreset === "spacious"
            ? "py-16"
            : "py-12"
      )}
    >
      <Card className={cn("p-5 sm:p-8 lg:p-10", spacing.stackGap, nativeLayout?.surface && getSurfaceCardClass(nativeLayout.surface))}>
        {config.showHeader !== false && (
          <div className={cn("border-b border-border pb-6", !leftAligned && "text-center")}>

            <h1 {...canvasMarker("header", "Select page layout")} className=" text-2xl font-extrabold tracking-tight text-white sm:text-3xl">
              {config.heading}
            </h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Effective: {config.effectiveDate} &bull; {config.operatorName}{config.operatorCountry ? `, ${config.operatorCountry}` : ""}
            </p>
            {config.subheading && (
              <p className="mt-3 text-sm leading-relaxed text-zinc-300">{config.subheading}</p>
            )}
          </div>
        )}

        <div className="space-y-6 text-sm leading-relaxed text-zinc-300">
          {config.showSections !== false &&
            visibleSections.map((sec) => (
              <section key={sec.id} className="space-y-2">
                <h2 className="flex items-center gap-2 text-base font-semibold text-white sm:text-lg">
                  {sec.icon && (
                    <SiteIcon name={sec.icon} fallback="file-text" className="h-4 w-4 shrink-0 text-zinc-400" />
                  )}
                  <span>{sec.heading}</span>
                </h2>
                <LegalBody text={sec.body} previewMode={previewMode} />
              </section>
            ))}

          {config.showContact !== false && (
            <section className="space-y-2 border-t border-border pt-6">
              <h2 className="text-base font-semibold text-white sm:text-lg">
                {config.contactHeading ?? "Contact"}
              </h2>
              {config.contactText && <p className="whitespace-pre-line">{config.contactText}</p>}
              {config.contactEmail && <p><span role="button" tabIndex={0} className="select-all cursor-text break-all rounded underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2" onClick={selectEmail} onKeyDown={event => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); selectEmail(event); } }} title="Select email address">{config.contactEmail}</span></p>}
              {contactUrl && (previewMode ? <span role="link" aria-disabled="true" className="break-words underline underline-offset-4">{contactUrl}</span> : <a href={contactUrl} className="break-words underline underline-offset-4" target="_blank" rel="noopener noreferrer">{contactUrl}</a>)}
              <p className="mt-3">{previewMode ? <span role="link" aria-disabled="true" className="underline underline-offset-4">{kind === "privacy" ? "Terms of Service" : "Privacy Policy"}</span> : <Link to={kind === "privacy" ? "/terms-of-service" : "/privacy-policy"} className="underline underline-offset-4">{kind === "privacy" ? "Terms of Service" : "Privacy Policy"}</Link>}</p>
            </section>
          )}
        </div>
      </Card>
      {creator && config.showContact !== false && <CreatorContactCard creator={creator} heading="Contact Chase" embedded bannerHeight={contactBannerHeight} previewMode={previewMode} anonymousMedia={anonymousCreatorMedia} />}
    </div>
  );
}
