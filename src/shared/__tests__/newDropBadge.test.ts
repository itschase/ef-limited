import assert from "node:assert/strict";
import test from "node:test";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { isNewDrop, NEW_DROP_WINDOW_MS } from "../newDrop";
import { VehicleCard } from "../../web/components/listings/VehicleCard";
import { VehicleDetailCard } from "../../web/components/listings/VehicleDetailCard";
import { TooltipProvider } from "../../web/components/ui/tooltip";
import type { ListingItem } from "../../web/lib/api";

test("new-drop cutoff is exactly 24 hours from first recorded time", () => {
  const first = 1797036756036;
  assert.equal(isNewDrop(first, first), true);
  assert.equal(isNewDrop(first, first + NEW_DROP_WINDOW_MS - 1), true);
  assert.equal(isNewDrop(first, first + NEW_DROP_WINDOW_MS), false);
  assert.equal(isNewDrop(first, first - 1), false);
  assert.equal(isNewDrop(0, first), false);
  assert.equal(isNewDrop(Number.NaN, first), false);
});

test("listing and details keep the new-drop badge through a sellout, without refreshing it on recheck", () => {
  const now = Date.now();
  const fixture: ListingItem = {
    id: "7872442", name: "Monalisa", description: "Limited drop",
    url: "https://store.everfallcommunity.com/package/7872442",
    images: [], isAvailable: false, detectedAt: now - NEW_DROP_WINDOW_MS + 60_000,
    lastVerifiedAt: now, soldOutAt: now, lastHttpStatus: 200, readiness: "ready",
  };
  const client = new QueryClient();
  const renderPage = (contents: ReactNode) => renderToStaticMarkup(createElement(QueryClientProvider, { client }, createElement(TooltipProvider, { children: contents })));
  const renderers = [
    (listing: ListingItem) => renderPage(createElement(VehicleCard, { listing })),
    (listing: ListingItem) => renderPage(createElement(VehicleDetailCard, { listing, onClose: () => {} })),
  ];
  for (const render of renderers) {
    const soldOut = render(fixture);
    assert.match(soldOut, /NEW LIMITED DROP/);
    assert.match(soldOut, /Sold Out/);
    const olderAvailable = render({ ...fixture, detectedAt: now - NEW_DROP_WINDOW_MS - 60_000, isAvailable: true, soldOutAt: null });
    assert.doesNotMatch(olderAvailable, /NEW LIMITED DROP/);
    assert.match(olderAvailable, /In Stock/);
  }
  client.clear();
});

test("Home card styling changes only the outer surface, media fit, and padding", () => {
  const listing: ListingItem = {
    id: "7872442", name: "Monalisa", description: "Limited drop",
    url: "https://store.everfallcommunity.com/package/7872442",
    images: ["https://example.com/1.webp", "https://example.com/2.webp"], isAvailable: true,
    detectedAt: 0, lastVerifiedAt: 0, soldOutAt: null, lastHttpStatus: 200, readiness: "ready",
  };
  const client = new QueryClient();
  const render = (styled: boolean, hideMedia = false) => renderToStaticMarkup(
    createElement(QueryClientProvider, { client }, createElement(TooltipProvider, { children: createElement(VehicleCard, {
      listing, onInspect: () => {},
      releaseStyle: styled ? { mediaFit: "contain", density: "compact", surface: "muted" } : undefined,
      releaseFields: hideMedia ? { media: false } : undefined,
    }) })),
  );
  const inherited = render(false);
  const styled = render(true);
  assert.match(inherited, /bg-card\/95/);
  assert.match(styled, /bg-muted\/80/);
  assert.match(styled, /justify-between p-3/);
  assert.match(styled, /object-contain/);
  assert.match(styled, /Monalisa details/);
  assert.match(styled, /example.com\/2.webp/);
  assert.doesNotMatch(render(true, true), /data-preview-region="vehicle-images"/);
  client.clear();
});
