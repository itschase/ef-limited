import { PUBLIC_SHELL_FOOTER, PUBLIC_SHELL_FOOTER_HIDDEN, isNativeFooterVisibilityCandidate } from "../../../shared/nativePublicShell";
import { StudioInspectorDisclosure } from "./StudioInspectorDisclosure";
import { useEffect, useState } from "react";
import type { ShellTemplate } from "../../../shared/pageGraph";

type Region = "headerNodeIds" | "footerNodeIds";
type LinkProperty = "links" | "navigation";

export type StudioShellEdit =
  | { type: "mobile"; value: ShellTemplate["mobileNavMode"] }
  | { type: "inherit-mobile" }
  | { type: "navigation"; value: ShellTemplate["navigationStyle"] }
  | { type: "width"; value: ShellTemplate["maxWidth"] }
  | { type: "sticky"; value: boolean }
  | { type: "visibility"; nodeId: string; visible: boolean }
  | { type: "move"; region: Region; nodeId: string; delta: -1 | 1 }
  | { type: "link-label"; nodeId: string; property: LinkProperty; linkId: string; expectedLabel: string; label: string }
  | { type: "footer-link-visibility"; nodeId: string; linkId: string; expectedUrl: string; hidden: boolean }
  | { type: "move-link"; nodeId: string; property: LinkProperty; index: number; delta: -1 | 1 };

function moved<T>(items: readonly T[], index: number, delta: -1 | 1): T[] | null {
  const target = index + delta;
  if (!Number.isInteger(index) || index < 0 || index >= items.length || target < 0 || target >= items.length) return null;
  const next = [...items];
  [next[index], next[target]] = [next[target], next[index]];
  return next;
}

function isRegionNode(shell: ShellTemplate, nodeId: string) {
  return shell.headerNodeIds.includes(nodeId) || shell.footerNodeIds.includes(nodeId);
}

const publicNavbarId = "shell-public-navbar";
const publicLinkNodeIds = new Set([publicNavbarId, "shell-public-mobile-menu", "shell-public-footer"]);
const layoutMarkers = {
  mobile: "publicShellMobileAuthored",
  navigation: "publicShellNavigationAuthored",
  width: "publicShellWidthAuthored",
  sticky: "publicShellStickyAuthored",
} as const;

function hasNativeShell(shell: ShellTemplate) {
  return shell.id === "shell-public" && shell.kind === "public" && shell.headerNodeIds.includes(publicNavbarId) &&
    shell.nodes[publicNavbarId]?.kind === "navbar";
}
function markLayout(shell: ShellTemplate, edit: keyof typeof layoutMarkers): ShellTemplate {
  if (!hasNativeShell(shell)) return shell;
  const node = shell.nodes[publicNavbarId];
  const marker = layoutMarkers[edit];
  if (node.props[marker] === true) return shell;
  return { ...shell, nodes: { ...shell.nodes, [node.id]: { ...node, props: { ...node.props, [marker]: true } } } };
}

function supportsNativeLinks(shell: ShellTemplate, nodeId: string, property: LinkProperty) {
  return hasNativeShell(shell) && publicLinkNodeIds.has(nodeId) && property === "links";
}
function nativeLink(link: Record<string, unknown> | null) {
  return canRenameShellLink(link) && link.audience === "everyone" && link.enabled !== false &&
    typeof link.url === "string" && link.url.length > 0;
}
// Applies presentation-only draft settings. Existing node/content/link objects survive
// all other edits unchanged. No destinations, audiences or actions are regenerated.
export function applyStudioShellEdit(shell: ShellTemplate, edit: StudioShellEdit): ShellTemplate {
  if (edit.type === "inherit-mobile") {
    if (!hasNativeShell(shell)) return shell;
    const node = shell.nodes[publicNavbarId];
    if (node.props.publicShellMobileAuthored !== true) return shell;
    const props = { ...node.props };
    delete props.publicShellMobileAuthored;
    return { ...shell, nodes: { ...shell.nodes, [node.id]: { ...node, props } } };
  }
  if (edit.type === "mobile") return markLayout(edit.value === shell.mobileNavMode ? shell : { ...shell, mobileNavMode: edit.value }, edit.type);
  if (edit.type === "width") return markLayout(edit.value === shell.maxWidth ? shell : { ...shell, maxWidth: edit.value }, edit.type);
  if (edit.type === "sticky" || edit.type === "navigation") {
    const property = edit.type === "sticky" ? "stickyHeader" : "navigationStyle";
    if (shell[property] === edit.value) return markLayout(shell, edit.type);
    const name = edit.type === "sticky" ? "sticky" : "navStyle";
    const nodes = { ...shell.nodes };
    for (const id of shell.headerNodeIds) {
      const node = nodes[id];
      if (node?.kind === "navbar") nodes[id] = { ...node, props: { ...node.props, [name]: edit.value } };
    }
    return markLayout(edit.type === "sticky"
      ? { ...shell, nodes, stickyHeader: edit.value }
      : { ...shell, nodes, navigationStyle: edit.value }, edit.type);
  }
  const node = shell.nodes[edit.nodeId];
  if (!node || node.locked || !isRegionNode(shell, edit.nodeId) || node.disposition === "intentionally_deleted") return shell;
  if (edit.type === "footer-link-visibility") {
    if (node.id !== PUBLIC_SHELL_FOOTER || !supportsNativeLinks(shell, node.id, "links") ||
        node.parentId !== null || node.slotName !== "footer" || node.kind !== "footer" ||
        shell.footerNodeIds.filter(id => id === node.id).length !== 1 || node.disposition === "explicit_blank") return shell;
    const rows = Array.isArray(node.props.links) ? node.props.links : [];
    const matches = rows.filter(row => row?.id === edit.linkId);
    if (matches.length !== 1 || !isNativeFooterVisibilityCandidate(matches[0]) || matches[0].url !== edit.expectedUrl) return shell;
    const previous = node.props[PUBLIC_SHELL_FOOTER_HIDDEN];
    const hidden = new Set<string>(Array.isArray(previous) ? previous.filter((id): id is string => typeof id === "string") : []);
    if (hidden.has(edit.linkId) === edit.hidden || (edit.hidden && hidden.size >= 80)) return shell;
    if (edit.hidden) hidden.add(edit.linkId);
    else hidden.delete(edit.linkId);
    const props = { ...node.props };
    if (hidden.size) props[PUBLIC_SHELL_FOOTER_HIDDEN] = [...hidden];
    else delete props[PUBLIC_SHELL_FOOTER_HIDDEN];
    return { ...shell, nodes: { ...shell.nodes, [node.id]: { ...node, props } } };
  }
  if (edit.type === "move") {
    const ids = shell[edit.region];
    const index = ids.indexOf(edit.nodeId);
    const next = moved(ids, index, edit.delta);
    if (!next || shell.nodes[ids[index + edit.delta]]?.locked) return shell;
    const nodes = { ...shell.nodes };
    for (let order = 0; order < next.length; order++) {
      const sibling = nodes[next[order]];
      if (sibling && sibling.order !== order) nodes[sibling.id] = { ...sibling, order };
    }
    return { ...shell, [edit.region]: next, nodes };
  }
  if (edit.type === "link-label") {
    const links = node.props[edit.property];
    if (!Array.isArray(links) || !edit.label.trim() || edit.label === edit.expectedLabel) return shell;
    const matches = links.map((link, index) => ({ link, index })).filter(({ link }) =>
      link != null && typeof link === "object" && link.id === edit.linkId);
    if (matches.length !== 1) return shell;
    const { link, index } = matches[0];
    const publishable = supportsNativeLinks(shell, node.id, edit.property);
    if (!canRenameShellLink(link) || link.label !== edit.expectedLabel || (publishable && !nativeLink(link))) return shell;
    const next = [...links];
    next[index] = { ...link, label: edit.label };
    const previous = node.props.publicShellLabelEdits;
    const edited = Array.isArray(previous) ? previous.filter((id): id is string => typeof id === "string") : [];
    const props = { ...node.props, [edit.property]: next,
      ...(publishable ? { publicShellLabelEdits: [...new Set([...edited, link.id])] } : {}),
    };
    return { ...shell, nodes: { ...shell.nodes, [node.id]: { ...node, props } } };
  }
  if (edit.type === "move-link") {
    const links = node.props[edit.property];
    if (!Array.isArray(links)) return shell;
    const sorted = moved(links, edit.index, edit.delta);
    const publishable = supportsNativeLinks(shell, node.id, edit.property);
    if (!sorted || (publishable && (!nativeLink(links[edit.index]) || !nativeLink(links[edit.index + edit.delta])))) return shell;
    const props = { ...node.props, [edit.property]: sorted,
      ...(publishable ? { publicShellOrderAuthored: true } : {}),
    };
    return { ...shell, nodes: { ...shell.nodes, [node.id]: { ...node, props } } };
  }
  const hidden = node.disposition === "explicit_blank";
  if (edit.visible !== hidden) return shell;
  const props = { ...node.props };
  if (!edit.visible) props.studioPreviousDisposition = node.disposition;
  const restored = props.studioPreviousDisposition === "inherited" ? "inherited" : "authored";
  if (edit.visible) delete props.studioPreviousDisposition;
  return {
    ...shell,
    nodes: { ...shell.nodes, [node.id]: { ...node, props, disposition: edit.visible ? restored : "explicit_blank" } },
  };
}

function canRenameShellLink(link: Record<string, unknown> | null): link is Record<string, unknown> & { id: string; label: string } {
  return Boolean(link && typeof link.id === "string" && link.id && typeof link.label === "string" &&
    !link.action && !link.locked && !link.lockedByPolicy);
}

function ShellLinkLabelEditor({ label, disabled, onApply }: {
  label: string;
  disabled: boolean;
  onApply: (expected: string, label: string) => void;
}) {
  const [draft, setDraft] = useState(label);
  useEffect(() => setDraft(label), [label]);
  const editable = !disabled && Boolean(draft.trim()) && draft !== label;
  const apply = () => { if (editable) onApply(label, draft); };
  return (
    <div className="flex basis-full items-end gap-2">
      <label className="grid min-w-0 flex-1 gap-1">
        <span className="text-muted-foreground">Link label: {label}</span>
        <input
          type="text"
          value={draft}
          disabled={disabled}
          onChange={(event) => setDraft(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") { event.preventDefault(); apply(); }
            if (event.key === "Escape") { event.stopPropagation(); setDraft(label); }
          }}
          className="rounded-md border border-input bg-background px-2 py-1"
        />
      </label>
      <button type="button" disabled={!editable} onClick={apply} className="rounded-md border border-input px-2 py-1 disabled:opacity-40">
        Apply label
      </button>
    </div>
  );
}

export function StudioShellControls({
  shell,
  onChange,
  disabled = false,
}: {
  shell: ShellTemplate;
  onChange: (shell: ShellTemplate, description: string) => void;
  disabled?: boolean;
}) {
  const submit = (edit: StudioShellEdit, message: string) => {
    if (disabled) return;
    const next = applyStudioShellEdit(shell, edit);
    if (next !== shell) onChange(next, message);
  };
  const nativeShell = hasNativeShell(shell);
  const nativeMobileChoice = nativeShell && shell.nodes[publicNavbarId].props.publicShellMobileAuthored !== true ? "inherit" : shell.mobileNavMode;
  const selectClass = "rounded-md border border-input bg-background px-2 py-1 text-sm";
  const buttonClass = "rounded-md border border-input px-2 py-1 text-xs focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-40";
  return (
    <fieldset disabled={disabled} className="min-w-0 space-y-4 border-t border-border p-3">
      <legend className="sr-only">Shared navigation and footer</legend>
      <p className="text-xs text-muted-foreground">
        Editing {shell.name} changes its shared draft, not the active site. Published public layout settings and approved link labels, order, or footer visibility keep native destinations and access rules. Component visibility and placement stay preview-only.
      </p>
      <div className="grid grid-cols-1 gap-3">
        <label className="grid gap-1 text-xs">
          Mobile navigation
          <select className={selectClass} value={nativeMobileChoice} onChange={(event) => {
            const value = event.currentTarget.value;
            if (value === "inherit") submit({ type: "inherit-mobile" }, "Use current site mobile navigation");
            if (value === "drawer" || value === "inline" || value === "none") submit({ type: "mobile", value }, "Change mobile navigation");
          }}>
            {nativeShell && <option value="inherit">Use current site layout</option>}
            <option value="drawer">Drawer</option><option value="inline">Inline</option><option value="none">Hidden</option>
          </select>
        </label>
        <label className="grid gap-1 text-xs">
          Navigation style
          <select className={selectClass} value={shell.navigationStyle} onChange={(event) => {
            const value = event.currentTarget.value;
            if (value === "links" || value === "pills") submit({ type: "navigation", value }, "Change navigation style");
          }}>
            <option value="links">Links</option><option value="pills">Pills</option>
          </select>
        </label>
        <label className="grid gap-1 text-xs">
          Shared layout width
          <select className={selectClass} value={shell.maxWidth} onChange={(event) => {
            const value = event.currentTarget.value;
            if (value === "standard" || value === "wide" || value === "full") submit({ type: "width", value }, "Change shared layout width");
          }}>
            <option value="standard">Standard</option><option value="wide">Wide</option><option value="full">Full</option>
          </select>
        </label>
        <label className="flex items-center gap-2 text-xs">
          <input type="checkbox" checked={shell.stickyHeader} onChange={(event) => submit({ type: "sticky", value: event.currentTarget.checked }, "Change sticky header")} />
          Sticky header
        </label>
      </div>
      {(["headerNodeIds", "footerNodeIds"] as const).map((region) => (
        <StudioInspectorDisclosure disclosureId={`shell-${region}`} key={region} className="space-y-2 rounded-md border border-border p-2">
          <summary className="cursor-pointer text-xs font-semibold focus-visible:outline-2 focus-visible:outline-ring">{region === "headerNodeIds" ? "Header" : "Footer"}</summary>
          {shell[region].length ? (
            <ol className="space-y-2">
              {shell[region].map((id, index) => {
                const node = shell.nodes[id];
                if (!node) return <li key={id} className="text-xs text-muted-foreground">Missing component: {id}</li>;
                const locked = Boolean(node.locked || node.disposition === "intentionally_deleted");
                const visible = node.disposition !== "explicit_blank" && node.disposition !== "intentionally_deleted";
                return (
                  <li key={id} className="space-y-2 rounded border border-border p-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <label className="flex items-center gap-2 text-xs">
                        <input type="checkbox" checked={visible} disabled={locked}
                          onChange={(event) => submit({ type: "visibility", nodeId: id, visible: event.currentTarget.checked }, "Change " + node.name + " visibility")} />
                        Show {node.name}
                      </label>
                      <div className="flex items-center gap-1">
                        {([-1, 1] as const).map((delta) => {
                          const target = shell[region][index + delta];
                          const direction = delta < 0 ? "up" : "down";
                          return <button key={delta} type="button" className={buttonClass}
                            aria-label={"Move " + node.name + " " + direction}
                            disabled={locked || !target || Boolean(shell.nodes[target]?.locked)}
                            onClick={() => submit({ type: "move", region, nodeId: id, delta }, "Move " + node.name + " " + direction)}>
                            {delta < 0 ? "Up" : "Down"}
                          </button>;
                        })}
                      </div>
                    </div>
                    {(["links", "navigation"] as const).map((property) => {
                      const value = node.props[property];
                      if (!Array.isArray(value) || !value.length) return null;
                      return (
                        <ol key={property} aria-label={node.name + " " + property} className="ml-3 space-y-1 border-l border-border pl-2">
                          {value.map((item, linkIndex) => {
                            const entry = item && typeof item === "object" ? item as Record<string, unknown> : null;
                            const nativeLinks = supportsNativeLinks(shell, id, property);
                            const eligible = !nativeLinks || nativeLink(entry);
                            const text = typeof entry?.label === "string" && entry.label ? entry.label : "Link " + (linkIndex + 1);
                            return (
                              <li key={typeof entry?.id === "string" ? entry.id : linkIndex} className="flex flex-wrap items-center justify-between gap-2 text-xs">
                                <span>{text}</span>
                                <div className="flex gap-1">
                                  {([-1, 1] as const).map((delta) => {
                                    const direction = delta < 0 ? "up" : "down";
                                    return <button key={delta} type="button" className={buttonClass}
                                      aria-label={"Move link " + text + " " + direction}
                                      disabled={locked || !eligible || linkIndex + delta < 0 || linkIndex + delta >= value.length || (nativeLinks && !nativeLink(value[linkIndex + delta]))}
                                      onClick={() => submit({ type: "move-link", nodeId: id, property, index: linkIndex, delta }, "Move link " + text + " " + direction)}>
                                      {delta < 0 ? "Up" : "Down"}
                                    </button>;
                                  })}
                                </div>
                                {nativeLinks && id === PUBLIC_SHELL_FOOTER && isNativeFooterVisibilityCandidate(entry) &&
                                  value.filter(item => item?.id === entry.id).length === 1 && (
                                  <label className="flex items-center gap-1">
                                    <input type="checkbox" aria-label={"Hide footer link " + text} disabled={locked || !visible}
                                      checked={Array.isArray(node.props[PUBLIC_SHELL_FOOTER_HIDDEN]) && node.props[PUBLIC_SHELL_FOOTER_HIDDEN].includes(entry.id)}
                                      onChange={event => submit({ type: "footer-link-visibility", nodeId: id, linkId: entry.id,
                                        expectedUrl: entry.url, hidden: event.currentTarget.checked }, "Change footer link visibility")} />
                                    Hide in footer
                                  </label>
                                )}
                                {eligible && canRenameShellLink(entry) && (
                                  <ShellLinkLabelEditor label={entry.label} disabled={locked || disabled}
                                    onApply={(expectedLabel, label) => submit(
                                      { type: "link-label", nodeId: id, property, linkId: entry.id, expectedLabel, label },
                                      "Change shared link label",
                                    )} />
                                )}
                              </li>
                            );
                          })}
                        </ol>
                      );
                    })}
                  </li>
                );
              })}
            </ol>
          ) : <p className="text-xs text-muted-foreground">No components in this region.</p>}
        </StudioInspectorDisclosure>
      ))}
    </fieldset>
  );
}
