import assert from "node:assert/strict";
import test from "node:test";
import { migratePresentationToGraph } from "../graphMigration";
import { createDefaultPresentationConfig } from "../presentation";

test("Home suppresses blank built-ins without erasing separately authored sections", () => {
  const bundle = createDefaultPresentationConfig();
  const home = bundle.pages!.home;
  const exactBody = "Keep this wording—exactly.\n\nKeep the second paragraph.";
  home.extraSections = [{
    id: "saved-fixture", enabled: true, title: "Existing copy", body: exactBody,
    kind: "text", after: "end", icon: "info", alignment: "left", style: "subtle", spacing: "standard", buttonLabel: "Existing link", buttonUrl: "/history",
  }, {
    id: "disabled-fixture", enabled: false, title: "Hidden copy", body: "Do not render", buttonLabel: "", buttonUrl: "",
    kind: "text", after: "end", icon: "info", alignment: "left", style: "subtle", spacing: "standard",
  }];
  for (const input of [
    { ...home, initializedBlank: true, sectionOrder: undefined },
    { ...home, initializedBlank: undefined, sectionOrder: [] },
  ]) {
    const restored = JSON.parse(JSON.stringify({ ...bundle, pages: { ...bundle.pages, home: input } }));
    const graph = migratePresentationToGraph(restored);
    const document = graph.documents["doc-home"];
    assert.deepEqual(document.rootNodeIds, ["home-extra-saved-fixture"]);
    assert.equal(document.nodes["home-extra-saved-fixture"].props.body, exactBody);
    assert.equal(document.nodes["home-extra-saved-fixture"].props.buttonUrl, "/history");
    assert.equal(document.nodes["home-extra-disabled-fixture"], undefined);
    assert.equal(document.nodes["home-hero"], undefined);
  }
});

test("Legal migration preserves hidden clauses as inspectable content without rendering their copy", async () => {
  const { createElement } = await import("react");
  const { renderToStaticMarkup } = await import("react-dom/server");
  const { GraphRenderer } = await import("../../web/components/composer/GraphRenderer");
  for (const kind of ["terms", "privacy"] as const) {
    for (const hideAll of [false, true]) {
      const bundle = createDefaultPresentationConfig();
      const config = bundle.pages![kind];
      config.showSections = !hideAll;
      config.sections = [
        { id: "sealed-disabled", heading: "Existing hidden heading", body: "Exact hidden text\n\nSecond paragraph.", enabled: false },
        { id: "sealed-enabled", heading: "Existing enabled heading", body: "Exact enabled text.", enabled: true },
      ];
      const graph = migratePresentationToGraph(bundle);
      const document = graph.documents[`doc-${kind}`];
      const hidden = document.nodes[`${kind}-clause-sealed-disabled`];
      assert.equal(hidden.disposition, "explicit_blank");
      assert.equal(hidden.props.body, config.sections[0].body);
      assert.equal(hidden.legacySourceKey, `${kind}.sections.sealed-disabled`);
      assert.equal(document.nodes[`${kind}-clause-sealed-enabled`].disposition, hideAll ? "explicit_blank" : "authored");
      const html = renderToStaticMarkup(createElement(GraphRenderer, { graph, document, audience: "anonymous", previewMode: true }));
      assert.doesNotMatch(html, /Existing hidden heading|Exact hidden text/);
      assert.equal(html.includes("Existing enabled heading"), !hideAll);
    }
  }
});
