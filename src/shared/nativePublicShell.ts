import type { GraphNode, ShellTemplate, SiteGraphDocument } from "./pageGraph";
import type { WebsiteLink } from "./website";

export const PUBLIC_SHELL_ID = "shell-public";
export const PUBLIC_SHELL_NAVBAR = "shell-public-navbar";
export const PUBLIC_SHELL_MOBILE = "shell-public-mobile-menu";
export const PUBLIC_SHELL_FOOTER = "shell-public-footer";
export const PUBLIC_SHELL_LABEL_EDITS = "publicShellLabelEdits";
export const PUBLIC_SHELL_ORDER_AUTHORED = "publicShellOrderAuthored";
export const PUBLIC_SHELL_FOOTER_HIDDEN = "publicShellFooterHidden";
const settings = ["publicShellWidthAuthored", "publicShellStickyAuthored",
  "publicShellNavigationAuthored", "publicShellMobileAuthored"] as const;

type NativeRegion = {
  id: string; kind: GraphNode["kind"]; slot: "header" | "footer";
};
const navbar: NativeRegion = { id: PUBLIC_SHELL_NAVBAR, kind: "navbar", slot: "header" };
const mobile: NativeRegion = { id: PUBLIC_SHELL_MOBILE, kind: "mobile_menu", slot: "header" };
const footer: NativeRegion = { id: PUBLIC_SHELL_FOOTER, kind: "footer", slot: "footer" };

function regionNode(shell: ShellTemplate, { id, kind, slot }: NativeRegion) {
  const ids = slot === "header" ? shell.headerNodeIds : shell.footerNodeIds;
  const node = shell.nodes?.[id];
  if (!Array.isArray(ids) || ids.filter(value => value === id).length !== 1 || node?.id !== id || node.kind !== kind ||
      node.parentId !== null || node.slotName !== slot ||
      node.disposition === "explicit_blank" || node.disposition === "intentionally_deleted" ||
      (node.visibleAudiences !== undefined &&
        (!Array.isArray(node.visibleAudiences) || (node.visibleAudiences.length && !node.visibleAudiences.includes("anonymous"))))) return;
  return node;
}

const isPublicShell = (shell: ShellTemplate | undefined): shell is ShellTemplate =>
  shell?.id === PUBLIC_SHELL_ID && shell.kind === "public";
export function hasNativePublicHeader(shell: ShellTemplate | undefined): boolean {
  return isPublicShell(shell) && Boolean(regionNode(shell, navbar));
}
export function hasNativePublicFooter(shell: ShellTemplate | undefined): boolean {
  return isPublicShell(shell) && Boolean(regionNode(shell, footer));
}

const safeId = (value: unknown): value is string =>
  typeof value === "string" && value.length > 0 && value.length <= 160 && !/[\x00-\x1f\x7f]/.test(value);
const safeLabel = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0 && value.length <= 100 && !/[\x00-\x1f\x7f]/.test(value);
const publicLink = (link: WebsiteLink) => link.enabled === true && link.audience === "everyone" && !link.action;
function protectedUrl(url: string) {
  const local = url.match(/^(?:https?:\/\/[^/]+)?(\/[^?#]*)/i)?.[1];
  return local !== undefined && /^\/(?:admin|dashboard|server-manager|settings|account|login|logout|auth|api)(?:\/|$)/i.test(local);
}

export function isNativeFooterVisibilityCandidate(value: unknown): value is WebsiteLink {
  if (!value || typeof value !== "object") return false;
  const link = value as Record<string, unknown>;
  // These are required footer destinations, not ordinary hideable copies.
  const legal = typeof link.url === "string" &&
    /^(?:https?:\/\/[^/]+)?\/(?:terms-of-service|privacy-policy)(?:\/)?(?:[?#].*)?$/i.test(link.url);
  return safeId(link.id) && link.id !== "terms" && link.id !== "privacy" &&
    typeof link.url === "string" && link.url.trim().length > 0 && !legal && !protectedUrl(link.url) &&
    link.audience === "everyone" && link.enabled === true && !link.action && !link.locked && !link.lockedByPolicy &&
    Array.isArray(link.placements) && link.placements.includes("footer");
}

function footerHiddenIds(node: GraphNode | undefined): string[] {
  const ids = node?.props?.[PUBLIC_SHELL_FOOTER_HIDDEN];
  return Array.isArray(ids) ? [...new Set(ids.filter(safeId))].slice(0,80) : [];
}

function markers(node: GraphNode) {
  return Array.isArray(node.props?.[PUBLIC_SHELL_LABEL_EDITS])
    ? node.props[PUBLIC_SHELL_LABEL_EDITS].filter(safeId).slice(0, 80) : [];
}

export function projectPublicNativeShellProps(shell: ShellTemplate | undefined, node: GraphNode) {
  const out: GraphNode["props"] = {};
  if (!isPublicShell(shell)) return out;
  const region = [navbar, mobile, footer].find(item => regionNode(shell,item) === node);
  if (!region) return out;
  if (region.slot === "header" && region.id === PUBLIC_SHELL_NAVBAR) {
    for (const key of settings) if (node.props?.[key] === true) out[key] = true;
  }
  const edits = markers(node);
  if (edits.length) out[PUBLIC_SHELL_LABEL_EDITS] = [...new Set(edits)];
  if (node.props?.[PUBLIC_SHELL_ORDER_AUTHORED] === true) out[PUBLIC_SHELL_ORDER_AUTHORED] = true;
  const rows = Array.isArray(node.props?.links) ? node.props.links : [];
  const hidden = region.id === PUBLIC_SHELL_FOOTER ? footerHiddenIds(node).filter(id => {
    const matches = rows.filter(row => row?.id === id);
    return matches.length === 1 && isNativeFooterVisibilityCandidate(matches[0]);
  }) : [];
  if (hidden.length) out[PUBLIC_SHELL_FOOTER_HIDDEN] = hidden;
  if (edits.length || hidden.length || out[PUBLIC_SHELL_ORDER_AUTHORED] === true) {
    // Native resolver sees only unique, publicly actionable link candidates.
    // It must still verify each identity against the legacy site link.
    out.publicShellLinkCandidates = rows.filter(entry =>
      entry && safeId(entry.id) && rows.filter(other => other?.id === entry.id).length === 1 &&
      typeof entry.url === "string" && entry.audience === "everyone" &&
      entry.enabled !== false && !entry.action && !entry.locked && !entry.lockedByPolicy
    ).slice(0,80).map(entry => ({ id: entry.id, url: entry.url, audience: entry.audience,
      ...(safeLabel(entry.label) ? { label: entry.label } : {}),
    }));
  }
  return out;
}

function applyLinks(base: WebsiteLink[], node: GraphNode | undefined, placement: "header" | "footer") {
  const rows: unknown = node?.props?.publicShellLinkCandidates ?? node?.props?.links;
  if (!node || !Array.isArray(rows)) return base;
  const editIds = new Set(markers(node));
  const order = node.props?.[PUBLIC_SHELL_ORDER_AUTHORED] === true;
  const hidden = new Set(placement === "footer" ? footerHiddenIds(node) : []);
  if (!editIds.size && !order && !hidden.size) return base;
  const candidates = base.filter(link => publicLink(link) && !protectedUrl(link.url) && link.placements.includes(placement));
  const possible = new Map(candidates.filter(link =>
    base.filter(other => other.id === link.id).length === 1
  ).map(link => [link.id, link] as const));
  const accepted: WebsiteLink[] = [];
  for (const entry of rows) {
    if (!entry || typeof entry !== "object" || !safeId(entry.id)) continue;
    const id = entry.id;
    const original = possible.get(id);
    if (!original || rows.filter(other => other?.id === id).length !== 1 ||
        entry.url !== original.url || entry.audience !== original.audience || entry.action ||
        entry.enabled === false || entry.locked || entry.lockedByPolicy) continue;
    accepted.push(editIds.has(id) && safeLabel(entry.label) && entry.label !== original.label ? { ...original, label: entry.label } : original);
  }
  const byId = new Map(accepted.map(link => [link.id,link]));
  let index = 0;
  const next = base.map(link => byId.has(link.id) ? (order ? accepted[index++] : byId.get(link.id)!) : link);
  const visible = hidden.size ? next.filter(link => !hidden.has(link.id) || byId.get(link.id) !== link ||
    !isNativeFooterVisibilityCandidate(link)) : next;
  return visible.length === base.length && visible.every((link, i) => link === base[i]) ? base : visible;
}

export interface NativePublicShellPresentation {
  headerLinks: WebsiteLink[];
  mobileLinks: WebsiteLink[];
  footerLinks: WebsiteLink[];
  sticky?: boolean;
  width?: ShellTemplate["maxWidth"];
  style?: ShellTemplate["navigationStyle"];
  mobile?: ShellTemplate["mobileNavMode"];
}

export function resolveNativePublicShell(
  source: string | undefined, graph: SiteGraphDocument | undefined, base: WebsiteLink[],
): NativePublicShellPresentation {
  const fallback = { headerLinks: base, mobileLinks: base, footerLinks: base };
  const shell = graph?.shells?.[PUBLIC_SHELL_ID];
  if (source !== "published" || graph?.isSyntheticSandbox || !isPublicShell(shell)) return fallback;
  const header = regionNode(shell,navbar);
  const headerLinks = applyLinks(base,header,"header");
  const mobileLinks = applyLinks(headerLinks,regionNode(shell,mobile),"header");
  const footerLinks = applyLinks(base,regionNode(shell,footer),"footer");
  const view: NativePublicShellPresentation = { headerLinks, mobileLinks, footerLinks };
  if (header?.props?.publicShellStickyAuthored === true && typeof shell.stickyHeader === "boolean") view.sticky = shell.stickyHeader;
  if (header?.props?.publicShellWidthAuthored === true &&
      (shell.maxWidth === "standard" || shell.maxWidth === "wide" || shell.maxWidth === "full")) view.width = shell.maxWidth;
  if (header?.props?.publicShellNavigationAuthored === true &&
      (shell.navigationStyle === "links" || shell.navigationStyle === "pills")) view.style = shell.navigationStyle;
  if (header?.props?.publicShellMobileAuthored === true &&
      (shell.mobileNavMode === "drawer" || shell.mobileNavMode === "inline" || shell.mobileNavMode === "none")) view.mobile = shell.mobileNavMode;
  if (view.mobile === "none") view.mobileLinks = mobileLinks.filter(link => !publicLink(link) || protectedUrl(link.url));
  return view;
}
