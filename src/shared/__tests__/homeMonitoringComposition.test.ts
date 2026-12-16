import assert from "node:assert/strict";
import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { GraphRenderer } from "../../web/components/composer/GraphRenderer";
import { MonitoringCardLayout } from "../../web/components/common/MonitoringDisplay";
import { createDefaultPresentationConfig } from "../presentation";
import { migratePresentationToGraph } from "../graphMigration";
import { getStoreCheckIntervalMs } from "../appConfig";
import { normalizeMonitoring } from "../website";

test("canonical Home monitoring composition reuses native cards and never invents counters", () => {
  const site = createDefaultPresentationConfig();
  site.pages!.home.showScheduledCheck = true;
  site.pages!.home.scheduledCheckLabel = "Fixture scheduled check";
  site.pages!.site.storeCheckIntervalMinutes = 15;
  const graph = migratePresentationToGraph(site);
  const document = graph.documents["doc-home"];
  const html = renderToStaticMarkup(createElement(GraphRenderer, {
    graph, document, audience: "anonymous", previewMode: true, records: [],
  }));
  const native = renderToStaticMarkup(createElement(MonitoringCardLayout, {
    settings: normalizeMonitoring(site.pages!.site.monitoring),
    snapshot: { state: "monitoring_pending", intervalMs: getStoreCheckIntervalMs(site.pages!.site) },
    scheduledLabel: "Fixture scheduled check",
  }));
  assert.match(html, /data-ef-node="home-telemetry"/);
  assert.ok(html.includes(native));
  assert.doesNotMatch(html, /Archive Snapshot|In Stock Now|Evaluation Clock/);
  document.nodes["home-telemetry"].props.showScheduledCheck = false;
  const withoutSchedule = renderToStaticMarkup(createElement(GraphRenderer, {
    graph, document, audience: "anonymous", previewMode: true, records: [],
  }));
  assert.doesNotMatch(withoutSchedule, /Fixture scheduled check/);
});
