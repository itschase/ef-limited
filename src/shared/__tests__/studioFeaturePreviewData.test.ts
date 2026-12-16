import assert from "node:assert/strict";
import test from "node:test";
import { getStudioLocalMediaPath, projectStudioFeatureListings, projectStudioGalleryArtwork } from "../studioFeaturePreviewData";

test("Features draft accepts known local images and only approved absolute origin URLs", () => {
  const origin = "https://example.test";
  assert.equal(getStudioLocalMediaPath("/media/listings/12415/0/cover/7"), "/media/listings/12415/0/cover/7");
  assert.equal(getStudioLocalMediaPath(origin + "/assets/sample.webp", origin), "/assets/sample.webp");
  for (const image of [
    "//other.test/icon.webp", "https://other.test/icon.webp", "data:image/png;base64,fixture",
    "/api/admin/listings", "/assets/a/../sample.webp", "/assets/%2e%2e/icon.webp",
    origin + "/assets/../icon.webp", "/icon.webp?reference=x", "/assets/not-media.svg",
  ]) assert.equal(getStudioLocalMediaPath(image, origin), undefined, image);
});

test("Features example projection preserves labels and stock without private extras or remote media", () => {
  const listing = {
    id: "12415", name: "  Original name  ", description: "Exact user copy.",
    url: "https://other.test/package/12415", images: ["/icon.webp", "https://other.test/preview.png"],
    isAvailable: false, detectedAt: 1, lastVerifiedAt: 2, soldOutAt: 3, lastHttpStatus: 200,
    readiness: "ready" as const, price: 55, guildId: "not an example",
  };
  const [example] = projectStudioFeatureListings([listing]);
  assert.equal(example.name, listing.name);
  assert.equal(example.description, listing.description);
  assert.equal(example.isAvailable, false);
  assert.deepEqual(example.images, ["/icon.webp"]);
  assert.equal(example.url, "/history/12415");
  assert.ok(!("price" in example));
  assert.ok(!("guildId" in example));
  assert.deepEqual(projectStudioGalleryArtwork({
    banner: "https://elsewhere.test/thumb.png",
    widget: { 12415: { url: "/icon.webp", slot: 0 }, unrelated: { url: "/icon.webp", slot: 0 } },
  }), { banner: null, widget: { 12415: { url: "/icon.webp", slot: 0 } } });
});
