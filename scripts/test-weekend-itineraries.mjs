#!/usr/bin/env node
// Locks the Florida weekend itineraries (lib/weekendItineraries.js,
// lib/weekendItineraryRead.js, /florida/weekend and /florida/weekend/<slug>).
// Owner 2026-12-04: new pages at permanent, year-free addresses, built ahead of
// the search peak, real data only (dates and prices from the live event row),
// options not orders, premium. Asserts on the functions' output, with positive
// and negative controls.
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import {
  WEEKEND_HUB_PATH, WEEKEND_ITINERARIES, demandSummary, fillTokens, longDates, suggestedWeekend, tokenParts,
  weekendForSeries, weekendItinerary, weekendLabel, weekendPath, weekendSeriesIds,
} from "../lib/weekendItineraries.js";
import { selectDinnerPicks, weekendTourCard, weekendEventCard, weekendPhotoCredit, weekendEventPhoto } from "../lib/weekendItineraryRead.js";
import { weekendHero, weekendPhotoUsesLane, WEEKEND_CONTENT_UPDATED } from "../lib/weekendItineraries.js";

let n = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); n++; };
const eq = (a, b, msg) => { assert.deepEqual(a, b, msg); n++; };

// ---- data shape ----
const slugs = WEEKEND_ITINERARIES.map((it) => it.slug);
ok(slugs.length >= 6, "at least six itineraries");
eq(new Set(slugs).size, slugs.length, "slugs are unique");
const TOKEN_RX = /\{(name|dates|venue|weekend)(?::([a-z]+))?\}/g;
const DASH_RX = /[‒-―−]|\s-\s/;
// A date or year written into copy would go stale next season: dates come from the row.
const DATE_RX = /\b20\d\d\b|\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Sept|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2}\b/;
for (const it of WEEKEND_ITINERARIES) {
  ok(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(it.slug), `${it.slug}: slug is lowercase words`);
  ok(!/20\d\d/.test(it.slug), `${it.slug}: address is year free`);
  ok(weekendPath(it.slug) === `${WEEKEND_HUB_PATH}/${it.slug}`, `${it.slug}: path`);
  ok(it.metaTitle.length <= 62 && /\| Wayfind$/.test(it.metaTitle), `${it.slug}: meta title fits (${it.metaTitle.length})`);
  ok(it.description.length >= 90 && it.description.length <= 165, `${it.slug}: description length (${it.description.length})`);
  const keys = Object.keys(it.events);
  ok(keys.length >= 1, `${it.slug}: names at least one event series`);
  ok(it.anchor.length >= 1 && it.anchor.every((k) => keys.includes(k)), `${it.slug}: anchors are its own events`);
  ok(keys.includes(it.hero), `${it.slug}: hero is one of its events`);
  ok(it.picks.length >= 1 && it.picks.every((k) => keys.includes(k)), `${it.slug}: picks are its own events`);
  ok(it.days.map((d) => d.label).join() === "Friday,Saturday,Sunday", `${it.slug}: a Friday to Sunday plan`);
  ok(it.stay && Number.isFinite(it.stay.lat) && Number.isFinite(it.stay.lng), `${it.slug}: Stay nearby anchor`);
  ok(it.dinner.length >= 1 && it.dinner.every((d) => Number.isFinite(d.lat) && Number.isFinite(d.lng) && d.radiusMi > 0 && d.radiusMi <= 8), `${it.slug}: dinner anchors`);
  ok(Array.isArray(it.demand.avg) && it.demand.avg.length === 12 && it.demand.avg.every((v) => Number.isInteger(v) && v >= 0), `${it.slug}: 12 month demand curve`);
  ok(it.faq.length >= 3, `${it.slug}: at least three FAQ answers`);
  const copy = [it.title, it.h1, it.lede, it.description, ...it.days.flatMap((d) => d.items.map((x) => x.text)), ...it.faq.flatMap((f) => [f.q, f.a])];
  for (const text of copy) {
    ok(!DASH_RX.test(text), `${it.slug}: no dashes in copy: ${text}`);
    ok(!DATE_RX.test(text.replace(TOKEN_RX, "")), `${it.slug}: no written dates in copy: ${text}`);
    for (const m of text.matchAll(TOKEN_RX)) if (m[2]) ok(keys.includes(m[2]), `${it.slug}: token ${m[0]} names its own event`);
  }
  for (const d of it.days) for (const x of d.items) {
    if (x.needs) ok(keys.includes(x.needs), `${it.slug}: needs ${x.needs} is its own event`);
    for (const m of x.text.matchAll(TOKEN_RX)) if (m[2]) ok(x.needs === m[2], `${it.slug}: "${x.text}" declares needs for ${m[2]}`);
  }
  for (const f of it.faq) for (const m of f.a.matchAll(TOKEN_RX)) if (m[2]) ok((f.needs || []).includes(m[2]), `${it.slug}: FAQ "${f.q}" declares needs ${m[2]}`);
  for (const t of it.tips) ok(keys.includes(t.from) && ["parking_tip", "insider_tip"].includes(t.field), `${it.slug}: tip reads a known field`);
  for (const r of it.related) ok(/^\/[a-z0-9/-]*$/.test(r.href), `${it.slug}: related link is internal`);
  for (const c of it.tours) ok(/^[0-9]+P[0-9]+$/.test(c), `${it.slug}: tour code ${c}`);
}
ok(weekendItinerary("gasparilla-tampa").slug === "gasparilla-tampa" && weekendItinerary("nope") === null, "lookup by slug, negative control");
ok(weekendForSeries("gasparilla-pirate-fest").slug === "gasparilla-tampa" && weekendForSeries("not-a-series") === null && weekendForSeries("") === null, "series to itinerary, negative control");
ok(weekendSeriesIds().includes("daytona-500"), "series id list");

// ---- suggested weekend ----
eq(suggestedWeekend({ fest: { start_date: "2027-01-30" } }, ["fest"], "2026-12-04"), { fri: "2027-01-29", sun: "2027-01-31" }, "Saturday event: Fri to Sun around it");
eq(suggestedWeekend({ race: { start_date: "2027-02-21" } }, ["race"], "2026-12-04"), { fri: "2027-02-19", sun: "2027-02-21" }, "Sunday event: the weekend ending on it");
eq(suggestedWeekend({ f: { start_date: "2027-01-16", end_date: "2027-01-17" } }, ["f"], "2026-12-04"), { fri: "2027-01-15", sun: "2027-01-17" }, "two day festival");
eq(suggestedWeekend({ fair: { start_date: "2027-02-04", end_date: "2027-02-15" } }, ["fair"], "2026-12-04"), { fri: "2027-02-05", sun: "2027-02-07" }, "multi week run: first full weekend inside");
eq(suggestedWeekend({ a: { start_date: "2026-11-13", end_date: "2027-01-03" }, b: { start_date: "2026-11-20", end_date: "2027-01-03" } }, ["a", "b"], "2026-12-05"), { fri: "2026-12-11", sun: "2026-12-13" }, "season: next full weekend from today");
eq(suggestedWeekend({ a: { start_date: "2026-11-13", end_date: "2027-01-04" }, b: { start_date: "2026-11-20", end_date: "2026-12-27" } }, ["a", "b"], "2026-12-26"), { fri: "2027-01-01", sun: "2027-01-03" }, "anchors no longer overlap: the first anchor decides");
eq(suggestedWeekend({}, ["fest"], "2026-12-04"), null, "no edition: no weekend (negative control)");
eq(suggestedWeekend({ s: { start_date: "2026-11-01", end_date: "2026-12-03" } }, ["s"], "2026-12-04") , null, "ended season: no weekend");
eq(weekendLabel({ fri: "2027-01-29", sun: "2027-01-31" }), "Fri, Jan 29 to Sun, Jan 31, 2027", "weekend label");
eq(longDates({ start_date: "2027-01-30" }), "Saturday, Jan 30, 2027", "single day dates");
eq(longDates({ start_date: "2026-11-13", end_date: "2027-01-03" }), "Nov 13, 2026 to Jan 3, 2027", "run dates");

// ---- tokens ----
const ctx = { events: { ice: { name: "ICE!", datesLong: "Nov 13, 2026 to Jan 3, 2027", venue: "Gaylord Palms" } }, weekend: { fri: "2026-12-11", sun: "2026-12-13" } };
eq(fillTokens("{name:ice} runs {dates:ice} at {venue:ice}, {weekend}.", ctx), "ICE! runs Nov 13, 2026 to Jan 3, 2027 at Gaylord Palms, Fri, Dec 11 to Sun, Dec 13, 2026.", "tokens fill from the row");
eq(fillTokens("{name:ice} and {name:gone}", ctx), null, "a missing event drops the line, never a blank");
eq(fillTokens("{weekend}", { events: {} }), null, "a missing weekend drops the line");
eq(tokenParts("See {name:ice} now"), [{ text: "See " }, { key: "ice" }, { text: " now" }], "name tokens become link parts");
const ds = demandSummary(weekendItinerary("gasparilla-tampa").demand);
ok(ds.peakName === "January" && ds.riseName === "December", "demand: Gasparilla rises in December, peaks in January");
eq(demandSummary({ avg: [1, 2] }), null, "demand: malformed curve is ignored");

// ---- dinner picks ----
const A = { lat: 27.9378, lng: -82.4747, radiusMi: 1.5 };
const place = (o) => ({ id: "ChIJ" + o.id, displayName: { text: o.name || o.id }, location: { latitude: A.lat + (o.dLat || 0), longitude: A.lng }, rating: 4.7, userRatingCount: 900, types: ["restaurant", "food"], primaryType: "restaurant", businessStatus: "OPERATIONAL", photo_ref: "places/x/photos/y", ...o.over });
const picks = selectDinnerPicks([
  place({ id: "good1" }), place({ id: "good2", over: { rating: 4.9 } }), place({ id: "good3", over: { userRatingCount: 400 } }), place({ id: "good4", over: { rating: 4.5 } }),
  place({ id: "fast", over: { primaryType: "fast_food_restaurant" } }),
  place({ id: "bfast", over: { primaryType: "breakfast_restaurant" } }),
  place({ id: "bfasttag", over: { tags: ["breakfast", "quickbites"] } }),
  place({ id: "low", over: { rating: 4.1 } }),
  place({ id: "few", over: { userRatingCount: 40 } }),
  place({ id: "nophoto", over: { photo_ref: undefined } }),
  place({ id: "closed", over: { businessStatus: "CLOSED_PERMANENTLY" } }),
  place({ id: "far", dLat: 0.2 }),
  place({ id: "bar", over: { types: ["bar"], primaryType: "bar" } }),
], A);
eq(picks.map((p) => p.id), ["ChIJgood2", "ChIJgood1", "ChIJgood3"], "dinner: three best real restaurants with photos, close by");
ok(picks.every((p) => p.detailHref === "/p/" + encodeURIComponent(p.id) && p.category === "food"), "dinner: cards open the Wayfind place page");
eq(selectDinnerPicks([], A), [], "dinner: nothing in, nothing out");

// The festival open house is an exception to ordinary winter boardwalk admission.
const manateeWeekend = weekendItinerary("manatees-crystal-river");
ok(/boardwalk and shuttle are free/.test(manateeWeekend.quickPlan.access), "festival weekend does not require a boardwalk ticket");
ok(/Downtown festival admission and Kings Bay tours are separate/.test(manateeWeekend.quickPlan.access), "free boardwalk does not imply free downtown festival or tours");
ok(manateeWeekend.days.some(day => day.items.some(item => /5th Street/.test(item.text))), "festival weekend uses the organizer's 5th Street shuttle stop");

// ---- tours ----
const tour = weekendTourCard({ product_code: "7336P2", title: "Manatee Snorkel", from_price: 76, rating: 4.9, reviews: 2637, duration_min: 180, image: "https://media-cdn.tripadvisor.com/media/attractions-splice-spp-400x400/11/5d/72/67.jpg", link_ok: true }, "manatees-crystal-river");
ok(tour && tour.href.startsWith("/api/commerce/go?") && tour.href.includes("provider=viator") && tour.href.includes("surface=weekend_itinerary"), "tour: books through our commerce redirect");
ok(!/viator\.com/.test(tour.href), "tour: no partner URL on the page");
eq(weekendTourCard({ product_code: "7336P2", from_price: 76, link_ok: false }, "x"), null, "tour: dead link dropped");
eq(weekendTourCard({ product_code: "7336P2", from_price: 0, link_ok: true }, "x"), null, "tour: no price dropped");
eq(weekendTourCard(undefined, "x"), null, "tour: missing row dropped");

// ---- event card ----
const row = { event_id: "x-2027", slug: "x-2027", event_series_id: "x", event_name: "Test Fest", event_status: "scheduled", start_date: "2027-01-30", city: "Tampa", state: "FL", venue: "Bayshore", ticket_status: "sold_out", official_ticket_url: "https://example.org/t", link_ok: true };
const sold = weekendEventCard(row, { slug: "gasparilla-tampa", today: "2026-12-04" });
ok(sold.soldOut && sold.ticket === null, "sold out: stamp, never a buy button");
ok(sold.href === "/florida-events/x-2027", "event card opens the Wayfind event page");
eq(weekendPhotoCredit({ venue: "Bayshore" }, "https://example.org/a.jpg"), { label: "Bayshore", href: null }, "credit names the venue for an organizer photo");

// ---- wiring ----
const page = readFileSync(new URL("../app/florida/weekend/[slug]/page.js", import.meta.url), "utf8");
ok(/readWeekendEvents\(/.test(page) && /readDinnerPicks\(/.test(page) && /readWeekendTours\(/.test(page), "page reads live events, dinner and tours");
ok(/<WeekendStays\s/.test(page), "page carries the Stay nearby box");
ok(/"@type": "FAQPage"/.test(page) && /"@type": "TouristTrip"/.test(page) && /"@type": "BreadcrumbList"/.test(page), "page ships structured data");
ok(/<SoldOutStamp\b/.test(page), "page stamps sold out events");
ok(/generateStaticParams\(\)\s*\{[\s\S]*?return \[\];/.test(page), "itineraries render at request time, never at build");
ok(existsSync(new URL("../app/florida/weekend/page.js", import.meta.url)), "hub page exists");
const sitemap = readFileSync(new URL("../app/sitemap.js", import.meta.url), "utf8");
ok(/WEEKEND_ITINERARIES\.map\(\(it\) => \(\{ url: SITE_URL \+ weekendPath\(it\.slug\), lastModified: weekendUpdated \}\)\)/.test(sitemap) && /\.\.\.weekends,/.test(sitemap), "sitemap lists the hub and every itinerary");
ok(/url: SITE_URL \+ WEEKEND_HUB_PATH, lastModified: weekendUpdated/.test(sitemap) && /new Date\(`\$\{WEEKEND_CONTENT_UPDATED\}T12:00:00Z`\)/.test(sitemap), "hub and plans carry the content date, so the daily IndexNow run and Google see it");
ok(/^\d{4}-\d{2}-\d{2}$/.test(WEEKEND_CONTENT_UPDATED) && WEEKEND_CONTENT_UPDATED >= "2026-12-05", "content date is a real calendar day");
const eventPage = readFileSync(new URL("../app/florida-events/[slug]/page.js", import.meta.url), "utf8");
ok(/weekendForSeries\(e\.event_series_id\)/.test(eventPage), "event pages link to their weekend itinerary");

// Lead photo (live check 2026-12-05): a hero event with no photo never wins.
{
  const it = { hero: "a", picks: ["b", "c"] };
  ok(weekendHero(it, { a: { image: "/a.jpg" }, b: { image: "/b.jpg" } }).image === "/a.jpg", "hero event with a photo leads");
  ok(weekendHero(it, { a: { image: "" }, b: { image: "" }, c: { image: "/c.jpg" } }).image === "/c.jpg", "photoless hero falls to the first pick with a photo");
  ok(weekendHero(it, { a: null, z: { image: "/z.jpg" } }).image === "/z.jpg", "any event with a photo beats an empty box");
  ok(weekendHero(it, { a: { image: "" } }) === null, "no photo anywhere: no hero, never an empty one");
}
// Card photo ladder = the event page's: detail gallery, photo set, stored hero, venue.
{
  const base = { slug: "zz-test-event-2099", event_id: "zz-test-event-2099", event_name: "Test", place_id: null };
  const g = await weekendEventPhoto({ ...base, hero_image: "/stored.jpg" }, { loadDetail: async () => [{ src: "/gallery.jpg", credit: "Photo: Someone" }] });
  ok(g && g.src === "/gallery.jpg" && g.credit && g.credit.label === "Someone", "detail gallery photo wins, credit kept");
  const h = await weekendEventPhoto({ ...base, hero_image: "/stored.jpg" }, { loadDetail: async () => [] });
  ok(h && h.src === "/stored.jpg", "stored hero_image used when the gallery is empty");
  const t = await weekendEventPhoto({ ...base, hero_image: "/stored.jpg" }, { loadDetail: async () => { throw new Error("down"); } });
  ok(t && t.src === "/stored.jpg", "a gallery failure falls through, never throws");
  const none = await weekendEventPhoto({ ...base, hero_image: "" }, { loadDetail: async () => [] });
  ok(none === null, "no photo anywhere: null, so the card keeps its plain title tile");
}
const readSrc = readFileSync(new URL("../lib/weekendItineraryRead.js", import.meta.url), "utf8");
ok(/if \(card && !card\.image\)[\s\S]{0,120}weekendEventPhoto\(row\)/.test(readSrc), "cards with no photo run the event page's photo ladder");
for (const f of ["../app/florida/weekend/page.js", "../app/florida/weekend/[slug]/page.js"]) {
  ok(/const hero = weekendHero\(it, events\)/.test(readFileSync(new URL(f, import.meta.url), "utf8")), f + " picks its lead photo with weekendHero");
}

// ---- Google place photos go through the credited lane (Dec 5: Gasparilla and
// Manatee season cards were blank because a bare <img> got 404 "no photo") ----
ok(weekendPhotoUsesLane("/api/photo?ref=places%2FChIJhYl-MIHEwogRr7I18HOhml4%2Fphotos%2Fwfplacediscovery&w=800"), "a place-discovery ref uses the credited lane");
ok(weekendPhotoUsesLane("/api/photo?place=ChIJjZq3rbFB6IgRb6e1zyAKbg4&w=800"), "a place src uses the credited lane");
ok(!weekendPhotoUsesLane("/api/photo/stored/ChIJhYl-MIHEwogRr7I18HOhml4?v=" + "a".repeat(64)), "a stored photo renders as itself");
ok(!weekendPhotoUsesLane("https://images.example.com/x.jpg") && !weekendPhotoUsesLane("") && !weekendPhotoUsesLane(null), "partner, empty and missing srcs stay plain");
const wp = readFileSync(new URL("../app/florida/weekend/WeekendPhoto.js", import.meta.url), "utf8");
ok(/weekendPhotoUsesLane\(src\)[\s\S]{0,80}<CardPhoto inLink/.test(wp), "WeekendPhoto sends place photos to CardPhoto inLink");
ok(/<GuidePhoto fallbackClassName="wk-card-ph"/.test(wp), "WeekendPhoto keeps GuidePhoto for everything else");
for (const f of ["../app/florida/weekend/page.js", "../app/florida/weekend/[slug]/page.js"]) {
  const src = readFileSync(new URL(f, import.meta.url), "utf8");
  ok(!/<GuidePhoto\b/.test(src) && /<WeekendPhoto\b/.test(src), f + " renders every photo through WeekendPhoto");
}
ok(/credit: image && !weekendPhotoUsesLane\(image\)/.test(readSrc), "no duplicate text credit under a lane photo");
ok(/card\.credit = weekendPhotoUsesLane\(photo\.src\) \? null/.test(readSrc), "ladder photo credit follows the same rule");

console.log(`test-weekend-itineraries: OK (${n} assertions, ${WEEKEND_ITINERARIES.length} itineraries)`);
