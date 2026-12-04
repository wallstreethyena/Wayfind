// lib/lightsIndexData.js: SERVER ONLY. The one read behind the Florida Holiday
// Lights Index. It reuses the cached Christmas collection read
// (christmasBrowseCached, the same memo /christmas-in-florida, the topic pages
// and the Florida Holiday Events Report share) and the partner ticket deal
// read the Christmas page uses, so the Index adds no new database load and no
// metered provider call.
//
// A failed Christmas read returns { ok: false }: the page then shows no
// numbers at all, never partial or stale ones. A failed deal read only drops
// the partner buttons that need a live deal (the organizer's own ticket link
// still shows), exactly like the Christmas page's fallback.
import { fetchCuratedEvents } from "./curatedEvents.js";
import { siteTodayStr } from "./siteTime.js";
import { christmasBrowseCached, parseChristmasBrowseQuery } from "./christmasBrowse.js";
import { readChristmasTicketDeals, ticketAction } from "./christmasTickets.js";
import { lightsIndexListings, lightsIndexModel } from "./lightsIndex.js";

// One ticket button per ranked display: the Christmas page's own resolver
// (partner deal first, then Ticketmaster, then the organizer's ticket page).
// Free, sold out and off sale listings get none. Only a /api/*/go route or an
// organizer https link is ever returned.
export function lightsIndexTickets(listings, today, dealsById = new Map()) {
  const out = new Map();
  for (const card of lightsIndexListings(listings, today)) {
    let cta = null;
    try { cta = ticketAction(card, dealsById, today); } catch { cta = null; }
    if (!cta || typeof cta.href !== "string") continue;
    const partner = cta.kind === "affiliate" && /^\/api\/[a-z0-9/_-]+\/go\?/i.test(cta.href);
    const organizer = cta.kind === "organizer" && /^https:\/\//i.test(cta.href);
    if (!partner && !organizer) continue;
    out.set(card.id, { href: cta.href, kind: partner ? "affiliate" : "organizer", label: String(cta.label || "Get tickets").replace(/\s*↗\s*$/, ""), via: cta.via || null });
  }
  return out;
}

// Viator light tours already on the Christmas page (lib/christmasTours.js):
// bookable partner products, shown in their own section and never counted as
// displays. Only a tour whose server built button is our /api/commerce/go route.
export function lightsIndexTours(listings) {
  return (Array.isArray(listings) ? listings : [])
    .filter((c) => c && c.kind === "tour" && c.tourRow && c.tourRow.cta && /^\/api\/commerce\/go\?/.test(String(c.tourRow.cta.href || "")))
    .filter((c) => (c.browse_categories || []).includes("lights") || c.christmasRail === "lights")
    .map((c) => ({
      id: c.id, name: c.title || c.name, city: c.city || "",
      price: c.tourRow.price && c.tourRow.price.kind === "from" && c.tourRow.price.text ? c.tourRow.price.text : null,
      href: c.tourRow.cta.href,
    }));
}

export async function lightsIndexData({ today = siteTodayStr(), browse = christmasBrowseCached, readDeals = readChristmasTicketDeals } = {}) {
  const [found, dealRead] = await Promise.all([
    Promise.resolve()
      .then(() => browse(parseChristmasBrowseQuery({}), today, () => fetchCuratedEvents({ signal: AbortSignal.timeout(4000) })))
      .catch((err) => { console.error("[lightsIndex] Christmas listings unavailable", { message: String(err?.message || err) }); return null; }),
    Promise.resolve().then(() => readDeals()).catch(() => null),
  ]);
  if (!found || !Array.isArray(found.listings) || !found.listings.length) return { ok: false, today };
  const model = lightsIndexModel(found.listings, { today });
  if (!model.total) return { ok: false, today };
  const deals = dealRead && dealRead.ok === true && dealRead.deals instanceof Map ? dealRead.deals : new Map();
  return {
    ok: true, today, model,
    tickets: lightsIndexTickets(found.listings, today, deals),
    tours: lightsIndexTours(found.listings),
  };
}
