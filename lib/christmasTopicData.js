// lib/christmasTopicData.js: the statewide Christmas directory and the partner
// ticket deals, read the same way /christmas-in-florida reads them
// (lib/christmasPageData.js), for the topic pages (lib/christmasTopicPages.js).
//
//   * building (next build): ZERO network. The research listings that ship in
//     the repo render; the first background refresh replaces them.
//   * a background refresh: the live reads. A failed read throws, so the last
//     good page keeps serving rather than an empty list.
import { isSsgBuild } from "./landingInventory.js";
import { siteTodayStr } from "./siteTime.js";
import { fetchCuratedEvents } from "./curatedEvents.js";
import { christmasBrowseCached, christmasBrowseListings, parseChristmasBrowseQuery } from "./christmasBrowse.js";
import { readChristmasTicketDeals, browseTicketFields, christmasTicketsModel, withBrowseTicketPhotos, withChristmasTicketPhotos } from "./christmasTickets.js";
import { christmasTopicCards, christmasTopicRows } from "./christmasTopicPages.js";
import { clearRepeatedRailPhotos } from "./photoDedupe.js";

export async function christmasTopicData({
  building = isSsgBuild(),
  today = siteTodayStr(),
  browse = christmasBrowseCached,
  readDeals = readChristmasTicketDeals,
} = {}) {
  if (building) return { today, listings: christmasBrowseListings([], today), dealsById: new Map(), building: true };
  const [found, dealRead] = await Promise.all([
    browse(parseChristmasBrowseQuery({}), today, () => fetchCuratedEvents({ signal: AbortSignal.timeout(4000) })),
    readDeals(),
  ]);
  if (!found || !Array.isArray(found.listings)) throw new Error("Christmas listings unavailable");
  if (!dealRead || dealRead.ok !== true) throw new Error("Christmas ticket deals unavailable");
  return { today, listings: found.listings, dealsById: dealRead.deals, building: false };
}

// Everything one topic or region page renders, in the hub's own look (owner
// 2026-12-04: these pages carry "the same standard as the Christmas in Florida
// page"). The cards get the hub's photo pass (withBrowseTicketPhotos) and the
// top picks come from the hub's ticket model, both inside the hub's photo
// budget; a slow or failed photo read falls back to the plain cards, never to
// an empty page. The build (zero network) renders the plain cards.
export const CHRISTMAS_TOPIC_PHOTO_BUDGET_MS = 6000;

function within(work, ms, fallback) {
  let timer;
  const late = new Promise((resolve) => { timer = setTimeout(() => resolve(fallback), ms); });
  return Promise.race([Promise.resolve().then(work).catch(() => fallback), late]).finally(() => clearTimeout(timer));
}

export async function christmasTopicPageData(slug, {
  data = christmasTopicData,
  photoBudgetMs = CHRISTMAS_TOPIC_PHOTO_BUDGET_MS,
  cardPhotos = withBrowseTicketPhotos,
  ticketPhotos = withChristmasTicketPhotos,
} = {}) {
  const { today, listings, dealsById, building } = await data();
  const plainCards = christmasTopicRows(christmasTopicCards(listings, slug, today), today, dealsById, browseTicketFields);
  const ids = new Set(plainCards.map((c) => c.id));
  const plainModel = christmasTicketsModel(listings.filter((c) => c && ids.has(c.id)), today, { dealsById });
  if (building) return { today, building, cards: plainCards, tickets: plainModel };
  const [page, tickets] = await Promise.all([
    within(() => cardPhotos({ cards: plainCards }, listings, today, dealsById), photoBudgetMs, { cards: plainCards }),
    within(() => ticketPhotos(plainModel), photoBudgetMs, plainModel),
  ]);
  return {
    today, building,
    cards: clearRepeatedRailPhotos(page && Array.isArray(page.cards) ? page.cards : plainCards),
    tickets: tickets && Array.isArray(tickets.rows) ? { ...tickets, rows: clearRepeatedRailPhotos(tickets.rows) } : plainModel,
  };
}
