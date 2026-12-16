import assert from "node:assert/strict";
import { test } from "node:test";
import { createDefaultPresentationConfig } from "../presentation";
import { migratePresentationToGraph } from "../graphMigration";
import { getNativeEditorialContact, resolveNativeEditorialContactBanner, getNativeEditorialLayoutAnchor, projectNativeEditorialLayoutProps, resolveNativeEditorialLayout, sanitizeNativeEditorialLayout } from "../nativeEditorialLayout";

test("only active published exact route layout is read; ordinary migration continues inheriting legacy", () => {
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  const terms = graph.documents["doc-terms"].nodes["terms-header"];
  const privacy = graph.documents["doc-privacy"].nodes["privacy-header"];
  assert.equal(resolveNativeEditorialLayout("published",graph,"terms"),undefined);
  assert.equal(terms.locked,true);
  const before = terms.props.text;
  terms.props.nativeEditorialLayout = { width:"wide", alignment:"left", surface:"bordered", showContact:false, order:[], operatorName:"Different" };
  privacy.props.nativeEditorialLayout = { width:"narrow", spacing:"compact" };
  assert.deepEqual(resolveNativeEditorialLayout("published",graph,"terms"),{ width:"wide", alignment:"left", surface:"bordered" });
  assert.deepEqual(resolveNativeEditorialLayout("published",graph,"privacy"),{ width:"narrow", spacing:"compact" });
  assert.equal(resolveNativeEditorialLayout("published",graph,"about"),undefined);
  assert.equal(resolveNativeEditorialLayout("current",graph,"terms"),undefined);
  assert.equal(resolveNativeEditorialLayout("packaged",graph,"terms"),undefined);
  assert.equal(terms.locked,true);
  assert.equal(terms.props.text,before);
  assert.deepEqual(projectNativeEditorialLayoutProps(graph,terms),{ nativeEditorialLayout:{ width:"wide", alignment:"left", surface:"bordered" } });
  assert.deepEqual(projectNativeEditorialLayoutProps(graph,{...terms}),{});
});

test("malformed layout, wrong root/route, synthetic or hidden nodes fail closed", () => {
  assert.equal(sanitizeNativeEditorialLayout({ width:"calc(999px)", spacing:12, surface:"transparent", alignment:"right" }),undefined);
  assert.deepEqual(sanitizeNativeEditorialLayout({ width:"wide", spacing:"spacious", surface:{}, contactUrl:"https://example.test" }),{ width:"wide", spacing:"spacious" });
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  const doc = graph.documents["doc-about"];
  const header = doc.nodes["about-header"];
  header.props.nativeEditorialLayout = { width:"wide" };
  graph.isSyntheticSandbox = true;
  assert.equal(resolveNativeEditorialLayout("published",graph,"about"),undefined);
  graph.isSyntheticSandbox = false;
  graph.routes["route-about"].path = "/other";
  assert.equal(resolveNativeEditorialLayout("published",graph,"about"),undefined);
  graph.routes["route-about"].path = "/about";
  header.disposition = "explicit_blank";
  assert.equal(resolveNativeEditorialLayout("published",graph,"about"),undefined);
  header.disposition = "authored";
  doc.rootNodeIds = doc.rootNodeIds.filter(id=>id!==header.id);
  assert.equal(resolveNativeEditorialLayout("published",graph,"about"),undefined);
});

test("About layout uses only an existing native root when the approved header is disabled", () => {
  const bundle = createDefaultPresentationConfig();
  bundle.pages!.about.showHeader = false;
  const graph = migratePresentationToGraph(bundle);
  const doc = graph.documents["doc-about"];
  const mission = doc.nodes["about-mission"];
  assert.equal(doc.rootNodeIds.includes("about-header"),false);
  assert.equal(getNativeEditorialLayoutAnchor(graph,"about"),mission);
  mission.props.nativeEditorialLayout = { width:"wide" };
  assert.deepEqual(resolveNativeEditorialLayout("published",graph,"about"),{width:"wide"});
  assert.deepEqual(projectNativeEditorialLayoutProps(graph,mission),{nativeEditorialLayout:{width:"wide"}});
  assert.equal(doc.rootNodeIds.includes("about-header"),false);
  const enabledHeader = migratePresentationToGraph(createDefaultPresentationConfig()).documents["doc-about"].nodes["about-header"];
  doc.nodes["about-header"] = enabledHeader;
  doc.rootNodeIds.unshift("about-header");
  assert.equal(getNativeEditorialLayoutAnchor(graph,"about"),mission);
  assert.deepEqual(resolveNativeEditorialLayout("published",graph,"about"),{width:"wide"});
  mission.visibleAudiences = ["admin"];
  assert.equal(getNativeEditorialLayoutAnchor(graph,"about"),enabledHeader);
  assert.equal(resolveNativeEditorialLayout("published",graph,"about"),undefined);
  assert.deepEqual(projectNativeEditorialLayoutProps(graph,mission),{});
});

test("contact banner height projects only the shown canonical contact in the intended editorial route", () => {
  const bundle = createDefaultPresentationConfig();
  assert.ok(bundle.pages);
  bundle.pages.site.showCreatorContact = true;
  bundle.pages.terms.showContact = true;
  const graph = migratePresentationToGraph(bundle);
  const contact = getNativeEditorialContact(graph, "terms")!;
  assert.ok(contact);
  assert.equal(resolveNativeEditorialContactBanner("published", graph, "terms"), undefined);
  contact.props.nativeContactBannerHeight = "compact";
  contact.props.profileUrl = "not projected by the banner control";
  assert.deepEqual(projectNativeEditorialLayoutProps(graph, contact), { nativeContactBannerHeight: "compact" });
  assert.equal(resolveNativeEditorialContactBanner("published", graph, "terms"), "compact");
  assert.equal(resolveNativeEditorialContactBanner("published", graph, "about"), undefined);
  assert.equal(resolveNativeEditorialContactBanner("published", graph, "privacy"), undefined);
  assert.equal(resolveNativeEditorialContactBanner("current", graph, "terms"), undefined);
  contact.props.nativeContactBannerHeight = 999;
  assert.equal(resolveNativeEditorialContactBanner("published", graph, "terms"), undefined);
  contact.props.nativeContactBannerHeight = "spacious";
  assert.equal(resolveNativeEditorialContactBanner("published", graph, "terms"), "spacious");
  contact.visibleAudiences = ["admin"];
  assert.deepEqual(projectNativeEditorialLayoutProps(graph, contact), {});
  delete contact.visibleAudiences;
  contact.props.visible = false;
  assert.equal(resolveNativeEditorialContactBanner("published", graph, "terms"), undefined);
  contact.props.visible = true;
  contact.disposition = "explicit_blank";
  assert.equal(resolveNativeEditorialContactBanner("published", graph, "terms"), undefined);
  assert.equal(resolveNativeEditorialContactBanner("published", migratePresentationToGraph({
    ...bundle, pages: { ...bundle.pages, terms: { ...bundle.pages.terms, showContact: false } },
  }), "terms"), undefined);
});
