import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { buildAdminPageRecipes } from "../adminPageRecipes";
import { migratePresentationToGraph } from "../graphMigration";
import { createDefaultPresentationConfig } from "../presentation";
import { executeUpdateNode } from "../graphCommands";
import { resolveDocumentHttpPolicy } from "../routePolicy";
import { GraphRenderer } from "../../web/components/composer/GraphRenderer";

const recipes = buildAdminPageRecipes();

test("Admin migration covers the registered client route set with independent documents", () => {
  const router = readFileSync("src/web/router.tsx", "utf8");
  const paths = [...router.matchAll(/path: "(\/admin(?:\/[a-z-]+)?)"/g)].map(match => match[1]);
  assert.deepEqual(recipes.map(({ route }) => route.path).sort(), paths.sort());
  assert.equal(new Set(recipes.map(({ document }) => document.id)).size, 14);
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  for (const { route, document } of recipes) {
    assert.deepEqual(graph.documents[document.id], document);
    assert.equal(graph.routes[route.id].minAudience, "admin");
    for (const role of ["anonymous", "member", "manager"] as const) {
      assert.equal(resolveDocumentHttpPolicy(route.path, { graph }, role).status, 403);
    }
    assert.equal(resolveDocumentHttpPolicy(route.path, { graph }, "admin").status, 200);
  }
});

for (const { route, document, source } of recipes) {
  test(route.path + " exposes only editable static presentation from its native owner", () => {
    const native = readFileSync(source, "utf8").replaceAll("&amp;", "&");
    const graph = migratePresentationToGraph(createDefaultPresentationConfig());
    const nodes = Object.values(document.nodes);
    assert.ok(document.rootNodeIds.length >= 2);
    for (const node of nodes) {
      assert.equal(node.locked, undefined);
      assert.equal(node.action, undefined);
      assert.equal(node.binding, undefined);
      assert.deepEqual(node.visibleAudiences, ["admin"]);
      if (node.kind !== "stack") assert.ok(native.includes(String(node.props.text)), node.id);
    }
    const heading = nodes.find(node => node.headingLevel === 1)!;
    assert.ok(native.includes('title="' + heading.props.text + '"'));
    assert.ok(native.includes('description="' + route.description + '"'));
    const edit = executeUpdateNode(graph, {
      documentId: document.id, nodeId: heading.id, patchProps: { text: "Fixture title" },
    });
    assert.equal(edit.ok, true);
    assert.deepEqual(graph.documents[document.id], document);
    const render = (audience: "admin" | "anonymous") => renderToStaticMarkup(
      createElement(GraphRenderer, {
        graph: edit.graph, document: edit.graph.documents[document.id], audience, previewMode: true,
      }),
    );
    const html = render("admin");
    assert.match(html, /Fixture title/);
    assert.doesNotMatch(html, /<(button|input|form|a)\b/);
    assert.doesNotMatch(render("anonymous"), /Fixture title/);
  });
}

test("Studio route audience hides even unlabeled draft nodes before rendering", () => {
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  const route = graph.routes["route-changelog"];
  assert.equal(route.minAudience, "member");
  const document = graph.documents[route.documentId];
  const node = document.nodes["changelog-header"];
  node.props = { ...node.props, text: "Fixture protected draft heading" };
  assert.equal(node.visibleAudiences, undefined);
  const render = (audience: "anonymous" | "member") => renderToStaticMarkup(createElement(GraphRenderer, {
    graph, document, audience, previewMode: true,
  }));
  assert.doesNotMatch(render("anonymous"), /Fixture protected draft heading/);
  assert.match(render("member"), /Fixture protected draft heading/);
});
