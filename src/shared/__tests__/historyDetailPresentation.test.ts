import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { HISTORY_DETAIL_COPY } from "../historyDetailPresentation";

test("History editor fallback labels preserve the native detail copy", () => {
  const native = readFileSync("src/web/features/history/HistoryPage.tsx", "utf8").replace(/\s+/g, " ");
  for (const label of Object.values(HISTORY_DETAIL_COPY)) {
    assert.ok(native.includes(label), "Editor preview label differs from the native route: " + label);
  }
});
