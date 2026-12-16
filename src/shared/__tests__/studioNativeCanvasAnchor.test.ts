import assert from "node:assert/strict";
import test from "node:test";
import type { KeyboardEvent, MouseEvent } from "react";
import { nativeCanvasAnchor } from "../../web/components/common/nativeCanvasHit";

function fixture() {
  const marker = "home-listings-card-media";
  const seen: Array<string | null> = [];
  const props = nativeCanvasAnchor(marker, id => { seen.push(id); return true; });
  let prevented = 0;
  let stopped = 0;
  const target = (isInteractive = false, selection = marker) => ({
    closest(query: string) { return query.startsWith("a,button") ? isInteractive ? this : null : this; },
    getAttribute() { return selection; },
    contains(element: unknown) { return element === this || element === nested || element === link; },
  });
  const anchor = target();
  const nested = target(false, "home-listings-card-badge");
  const link = target(true);
  const event = (element: unknown, key = "Enter", button = 0) => ({
    target: element,
    currentTarget: anchor,
    defaultPrevented: false,
    button,
    key,
    preventDefault: () => { prevented++; },
    stopPropagation: () => { stopped++; },
  });
  return {
    props, seen, anchor, nested, link, event,
    counts: () => ({ prevented, stopped }),
  };
}

test("native frame targets select on Enter and Space without scrolling or bubbling", () => {
  const f = fixture();
  assert.equal(f.props.tabIndex, 0);
  assert.equal(f.props["data-ef-native-selection"], "home-listings-card-media");
  f.props.onKeyDown?.(f.event(f.anchor, "Enter") as unknown as KeyboardEvent<HTMLElement>);
  f.props.onKeyDown?.(f.event(f.anchor, " ") as unknown as KeyboardEvent<HTMLElement>);
  assert.deepEqual(f.seen, ["home-listings-card-media", "home-listings-card-media"]);
  assert.deepEqual(f.counts(), { prevented: 2, stopped: 2 });
});

test("native frame parent targets do not take nested selections or native controls", () => {
  const f = fixture();
  f.props.onClick?.(f.event(f.nested) as unknown as MouseEvent<HTMLElement>);
  f.props.onClick?.(f.event(f.link) as unknown as MouseEvent<HTMLElement>);
  f.props.onClick?.(f.event(f.anchor, "Enter", 2) as unknown as MouseEvent<HTMLElement>);
  f.props.onKeyDown?.(f.event(f.nested) as unknown as KeyboardEvent<HTMLElement>);
  f.props.onKeyDown?.(f.event(f.link) as unknown as KeyboardEvent<HTMLElement>);
  f.props.onKeyDown?.(f.event(f.anchor, "Escape") as unknown as KeyboardEvent<HTMLElement>);
  assert.deepEqual(f.seen, []);
  assert.deepEqual(f.counts(), { prevented: 0, stopped: 0 });
  f.props.onClick?.(f.event(f.anchor) as unknown as MouseEvent<HTMLElement>);
  assert.deepEqual(f.seen, ["home-listings-card-media"]);
  assert.deepEqual(f.counts(), { prevented: 0, stopped: 1 });
});
