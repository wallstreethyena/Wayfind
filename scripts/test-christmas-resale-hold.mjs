#!/usr/bin/env node
// Owner 2026-12-02: temporarily remove TicketSmarter actions from the
// christmas_tickets placement while preserving official tickets and other
// placements. Exercise shipped research, every browse page and each filter,
// the cached page's build/refresh paths, rails, and the real browse card HTML.
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { christmasBrowseListings, christmasBrowsePage, christmasBrowseFacets, christmasBrowsePills, parseChristmasBrowseQuery } from "../lib/christmasBrowse.js";
import { christmasPageData } from "../lib/christmasPageData.js";
import { attachBrowseTickets, browseTicketFields, christmasTicketsModel, christmasTopPicks, ticketAction } from "../lib/christmasTickets.js";
import { CHRISTMAS_TICKET_DEAL_IDS } from "../lib/christmasPool.js";
import { secondaryEventTicketAction } from "../lib/secondaryEventTickets.js";
import { CJ_PID } from "../lib/deals.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const { ChristmasBrowseCard } = await loadComponent(path.join(root, "app/components/ChristmasBrowse.js"), root);
let checks = 0, pages = 0, cards = 0;
const ok = (condition, message) => { assert.ok(condition, message); checks += 1; };
const same = (a, b, message) => { assert.deepEqual(a, b, message); checks += 1; };
const noResale = (value, message) => ok(!/ticketsmarter/i.test(JSON.stringify(value)), message);
const draw = (card, today) => renderToStaticMarkup(createElement(ChristmasBrowseCard, { card, rank: 1, today }));
const deals = new Map(CHRISTMAS_TICKET_DEAL_IDS.map((id) => [id, {
  id, affiliate_url: "https://www.anrdoezrs.net/click-" + CJ_PID + "-1", active: true, link_ok: null, provider: "undercover_tourist",
}]));
const seenResale = new Set(), providers = new Set();

for (const today of ["2026-11-20", "2026-12-02", "2026-12-11", "2026-12-18", "2026-12-23"]) {
  const listings = christmasBrowseListings([], today);
  ok(listings.length > 100, today + ": shipped Christmas listings are present");
  // Positive controls prove the suppression probe reaches real eligible resale
  // rows, rather than succeeding because the source or date has no resale.
  for (const listing of listings.filter((row) => row.kind === "event")) {
    const primary = ticketAction(listing, deals, today);
    if (primary) providers.add(primary.provider);
    const secondary = secondaryEventTicketAction(listing, { surface: "event", today, primaryAction: primary });
    if (secondary) {
      seenResale.add(listing.id);
      ok(secondary.provider === "ticketsmarter", listing.id + ": another surface retains its real resale choice");
      ok(secondaryEventTicketAction(listing, { surface: "christmas_tickets", today, primaryAction: primary }) === null,
        listing.id + ": Christmas placement holds the eligible resale choice");
      const row = browseTicketFields(listing, today, deals);
      same(row.cta, primary, listing.id + ": Christmas keeps its exact primary ticket action");
      noResale(row, listing.id + ": full browse ticket row has no resale action");
      const featured = christmasTicketsModel([listing], today, { dealsById: deals }).rows[0];
      ok(featured && featured.secondaryCta === null, listing.id + ": featured model holds resale");
      same(featured.cta, primary, listing.id + ": featured model preserves its exact primary action");
    }
  }

  const model = christmasTicketsModel(listings, today, { dealsById: deals });
  noResale(model.rows, today + ": featured rows have no TicketSmarter actions");
  noResale(christmasTopPicks(model), today + ": top picks have no TicketSmarter actions");
  ok(/not the ticket seller/.test(model.chrome.resale) && /higher than face value/.test(model.chrome.resale),
    "the existing resale disclosure is preserved");
  const facets = christmasBrowseFacets();
  const filters = [ {}, { sort: "tickets" }, { lat: "28.5383", lng: "-81.3792" },
    ...[...facets.categories, ...christmasBrowsePills(listings)].map(({ id }) => ({ category: id })),
    ...facets.regions.map((region) => ({ region })),
    ...facets.dates.map(({ id }) => ({ when: id })),
    ...facets.prices.map(({ id }) => ({ price: id })),
    ...facets.audiences.map(({ id }) => ({ audience: id })),
  ];
  for (const filter of filters) {
    let pageNumber = 1, hasMore = true, total = 0, visited = 0;
    while (hasMore) {
      ok(pageNumber <= 100, "pagination reaches a real end within the supported page limit");
      const query = parseChristmasBrowseQuery({ ...filter, page: String(pageNumber) });
      const page = attachBrowseTickets(christmasBrowsePage(listings, query, today), listings, today, deals);
      pages += 1; cards += page.cards.length; visited += page.cards.length; total = page.total;
      noResale(page.cards, today + ": filtered/paged output contains no TicketSmarter action " + JSON.stringify(query));
      for (const card of page.cards) {
        const primary = card.ticketRow?.cta;
        if (primary) {
          const html = draw(card, today);
          ok(!/ticketsmarter|data-secondary-resale/i.test(html), card.id + ": real card HTML has no resale button");
          ok(html.includes(primary.href.replace(/&/g, "&amp;")), card.id + ": real card HTML retains its primary ticket destination");
        }
      }
      hasMore = page.hasMore;
      pageNumber += 1;
    }
    ok(visited === total, "every page was visited for " + today + " " + JSON.stringify(filter));
  }

  const first = christmasBrowsePage(listings, parseChristmasBrowseQuery({}), today);
  const built = await christmasPageData({ building: true, today });
  const refreshed = await christmasPageData({
    building: false, today,
    browse: async () => ({ listings, page: first }),
    readDeals: async () => ({ ok: true, deals }),
    ticketPhotos: async (value) => value, browsePhotos: async (value) => value,
  });
  for (const packet of [built, refreshed]) {
    noResale([packet.first, packet.tickets.rows, packet.weekend], today + ": page data and weekend rails hold resale");
    ok(packet.first.cards.some((card) => card.ticketRow?.cta), "the actual page packet still has primary ticket links");
  }
}
ok(seenResale.size === 5, "positive controls cover all five published reviewed resale events across their active dates; Enchant fixtures remain covered by test-christmas-tickets");
for (const provider of ["organizer", "ticketmaster", "undercover_tourist"]) {
  ok(providers.has(provider), "primary provider remains represented: " + provider);
}
// Mickey's party is no longer a Viator primary (2026-12-04 fallback to deal 38).
// Research-only browse listings use zootampa-christmas-in-the-wild-2026, which
// is not the registry id, so Viator does not appear in the browse set. Keep
// the remaining Viator Christmas mapping, and the new MVMCP primary, under
// the same resale-hold check so those partner buttons cannot silently vanish.
ok(ticketAction({ id: "zootampa-christmas-wild-2026", is_free: false, ticket_status: "on_sale" }, deals, "2026-12-02")?.provider === "viator",
  "the remaining Viator Christmas event ticket stays a Viator primary");
ok(ticketAction({ id: "mvmcp-2026", is_free: false, ticket_status: "on_sale" }, deals, "2026-11-20")?.provider === "undercover_tourist",
  "Mickey's party primary is Undercover Tourist");
ok(pages > 100 && cards > 1000, "the absence check visited real paginated output");
console.log(`test-christmas-resale-hold: OK (${checks} checks; ${pages} pages; ${cards} cards; ${seenResale.size} resale positive controls; primary providers ${[...providers].sort().join(", ")})`);
