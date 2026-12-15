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
import { collectChildSlotNames } from "../../../shared/graphResolution";
import { compileNodeStyles } from "../../../shared/styleCompiler";
import { evaluateCalculation, formatBoundValue, PROVIDER_CAPABILITY_REGISTRY } from "../../../shared/dataBindings";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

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
  onUpdateCuratedAnnotation: (listingId: string, patch: { editorialBadge?: string; ownerNote?: string; attribution?: string }) => void;
}) {
  const uid = useId();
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

            {/* Common text / heading props */}
            {typeof node.props.text === "string" && (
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

            {typeof node.props.heading === "string" && (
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

            {typeof node.props.body === "string" && (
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

            {/* Link / CTA fields (C19) */}
            {(node.kind === "link" || node.kind === "button" || typeof node.props.href === "string") && (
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
            {node.kind === "image" && (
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
                      value={node.altText || ""}
                      onCommit={(altText) => onUpdateNode({ nodeId: node.id, patchFields: { altText } })}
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
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label htmlFor={`${uid}-display`} className="text-[11px]">Display</Label>
                <Select
                  value={node.styles?.display || "block"}
                  onValueChange={(v) => onUpdateNode({ nodeId: node.id, patchStyles: { display: v as any } })}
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
                  value={node.styles?.textAlign || "start"}
                  onValueChange={(v) => onUpdateNode({ nodeId: node.id, patchStyles: { textAlign: v as any } })}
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
                  value={node.styles?.borderRadius || ""}
                  onChange={(e) => onUpdateNode({ nodeId: node.id, patchStyles: { borderRadius: e.target.value || undefined } })}
                />
              </div>
              <div className="space-y-1">
                <Label htmlFor={`${uid}-gap`} className="text-[11px]">Gap</Label>
                <Input
                  id={`${uid}-gap`}
                  className="h-7 text-[11px] font-mono"
                  placeholder="1rem"
                  value={node.styles?.gap || ""}
                  onChange={(e) => onUpdateNode({ nodeId: node.id, patchStyles: { gap: e.target.value || undefined } })}
                />
              </div>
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
                    value={node.styles?.padding?.[edge] || ""}
                    onChange={(e) =>
                      onUpdateNode({
                        nodeId: node.id,
                        patchStyles: {
                          padding: {
                            ...(node.styles?.padding || {}),
                            [edge]: e.target.value || undefined,
                          },
                        },
                      })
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
                checked={Boolean(node.styles?.subgridColumns)}
                onCheckedChange={(subgridColumns) =>
                  onUpdateNode({ nodeId: node.id, patchStyles: { subgridColumns } })
                }
              />
            </div>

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
                  <div className="space-y-1">
                    <Label htmlFor={`${uid}-limit`} className="text-[10px]">Items Limit (1–48)</Label>
                    <Input
                      id={`${uid}-limit`}
                      type="number"
                      min={1}
                      max={48}
                      className="h-7 text-xs"
                      value={node.binding.limit ?? 3}
                      onChange={(e) =>
                        onUpdateNode({
                          nodeId: node.id,
                          patchFields: {
                            binding: {
                              ...node.binding!,
                              limit: Math.max(1, Math.min(48, Number(e.target.value) || 3)),
                            },
                          },
                        })
                      }
                    />
                  </div>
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
