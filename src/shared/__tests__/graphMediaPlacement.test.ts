import assert from "node:assert/strict";
import test from "node:test";
import { graphMediaImageStyle, projectGraphMediaPlacement } from "../graphMediaPlacement";
import { migratePresentationToGraph } from "../graphMigration";
import { createDefaultPresentationConfig } from "../presentation";
import { projectVisitorGraph } from "../publicGraphProjection";
import type { GraphNode } from "../pageGraph";

test("graph image framing only accepts scoped enumerated choices and inherits when unset", () => {
  const props = { graphMediaFit: "contain", graphMediaFocalPosition: "top", images: ["/media/listings/1/0"] };
  assert.deepEqual(projectGraphMediaPlacement({ kind: "gallery", props }), {
    graphMediaFit: "contain", graphMediaFocalPosition: "top",
  });
  assert.deepEqual(graphMediaImageStyle({ kind: "image", props }), { objectFit: "contain", objectPosition: "50% 0%" });
  assert.equal(graphMediaImageStyle({ kind: "image", props: { graphMediaFit: null, graphMediaFocalPosition: null } }), undefined);
  assert.deepEqual(projectGraphMediaPlacement({ kind: "text", props }), {});
  assert.deepEqual(projectGraphMediaPlacement({ kind: "image", props: { graphMediaFit: "fill", graphMediaFocalPosition: "unknown" } }), {});
});

test("anonymous custom graph projects bounded framing only on approved reachable media", () => {
  const bundle = createDefaultPresentationConfig();
  bundle.pages!.site.customPages = [{
    id: "graph-framing", slug: "graph-framing", title: "Gallery", description: "", enabled: true, sections: [],
  }];
  const graph = migratePresentationToGraph(bundle);
  const doc = graph.documents["doc-custom-graph-framing"];
  for (const [id, kind, visibleAudiences] of [
    ["image", "image", ["anonymous"]],
    ["gallery", "gallery", ["anonymous"]],
    ["secret", "image", ["admin"]],
    ["heading", "heading", ["anonymous"]],
  ] as const) {
    doc.rootNodeIds.push(id);
    doc.nodes[id] = {
      id, kind, name: id, parentId: null, slotName: "root", order: doc.rootNodeIds.length - 1,
      disposition: "authored", visibleAudiences: [...visibleAudiences], props: {
        graphMediaFit: "contain", graphMediaFocalPosition: "left", text: id,
      },
    } satisfies GraphNode;
  }
  const projected = projectVisitorGraph(graph, bundle.pages!.home).documents[doc.id].nodes;
  assert.equal(projected.image.props.graphMediaFit, "contain");
  assert.equal(projected.gallery.props.graphMediaFocalPosition, "left");
  assert.equal(projected.secret, undefined);
  assert.equal(projected.heading.props.graphMediaFit, undefined);
});
