import test from "node:test";
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { GraphRenderer } from "../../web/components/composer/GraphRenderer";
import { createDefaultPresentationConfig } from "../presentation";
import { migratePresentationToGraph } from "../graphMigration";

test("composed tabs expose stable panel references without rendering inactive copy; dialogs start closed", () => {
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  const document = {
    id: "composed-interactive-test",
    routeId: "route-custom-interactive-test",
    rootNodeIds: ["tabs", "dialog"],
    salvagedNodes: {},
    nodes: {
      tabs: {
        id: "tabs", kind: "tabs" as const, name: "Vehicle views", parentId: null,
        slotName: "root", order: 0, disposition: "authored" as const,
        props: { tabs: [{ label: "Front", body: "Front gallery body" }, { label: "Rear", content: "Inactive panel copy" }] },
      },
      dialog: {
        id: "dialog", kind: "dialog" as const, name: "Gallery dialog", parentId: null,
        slotName: "root", order: 1, disposition: "authored" as const,
        props: { title: "Inspection details", body: "Open this for more details", triggerLabel: "Inspect gallery" },
      },
    },
  };
  const html = renderToStaticMarkup(createElement(GraphRenderer, { graph, document, previewMode: true }));
  const tabPanels = [...html.matchAll(/role="tab"[^>]*aria-controls="([^"]+)"/g)].map((match) => match[1]);
  assert.equal(tabPanels.length, 2);
  for (const id of tabPanels) assert.ok(html.includes(`id="${id}" role="tabpanel"`));
  assert.match(html, /role="tabpanel"[^>]* hidden=""/);
  assert.match(html, /Front gallery body/);
  assert.doesNotMatch(html, /Inactive panel copy/);
  assert.match(html, /aria-haspopup="dialog"[^>]*>Inspect gallery/);
  assert.match(html, /<dialog id="[^"]+" aria-labelledby="[^"]+"/);
  assert.doesNotMatch(html, /<dialog[^>]*\sopen(?:=|\s|>)/);
  assert.match(html, /Inspection details/);
});

test("Features widget exposes its original public fragment and authored empty copy only in the relevant state", () => {
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  const node = {
    id: "showcase", kind: "widget_preview" as const, name: "Notification preview",
    parentId: null, slotName: "root", order: 0, disposition: "authored" as const,
    binding: { providerId: "features_examples", requiredAudience: "anonymous" } as const,
    props: {
      anchorId: "discord-showcase", inStockEmptyHeading: "Exact empty title",
      inStockEmptyBody: "Preserve copy & links", soldOutEmptyHeading: "Alternate empty title",
    },
  };
  const document = {
    id: "features-empty-test", routeId: "route-custom-preview-test",
    rootNodeIds: [node.id], salvagedNodes: {}, nodes: { [node.id]: node },
  };
  const render = (options: { previewMode?: boolean; runtimeState?: "loading" }) =>
    renderToStaticMarkup(createElement(GraphRenderer, { graph, document, ...options }));
  const live = render({});
  assert.match(live, /id="discord-showcase"/);
  assert.match(live, /Exact empty title/);
  assert.match(live, /Preserve copy &amp; links/);
  assert.doesNotMatch(render({ previewMode: true }), /id="discord-showcase"/);
  assert.doesNotMatch(render({ runtimeState: "loading" }), /Exact empty title/);
});

test("History detail never substitutes another public row and retains authored stale state beside exact data", () => {
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  const root = {
    id: "detail", kind: "vehicle_detail" as const, name: "Detail", parentId: null,
    slotName: "root", order: 0, disposition: "authored" as const,
    binding: { providerId: "release_detail", requiredAudience: "anonymous" } as const, props: {},
  };
  const state = (id: string, slotName: string, text: string) => ({
    id, kind: "text" as const, name: id, parentId: root.id, slotName,
    order: 0, disposition: "authored" as const, props: { text },
  });
  const title = {
    ...state("title", "default", ""), binding: { providerId: "release_detail", fieldPath: "name" } as const,
  };
  const archive = state("archived", "stale", "Showing retained archive");
  const missing = state("missing", "empty", "This exact vehicle is missing");
  const document = {
    id: "history-detail-state-test", routeId: "route-history-detail",
    rootNodeIds: [root.id], salvagedNodes: {},
    nodes: { [root.id]: root, [title.id]: title, [archive.id]: archive, [missing.id]: missing },
  };
  const unrelated = { id: "other", name: "Wrong vehicle" };
  const base = { graph, document, records: [unrelated] };
  const absent = renderToStaticMarkup(createElement(GraphRenderer, base));
  assert.match(absent, /This exact vehicle is missing/);
  assert.doesNotMatch(absent, /Wrong vehicle/);
  const stale = renderToStaticMarkup(createElement(GraphRenderer, {
    ...base, runtimeState: "stale", activeRecord: { id: "selected", name: "Exact selected vehicle" },
  }));
  assert.match(stale, /Showing retained archive/);
  assert.match(stale, /Exact selected vehicle/);
  assert.doesNotMatch(stale, /Wrong vehicle|This exact vehicle is missing/);
  const down = renderToStaticMarkup(createElement(GraphRenderer, {
    ...base, runtimeState: "unavailable", activeRecord: { id: "selected", name: "Exact selected vehicle" },
  }));
  assert.match(down, /Couldn&#x27;t load vehicle history/);
  assert.doesNotMatch(down, /Exact selected vehicle|Wrong vehicle/);
});
