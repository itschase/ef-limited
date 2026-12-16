import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { GraphRenderer } from "../../web/components/composer/GraphRenderer";
import type { PublicContentSection } from "../pageSections";
import { executeUpdateNode } from "../graphCommands";
import { migratePresentationToGraph } from "../graphMigration";
import { createDefaultPresentationConfig } from "../presentation";

test("custom-page migration preserves native visible order and a hidden section's authored content", () => {
  const bundle = createDefaultPresentationConfig();
  const sec = (id: string, after: string, enabled = true): PublicContentSection => ({
    id, after, enabled, kind: "text", title: id + " heading", body: id + " exact body",
    style: "bordered", alignment: "left", spacing: "standard", icon: "info",
    buttonLabel: id + " label", buttonUrl: "/history",
  });
  const sections = [sec("end-first", "end"), sec("start-later", "start"), sec("hidden", "start", false)];
  sections[0].body += "\nFixture preserved line\n\nFixture second paragraph";
  bundle.pages!.site.customPages = [{
    id: "editorial-test", slug: "test", enabled: true, title: "Existing title", description: "",
    sections,
  }];
  const graph = migratePresentationToGraph(bundle);
  const document = graph.documents["doc-custom-editorial-test"];
  const [_, start, hidden, end] = document.rootNodeIds;
  assert.equal(start, "custom-editorial-test-extra-start-later");
  assert.equal(hidden, "custom-editorial-test-extra-hidden");
  assert.equal(end, "custom-editorial-test-extra-end-first");
  assert.deepEqual(document.nodes[hidden].props.legacySection, sections[2]);
  assert.equal(document.nodes[hidden].disposition, "explicit_blank");
  const edited = executeUpdateNode(graph, {
    documentId: document.id, nodeId: start,
    patchProps: { heading: "", body: "Fixture edited body", buttonLabel: "", buttonUrl: "" },
  });
  assert.equal(edited.ok, true);
  const preview = renderToStaticMarkup(createElement(GraphRenderer, {
    graph: edited.graph, document: edited.graph.documents[document.id], previewMode: true,
  }));
  assert.match(preview, /Fixture edited body/);
  assert.doesNotMatch(preview, /start-later heading|start-later exact body|start-later label|hidden exact body/);
  assert.ok(preview.indexOf("Fixture edited body") < preview.indexOf("end-first exact body"));
  const original = renderToStaticMarkup(createElement(GraphRenderer, { graph, document, previewMode: true }));
  assert.match(original, /start-later exact body/);
  const published = renderToStaticMarkup(createElement(GraphRenderer, { graph, document }));
  assert.match(published, /end-first exact body\nFixture preserved line<\/p><p[^>]+>Fixture second paragraph<\/p>/);
  assert.deepEqual(bundle.pages!.site.customPages[0].sections, sections);
});
