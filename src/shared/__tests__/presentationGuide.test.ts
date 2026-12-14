import assert from "node:assert/strict";
import test from "node:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { VehicleCardsGuide } from "../../web/features/dashboard/PresentationGuide";
import { createDefaultPresentationConfig } from "../presentation";
import type { ListingItem } from "../../web/lib/api";

function renderGuide(props: Parameters<typeof VehicleCardsGuide>[0]) {
  const client = new QueryClient();
  const listing = props.listings[0];
  if (listing) client.setQueryData(["public-gallery-artwork", listing.id, false, undefined, undefined], {
    widget: { [listing.id]: { url: null, slot: 3 } }, banner: null,
  });
  return renderToStaticMarkup(createElement(QueryClientProvider, { client }, createElement(VehicleCardsGuide, props)));
}

test("Operator vehicle guide renders the published Discord announcement for each stock state", () => {
  const announcements = createDefaultPresentationConfig().announcements;
  announcements.inStock.titlePrefix = "Server drop announcement";
  announcements.soldOut.titlePrefix = "Server sold-out update";
  const listing: ListingItem = {
    id: "7815819", name: "Seraph GTS", description: "Custom sound with limited availability",
    url: "https://store.everfallcommunity.com/package/7815819",
    images: Array.from({ length: 7 }, (_, index) => `https://images.example/vehicle-${index}.webp`),
    isAvailable: true, detectedAt: 1760000000000, lastVerifiedAt: 1760000060000,
    soldOutAt: null, lastHttpStatus: 200, readiness: "ready",
  };
  for (const isAvailable of [true, false]) {
    const html = renderGuide({
      listings: [{ ...listing, isAvailable, soldOutAt: isAvailable ? null : 1760000120000 }],
      announcements, monitorStatus: null, portalOrigin: "https://portal.example",
    });
    assert.match(html, isAvailable ? /Server drop announcement/ : /Server sold-out update/);
    assert.match(html, /data-preview-region="announcement-0"/);
    assert.doesNotMatch(html, /Preview explanations|data-highlight|<style|Discord image gallery|Member action links|From store to members|follow its data|Read-only Discord embed preview/);
    assert.match(html, isAvailable ? /vehicle-6.webp/ : /vehicle-3.webp/);
    if (!isAvailable) assert.doesNotMatch(html, /vehicle-6.webp/);
    assert.doesNotMatch(html, /View Metadata &amp; Specs|First Recorded:|vehicle-title|vehicle-price/);
  }
  const missing = renderGuide({ listings: [listing], monitorStatus: null });
  assert.match(missing, /announcement format is unavailable/);
  assert.doesNotMatch(missing, /data-preview-region="announcement-/);
});

test("Operator guide handles an empty catalog without inventing a preview", () => {
  const html = renderGuide({ listings: [], monitorStatus: null });
  assert.match(html, /No vehicles are available for preview/);
  assert.doesNotMatch(html, /data-preview-region="announcement-|From store to members|data flow below/);
});
