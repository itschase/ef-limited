// Purposefully not part of the public graph: Changelog is a member route. Only
// the existing public site-copy fields can carry these two authored overrides.
import type { SiteGraphDocument } from "./pageGraph";
import type { SiteContentConfig } from "./siteContent";

export const CHANGELOG_NATIVE_DOCUMENT = "doc-changelog";
export const CHANGELOG_NATIVE_HEADING = "changelog-header";
export const changelogNativeFields = [
  ["nativeChangelogTitle", "changelogHeading", "Changelog title"],
  ["nativeChangelogIntro", "changelogDescription", "Changelog introduction"],
] as const;
export const CHANGELOG_NATIVE_LIMIT = 400;
type Copy = Pick<SiteContentConfig, "changelogHeading" | "changelogDescription">;

export function getNativeChangelogHeading(graph: SiteGraphDocument | undefined) {
  const route = graph?.routes?.["route-changelog"];
  const doc = graph?.documents?.[CHANGELOG_NATIVE_DOCUMENT];
  if (graph?.isSyntheticSandbox || !route || route.id !== "route-changelog" || route.path !== "/changelog" ||
      route.builtInKey !== "changelog" || route.isSyntheticFixture || route.enabled !== true || route.minAudience !== "member" ||
      route.documentId !== CHANGELOG_NATIVE_DOCUMENT || doc?.id !== route.documentId ||
      doc.routeId !== route.id || !doc.rootNodeIds.includes(CHANGELOG_NATIVE_HEADING)) return;
  const node = doc.nodes[CHANGELOG_NATIVE_HEADING];
  if (node?.id !== CHANGELOG_NATIVE_HEADING || node.kind !== "heading" || node.parentId !== null ||
      node.slotName !== "root" || node.originTag === "synthetic_fixture" || node.disposition === "explicit_blank" ||
      node.disposition === "intentionally_deleted" ||
      (node.visibleAudiences?.length && !node.visibleAudiences.includes("member"))) return;
  return node;
}

export function resolveNativeChangelogCopy(graph: SiteGraphDocument | undefined, legacy: Copy): Copy {
  const props = getNativeChangelogHeading(graph)?.props;
  const result = { changelogHeading: legacy.changelogHeading, changelogDescription: legacy.changelogDescription };
  if (!props) return result;
  for (const [prop, field] of changelogNativeFields) {
    const value = Object.hasOwn(props, prop) ? props[prop] : undefined;
    if (typeof value === "string" && value.length <= CHANGELOG_NATIVE_LIMIT && (field !== "changelogHeading" || value.trim()))
      result[field] = value;
  }
  return result;
}
