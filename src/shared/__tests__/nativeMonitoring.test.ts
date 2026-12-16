import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import {
  defaultMonitoringInstances, hasMonitoringAt, sanitizeMonitoringInstances,
  type NativeMonitoringInstance, type MonitoringPlacement,
} from "../nativeMonitoring";
import { DEFAULT_MONITORING } from "../website";
import { MonitoringCardLayout, type MonitoringSnapshot } from "../../web/components/common/MonitoringDisplay";

const verified: MonitoringSnapshot = Object.freeze({
  state: "verification_successful", intervalMs: 420000,
  lastCheckedAt: 1796000000000, lastSuccessAt: 1795999900000,
});
const render = (
  instances?: NativeMonitoringInstance[], placement: MonitoringPlacement = "telemetry",
  snapshot: MonitoringSnapshot = verified,
) => renderToStaticMarkup(createElement(MonitoringCardLayout, {
  settings: DEFAULT_MONITORING, snapshot, scheduledLabel: "Exact inherited cadence", instances, placement,
}));

test("only intentional empty arrays remove all native monitoring, invalid identity tuples do not", () => {
  const defaults = defaultMonitoringInstances();
  for (const malformed of [null, {}, "bad", [null], [defaults[0], defaults[0]],
    [...defaults, { ...defaults[1], id: "bad", placement: "scheduler" }],
    [{ ...defaults[0], id: "" }], [{ ...defaults[0], kind: "poll" }]]) {
    assert.equal(sanitizeMonitoringInstances(malformed), undefined);
  }
  assert.deepEqual(sanitizeMonitoringInstances([]), []);
  assert.equal(render([]), "");
  assert.equal(render(defaults.map(card => ({ ...card, hidden: true }))), "");
  assert.equal(hasMonitoringAt(undefined, "telemetry"), true);
  assert.equal(hasMonitoringAt([], "telemetry"), false);
  assert.equal(hasMonitoringAt(defaults, "telemetry", false, false), false);
  assert.equal(render(undefined, "beforeListings"), "");
});

test("monitoring accepts only presentation fields and inherits without altering source facts", () => {
  const [schedule, status] = defaultMonitoringInstances();
  const input = [{ ...schedule, hidden: "yes", density: "compact", label: "My schedule",
    showLastCheck: false, showPending: true, timeZone: "unknown", intervalMs: 1, action: "write" },
    { ...status, lastSuccessAt: 1, showCadence: true, state: "verification_blocked", label: " ", tone: "url(test)" }];
  const clean = sanitizeMonitoringInstances(input);
  assert.deepEqual(clean, [
    { ...schedule, density: "compact", label: "My schedule", showLastCheck: false },
    { ...status, showCadence: true },
  ]);
  assert.deepEqual(sanitizeMonitoringInstances(JSON.parse(JSON.stringify(clean))), clean);
  const html = render(clean);
  assert.match(html, /My schedule/);
  assert.match(html, /Every 7m/);
  assert.match(html, /Checks every 7 minutes/);
  assert.match(html, /Online/);
  assert.doesNotMatch(html, /<time|Last check/);
});

test("untouched pair keeps native labels and order, moved and repeated instances have isolated display settings", () => {
  const defaults = defaultMonitoringInstances();
  const [schedule, status] = defaults;
  const original = render();
  assert.equal(render(defaults), original);
  assert.match(original, /grid-cols-2/);
  assert.ok(original.indexOf("Exact inherited cadence") < original.indexOf("Store Monitoring"));
  const cards: NativeMonitoringInstance[] = [
    { ...schedule, placement: "beforeListings", showIcon: false, showLastCheck: false, density: "compact" },
    status,
    { ...status, id: "second", label: "Secondary status", placement: "end", align: "left", showLastCheck: false },
  ];
  assert.match(render(cards), /Store Monitoring/);
  assert.match(render(cards), /Last check/);
  assert.doesNotMatch(render(cards), /grid-cols-2|Exact inherited cadence|Secondary status/);
  assert.match(render(cards, "beforeListings"), /sm:p-2/);
  assert.match(render(cards, "beforeListings"), /Exact inherited cadence/);
  assert.doesNotMatch(render(cards, "beforeListings"), /Last check|Store Monitoring|<svg/);
  assert.match(render(cards, "end"), /Secondary status/);
  assert.match(render(cards, "end"), /text-left/);
  assert.doesNotMatch(render(cards, "end"), /Last check/);
  assert.equal(render(cards, "afterListings"), "");
  assert.equal(render(defaults), original);
});

test("status follows the same heartbeat through absent, pending, stale, blocked and resumed states", () => {
  const cards = defaultMonitoringInstances();
  for (const state of ["loading", "monitoring_pending", "verification_blocked", "data_stale"] as const) {
    const unhealthy = render(cards, "telemetry", { ...verified, state, refreshing: true });
    assert.doesNotMatch(unhealthy, /Online|animate-ping/);
    assert.match(unhealthy, /Refreshing/);
    if (state === "verification_blocked" || state === "data_stale") {
      assert.match(unhealthy, /Last verified/);
      assert.match(unhealthy, /Temporarily unavailable/);
    }
    const missing = render(cards, "telemetry", { state, intervalMs: 420000 });
    assert.match(missing, /Last check time unavailable/);
    assert.doesNotMatch(missing, /<time|Last verified|Online/);
  }
  assert.match(render(cards), /Online/);
});
