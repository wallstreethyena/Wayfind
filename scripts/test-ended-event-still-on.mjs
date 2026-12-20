#!/usr/bin/env node
/**
 * test-ended-event-still-on — "Still happening near you" on every ended,
 * called off and sold out event page (owner rule 2026-12-16, global).
 *
 * Kris Kringle Village (Bonita Springs, Dec 12 and 13) was Wayfind's top
 * Google page the week after it closed, and every visitor met "This event has
 * ended" with nothing to do or book. The rule: the page keeps its URL, says
 * plainly that the event is over with its dates, and leads with live options
 * near it, each with a real photo, its own dates and its own ticket button
 * (approved partner first, else the official page), never a sold out one.
 *
 * Locks, by CALLING lib/eventNearbyPicks.js on the repo's own Christmas
 * listings and RENDERING the real EndedEvent component:
 *   1. the Kris Kringle Village ended page (Dec 16) gets at least 3 options,
 *      each with a photo, dates, a ticket or event page way in, within the mile
 *      limit, ordered by distance only, never the event itself;
 *   2. positive control for "best paying partner first": with a partner deal
 *      live, a listing's button is our /go route with this section's surface;
 *      with every deal off the same listing falls back to the official page;
 *   3. database events: a good row appears (photo, dates, its own ticket
 *      button, its event page); sold out, called off, past, far, photo-less,
 *      unservable photo and the event itself never do;
 *   4. negative controls: no point, a bad day, and a town far from everything
 *      give no options;
 *   5. an event with no pin is measured from its town's centre;
 *   6. EndedEvent renders the section above the organizer buttons, with the
 *      heading, the ended note and its dates; no options means no section;
 *   7. wiring: page.js loads the options for every ended page and the sold out
 *      page uses the same heading; CLAUDE.md carries the rule.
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
  endedEventStillOn, stillOnDatabaseEvents, endedEventPoint, endedWindow, endedStillOnIntro, loadEndedEventStillOn, unprovenVenuePhoto,
  EVENT_ENDED_SURFACE, EVENT_ENDED_HEADING, EVENT_ENDED_MAX, EVENT_NEARBY_MAX_MI,
} = await import(REPO + "lib/eventNearbyPicks.js");
const { christmasBrowseListings, withChristmasTourListings } = await import(REPO + "lib/christmasBrowse.js");
const { christmasTourListings } = await import(REPO + "lib/christmasTours.js");
const { christmasEndedResearchPageRow } = await import(REPO + "lib/christmasEventPage.js");
const { CHRISTMAS_TICKET_DEAL_IDS } = await import(REPO + "lib/christmasPool.js");

const TODAY = "2026-12-16";
const tours = await christmasTourListings({ env: {} });
const listings = withChristmasTourListings(christmasBrowseListings([], TODAY), tours);
const liveDeals = new Map(CHRISTMAS_TICKET_DEAL_IDS.map((id) => [id, { id, active: true, link_ok: true }]));
ok(listings.length > 100, "fixture: the repo's Christmas listings (" + listings.length + ")");

const GO = /^\/api\/[a-z0-9/_-]+\/go\?/i;
const surfaceOf = (href) => new URLSearchParams(String(href).split("?")[1] || "").get("surface");
const milesBetween = (a, b) => {
  const R = 3958.8, rad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * rad, dLng = (b.lng - a.lng) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
};
const wayIn = (p) => (p.cta && p.cta.kind === "affiliate" && GO.test(p.cta.href) && surfaceOf(p.cta.href) === EVENT_ENDED_SURFACE)
  || (p.cta && p.cta.kind === "organizer" && /^https:\/\//.test(p.cta.href))
  || (!p.cta && /^\/florida-events\/[a-z0-9-]+$/.test(String(p.eventHref || "")));

// 1. Kris Kringle Village, the page that started the rule.
const kk = christmasEndedResearchPageRow("bonita-kris-kringle-village-2026", TODAY);
ok(kk && kk.event_status === "completed", "fixture: Kris Kringle Village serves its ended page on " + TODAY);
const kkAt = endedEventPoint(kk);
const kkEvent = { city: kk.city, id: kk.event_id, event_id: kk.event_id, slug: kk.slug, christmas_research_id: kk.christmas_research_id };
const kkOpts = endedEventStillOn({ listings, dealsById: liveDeals, rows: [], event: kkEvent, at: kkAt, today: TODAY });
ok(kkOpts.length >= 3 && kkOpts.length <= EVENT_ENDED_MAX, "Kris Kringle Village gets 3 to " + EVENT_ENDED_MAX + " live options (" + kkOpts.length + ")");
for (const p of kkOpts) {
  ok(p.photos && p.photos[0] && p.photos[0].src, p.name + ": a real photo, never a blank box");
  ok(String(p.when || "").length > 0, p.name + ": shows its own dates");
  ok(wayIn(p), p.name + ": a partner /go route, the official https page or its Wayfind page");
  ok(p.distMi <= EVENT_NEARBY_MAX_MI, p.name + ": within " + EVENT_NEARBY_MAX_MI + " mi (" + p.distMi + ")");
  ok(!(p.price && p.price.soldOut), p.name + ": never sold out");
  ok(p.slug !== kk.slug && p.id !== kk.event_id && p.id !== kk.christmas_research_id, p.name + ": not the ended event itself");
}
ok(kkOpts.every((p, i) => i === 0 || kkOpts[i - 1].distMi <= p.distMi), "options are ordered by distance only");
const shuffled = endedEventStillOn({ listings: [...listings].reverse(), dealsById: liveDeals, rows: [], event: kkEvent, at: kkAt, today: TODAY });
ok(JSON.stringify(shuffled.map((p) => p.id)) === JSON.stringify(kkOpts.map((p) => p.id)), "input order changes nothing (never ranked by partner)");

// 1a. Orlando Phil Messiah (2026-12-16): its Thursday Kissimmee night sold out,
// so the listing is the Orlando night only. On Dec 17 the page has ended and
// leads with live options near Orlando, never a ticket button for that night.
const mes = christmasEndedResearchPageRow("orlando-phil-messiah-2026", "2026-12-17");
ok(mes && mes.event_status === "completed" && !christmasEndedResearchPageRow("orlando-phil-messiah-2026", TODAY), "Messiah: on sale on Dec 16, ended on Dec 17 (the Kissimmee night is sold out)");
const mesOpts = mes ? endedEventStillOn({ listings: withChristmasTourListings(christmasBrowseListings([], "2026-12-17"), tours), dealsById: liveDeals, rows: [], event: { city: mes.city, id: mes.event_id, slug: mes.slug, christmas_research_id: mes.christmas_research_id }, at: endedEventPoint(mes), today: "2026-12-17" }) : [];
ok(mesOpts.length >= 3, "Messiah's ended page leads with at least 3 live options near Orlando (" + mesOpts.length + ")");

// 1b. A bare venue proxy photo is never trusted (live 2026-12-16: the Fever
// Candlelight options drew "photo unavailable" on this page). The same option
// with only a proxy photo is skipped; with a real photo after it, the proxy is
// dropped and the real photo leads.
const PROXY = "/api/photo?ref=places%2FChIJs6DLqKsV24gRjzsJPUKBAfQ%2Fphotos%2Fwfplacediscovery&w=800";
ok(unprovenVenuePhoto(PROXY) && unprovenVenuePhoto("/api/photo?place=ChIJs6DLqKsV24gRjzsJPUKBAfQ&w=640"), "a bare venue proxy photo is unproven");
ok(!unprovenVenuePhoto(PROXY + "&s=event") && !unprovenVenuePhoto("/place-photos/a.jpg") && !unprovenVenuePhoto("https://example.org/a.jpg"), "a credited proxy, a hosted photo and an https photo are not");
const firstId = kkOpts[0] && kkOpts[0].id;
const proxyOnly = listings.map((c) => c.id === firstId ? { ...c, image: PROXY, photos: [{ src: PROXY, alt: "x" }] } : c);
const noProxy = endedEventStillOn({ listings: proxyOnly, dealsById: liveDeals, rows: [], event: kkEvent, at: kkAt, today: TODAY });
ok(firstId && !noProxy.some((p) => p.id === firstId), "an option whose only photo is a venue proxy is skipped (never a blank photo box)");
ok(noProxy.every((p) => p.photos.every((ph) => !unprovenVenuePhoto(ph.src))), "no ended page option carries a venue proxy photo");
const real = (listings.find((c) => c.id === firstId) || {}).photos || [];
const proxyFirst = listings.map((c) => c.id === firstId ? { ...c, photos: [{ src: PROXY, alt: "x" }, ...real] } : c);
const kept = endedEventStillOn({ listings: proxyFirst, dealsById: liveDeals, rows: [], event: kkEvent, at: kkAt, today: TODAY }).find((p) => p.id === firstId);
ok(kept && kept.photos[0].src === (real[0] && real[0].src), "a proxy ahead of a real photo is dropped and the real photo leads");

// 2. Partner first, official page otherwise. Tampa on Dec 16 has both kinds
// near it: the partner rows book through our /go route with this section's
// surface, the rest go to the organizer's own https ticket page, and an
// organizer page never appears in live "Things to book nearby" (partner only).
const TPA = { lat: 27.9476, lng: -82.4616 };
const tpa = endedEventStillOn({ listings, dealsById: liveDeals, rows: [], event: { city: "Tampa", id: "probe-ended-event" }, at: TPA, today: TODAY, max: 40 });
const partner = tpa.filter((p) => p.cta && p.cta.kind === "affiliate");
const official = tpa.filter((p) => p.cta && p.cta.kind === "organizer");
ok(partner.length >= 1 && partner.every((p) => GO.test(p.cta.href) && surfaceOf(p.cta.href) === EVENT_ENDED_SURFACE), "partner options book through our /go route with the ended page's surface (" + partner.length + ")");
ok(official.length >= 1 && official.every((p) => /^https:\/\//.test(p.cta.href) && !GO.test(p.cta.href)), "options no partner sells go to the official https ticket page (" + official.length + ")");
const { eventNearbyPicks } = await import(REPO + "lib/eventNearbyPicks.js");
const live = eventNearbyPicks(listings, { event: { city: "Tampa", id: "probe", start_date: TODAY, end_date: TODAY }, at: TPA, today: TODAY, dealsById: liveDeals, max: 40 });
ok(live.length >= 1 && live.every((p) => p.cta && p.cta.kind === "affiliate"), "control: the live page's partner shelf still holds partner picks only");

// 3. Database events.
const AT = { lat: 27.3364, lng: -82.5307 }; // Sarasota
const base = { event_status: "scheduled", city: "Sarasota", state: "FL", lat: 27.34, lng: -82.53, start_date: "2026-12-18", end_date: "2026-12-19", hero_image: "/place-photos/x/one.jpg", category: "music", official_event_url: "https://example.org/show", official_ticket_url: "https://example.org/tickets" };
const rows = [
  { ...base, slug: "good-show-2026", event_id: "good-show-2026", event_name: "Good Show" },
  { ...base, slug: "sold-show-2026", event_id: "sold-show-2026", event_name: "Sold Show", event_status: "sold_out" },
  { ...base, slug: "ts-sold-2026", event_id: "ts-sold-2026", event_name: "Ticket Sold", ticket_status: "sold_out" },
  { ...base, slug: "off-show-2026", event_id: "off-show-2026", event_name: "Off Show", event_status: "cancelled" },
  { ...base, slug: "past-show-2026", event_id: "past-show-2026", event_name: "Past Show", start_date: "2026-12-01", end_date: "2026-12-02" },
  { ...base, slug: "late-show-2027", event_id: "late-show-2027", event_name: "Late Show", start_date: "2027-02-01", end_date: "2027-02-01" },
  { ...base, slug: "far-show-2026", event_id: "far-show-2026", event_name: "Far Show", lat: 30.33, lng: -81.66 },
  { ...base, slug: "nophoto-show-2026", event_id: "nophoto-show-2026", event_name: "No Photo", hero_image: "" },
  { ...base, slug: "bad-photo-2026", event_id: "bad-photo-2026", event_name: "Bad Photo", hero_image: "javascript:alert(1)" },
  // Live 2026-12-16: a venue proxy request drew "photo unavailable" on the Kris Kringle Village page.
  { ...base, slug: "proxy-photo-2026", event_id: "proxy-photo-2026", event_name: "Proxy Photo", hero_image: "/api/photo?ref=places%2FChIJocBMRq9r24gR8FeYXS2uNvk%2Fphotos%2Fwfplacediscovery&w=800" },
  { ...base, slug: "the-ended-one", event_id: "the-ended-one", event_name: "The Ended One" },
];
const db = stillOnDatabaseEvents(rows, { event: { id: "the-ended-one", slug: "the-ended-one" }, at: AT, today: TODAY });
ok(db.length === 1 && db[0].slug === "good-show-2026", "only the good database row appears (" + db.map((p) => p.slug).join(", ") + ")");
const good = db[0] || {};
ok(good.eventHref === "/florida-events/good-show-2026", "the database option links its Wayfind event page");
ok(good.cta && good.cta.href === "https://example.org/tickets", "the database option carries its own ticket button (official page when no partner)");
ok(good.photos && good.photos[0] && good.photos[0].src === "/place-photos/x/one.jpg", "the database option shows its stored photo");
ok(/Dec 18/.test(good.when || ""), "the database option shows its own dates (" + good.when + ")");
const merged = endedEventStillOn({ listings: [], rows, event: { id: "the-ended-one", slug: "the-ended-one" }, at: AT, today: TODAY });
ok(merged.length === 1, "merged with no Christmas listings, the good database row still shows");
// Live 2026-12-16 on the Barker page: one show from two sources, the second
// name carrying "(Westcoast Black Theatre Troupe)", drew two cards.
const twin = [
  { ...base, slug: "motown-a-2026", event_id: "motown-a-2026", event_name: "A Motown Christmas", category: "theater" },
  { ...base, slug: "motown-b-2026", event_id: "motown-b-2026", event_name: "A Motown Christmas (Westcoast Black Theatre Troupe)", category: "market" },
];
const twinOut = endedEventStillOn({ listings: [], rows: twin, event: { id: "x" }, at: AT, today: TODAY });
ok(twinOut.length === 1 && twinOut[0].slug === "motown-a-2026", "one show listed twice (a trailing \"(...)\" on one name) shows once (" + twinOut.map((p) => p.slug).join(", ") + ")");
const tour = [
  { ...base, slug: "snc-srq-2026", event_id: "snc-srq-2026", event_name: "Straight No Chaser (Sarasota)" },
  { ...base, slug: "snc-brd-2026", event_id: "snc-brd-2026", event_name: "Straight No Chaser (Bradenton)", city: "Bradenton", lat: 27.4989, lng: -82.5748 },
];
ok(endedEventStillOn({ listings: [], rows: tour, event: { id: "x" }, at: AT, today: TODAY }).length === 2, "control: one tour in two towns stays two options");

// 4. Negative controls.
ok(endedEventStillOn({ listings, rows, event: kkEvent, at: null, today: TODAY }).length === 0, "no point: no options");
ok(endedEventStillOn({ listings, rows, event: kkEvent, at: kkAt, today: "12/16/2026" }).length === 0, "an unreadable day: no options");
ok(endedWindow("2026-12-16").to === "2026-12-30", "the window is today through two weeks out");
ok(endedEventStillOn({ listings, dealsById: liveDeals, rows, event: kkEvent, at: { lat: 24.55, lng: -81.78 }, today: "2026-02-10" }).length === 0, "a far town in February: no options");
ok((await loadEndedEventStillOn(kkEvent, kkAt, TODAY, { browse: async () => { throw new Error("down"); }, readDeals: async () => { throw new Error("down"); }, rows: [] })).length === 0, "a failed read gives no section, never a throw");

// 5. Town centre fallback.
const centre = endedEventPoint({ city: "Bonita Springs", state: "FL" });
ok(centre && Number.isFinite(centre.lat) && milesBetween(centre, kkAt) < 10, "an event with no pin is measured from its town's centre");
ok(endedEventPoint({}) === null, "no pin and no town: no point");
ok(/has ended\. These are on near Bonita Springs in the next two weeks/.test(endedStillOnIntro({ name: "Kris Kringle Village", city: "Bonita Springs" })), "the intro says it ended and what the options are");
ok(/is sold out\. These are on near Tampa, each/.test(endedStillOnIntro({ name: "X", city: "Tampa", word: "Sold out" })), "the sold out intro does not promise a two week window");

// 6. Render the real EndedEvent.
const { loadComponent } = await import(REPO + "scripts/lib/jsxLoad.mjs");
const { default: EndedEvent } = await loadComponent(REPO + "app/florida-events/[slug]/EndedEvent.js", REPO);
const html = renderToStaticMarkup(createElement(EndedEvent, { e: kk, upcoming: [], stillOn: kkOpts }));
ok(html.includes(EVENT_ENDED_HEADING), "the ended page shows the heading " + EVENT_ENDED_HEADING);
ok(/data-still-happening="\d+"/.test(html), "the ended page carries the still happening section");
ok(html.includes("This event has ended"), "the ended page still says plainly that the event ended");
ok(/ran Dec 12/.test(html) || /ran Sat, Dec 12/.test(html) || /Dec 12/.test(html), "the ended page keeps the event's own dates");
const sectionAt = html.indexOf("data-still-happening");
const organizerAt = html.indexOf("Organizer&#x27;s site") >= 0 ? html.indexOf("Organizer&#x27;s site") : html.indexOf("Upcoming Florida events");
ok(sectionAt > 0 && organizerAt > sectionAt, "the options sit above the organizer and calendar buttons (top of the page)");
ok(kkOpts.every((p) => html.includes("np-" + p.id)), "every option renders as a card");
const empty = renderToStaticMarkup(createElement(EndedEvent, { e: kk, upcoming: [], stillOn: [] }));
ok(!empty.includes("data-still-happening") && empty.includes("This event has ended"), "no options: no section, the ended page still renders");

// 7. Wiring and the written rule.
const page = readFileSync(REPO + "app/florida-events/[slug]/page.js", "utf8");
ok(/loadEndedEventStillOn\(/.test(page) && /stillOn=\{stillOn\}/.test(page), "page.js loads the options for every ended page and hands them in");
ok(/soldOut \? \{ heading: EVENT_ENDED_HEADING/.test(page), "a sold out page's picks use the same heading");
ok(/mapPoint && soldOut\s*\?\s*await loadEndedEventStillOn\(/.test(page) && /surface: EVENT_ENDED_SURFACE/.test(page), "a sold out page loads the ended page's options (official pages too), with that surface");
const rules = readFileSync(REPO + "CLAUDE.md", "utf8");
ok(/Still happening near you/.test(rules) && /test-ended-event-still-on/.test(rules), "CLAUDE.md carries the rule and names this guard");

if (fail.length) {
  console.error("test-ended-event-still-on: FAIL\n  - " + fail.join("\n  - "));
  process.exit(1);
}
console.log("test-ended-event-still-on: OK (" + pass + " checks; Kris Kringle Village shows " + kkOpts.length + " live options)");
