import assert from "node:assert/strict";
import test from "node:test";
import { galleryArtworkRecovery } from "../../web/lib/useGalleryPreviewArtwork";

test("artwork recovery retries the same read without cancelling an in-flight request", () => {
  const calls: unknown[] = [];
  const query = { isError: false, isFetching: false, refetch: (options: unknown) => calls.push(options) };
  assert.equal(galleryArtworkRecovery(query, undefined), undefined);
  const unavailable = galleryArtworkRecovery({ ...query, isError: true }, { banner: null, widget: {} });
  assert.equal(unavailable?.retained, false);
  unavailable?.retry();
  assert.deepEqual(calls, [{ cancelRefetch: false }]);
  const retained = galleryArtworkRecovery({ ...query, isError: true, isFetching: true }, {
    banner: null, widget: { "1": { slot: 0, url: "/media/listings/1/0" } },
  });
  assert.equal(retained?.retained, true);
  assert.equal(retained?.retrying, true);
});
