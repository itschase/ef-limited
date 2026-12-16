import type { GraphNode } from "./pageGraph";

export const graphMediaFits = ["cover", "contain"] as const;
export const graphMediaFocalPositions = ["center", "top", "bottom", "left", "right"] as const;
export type GraphMediaFit = typeof graphMediaFits[number];
export type GraphMediaFocalPosition = typeof graphMediaFocalPositions[number];

const positions: Record<GraphMediaFocalPosition, string> = {
  center: "50% 50%", top: "50% 0%", bottom: "50% 100%", left: "0% 50%", right: "100% 50%",
};

export function projectGraphMediaPlacement(node: Pick<GraphNode, "kind" | "props">): {
  graphMediaFit?: GraphMediaFit;
  graphMediaFocalPosition?: GraphMediaFocalPosition;
} {
  if (node.kind !== "image" && node.kind !== "gallery") return {};
  const fit = graphMediaFits.find(choice => choice === node.props.graphMediaFit);
  const focus = graphMediaFocalPositions.find(choice => choice === node.props.graphMediaFocalPosition);
  return { ...(fit ? { graphMediaFit: fit } : {}), ...(focus ? { graphMediaFocalPosition: focus } : {}) };
}

export function graphMediaImageStyle(node: Pick<GraphNode, "kind" | "props">) {
  const { graphMediaFit, graphMediaFocalPosition } = projectGraphMediaPlacement(node);
  if (!graphMediaFit && !graphMediaFocalPosition) return undefined;
  return {
    ...(graphMediaFit ? { objectFit: graphMediaFit } : {}),
    ...(graphMediaFocalPosition ? { objectPosition: positions[graphMediaFocalPosition] } : {}),
  };
}
