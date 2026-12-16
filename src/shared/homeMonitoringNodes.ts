import { MAX_MONITORING_INSTANCES, monitoringPlacements, sanitizeMonitoringInstances, type NativeMonitoringInstance } from "./nativeMonitoring";
import type { GraphNode, SiteGraphDocument } from "./pageGraph";

export const HOME_MONITORING_DOC = "doc-home";
export const HOME_MONITORING_NODE = "home-telemetry";
export const HOME_MONITORING_CODEC = "nativeHomeMonitoringNodes";
const itemProp = "nativeHomeMonitoringItem";
const prefix = "home-monitoring-card--";
export const homeMonitoringNodeId = (id: string) => prefix + id;
export const isHomeMonitoringSlot = (slot: string) => monitoringPlacements.some(value => value === slot);
export const isHomeMonitoringCard = (node: GraphNode) => node.id.startsWith(prefix) &&
  node.kind === "counters" && node.parentId === HOME_MONITORING_NODE && Object.hasOwn(node.props, itemProp);

export function makeHomeMonitoringCard(card: NativeMonitoringInstance, order: number): GraphNode {
  const { placement, ...appearance } = card;
  return { id: homeMonitoringNodeId(card.id), kind: "counters",
    name: card.kind === "schedule" ? "Scheduled Store Check" : "Store Monitoring",
    parentId: HOME_MONITORING_NODE, slotName: placement, order, disposition: "authored",
    props: { [itemProp]: appearance }, originTag: "authored" };
}

/** Versioned ownership distinguishes inherited legacy, authored empty, and invalid future codecs. */
export function readHomeMonitoringNodes(graph: SiteGraphDocument, anchor: GraphNode): NativeMonitoringInstance[] | undefined {
  if (anchor.props[HOME_MONITORING_CODEC] !== 1) return;
  const rows: NativeMonitoringInstance[] = [];
  for (const [key, node] of Object.entries(graph.documents[HOME_MONITORING_DOC]?.nodes ?? {}).sort(([, a], [, b]) => a.order - b.order || a.id.localeCompare(b.id))) {
    if (key !== node.id || !isHomeMonitoringCard(node) || node.originTag === "synthetic_fixture" ||
        node.action || node.binding || node.definitionRef || !Number.isSafeInteger(node.order) || node.disposition === "explicit_blank" || node.disposition === "intentionally_deleted" ||
        (node.visibleAudiences !== undefined && (!Array.isArray(node.visibleAudiences) ||
          (node.visibleAudiences.length && !node.visibleAudiences.includes("anonymous"))))) continue;
    const item = node.props[itemProp];
    if (!item || typeof item !== "object" || !Object.hasOwn(item, "id") ||
        homeMonitoringNodeId((item as { id: string }).id) !== node.id) continue;
    const clean = sanitizeMonitoringInstances([{ ...item, placement: node.slotName }])?.[0];
    if (!clean) continue;
    rows.push(clean);
    if (rows.length === MAX_MONITORING_INSTANCES) break;
  }
  return rows;
}
