import test from "node:test";
import assert from "node:assert/strict";
import { formatHistoryDataTimestamp, normalizeHistoryAvailability, projectRecordForAudience } from "../dataBindings";

test("history treats absent or malformed stock as unknown", () => {
  assert.equal(normalizeHistoryAvailability(true), "in-stock");
  assert.equal(normalizeHistoryAvailability(false), "sold-out");
  for (const value of [null, undefined, "", "false", 0, {}]) {
    assert.equal(normalizeHistoryAvailability(value), "unknown");
  }
});

test("history formats explicit dates consistently for list and detail samples", () => {
  const sample = { id: "fixture-01", detectedAt: "2026-12-14T19:32:00Z", isAvailable: false, price: 25 };
  const list = projectRecordForAudience("releases", sample, "anonymous");
  const detail = projectRecordForAudience("release_detail", sample, "anonymous");
  assert.deepEqual(formatHistoryDataTimestamp(list.detectedAt), formatHistoryDataTimestamp(detail.detectedAt));
  assert.deepEqual(formatHistoryDataTimestamp(list.detectedAt), formatHistoryDataTimestamp(Date.parse(sample.detectedAt)));
  assert.equal(list.price, undefined);
  assert.equal(detail.price, undefined);
});

test("malformed provider dates and unsupported formatter options stay local to the field", () => {
  for (const invalid of [undefined, null, "", "12/14/2026", "2026-12-14T19:32", NaN, Infinity, 1e20]) {
    assert.equal(formatHistoryDataTimestamp(invalid, { kind: "date", emptyText: "Not verified" }).text, "Not verified");
  }
  assert.equal(formatHistoryDataTimestamp(1, { kind: "date", timeZone: "not-a-time-zone", omitWhenMissing: true }).omitted, true);
});
