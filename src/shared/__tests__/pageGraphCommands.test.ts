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
  assert.match(nestedBtn.error || "", /nested interactive/i);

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
  assert.match(nestedPaste.error || "", /nested interactive/i);
});

test("executeDetachInstance preserves nested revision-aware slot overrides identically and rejects stale versions", () => {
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

  // Detach nested instance tree: must materialize v1 Archived Pin and NOT Footer inherited copy
  const detached = executeDetachInstance(inserted.graph, {
    documentId: "doc-about",
    nodeId: "outer-inst-1",
  });
  assert.equal(detached.ok, true);
  const detachedTexts = Object.values(detached.graph.documents["doc-about"].nodes)
    .map((n) => n.props.text)
    .filter(Boolean);
  assert.ok(detachedTexts.includes("v1 Archived Pin"));
  assert.equal(detachedTexts.includes("v2 Active Copy"), false);
  assert.equal(detachedTexts.includes("Footer inherited copy"), false);

  // Mismatched definition version is rejected cleanly
  const mismatch = structuredClone(inserted.graph);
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

