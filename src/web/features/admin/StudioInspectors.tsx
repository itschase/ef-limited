import { CHANGELOG_NATIVE_DOCUMENT, CHANGELOG_NATIVE_HEADING, CHANGELOG_NATIVE_LIMIT, changelogNativeFields, getNativeChangelogHeading } from "../../../shared/nativeChangelogPresentation";
import { graphMediaFits, graphMediaFocalPositions, projectGraphMediaPlacement } from "../../../shared/graphMediaPlacement";
import { useEffect, useId, useRef, useState } from "react";
import {
  AlertTriangle,
  Clock,
  Eye,
  Layers,
  MessageSquarePlus,
  Paintbrush,
  ShieldCheck,
} from "lucide-react";
import type {
  AudienceRole,
  GraphNode,
  PageGraphDocument,
  RuntimeViewState,
  SiteGraphDocument,
  SlotOverrideMode,
  ValueDisposition,
  ViewportBreakpoint,
} from "../../../shared/pageGraph";
import { sanitizeContactBannerHeight } from "../../../shared/nativeEditorialLayout";
import { historyNativeFields, historyNativeMarker } from "../../../shared/historyNativePresentation";
import { classifyStudioInspector } from "../../../shared/studioInspectorApplicability";
import { projectFeaturesWidgetProps } from "../../../shared/featuresWidgetPresentation";
import { collectChildSlotNames, resolveComponentDefinition } from "../../../shared/graphResolution";
import { planStudioComponentUpgrade } from "../../../shared/studioComponentUpgrade";
import { compileNodeStyles } from "../../../shared/styleCompiler";
import { evaluateCalculation, formatBoundValue, PROVIDER_CAPABILITY_REGISTRY } from "../../../shared/dataBindings";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

function NativePublicationLabel() {
  return <span className="ml-2 text-[10px] font-normal text-emerald-300">Applies on publish</span>;
}
function ComposedInput({
  value,
  onCommit,
  ...props
}: Omit<React.ComponentProps<typeof Input>, "value" | "onChange"> & {
  value: string;
  onCommit: (next: string) => void;
}) {
  const composingRef = useRef(false);
  const [draft, setDraft] = useState(value);
  useEffect(() => {
    if (!composingRef.current) setDraft(value);
  }, [value]);
  return (
    <Input
      {...props}
      value={draft}
      onCompositionStart={() => {
        composingRef.current = true;
      }}
      onCompositionEnd={(e) => {
        composingRef.current = false;
        const nextVal = e.currentTarget.value;
        setDraft(nextVal);
        onCommit(nextVal);
      }}
      onChange={(e) => {
        const nextVal = e.target.value;
        setDraft(nextVal);
        if (!composingRef.current) onCommit(nextVal);
      }}
    />
  );
}

function ComposedTextarea({
  value,
  onCommit,
  ...props
}: Omit<React.ComponentProps<"textarea">, "value" | "onChange"> & {
  value: string;
  onCommit: (next: string) => void;
}) {
  const composingRef = useRef(false);
  const [draft, setDraft] = useState(value);
  useEffect(() => {
    if (!composingRef.current) setDraft(value);
  }, [value]);
  return (
    <textarea
      {...props}
      value={draft}
      onCompositionStart={() => {
        composingRef.current = true;
      }}
      onCompositionEnd={(e) => {
        composingRef.current = false;
        const nextVal = e.currentTarget.value;
        setDraft(nextVal);
        onCommit(nextVal);
      }}
      onChange={(e) => {
        const nextVal = e.target.value;
        setDraft(nextVal);
        if (!composingRef.current) onCommit(nextVal);
      }}
    />
  );
}

export function StudioInspectors({
  graph,
  document,
  node,
  breakpoint,
  previewAudience,
  previewState,
  simulatedNowMs,
  onChangeAudience,
  onChangeRuntimeState,
  onChangeSimulatedNow,
  onUpdateNode,
  onSetSlotOverride,
  onSetInstanceVariant,
  onCaptureInstanceVariant,
  onPreviewInstanceUpgrade,
  onUpgradeInstance,
  upgradingPreviewNodeId,
  onUpdateCuratedAnnotation,
}: {
  graph: SiteGraphDocument;
  document: PageGraphDocument | undefined;
  node: GraphNode | undefined;
  breakpoint: ViewportBreakpoint;
  previewAudience: AudienceRole;
  previewState: RuntimeViewState;
  simulatedNowMs: number | undefined;
  onChangeAudience: (a: AudienceRole) => void;
  onChangeRuntimeState: (s: RuntimeViewState) => void;
  onChangeSimulatedNow: (ts: number | undefined) => void;
  onUpdateNode: (params: {
    nodeId: string;
    label?: string;
    patchProps?: Record<string, unknown>;
    patchStyles?: Partial<NonNullable<GraphNode["styles"]>>;
    patchFields?: Partial<GraphNode>;
  }) => void;
  onSetSlotOverride?: (nodeId: string, slotName: string, mode: SlotOverrideMode) => void;
  onSetInstanceVariant: (nodeId: string, variantId: string | null) => void;
  onCaptureInstanceVariant?: (nodeId: string, label: string) => void;
  onPreviewInstanceUpgrade?: (nodeId: string | null) => void;
  onUpgradeInstance?: (nodeId: string, expectedFromVersion: number, expectedToVersion: number, expectedReceipt: string) => void;
  upgradingPreviewNodeId?: string | null;
  onUpdateCuratedAnnotation: (listingId: string, patch: { editorialBadge?: string; ownerNote?: string; attribution?: string }) => void;
}) {
  const uid = useId();
  const applicability = classifyStudioInspector(graph, document, node);
  const isChangelogHeader = document?.id === CHANGELOG_NATIVE_DOCUMENT && node?.id === CHANGELOG_NATIVE_HEADING;
  const canEditChangelogHeader = isChangelogHeader && getNativeChangelogHeading(graph) === node;
  const historyFields = document && node ? historyNativeFields(document.id, node.id) : [];
  const historyFieldNames = new Set(historyFields.map(field => field.prop));
  const isHomeReleaseSection = document?.routeId === "route-home" && node?.id === "home-listings-section";
  const isHomeReleaseCollection = document?.routeId === "route-home" && node?.id === "home-listings-collection";
  const [responsive, setResponsive] = useState(false);
  const variantDefinition = resolveComponentDefinition(graph, node?.definitionRef).definition;
  const [reviewedUpgrade, setReviewedUpgrade] = useState<string | null>(null);
  const reviewUpgradeButton = useRef<HTMLButtonElement>(null);
  const latestVersion = node?.definitionRef ? graph.definitions[node.definitionRef.definitionId]?.version : undefined;
  const canReviewUpgrade = Boolean(node?.definitionRef && latestVersion !== undefined &&
    latestVersion > node.definitionRef.version && document && onPreviewInstanceUpgrade && onUpgradeInstance);
  const upgradeKey = canReviewUpgrade && node && document
    ? JSON.stringify([document.id, node.id, node.definitionRef?.version, latestVersion]) : null;
  const reviewOpen = upgradeKey !== null && reviewedUpgrade === upgradeKey;
  const upgradePlan = reviewOpen && node && document
    ? planStudioComponentUpgrade(graph, { documentId: document.id, nodeId: node.id, synthetic: graph.isSyntheticSandbox })
    : undefined;
  const variants = variantDefinition?.variantPresets ?? [];
  const selectedPreset = variants.find((preset) => preset.id === node?.variantId);
  const [variantDraft, setVariantDraft] = useState<{ documentId?: string; nodeId: string; label: string } | null>(null);
  const variantDraftLabel = variantDraft && variantDraft.nodeId === node?.id &&
    variantDraft.documentId === document?.id ? variantDraft.label : "";
  const hasLocalStyles = Boolean(node?.styles && Object.values(node.styles).some((value) => value !== undefined));
  const styles = responsive ? node?.responsiveStyles?.[breakpoint] : node?.styles;
  function changeStyle(patch: NonNullable<GraphNode["styles"]>) {
    if (!node) return;
    if (!responsive) {
      onUpdateNode({ nodeId: node.id, patchStyles: patch });
      return;
    }
    onUpdateNode({
      nodeId: node.id,
      label: "Edit " + breakpoint + " styles",
      patchFields: { responsiveStyles: {
        ...node.responsiveStyles,
        [breakpoint]: { ...styles, ...patch },
      } },
    });
  }
  const [noteText, setNoteText] = useState("");
  const [annotationListingId, setAnnotationListingId] = useState("7815813");

  const slotNames =
    node && document
      ? collectChildSlotNames({
          graph,
          scopeNodesById: document.nodes,
          parentNode: node,
        })
      : [];

  const compiled = node
    ? compileNodeStyles(node, {
        breakpoint,
        tokens: graph.tokenSets,
        activeTokenSetId: graph.activeTokenSetId,
        sharedClasses: graph.sharedClasses,
        definitions: graph.definitions,
      })
    : null;

  const sampleCalc = evaluateCalculation(
    {
      id: "calc-preview",
      label: "Sell-out duration",
      op: "duration_between",
      inputs: ["detectedAt", "soldOutAt"],
      outputType: "duration",
    },
    { detectedAt: 1796000000000, soldOutAt: null },
    previewAudience,
  );

  const zeroFormat = formatBoundValue(0, { kind: "currency", currency: "USD", zeroText: "$0.00 (Free)" });
  const missingFormat = formatBoundValue(null, { kind: "currency", currency: "USD", emptyText: "Unknown" });

  return (
    <div className="flex h-full flex-col gap-3 rounded-xl border border-border bg-card p-3 overflow-y-auto thin-scrollbar">
      {/* Live Audience × State Switcher (D18) */}
      <div className="space-y-2 rounded-lg border border-border bg-zinc-950/75 p-2.5 text-xs">
        <div className="flex items-center justify-between font-semibold text-zinc-200">
          <span className="flex items-center gap-1.5">
            <Eye className="h-3.5 w-3.5 text-zinc-400" aria-hidden="true" />
            Simulator: Role &amp; State
          </span>
        </div>
        <div className="grid grid-cols-2 gap-1.5">
          <Select value={previewAudience} onValueChange={(v) => onChangeAudience(v as AudienceRole)}>
            <SelectTrigger className="h-7 text-[11px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="anonymous">Anonymous Guest</SelectItem>
              <SelectItem value="member">Signed-In Member</SelectItem>
              <SelectItem value="manager">Server Manager</SelectItem>
              <SelectItem value="admin">Master Admin</SelectItem>
            </SelectContent>
          </Select>
          <Select value={previewState} onValueChange={(v) => onChangeRuntimeState(v as RuntimeViewState)}>
            <SelectTrigger className="h-7 text-[11px]">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="default">Default Live</SelectItem>
              <SelectItem value="loading">Loading</SelectItem>
              <SelectItem value="empty">Empty</SelectItem>
              <SelectItem value="stale">Saved Archive</SelectItem>
              <SelectItem value="unavailable">Unavailable</SelectItem>
              <SelectItem value="denied">Access Denied</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="flex items-center justify-between gap-2 text-[10px] text-muted-foreground">
          <span className="flex items-center gap-1">
            <Clock className="h-3 w-3" aria-hidden="true" />
            Simulated Clock
          </span>
          <button
            type="button"
            onClick={() => onChangeSimulatedNow(simulatedNowMs ? undefined : 1796086400000)}
            className="rounded border border-border px-1.5 py-0.5 text-zinc-300 hover:bg-zinc-800 cursor-pointer"
          >
            {simulatedNowMs ? "Reset Live" : "Pin Future Drop"}
          </button>
        </div>
      </div>

      {!node || !document ? (
        <div className="rounded-lg border border-dashed border-border p-6 text-center text-xs text-muted-foreground">
          Select any element in the outline or preview canvas to inspect Content, Styles, and Data bindings.
        </div>
      ) : (
        <Tabs defaultValue="content" className="flex min-h-0 flex-1 flex-col">
          <TabsList className="grid w-full grid-cols-3">
            <TabsTrigger value="content" className="text-[11px]">Content</TabsTrigger>
            <TabsTrigger value="styles" className="text-[11px]">Styles</TabsTrigger>
            <TabsTrigger value="data" className="text-[11px]">Data &amp; Rules</TabsTrigger>
          </TabsList>

          {/* TAB 1: CONTENT INSPECTOR */}
          <TabsContent value="content" className="mt-3 space-y-3 text-xs">
            <p className="text-muted-foreground">
              {applicability.general === "custom-published"
                ? "Custom page: layout and content apply on publish, subject to route access and visibility."
                : "Unmarked controls edit the Studio composition only. Marked controls apply to the native page on publish."}
              {applicability.manageChangelog && " Release notes are managed in Manage Release Notes."}
            </p>
            <div className="space-y-1">
              <Label htmlFor={`${uid}-label`} className="text-[11px]">Element Label (Outline)</Label>
              <ComposedInput
                id={`${uid}-label`}
                className="h-8 text-xs"
                value={node.name}
                onCommit={(nextName) => {
                  onUpdateNode({
                    nodeId: node.id,
                    label: `Rename ${node.name}`,
                    patchFields: { name: nextName },
                  });
                }}
              />
            </div>

            {/* Tri-state Disposition (D13) */}
            <div className="space-y-1">
              <Label htmlFor={`${uid}-disposition`} className="text-[11px]">Visibility &amp; Value Disposition</Label>
              <Select
                value={node.disposition}
                onValueChange={(v) =>
                  onUpdateNode({
                    nodeId: node.id,
                    label: `Set disposition (${v})`,
                    patchFields: { disposition: v as ValueDisposition },
                  })
                }
              >
                <SelectTrigger id={`${uid}-disposition`} className="h-8 text-xs">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="authored">Authored (Rendered)</SelectItem>
                  <SelectItem value="explicit_blank">Explicit Blank (Hidden Cleanly)</SelectItem>
                  <SelectItem value="inherited">Inherited From Definition</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Named Slot Override Modes (inherit / replace / blank) */}
            {onSetSlotOverride && (node.definitionRef || node.kind === "collection" || node.kind === "release_card") && (
              <div className="space-y-1.5 rounded-lg border border-border bg-zinc-950/60 p-2.5">
                <span className="block text-[11px] font-semibold text-zinc-200">Named Slot Overrides</span>
                {(node.kind === "collection" ? ["itemTemplate"] : slotNames).map((slotKey) => {
                  const slotInputId = `${uid}-slot-${slotKey}`;
                  const currentMode = node.slotOverrides?.[slotKey]?.mode || (node.definitionRef ? "inherit" : "replace");
                  return (
                    <div key={slotKey} className="grid grid-cols-[1fr_auto] items-center gap-2">
                      <Label htmlFor={slotInputId} className="font-mono text-[10px] text-zinc-300">
                        {slotKey}
                      </Label>
                      <Select
                        value={currentMode}
                        onValueChange={(mode) => onSetSlotOverride(node.id, slotKey, mode as SlotOverrideMode)}
                      >
                        <SelectTrigger id={slotInputId} className="h-7 w-28 text-[10px]">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="inherit">Inherit</SelectItem>
                          <SelectItem value="replace">Authored</SelectItem>
                          <SelectItem value="blank">Explicit Blank</SelectItem>
                        </SelectContent>
                      </Select>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Heading level decoupled from visual scale (B10/C18) */}
            {node.kind === "heading" && (
              <div className="space-y-1">
                <Label htmlFor={`${uid}-heading-level`} className="text-[11px]">Semantic Heading Level</Label>
                <Select
                  value={String(node.headingLevel || 2)}
                  onValueChange={(v) =>
                    onUpdateNode({
                      nodeId: node.id,
                      patchFields: { headingLevel: Number(v) as 1 | 2 | 3 | 4 | 5 | 6 },
                    })
                  }
                >
                  <SelectTrigger id={`${uid}-heading-level`} className="h-8 text-xs">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {[1, 2, 3, 4, 5, 6].map((lvl) => (
                      <SelectItem key={lvl} value={String(lvl)}>
                        h{lvl} {lvl === 1 ? "(Main Page Title)" : ""}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            )}

            {(node.kind === "image" || node.kind === "gallery") && applicability.general === "custom-published" && (
              <fieldset className="space-y-2 rounded-md border border-border p-2">
                <legend className="px-1 text-[11px]">Media framing</legend>
                {([
                  ["graphMediaFit", "Image fit", graphMediaFits, "Use original fit"],
                  ["graphMediaFocalPosition", "Focal position", graphMediaFocalPositions, "Use original focus"],
                ] as const).map(([prop, label, choices, inherit]) => {
                  const id = `${uid}-${prop}`;
                  return (
                    <div key={prop} className="space-y-1">
                      <Label htmlFor={id} className="text-[11px]">{label}</Label>
                      <Select value={projectGraphMediaPlacement(node)[prop] ?? "__inherit__"} disabled={node.locked}
                        onValueChange={value => onUpdateNode({ nodeId: node.id, patchProps: { [prop]: value === "__inherit__" ? null : value } })}>
                        <SelectTrigger id={id} className="h-8 text-xs"><SelectValue /></SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__inherit__">{inherit}</SelectItem>
                          {choices.map(choice => <SelectItem key={choice} value={choice}>{choice[0].toUpperCase() + choice.slice(1)}</SelectItem>)}
                        </SelectContent>
                      </Select>
                    </div>
                  );
                })}
              </fieldset>
            )}

            {canEditChangelogHeader && (
              <fieldset className="space-y-2 rounded-md border border-border p-2">
                <legend className="px-1 text-xs font-medium">Changelog heading and introduction <NativePublicationLabel /></legend>
                <p className="text-xs text-muted-foreground">This title and introduction are included in public website settings, even though release notes require sign-in. Leave inherited to keep the current Website Settings copy.</p>
                {changelogNativeFields.map(([prop, field, label]) => {
                  const inputId = uid + "-" + prop;
                  const value = node.props[prop];
                  const inherited = typeof value !== "string";
                  return <div className="space-y-1" key={prop}>
                    <Label htmlFor={inputId} className="text-[11px]">{label}</Label>
                    <ComposedTextarea id={inputId} rows={field === "changelogHeading" ? 2 : 3}
                      value={inherited ? "" : value} maxLength={CHANGELOG_NATIVE_LIMIT} disabled={node.locked}
                      placeholder="Use current Website Settings copy"
                      onCommit={next => onUpdateNode({ nodeId: node.id,
                        patchProps: { [prop]: field === "changelogHeading" && !next.trim() ? null : next } })}
                      className="flex w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-xs text-foreground select-text" />
                    {!inherited && <Button type="button" variant="outline" size="sm" disabled={node.locked}
                      onClick={() => onUpdateNode({ nodeId: node.id, patchProps: { [prop]: null } })}>Use Website Settings {field === "changelogHeading" ? "title" : "introduction"}</Button>}
                  </div>;
                })}
              </fieldset>
            )}

            {/* Common text / heading props */}
            {!isChangelogHeader && !historyFieldNames.has("text") && typeof node.props.text === "string" && (
              <div className="space-y-1">
                <Label htmlFor={`${uid}-primary-text`} className="text-[11px]">Primary Text</Label>
                <ComposedTextarea
                  id={`${uid}-primary-text`}
                  rows={3}
                  value={node.props.text}
                  onCommit={(text) => onUpdateNode({ nodeId: node.id, patchProps: { text } })}
                  className="flex w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-xs text-foreground select-text"
                />
              </div>
            )}

            {node.kind === "section" && ([
              ["sectionBadge", "Section badge", "homeReleaseBadgeAuthored"],
              ["sectionTitle", "Section title", "homeReleaseTitleAuthored"],
              ["sectionSubtitle", "Section subtitle", "homeReleaseSubtitleAuthored"],
              ["archiveEmptyTitle", "No vehicles title", "homeReleaseEmptyTitleAuthored"],
              ["archiveEmptyDescription", "No vehicles description", "homeReleaseEmptyDescriptionAuthored"],
            ] as const).map(([field, label, homeIntent]) => {
              if ((field === "archiveEmptyTitle" || field === "archiveEmptyDescription") && !applicability.homeReleaseHeading) return null;
              const value = node.props[field];
              if (typeof value !== "string") return null;
              const inputId = uid + "-" + field;
              return (
                <div key={field} className="space-y-1">
                  <Label htmlFor={inputId} className="text-[11px]">{label}</Label>{applicability.homeReleaseHeading && <NativePublicationLabel />}
                  <ComposedTextarea id={inputId} rows={field === "sectionSubtitle" || field === "archiveEmptyDescription" ? 3 : 1}
                    value={value}
                    onCommit={(copy) => onUpdateNode({ nodeId: node.id, patchProps: isHomeReleaseSection ? { [field]: copy, [homeIntent]: true } : { [field]: copy } })}
                    className="flex w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-xs text-foreground"
                  />
                </div>
              );
            })}

            {applicability.editorialContact && (
              <div className="space-y-1">
                <Label htmlFor={uid + "-contact-banner"} className="text-[11px]">Contact banner height</Label>
                <NativePublicationLabel />
                <Select disabled={node.locked} value={sanitizeContactBannerHeight(node.props.nativeContactBannerHeight) ?? "inherit"}
                  onValueChange={(value) => onUpdateNode({
                    nodeId: node.id,
                    label: value === "inherit" ? "Reset contact banner height" : "Change contact banner height",
                    patchProps: { nativeContactBannerHeight: sanitizeContactBannerHeight(value) ?? null },
                  })}>
                  <SelectTrigger id={uid + "-contact-banner"} className="h-8 text-xs"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="inherit">Use original height (160 px)</SelectItem>
                    <SelectItem value="compact">Compact (128 px)</SelectItem>
                    <SelectItem value="spacious">Spacious (192 px)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}

            {historyFields.length > 0 && (
              <fieldset className="space-y-2 rounded-md border border-border p-2">
                <legend className="px-1 text-xs font-medium">History page presentation{applicability.history && <NativePublicationLabel />}</legend>
                {historyFields.map((spec) => {
                  const { prop, label, type } = spec;
                  const id = uid + "-history-" + prop;
                  const commit = (value: string | boolean) => onUpdateNode({
                    nodeId: node.id,
                    patchProps: { [prop]: value, [historyNativeMarker(prop)]: true },
                  });
                  if (type === "boolean") return (
                    <div key={prop} className="flex items-center justify-between gap-2">
                      <Label htmlFor={id} className="text-[11px]">{label}</Label>
                      <Switch id={id} checked={node.props[prop] !== false} onCheckedChange={commit} />
                    </div>
                  );
                  if (spec.type === "choice") {
                    const inherited = "__inherit__";
                    const choices = spec.choices;
                    const stored = node.props[historyNativeMarker(prop)] === true ? node.props[prop] : undefined;
                    const value = typeof stored === "string" && choices.includes(stored) ? stored : inherited;
                    const choiceLabels: Record<string, string> = {
                      tight: "Compact (16 px)",
                      roomy: "Spacious (32 px)",
                      media: "Over the vehicle image",
                      "before-title": "Before the title",
                      "after-title": "After the title",
                      "after-times": "After the timestamps",
                      "before-times": "Before the timestamps",
                      "before-summary": "Before the summary",
                      "after-summary": "After the summary",
                      hidden: "Hidden",
                    };
                    return (
                      <div key={prop} className="space-y-1">
                        <Label htmlFor={id} className="text-[11px]">{label}</Label>
                        <Select value={value} disabled={node.locked} onValueChange={(next) => {
                          if (next === inherited) {
                            onUpdateNode({
                              nodeId: node.id,
                              label: `Reset ${label.toLowerCase()}`,
                              patchProps: { [prop]: null, [historyNativeMarker(prop)]: false },
                            });
                          } else if (choices.includes(next)) {
                            commit(next);
                          }
                        }}>
                          <SelectTrigger id={id} className="h-8 text-xs"><SelectValue /></SelectTrigger>
                          <SelectContent>
                            <SelectItem value={inherited}>{spec.inheritedLabel ?? (prop === "historyGridGap" ? "Use original spacing (24 px)" : "Use original placement")}</SelectItem>
                            {choices.map(choice => <SelectItem key={choice} value={choice}>{spec.choiceLabels?.[choice] ?? choiceLabels[choice] ?? choice}</SelectItem>)}
                          </SelectContent>
                        </Select>
                      </div>
                    );
                  }
                  const value = typeof node.props[prop] === "string" ? node.props[prop] : "";
                  return (
                    <div key={prop} className="space-y-1">
                      <Label htmlFor={id} className="text-[11px]">{label}</Label>
                      <ComposedInput id={id} value={value} maxLength={1000} onCommit={commit} className="h-8 text-xs" />
                    </div>
                  );
                })}
              </fieldset>
            )}
            {(node.props.featuresExampleMode === "widget" || node.props.featuresExampleMode === "in_stock" || node.props.featuresExampleMode === "sold_out") && ([
              ["exampleTitle", node.props.featuresExampleMode === "widget" ? "Widget title" : "Announcement title prefix", 200],
              ["exampleSubtitle", node.props.featuresExampleMode === "widget" ? "Widget subtitle" : "Availability heading", 500],
              ["exampleFooter", "Example footer", 500],
            ] as const).map(([field, label, maxLength]) => {
              const inputId = uid + "-" + field;
              const value = typeof node.props[field] === "string" ? node.props[field] : "";
              const mode = node.props.featuresExampleMode;
              const projected = mode === "widget" || mode === "in_stock" || mode === "sold_out"
                ? projectFeaturesWidgetProps(node.props, mode) : {};
              const invalid = Boolean(value.trim() && projected[field] === undefined);
              return (
                <div key={field} className="space-y-1">
                  <Label htmlFor={inputId} className="text-[11px]">{label}</Label>{applicability.featuresExample && <NativePublicationLabel />}
                  <ComposedInput id={inputId} className="h-8 text-xs"
                    value={value}
                    maxLength={maxLength}
                    aria-invalid={invalid || undefined}
                    aria-describedby={invalid ? inputId + "-error" : undefined}
                    placeholder="Use Discord template text"
                    onCommit={(next) => onUpdateNode({ nodeId: node.id, patchProps: { [field]: next } })} />
                  {invalid && <p id={inputId + "-error"} className="text-xs text-destructive">
                    Use text without links or angle brackets. This preview uses the Discord template until the override is valid.
                  </p>}
                </div>
              );
            })}
            {typeof node.props.exampleAccentColor === "string" && (
              <div className="space-y-1">
                <Label htmlFor={uid + "-example-accent"} className="text-[11px]">Example accent (#RRGGBB)</Label>{applicability.featuresExample && <NativePublicationLabel />}
                <ComposedInput id={uid + "-example-accent"} className="h-8 text-xs"
                  value={node.props.exampleAccentColor}
                  placeholder="Use Discord template color"
                  onCommit={(exampleAccentColor) => {
                    if (!exampleAccentColor || /^#[a-f\d]{6}$/i.test(exampleAccentColor))
                      onUpdateNode({ nodeId: node.id, patchProps: { exampleAccentColor } });
                  }} />
              </div>
            )}
            {!historyFieldNames.has("heading") && typeof node.props.heading === "string" && (
              <div className="space-y-1">
                <Label htmlFor={`${uid}-heading-copy`} className="text-[11px]">Heading Copy</Label>
                <ComposedInput
                  id={`${uid}-heading-copy`}
                  className="h-8 text-xs"
                  value={node.props.heading}
                  onCommit={(heading) => onUpdateNode({ nodeId: node.id, patchProps: { heading } })}
                />
              </div>
            )}

            {!historyFieldNames.has("body") && typeof node.props.body === "string" && (
              <div className="space-y-1">
                <Label htmlFor={`${uid}-body-copy`} className="text-[11px]">Body Copy</Label>
                <ComposedTextarea
                  id={`${uid}-body-copy`}
                  rows={4}
                  value={node.props.body}
                  onCommit={(body) => onUpdateNode({ nodeId: node.id, patchProps: { body } })}
                  className="flex w-full rounded-md border border-input bg-background px-2.5 py-1.5 text-xs text-foreground select-text"
                />
              </div>
            )}

            {node.kind === "section" && node.id.startsWith("custom-") && Boolean(node.props.legacySection) && (
              <div className="grid gap-2 rounded-lg border border-border p-2.5">
                <Label htmlFor={uid + "-editorial-cta-label"}>Section button label</Label>
                <ComposedInput
                  id={uid + "-editorial-cta-label"}
                  value={String(node.props.buttonLabel ?? "")}
                  onCommit={(buttonLabel) => onUpdateNode({ nodeId: node.id, patchProps: { buttonLabel } })}
                />
                <Label htmlFor={uid + "-editorial-cta-url"}>Section button destination</Label>
                <ComposedInput
                  id={uid + "-editorial-cta-url"}
                  value={String(node.props.buttonUrl ?? "")}
                  onCommit={(buttonUrl) => onUpdateNode({ nodeId: node.id, patchProps: { buttonUrl } })}
                />
              </div>
            )}

            {/* Link / CTA fields (C19) */}
            {!historyFieldNames.has("label") && (node.kind === "link" || node.kind === "button" || typeof node.props.href === "string") && (
              <div className="grid gap-2 rounded-lg border border-border bg-zinc-950/60 p-2.5">
                <div className="space-y-1">
                  <Label htmlFor={`${uid}-action-label`} className="text-[11px]">Action / Link Label</Label>
                  <ComposedInput
                    id={`${uid}-action-label`}
                    className="h-8 text-xs"
                    value={String(node.props.label ?? "")}
                    onCommit={(label) => onUpdateNode({ nodeId: node.id, patchProps: { label } })}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`${uid}-action-href`} className="text-[11px]">Destination Path or HTTPS URL</Label>
                  <ComposedInput
                    id={`${uid}-action-href`}
                    className="h-8 text-xs font-mono"
                    value={String(node.props.href ?? "")}
                    onCommit={(href) => onUpdateNode({ nodeId: node.id, patchProps: { href } })}
                  />
                </div>
              </div>
            )}

            {/* Image accessibility (B21/B22) */}
            {(node.kind === "image" || node.kind === "gallery") && (
              <div className="space-y-2 rounded-lg border border-border bg-zinc-950/60 p-2.5">
                <div className="flex items-center justify-between">
                  <Label htmlFor={`${uid}-decorative`} className="text-[11px]">Decorative Image (Empty Alt)</Label>
                  <Switch
                    id={`${uid}-decorative`}
                    checked={Boolean(node.decorative)}
                    onCheckedChange={(decorative) =>
                      onUpdateNode({ nodeId: node.id, patchFields: { decorative } })
                    }
                  />
                </div>
                {!node.decorative && (
                  <div className="space-y-1">
                    <Label htmlFor={`${uid}-alt-text`} className="text-[11px]">Descriptive Alt Text</Label>
                    <ComposedInput
                      id={`${uid}-alt-text`}
                      className="h-8 text-xs"
                      placeholder={node.props.useVehicleNameAsAlt ? "Vehicle name" : undefined}
                      value={node.altText || ""}
                      onCommit={(altText) => onUpdateNode({ nodeId: node.id, patchFields: { altText: altText || undefined } })}
                    />
                  </div>
                )}
              </div>
            )}

            {/* Private Author Notes (C27) */}
            <div className="space-y-1.5 border-t border-border pt-2.5">
              <Label htmlFor={`${uid}-studio-note`} className="text-[11px]">Private Studio Notes ({previewState} state)</Label>
              <div className="flex gap-1">
                <Input
                  id={`${uid}-studio-note`}
                  className="h-7 text-xs"
                  value={noteText}
                  placeholder="Leave internal note (not published)…"
                  onChange={(e) => setNoteText(e.target.value)}
                />
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  className="h-7 px-2"
                  disabled={!noteText.trim()}
                  onClick={() => {
                    const nextNotes = [
                      ...(node.localNotes || []),
                      {
                        id: `note-${Date.now()}`,
                        authorId: "admin",
                        text: noteText.trim(),
                        state: previewState,
                        resolved: false,
                        createdAt: Date.now(),
                      },
                    ];
                    onUpdateNode({ nodeId: node.id, label: "Add studio note", patchFields: { localNotes: nextNotes } });
                    setNoteText("");
                  }}
                >
                  <MessageSquarePlus className="h-3.5 w-3.5" />
                </Button>
              </div>
              {(node.localNotes || []).map((n) => (
                <div key={n.id} className="flex items-center justify-between gap-2 rounded border border-border bg-zinc-950 px-2 py-1 text-[10px]">
                  <span className={n.resolved ? "line-through text-zinc-500" : "text-zinc-300"}>
                    [{n.state}] {n.text}
                  </span>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateNode({
                        nodeId: node.id,
                        patchFields: {
                          localNotes: (node.localNotes || []).map((item) =>
                            item.id === n.id ? { ...item, resolved: !item.resolved } : item,
                          ),
                        },
                      })
                    }
                    className="text-zinc-400 hover:text-white cursor-pointer"
                  >
                    {n.resolved ? "Reopen" : "Resolve"}
                  </button>
                </div>
              ))}
            </div>
          </TabsContent>

          {/* TAB 2: STYLES & CASCADE TRACE */}
          <TabsContent value="styles" className="mt-3 space-y-3 text-xs">
            <p className="text-muted-foreground">{applicability.general === "custom-published" ? "Custom page: these settings apply on publish where supported by the selected component." : "Unmarked controls apply to the Studio composition only."}</p>
            {canReviewUpgrade && node.definitionRef && (
              <section className="space-y-2 rounded-lg border border-border p-2.5" aria-labelledby={uid + "-component-upgrade-title"}>
                <h3 id={uid + "-component-upgrade-title"} className="font-semibold">Component library revision</h3>
                <p className="text-muted-foreground">This instance uses v{node.definitionRef.version}. The library has v{latestVersion}.</p>
                <Button ref={reviewUpgradeButton} type="button" variant="outline" size="sm"
                  aria-expanded={reviewOpen} aria-controls={uid + "-component-upgrade-review"}
                  onClick={() => {
                    if (reviewOpen) onPreviewInstanceUpgrade?.(null);
                    setReviewedUpgrade(reviewOpen ? null : upgradeKey);
                  }}>
                  Review component upgrade
                </Button>
                <div id={uid + "-component-upgrade-review"} hidden={!reviewOpen} className="space-y-2">
                  {upgradePlan?.ok ? (
                    <>
                      <p className="text-muted-foreground">Preview the newer revision before applying it to this instance. Nothing is published or updated automatically.</p>
                      {upgradePlan.changedStyleLocations.length > 0 && (
                        <ul className="list-disc space-y-0.5 pl-4">
                          {upgradePlan.changedStyleLocations.map((location) => <li key={location}>{location}</li>)}
                        </ul>
                      )}
                      {upgradingPreviewNodeId === node.id && (
                        <p role="status" className="font-medium">Upgrade comparison is open in the canvas. The working draft is unchanged.</p>
                      )}
                    </>
                  ) : (
                    <p role="status" className="text-muted-foreground">
                      {upgradePlan?.reason ?? "This instance cannot be upgraded automatically. Existing overrides remain unchanged."}
                    </p>
                  )}
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="outline" size="sm"
                      disabled={!upgradePlan?.ok}
                      onClick={() => onPreviewInstanceUpgrade?.(node.id)}>Preview upgrade</Button>
                    <Button type="button" size="sm"
                      disabled={!upgradePlan?.ok || upgradingPreviewNodeId !== node.id}
                      onClick={() => {
                        if (upgradePlan?.ok && upgradingPreviewNodeId === node.id &&
                          upgradePlan.fromVersion !== undefined && upgradePlan.toVersion !== undefined && upgradePlan.receipt) {
                          onUpgradeInstance?.(node.id, upgradePlan.fromVersion, upgradePlan.toVersion, upgradePlan.receipt);
                        }
                      }}>Apply reviewed upgrade</Button>
                    <Button type="button" variant="ghost" size="sm" onClick={() => {
                      onPreviewInstanceUpgrade?.(null);
                      setReviewedUpgrade(null);
                      reviewUpgradeButton.current?.focus();
                    }}>Close upgrade review</Button>
                  </div>
                </div>
              </section>
            )}
            {node.definitionRef && (variants.length > 0 || node.variantId || !variantDefinition) && (
              <div className="space-y-1.5">
                <Label htmlFor={uid + "-variant"}>Component variant</Label>
                <div className="flex flex-wrap items-center gap-2">
                  <Select
                    disabled={Boolean(graph.isSyntheticSandbox || node.locked || !variantDefinition)}
                    value={node.variantId ? "preset:" + node.variantId : "inherit"}
                    onValueChange={(value) => {
                      if (value === "inherit") onSetInstanceVariant(node.id, null);
                      else {
                        const preset = variants.find((item) => "preset:" + item.id === value);
                        if (preset) onSetInstanceVariant(node.id, preset.id);
                      }
                    }}
                  >
                    <SelectTrigger id={uid + "-variant"} aria-describedby={uid + "-variant-help"}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="inherit">Inherit component default</SelectItem>
                      {node.variantId && !selectedPreset && (
                        <SelectItem value={"preset:" + node.variantId} disabled>Unavailable preset: {node.variantId}</SelectItem>
                      )}
                      {variants.map((preset) => (
                        <SelectItem key={preset.id} value={"preset:" + preset.id}>{preset.label}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                  <Button type="button" variant="outline" size="sm"
                    disabled={Boolean(graph.isSyntheticSandbox || !node.variantId || node.locked || !variantDefinition)}
                    onClick={() => onSetInstanceVariant(node.id, null)}>
                    Clear variant
                  </Button>
                </div>
                <p id={uid + "-variant-help"} className="text-muted-foreground">
                  {!variantDefinition
                    ? "The pinned component revision is unavailable."
                    : node.locked
                      ? "Unlock this instance before changing its variant."
                      : "This instance uses its pinned component revision. Clearing a variant restores the default without removing local overrides."}
                </p>
              </div>
            )}
            {!graph.isSyntheticSandbox && onCaptureInstanceVariant && node.definitionRef && variantDefinition?.category === "user" &&
              !variantDefinition.lockedByPolicy && !node.locked && (
                <form className="space-y-1.5 rounded-lg border border-border p-2.5"
                  onSubmit={(event) => {
                    event.preventDefault();
                    if (hasLocalStyles && variantDraftLabel.trim()) onCaptureInstanceVariant(node.id, variantDraftLabel.trim());
                  }}
                >
                  <Label htmlFor={uid + "-capture-variant"}>Library variant name</Label>
                  <Input id={uid + "-capture-variant"} value={variantDraftLabel} maxLength={80}
                    disabled={!hasLocalStyles}
                    aria-describedby={uid + "-capture-variant-help"}
                    onChange={(event) => setVariantDraft({ documentId: document?.id, nodeId: node.id, label: event.target.value })}
                  />
                  <Button type="submit" variant="outline" size="sm"
                    disabled={!hasLocalStyles || !variantDraftLabel.trim()}>
                    Save styles as library variant
                  </Button>
                  <p id={uid + "-capture-variant-help"} className="text-muted-foreground">
                    {hasLocalStyles
                      ? "Saves this instance’s base local styles in a new library revision for future inserts. Existing linked instances are unchanged."
                      : "Add base local styles to this instance before saving a library variant."}
                  </p>
                </form>
              )}
            <div className="space-y-2 border-y border-border py-2">
              <div className="flex items-center justify-between">
                <Label htmlFor={uid + "-responsive"}>Edit only {breakpoint} styles</Label>
                <Switch id={uid + "-responsive"} checked={responsive} onCheckedChange={setResponsive} />
              </div>
              {responsive && node.responsiveStyles?.[breakpoint] && (
                <Button type="button" variant="outline" size="sm" onClick={() => {
                  const remaining = { ...node.responsiveStyles };
                  delete remaining[breakpoint];
                  onUpdateNode({ nodeId: node.id, label: "Reset " + breakpoint + " styles", patchFields: { responsiveStyles: remaining } });
                }}>Reset {breakpoint} overrides</Button>
              )}
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label htmlFor={`${uid}-display`} className="text-[11px]">Display</Label>
                <Select
                  value={styles?.display || ""}
                  onValueChange={(v) => changeStyle({ display: v as NonNullable<GraphNode["styles"]>["display"] })}
                >
                  <SelectTrigger id={`${uid}-display`} className="h-7 text-[11px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="block">Block</SelectItem>
                    <SelectItem value="flex">Flex</SelectItem>
                    <SelectItem value="grid">Grid</SelectItem>
                    <SelectItem value="inline-flex">Inline Flex</SelectItem>
                    <SelectItem value="none">None</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1">
                <Label htmlFor={`${uid}-text-align`} className="text-[11px]">Text Align</Label>
                <Select
                  value={styles?.textAlign || ""}
                  onValueChange={(v) => changeStyle({ textAlign: v as NonNullable<GraphNode["styles"]>["textAlign"] })}
                >
                  <SelectTrigger id={`${uid}-text-align`} className="h-7 text-[11px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="start">Logical Start</SelectItem>
                    <SelectItem value="center">Center</SelectItem>
                    <SelectItem value="end">Logical End</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label htmlFor={`${uid}-radius`} className="text-[11px]">Border Radius</Label>
                <Input
                  id={`${uid}-radius`}
                  className="h-7 text-[11px] font-mono"
                  placeholder="0.75rem"
                  value={styles?.borderRadius || ""}
                  onChange={(e) => changeStyle({ borderRadius: e.target.value || undefined })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor={`${uid}-gap`} className="text-[11px]">Gap</Label>
                <Input
                  id={`${uid}-gap`}
                  className="h-7 text-[11px] font-mono"
                  placeholder="1rem"
                  value={styles?.gap || ""}
                  onChange={(e) => changeStyle({ gap: e.target.value || undefined })}
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {([
                ["fontSize", "Font size"], ["lineHeight", "Line height"],
                ["letterSpacing", "Letter spacing"], ["fontWeight", "Font weight"],
                ["maxInlineSize", "Max width"], ["minBlockSize", "Min height"],
                ["rowGap", "Row gap"], ["columnGap", "Column gap"],
                ["gridTemplateColumns", "Grid columns"], ["aspectRatio", "Aspect ratio"],
                ["borderWidth", "Border width"], ["borderColor", "Border color"],
                ["color", "Text color"], ["outline", "Outline"],
              ] as const).map(([key, label]) => {
                const value = styles?.[key];
                if (typeof value === "object") return null;
                return (
                  <div className="space-y-1" key={key}>
                    <Label className="text-[11px]" htmlFor={uid + "-" + key}>{label}</Label>
                    <ComposedInput id={uid + "-" + key} value={value ?? ""} placeholder="Inherit"
                      className="h-8 font-mono text-xs" onCommit={(next) => changeStyle({ [key]: next || undefined })} />
                  </div>
                );
              })}
            </div>
            {/* Independent Logical Padding Controls */}
            <div className="grid grid-cols-2 gap-2">
              {(
                [
                  ["blockStart", "Padding Block Start"],
                  ["blockEnd", "Padding Block End"],
                  ["inlineStart", "Padding Inline Start"],
                  ["inlineEnd", "Padding Inline End"],
                ] as const
              ).map(([edge, label]) => (
                <div key={edge} className="space-y-1">
                  <Label htmlFor={`${uid}-pad-${edge}`} className="text-[11px]">{label}</Label>
                  <Input
                    id={`${uid}-pad-${edge}`}
                    className="h-7 text-[11px] font-mono"
                    placeholder="1rem"
                    value={styles?.padding?.[edge] || ""}
                    onChange={(e) =>
                      changeStyle({ padding: { ...styles?.padding, [edge]: e.target.value || undefined } })
                    }
                  />
                </div>
              ))}
            </div>

            <div className="space-y-1">
              <Label htmlFor={`${uid}-token-ctx`} className="text-[11px]">Token Context</Label>
              <Select
                value={node.tokenContextId || graph.activeTokenSetId}
                onValueChange={(tokenContextId) =>
                  onUpdateNode({ nodeId: node.id, patchFields: { tokenContextId } })
                }
              >
                <SelectTrigger id={`${uid}-token-ctx`} className="h-7 text-[11px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {Object.values(graph.tokenSets).map((ts) => (
                    <SelectItem key={ts.id} value={ts.id}>{ts.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>

            <div className="flex items-center justify-between rounded border border-border bg-zinc-950/60 px-2.5 py-2">
              <Label htmlFor={`${uid}-subgrid`} className="text-[11px]">CSS Subgrid Columns</Label>
              <Switch
                id={`${uid}-subgrid`}
                checked={Boolean(styles?.subgridColumns)}
                onCheckedChange={(subgridColumns) =>
                  changeStyle({ subgridColumns })
                }
              />
            </div>

            <fieldset className="space-y-2">
              <legend className="font-medium">Shared styles</legend>
              {Object.values(graph.sharedClasses).map((style) => (
                <div key={style.id} className="flex items-center justify-between gap-2">
                  <Label htmlFor={uid + "-class-" + style.id}>{style.name}</Label>
                  <Switch id={uid + "-class-" + style.id} checked={node.sharedClassIds?.includes(style.id) ?? false}
                    onCheckedChange={(enabled) => {
                      const ids = (node.sharedClassIds || []).filter((id) => id !== style.id);
                      onUpdateNode({ nodeId: node.id, patchFields: { sharedClassIds: enabled ? [...ids, style.id] : ids } });
                    }} />
                </div>
              ))}
            </fieldset>
            {/* Cascade Winner Trace (B14) */}
            {compiled && (
              <div className="space-y-1.5 border-t border-border pt-2">
                <div className="flex items-center gap-1.5 text-[11px] font-semibold text-zinc-300">
                  <Paintbrush className="h-3 w-3 text-zinc-400" aria-hidden="true" />
                  Cascade Trace ({breakpoint})
                </div>
                {compiled.warnings.map((w, i) => (
                  <div key={i} className="flex items-start gap-1 rounded border border-amber-500/30 bg-amber-950/20 p-1.5 text-[10px] text-amber-200">
                    <AlertTriangle className="mt-0.5 h-3 w-3 shrink-0" aria-hidden="true" />
                    <span>{w}</span>
                  </div>
                ))}
                {compiled.trace.length === 0 ? (
                  <p className="text-[10px] text-muted-foreground">Using base Tailwind semantic primitives.</p>
                ) : (
                  <div className="max-h-32 space-y-1 overflow-y-auto thin-scrollbar">
                    {compiled.trace.map((entry) => (
                      <div key={entry.property} className="flex items-center justify-between gap-2 rounded bg-zinc-950 px-2 py-1 text-[10px]">
                        <span className="font-mono text-zinc-300">{entry.property}</span>
                        <span className="truncate text-zinc-400">{entry.sourceLabel}: <strong className="text-white">{entry.value}</strong></span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </TabsContent>

          {/* TAB 3: DATA BINDINGS, ANNOTATIONS & PROJECTION GUARD */}
          <TabsContent value="data" className="mt-3 space-y-3 text-xs">
            <p className="text-muted-foreground">{applicability.general === "custom-published" ? "Custom page: these settings apply on publish where supported by the selected component." : "Unmarked controls apply to the Studio composition only."}</p>
            <div className="space-y-1">
              <Label htmlFor={`${uid}-audience`} className="text-[11px]">Audience Visibility</Label>
              <Select
                value={node.binding?.requiredAudience || "anonymous"}
                onValueChange={(v) =>
                  onUpdateNode({
                    nodeId: node.id,
                    patchFields: {
                      binding: {
                        ...(node.binding || { providerId: "releases" }),
                        requiredAudience: v as AudienceRole,
                      },
                    },
                  })
                }
              >
                <SelectTrigger id={`${uid}-audience`} className="h-8 text-xs"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="anonymous">Public (Everyone)</SelectItem>
                  <SelectItem value="member">Member Only</SelectItem>
                  <SelectItem value="manager">Server Manager+</SelectItem>
                  <SelectItem value="admin">Master Admin Only</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {node.binding && (
              <div className="space-y-2 rounded-lg border border-border bg-zinc-950/60 p-2.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-zinc-200">
                    <Layers className="mr-1 inline h-3 w-3" aria-hidden="true" />
                    {PROVIDER_CAPABILITY_REGISTRY[node.binding.providerId]?.label || node.binding.providerId}
                  </span>
                  <Badge variant="outline" className="text-[9px]">v{PROVIDER_CAPABILITY_REGISTRY[node.binding.providerId]?.version || 1}</Badge>
                </div>
                <div className="grid grid-cols-2 gap-2">
                  {isHomeReleaseCollection ? (
                    <p className="text-[10px] text-muted-foreground">Set the live Home count in Home release card appearance.</p>
                  ) : (
                    <div className="space-y-1">
                      <Label htmlFor={uid + "-limit"} className="text-[10px]">Items Limit (1-48)</Label>
                      <Input id={uid + "-limit"} type="number" min={1} max={48}
                        className="h-7 text-xs" value={node.binding.limit ?? 3}
                        onChange={event => {
                          const limit = Math.max(1, Math.min(48, Math.round(Number(event.target.value) || 3)));
                          onUpdateNode({ nodeId: node.id, patchFields: { binding: { ...node.binding!, limit } } });
                        }}
                      />
                    </div>
                  )}
                  <div className="space-y-1">
                    <Label htmlFor={`${uid}-sort`} className="text-[10px]">Sort Field</Label>
                    <Select
                      value={node.binding.sortKey || "detectedAt"}
                      onValueChange={(sortKey) =>
                        onUpdateNode({
                          nodeId: node.id,
                          patchFields: { binding: { ...node.binding!, sortKey } },
                        })
                      }
                    >
                      <SelectTrigger id={`${uid}-sort`} className="h-7 text-[11px]"><SelectValue /></SelectTrigger>
                      <SelectContent>
                        <SelectItem value="detectedAt">First Detected</SelectItem>
                        <SelectItem value="name">Vehicle Name</SelectItem>
                        <SelectItem value="isAvailable">Availability</SelectItem>
                        <SelectItem value="price">Member Price (Protected)</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`${uid}-pinned`} className="text-[10px]">Pin-and-Fill Listing IDs (comma-separated, deduped)</Label>
                  <Input
                    id={`${uid}-pinned`}
                    className="h-7 text-xs font-mono"
                    placeholder="7815813, 7815819"
                    value={(node.binding.pinnedIds || []).join(", ")}
                    onChange={(e) =>
                      onUpdateNode({
                        nodeId: node.id,
                        patchFields: {
                          binding: {
                            ...node.binding!,
                            pinnedIds: e.target.value
                              .split(",")
                              .map((s) => s.trim())
                              .filter(Boolean),
                          },
                        },
                      })
                    }
                  />
                </div>
              </div>
            )}

            {/* Curated Release Annotations Editor (D05) */}
            <div className="space-y-2 rounded-lg border border-border bg-zinc-950/60 p-2.5">
              <div className="flex items-center gap-1.5 font-semibold text-zinc-200">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                Curated Release Annotation (Non-Destructive)
              </div>
              <Input
                className="h-7 text-xs font-mono"
                value={annotationListingId}
                placeholder="Listing ID (e.g. 7815813)"
                onChange={(e) => setAnnotationListingId(e.target.value)}
              />
              <Input
                className="h-7 text-xs"
                placeholder="Editorial badge…"
                value={graph.curatedAnnotations[annotationListingId]?.editorialBadge || ""}
                onChange={(e) =>
                  onUpdateCuratedAnnotation(annotationListingId, { editorialBadge: e.target.value })
                }
              />
              <Input
                className="h-7 text-xs"
                placeholder="Owner note…"
                value={graph.curatedAnnotations[annotationListingId]?.ownerNote || ""}
                onChange={(e) =>
                  onUpdateCuratedAnnotation(annotationListingId, { ownerNote: e.target.value })
                }
              />
            </div>

            {/* Formatter & Calculation Null vs Zero Truthfulness Readout (D10/D12/C34) */}
            <div className="space-y-1 rounded-lg border border-border bg-zinc-950 p-2 text-[10px] text-zinc-400">
              <div className="font-semibold text-zinc-300">Null vs. Zero Integrity Check</div>
              <div>Price = 0 → <span className="text-white">{zeroFormat.text}</span></div>
              <div>Price = null → <span className="text-white">{missingFormat.text}</span></div>
              <div>Missing soldOutAt duration → <span className="text-white">{sampleCalc.status}</span> (never 0)</div>
            </div>
          </TabsContent>
        </Tabs>
      )}
    </div>
  );
}
