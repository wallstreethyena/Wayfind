#!/usr/bin/env node
/**
 * test-event-nearby-picks — "Things to book nearby" on every event page
 * (owner, 2026-12-11: three picks from the approved ticket partners on every
 * event and parade page, before the Dec 12 and 13 parades).
 *
 * Locks, by CALLING lib/eventNearbyPicks.js on the repo's own Christmas
 * listings (the same source as the /christmas-in-florida ticket rows) and the
 * Viator light tour snapshot, with every partner deal marked live:
 *   1. a Tampa Bay parade gets 1 to 3 picks; every pick books through one of
 *      our own /api/<provider>/go routes (an approved partner, never an
 *      organizer page), carries this section's surface, has a real photo, is
 *      within the mile limit, and the list is ordered by distance only
 *      (shuffling the input changes nothing);
 *   2. positive control for the partner filter: the same nearby rows DO hold
 *      organizer-only tickets, and none of them become a pick;
 *   3. the event itself is never one of its own picks;
 *   4. negative controls: no point, an event that is over, a February event
 *      (no Christmas listing runs, the tours are out of season) and a town far
 *      from every partner listing all give no picks;
 *   5. withNearbySurface refuses anything but our /go routes;
 *   6. a free event's intro says it is free and the picks are separate;
 *   7. a failed source read gives [] (no section), never a throw;
 *   8. both event templates on disk load the picks and render the section,
 *      and the section draws the Christmas page's one TicketCard.
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

const REPO = fileURLToPath(new URL("..", import.meta.url));
let pass = 0;
const fail = [];
const ok = (c, m) => { if (c) pass++; else fail.push(m); };

// Hermetic: no network, no Supabase, no PostHog.
globalThis.fetch = async () => { throw new Error("network disabled in test"); };
for (const k of ["NEXT_PUBLIC_SUPABASE_URL", "NEXT_PUBLIC_SUPABASE_ANON_KEY", "SUPABASE_SERVICE_ROLE_KEY", "NEXT_PUBLIC_POSTHOG_KEY", "POSTHOG_KEY"]) delete process.env[k];

const {
  eventNearbyPicks, eventNearbyIntro, withNearbySurface, nearbyWindow, loadEventNearbyPicks,
  EVENT_NEARBY_SURFACE, EVENT_NEARBY_MAX, EVENT_NEARBY_MAX_MI, EVENT_NEARBY_HEADING,
} = await import(REPO + "lib/eventNearbyPicks.js");
const { christmasBrowseListings, withChristmasTourListings } = await import(REPO + "lib/christmasBrowse.js");
const { christmasTourListings } = await import(REPO + "lib/christmasTours.js");
const { christmasTicketsModel } = await import(REPO + "lib/christmasTickets.js");
const { CHRISTMAS_TICKET_DEAL_IDS } = await import(REPO + "lib/christmasPool.js");

const TODAY = "2026-12-11";
const tours = await christmasTourListings({ env: {} });
const listings = withChristmasTourListings(christmasBrowseListings([], TODAY), tours);
const dealsById = new Map(CHRISTMAS_TICKET_DEAL_IDS.map((id) => [id, { id, active: true, link_ok: true }]));
ok(listings.length > 100 && tours.length >= 4, "fixture: the repo's Christmas listings (" + listings.length + ") and the tour snapshot (" + tours.length + ")");

const GO = /^\/api\/[a-z0-9/_-]+\/go\?/i;
const surfaceOf = (href) => new URLSearchParams(String(href).split("?")[1] || "").get("surface");
const milesBetween = (a, b) => {
  const R = 3958.8, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
};

// 1. A Tampa Bay parade on Saturday, Dec 12 (downtown Tampa point).
const TAMPA = { lat: 27.9476, lng: -82.4616 };
const parade = { id: "test-tampa-parade-2026", slug: "test-tampa-parade-2026", start_date: "2026-12-12", end_date: "2026-12-12" };
const picks = eventNearbyPicks(listings, { event: parade, at: TAMPA, today: TODAY, dealsById });
ok(picks.length >= 1 && picks.length <= EVENT_NEARBY_MAX, "a Tampa Bay parade gets 1 to " + EVENT_NEARBY_MAX + " picks (" + picks.length + ")");
ok(picks.every((p) => p.cta && p.cta.kind === "affiliate" && GO.test(p.cta.href)), "every pick books through one of our own /go routes (an approved partner)");
ok(picks.every((p) => surfaceOf(p.cta.href) === EVENT_NEARBY_SURFACE), "every pick carries the event page surface, so its taps count apart from the Christmas page");
ok(picks.every((p) => !/https?:\/\//.test(p.cta.href)), "no partner URL reaches the page");
ok(picks.every((p) => Array.isArray(p.photos) && p.photos[0] && p.photos[0].src), "every pick has a real photo, never an empty photo slot");
ok(picks.every((p) => p.distMi <= EVENT_NEARBY_MAX_MI && / mi away$/.test(p.city)), "every pick is within " + EVENT_NEARBY_MAX_MI + " mi and says how far");
ok(picks.every((p, i) => i === 0 || picks[i - 1].distMi <= p.distMi), "picks are ordered by distance");
ok(picks.every((p) => !(p.price && p.price.soldOut)), "no sold out pick");
// 2026-12-12: a pick's "next" night counts from the event's first night, so a
// Saturday parade page never shows Friday's night (even from a cached copy).
const wideTampa = eventNearbyPicks(listings, { event: parade, at: TAMPA, today: TODAY, dealsById, max: 99 });
const zoo = wideTampa.find((p) => p.id === "zootampa-christmas-in-the-wild-2026");
const zooRow = christmasTicketsModel(listings.filter((c) => c.id === "zootampa-christmas-in-the-wild-2026"), TODAY, { dealsById, max: 2 }).rows[0];
ok(zooRow && /next Dec 11\b/.test(zooRow.when), "control: from today (Dec 11) the ZooTampa row says next Dec 11");
ok(zoo && /next Dec 12\b/.test(zoo.when) && !/Dec 11\b/.test(zoo.when), "the ZooTampa pick on a Dec 12 parade says next Dec 12, never Dec 11 (" + (zoo && zoo.when) + ")");
ok(wideTampa.every((p) => !/next (Nov \d+|Dec (?:[1-9]|1[01]))\b/.test(p.when || "")), "no pick names a night before the parade");
const mosi = wideTampa.find((p) => p.id === "mosi-santa-in-space-2026");
ok(!mosi || /^Sat, Dec 12\b/.test(mosi.when), "a one day pick on the parade day keeps its day name");

const shuffled = listings.slice().reverse();
const again = eventNearbyPicks(shuffled, { event: parade, at: TAMPA, today: TODAY, dealsById });
ok(JSON.stringify(again.map((p) => p.id)) === JSON.stringify(picks.map((p) => p.id)), "input order (and so any partner order) never changes the picks");
ok(picks.some((p) => p.id.startsWith("viator-tour-")), "the Tampa light tours compete for the picks in season");
ok(picks.filter((p) => p.id.startsWith("viator-tour-")).length <= 2 && picks.some((p) => !p.id.startsWith("viator-tour-")), "at most two tours while a dated ticket is nearby (variety)");

// A far ticket never jumps ahead of tours that start in town (St. Augustine:
// the only dated partner ticket is about 37 mi away).
const STAUG = { lat: 29.8921, lng: -81.3110 };
const staug = eventNearbyPicks(listings, { event: parade, at: STAUG, today: TODAY, dealsById, max: 3 });
ok(staug.length === 3 && staug.every((p) => p.distMi < 5), "St. Augustine gets the in town light tours, not a far ticket (" + staug.map((p) => Math.round(p.distMi)).join(",") + " mi)");

// Tampa Bay: straight-line miles alone put both St. Petersburg tours on
// Palma Sola's page. A dated Tampa ticket must not fill the gap, either.
const palma = listings.find((c) => c.id === "palma-sola-winter-nights-2026");
const selby = listings.find((c) => c.id === "selby-lights-in-bloom-2026");
const pinellasTours = ["viator-tour-199944P18", "viator-tour-5597151P2"];
const bayIds = [...pinellasTours, "viator-tour-404648P4", "viator-tour-199944P7", "zootampa-christmas-in-the-wild-2026"];
const bayRows = listings.filter((c) => bayIds.includes(c.id));
const bayPicks = (at) => eventNearbyPicks(bayRows, { at, event: palma, today: TODAY, dealsById, max: 99 });
ok(palma && selby && bayRows.length === bayIds.length && bayRows.every((c) => milesBetween(palma, c) <= EVENT_NEARBY_MAX_MI),
  "control: both cities' tours and a dated Tampa ticket are within the old Palma Sola radius");
ok(!bayPicks(palma).length && !bayPicks(selby).length, "Bradenton and Sarasota exclude the across-bay tours and Tampa tickets");
const gulfport = bayPicks({ lat: 27.741, lng: -82.705 });
ok(gulfport.length === 2 && pinellasTours.every((id) => {
  const pick = gulfport.find((p) => p.id === id);
  const href = bayRows.find((c) => c.id === id)?.tourRow.cta.href;
  return pick?.cta.provider === "viator" && pick.cta.href === withNearbySurface(href);
}), "Gulfport keeps both St. Petersburg tours with their own attributed links");
const riverview = bayPicks({ lat: 27.8661, lng: -82.3265 });
ok(riverview.length === 3 && riverview.some((p) => p.id === zoo?.id) && riverview.every((p) => p.city.startsWith("Tampa ·")),
  "Riverview keeps Tampa tours and dated tickets without the Pinellas detour");
const manatee = listings.find((c) => c.id === "manatee-pac-ibf-nutcracker-2026");
// The Sarasota ballet listing folded into its wf_events page on Dec 25 (duplicate
// sweep): the browse carries it through that row, as stored that day.
const vanWezelNut = { event_id: "nutcracker-magical-christmas-ballet-sarasota-2026", slug: "nutcracker-magical-christmas-ballet-sarasota-2026", event_name: "NUTCRACKER! Magical Christmas Ballet (Sarasota)", city: "Sarasota", state: "FL", venue: "Van Wezel Performing Arts Hall", address: "777 N Tamiami Trl, Sarasota, FL 34236", start_date: "2026-12-29", end_date: "2026-12-29", start_time: "15:00:00", event_status: "scheduled", is_free: false, official_ticket_url: "https://www.vanwezel.org/events/detail/nutcracker-magical-christmas-ballet-1", official_event_url: "https://www.vanwezel.org/events/detail/nutcracker-magical-christmas-ballet-1", source_tier: 2, verification_confidence: "high", lat: 27.3427563, lng: -82.5504342 };
const withKept = withChristmasTourListings(christmasBrowseListings([vanWezelNut], TODAY), tours);
const bradenton = eventNearbyPicks(withKept, { event: manatee, at: manatee, today: TODAY, dealsById });
ok(bradenton.some((p) => p.id === vanWezelNut.event_id) && bradenton.every((p) => !bayIds.includes(p.id)),
  "Bradenton keeps the Sarasota ballet and never backfills across the bay");

// Cross-destination tickets and tours can both be inside the old 45-mile
// ring. Exercise real supplier rows at the points used by both templates.
const fromCity = (city, lat, lng, rows = listings) => eventNearbyPicks(rows, {
  at: { lat, lng }, event: { ...parade, city }, today: TODAY, dealsById, max: 99,
});
const hasPick = (rows, id) => rows.some((p) => p.id === id);
const pensacola = "ballet-pensacola-nutcracker-2026";
ok(hasPick(fromCity("Gulf Breeze", 30.368257, -87.173449), pensacola)
  && !hasPick(fromCity("Destin", 30.3902005, -86.5007835), pensacola), "Pensacola's ballet belongs on the Gulf Breeze page, not Destin's");
const jaxBeach = fromCity("Jacksonville Beach", 30.2902443, -81.3894926);
ok(hasPick(jaxBeach, "firstcoastnutcracker-jaxsymphony-2026") && !jaxBeach.some((p) => p.id.startsWith("viator-tour-")),
  "Jacksonville Beach keeps its Jacksonville ticket, without St. Augustine's tours 28 miles away");
const sanford = fromCity("Sanford", 28.8126318, -81.2652814);
ok(hasPick(sanford, "islands-adventure-grinchmas-2026") && !hasPick(fromCity("Titusville", 28.6111119, -80.8085836), "islands-adventure-grinchmas-2026"),
  "Orlando tickets can reach Sanford within the same market but not the Space Coast");
ok(hasPick(fromCity("Orlando", 28.6081452, -81.1926754), "wdw-holiday-season-2026"),
  "Orlando keeps the neighboring Bay Lake destination even 27 miles from the east side");
const zooMiami = "zoo-lights-miami-2026";
ok(hasPick(fromCity("Miami", 25.957928, -80.238866), zooMiami) && !hasPick(fromCity("Ft Lauderdale", 26.166888, -80.117058), zooMiami)
  && !hasPick(fromCity("Miami", 26.166888, -80.117058), zooMiami), "Miami retains its own zoo, but a distant point cannot pass by city label alone");
const keyWest = "viator-tour-5395P15";
ok(hasPick(fromCity("Key West", 24.5551, -81.78), keyWest) && !hasPick(fromCity("Little Torch Key", 24.6690519, -81.3873254), keyWest)
  && !hasPick(fromCity("Islamorada", 24.984352, -80.543296), zooMiami), "Keys tours stay local, and the Upper Keys do not inherit Miami's zoo");

// 2. Positive control for the partner filter: nearby organizer-only tickets exist and never become picks.
const nearbyEvents = listings.filter((c) => c.kind !== "tour" && Number.isFinite(c.lat) && milesBetween(TAMPA, c) <= EVENT_NEARBY_MAX_MI);
const nearbyRows = christmasTicketsModel(nearbyEvents, TODAY, { dealsById, max: nearbyEvents.length + 1 }).rows;
const organizerIds = new Set(nearbyRows.filter((r) => r.cta && r.cta.kind === "organizer").map((r) => r.id));
ok(organizerIds.size >= 1, "control: Tampa Bay has organizer only ticket rows nearby (" + organizerIds.size + ")");
const wide = eventNearbyPicks(listings, { event: parade, at: TAMPA, today: TODAY, dealsById, max: 99 });
ok(wide.length >= picks.length && wide.every((p) => !organizerIds.has(p.id)), "no organizer only ticket becomes a pick");

// 3. The event itself is never its own pick.
const busch = listings.find((c) => c.id === "christmastown-buschgardens-2026");
ok(!!busch, "fixture: Christmas Town at Busch Gardens is a listing");
if (busch) {
  const at = { lat: busch.lat, lng: busch.lng };
  const withSelf = eventNearbyPicks(listings, { event: { id: "someone-else" }, at, today: TODAY, dealsById, max: 99 });
  ok(withSelf.some((p) => p.id === busch.id), "control: Christmas Town is a pick for a neighbour");
  const own = eventNearbyPicks(listings, { event: { id: busch.id, slug: busch.slug, start_date: busch.start_date, end_date: busch.end_date }, at, today: TODAY, dealsById, max: 99 });
  ok(!own.some((p) => p.id === busch.id), "Christmas Town is never a pick on its own page");
}

// 4. Negative controls.
ok(eventNearbyPicks(listings, { event: parade, at: null, today: TODAY, dealsById }).length === 0, "no map point, no picks");
ok(eventNearbyPicks(listings, { event: { start_date: "2026-12-01", end_date: "2026-12-05" }, at: TAMPA, today: TODAY, dealsById }).length === 0, "an event that is over gets no picks");
ok(nearbyWindow({ start_date: "2026-12-01", end_date: "2026-12-05" }, TODAY) === null, "an event that is over has no window");
const feb = eventNearbyPicks(listings, { event: { start_date: "2027-02-06", end_date: "2027-02-06" }, at: TAMPA, today: TODAY, dealsById });
ok(feb.length === 0, "a February event gets no Christmas picks and no out of season tours (" + feb.length + ")");
const TALLAHASSEE = { lat: 30.4383, lng: -84.2807 }; // far from every partner listing
ok(eventNearbyPicks(listings, { event: parade, at: TALLAHASSEE, today: TODAY, dealsById }).length === 0, "a point far from every partner listing gets no picks (no section)");
ok(eventNearbyPicks(listings, { event: parade, at: TAMPA, today: TODAY, dealsById: new Map() }).every((p) => !String(p.cta.provider || "").includes("undercover")), "a retired Undercover Tourist deal never becomes a pick");

// 5. Only our own /go routes.
ok(withNearbySurface("https://www.viator.com/tours/x") === null, "a partner URL is refused");
ok(withNearbySurface("https://example.com/api/commerce/go?x=1") === null, "an absolute URL is refused");
const rewritten = withNearbySurface("/api/commerce/go?provider=viator&offer=64386P4&surface=christmas_tours&page=christmas-in-florida");
ok(rewritten && surfaceOf(rewritten) === EVENT_NEARBY_SURFACE && /page=event-nearby/.test(rewritten) && /offer=64386P4/.test(rewritten), "our /go route keeps its offer and gets the event page surface and page tag");

// 6. Free events.
const freeIntro = eventNearbyIntro({ name: "Tampa Boat Parade", isFree: true });
ok(/Tampa Boat Parade is free to attend/.test(freeIntro) && /separate ticketed things/.test(freeIntro) && /ticket partners/.test(freeIntro), "a free event says it is free and the picks are separate partner picks");
ok(!/free/i.test(eventNearbyIntro({ name: "A show", isFree: false })), "a paid event's intro never says free");
ok(EVENT_NEARBY_HEADING === "Things to book nearby", "the section heading");

// 7. A failed read never fails the page.
const thrown = await loadEventNearbyPicks(parade, TAMPA, TODAY, { now: 1, browse: async () => { throw new Error("down"); }, readDeals: async () => ({ ok: true, deals: dealsById }) });
ok(Array.isArray(thrown) && thrown.length === 0, "a failed listings read gives no picks");
const badDeals = await loadEventNearbyPicks(parade, TAMPA, TODAY, { now: 1 + 61_000, browse: async () => ({ listings }), readDeals: async () => ({ ok: false, deals: new Map() }) });
ok(badDeals.length === 0, "a failed deals read gives no picks");
const good = await loadEventNearbyPicks(parade, TAMPA, TODAY, { now: 1 + 122_000, browse: async () => ({ listings }), readDeals: async () => ({ ok: true, deals: dealsById }) });
ok(good.length === picks.length, "a good read after a failure is used once the short retry wait passes (" + good.length + ")");

// 8. Wiring on disk.
const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
for (const file of ["app/florida-events/[slug]/page.js", "app/events/[city]/[slug]/page.js"]) {
  const src = strip(readFileSync(REPO + file, "utf8"));
  ok(/await loadEventNearbyPicks\(/.test(src), file + " loads the nearby picks");
  ok(/await loadEventNearbyPicks\(\{[^}]*\bcity:\s*e\.city\b/.test(src), file + " passes the event city for the same-city distance check");
  ok(/<EventNearbyPicks[\s/>]/.test(src) || /nearbyPicksSection\(/.test(src), file + " renders the section");
}
const fl = strip(readFileSync(REPO + "app/florida-events/[slug]/page.js", "utf8"));
ok((fl.match(/<EventNearbyPicks[\s/>]/g) || []).length === 1 && (fl.match(/nearbyPicksSection\("/g) || []).length === 2, "the florida event page draws the section once, top or after Where");
const comp = strip(readFileSync(REPO + "app/components/EventNearbyPicks.js", "utf8"));
ok(/<TicketCard[\s/>]/.test(comp) && /from "\.\/ChristmasTicketCard\.js"/.test(comp), "the section draws the Christmas page's one TicketCard");

// Render the section server side with the picks (smoke: no throw, one card per pick, the free line).
try {
  const { loadComponent } = await import(REPO + "scripts/lib/jsxLoad.mjs");
  const { default: EventNearbyPicks } = await loadComponent(REPO + "app/components/EventNearbyPicks.js", REPO);
  const html = renderToStaticMarkup(createElement(EventNearbyPicks, { picks, eventName: "Tampa Boat Parade", isFree: true }));
  ok((html.match(/class="xm-card"/g) || []).length === picks.length, "one card per pick in the rendered section");
  ok(/Things to book nearby/.test(html) && /is free to attend/.test(html), "rendered heading and free line");
  ok(!/data-event-tile/.test(html) && (html.match(/data-photo-strip/g) || []).length === picks.length, "every rendered card has a photo strip, no placeholder tile");
  ok(renderToStaticMarkup(createElement(EventNearbyPicks, { picks: [] })) === "", "no picks renders nothing");
  // LCP: on an ended page the first card is on screen, so that page loads photo 1 eagerly.
  // Lower placements keep the defaults so they never compete with the page's own hero photo.
  const eagerCount = (h) => (h.match(/loading="eager"/g) || []).length;
  const endedHtml = renderToStaticMarkup(createElement(EventNearbyPicks, { picks, eventName: "Tampa Boat Parade", placement: "ended_top" }));
  // Owner 2026-12-29: the red Christmas art is for Christmas pages only, so no event page asks for the file, and
  // outside a Christmas section every red rule is scoped away.
  const { XM_CARD_CSS, XM_CHRISTMAS_SCOPE } = await loadComponent(REPO + "app/components/ChristmasTicketCard.js", REPO);
  const redRx = /#5A0712|card-bg-(?:640|1100)|232,180,138|#4A0610/i;
  const loose = (css) => css.replace(/@media\([^{]*\)\{/g, "").split("}").filter((r) => redRx.test(r) && !r.trim().startsWith(XM_CHRISTMAS_SCOPE));
  ok(loose(".xm-card{background:#5A0712}").length === 1, "control: an unscoped red card rule is caught");
  ok(redRx.test(XM_CARD_CSS) && loose(XM_CARD_CSS).length === 0, "the red Christmas skin only paints inside " + XM_CHRISTMAS_SCOPE + ": " + loose(XM_CARD_CSS).join(" | ").slice(0, 200));
  ok(!/rel="preload"/.test(endedHtml), "ended page: no background image to preload");
  // Review 2026-12-29: the check above knew four reds and trusted the scope constant. Any dark red, in any selector of a
  // comma list, and the scope must be classes real pages draw.
  const darkRed = (r) => [...(r.match(/(?:background|border)[a-z-]*:[^;}]*/g) || []).join(";").matchAll(/#([0-9a-f]{6})\b/gi)].some(([, h]) => { const [a, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16)); return a >= 56 && a < 200 && g < a * 0.35 && b < a * 0.5; });
  const unscopedRed = (css) => css.replace(/@media\([^{]*\)\{/g, "").split("}").filter((r) => darkRed(r) && r.slice(0, r.indexOf("{")).replaceAll(XM_CHRISTMAS_SCOPE, "%S").split(",").some((q) => !q.trim().startsWith("%S")));
  ok(unscopedRed(XM_CARD_CSS).length === 0, "no dark red of any shade outside the Christmas pages: " + unscopedRed(XM_CARD_CSS).join(" | ").slice(0, 200));
  ok(unscopedRed(".xm-card{background:#7A0A18}").length === 1 && unscopedRed(XM_CHRISTMAS_SCOPE + " .xm-event,.xm-card{background:#5A0712}").length === 1 && unscopedRed(XM_CHRISTMAS_SCOPE + " .xm-card{background:#5A0712}").length === 0, "control: another red, or an unscoped second selector, is caught");
  ok(XM_CHRISTMAS_SCOPE === ":is(.xm-page,.it-xmas)" && /className="xm-page"/.test(readFileSync(REPO + "app/components/ChristmasTickets.js", "utf8")) && /className=\{festive \? "it-xmas" : "it-stillon"\}/.test(readFileSync(REPO + "app/preview/insider-tips/InsiderTipsClient.js", "utf8")), "the Christmas hub and the home Christmas row really carry the classes the red is scoped to");
  ok(!redRx.test(readFileSync(REPO + "app/components/EventTonightNearby.js", "utf8")), "More near here wears no Christmas skin");
  ok(eagerCount(endedHtml) === 1 && /loading="eager"[^>]*fetchpriority="high"|fetchpriority="high"[^>]*loading="eager"/i.test(endedHtml), "ended page: only the first card's first photo loads eagerly at high priority");
  ok(eagerCount(html) === 0, "control: the normal (lower) placement keeps every card photo lazy");
} catch (err) {
  ok(false, "the section renders: " + (err && err.message));
}

// Offer visibility measures seen buttons on the same page, never the number
// of anchors rendered or all visitors to a free parade.
{
  const { JSDOM } = await import("jsdom");
  const { watchEventOffers } = await import(REPO + "lib/eventOfferExposure.js");
  const dom = new JSDOM(`<div data-event-quick-action>
     <a data-event-primary-ticket="organizer" href="https://venue.example"><span>Tickets</span></a>
     <a id="directions" href="#directions">Directions</a></div>
     <section data-event-nearby-picks><a class="xm-buy" rel="sponsored" href="/api/commerce/go?offer=7">Nearby</a>
     <a href="#story">Story</a></section>`, { pretendToBeVisual: true });
  const doc = dom.window.document;
  const [ticket, directions, nearby] = doc.querySelectorAll("a");
  const targets = new Set();
  let notify;
  class Observer {
    constructor(callback) { notify = callback; }
    observe(el) { targets.add(el); }
    unobserve(el) { targets.delete(el); }
    disconnect() { targets.clear(); }
  }
  let permitted = true;
  const events = [];
  const config = { doc, Observer, admission: "free", permitted: () => permitted,
    capture: (name, props) => events.push({name, ...props}) };
  const view = (target, intersectionRatio) => notify([{target, intersectionRatio, isIntersecting:true}]);
  const tap = el => el.dispatchEvent(new dom.window.Event("click", {bubbles:true}));
  const stop = watchEventOffers(config);
  ok(targets.size === 2 && !targets.has(directions), "only main and nearby offers observed");
  tap(ticket); view(ticket, 0.49); tap(ticket);
  ok(events.length === 0, "an unseen or barely visible offer earns no tap");
  view(ticket, 0.5); view(ticket, 0.9); tap(ticket.firstChild); tap(ticket);
  ok(events.length === 2 && events[0].name === "event_offer_seen" && events[1].name === "event_offer_tapped" &&
      events.every(e => e.offer_role === "event" && e.admission === "free" && e.seller_type === "organizer"), "one observed impression and first later tap per offer");
  permitted = false; view(nearby, 1); tap(nearby);
  ok(events.length === 2, "opted out visits do not count");
  permitted = true; view(nearby, 1); permitted = false; tap(nearby);
  ok(events.length === 3 && events[2].offer_role === "nearby" && events[2].seller_type === "partner", "nearby offer is separate, consent rechecked on tap");
  stop(); permitted = true; tap(nearby);
  ok(events.length === 3 && !targets.size, "no leaks on unmount");
  const stopPaid = watchEventOffers({...config, admission:"paid"});
  view(nearby,1); tap(nearby); stopPaid();
  ok(events.length === 5 && events[4].admission === "paid" && events[4].offer_role === "nearby", "paid pages keep nearby taps separate too");
  ok(events.every(e => Object.keys(e).length === 4) && nearby.getAttribute("href") === "/api/commerce/go?offer=7", "no raw links or identifiers recorded and no rewriting");
  ok(!watchEventOffers({...config, Observer:null}), "no observer never fabricates views");
  ok(/<EventOfferExposure\b/.test(fl) && /data-event-primary-ticket=/.test(fl), "event pages enable measured offer exposure");
  dom.window.close();
}

if (fail.length) {
  console.error("test-event-nearby-picks: FAIL\n  - " + fail.join("\n  - "));
  process.exit(1);
}
console.log("test-event-nearby-picks: OK (" + pass + " checks; Tampa parade picks: " + picks.map((p) => p.name + " " + Math.round(p.distMi) + "mi").join(", ") + ")");
