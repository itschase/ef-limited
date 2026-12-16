import { StudioInspectorDisclosure } from "./StudioInspectorDisclosure";
import { useEffect, useId, useRef, useState } from "react";
import { ArrowDown, ArrowUp, Copy, Eye, EyeOff, GripVertical, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import {
  defaultMonitoringInstances, MAX_MONITORING_INSTANCES, monitoringPlacements,
  type MonitoringPlacement, type NativeMonitoringInstance,
} from "../../../shared/nativeMonitoring";

type Instance = NativeMonitoringInstance;
const placementLabels: Record<MonitoringPlacement, string> = {
  telemetry: "Original monitoring area",
  beforeListings: "Before releases",
  afterListings: "After releases",
  end: "End of Home",
};
const names = { schedule: "Scheduled Store Check", status: "Store Monitoring" };
const selectClass = "min-h-9 w-full min-w-0 rounded-md border border-input bg-background px-2 text-xs";
const styleOptions = [
  ["density", "Spacing", ["compact", "spacious"]],
  ["mobileDensity", "Phone spacing", ["compact", "spacious"]],
  ["align", "Alignment", ["left", "center"]],
  ["width", "Grid width", ["auto", "full"]],
  ["tone", "Surface", ["muted", "contrast"]],
  ["timeFormat", "Time format", ["12h", "24h"]],
  ["timeZone", "Time zone", ["local", "America/New_York", "UTC"]],
] as const;
const facts = [
  ["showIcon", "Icon"], ["showLastCheck", "Last check"], ["showCadence", "Check interval"],
  ["showLastVerified", "Last verification when unavailable"], ["showPending", "Pending history notice"],
] as const;

function InstanceFields({ card, update }: { card: Instance; update: (patch: Partial<Instance>) => void }) {
  return <fieldset className="grid min-w-0 gap-2">
    <legend className="mb-2 font-semibold">{names[card.kind]} settings</legend>
    <label className="grid gap-1">Card label
      <Input key={card.label ?? ""} className="h-9 text-xs" defaultValue={card.label} maxLength={160}
        placeholder="Use page label" onKeyDown={event => {
          if (event.nativeEvent.isComposing) return;
          if (event.key === "Escape") event.currentTarget.value = card.label ?? "";
          if (event.key === "Enter") { event.preventDefault(); event.currentTarget.blur(); }
        }} onBlur={event => {
          const label = event.target.value.trim() || undefined;
          if (label !== card.label) update({ label });
        }} />
    </label>
    {styleOptions.map(([field, label, choices]) => (
      <label key={field} className="grid gap-1">{label}
        <select className={selectClass} value={card[field] ?? ""}
          onChange={event => update({ [field]: event.target.value || undefined })}>
          <option value="">Inherit</option>
          {choices.map(choice => <option key={choice} value={choice}>{choice.replace("_", " ")}</option>)}
        </select>
      </label>
    ))}
    {facts.map(([field, label]) => {
      if (card.kind === "schedule" && (field === "showLastVerified" || field === "showPending")) return null;
      return <label key={field} className="grid gap-1">{label}
        <select className={selectClass} value={card[field] === undefined ? "" : String(card[field])}
          onChange={event => update({ [field]: event.target.value ? event.target.value === "true" : undefined })}>
          <option value="">Inherit</option>
          <option value="true">Show</option>
          <option value="false">Hide</option>
        </select>
      </label>;
    })}
  </fieldset>;
}

export function StudioMonitoringInstances({
  instances, onChange, onAdopt, adoptedDefaults = false, monitoringVisible, releasesVisible, canvasSelection,
}: {
  instances?: Instance[];
  onChange: (instances: Instance[] | null) => void;
  onAdopt?: () => void;
  adoptedDefaults?: boolean;
  monitoringVisible: boolean;
  releasesVisible: boolean;
  canvasSelection?: Readonly<{ cardId: string }>;
}) {
  const cards = instances ?? defaultMonitoringInstances();
  const placementId = useId();
  const [selected, setSelected] = useState<string>();
  useEffect(() => { if (canvasSelection) setSelected(canvasSelection.cardId); }, [canvasSelection]);
  const [notice, setNotice] = useState("");
  const [newCardPlacement, setNewCardPlacement] = useState<MonitoringPlacement>("telemetry");
  const destination = !releasesVisible && (newCardPlacement === "beforeListings" || newCardPlacement === "afterListings")
    ? "end"
    : newCardPlacement;
  const [target, setTarget] = useState<MonitoringPlacement>();
  const dragging = useRef<{ id: string; original: string } | null>(null);
  const root = useRef<HTMLDetailsElement>(null);
  const active = cards.find(card => card.id === selected) ?? cards[0];
  const group = cards.filter(card => card.placement === active?.placement);
  const index = group.indexOf(active);
  const full = cards.length >= MAX_MONITORING_INSTANCES;

  function select(id?: string) {
    setSelected(id);
    requestAnimationFrame(() => {
      const buttons = root.current?.querySelectorAll<HTMLButtonElement>("[data-monitor-id]");
      const row = Array.from(buttons ?? []).find(button => button.dataset.monitorId === id);
      (row ?? root.current?.querySelector<HTMLButtonElement>("button"))?.focus();
    });
  }

  function update(patch: Partial<Instance>) {
    onChange(cards.map(card => card.id === active.id ? { ...card, ...patch } : card));
  }

  function add(card: Omit<Instance, "id">) {
    if (full) return;
    const id = crypto.randomUUID();
    onChange([...cards, { ...card, id }]);
    setNotice("Added " + names[card.kind] + " in " + placementLabels[card.placement]);
    select(id);
  }

  function move(card: Instance, placement: MonitoringPlacement, before?: string) {
    if (card.id === before) return;
    const next = cards.filter(item => item.id !== card.id);
    const position = before ? next.findIndex(item => item.id === before && item.placement === placement) : next.length;
    if (position < 0) return;
    next.splice(position, 0, { ...card, placement });
    const ordered = next.filter(item => item.placement === placement);
    const slot = ordered.findIndex(item => item.id === card.id);
    if (card.placement === placement && slot === cards.filter(item => item.placement === placement).indexOf(card)) return;
    onChange(next);
    setNotice(names[card.kind] + " moved to " + placementLabels[placement] + ", position " + (slot + 1));
    select(card.id);
  }

  function shift(card: Instance, delta: 1 | -1) {
    const peers = cards.filter(item => item.placement === card.placement);
    const at = peers.indexOf(card);
    if (!peers[at + delta]) return;
    move(card, card.placement, peers[at + (delta === 1 ? 2 : -1)]?.id);
  }

  function drop(placement: MonitoringPlacement, before?: string) {
    const source = dragging.current;
    dragging.current = null;
    setTarget(undefined);
    if (!source) return;
    const card = cards.find(item => item.id === source.id);
    if (!card || source.original !== JSON.stringify(cards)) {
      setNotice("The layout changed. Choose the card again.");
      return;
    }
    move(card, placement, before);
  }

  return <StudioInspectorDisclosure disclosureId="monitoring-instances" ref={root} className="min-w-0 rounded-lg border border-border bg-card p-2.5 text-xs">
    <summary className="cursor-pointer font-semibold">Monitoring cards</summary>
    <div className="mt-2 grid gap-2">
      <p className="text-muted-foreground">Drag to an area or select a card and choose its placement. Alt + Up or Down changes order within the area. Page visibility still applies.</p>
      {onAdopt && <div className="grid gap-1">
        <p id="studio-monitoring-adopt-help" className="text-muted-foreground">
          Add the two existing cards to the Outline without changing how Home looks.
        </p>
        <Button type="button" size="sm" variant="outline" aria-describedby="studio-monitoring-adopt-help"
          onClick={() => { onAdopt(); select(cards[0]?.id); }}>Edit existing cards in Outline</Button>
      </div>}
      <div className="grid gap-1">
        <label htmlFor={placementId}>New monitoring card placement</label>
        <select id={placementId} className={selectClass} value={destination} disabled={full || !monitoringVisible}
          onChange={event => setNewCardPlacement(event.target.value as MonitoringPlacement)}>
          {monitoringPlacements.map(place => <option key={place} value={place}
            disabled={!releasesVisible && (place === "beforeListings" || place === "afterListings")}>
            {placementLabels[place]}
          </option>)}
        </select>
      </div>
      {!monitoringVisible && <p className="text-muted-foreground">
        Home monitoring is hidden in this layout. Show the monitoring area before adding a card.
      </p>}
      {monitoringVisible && !releasesVisible && <p className="text-muted-foreground">
        Recent releases are hidden. New cards can go in the monitoring area or at the end of Home.
      </p>}
      {(["schedule", "status"] as const).map(kind =>
        <Button key={kind} type="button" size="sm" variant="outline" disabled={full || !monitoringVisible}
          onClick={() => add({ kind, placement: destination })}>Add {names[kind]}</Button>
      )}
      {full && <p>Each page supports up to {MAX_MONITORING_INSTANCES} monitoring cards.</p>}
      {monitoringPlacements.map(placement => {
        const peers = cards.filter(card => card.placement === placement);
        return <div key={placement}
          className={cn("grid gap-1 rounded-md border border-dashed p-2", target === placement && "border-foreground")}
          onDragOver={event => {
            if (!dragging.current) return;
            event.preventDefault();
            setTarget(placement);
          }}
          onDrop={event => { event.preventDefault(); drop(placement); }}>
          <span className="text-muted-foreground">{placementLabels[placement]}</span>
          {peers.map((card, i) => (
            <Button key={card.id} type="button" data-monitor-id={card.id}
              size="sm" variant={active === card ? "secondary" : "ghost"}
              className="h-auto min-h-9 w-full min-w-0 cursor-grab justify-start whitespace-normal px-1 text-left"
              aria-pressed={active === card} draggable onClick={() => setSelected(card.id)}
              onDragStart={event => {
                dragging.current = { id: card.id, original: JSON.stringify(cards) };
                event.dataTransfer.setData("application/x-ef-monitor", card.id);
                event.dataTransfer.effectAllowed = "move";
              }}
              onDragEnd={() => { dragging.current = null; setTarget(undefined); }}
              onDrop={event => {
                event.preventDefault();
                event.stopPropagation();
                const rect = event.currentTarget.getBoundingClientRect();
                drop(placement, event.clientY < rect.top + rect.height / 2 ? card.id : peers[i + 1]?.id);
              }}
              onKeyDown={event => {
                if (!event.altKey || event.nativeEvent.isComposing || !["ArrowUp", "ArrowDown"].includes(event.key)) return;
                event.preventDefault();
                shift(card, event.key === "ArrowUp" ? -1 : 1);
              }}>
              <GripVertical className="size-4 shrink-0" aria-hidden="true" />
              <span className="min-w-0 break-words">{card.label ?? names[card.kind]}{card.hidden && " (hidden)"}</span>
              {cards.some(other => other.id !== card.id && (other.label ?? names[other.kind]) === (card.label ?? names[card.kind])) &&
                <span className="sr-only">{placementLabels[placement]}, position {i + 1}</span>}
            </Button>
          ))}
        </div>;
      })}
      <p className="sr-only" role="status">{notice}</p>
      {active && <>
        <label className="grid gap-1">Card placement
          <select className={selectClass} value={active.placement}
            onChange={event => move(active, event.target.value as MonitoringPlacement)}>
            {monitoringPlacements.map(place => <option key={place} value={place}>{placementLabels[place]}</option>)}
          </select>
        </label>
        <div className="flex flex-wrap gap-1">
          <Button type="button" variant="outline" size="icon" disabled={index <= 0}
            aria-label="Move monitoring card up" onClick={() => shift(active, -1)}><ArrowUp className="size-4" /></Button>
          <Button type="button" variant="outline" size="icon" disabled={index === group.length - 1}
            aria-label="Move monitoring card down" onClick={() => shift(active, 1)}><ArrowDown className="size-4" /></Button>
          <Button type="button" variant="outline" size="icon" disabled={full}
            aria-label="Duplicate monitoring card" onClick={() => add(active)}><Copy className="size-4" /></Button>
          <Button type="button" variant="outline" size="icon" aria-label={active.hidden ? "Show monitoring card" : "Hide monitoring card"}
            onClick={() => update({ hidden: !active.hidden })}>
            {active.hidden ? <Eye className="size-4" /> : <EyeOff className="size-4" />}
          </Button>
          <Button type="button" variant="outline" size="icon" aria-label="Remove monitoring card" onClick={() => {
            const next = cards.filter(item => item.id !== active.id);
            onChange(next);
            setNotice("Removed " + names[active.kind]);
            select(next[0]?.id);
          }}><Trash2 className="size-4" /></Button>
        </div>
        <InstanceFields key={active.id} card={active} update={update} />
      </>}
      <Button type="button" size="sm" variant="outline" disabled={instances === undefined && !adoptedDefaults}
        onClick={() => { onChange(null); select(defaultMonitoringInstances()[0].id); setNotice("Restored original monitoring cards"); }}>
        Restore original pair
      </Button>
    </div>
  </StudioInspectorDisclosure>;
}
