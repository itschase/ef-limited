import assert from "node:assert/strict";
import { test } from "node:test";
import { createDefaultPresentationConfig } from "../presentation";
import { migratePresentationToGraph } from "../graphMigration";
import { projectNativeEditorialLayoutProps, resolveNativeEditorialLayout, sanitizeNativeEditorialLayout } from "../nativeEditorialLayout";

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
