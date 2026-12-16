import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { HomePageSections } from "../../web/features/homepage/HomePageSections";
import { createDefaultPresentationConfig } from "../presentation";
import { migratePresentationToGraph } from "../graphMigration";
import { executeSetNativeHomePresentation } from "../graphCommands";
import { applyNativeHomeHero, applyNativeHomeMonitoring, projectNativeHomePresentationProps,
  resolveNativeHomePresentation, sanitizeNativeHomeHero } from "../nativeHomePresentation";

test("homepage presentation requires an active exact native anchor, explicit safe inputs, and preserves its base data", () => {
  const bundle = createDefaultPresentationConfig();
  const graph = migratePresentationToGraph(bundle);
  const nodes = graph.documents["doc-home"].nodes;
  const hero = nodes["home-hero"];
  const monitor = nodes["home-telemetry"];
  assert.equal(resolveNativeHomePresentation("published",graph),undefined);
  hero.props.nativeHomeHero = { badgeText:"Established badge", gradientStart:"#123456", gradientEnd:"url(bad)",
    gradientAngle:123, fontSizePreset:"display", textWeight:"bold", alignment:"left",
    primaryCtaUrl:"/bad", autoRotate:false, intervalMs:1, messages:[] };
  monitor.props.nativeHomeMonitoring = { layout:"inline", title:"Fresh label", scheduledLabel:"Check rhythm",
    healthy:"Verified fixture", lastCheck:"wrapped", showStatus:false, intervalMs:5000, extra:{ secret:true } };
  const presentation = resolveNativeHomePresentation("published",graph)!;
  assert.equal(resolveNativeHomePresentation("current",graph),undefined);
  assert.equal(resolveNativeHomePresentation("packaged",graph),undefined);
  assert.deepEqual(projectNativeHomePresentationProps(graph,hero),{nativeHomeHero:presentation.hero});
  assert.deepEqual(projectNativeHomePresentationProps(graph,monitor),{nativeHomeMonitoring:presentation.monitoring});
  assert.deepEqual(projectNativeHomePresentationProps(graph,{...hero}),{});
  const adjusted = applyNativeHomeHero(bundle.hero,presentation.hero)!;
  assert.equal(adjusted.messages,bundle.hero.messages);
  assert.equal(adjusted.autoRotate,bundle.hero.autoRotate);
  assert.equal(adjusted.intervalMs,bundle.hero.intervalMs);
  assert.equal(adjusted.delayMs,bundle.hero.delayMs);
  assert.equal(adjusted.durationMs,bundle.hero.durationMs);
  assert.equal(adjusted.appearance?.gradientStart,"#123456");
  assert.equal(adjusted.appearance?.gradientEnd,bundle.hero.appearance?.gradientEnd ?? "#09090b");
  const settings = applyNativeHomeMonitoring(bundle.pages!.site.monitoring,presentation.monitoring);
  assert.equal(settings.copy.lastCheck,bundle.pages!.site.monitoring.copy.lastCheck);
  assert.equal(settings.showStatus,bundle.pages!.site.monitoring.showStatus);
  assert.equal(settings.copy.title,"Fresh label");
  assert.equal(settings.layout,"inline");
  assert.equal(sanitizeNativeHomeHero({badgeText:"",gradientAngle:-5,gradientStart:"rgb(0,0,0)",fontSizePreset:"giant"}),undefined);
  monitor.binding!.requiredAudience = "member";
  assert.equal(resolveNativeHomePresentation("published",graph)?.monitoring,undefined);
  graph.documents["doc-home"].rootNodeIds = graph.documents["doc-home"].rootNodeIds.filter(id=>id!==hero.id);
  assert.equal(resolveNativeHomePresentation("published",graph),undefined);
});

test("native hero and monitoring decorate existing content only, without revealing legacy-hidden elements", () => {
  const bundle = createDefaultPresentationConfig();
  const base = {
    homePageCopy:{...bundle.pages!.home,sectionOrder:["hero","telemetry"] as ("hero"|"telemetry")[], showHeroBadge:true, badgeText:"Approved badge" },
    siteContent:bundle.pages!.site, heroConfig:bundle.hero, previewMode:true,
    lastCheckedAt:1796000000000, scheduledIntervalMs:420_000,
  };
  const graph = migratePresentationToGraph(bundle);
  const defaultOutput = renderToStaticMarkup(createElement(HomePageSections,base));
  assert.equal(renderToStaticMarkup(createElement(HomePageSections,{
    ...base, nativePresentation:resolveNativeHomePresentation("published",graph),
  })),defaultOutput);
  const nativePresentation = {
    hero:{ badgeText:"Edited badge",gradientStart:"#123456",alignment:"left" as const },
    monitoring:{ title:"Edited monitoring",scheduledLabel:"Edited cadence",layout:"inline" as const },
  };
  const output = renderToStaticMarkup(createElement(HomePageSections,{...base,nativePresentation}));
  assert.match(output,/Edited badge/);
  assert.match(output,/Edited monitoring/);
  assert.match(output,/Edited cadence/);
  assert.match(output,/#123456/);
  assert.match(output,/Every 7m/);
  assert.ok(output.includes(new Date(base.lastCheckedAt).toISOString()));
  assert.match(output,/Add to Discord/);
  const hidden = renderToStaticMarkup(createElement(HomePageSections,{...base,nativePresentation,
    homePageCopy:{...base.homePageCopy,showHeroBadge:false, showTelemetry:false},
  }));
  assert.doesNotMatch(hidden,/Edited badge|Edited monitoring|Edited cadence/);
});

test("native Home action order is an explicit projected edit, not a link or copy override", () => {
  const bundle = createDefaultPresentationConfig();
  const graph = migratePresentationToGraph(bundle);
  const params = { group: "hero" as const, field: "actionOrder" };
  const invalid = executeSetNativeHomePresentation(graph, { ...params, value: "untrusted" });
  assert.equal(invalid.ok, false);
  assert.equal(invalid.graph, graph);
  const reordered = executeSetNativeHomePresentation(graph, { ...params, value: "features-first" });
  assert.equal(reordered.ok, true);
  const hero = reordered.graph.documents["doc-home"].nodes["home-hero"];
  assert.deepEqual(projectNativeHomePresentationProps(reordered.graph, hero), { nativeHomeHero: { actionOrder: "features-first" } });
  assert.equal(resolveNativeHomePresentation("current", reordered.graph), undefined);
  assert.equal(applyNativeHomeHero(bundle.hero, { actionOrder: "features-first" }), bundle.hero);
  const page = { ...bundle.pages!.home, sectionOrder:["hero" as const], primaryCtaLabel:"Approved install", featuresCtaLabel:"Approved features" };
  function render(homePageCopy = page, state = reordered.graph) {
    return renderToStaticMarkup(createElement(HomePageSections, {
      homePageCopy, previewMode:true, nativePresentation:resolveNativeHomePresentation("published",state),
    }));
  }
  assert.match(render(page, graph),/Approved install.*Approved features/);
  assert.match(render(),/Approved features.*Approved install/);
  assert.doesNotMatch(render({ ...page, primaryCtaLabel:"" }),/Approved install|Add to Discord/);
  assert.doesNotMatch(render({ ...page, featuresCtaLabel:"" }),/Approved features/);
  const cleared = executeSetNativeHomePresentation(reordered.graph, { ...params, value: null });
  assert.equal(cleared.ok, true);
  assert.equal(render(page, cleared.graph), render(page, graph));
});
