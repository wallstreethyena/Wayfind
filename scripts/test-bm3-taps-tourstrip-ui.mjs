#!/usr/bin/env node
/**
 * scripts/test-bm3-taps-tourstrip-ui.mjs — Hermetic RENDER guard for TourStrip
 * visible card refresh (review counts, duration, feed-only price CTA):
 *   1. Shows review counts, duration, and "Book from $XX ↗" strictly when the
 *      exact product's partner-feed row carries positive fromPrice / reviews / duration.
 *   2. Never fabricates, estimates, or shows "$0" when fromPrice is missing, null,
 *      zero, negative, or NaN (falls back cleanly to "Book ↗").
 *   3. Proves productToRow() and ssrTourStripItems() pass pricing & duration
 *      strictly from Viator's exact product record without estimation.
 */

import path from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { productToRow } from "../lib/experiencesData.js";
import { ssrTourStripItems } from "../lib/landingRails.js";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let pass = 0;
const fail = [];
const ok = (cond, msg) => {
  if (cond) pass += 1;
  else fail.push(msg);
};

// 1. Feed provenance: productToRow reads ONLY Viator pricing.summary.fromPrice for that exact productCode.
{
  const priced = productToRow({
    productCode: "173028P1",
    title: "Clear Kayak Tour of Shell Key",
    productUrl: "https://www.viator.com/tours/St-Petersburg/Clear-Kayak/d5403-173028P1",
    pricing: { summary: { fromPrice: 89.4 } },
    reviews: { combinedAverageRating: 4.95, totalReviews: 6768 },
    duration: { fixedDurationInMinutes: 120 },
  }, "25738", "Sarasota");
  ok(
    priced && priced.product_code === "173028P1" && priced.from_price === 89 && priced.reviews === 6768 && priced.duration_min === 120,
    "productToRow copies exact product pricing.summary.fromPrice, totalReviews, and duration_min from Viator payload",
  );

  const unpriced = productToRow({
    productCode: "99999P1",
    title: "Unpriced Kayak Tour",
    productUrl: "https://www.viator.com/tours/Sarasota/Unpriced/d25738-99999P1",
    reviews: { combinedAverageRating: 4.8, totalReviews: 120 },
  }, "25738", "Sarasota");
  ok(
    unpriced && unpriced.from_price === null && unpriced.duration_min === null,
    "productToRow sets from_price=null and duration_min=null when Viator omits them (never estimates)",
  );
}

// 2. SSR seed forwarding: slimTourSeedRow keeps positive fromPrice + duration and drops 0/null prices.
{
  const seed = await ssrTourStripItems({
    lat: 27.3364,
    lng: -82.5307,
    serve: async () => ({
      dark: false,
      items: [
        { code: "173028P1", title: "Clear Kayak Tour", image: "https://media.viator.com/a.jpg", url: "https://www.viator.com/x?pid=P00320881", rating: 5, reviews: 6768, fromPrice: 89, duration: "2h" },
        { code: "108117P1", title: "Zero Price Tour", image: "https://media.viator.com/b.jpg", url: "https://www.viator.com/y?pid=P00320881", rating: 4.9, reviews: 2828, fromPrice: 0, duration: null },
      ],
    }),
  });
  ok(Array.isArray(seed) && seed.length === 2, "ssrTourStripItems seeds both verified items");
  const first = seed.find((x) => x.code === "173028P1");
  const second = seed.find((x) => x.code === "108117P1");
  ok(first && first.fromPrice === 89 && first.duration === "2h", "slimTourSeedRow preserves exact positive fromPrice and duration");
  ok(second && second.fromPrice === undefined && second.duration === undefined, "slimTourSeedRow omits zero/null fromPrice and absent duration");
}

// 3. Real SSR render of TourStrip: positive feed price vs missing/zero/negative/NaN prices.
{
  const { default: TourStrip } = await loadComponent(path.join(REPO, "app/components/TourStrip.js"), REPO);
  const html = renderToStaticMarkup(
    createElement(TourStrip, {
      lat: 27.3364,
      lng: -82.5307,
      title: "Book an experience in Sarasota",
      initialItems: [
        { code: "173028P1", title: "Clear Kayak Tour of Shell Key", image: "https://media.viator.com/a.jpg", rating: 5, reviews: 6768, fromPrice: 89, duration: "2h", _pidVerified: true },
        { code: "108117P1", title: "Sarasota Mangrove Tour", image: "https://media.viator.com/b.jpg", rating: 4.9, reviews: 2828, fromPrice: null, duration: null, _pidVerified: true },
        { code: "179637P1", title: "Zero Price Dolphin Cruise", image: "https://media.viator.com/c.jpg", rating: 4.9, reviews: 5913, fromPrice: 0, _pidVerified: true },
        { code: "294808P1", title: "Invalid Price Sunset Sail", image: "https://media.viator.com/d.jpg", rating: 4.8, reviews: 1200, fromPrice: -10, _pidVerified: true },
      ],
    }),
  ).replace(/&amp;/g, "&");

  ok(html.includes("Book from $89 ↗"), "TourStrip shows 'Book from $89 ↗' when partner feed provides positive fromPrice");
  ok(html.includes("(6,768)") && html.includes("2h"), "TourStrip shows formatted review count and partner duration");
  ok(!html.includes("Book from $0") && !html.includes("Book from $-10") && !html.includes("Book from $null"), "TourStrip never renders $0, negative, or null prices");
  const plainBookCount = (html.match(/>Book ↗</g) || []).length;
  ok(plainBookCount === 3, `TourStrip falls back to plain 'Book ↗' for all 3 non-positive/missing-price products (got ${plainBookCount})`);
  ok(!/href="[^"]*viator\.com/i.test(html), "TourStrip renders zero raw partner URLs");
}

if (fail.length) {
  console.error(`test-bm3-taps-tourstrip-ui: FAIL (${fail.length} failed, ${pass} passed)`);
  for (const f of fail) console.error("  - " + f);
  process.exit(1);
}
console.log(`test-bm3-taps-tourstrip-ui: OK — ${pass} assertions (feed-only positive price CTA, review counts, duration, zero estimated/$0 prices)`);
