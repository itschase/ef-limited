import { StudioInspectorDisclosure } from "./StudioInspectorDisclosure";
import { useState } from "react";
import { getStateOnlyRootState, type PageGraphDocument, type RuntimeViewState } from "../../../shared/pageGraph";

type BranchState = Exclude<RuntimeViewState, "default">;
const ADDABLE_STATES = [
  { kind: "text", label: "Text" },
  { kind: "heading", label: "Heading" },
  { kind: "divider", label: "Divider" },
  { kind: "section", label: "Section" },
] as const;
type StateElementKind = (typeof ADDABLE_STATES)[number]["kind"];
const STATES: ReadonlyArray<{ id: BranchState; label: string }> = [
  { id: "loading", label: "Loading" },
  { id: "empty", label: "Empty" },
  { id: "stale", label: "Stale" },
  { id: "unavailable", label: "Unavailable / error" },
  { id: "denied", label: "Denied" },
];

export function StudioStateControls({
  document,
  previewState,
  onChange,
  onSelectNode,
  onPreviewState,
  onAddElement,
  onRemoveElement,
  disabled,
}: {
  document: PageGraphDocument;
  previewState: RuntimeViewState;
  onChange: (state: BranchState, roots: string[] | undefined, description: string) => void;
  onSelectNode?: (id: string) => void;
  onPreviewState?: (state: BranchState) => void;
  onAddElement?: (state: BranchState, kind: StateElementKind) => void;
  onRemoveElement?: (state: BranchState, id: string) => void;
  disabled?: boolean;
}) {
  const [chosenState, setChosenState] = useState<BranchState | null>(null);
  const [newKind, setNewKind] = useState<StateElementKind>("text");
  const [pendingRemove, setPendingRemove] = useState<{ documentId: string; id: string } | null>(null);
  const state = chosenState ?? (previewState === "default" ? "loading" : previewState);
  const branch = document.stateBranches?.[state];
  const mode = branch === undefined ? "default" : branch.length ? "custom" : "blank";
  const rootCandidates = [...new Set(document.rootNodeIds)].filter(id => {
    const node = document.nodes[id];
    return node?.parentId === null && node.slotName === "root";
  });
  const selected = new Set(branch ?? []);
  const allBranchIds = new Set(Object.values(document.stateBranches ?? {}).flat());
  const stateOnly = Object.values(document.nodes).filter(node => getStateOnlyRootState(node) === state);
  const retained = stateOnly.filter(node => !allBranchIds.has(node.id));
  const orderedCandidates = [...(branch ?? []).filter(id => document.nodes[id]), ...rootCandidates.filter(id => !selected.has(id))];
  const stateName = STATES.find(option => option.id === state)?.label ?? state;
  const commit = (roots: string[] | undefined, label: string) => {
    if (!disabled) onChange(state, roots, stateName + ": " + label);
  };

  const move = (id: string, delta: -1 | 1) => {
    if (!branch) return;
    const index = branch.indexOf(id);
    const target = index + delta;
    if (index < 0 || target < 0 || target >= branch.length) return;
    const ordered = [...branch];
    [ordered[index], ordered[target]] = [ordered[target], ordered[index]];
    commit(ordered, "Reorder included elements");
  };

  return (
    <StudioInspectorDisclosure disclosureId="state-controls" className="mb-2 rounded border border-border bg-card p-2 text-xs">
      <summary className="cursor-pointer font-medium">Page preview states</summary>
      <fieldset disabled={disabled} className="mt-2 grid gap-2">
        <legend className="sr-only">Edit this page's alternate layouts</legend>
        <label className="grid gap-1">
          State branch
          <select aria-label="State branch" className="rounded border border-border bg-background p-1" value={state} onChange={event => setChosenState(event.target.value as BranchState)}>
            {STATES.map(option => <option key={option.id} value={option.id}>{option.label}</option>)}
          </select>
        </label>
        {onPreviewState && (
          <button type="button" onClick={() => onPreviewState(state)} className="justify-self-start rounded border border-border px-2 py-1">
            Preview this state
          </button>
        )}
        <label className="grid gap-1">
          Branch content
          <select
            className="rounded border border-border bg-background p-1"
            aria-label="Branch content"
            value={mode}
            onChange={event => {
              if (event.target.value === "default") commit(undefined, "Use default layout");
              else if (event.target.value === "blank") commit([], "Show nothing");
              else if (rootCandidates.length) commit(document.rootNodeIds.filter(id => rootCandidates.includes(id)).length
                ? document.rootNodeIds.filter(id => rootCandidates.includes(id))
                : [rootCandidates[0]], "Choose existing elements");
            }}
          >
            <option value="default">Use default layout</option>
            <option value="blank">Show nothing</option>
            <option value="custom" disabled={!rootCandidates.length}>Choose existing elements</option>
          </select>
        </label>
        <p className="text-muted-foreground">
          Omit elements from this state without deleting them. Use Simulator: Role &amp; State to see the result. These settings do not grant access or change when the state applies.
        </p>
        {onAddElement && (
          <div className="flex flex-wrap items-end gap-2">
            <label className="grid gap-1">
              State-only element type
              <select
                aria-label="State-only element type"
                className="rounded border border-border bg-background p-1"
                value={newKind}
                onChange={event => setNewKind(event.target.value as StateElementKind)}
              >
                {ADDABLE_STATES.map(option => <option key={option.kind} value={option.kind}>{option.label}</option>)}
              </select>
            </label>
            <button type="button" onClick={() => onAddElement(state, newKind)} className="rounded border border-border px-2 py-1">
              Add state-only element
            </button>
          </div>
        )}
        {retained.length > 0 && (
          <fieldset className="grid gap-1">
            <legend className="mb-1 text-muted-foreground">Saved state-only elements</legend>
            <p className="text-muted-foreground">These elements are saved but not shown in any state. Reuse one here or remove it from this draft.</p>
            {retained.map(node => (
              <div key={node.id} className="flex flex-wrap items-center gap-2">
                <span>{node.name || node.id}</span>
                <button type="button" aria-label={`Include ${node.name || node.id} in ${stateName}`} className="rounded border border-border px-1.5 py-0.5" onClick={() => commit([...(branch ?? document.rootNodeIds), node.id], "Include saved state-only element")}>Include</button>
                {onSelectNode && <button type="button" aria-label={`Inspect ${node.name || node.id}`} className="rounded border border-border px-1.5 py-0.5" onClick={() => onSelectNode(node.id)}>Inspect</button>}
                {onRemoveElement && (pendingRemove?.documentId === document.id && pendingRemove.id === node.id ? (
                  <>
                    <button type="button" className="rounded border border-border px-1.5 py-0.5" onClick={() => { onRemoveElement(state, node.id); setPendingRemove(null); }}>Confirm remove from draft</button>
                    <button type="button" className="rounded border border-border px-1.5 py-0.5" onClick={() => setPendingRemove(null)}>Cancel removal</button>
                  </>
                ) : (
                  <button type="button" aria-label={`Remove ${node.name || node.id} from draft`} className="rounded border border-border px-1.5 py-0.5" onClick={() => setPendingRemove({ documentId: document.id, id: node.id })}>Remove</button>
                ))}
              </div>
            ))}
          </fieldset>
        )}
        {mode === "custom" && (
          <fieldset className="grid gap-1">
            <legend className="mb-1 text-muted-foreground">Included elements</legend>
            {orderedCandidates.map(id => (
              <div key={id} className="flex flex-wrap items-center gap-2">
                <label className="flex min-w-0 flex-1 items-center gap-2">
                  <input
                    type="checkbox"
                    checked={selected.has(id)}
                    onChange={event => commit(event.target.checked
                      ? [...(branch ?? []), id]
                      : (branch ?? []).filter(member => member !== id), "Update included elements")}
                  />
                  <span className="break-words">{document.nodes[id].name || id}</span>
                </label>
                {selected.has(id) && (
                  <div className="flex gap-1">
                    <button type="button" aria-label={"Move " + (document.nodes[id].name || id) + " earlier"} disabled={branch?.indexOf(id) === 0} onClick={() => move(id, -1)} className="rounded border border-border px-1.5 py-0.5 disabled:opacity-50">↑</button>
                    <button type="button" aria-label={"Move " + (document.nodes[id].name || id) + " later"} disabled={branch?.indexOf(id) === (branch?.length ?? 0) - 1} onClick={() => move(id, 1)} className="rounded border border-border px-1.5 py-0.5 disabled:opacity-50">↓</button>
                  </div>
                )}
                {onSelectNode && <button type="button" aria-label={"Inspect " + (document.nodes[id].name || id)} onClick={() => onSelectNode(id)} className="rounded border border-border px-1.5 py-0.5">Inspect</button>}
              </div>
            ))}
          </fieldset>
        )}
      </fieldset>
    </StudioInspectorDisclosure>
  );
}
