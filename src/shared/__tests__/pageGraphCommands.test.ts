import test from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { compileNodeStyles } from "../styleCompiler";
import { GraphRenderer } from "../../web/components/composer/GraphRenderer";
import assert from "node:assert/strict";
import { createDefaultPresentationConfig } from "../presentation";
import { migratePresentationToGraph } from "../graphMigration";
import {
  computeFallbackFocusNodeId,
  executeCrossDocumentMove,
  executeDeleteNode,
  executeDetachInstance,
  executeExtractDefinition,
  executeInsertNode,
  executeMoveNode,
  executeRenameRoute,
  executeScopedFindReplace,
  executeSetSlotOverride,
  executeUnwrapNode,
  executeUpdateNode,
  executeWrapNodes,
  pasteFragmentWithRemap,
} from "../graphCommands";

function freshGraph() {
  return migratePresentationToGraph(createDefaultPresentationConfig());
}

test("executeMoveNode preserves parity, rejects cycles, respects locks, and enforces CAS revision", () => {
  const base = freshGraph();
  const initialOrder = [...base.documents["doc-home"].rootNodeIds];
  assert.ok(initialOrder.length >= 2);
  const firstId = initialOrder[0];

  // Move first root node to index 1 via keyboard
  const moved = executeMoveNode(base, {
    documentId: "doc-home",
    nodeId: firstId,
    targetParentId: null,
    targetIndex: 1,
    expectedRevision: base.documentRevision,
    inputSource: "keyboard",
  });
  assert.equal(moved.ok, true);
  assert.equal(moved.graph.documents["doc-home"].rootNodeIds[1], firstId);
  assert.equal(moved.graph.documentRevision, base.documentRevision + 1);

  // Stale revision CAS rejection
  const stale = executeMoveNode(moved.graph, {
    documentId: "doc-home",
    nodeId: firstId,
    targetParentId: null,
    targetIndex: 0,
    expectedRevision: base.documentRevision, // outdated revision
    inputSource: "tap",
  });
  assert.equal(stale.ok, false);

  // Cycle rejection: moving home-listings-section inside its own child home-listings-collection
  const cycleAttempt = executeMoveNode(base, {
    documentId: "doc-home",
    nodeId: "home-listings-section",
    targetParentId: "home-listings-collection",
    targetIndex: 0,
    inputSource: "drag",
  });
  assert.equal(cycleAttempt.ok, false);
  assert.match(cycleAttempt.error || "", /descendants|itself/i);

  // Lock guard
  const locked = executeUpdateNode(base, {
    documentId: "doc-home",
    nodeId: firstId,
    patchFields: { locked: true, lockReason: "Pinned policy element" },
  });
  assert.equal(locked.ok, true);
  const blockedMove = executeMoveNode(locked.graph, {
    documentId: "doc-home",
    nodeId: firstId,
    targetParentId: null,
    targetIndex: 1,
  });
  assert.equal(blockedMove.ok, false);
});

test("executeDeleteNode salvages children cleanly and selects reliable fallback focus", () => {
  const base = freshGraph();
  const deleted = executeDeleteNode(base, {
    documentId: "doc-home",
    nodeId: "home-listings-section",
    salvageChildren: true,
  });
  assert.equal(deleted.ok, true);
  assert.equal(deleted.graph.documents["doc-home"].nodes["home-listings-section"], undefined);
  assert.ok(deleted.graph.documents["doc-home"].salvagedNodes["home-listings-collection"]);
  assert.ok(deleted.selectedNodeId);

  // Locked node cannot be deleted
  const lockedLegal = executeDeleteNode(base, {
    documentId: "doc-privacy",
    nodeId: "privacy-header",
  });
  assert.equal(lockedLegal.ok, false);

  // computeFallbackFocusNodeId still resolves cleanly on direct call
  const fallback = computeFallbackFocusNodeId(
    base.documents["doc-home"],
    base.documents["doc-home"].nodes["home-hero"],
  );
  assert.ok(fallback);
});

test("wrap, unwrap, extract definition, detach instance, and cyclic definition checks", () => {
  const base = freshGraph();

  // Insert two adjacent nodes cleanly, wrap them, then unwrap
  const ins1 = executeInsertNode(base, {
    documentId: "doc-about",
    targetParentId: null,
    node: {
      id: "about-note-a",
      kind: "text",
      name: "Note A",
      parentId: null,
      slotName: "root",
      order: 0,
      disposition: "authored",
      props: { text: "First note" },
    },
  });
  const ins2 = executeInsertNode(ins1.graph, {
    documentId: "doc-about",
    targetParentId: null,
    node: {
      id: "about-note-b",
      kind: "text",
      name: "Note B",
      parentId: null,
      slotName: "root",
      order: 0,
      disposition: "authored",
      props: { text: "Second note" },
    },
  });

  const wrapped = executeWrapNodes(ins2.graph, {
    documentId: "doc-about",
    nodeIds: ["about-note-a", "about-note-b"],
    wrapperId: "about-note-stack",
  });
  assert.equal(wrapped.ok, true);
  assert.equal(wrapped.graph.documents["doc-about"].nodes["about-note-a"].parentId, "about-note-stack");

  const unwrapped = executeUnwrapNode(wrapped.graph, {
    documentId: "doc-about",
    wrapperNodeId: "about-note-stack",
  });
  assert.equal(unwrapped.ok, true);
  assert.equal(unwrapped.graph.documents["doc-about"].nodes["about-note-stack"], undefined);
  assert.equal(unwrapped.graph.documents["doc-about"].nodes["about-note-a"].parentId, null);

  // Extract definition & detach instance
  const extracted = executeExtractDefinition(unwrapped.graph, {
    documentId: "doc-about",
    nodeId: "about-mission",
    definitionId: "def-mission-card",
    name: "Mission Card",
  });
  assert.equal(extracted.ok, true);
  assert.equal(
    extracted.graph.documents["doc-about"].nodes["about-mission"].definitionRef?.definitionId,
    "def-mission-card",
  );

  // Cyclic definition insertion rejected
  const cyclicInsert = executeInsertNode(extracted.graph, {
    documentId: "doc-about",
    targetParentId: null,
    node: {
      id: "cyclic-instance",
      kind: "component_instance",
      name: "Cyclic",
      parentId: null,
      slotName: "root",
      order: 0,
      disposition: "inherited",
      definitionRef: { definitionId: "def-loop-bad", version: 1 },
      props: {},
    },
  });
  assert.equal(cyclicInsert.ok, false);
  assert.equal(cyclicInsert.errorCode, "DEFINITION_REVISION_MISMATCH");
  assert.equal(cyclicInsert.graph, extracted.graph);
  const badGraph = structuredClone(extracted.graph);
  badGraph.definitions["def-loop-bad"] = {
    id: "def-loop-bad",
    version: 1,
    name: "Loop",
    category: "user",
    slots: [{ name: "default", label: "Default" }],
    rootNodeIds: ["loop-root"],
    nodes: {
      "loop-root": {
        id: "loop-root",
        kind: "stack",
        name: "Loop Root",
        parentId: null,
        slotName: "root",
        order: 0,
        disposition: "inherited",
        definitionRef: { definitionId: "def-loop-bad", version: 1 },
        props: {},
      },
    },
  };
  const blockedLoop = executeInsertNode(badGraph, {
    documentId: "doc-about",
    targetParentId: null,
    node: {
      id: "loop-node",
      kind: "component_instance",
      name: "Blocked Loop",
      parentId: null,
      slotName: "root",
      order: 0,
      disposition: "inherited",
      definitionRef: { definitionId: "def-loop-bad", version: 1 },
      props: {},
    },
  });
  assert.equal(blockedLoop.ok, false);
  assert.equal(blockedLoop.errorCode, "DEFINITION_CYCLE");

  const detached = executeDetachInstance(extracted.graph, {
    documentId: "doc-about",
    nodeId: "about-mission",
  });
  assert.equal(detached.ok, true);
  assert.equal(detached.graph.documents["doc-about"].nodes["about-mission"].definitionRef, undefined);
});

test("cross-doc move, pasteFragmentWithRemap, scoped find/replace, slot overrides, and route alias rename", () => {
  const base = freshGraph();

  // Slot override
  const overridden = executeSetSlotOverride(base, {
    documentId: "doc-about",
    nodeId: "about-creator-credit",
    slotName: "links",
    mode: "blank",
  });
  assert.equal(overridden.ok, true);
  assert.equal(
    overridden.graph.documents["doc-about"].nodes["about-creator-credit"].slotOverrides?.links?.mode,
    "blank",
  );

  // Paste fragment with local #anchor remap and unresolved link warning
  const pasted = pasteFragmentWithRemap(base, {
    targetDocumentId: "doc-about",
    targetParentId: null,
    idPrefix: "copy1",
    fragmentNodes: [
      {
        id: "sec-target",
        kind: "heading",
        name: "Target Heading",
        parentId: null,
        slotName: "root",
        order: 0,
        disposition: "authored",
        props: { text: "Anchor Target" },
      },
      {
        id: "sec-link-ok",
        kind: "link",
        name: "Internal Jump",
        parentId: null,
        slotName: "root",
        order: 1,
        disposition: "authored",
        props: { label: "Jump", href: "#sec-target" },
      },
      {
        id: "sec-link-broken",
        kind: "link",
        name: "Missing Jump",
        parentId: null,
        slotName: "root",
        order: 2,
        disposition: "authored",
        props: { label: "Missing", href: "#does-not-exist" },
      },
    ],
  });
  assert.equal(pasted.ok, true);
  assert.equal(pasted.graph.documents["doc-about"].nodes["copy1-sec-link-ok"].props.href, "#copy1-sec-target");
  assert.equal(pasted.unresolvedLinks.length, 1);

  // Scoped find & replace respects lock on privacy-header
  const replaced = executeScopedFindReplace(pasted.graph, {
    searchText: "Anchor Target",
    replaceText: "Updated Target",
    targetNodeIds: ["copy1-sec-target"],
    documentId: "doc-about",
  });
  assert.equal(replaced.ok, true);
  assert.equal(replaced.graph.documents["doc-about"].nodes["copy1-sec-target"].props.text, "Updated Target");

  // Cross-document move
  const cross = executeCrossDocumentMove(replaced.graph, {
    sourceDocumentId: "doc-about",
    nodeId: "copy1-sec-target",
    targetDocumentId: "doc-features",
    targetParentId: null,
  });
  assert.equal(cross.ok, true);
  assert.equal(cross.graph.documents["doc-about"].nodes["copy1-sec-target"], undefined);
  assert.ok(cross.graph.documents["doc-features"].nodes["copy1-sec-target"]);

  // Rename custom route with alias preservation
  const withCustom = structuredClone(cross.graph);
  withCustom.routes["route-custom-test"] = {
    id: "route-custom-test",
    slug: "legacy-drop",
    path: "/pages/legacy-drop",
    aliases: [],
    locale: "en-US",
    folderId: "folder-public",
    order: 20,
    shellId: "shell-public",
    documentId: "doc-features",
    title: "Campaign Drop",
    description: "Desc",
    robots: "index,follow",
    canonicalMode: "self",
    minAudience: "anonymous",
    enabled: true,
  };
  const renamed = executeRenameRoute(withCustom, {
    routeId: "route-custom-test",
    newPath: "/pages/spring-drop",
    keepOldPathAsAlias: true,
  });
  assert.equal(renamed.ok, true);
  assert.equal(renamed.graph.routes["route-custom-test"].path, "/pages/spring-drop");
  assert.deepEqual(renamed.graph.routes["route-custom-test"].aliases, ["/pages/legacy-drop"]);
});

test("validatePlacement blocks slot kind, capacity, and nested interactive hazards across commands", () => {
  const base = freshGraph();

  // SLOT_DISALLOWED_KIND: cannot insert a section inside def-release-card's badge slot
  const badKindInsert = executeInsertNode(base, {
    documentId: "doc-home",
    targetParentId: "home-listings-item-template",
    targetSlotName: "badge",
    node: {
      id: "bad-slot-section",
      kind: "section",
      name: "Illegal Section in Badge Slot",
      parentId: "home-listings-item-template",
      slotName: "badge",
      order: 0,
      disposition: "authored",
      props: {},
    },
  });
  assert.equal(badKindInsert.ok, false);
  assert.match(badKindInsert.error || "", /badge/i);

  // SLOT_CAPACITY: home-listings-card-media already fills maxItems: 1 for media slot
  const overCapInsert = executeInsertNode(base, {
    documentId: "doc-home",
    targetParentId: "home-listings-item-template",
    targetSlotName: "media",
    node: {
      id: "extra-media-img",
      kind: "image",
      name: "Second Cover",
      parentId: "home-listings-item-template",
      slotName: "media",
      order: 1,
      disposition: "authored",
      props: { src: "/icon.webp" },
    },
  });
  assert.equal(overCapInsert.ok, false);
  assert.match(overCapInsert.error || "", /at most 1/i);

  // NESTED_INTERACTIVE: cannot insert or paste a button inside a link
  const linkDocGraph = executeInsertNode(base, {
    documentId: "doc-about",
    targetParentId: null,
    node: {
      id: "outer-nav-link",
      kind: "link",
      name: "Outer Link",
      parentId: null,
      slotName: "root",
      order: 99,
      disposition: "authored",
      props: { label: "Outer", href: "/history" },
    },
  });
  assert.equal(linkDocGraph.ok, true);

  const original = structuredClone(linkDocGraph.graph);
  const nestedBtn = executeInsertNode(linkDocGraph.graph, {
    documentId: "doc-about",
    targetParentId: "outer-nav-link",
    targetSlotName: "default",
    node: {
      id: "inner-btn",
      kind: "button",
      name: "Inner Button",
      parentId: "outer-nav-link",
      slotName: "default",
      order: 0,
      disposition: "authored",
      props: { label: "Inner" },
    },
  });
  assert.equal(nestedBtn.ok, false);
  assert.equal(nestedBtn.errorCode, "NESTED_INTERACTIVE");
  assert.equal(nestedBtn.historyEntry, undefined);
  assert.equal(nestedBtn.graph, linkDocGraph.graph);
  assert.deepEqual(nestedBtn.graph, original);

  const nestedPaste = pasteFragmentWithRemap(linkDocGraph.graph, {
    targetDocumentId: "doc-about",
    targetParentId: "outer-nav-link",
    idPrefix: "p1",
    fragmentNodes: [
      {
        id: "frag-btn",
        kind: "button",
        name: "Pasted Button",
        parentId: null,
        slotName: "root",
        order: 0,
        disposition: "authored",
        props: { label: "Bad" },
      },
    ],
  });
  assert.equal(nestedPaste.ok, false);
  assert.equal(nestedPaste.errorCode, "NESTED_INTERACTIVE");
  assert.equal(nestedPaste.historyEntry, undefined);
  assert.equal(nestedPaste.graph, linkDocGraph.graph);
  assert.deepEqual(nestedPaste.graph, original);
});

function nestedFixture() {
  const base = freshGraph();

  base.definitions["def-inner-badge"] = {
    id: "def-inner-badge",
    version: 2,
    name: "Inner Badge",
    category: "user",
    slots: [{ name: "default", label: "Badge Text" }],
    rootNodeIds: ["ib-root"],
    nodes: {
      "ib-root": {
        id: "ib-root",
        kind: "stack",
        name: "Inner Stack v2",
        parentId: null,
        slotName: "root",
        order: 0,
        disposition: "inherited",
        props: {},
      },
      "ib-label": {
        id: "ib-label",
        kind: "text",
        name: "Inner v2 Copy",
        parentId: "ib-root",
        slotName: "default",
        order: 0,
        disposition: "inherited",
        props: { text: "v2 Active Copy" },
      },
    },
    versions: {
      1: {
        id: "def-inner-badge",
        version: 1,
        name: "Inner Badge",
        category: "user",
        slots: [{ name: "default", label: "Badge Text" }],
        rootNodeIds: ["ib-root"],
        nodes: {
          "ib-root": {
            id: "ib-root",
            kind: "stack",
            name: "Inner Stack v1",
            parentId: null,
            slotName: "root",
            order: 0,
            disposition: "inherited",
            props: {},
          },
          "ib-label": {
            id: "ib-label",
            kind: "text",
            name: "Inner v1 Copy",
            parentId: "ib-root",
            slotName: "default",
            order: 0,
            disposition: "inherited",
            props: { text: "v1 Archived Pin" },
          },
        },
      },
    },
  };

  base.definitions["def-outer-card"] = {
    id: "def-outer-card",
    version: 1,
    name: "Outer Card",
    category: "user",
    slots: [
      { name: "header", label: "Header" },
      { name: "footer", label: "Footer" },
    ],
    rootNodeIds: ["oc-root"],
    nodes: {
      "oc-root": {
        id: "oc-root",
        kind: "stack",
        name: "Outer Root",
        parentId: null,
        slotName: "root",
        order: 0,
        disposition: "inherited",
        props: {},
      },
      "oc-nested": {
        id: "oc-nested",
        kind: "component_instance",
        name: "Nested Pinned v1",
        parentId: "oc-root",
        slotName: "header",
        order: 0,
        disposition: "inherited",
        definitionRef: { definitionId: "def-inner-badge", version: 1 },
        slotOverrides: { default: { mode: "inherit", disposition: "inherited" } },
        props: {},
      },
      "oc-footer": {
        id: "oc-footer",
        kind: "text",
        name: "Outer Footer",
        parentId: "oc-root",
        slotName: "footer",
        order: 0,
        disposition: "inherited",
        props: { text: "Footer inherited copy" },
      },
    },
  };

  const inserted = executeInsertNode(base, {
    documentId: "doc-about",
    targetParentId: null,
    node: {
      id: "outer-inst-1",
      kind: "component_instance",
      name: "Outer Instance",
      parentId: null,
      slotName: "root",
      order: 99,
      disposition: "inherited",
      definitionRef: { definitionId: "def-outer-card", version: 1 },
      slotOverrides: {
        header: { mode: "inherit", disposition: "inherited" },
        footer: { mode: "blank", disposition: "explicit_blank" },
      },
      props: {},
    },
  });
  assert.equal(inserted.ok, true);

  return inserted.graph;
}

function renderedInstance(graph: ReturnType<typeof freshGraph>) {
  const document = { ...graph.documents["doc-about"], rootNodeIds: ["outer-inst-1"] };
  return renderToStaticMarkup(createElement(GraphRenderer, { graph, document }))
    .replace(/<style[^>]*>[\s\S]*?<\/style>/g, "")
    .replace(/<[^>]*>/g, "");
}

const outer = { documentId: "doc-about", nodeId: "outer-inst-1" };

for (const mode of ["inherit", "blank", "replace"] as const) {
  test("detach preserves rendered pinned nested " + mode + " content after reload", () => {
    const graph = nestedFixture();
    const definition = graph.definitions["def-outer-card"];
    definition.nodes["oc-nested"].slotOverrides = { default: { mode } };
    definition.nodes.local = {
      id: "local", kind: "text", parentId: "oc-nested", order: 0, name: "Override",
      slotName: "default", disposition: "authored", props: { text: "Local copy" },
    };
    const original = structuredClone(graph);
    const before = renderedInstance(graph);
    assert.equal(before, mode === "inherit" ? "v1 Archived Pin" : mode === "replace" ? "Local copy" : "");
    const detached = executeDetachInstance(graph, outer);
    assert.equal(detached.ok, true, detached.error ?? "Expected detach to succeed");
    assert.deepEqual(graph, original);
    assert.equal(renderedInstance(detached.graph), before);
    const reloaded = JSON.parse(JSON.stringify(detached.graph));
    reloaded.definitions = {};
    assert.equal(renderedInstance(reloaded), before);
    assert.deepEqual(detached.historyEntry?.beforeGraph, original);
  });
}

test("detach rejects stale nested revisions without partial materialization", () => {
  const graph = nestedFixture();
  graph.definitions["def-outer-card"].nodes["oc-nested"].definitionRef!.version = 99;
  const before = structuredClone(graph);
  const rejected = executeDetachInstance(graph, outer);
  assert.equal(rejected.ok, false);
  assert.match(rejected.error || "", /mismatch/i);
  assert.deepEqual(rejected.graph, before);
  assert.equal(rejected.receipt, undefined);
});

test("detach salvages a masked local child instead of rendering it beside the pin", () => {
  const graph = nestedFixture();
  const doc = graph.documents[outer.documentId];
  doc.nodes.masked = {
    id: "masked", kind: "text", name: "Local", order: 0, slotName: "header",
    parentId: outer.nodeId, disposition: "authored", props: { text: "Hidden override" },
  };
  assert.equal(renderedInstance(graph), "v1 Archived Pin");
  const result = executeDetachInstance(graph, outer);
  assert.equal(result.ok, true);
  assert.equal(renderedInstance(result.graph), "v1 Archived Pin");
  assert.deepEqual(result.graph.documents[outer.documentId].salvagedNodes.masked.node, doc.nodes.masked);
});

test("archived variant, responsive winner and token context survive a rendered detach", () => {
  const graph = nestedFixture();
  const active = graph.definitions["def-inner-badge"];
  active.nodes["ib-root"].styles = { color: "#ee0000" };
  active.versions![1].variantPresets = [{ id: "narrow", label: "Narrow", styles: { gap: "8px" } }];
  const instance = graph.definitions["def-outer-card"].nodes["oc-nested"];
  instance.variantId = "narrow";
  instance.tokenContextId = "test";
  graph.tokenSets.test = { ...graph.tokenSets[graph.activeTokenSetId], id: "test", tokens: { "--ef-radius": "11px" } };
  instance.responsiveStyles = { mobile: { gap: "3px" } };
  const compiled = compileNodeStyles(instance, { definitions: graph.definitions, breakpoint: "desktop" });
  assert.equal(compiled.cssDeclarations.color, undefined);
  assert.equal(compiled.cssDeclarations.gap, "8px");
  assert.equal(compiled.trace.find((t) => t.property === "gap")?.layer, "variant");
  for (const candidate of [graph, executeDetachInstance(graph, outer).graph]) {
    for (const breakpoint of ["desktop", "mobile"] as const) {
      const markup = renderToStaticMarkup(createElement(GraphRenderer, {
        graph: candidate, document: candidate.documents[outer.documentId], breakpoint,
      }));
      assert.match(markup, /--ef-radius:11px/);
      assert.match(markup, breakpoint === "desktop" ? /gap:8px/ : /gap:3px/);
      assert.doesNotMatch(markup, /#ee0000/);
    }
  }
});

test("pastes keep unique local anchors and reject duplicate IDs or cycles atomically", () => {
  const graph = freshGraph();
  const heading = { ...graph.documents["doc-about"].nodes["about-mission"], id: "heading", props: {} };
  const link = { ...heading, id: "jump", kind: "link" as const, props: { href: "#heading" } };
  const params = { fragmentNodes: [heading, link], targetDocumentId: "doc-about", targetParentId: null, idPrefix: "p" };
  const first = pasteFragmentWithRemap(graph, params);
  const second = pasteFragmentWithRemap(first.graph, params);
  assert.equal(second.ok, true);
  const doc = second.graph.documents["doc-about"];
  assert.equal(doc.nodes["p-jump"].props.href, "#p-heading");
  assert.equal(doc.nodes["p-jump-2"].props.href, "#p-heading-2");
  for (const fragmentNodes of [[heading, heading], [{ ...heading, parentId: "heading" }]]) {
    const result = pasteFragmentWithRemap(first.graph, { ...params, fragmentNodes });
    assert.equal(result.errorCode, "INVALID_FRAGMENT");
    assert.equal(result.graph, first.graph);
    assert.equal(result.historyEntry, undefined);
  }
});

test("paste inserts after an exact named-slot sibling and preserves nested copy order", () => {
  const graph = freshGraph();
  const doc = graph.documents["doc-about"];
  const root = { id: "portable-wrapper", kind: "container" as const, name: "Wrapper",
    parentId: null, slotName: "root", order: 90, disposition: "authored" as const, props: {} };
  doc.nodes[root.id] = root;
  doc.rootNodeIds.push(root.id);
  const row = (id: string, order: number, slotName = "aside", parentId = root.id) =>
    ({ ...root, id, name: id, parentId, slotName, order });
  for (const node of [row("before", 0), row("after", 1), row("separate", 0, "default")]) doc.nodes[node.id] = node;
  const parts = [row("inside", 0, "default", "one"), row("two", 1), row("one", 0)];
  const parameters = { targetDocumentId: doc.id, targetParentId: root.id, targetSlotName: "aside",
    afterSiblingId: "before", fragmentNodes: parts, idPrefix: "copy" };
  const paste = pasteFragmentWithRemap(graph, parameters);
  assert.equal(paste.ok, true, paste.error ?? "Paste failed");
  const ordered = (doc: typeof graph.documents[string], slot: string) => Object.values(doc.nodes)
    .filter(n => n.parentId === root.id && n.slotName === slot)
    .sort((a,b) => a.order-b.order).map(n => n.id);
  const destination = paste.graph.documents[doc.id];
  assert.deepEqual(ordered(destination, "aside"), ["before", "copy-one", "copy-two", "after"]);
  assert.deepEqual(ordered(destination, "default"), ["separate"]);
  assert.equal(paste.selectedNodeId, "copy-one");
  assert.equal(destination.nodes["copy-inside"].parentId, "copy-one");
  const failed = pasteFragmentWithRemap(graph, { ...parameters, afterSiblingId: "separate" });
  assert.equal(failed.errorCode, "INVALID_FRAGMENT_DESTINATION");
  assert.equal(failed.graph, graph);
  assert.equal(failed.historyEntry, undefined);
  assert.deepEqual(ordered(doc, "aside"), ["before", "after"]);
});

test("cross-document move respects its index and blocks locked descendants", () => {
  const graph = freshGraph();
  const doc = graph.documents["doc-about"];
  const target = graph.documents["doc-features"];
  const root = { id: "ported", kind: "container" as const, name: "Portable", parentId: null,
    slotName: "root", order: doc.rootNodeIds.length, disposition: "authored" as const, props: {} };
  doc.nodes[root.id] = root;
  doc.rootNodeIds.push(root.id);
  doc.nodes["ported-inner"] = { ...root, id: "ported-inner", parentId: root.id, slotName: "default", order: 0, locked: true };
  const params = { sourceDocumentId: doc.id, nodeId: root.id, targetDocumentId: target.id, targetParentId: null, targetIndex: 0 };
  assert.equal(executeCrossDocumentMove(graph, params).graph, graph);
  doc.nodes["ported-inner"].locked = false;
  const move = executeCrossDocumentMove(graph, params);
  assert.equal(move.ok, true, move.error ?? "Move failed");
  const destination = move.graph.documents[target.id];
  assert.deepEqual(destination.rootNodeIds, ["ported", ...target.rootNodeIds]);
  assert.equal(destination.nodes["ported-inner"].parentId, "ported");
  assert.equal(move.graph.documents[doc.id].nodes["ported"], undefined);
});

test("Home and History use independent slots, effective names and authored alt overrides", () => {
  const config = createDefaultPresentationConfig();
  config.pages!.home.listingsLimit = 6;
  const graph = migratePresentationToGraph(config);
  const home = graph.documents["doc-home"];
  assert.equal(home.nodes["home-listings-collection"].binding?.limit, 6);
  const records = [{
    id: "test-record", name: "Original", images: ["/icon.webp"], isAvailable: true,
    presentation: { effective: { name: "Edited display name", shortDescription: "Short text" } },
  }];
  const render = (id: string) => renderToStaticMarkup(createElement(GraphRenderer, {
    graph, document: graph.documents[id], records, previewMode: true,
  }));
  assert.match(render("doc-home"), /alt="Edited display name"/);
  home.nodes["home-listings-card-media"].altText = "Custom home alternative";
  home.nodes["home-listings-item-template"].slotOverrides = { badge: { mode: "blank" } };
  assert.match(render("doc-home"), /alt="Custom home alternative"/);
  assert.doesNotMatch(render("doc-home"), /data-ef-stock-badge/);
  assert.match(render("doc-history"), /alt="Edited display name"/);
  assert.match(render("doc-history"), /data-ef-stock-badge/);
  assert.doesNotMatch(render("doc-history"), /Custom home alternative/);
});

test("History detail requires its selected row, projects fields and preserves gallery, title and price rules", () => {
  const graph = freshGraph();
  const document = graph.documents["doc-history-detail"];
  const selected = {
    id: "only", name: "Original", price: 17.99, images: ["/icon.webp"], internal: "private string",
    presentation: { effective: { name: "Archive vehicle", fullDescription: "Full archived text" } },
  };
  document.nodes.private = {
    id: "private", kind: "text", name: "Unknown field", parentId: "history-detail-root",
    slotName: "default", order: 10, props: {}, disposition: "authored",
    binding: { providerId: "release_detail", fieldPath: "internal" },
  };
  const records = [{ ...selected, id: "other", images: ["/wrong.webp"] }];
  const render = (audience: "member" | "anonymous", activeRecord?: typeof selected) =>
    renderToStaticMarkup(createElement(GraphRenderer, { graph, document, audience, activeRecord, records }));
  assert.doesNotMatch(render("member"), /Archive vehicle|wrong.webp/);
  const guest = render("anonymous", selected);
  assert.match(guest, /alt="Archive vehicle"/);
  assert.match(guest, /Full archived text/);
  assert.doesNotMatch(guest, /17.99|Store Price|private string|wrong.webp/);
  const member = render("member", selected);
  assert.match(member, /17.99/);
  assert.doesNotMatch(member, /private string|wrong.webp/);
});

test("ordered public sections preserve hidden groups, edited workflow copy and hero blank actions", () => {
  const config = createDefaultPresentationConfig();
  const pages = config.pages!;
  pages.features.sectionOrder = ["server_controls", "header", "workflow"];
  pages.features.showHeader = false;
  pages.features.sectionText = { "features-text-25": "Server settings copy" };
  pages.features.workflowSteps = [{ id: "active", title: "Custom workflow title", description: "Custom step" }];
  pages.about.sectionOrder = ["architecture_disclaimer", "mission"];
  pages.about.showDisclaimer = false;
  pages.home.primaryCtaLabel = "";
  pages.home.featuresCtaLabel = "";
  pages.home.sectionOrder = ["hero"];
  const graph = migratePresentationToGraph(config);
  const render = (id: string) => renderToStaticMarkup(createElement(GraphRenderer, {
    graph, document: graph.documents[id], previewMode: true,
  }));
  assert.deepEqual(graph.documents["doc-features"].rootNodeIds, ["features-server-controls-grid", "features-workflow"]);
  assert.match(render("doc-features"), /Server settings copy[\s\S]*Notification Channels[\s\S]*Custom workflow title/);
  assert.doesNotMatch(render("doc-features"), /data-ef-node="features-header"/);
  assert.match(render("doc-about"), /about-architecture[\s\S]*about-mission/);
  assert.doesNotMatch(render("doc-about"), /about-disclaimer/);
  assert.doesNotMatch(render("doc-home"), /Add to Discord|<button/);
  assert.ok(graph.migrationLedger.every((entry) => !entry.preservedExactCopy));
});

test("detach rejects an unavailable top-level version", () => {
  const mismatch = nestedFixture();
  mismatch.documents["doc-about"].nodes["outer-inst-1"].definitionRef = {
    definitionId: "def-outer-card",
    version: 99,
  };
  const detachBad = executeDetachInstance(mismatch, {
    documentId: "doc-about",
    nodeId: "outer-inst-1",
  });
  assert.equal(detachBad.ok, false);
  assert.match(detachBad.error || "", /mismatch/i);
});

