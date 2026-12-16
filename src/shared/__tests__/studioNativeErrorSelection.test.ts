import assert from "node:assert/strict";
import { test } from "node:test";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { getNativeErrorLayoutAnchor, nativeErrorLayoutVariants } from "../nativeErrorLayout";
import { createDefaultPresentationConfig } from "../presentation";
import { migratePresentationToGraph } from "../graphMigration";
import { StudioNativeErrorPreview } from "../../web/features/admin/StudioErrorLayouts";

test("working fallback heading offers selection only for its public canonical card", () => {
  const graph = migratePresentationToGraph(createDefaultPresentationConfig());
  for (const kind of Object.keys(nativeErrorLayoutVariants) as (keyof typeof nativeErrorLayoutVariants)[]) {
    const anchor = getNativeErrorLayoutAnchor(graph, kind)!;
    const readOnly = renderToStaticMarkup(createElement(StudioNativeErrorPreview,{graph,kind}));
    assert.doesNotMatch(readOnly,/data-ef-native-selection|inert=""/);
    const renderWorking = () => renderToStaticMarkup(createElement(StudioNativeErrorPreview,{
      graph, kind, selectedNodeId:anchor.id, onSelectNode:()=>{ assert.fail("Selection is a user action"); },
    }));
    const working = renderWorking();
    assert.match(working,new RegExp('data-ef-native-selection="' + anchor.id + '"'));
    assert.match(working,/data-ef-selected="true"/);
    assert.match(working,/inert=""/);
    assert.equal(working
      .replace(/ data-ef-native-selection="[^"]+" data-ef-selected="true" tabindex="0"/ig,"")
      .replace(/ inert=""/g,""),readOnly,"working selection changes only editor affordances");
    anchor.props.visible = false;
    assert.doesNotMatch(renderWorking(),/data-ef-native-selection/);
    delete anchor.props.visible;
    anchor.originTag = "synthetic_fixture";
    const excluded = renderWorking();
    assert.doesNotMatch(excluded,/data-ef-native-selection/);
    assert.match(excluded,/inert=""/,"unselectable preview must still protect against real actions");
  }
});
