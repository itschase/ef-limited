import test from "node:test";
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
  assert.equal(cyclicInsert.ok, true);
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
