import assert from "node:assert/strict";
import test from "node:test";
import { buildServerSettingsPageRecipe } from "../serverSettingsPageRecipe";

test("server settings recipe keeps the manager boundary and contains only editable presentation", () => {
  const { route, document } = buildServerSettingsPageRecipe();
  assert.equal(route.path, "/dashboard/servers/:serverId/settings");
  assert.equal(route.dynamicKey, "serverId");
  assert.equal(route.minAudience, "manager");
  assert.equal(route.robots, "noindex,nofollow");
  assert.equal(document.routeId, route.id);
  const nodes = Object.values(document.nodes);
  assert.deepEqual(nodes.filter((node) => node.kind === "heading").map((node) => node.name),
    ["Server Settings", "Channel & roles", "Customizations", "Live Widget", "Vehicle Cards"]);
  for (const node of nodes) {
    assert.deepEqual(node.visibleAudiences, ["manager", "admin"]);
    assert.ok(!node.locked);
    assert.ok(!node.binding && !node.action);
    assert.ok(["stack", "heading", "text"].includes(node.kind));
  }
  document.nodes["srv-settings-title"].props.text = "My server settings";
  assert.equal(buildServerSettingsPageRecipe().document.nodes["srv-settings-title"].props.text, "Server Settings");
});

import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { GraphRenderer } from "../../web/components/composer/GraphRenderer";
import { migratePresentationToGraph } from "../graphMigration";
import { createDefaultPresentationConfig } from "../presentation";

test("migrated Server Settings displays editable copy while its save simulator is preview-only", () => {
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  const route = graph.routes["route-server-settings"];
  const document = graph.documents[route.documentId];
  const records = [{ id: "sample-only", guildId: "studio-fixture" }];
  const html = (audience: "anonymous" | "manager", previewMode: boolean) =>
    renderToStaticMarkup(createElement(GraphRenderer, { document, graph, audience, previewMode, records }));
  assert.doesNotMatch(html("anonymous", true), /Notification Channel|Save server settings/);
  const nativeLike = html("manager", false);
  assert.match(nativeLike, /Notification Channel/);
  assert.doesNotMatch(nativeLike, /Save server settings|Guild studio-fixture/);
  assert.match(html("manager", true), /Save server settings/);
  assert.equal(document.nodes["srv-settings-title"].locked, undefined);
});
