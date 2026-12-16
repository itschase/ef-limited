import test from "node:test";
import assert from "node:assert/strict";
import { DEFAULT_WIDGET_TEMPLATE, DEFAULT_SOLD_OUT_TEMPLATE } from "../presentation";
import { featuresGalleryPreviewRequest, galleryPreviewRequest, resolveAnnouncementPreviewArtwork, resolveWidgetPreviewArtwork } from "../galleryPreview";

const latest = { id: "1", detectedAt: 2, isAvailable: false, images: ["https://example.test/media/listings/1/0"] };
const active = { id: "2", detectedAt: 1, isAvailable: true, images: ["https://example.test/media/listings/2/0", "https://example.test/media/listings/2/1"] };
const artwork = { widget: {
  "1": { url: "https://example.test/widget/custom", slot: 0 },
  "2": { url: null, slot: 1 },
}, banner: "https://example.test/widget/banner" };
const slot = { ...DEFAULT_WIDGET_TEMPLATE, showFeaturedImage: true, galleryMode: "widget_slot" as const };

test("widget and vehicle previews select the same bounded public artwork sources", () => {
  assert.deepEqual(galleryPreviewRequest([latest, active], slot), { ids: "2", banner: false });
  assert.deepEqual(galleryPreviewRequest([latest, active], slot, undefined, DEFAULT_SOLD_OUT_TEMPLATE), { ids: "1,2", banner: false });
  assert.equal(resolveWidgetPreviewArtwork(slot, [latest, active], artwork), active.images[1]);
  assert.equal(resolveWidgetPreviewArtwork(slot, [latest], artwork), artwork.widget["1"].url);
  assert.equal(resolveAnnouncementPreviewArtwork(DEFAULT_SOLD_OUT_TEMPLATE, latest, true, artwork), artwork.widget["1"].url);
});

test("generated, missing and intentionally disabled preview artwork remain distinct", () => {
  const banner = { ...slot, galleryMode: "generated_banner" as const };
  assert.deepEqual(galleryPreviewRequest([], banner), { ids: "", banner: true });
  assert.equal(resolveWidgetPreviewArtwork(banner, [], artwork), artwork.banner);
  assert.equal(resolveWidgetPreviewArtwork(banner, [], undefined), null);
  assert.equal(resolveWidgetPreviewArtwork({ ...banner, showFeaturedImage: false }, [], artwork), undefined);
  assert.deepEqual(galleryPreviewRequest([active], { ...slot, showFeaturedImage: false }), { ids: "", banner: false });
});


test("Features unions only the requested gallery sources for its separate examples", () => {
  const banner = { ...slot, galleryMode: "generated_banner" as const };
  const inherited = { widget: slot, inStock: { ...DEFAULT_SOLD_OUT_TEMPLATE, galleryMode: "full_gallery" as const }, soldOut: DEFAULT_SOLD_OUT_TEMPLATE };
  const blank = { mode: "blank" } as const;
  const defaults = { mode: "default" } as const;
  const tabs = { in_stock: blank, sold_out: defaults, widget: { mode: "override", template: banner } as const };
  assert.deepEqual(featuresGalleryPreviewRequest([latest, active], inherited, tabs, defaults), { ids: "1,2", banner: true });
  assert.deepEqual(featuresGalleryPreviewRequest([active, latest], inherited, tabs, blank), { ids: "1", banner: true });
  assert.deepEqual(featuresGalleryPreviewRequest([active, latest], inherited, { ...tabs, sold_out: blank }, blank), { ids: "", banner: true });
  assert.deepEqual(featuresGalleryPreviewRequest([active, latest], inherited, { in_stock: blank, sold_out: blank, widget: blank }, blank), { ids: "", banner: false });
  assert.deepEqual(featuresGalleryPreviewRequest([active], inherited), { ids: "2", banner: false });
  assert.equal(resolveWidgetPreviewArtwork(tabs.widget.template, [latest, active], artwork), artwork.banner);
  assert.equal(resolveWidgetPreviewArtwork(inherited.widget, [latest, active], artwork), active.images[1]);
});
