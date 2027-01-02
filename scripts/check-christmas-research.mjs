#!/usr/bin/env node
// scripts/check-christmas-research.mjs: Christmas v4 (lead packet 2026-10-13),
// EXECUTED. The research data (data/christmas-2026-research.json) is the one
// source for the Christmas collection; this guard calls the real merge, card,
// composer, browse and event page functions and asserts what they return:
//   1. one card per experience (research duplicates folded, wf_events rows keep their id)
//   2. the watchlist is never in a rail, a browse listing or a date total
//   3. an undated season always says so and never carries a date
//   4. an unknown price is never free
//   5. the browse holds every published current listing exactly once
//   6. a research-only listing has an event page; a wf_events listing keeps its own
//   7. the ordering law holds on the real data for 17 Florida cities
//   8. the five location corrections are the same everywhere
//   9. the research data never reaches client code
import { readFileSync, existsSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { CHRISTMAS_RESEARCH_ROWS as RAW } from "../lib/christmasResearch.js";
import { TOWN_PROFILES } from "../lib/cultureNotes.js";
import { selbyOutingCopy } from "../lib/selbyOutingCopy.js";
import { scheduledPerformancesForDate } from "../lib/scheduledPerformances.js";
import {
  CHRISTMAS_RESEARCH_ALIASES, CHRISTMAS_DB_RESEARCH_IDS, CHRISTMAS_RESEARCH_CANONICAL, CHRISTMAS_PUBLISHED_RESEARCH, CHRISTMAS_WATCHLIST_2026,
  CHRISTMAS_RESEARCH_CORRECTIONS, CHRISTMAS_SEASON_UNDATED_LINE, mergeChristmasResearch, researchPrice, parseSelectNights, parseResearchTimes,
  christmasResearchEventBySlug, christmasResearchSitemapRows, joinSentences, isDbClaimedResearchId, researchEvent, CHRISTMAS_SLUG_SUFFIX,
  christmasCorrectionPlaceLine, isChristmasWatchlistTwin, withoutChristmasWatchlistTwins, CHRISTMAS_PUBLISHED_STATES, mergeLiveChristmasResearch,
} from "../lib/christmasResearch.js";
import { appleDirectionsUrl, addressLine } from "../lib/placeWhere.js";
import { eventTitleWithYear } from "../lib/eventTitle.js";
import { eventJsonLd, floridaEventSitemapRows } from "../lib/curatedEvents.js";
import { composeChristmasIntentRails, christmasEventRail, CHRISTMAS_LOCAL_ONLY_RAILS, CHRISTMAS_STATEWIDE_RAILS, christmasDistanceGroup } from "../lib/christmasIntentRails.js";
import { christmasEventCard } from "../lib/christmasCards.js";
import { CHRISTMAS_CARD_LABELS, christmasHonestyChips, christmasCardChips, christmasWhenBadge, christmasCopy, CHRISTMAS_DASH_RX, CHRISTMAS_SEASON_UNDATED_TEXT, CHRISTMAS_PRICE_UNKNOWN_TEXT } from "../lib/christmasCardCopy.js";
import { christmasBrowseListings, christmasBrowsePage, parseChristmasBrowseQuery, filterChristmasBrowse, sortChristmasBrowse, distanceBand, ratingRank, paidTier, christmasWatchlist, CHRISTMAS_BROWSE_DATES, christmasBrowseCached, CHRISTMAS_BROWSE_TTL_MS } from "../lib/christmasBrowse.js";
import { christmasRegionLinks, christmasTopicCards } from "../lib/christmasTopicPages.js";
import { christmasAwareEventBySlug, christmasPageRow, christmasEventPageRow, retiredChristmasEventTarget, CHRISTMAS_WATCHLIST_PAGE_LINE } from "../lib/christmasEventPage.js";
import { attachBrowseTickets } from "../lib/christmasTickets.js";
import { enrichChristmasEvent } from "../lib/christmasPool.js";
import { isTrusted } from "../lib/curatedEvents.js";
import { unavailableNote } from "../lib/eventAlternatives.js";

import { buildEventFaq, faqJsonLd } from "../lib/eventFaq.js";
import { eventDatesLabel, occurrenceDatesFor } from "../lib/eventOccurrences.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (p) => readFileSync(path.join(ROOT, p), "utf8");
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : (fail++, console.log("  FAIL:", m)); };
const TODAY = "2026-10-13";
{
  const id = "bonita-kris-kringle-village-2026";
  const detail = christmasEventPageRow(null, id);
  const card = CHRISTMAS_PUBLISHED_RESEARCH.find(r => r.event_id === id);
  for (const row of [detail, card]) {
    ok(row?.start_time === "12:00:00" && row.end_time === "21:00:00" &&
      row.official_event_url === "https://upliftbonita.ueniweb.com/events" &&
      row.start_date === "2026-12-12" && row.end_date === "2026-12-13",
      "Kris Kringle Village uses the organizer's noon to 9 PM schedule on both dates");
  }
}
const PUBLISHED = new Set(["confirmed_dated", "confirmed_season_undated"]);

{
  const slug = "frrm-north-pole-express-2026";
  const address = "12210 83rd Street East, Parrish, FL 34219";
  const db = { event_id: slug, slug, address: "Parrish station", city: "Parrish", state: "FL",
    venue: "Florida Railroad Museum", lat: 27.59013, lng: -82.42348 };
  const research = CHRISTMAS_PUBLISHED_RESEARCH.find(row => row.event_id === slug);
  const detail = christmasEventPageRow(db, slug);
  for (const event of [research, detail]) {
    ok(event?.address === address && new URL(appleDirectionsUrl(event)).searchParams.get("daddr") === address,
      "North Pole Express: both the published research and existing detail direct families to the station street address");
    ok(event.schedule_note.includes("5:15 p.m. train returns to Parrish around 9 p.m.") && event.schedule_note.includes("7:15 p.m. train returns around 11 p.m.") && event.schedule_note.includes("Eastern"),
      "North Pole Express: the organizer’s two departure/return pairs retain their local time and approximate returns");
    ok(event.parking_tip.includes("Parking is free") && event.parking_tip.includes(address) && event.parking_tip.includes("45 to 60 minutes before departure"),
      "North Pole Express: free station parking and the arrival buffer stay together");
    ok(event.official_ticket_url === "https://www.frrm.org/north-pole-express/" && event.occurrence_dates.includes("2026-12-21") && event.occurrence_dates.includes("2026-12-22"),
      "North Pole Express: the existing museum ticket route and final Monday and Tuesday departures survive the correction");
  }
}

{
  const slug = "christmas-in-cortez-2026";
  const { line, event } = TOWN_PROFILES.cortez.todo;
  ok(line.includes("schoolhouse is temporarily closed") && event.href === "/florida-events/" + slug
    && event.endsAt === "2026-12-12T15:00:00-05:00" && event.story.includes("2 to 4 p.m. on the schoolhouse front porch")
    && event.story.includes("FISH Parking, Cortez, FL"), "Cortez: closure is permanent copy; the dated tip keeps the festival cutoff and exact link");
  const row = { event_id: slug, slug, start_time: "12:00:00", end_time: "15:00:00",
    venue: "Florida Maritime Museum grounds", lat: 27.46775, lng: -82.68078 };
  const detail = christmasEventPageRow(row, slug);
  ok(detail.event_id === slug && detail.start_time === row.start_time && detail.end_time === row.end_time &&
    detail.venue === row.venue && detail.lat === row.lat && detail.lng === row.lng && !christmasEventPageRow(null, slug),
  "Cortez: only the existing noon–3 festival row renders, at the museum grounds");
  ok(detail.why_go.includes("Santa inside the Cortez Cultural Center") && detail.why_go.includes("11655 Cortez Road West")
    && /2 to 4 p.m. on the schoolhouse front porch/.test(detail.insider_tip) && detail.insider_tip.includes("interior stays closed"),
  "Cortez: Santa, porch music and the closed schoolhouse have distinct visitor details");
  ok(detail.parking_tip.includes("no event parking at the museum") && detail.parking_tip.includes("overflow parking")
    && new URL(appleDirectionsUrl(detail)).searchParams.get("daddr") === "FISH Parking, Cortez, FL"
    && detail.driving_destination.lat === 27.4670822 && detail.driving_destination.lng === -82.6783617,
  "Cortez: driving actions use the organizer’s preserve lot instead of the museum point");
}

{
  const id = "lights-of-lake-park-estates-2026";
  const address = "Lake Park Dr and 109th Ave N, Largo, FL 33777";
  const row = CHRISTMAS_RESEARCH_CANONICAL.find((entry) => entry.id === id);
  const event = researchEvent(row);
  const dirs = new URL(appleDirectionsUrl(event));
  ok(row && row.state === "recurring_unconfirmed" && row.city === "Largo" && !CHRISTMAS_PUBLISHED_RESEARCH.some((entry) => entry.event_id === id),
    "Lake Park Estates stays on the watchlist, and the town is Largo");
  ok(row.venue_name === "Lake Park Estates" && !/Seminole/.test([row.city, row.venue_name, row.address].join(" ")),
    "the shown place is Lake Park Estates in Largo, not Seminole");
  ok(row.parking_access.includes("There is no parking inside the neighborhood") && row.parking_access.includes("Walk in on the public streets and sidewalks")
    && row.parking_access.includes("No parking is available for this event") && row.parking_access.includes("Parking along roadways is strongly discouraged"),
    "parking uses the FAQ: no parking inside the neighborhood, walk in, do not park along the roads");
  ok(event.city === "Largo" && event.venue === "Lake Park Estates" && event.address === address && event.parking_tip === row.parking_access
    && event.driving_destination.address === address && event.driving_destination.name === "Lake Park Dr and 109th Ave N",
    "the event shape carries the FAQ intersection, Largo, and the parking words");
  ok(dirs.searchParams.get("daddr") === address && dirs.searchParams.get("q") === "Lake Park Dr and 109th Ave N"
    && event.lat == null && event.lng == null && event.coord_kind === "address_only",
    "directions open the FAQ intersection, and the city centre is not used as a pin");
  ok(row.start_date == null && row.end_date == null && row.schedule === "unannounced" && row.times === "unannounced",
    "dates and hours stay unannounced because the FAQ does not name a 2026 run");
  ok(!CHRISTMAS_DASH_RX.test(row.parking_access) && !CHRISTMAS_DASH_RX.test(event.address) && !CHRISTMAS_DASH_RX.test(event.parking_tip),
    "Lake Park Estates copy has no punctuation dash");
}
const selbyPicks = [
  { id: "ChIJbUvbfQBBw4gRI9UHNWn6MK0", name: "Michelle’s Brown Bag Cafe", distMi: 0.2 },
  { id: "ChIJy6vf9_dBw4gRGg1sXR5UTGU", name: "Project Coffee", distMi: 0.3 },
  { id: "ChIJ2xxM5CNBw4gR3ItwrA1ssbg", name: "The Green Orchid", distMi: 0.1 },
].map((place) => ({ ...place, outing: { slotLabel: "Dinner before", timing: "before" }, rankingNote: `Dinner before · ${place.distMi} mi from the venue · Featured in creator posts` }));
const selbyLabels = selbyOutingCopy({ event_id: "selby-lights-in-bloom-2026" }, selbyPicks);
ok(selbyLabels.every((place, i) => place.id === selbyPicks[i].id && place.distMi === selbyPicks[i].distMi && place.rankingNote.endsWith("Featured in creator posts")), "Selby retains existing nearby order, distances and creator evidence");
ok(selbyLabels.every((place) => place.outing.railTitle === "Nearby places" && !place.outing.timing && place.rankingNote.startsWith(place.outing.slotLabel + " · ")), "Selby cards and map carry the same role with no timing badge");
ok(selbyLabels.slice(0, 2).every((place) => place.outing.slotLabel === "Nearby place") && selbyLabels[2].outing.slotLabel === "Dinner 5–9 p.m. on Lights in Bloom show nights", "only the exact Green Orchid place gets the organizer’s show-night dinner hours");
ok(selbyOutingCopy({ event_id: "selby-gardens-nye-gala-2026" }, selbyPicks) === selbyPicks && selbyPicks[0].outing.timing === "before", "a separate Selby event keeps its original outing copy and cached picks are untouched");

// A seasonal production may offer two curtains, one curtain, or none on consecutive days.
const carolSlug = "a-christmas-carol-orlando-shakes-2026";
const carolOn = (date, city = "Orlando") => scheduledPerformancesForDate(city, date).find((show) => show.slug === carolSlug);
const saturdayCarol = carolOn("2026-12-05");
ok(saturdayCarol?.startTimes.join(",") === "14:00,19:30" && saturdayCarol.durationMinutes === 110 && saturdayCarol.timezone === "America/New_York",
  "the box office lists a Saturday matinee and evening curtain with the production's exact runtime");
ok(saturdayCarol?.id === "event:" + carolSlug && saturdayCarol.href === "/florida-events/" + carolSlug
  && saturdayCarol.placeId === "ChIJdZyA4pl654gRe829ktxXMOo" && saturdayCarol.venue === "Margeson Theater, Orlando Shakes"
  && saturdayCarol.sourceUrl === "https://www.orlandoshakes.org/show/carol26/" && new URL(saturdayCarol.scheduleUrl).hostname === "tickets.orlandoshakes.org",
  "the timed performance points to the published Wayfind event, exact venue, production page and box office");
ok(carolOn("2026-12-06")?.startTimes.join(",") === "14:00" && carolOn("2026-12-24")?.startTimes.join(",") === "11:00,16:00",
  "a Sunday matinee and the special Christmas Eve schedule have their own curtain times");
ok(!carolOn("2026-12-07") && !carolOn("2026-12-26") && !carolOn("2026-12-05", "Winter Park"),
  "a date inside the season, a different weekend or a neighboring city cannot imply a performance");

// A hermetic stand in for the live wf_events rows: one row per mapped id, named
// like its research row, with null coordinates (as several live rows are).
const byId = new Map(RAW.map((r) => [r.id, r]));
const DB = Object.entries(CHRISTMAS_DB_RESEARCH_IDS).map(([dbId, rid]) => {
  const r = byId.get(CHRISTMAS_RESEARCH_ALIASES[rid] || rid) || byId.get(rid);
  return { event_id: dbId, slug: dbId, event_name: r.event_name, city: r.city, state: "FL", start_date: r.start_date || "2026-12-05", end_date: r.end_date || r.start_date || "2026-12-05",
    lat: null, lng: null, place_id: null, venue: "staging", event_status: "scheduled", source_tier: 1, verification_confidence: "high", card_hook: "A verified row.", tags: [] };
});
DB.push({ event_id: "db-only-market-2026", slug: "db-only-market-2026", event_name: "Holiday Market", city: "Umatilla", state: "FL", start_date: "2026-11-28", end_date: "2026-11-28", lat: 28.93, lng: -81.66, event_status: "scheduled", source_tier: 1, verification_confidence: "high", card_hook: "x", tags: [] });

// Live wf_events rows as read on 2026-10-13 (SELECT), written out here so the
// fixture does NOT come from the map it tests: [event_id, name, city, start,
// end, the research row it must merge with].
const LIVE_ROWS = [
  ["pinecrest-nights-of-lights-2026", "Nights of Lights at Pinecrest Gardens", "Pinecrest", "2026-12-04", "2026-12-23", "pinecrest-gardens-nights-of-lights-2026"],
  ["christmas-town-2026", "Busch Gardens Christmas Town", "Tampa", "2026-11-13", "2027-01-04", "christmastown-buschgardens-2026"],
  ["seaworld-orlando-christmas-2026", "SeaWorld Orlando Christmas Celebration", "Orlando", "2026-11-06", "2027-01-04", "seaworld-christmas-2026"],
  ["edison-and-ford-holiday-nights-2026", "51st Annual Edison and Ford Holiday Nights", "Fort Myers", "2026-11-27", "2027-01-03", "edison-ford-holiday-nights-2026"],
  ["nights-of-lights-2026", "St. Augustine Nights of Lights", "St. Augustine", "2026-11-21", "2027-01-18", "nights-of-lights-staug-2026"],
  ["palm-beach-holiday-boat-parade-2026", "Palm Beach Holiday Boat Parade", "North Palm Beach", "2026-12-05", "2026-12-05", "palm-beach-boat-parade-2026"],
  ["cocoa-beach-holiday-boat-parade-2026", "Cocoa Beach Holiday Boat Parade 2026", "Cocoa Beach", "2026-12-12", null, "cocoa-beach-boat-parade-2026"],
  ["winter-park-christmas-parade-2026", "74th Annual Winter Park Christmas Parade", "Winter Park", "2026-12-05", null, "winter-park-christmas-parade-2026"],
  ["holiday-lights-florida-botanical-2026", "Holiday Lights in the Gardens", "Largo", "2026-11-27", "2027-01-02", "florida-botanical-gardens-holiday-lights-2026"],
  ["dazzling-nights-leu-2026", "Dazzling Nights at Harry P. Leu Gardens", "Orlando", "2026-11-20", "2027-01-03", "dazzlingnights-leu-2026"],
  ["christmas-at-gaylord-palms-2026", "ICE! at Christmas at Gaylord Palms", "Kissimmee", "2026-11-13", "2027-01-03", "gaylord-palms-ice-2026"],
  ["light-up-the-holidays-2026", "Light Up the Holidays", "Altamonte Springs", "2026-12-05", "2026-12-05", "altamonte-light-up-holidays-2026"],
  ["schooner-wharf-bar-lighted-boat-parade-2026", "Schooner Wharf Bar Lighted Boat Parade (35th Annual)", "Key West", "2026-12-12", null, "key-west-lighted-boat-parade-2026"],
  ["selby-lights-in-bloom-2026", "Lights in Bloom at Selby Gardens", "Sarasota", "2026-12-05", "2027-01-02", "selby-lights-in-bloom-2026"],
  ["mvmcp-2026", "Mickey's Very Merry Christmas Party", "Lake Buena Vista", "2026-11-08", "2026-12-22", "mvmcp-2026"],
];
for (const [event_id, event_name, city, start_date, end_date] of LIVE_ROWS) {
  const i = DB.findIndex((r) => r.event_id === event_id);
  // The live Christmas Town hook really carries an em dash (wf_events copy, not editable here).
  const card_hook = event_id === "christmas-town-2026" ? "Millions of lights and coasters in the dark \u2014 included with admission." : "A verified row.";
  const row = { event_id, slug: event_id, event_name, city, state: "FL", start_date, end_date, lat: null, lng: null, place_id: null, venue: "staging", event_status: "scheduled", source_tier: 1, verification_confidence: "high", card_hook, schedule_note: event_id === "christmas-town-2026" ? "Select nights 5pm\u201310pm" : null, tags: [] };
  if (i >= 0) DB[i] = row; else DB.push(row);
}
const merged = mergeChristmasResearch(DB);
const eligible = merged.filter((e) => isTrusted(e) && christmasEventRail(e)).map((e) => enrichChristmasEvent(e, new Map()));
const cards = eligible.map((e) => christmasEventCard(e, { today: TODAY }));

// ── 0. The data itself ───────────────────────────────────────────────────────
ok(RAW.length === 903, `the research file holds the 903 researched rows (got ${RAW.length})`); // +1 Dec 26, 2026: Sailor Circus Holiday Show; +1 Dec 23 pulse: Cedar Hollow lights
ok(byId.get("redingtons-holiday-boat-parade-2026")?.state === "excluded", "the canceled Redingtons boat parade is not promoted");
ok(new Set(RAW.map((r) => r.id)).size === RAW.length, "research ids are unique");
ok(RAW.every((r) => ["confirmed_dated", "confirmed_season_undated", "recurring_unconfirmed", "excluded"].includes(r.state)), "every row carries one of the four states");
ok(!RAW.some((r) => /googleusercontent|maps\.googleapis\.com\/maps\/api\/place\/photo|places\/[A-Za-z0-9_-]+\/photos\//.test(JSON.stringify(r))), "the data stores no Google photo name or URL (PR #1697)");

{
  const today = "2026-12-13";
  const ids = [
    "wakulla-springs-christmas-cruise-2026", "williston-christmas-in-the-quarry-2026",
    "cape-san-blas-bayside-holiday-trail-of-lights-2026", "gulf-breeze-christmas-zoobilee-2026",
    "sopchoppy-charlie-brown-christmas-concert-2026", "graceville-christmas-fest-on-the-farm-2026",
    "north-port-swim-with-santa-2026", "melbourne-skydiving-saint-nicks-2026",
    "titusville-pritchard-house-victorian-christmas-2026", "fort-meade-flywheelers-christmas-in-the-village-2026",
    "little-torch-key-kikis-lighted-boat-parade-2026", "islamorada-deck-the-hulls-holiday-boat-parade-2026",
    "boca-raton-gumbo-limbo-aglow-2026", "babcock-ranch-holiday-lit-path-2026", "dunedin-christmas-cart-parade-2026",
    "newberry-spirit-of-the-horse-christmas-show-2026", "alva-sanctuary-christmas-magic-and-smores-2026",
    "fernandina-how-the-big-band-stole-christmas-2026",
  ];
  const current = christmasBrowseListings([], today);
  const regionalNav = christmasRegionLinks(today);
  const sitemap = new Set(christmasResearchSitemapRows("https://www.gowayfind.com", today).map((row) => row.url));
  // December 25, 2026 duplicate sweep: four of these listings were folded into
  // a wf_events page with the same event (CHRISTMAS_DB_RESEARCH_IDS); their
  // research URL redirects there (scripts/test-christmas-twins.mjs), so they are
  // no longer research-only poster cards.
  const folded = ids.filter((id) => isDbClaimedResearchId(id));
  ok(folded.length === 4, "four December 13 additions were folded on December 25: " + folded.join(", "));
  for (const id of ids.filter((x) => !folded.includes(x))) {
    const found = current.filter((card) => card.id === id);
    const card = found[0];
    const row = christmasResearchEventBySlug(id);
    const href = `/florida-events/${id}`;
    const region = regionalNav.find((link) => link.region === card?.region);
    const regionalCards = region ? christmasTopicCards(current, region.href.split("/").at(-1), today) : [];
    const poster = row ? composeChristmasIntentRails([christmasEventCard(row, { today })], [], { lat: row.lat, lng: row.lng, today }) : { rails: [] };
    ok(found.length === 1 && card?.detailHref === href && /^https:\/\//.test(row?.official_event_url || "")
      && sitemap.has(`https://www.gowayfind.com${href}`) && regionalCards.some((item) => item.id === id)
      && poster.rails.some((rail) => rail.id === row?.christmas_rail && rail.cards.some((item) => item.id === id)),
    `${id}: one current local poster card, an official source, and a crawlable event and region link`);
  }
  ok(new Set(current.filter((card) => ids.includes(card.id)).map((card) => card.region)).size === regionalNav.length,
    "the December 13 additions reach every Florida Christmas region");
  const onDate = (slug, day) => filterChristmasBrowse(current, parseChristmasBrowseQuery({ date: day }), today)
    .some((card) => card.id === slug);
  ok(!onDate("white-springs-festival-of-lights-2026", "2026-12-13")
    && onDate("white-springs-festival-of-lights-2026", "2026-12-14"), "the White Springs weather closure removes just that night");
  ok(!onDate("dazzlingnights-leu-2026", "2026-12-13") && !onDate("dazzlingnights-leu-2026", "2026-12-14")
    && onDate("dazzlingnights-leu-2026", "2026-12-15"), "Dazzling Nights omits both weather closures and resumes Tuesday");
  ok(!onDate("lakes-park-holiday-express-2026", "2026-12-25")
    && onDate("lakes-park-holiday-express-2026", "2026-12-26")
    && onDate("alva-sanctuary-christmas-magic-and-smores-2026", "2026-12-25"), "Christmas Day hides the closed train and keeps the confirmed Alva outing");
  const nightlyId = "sandis-music-and-light-shows-west-palm-beach-2026";
  const lightingId = "holiday-in-paradise-tree-lighting-2026";
  const liveSandi = christmasBrowseListings([{
    event_id: nightlyId, slug: nightlyId, event_name: "Sandi's Music & Light Shows", city: "West Palm Beach", state: "FL",
    start_date: "2026-12-03", end_date: "2026-12-31", event_status: "scheduled", source_tier: 1, verification_confidence: "high",
  }], today);
  ok(liveSandi.some((card) => card.detailHref === `/florida-events/${nightlyId}` && card.christmasRail === "lights")
    && !liveSandi.some((card) => card.id === lightingId || card.id === "wpb-holiday-in-paradise-2026")
    && retiredChristmasEventTarget("wpb-holiday-in-paradise-2026") === nightlyId,
  "the active Sandi show keeps its own canonical page after the separate tree lighting ends");
  const sandiOn = (date) => filterChristmasBrowse(liveSandi, parseChristmasBrowseQuery({ date }), today)
    .filter((card) => card.id === nightlyId).length;
  ok(Array.from({ length: 19 }, (_, i) => `2026-12-${13 + i}`).every((date) => sandiOn(date) === 1)
    && sandiOn("2027-01-01") === 0, "Sandi appears every remaining December night and ends after December 31");
}

// Christmas Day coverage must come from the light display itself, not its
// kickoff or a separate Elf Night, and single-day picks stay on their own date.
{
  const today = "2026-12-14";
  const day = "2026-12-25";
  const ovenId = "holiday-light-display-dorothy-b-oven-park-2026";
  const oven = { event_id: ovenId, slug: ovenId, event_name: "Holiday Light Display at Dorothy B. Oven Park",
    city: "Tallahassee", state: "FL", start_date: "2026-11-26", end_date: "2027-01-01",
    event_status: "scheduled", source_tier: 1, verification_confidence: "high",
    official_event_url: "https://visittallahassee.com/events/holiday-light-display-at-dorothy-b-oven-park/",
    source_url: "https://visittallahassee.com/events/holiday-light-display-at-dorothy-b-oven-park/" };
  // December 25, 2026: the Oaks by the Bay research listing folded into its
  // wf_events page (same park, same Nov 27 to Jan 2 run). The row as stored.
  const oaksId = "oaks-by-the-bay-holiday-lights-panama-city-2026";
  const oaks = { event_id: oaksId, slug: oaksId, event_name: "Oaks by the Bay Holiday Lights Display",
    city: "Panama City", state: "FL", venue: "Oaks by the Bay Park", address: "2715 W 10th St, Panama City, FL",
    start_date: "2026-11-27", end_date: "2027-01-02", event_status: "scheduled", source_tier: 3, verification_confidence: "medium",
    official_event_url: "https://panamacity.gov/m/newsflash/Home/Detail/831", source_url: "https://www.panamacity.gov/Calendar.aspx?EID=7733" };
  const listings = christmasBrowseListings([oven, oaks], today);
  const onDate = (date) => filterChristmasBrowse(listings, parseChristmasBrowseQuery({ date }), today);
  const nightly = [
    ["pensacola-downtown-first-city-lights-2026", "Pensacola", "https://www.visitpensacola.com/events/signature-events/"],
    [oaksId, "Panama City", "https://panamacity.gov/m/newsflash/Home/Detail/831"],
    [ovenId, "Tallahassee", "https://www.talgov.com/parks/winter_festival"],
  ];
  const dayOnly = [
    ["carson-springs-christmas-walk-ride-tour-2026", "Gainesville", "https://www.carsonspringswildlife.org/tours/christmas-walk-or-ride-tour/"],
    ["palm-bay-shack-christmas-day-2026", "Palm Bay", "https://www.theshackpb.com/events/"],
    ["bradenton-pier-22-christmas-day-2026", "Bradenton", "https://www.pier22.com/events/christmas-day-at-pier-22"],
    ["parrish-cabrini-christmas-day-mass-2026", "Parrish", "https://container.parishesonline.com/bulletins/16/0037/20261206B.pdf#page=4"],
  ];
  const christmasDay = onDate(day);
  for (const [id, city, source] of [...nightly, ...dayOnly]) {
    const matches = christmasDay.filter((card) => card.id === id && card.city === city);
    const detail = christmasEventPageRow(id === ovenId ? oven : id === oaksId ? oaks : null, id);
    ok(matches.length === 1 && matches[0].detailHref === `/florida-events/${id}`
      && detail?.official_event_url === source && detail.address,
    `${city}: one Christmas Day card with the right town, event page, address and official source`);
  }
  const before = onDate("2026-12-24");
  const after = onDate("2026-12-26");
  ok(nightly.every(([id]) => before.some((card) => card.id === id) && after.some((card) => card.id === id))
    && dayOnly.every(([id]) => !before.some((card) => card.id === id) && !after.some((card) => card.id === id))
    && onDate("2026-12-17").filter((card) => card.id === ovenId).length === 1
    && onDate("2027-01-01").some((card) => card.id === ovenId)
    && !onDate("2027-01-02").some((card) => card.id === ovenId),
  "the three nightly displays survive the holiday filters while four date-specific events appear only on Christmas Day");
  ok(christmasEventPageRow(oven, ovenId)?.source_url === "https://www.talgov.com/parks/winter_festival",
    "the existing Oven Park event links to the city's current schedule, including the separate rescheduled Elf Night");
  ok(christmasEventPageRow(null, "parrish-cabrini-christmas-day-mass-2026")?.start_time === "10:30:00",
    "the Parrish event retains the parish's published 10:30 AM start time");
  const researchOnly = filterChristmasBrowse(christmasBrowseListings([], today), parseChristmasBrowseQuery({ date: day }), today);
  ok(researchOnly.some((card) => card.id === "tallahassee-oven-park-lights-2026" && card.city === "Tallahassee"),
    "Oven Park retains its Christmas Day occurrence if the paired database listing is unavailable");
}

// The public date filter and event planner share reviewed days. An older,
// empty season calendar must give way to confirmed Christmas Day service.
{
  const today = "2026-12-14";
  const christmas = "2026-12-25";
  const dbEvent = (id, title, city, start, end, tag) => ({
    event_id: id, slug: id, event_name: title, city, state: "FL", start_date: start, end_date: end,
    tags: ["christmas", tag], event_status: "scheduled", source_tier: 1, verification_confidence: "high",
    card_hook: title,
  });
  const liveRows = [
    dbEvent("universal-orlando-holidays-2026", "Holidays at Universal Orlando", "Orlando", "2026-11-14", "2027-01-03", "theme-park"),
    dbEvent("nightgarden-fairchild-2026", "NightGarden at Fairchild", "Coral Gables", "2026-11-12", "2027-01-03", "lights"),
    dbEvent("luminosa-jungle-island-miami-2026", "Luminosa: Miami Reimagined in Lights at Jungle Island", "Miami", "2026-11-25", "2027-01-10", "lights"),
    dbEvent("selby-lights-in-bloom-2026", "Lights in Bloom", "Sarasota", "2026-12-05", "2027-01-02", "lights"),
    dbEvent("naples-night-lights-2026", "Night Lights in the Garden", "Naples", "2026-11-27", "2027-01-03", "lights"),
  ];
  const listings = christmasBrowseListings(liveRows, today);
  const onDate = (date) => filterChristmasBrowse(listings, parseChristmasBrowseQuery({ date }), today);
  const restored = [
    "universal-orlando-holidays-2026", "islands-adventure-grinchmas-2026", "universal-studios-holiday-parade-2026",
    "babcock-ranch-holiday-lit-path-2026", "titusville-pritchard-house-victorian-christmas-2026",
    "nightgarden-fairchild-2026", "luminosa-jungle-island-miami-2026", "margaritaville-orlando-hot-chocolate-bar-2026",
  ];
  const selected = onDate(christmas);
  for (const id of restored) {
    const matches = selected.filter((card) => card.id === id);
    ok(matches.length === 1 && matches[0].detailHref === `/florida-events/${id}`
      && christmasBrowsePage(matches, parseChristmasBrowseQuery({ date: christmas }), today).cards[0]?.visitDate === christmas,
    `${id}: the public filter has one verified Christmas Day result that carries the date into the event detail`);
  }
  const closed = ["selby-lights-in-bloom-2026", "naples-night-lights-2026", "mckee-jungle-lights-2026", "asolo-wonderful-life-2026"];
  ok(closed.every((id) => !selected.some((card) => card.id === id) && onDate("2026-12-26").some((card) => card.id === id))
    && !selected.some((card) => card.id === "wob-brandon-christmas-pop-up-2026"),
  "reported holiday closures and an unconfirmed branch stay off December 25 while adjacent confirmed dates remain available");
}

// ── 1. One card per experience ──────────────────────────────────────────────
{
  const canonical = new Set(CHRISTMAS_RESEARCH_CANONICAL.map((r) => r.id));
  ok(Object.keys(CHRISTMAS_RESEARCH_ALIASES).every((dup) => !canonical.has(dup) && canonical.has(CHRISTMAS_RESEARCH_ALIASES[dup])), "every research duplicate folds into a real canonical row and never survives on its own");
  ok(Object.keys(CHRISTMAS_RESEARCH_ALIASES).length >= 25, `the reviewed duplicate list is in force (${Object.keys(CHRISTMAS_RESEARCH_ALIASES).length} pairs)`);
  ok(!CHRISTMAS_PUBLISHED_RESEARCH.some((r) => CHRISTMAS_RESEARCH_ALIASES[r.event_id]), "no published listing is a folded duplicate");
  const ids = cards.map((c) => c.id);
  ok(new Set(ids).size === ids.length, `every card id is unique (${ids.length} cards)`);
  for (const [dbId, rid] of Object.entries(CHRISTMAS_DB_RESEARCH_IDS)) {
    const target = CHRISTMAS_RESEARCH_ALIASES[rid] || rid;
    const research = byId.get(target);
    if (!PUBLISHED.has(research.state)) continue;
    const asDb = merged.filter((r) => r.event_id === dbId);
    const asResearch = merged.filter((r) => r.event_id === target && target !== dbId);
    ok(asDb.length === 1 && asDb[0].christmas_research_id === target && asDb[0].slug === dbId && asResearch.length === 0, `${dbId}: ONE listing, keeping the wf_events id and slug (research ${target} is not a second card)`);
  }
  for (const [dbId, , , , , rid] of LIVE_ROWS) {
    const row = merged.find((r) => r.event_id === dbId);
    ok(row && row.christmas_research_id === rid && !merged.some((r) => r.event_id === rid && rid !== dbId), `live row ${dbId} merges with research ${rid} into one listing`);
  }
  const fmb = merged.find((r) => r.event_id === "fort-myers-beach-christmas-boat-parade-2026");
  ok(fmb && fmb.christmas_excluded === true && christmasEventRail(fmb) === null, "a wf_events row whose research row is watchlist (Fort Myers Beach boat parade) leaves the collection");
  const key = (c) => String(c.city).toLowerCase() + "|" + String(c.short_title || c.event_name).toLowerCase().replace(/\([^)]*\)/g, "").replace(/[^a-z0-9]+/g, " ").replace(/\b(?:the|annual|\d+(?:st|nd|rd|th)?)\b/g, "").replace(/\s+/g, " ").trim();
  const keys = cards.map(key);
  const dupes = keys.filter((k, i) => keys.indexOf(k) !== i);
  ok(dupes.length === 0, `no two cards share a name and city (${dupes.slice(0, 3).join(" ; ")})`);
  ok(cards.some((c) => c.id === "db-only-market-2026"), "a verified wf_events Christmas row the research does not cover stays");
  // Negative control: without the alias fold, the duplicates WOULD collide.
  const rawDupes = RAW.filter((r) => CHRISTMAS_RESEARCH_ALIASES[r.id] && PUBLISHED.has(r.state));
  ok(rawDupes.length >= 20, `positive control: the raw data really holds the duplicate rows the fold removes (${rawDupes.length})`);
  const multi = CHRISTMAS_PUBLISHED_RESEARCH.find((r) => r.christmas_categories.length >= 3);
  ok(!!multi && cards.filter((c) => c.christmas_research_id === multi.event_id).length <= 1, "a multi category listing is still one card");
}

// ── 2. The watchlist ────────────────────────────────────────────────────────
{
  const watchIds = new Set(RAW.filter((r) => r.state === "recurring_unconfirmed").map((r) => r.id));
  ok(CHRISTMAS_WATCHLIST_2026.length >= 150 && CHRISTMAS_WATCHLIST_2026.every((r) => watchIds.has(r.id)), `the watchlist is the recurring_unconfirmed rows (${CHRISTMAS_WATCHLIST_2026.length})`);
  ok(CHRISTMAS_WATCHLIST_2026.every((r) => r.missing && r.missing.length > 5), "every watchlist row says exactly what is missing");
  ok(!CHRISTMAS_PUBLISHED_RESEARCH.some((r) => watchIds.has(r.event_id)), "no watchlist row is published");
  ok(!cards.some((c) => watchIds.has(c.christmas_research_id)), "no card comes from a watchlist row");
  const listings = christmasBrowseListings(DB, TODAY);
  ok(!listings.some((c) => watchIds.has(c.christmas_research_id) || watchIds.has(c.id)), "the browse listings hold no watchlist row");
  for (const d of CHRISTMAS_BROWSE_DATES) {
    const hit = filterChristmasBrowse(listings, parseChristmasBrowseQuery({ when: d.id }), TODAY);
    ok(!hit.some((c) => watchIds.has(c.christmas_research_id)) && !hit.some((c) => c.season_undated), `date filter "${d.id}": no watchlist row, no undated row (${hit.length})`);
  }
  ok(christmasWatchlist().length === CHRISTMAS_WATCHLIST_2026.length, "the browse watchlist section lists every watchlist row");
  for (const [label, lat, lng] of CITIES()) {
    const out = composeChristmasIntentRails(cards, [], { lat, lng, today: TODAY });
    ok(!out.rails.some((r) => r.cards.some((c) => watchIds.has(c.christmas_research_id))), `${label}: no watchlist row in any rail`);
  }
  // Positive control: the same row WITH a published state would be in the rails.
  const w = RAW.find((r) => r.state === "recurring_unconfirmed" && r.primary_rail === "lights" && Number.isFinite(r.lat));
  ok(!!w, "positive control row exists");
}

// ── 3. Undated season honesty ───────────────────────────────────────────────
{
  const undated = cards.filter((c) => c.season_undated);
  // Floor lowered from 25 to 20 on Dec 16, 2026: the owner-requested recheck found official
  // dates for a dozen undated rows (lib/christmasResearchRecheck20261216.js), so they moved to dated.
  ok(undated.length >= 20, `undated season listings are published (${undated.length})`);
  for (const c of undated) {
    ok(c.start_date === null && c.end_date === null && c.when && c.when.label === "2026 season" && c.when.value === "Dates TBA", `${c.id}: no date, the badge says "2026 season / Dates TBA"`);
    const chip = christmasHonestyChips(c, TODAY).find((x) => x.key === "undated");
    ok(chip && chip.label === "Dates not announced yet" && chip.title === CHRISTMAS_SEASON_UNDATED_TEXT, `${c.id}: the card chip says "${CHRISTMAS_SEASON_UNDATED_TEXT}"`);
  }
  ok(CHRISTMAS_SEASON_UNDATED_TEXT === "2026 season confirmed, dates not announced yet" && CHRISTMAS_SEASON_UNDATED_LINE === CHRISTMAS_SEASON_UNDATED_TEXT, "the undated line is word for word the packet's");
  ok(christmasWhenBadge({ season_undated: false }) === null, "a dated listing gets no season badge");
  const page = christmasPageRow(CHRISTMAS_PUBLISHED_RESEARCH.find((r) => r.season_undated));
  ok(page.when_label === CHRISTMAS_SEASON_UNDATED_LINE && page.schedule_note.startsWith(CHRISTMAS_SEASON_UNDATED_LINE), "the event page says the same line where the date goes");
  ok(/const ld = e\.season_undated \|\| !e\.start_date \? null : eventJsonLd\(e/.test(read("app/florida-events/[slug]/page.js")), "the event page emits no Event JSON-LD without a real date (static)");
}

// ── 4. Unknown price is never free ──────────────────────────────────────────
{
  for (const p of ["free (unstated)", "free (2025 city release)", "free (prior year listing)", "free (per listings)", "unannounced", "", "free (event listed free by community calendar; city page does not state price)"]) {
    const r = researchPrice(p);
    ok(r.kind === "unannounced" && r.is_free === null && r.label === CHRISTMAS_PRICE_UNKNOWN_TEXT, `"${p}" is "Price not announced", never free`);
  }
  const strollSlug = "dade-city-christmas-stroll-2026";
  const stroll = christmasEventPageRow(null, strollSlug);
  const strollInHub = mergeChristmasResearch([]).find((row) => row.event_id === strollSlug);
  ok(researchPrice("free").is_free === true && researchPrice("free to watch; VIP grandstand sold").label === "Free to watch" && researchPrice("$25 adults").kind === "paid"
    && stroll?.is_free === true && strollInHub?.is_free === true && stroll?.official_ticket_url == null
    && stroll.official_event_url === "https://flsportscoast.com/event/dade-city-christmas-stroll/"
    && /Meridian Street and 7th Street/.test(stroll.address),
    "positive controls: the organizer's free is free, a quoted price is paid");
  for (const c of cards) {
    const chips = christmasHonestyChips(c, TODAY).map((x) => x.label);
    if (c.price_kind === "unannounced" || c.is_free !== true) ok(!chips.some((l) => /^free/i.test(l)) && c.is_free !== true && c.price_band !== "free", `${c.id}: not free unless the organizer said so`);
  }
  ok(cards.filter((c) => c.price_label === CHRISTMAS_PRICE_UNKNOWN_TEXT).length >= 150, "unknown prices are labelled as such");
}

// ── 5. The browse holds everything, once ────────────────────────────────────
{
  const listings = christmasBrowseListings(DB, TODAY);
  const seen = [];
  for (let page = 1; page < 60; page++) {
    const out = christmasBrowsePage(listings, parseChristmasBrowseQuery({ page: String(page) }), TODAY);
    seen.push(...out.cards.map((c) => c.id));
    if (!out.hasMore) break;
  }
  ok(seen.length === listings.length && new Set(seen).size === seen.length, `paging the unfiltered browse returns every listing exactly once (${seen.length} of ${listings.length})`);
  const railIds = new Set(cards.filter((c) => (c.season_undated ? true : (c.end_date || c.start_date || "") >= TODAY)).map((c) => c.id));
  ok([...railIds].every((id) => seen.includes(id)), "every card a rail could show is in the browse (hidden local rails hide nothing)");
  const nearTampa = christmasBrowsePage(listings, parseChristmasBrowseQuery({ lat: "27.95", lng: "-82.46" }), TODAY).cards;
  // Owner 2026-11-20: partner tickets Wayfind earns on lead (paidTier), then
  // inside each group the 2026-11-03 order: rings of 20 miles nearest first,
  // best rated leading inside a ring.
  // Tier on the fixture day the list was sorted for, never the wall clock
  // (the same mix broke test-christmas-tours at midnight 2026-12-05).
  const tierOf = new Map(listings.map((c) => [c.id, paidTier(c, TODAY)]));
  const tier = (c) => tierOf.has(c.id) ? tierOf.get(c.id) : paidTier(c, TODAY);
  const paidFirst = (list) => list.every((c, i) => i === 0 || tier(c) >= tier(list[i - 1]));
  const ringOk = (list) => paidFirst(list) && list.every((c, i) => i === 0 || tier(c) !== tier(list[i - 1]) || distanceBand(c.distMi) >= distanceBand(list[i - 1].distMi));
  const rateOk = (list) => list.every((c, i) => i === 0 || tier(c) !== tier(list[i - 1]) || distanceBand(c.distMi) !== distanceBand(list[i - 1].distMi) || ratingRank(c) <= ratingRank(list[i - 1]));
  ok(ringOk(nearTampa) && rateOk(nearTampa), "with a location the first page runs nearest ring first (20 mile rings), best rated leading inside a ring");
  const allTampa = sortChristmasBrowse(filterChristmasBrowse(listings, parseChristmasBrowseQuery({ lat: "27.95", lng: "-82.46" }), TODAY), parseChristmasBrowseQuery({ lat: "27.95", lng: "-82.46" }), TODAY);
  ok(ringOk(allTampa) && rateOk(allTampa) && Number.isFinite(allTampa[0].distMi) && allTampa.some((c) => distanceBand(c.distMi) > 0), "the whole located list keeps the ring order and reaches farther rings (" + allTampa.length + " cards)");
  ok(ratingRank({ wfScore: 82, rating: 4.9 }) === 82 && ratingRank({ rating: 4.5 }) === 90 && ratingRank({}) === 0, "ratingRank: Wayfind score first, Google rating scaled, nothing is 0");
  ok(christmasBrowsePage(listings, parseChristmasBrowseQuery({ undated: "1" }), TODAY).total === listings.filter((c) => c.season_undated).length, "the Dates not announced toggle shows exactly the undated listings");
  ok(christmasBrowsePage(listings, parseChristmasBrowseQuery({ q: "nutcracker" }), TODAY).total >= 10, "search by name works");
  const json = JSON.stringify(christmasBrowsePage(listings, parseChristmasBrowseQuery({}), TODAY));
  ok(!/evidence_quote|coord_source|other_sources/.test(json), "the browse JSON sends only card fields, never the research working notes");
  const hubPage = read("app/christmas-in-florida/page.js");
  const ticketShell = read("app/components/ChristmasTickets.js");
  ok(/<ChristmasTickets\b[\s\S]*?\bbrowse=\{<>[\s\S]*?<ChristmasBrowse\b/.test(hubPage)
    && /data-ticket-grid="">\{browse\}<\/div>/.test(ticketShell), "the hub passes server-rendered browse into the ticket shell (static)");
  ok(/"@type": "ItemList"/.test(read("app/christmas-in-florida/page.js")), "the browse carries an ItemList of events (static)");
}

// Planner candidates must be neutral before cutting the first page.
{
  const today = "2026-12-02";
  const date = "2026-12-05";
  const q = "Tampa planner fixture lights";
  const browse = parseChristmasBrowseQuery({ q, date });
  const planner = { ...browse, rank: "planner" };
  const rows = Array.from({ length: 25 }, (_, index) => {
    const number = String(index + 1).padStart(2, "0");
    return {
      event_id: `planner-fixture-lights-${number}`,
      event_name: `${q} ${number}`,
      card_hook: "A verified holiday light display.",
      city: "Tampa", state: "FL", lat: 27.95, lng: -82.46,
      start_date: date, end_date: date, christmas_rail: "lights",
      event_status: "scheduled", source_tier: 1, verification_confidence: "high",
      is_free: false, price_min: 20,
      official_event_url: "https://events.example.org/lights",
      official_ticket_url: "https://events.example.org/lights/tickets",
    };
  });
  const firstId = rows[0].event_id;
  const lastId = rows.at(-1).event_id;
  const ticketmaster = "https://www.ticketmaster.com/event/123";
  const withCheckout = (id, url) => rows.map((row) => row.event_id === id ? { ...row, official_ticket_url: url } : row);
  const page = (fixtures, query) => christmasBrowsePage(christmasBrowseListings(fixtures, today), query, today);
  const ids = (result) => result.cards.map((card) => card.id).join(",");
  const expected = rows.slice(0, 24).map((row) => row.event_id).join(",");

  const partnerFirst = withCheckout(firstId, ticketmaster);
  const partnerLast = withCheckout(lastId, ticketmaster);
  const publicFirst = page(partnerFirst, browse);
  const publicLast = page(partnerLast, browse);
  ok(publicFirst.total === 25 && publicFirst.cards.length === 24 && publicFirst.hasMore,
    "the planner checkout fixture has 25 eligible same-city events across two browse pages");
  ok(publicFirst.cards[0]?.id === firstId && publicLast.cards[0]?.id === lastId && ids(publicFirst) !== ids(publicLast),
    "the dedicated Christmas browse still moves the event with a partner checkout onto the first page");
  ok(ids(page(partnerFirst, planner)) === expected && ids(page(partnerLast, planner)) === expected,
    "swapping organizer and partner checkout URLs leaves the planner page membership and order unchanged");
  ok(ids(page(withCheckout(firstId, ""), planner)) === expected,
    "an event without a checkout URL keeps its editorial position in the planner");

  let reads = 0;
  const fetchRows = async () => { reads += 1; return partnerLast; };
  const cacheOptions = { fetchPlaces: async () => [], fetchTours: async () => [], now: Date.parse(`${today}T17:00:00Z`) };
  const publicRead = await christmasBrowseCached(browse, today, fetchRows, cacheOptions);
  const plannerRead = await christmasBrowseCached(planner, today, fetchRows, cacheOptions);
  const warmPublic = await christmasBrowseCached(browse, today, fetchRows, cacheOptions);
  const warmPlanner = await christmasBrowseCached(planner, today, fetchRows, cacheOptions);
  ok(reads === 1 && publicRead.cached !== true && plannerRead.cached !== true && warmPublic.cached === true && warmPlanner.cached === true
    && ids(publicRead.page) === ids(publicLast) && ids(warmPublic.page) === ids(publicLast)
    && ids(plannerRead.page) === expected && ids(warmPlanner.page) === expected,
    "alternating dedicated and planner reads share the listings but keep independent warm pages");
}

// The detail and collection share the same verified admission, without
// treating suggested donations or the opening ceremony as a ticket.
{
  const slug = "fantasy-lights-festival-palm-coast-2026";
  const source = DB.find((row) => row.event_id === slug);
  const detail = christmasEventPageRow(source, slug);
  const card = christmasEventCard(merged.find((row) => row.event_id === slug));
  ok(detail?.is_free === true && detail.christmas_price_line === "Free admission; optional donations support Rotary community service programs"
    && card?.price_label === "Free", "Palm Coast Fantasy Lights: event detail says donations are optional and the collection card says Free");
  ok(detail?.start_date === "2026-11-28" && detail?.end_date === "2026-12-30"
    && !detail?.official_ticket_url, "Palm Coast Fantasy Lights: season schedule preserved, no ticket is required");
}

// Verified party prices flow through the existing database overlay. Keep the
// occurrence dates and availability separate from the published price.
for (const [id, slug, price, venue, entryTime, nights, status] of [
  ["jollywood-nights-2026", "disney-jollywood-nights-2026", "$169 to $199", "Hollywood Studios", "5:30 PM", 15, "available"],
  ["mvmcp-2026", "mickeys-very-merry-christmas-party-2026", "$189 to $229", "Magic Kingdom", "4:00 PM", 25, "sold_out"],
]) {
  const party = christmasEventPageRow({ ...DB.find((r) => r.event_id === id), slug, ticket_status: status }, slug);
  ok(party?.christmas_price_line?.startsWith(price) && party.christmas_price_line.includes("plus tax"),
    `${slug}: publish the organizer's date-dependent price plus tax`);
  ok(party?.occurrence_dates?.length === nights && party.ticket_status === status,
    `${slug}: keep the scheduled nights and ticket status`);
  ok(party?.christmas_park_admission_note?.includes(venue) && party.christmas_park_admission_note.includes(entryTime),
    `${slug}: the page carries the verified park-specific entry note`);
}
const soldOutParty = {
  ...DB.find((row) => row.event_id === "mvmcp-2026"),
  ticket_status: "sold_out",
  last_verified_at: "2026-11-19",
};
const verifiedParty = christmasEventPageRow(soldOutParty, soldOutParty.slug);
ok(verifiedParty.last_verified_at === "2026-11-23" && unavailableNote(verifiedParty).includes("checked Nov 19"),
  "refreshing the event research preserves the organizer availability check date");
ok(!unavailableNote(christmasEventPageRow({ ...soldOutParty, last_verified_at: null }, soldOutParty.slug)).includes("checked"),
  "a missing availability check date stays hidden when the event research has a date");
ok(christmasEventPageRow(DB.find((row) => row.event_id === "christmas-town-2026"), "christmas-town-2026")
  ?.christmas_park_admission_note == null, "a different event keeps its standard nearby picks");
ok(/const pairingResult = e\.christmas_park_admission_note[\s\S]{0,120}: await cachedEventPairings\(e\)/.test(read("app/florida-events/[slug]/page.js")),
  "the verified entry note replaces unverified generic before/after recommendations on the named park pages");

// ── 6. Event pages ──────────────────────────────────────────────────────────
{
  const slug = "southern-hill-farms-christmas-festival-2026";
  const detail = christmasEventPageRow(null, slug);
  const days = ["05", "06", "12", "13", "19", "20"].map(day => "2026-12-" + day);
  const listings = christmasBrowseListings([], "2026-12-04");
  const matchingCards = date => christmasBrowsePage(listings, parseChristmasBrowseQuery({ date, q: "Southern Hill Farms" }), "2026-12-04").cards;
  ok(days.every(date => matchingCards(date).length === 1 && matchingCards(date)[0].detailHref === "/florida-events/" + slug)
    && matchingCards("2026-12-07").length === 0 && JSON.stringify(detail.occurrence_dates) === JSON.stringify(days),
    "Clermont: one December festival card on each advertised weekend date and no weekday occurrence");
  ok(detail.start_time === "13:00:00" && detail.end_time === "20:00:00" && eventJsonLd(detail).startDate === "2026-12-05T13:00:00-05:00"
    && detail.card_hook.includes("1:30 to 5:30 p.m.") && detail.card_hook.includes("6:30 p.m."), "Clermont: the festival, Santa and movie have distinct times");
  ok(detail.price_kind === "paid" && detail.is_free === false && !eventJsonLd(detail).offers
    && detail.insider_tip.includes("calendar lists $27.94") && detail.insider_tip.includes("$29.94 plus sales tax")
    && detail.christmas_price_line.includes("online in advance"), "Clermont: advance online admission and conflicting organizer prices never produce a fixed-price or stock offer");
  ok(detail.pairing.includes("9 a.m. to noon") && detail.pairing.includes("last entry at 11:30 a.m.")
    && detail.pairing.includes("The afternoon festival requires its own advance ticket.") && detail.pairing.includes("Entry and parking are free") && detail.pairing.includes("strawberries cost $5 per pound")
    && detail.parking_links.some(link => link.url === "https://southernhillfarms.com/event/winter-u-pick-15/")
    && detail.parking_links.some(link => link.url === "https://southernhillfarms.com/hours-and-directions/")
    && detail.parking_tip.includes("Gate 4") && detail.address === "16651 Schofield Road, Clermont, FL 34714",
    "Clermont: the separate morning outing has its own source, cost and hours; the festival directions name the farm gate");
}
{
  const day = "2026-12-05";
  const temple = "temple-terrace-winter-wonderland-2026";
  const dover = "winter-wonder-lights-dover-2026";
  const city = christmasEventPageRow(null, temple);
  const farm = christmasEventPageRow(null, dover);
  const listings = christmasBrowseListings([], day);
  const cardsOn = (date, name) => christmasBrowsePage(listings, parseChristmasBrowseQuery({ date, q: name }), day).cards;
  const cityCards = cardsOn(day, "Temple Terrace");
  ok(cityCards.filter(card => card.detailHref === "/florida-events/" + temple).length === 1
    && !cardsOn("2026-12-06", "Temple Terrace").some(card => card.id === temple),
    "Temple Terrace: one December 5 event with no listing on December 6");
  ok(city.start_date === day && city.end_date === day && city.start_time === "17:30:00" && city.end_time === "20:30:00"
    && /407 Woodmont Ave/i.test(city.address) && city.price_kind === "unannounced" && city.is_free === null && !eventJsonLd(city).offers,
    "Temple Terrace: the city venue and Saturday program hours carry no unconfirmed admission offer");
  const cityCopy = [city.card_hook, city.schedule_note, city.parking_tip, city.insider_tip].join(" ");
  ok(/6(?::00)?\s*p\.?m/i.test(cityCopy) && /7(?::00)?\s*p\.?m/i.test(cityCopy)
    && /6610 Whiteway/i.test(cityCopy) && /parade/i.test(cityCopy) && /tree lighting|tree-lighting/i.test(cityCopy)
    && city.official_event_url === "https://www.templeterrace.gov/Calendar.aspx?EID=8650",
    "Temple Terrace: readers can distinguish parade departure from the tree ceremony and check the city calendar");
  const open = ["2026-11-28", "2026-11-29", ...["03", "04", "05", "06", "10", "11", "12", "13", "17", "18", "19", "20", "21", "22", "23", "24", "25", "26", "27"].map(d => "2026-12-" + d)];
  ok(JSON.stringify(occurrenceDatesFor(farm)) === JSON.stringify(open)
    && open.every(date => cardsOn(date, "Winter Wonder Lights").filter(card => card.detailHref === "/florida-events/" + dover).length === 1)
    && ["2026-11-30", "2026-12-02", "2026-12-14", "2026-12-16", "2026-12-28"].every(date => !cardsOn(date, "Winter Wonder Lights").some(card => card.id === dover)),
    "Dover: only the 21 advertised evenings, including December 21–25, lead to the same walking event");
  ok(/2302 N(?:orth)?\.? Dover (?:Road|Rd)/i.test(farm.address) && farm.start_time === "18:30:00" && farm.end_time === "21:30:00"
    && /gate.{0,35}6(?::00)?\s*p\.?m/i.test([farm.schedule_note, farm.parking_tip, farm.card_hook].join(" "))
    && /parking gate.{0,20}9 p\.m/i.test(farm.parking_tip) && farm.parking_tip.includes("Sydney Washer Road")
    && farm.official_event_url === "https://www.tickettailor.com/events/shimmeringlights/2507366"
    && farm.parking_links.some(link => link.url === farm.official_event_url) && !eventJsonLd(farm).offers,
    "Dover: the organizer's farm walk has its own address, 6 p.m. gate and 6:30–9:30 p.m. light-show hours");
  const fares = farm.christmas_price_line;
  ok(farm.price_kind === "paid" && !farm.is_free
    && /extra nights.*check the organizer.s ticket calendar/.test(farm.insider_tip)
    && /\$9\.50 on Thursdays and Sundays/.test(fares) && /\$12 on Fridays and Saturdays/.test(fares)
    && /under (?:4|four).{0,15}free/i.test(fares), "Dover: weekday-specific adult rates and the under-four exception stay visible");
}
{
  const slug = "wellen-wonderland-2026";
  const friday = "2026-12-04", saturday = "2026-12-05", sunday = "2026-12-06";
  // The existing database row has a correct date envelope but no hours or address.
  // Its old research overlay sent Saturday visitors to the Sunday date filter.
  const db = { event_id: slug, slug, event_name: "Wellen Wonderland", venue: "Downtown Wellen Park",
    city: "Venice", state: "FL", address: null, category: "holiday", subcategory: "festival",
    event_status: "scheduled", source_tier: 1, verification_confidence: "high",
    start_date: friday, end_date: saturday, start_time: null, end_time: null, is_free: null };
  const listings = christmasBrowseListings([db], saturday);
  const dated = date => christmasBrowsePage(listings, parseChristmasBrowseQuery({ date, q: "Wellen Wonderland" }), saturday)
    .cards.filter(card => card.id === slug);
  const [card] = dated(saturday);
  ok(dated(friday).length === 1 && dated(saturday).length === 1 && !dated(sunday).length
    && card?.detailHref === "/florida-events/" + slug, "Wellen: one canonical festival card on each of its two dates, none on Sunday");
  const detail = christmasEventPageRow(db, slug);
  const schema = eventJsonLd(detail);
  ok(schema?.startDate?.startsWith(friday) && schema?.endDate?.startsWith(saturday)
    && detail.official_event_url === "https://wellenpark.com/wellen-wonderland/", "Wellen: the existing detail and its organizer describe a December 4–5 festival");
  const schedule = detail.schedule_note || "";
  const cardSchedule = card?.schedule?.title || "";
  ok([schedule, cardSchedule].every(copy => /Sat(?:urday)?.{0,14}(?:Dec(?:ember)?\.?\s*)?5/i.test(copy)
    && /glow bike ride/i.test(copy) && /dueling pianos/i.test(copy) && /Santa/i.test(copy)),
    "Wellen: the dated visitor card and detail both place the ride, pianos and Santa on Saturday");
  const address = "19745 Wellen Park Blvd, Venice, FL 34293";
  const urls = (detail.parking_links || []).map(link => link.url);
  ok(addressLine(detail) === address && /Glow Bike Ride check-in opens at 6 p\.m/i.test(schedule)
    && /Santa photos.{0,15}6:15 to 8 p\.m/i.test(schedule) && /Dueling Pianos.{0,15}6 to 9 p\.m/i.test(schedule)
    && /paid registration and a helmet/i.test(detail.insider_tip) && /every rider/i.test(detail.insider_tip)
    && urls.includes("https://wellenpark.com/events/glow-bike-ride/") && urls.includes("https://wellenpark.com/events/dueling-pianos-2/"),
    "Wellen: the detail gives the downtown street address, three Saturday times and the registration and helmet rules");
  ok(/Sunday, December 6.*separate Fresh Harvest Farmers Market.*9 a\.m\. to 1 p\.m\. Eastern/i.test(detail.pairing)
    && urls.includes("https://wellenpark.com/farmers-market/") && occurrenceDatesFor(detail)?.join(",") === [friday, saturday].join(","),
    "Wellen: Sunday’s separate morning market and official link do not extend Wonderland’s two occurrences");
  const when = eventDatesLabel(detail, detail.when_label);
  const faq = buildEventFaq({ name: detail.event_name, multiDay: true, when, where: [detail.venue, addressLine(detail)].join(", ") });
  const answers = faqJsonLd(faq)?.mainEntity.map(question => question.acceptedAnswer.text) || [];
  ok(answers.includes(faq[0].a) && /Dec(?:ember)? 4/.test(faq[0].a) && /Dec(?:ember)? 5/.test(faq[0].a)
    && !/Dec(?:ember)? 6/.test(faq[0].a) && answers.some(answer => answer.includes(address)), "Wellen: the visible and structured dates FAQ ends Saturday");
}
{
  const slug = "debary-winter-walk-of-lights-2026";
  const detail = christmasEventPageRow(null, slug);
  const dates = occurrenceDatesFor(detail);
  const listings = christmasBrowseListings([], "2026-12-05");
  const forDate = date => christmasBrowsePage(listings, parseChristmasBrowseQuery({ category: "lights", q: "Winter Walk of Lights", date }), "2026-12-05").cards;
  ok(dates?.length === 14 && dates[0] === "2026-12-06" && dates.at(-1) === "2026-12-20"
    && !dates.includes("2026-12-10") && dates.every(date => forDate(date).filter(card => card.id === slug).length === 1)
    && forDate("2026-12-10").length === 0, "DeBary: the lights collection matches all 14 open nights, including Dec 9 and 11, and omits Dec 10");
  ok(detail.is_free && detail.address === "860 North U.S. Highway 17-92, DeBary, FL 32713"
    && detail.start_time === "18:00:00" && !detail.end_time && detail.schedule_note.includes("closed Thursday, December 10")
    && detail.schedule_note.includes("8 p.m. Monday through Thursday") && detail.schedule_note.includes("9 p.m. Friday through Sunday")
    && /Sunday visit.*check the city/.test(detail.schedule_note), "DeBary: the page attributes the variable closing times, advises a Sunday recheck and keeps the full address");
  ok(/free hot cocoa and candy canes Friday through Sunday while supplies last/.test(detail.card_hook)
    && /limited.*early/.test(detail.parking_tip), "DeBary: free refreshments are limited to weekend supplies and parking is limited");
}
{
  const slug = "st-armands-holiday-night-of-lights-2026";
  const previous = slug + CHRISTMAS_SLUG_SUFFIX;
  const day = "2026-12-04";
  const db = { event_id: slug, slug, event_name: "St. Armands Circle Holiday Night of Lights",
    start_date: day, end_date: day, city: "Sarasota", venue: "St. Armands Circle",
    event_status: "scheduled", source_tier: 1, verification_confidence: "high" };
  const detail = christmasEventPageRow(db, slug);
  ok(detail.start_date === day && detail.end_date === day && detail.start_time === "17:30:00"
    && detail.end_time === "20:30:00" && detail.address === "1 St. Armands Circle, Sarasota, FL 34236",
    "the St. Armands listing uses the sponsor program hours and the city's street address");
  const listings = christmasBrowseListings([db], day);
  const page = christmasBrowsePage(listings, parseChristmasBrowseQuery({ date: day, q: "St. Armands" }), day);
  const cards = attachBrowseTickets(page, listings, day).cards.filter((card) => card.id === slug);
  ok(cards.length === 1 && cards[0].detailHref === "/florida-events/" + slug
    && cards[0].ticketRow.when.includes(detail.schedule_note) && /Association.+5:30 to 8:30/.test(detail.schedule_note)
    && /City of Sarasota.+4:30 to 9/.test(detail.schedule_note),
    "the December 4 calendar shows exactly one St. Armands program with both attributed windows");
  ok(retiredChristmasEventTarget(previous) === slug && !christmasResearchEventBySlug(previous)
    && !christmasResearchSitemapRows("https://www.gowayfind.com", day, new Set([slug])).some((row) => row.url.endsWith(previous)),
    "the former St. Armands research page resolves to the dated listing and leaves the sitemap");
}
{
  // December 4, 2026 site crawl: two same-event twins fold into their dated
  // wf_events page, and a claimed research row never outlives its live row.
  for (const [research, db] of [["lwr-holiday-of-the-arts-2026", "lakewood-ranch-holiday-of-the-arts-2026"], ["tallahassee-candy-cane-lane-2026", "candy-cane-lane-mccarty-park-2026"]]) {
    ok(CHRISTMAS_DB_RESEARCH_IDS[db] === research && isDbClaimedResearchId(research) && retiredChristmasEventTarget(research) === db,
      `the research twin ${research} redirects to the dated page ${db}`);
  }
  const lantern = "cf-zoo-lantern-festival-2026";
  const other = { event_id: "some-live-event-2026", slug: "some-live-event-2026", event_name: "Some live event", start_date: "2026-12-05", end_date: "2026-12-05" };
  ok(isDbClaimedResearchId(lantern) && !mergeLiveChristmasResearch([other]).some((row) => row.event_id === lantern),
    "a live read without the suspended lantern festival row drops its research twin");
  const sanfordParade = "sanford-parade-of-lights-2026";
  const sanfordDb = "sanford-holiday-parade-of-lights-2026";
  ok([mergeChristmasResearch([]), mergeLiveChristmasResearch([]), mergeLiveChristmasResearch([other])].every((rows) =>
    !rows.some((row) => [lantern, sanfordParade, sanfordDb].includes(row.event_id))),
    "research fallback never revives the suspended zoo festival or the cancelled Sanford street parade");
  ok(mergeLiveChristmasResearch([other]).some((row) => row.event_id === other.event_id),
    "the live row itself always stays");
}
{
  const slug = "tampa-santa-fest-and-tree-lighting-2026";
  const event = christmasEventPageRow({
    event_id: slug, slug, start_date: "2026-12-05", start_time: "13:00:00",
    venue: "Curtis Hixon Waterfront Park", card_hook: "Ends with the tree lighting at 6:25 PM.",
  }, slug);
  ok(event.slug === slug && event.is_free && event.start_time === "13:00:00" && !event.end_time
    && event.address === "600 N Ashley Drive, Tampa, FL 33602",
    "Tampa Santa Fest keeps free admission, the downtown park address and an open movie end time");
  ok(/ShowStars at 6 p\.m\./.test(event.schedule_note) && /tree lighting at 6:25 p\.m\./.test(event.schedule_note)
    && /The Best Christmas Pageant Ever starts at 6:45 p\.m\./.test(event.schedule_note) && !/ends with/i.test(event.card_hook),
    "the city program supersedes the legacy hook that ended Santa Fest before its movie");
  ok(event.insider_tip.includes("Morgan Street and Madison Street") && event.insider_tip.includes("Cass Street")
    && /staging area closes at 10 a\.m\./.test(event.parking_tip) && /parade route close at noon/.test(event.parking_tip)
    && event.parking_links?.some((link) => link.url === event.source_url && link.url.startsWith("https://www.tampa.gov/news/"))
    && event.parking_links?.some((link) => /map/i.test(link.label) && link.url.endsWith(".png")),
    "the Tampa viewing and road closure advice includes both the dated city advisory and its route map");
}
{
  const only = CHRISTMAS_PUBLISHED_RESEARCH.find((r) => !isDbClaimedResearchId(r.event_id) && !r.season_undated);
  const row = await christmasAwareEventBySlug(only.slug, { fetchRow: async () => null });
  ok(row && row.event_id === only.event_id && row.source_url && row.last_verified_at && row.year === "2026" && row.christmas_price_line, `a research-only listing has its event page with source, last checked and price (${only.slug})`);
  const claimed = Object.values(CHRISTMAS_DB_RESEARCH_IDS).find((rid) => PUBLISHED.has(byId.get(rid)?.state));
  ok(christmasResearchEventBySlug(claimed) === null && (await christmasAwareEventBySlug(claimed, { fetchRow: async () => null })) === null, "a research row that belongs to a wf_events row never gets a second page");
  const db = DB.find((r) => r.event_id === "palm-beach-holiday-boat-parade-2026");
  const pb = await christmasAwareEventBySlug(db.slug, { fetchRow: async () => db });
  ok(pb.event_id === db.event_id && pb.lat === 26.8736736 && pb.lng === -80.0649177 && /Bert Winters Park/.test(pb.venue), "a wf_events page shows the corrected public viewing spot");
  ok((await christmasAwareEventBySlug("not-a-real-slug", { fetchRow: async () => null })) === null, "an unknown slug is an honest miss");
  const boom = async () => { throw new Error("db down"); };
  let threw = false; try { await christmasAwareEventBySlug(db.slug, { fetchRow: boom }); } catch { threw = true; }
  ok(threw, "a failed wf_events read still throws (an outage never 404s a live event)");
  const page = read("app/florida-events/[slug]/page.js");
  ok((page.match(/const e = await fetchCuratedEventBySlug\(params\.slug, \{ now \}\)\.then\(\(row\) => christmasLiveEventPageRow\(row, params\.slug\)\)\.then\(withTampaPassFacts\)/g) || []).length === 2, "the page and its metadata both pass the one wf_events read through the Christmas layer (static)");
  ok(/const publicCost = sellerDate\?\.text \|\| e\.christmas_price_line \|\| eventCostSummary\(e\)/.test(page) && /label: "Cost", value: publicCost/.test(page) && /label: "Who it is for", value: e\.audience_label/.test(page), "the page shows the honest price line and who it is for (static)");
  const sm = christmasResearchSitemapRows("https://www.gowayfind.com", TODAY);
  ok(sm.length >= 300 && sm.every((r) => /\/florida-events\//.test(r.url)) && !sm.some((r) => r.url.endsWith("/" + claimed)), `the sitemap lists the research-only event pages (${sm.length}), never a claimed duplicate`);
  ok(/christmasResearchSitemapRows\(SITE_URL, siteTodayStr\(\), eventSlugs\)/.test(read("app/sitemap.js")), "app/sitemap.js includes them, with the wf_events slugs for collisions (static)");
}

// ── 7. The ordering law on the real data ────────────────────────────────────
function CITIES() {
  return [["Naples", 26.142, -81.7948], ["Miami", 25.7617, -80.1918], ["Parrish", 27.5859, -82.4254], ["Orlando", 28.5384, -81.3789], ["Tampa", 27.9506, -82.4572], ["Jacksonville", 30.3322, -81.6557], ["Pensacola", 30.4213, -87.2169], ["Key West", 24.5551, -81.78], ["Tallahassee", 30.4383, -84.2807], ["Gainesville", 29.6516, -82.3248], ["Ocala", 29.1872, -82.1401], ["Daytona Beach", 29.2108, -81.0228], ["Melbourne", 28.0836, -80.6081], ["Vero Beach", 27.6386, -80.3973], ["Jupiter", 26.9342, -80.0942], ["Fort Myers", 26.6406, -81.8723], ["Destin", 30.3935, -86.4958]];
}
{
  const rank = { nearby: 0, "within-reach": 1, "day-trip": 2 };
  for (const [label, lat, lng] of CITIES()) {
    const out = composeChristmasIntentRails(cards, [], { lat, lng, today: TODAY });
    for (const r of out.rails) {
      ok(r.cards.every((c, i) => i === 0 || rank[r.cards[i - 1].distanceGroup] <= rank[c.distanceGroup]), `${label} ${r.id}: groups never go backwards`);
      if (CHRISTMAS_LOCAL_ONLY_RAILS.includes(r.id)) ok(r.cards.every((c) => c.distMi <= 90), `${label} ${r.id}: local only (90 mi)`);
      else if (!CHRISTMAS_STATEWIDE_RAILS.includes(r.id)) {
        ok(r.cards.every((c) => c.distMi <= 150 || (c.distMi <= 200 && c.exceptional === true)), `${label} ${r.id}: day trips to 150 mi, headliners to 200 mi, nothing past`);
        ok(r.cards.filter((c) => c.distanceGroup === "day-trip").length <= 6, `${label} ${r.id}: at most 6 day trips`);
      }
      ok(r.cards.every((c) => c.distanceGroup === christmasDistanceGroup(c.distMi)), `${label} ${r.id}: every card is labeled with its group`);
    }
  }
}

// ── 8. The published spectator location corrections ─────────────────────────
{
  ok(Object.keys(CHRISTMAS_RESEARCH_CORRECTIONS).length === 9
    && CHRISTMAS_RESEARCH_CORRECTIONS["gulfport-boca-ciega-christmas-boat-parade-2026"].address === "5500 Shore Blvd S"
    && CHRISTMAS_RESEARCH_CORRECTIONS["kissimmee-festival-of-lights-parade-2026"].place === "Kissimmee City Hall"
    && CHRISTMAS_RESEARCH_CORRECTIONS["winterfest-boat-parade-2026"].viewing === "Ticketed viewing"
    && CHRISTMAS_RESEARCH_CORRECTIONS["deck-the-chairs-2026"].address === "75 1st Street North, Jacksonville Beach, FL 32250",
  "nine published corrections including Gulfport Beach, the two city parade sites, Winterfest’s ticketed viewing area and the Deck the Chairs visitor address");
  const deckTheChairs = CHRISTMAS_PUBLISHED_RESEARCH.find((r) => r.event_id === "deck-the-chairs-2026");
  ok(deckTheChairs?.start_date === "2026-11-27" && deckTheChairs?.end_date === "2027-01-01", "Deck the Chairs starts November 27 after the organizer’s announced date change");
  for (const [rid, fix] of Object.entries(CHRISTMAS_RESEARCH_CORRECTIONS)) {
    const pub = CHRISTMAS_PUBLISHED_RESEARCH.find((r) => r.event_id === rid);
    ok(pub && pub.lat === fix.lat && pub.lng === fix.lng && pub.venue === fix.place && pub.address === fix.address && !pub.approxLocation, `${rid}: the research listing carries the corrected spot`);
    const dbId = Object.keys(CHRISTMAS_DB_RESEARCH_IDS).find((k) => CHRISTMAS_DB_RESEARCH_IDS[k] === rid);
    const m = merged.find((r) => r.event_id === dbId);
    ok(m && m.lat === fix.lat && m.lng === fix.lng && m.venue === fix.place && m.address === fix.address, `${dbId}: the wf_events row shows the same corrected spot`);
    const card = cards.find((c) => c.id === dbId);
    ok(card && card.lat === fix.lat && card.lng === fix.lng, `${dbId}: the card uses it too`);
  }
  ok(CHRISTMAS_RESEARCH_CORRECTIONS["palm-beach-boat-parade-2026"].lat === 26.8736736 && CHRISTMAS_RESEARCH_CORRECTIONS["palm-beach-boat-parade-2026"].lng === -80.0649177, "Palm Beach is Bert Winters Park, OSM way 545518471");
  ok(christmasCorrectionPlaceLine(CHRISTMAS_RESEARCH_CORRECTIONS["cocoa-beach-boat-parade-2026"]) === "Cove Park, 540 McNabb Pkwy"
    && christmasCorrectionPlaceLine(CHRISTMAS_RESEARCH_CORRECTIONS["palm-beach-boat-parade-2026"]) === "Bert Winters Park, 13425 Ellison Wilson Rd"
    && christmasCorrectionPlaceLine(CHRISTMAS_RESEARCH_CORRECTIONS["winter-park-christmas-parade-2026"]) === "Central Park, Park Ave"
    && christmasCorrectionPlaceLine(CHRISTMAS_RESEARCH_CORRECTIONS["florida-botanical-gardens-holiday-lights-2026"]) === "Florida Botanical Gardens, 12520 Ulmerton Rd", "the viewing labels are the lead's (Cove Park, Bert Winters Park, Central Park, Florida Botanical Gardens)");
  ok(!CHRISTMAS_PUBLISHED_RESEARCH.some((r) => r.event_id === "fmb-christmas-boat-parade-2026"), "Fort Myers Beach boat parade is not published");
}

// ── 8b. Parsers ─────────────────────────────────────────────────────────────
{
  const n = parseSelectNights("Select nights: Nov 19 to 22, 27 to 29; Dec 3 to 6; Jan 3, 5, 2027 at 7 PM", "2026-11-19", "2027-01-05");
  ok(n && n.length === 13 && n[0] === "2026-11-19" && n.at(-1) === "2027-01-05" && !n.includes("2026-12-07"), `select nights parse to dated nights with January in 2027 and no clock or year digits (${n && n.length})`);
  ok(parseSelectNights("Nightly", "2026-11-20", "2027-01-03") === null, "a nightly run has no night list");
  // 2026-11-19: a later clause about an add-on ("Holiday Tour select dates") is
  // not the event's own nights. Universal read "Next night Jan 2" while the
  // celebration ran every night of Nov 14 to Jan 3.
  ok(parseSelectNights("Nov 14, 2026 to Jan 3, 2027; Holiday Tour select dates Nov 14 to Jan 2", "2026-11-14", "2027-01-03") === null, "an add-on's select dates never become the event's night list");
  const addOn = researchEvent({ id: "x-addon", state: "confirmed_dated", start_date: "2026-11-14", end_date: "2027-01-03", schedule: "Nov 14, 2026 to Jan 3, 2027; Holiday Tour select dates Nov 14 to Jan 2", times: "unannounced", price: "Included with park admission", event_name: "Z", city: "Orlando", primary_rail: "theme-parks" });
  ok(addOn.select_nights === false && addOn.occurrence_dates === undefined, "an add-on clause leaves a continuous run continuous");
  const music = researchEvent({ id: "x-music", state: "confirmed_dated", start_date: "2026-11-14", end_date: "2027-01-03", schedule: "Daily; nightly snowfall in Town Center; live music on select nights", times: "unannounced", price: "Free", event_name: "W", city: "Orlando", primary_rail: "lights" });
  ok(music.select_nights === false, "a daily run with select-night music stays daily");
  const real = researchEvent({ id: "x-select", state: "confirmed_dated", start_date: "2026-11-19", end_date: "2027-01-05", schedule: "Select nights: Nov 19 to 22, 27 to 29; Dec 3 to 6; Jan 3, 5", times: "7 PM", price: "unannounced", event_name: "V", city: "Orlando", primary_rail: "lights" });
  ok(real.select_nights === true && real.occurrence_dates && real.occurrence_dates.length === 13, "a real select-nights schedule keeps every listed night");
  const uniRow = RAW.find((r) => r.id === "universal-holidays-2026");
  const uniEvent = uniRow ? researchEvent(uniRow) : null;
  ok(!!uniEvent && uniEvent.select_nights === false && !uniEvent.occurrence_dates, "the real Universal Holidays row reads as nightly, not select nights");
  const t = parseResearchTimes("5:30 PM to 9:30 PM CT");
  ok(t.start_time === "17:30:00" && t.end_time === "21:30:00" && t.timezone === "America/Chicago", "times parse, and a Central Time row keeps its zone");
  const jan = cards.find((c) => c.end_date && c.end_date >= "2027-01-01");
  ok(!!jan, "a listing that runs into January 2027 is published");
}

// ── 8c. No dashes in user facing copy (owner rule) ──────────────────────────
{
  ok(CHRISTMAS_DASH_RX.test("in the dark \u2014 included") && CHRISTMAS_DASH_RX.test("5pm\u201310pm") && CHRISTMAS_DASH_RX.test("Dec 5 - 6") && CHRISTMAS_DASH_RX.test("6-9 PM") && !CHRISTMAS_DASH_RX.test("Flora-Bama day-of drive-thru"), "the dash probe catches em, en, spaced and range hyphens, and spares a hyphen inside a word");
  ok(christmasCopy("Millions of lights and coasters in the dark \u2014 included with admission.") === "Millions of lights and coasters in the dark, included with admission." && christmasCopy("Sat \u00b7 5pm\u20139:30pm") === "Sat \u00b7 5pm to 9:30pm" && christmasCopy("Nov 13 \u2013 Jan 4") === "Nov 13 to Jan 4", "christmasCopy turns punctuation dashes into words");
  // The source: every user facing field of every shown research row (published and watchlist).
  const FIELDS = ["event_name", "venue_name", "why", "schedule", "times", "price", "missing", "parking_access", "accessibility", "age", "organizer"];
  const srcBad = RAW.filter((r) => r.state !== "excluded").flatMap((r) => FIELDS.filter((k) => typeof r[k] === "string" && CHRISTMAS_DASH_RX.test(r[k])).map((k) => r.id + "." + k));
  ok(srcBad.length === 0, `the research data has no punctuation dash in a user facing field (${srcBad.slice(0, 5).join(", ")})`);
  // The output: every string a card, a chip or an event page shows.
  const shown = (c) => [c.title, c.hook, c.take, c.venue, c.schedule_note, c.price_label, c.audience_label, c.when?.label, c.when?.value, ...christmasCardChips(c, TODAY).flatMap((x) => [x.label, x.title])];
  const cardBad = cards.flatMap((c) => shown(c).filter((t) => typeof t === "string" && CHRISTMAS_DASH_RX.test(t)).map((t) => c.id + ": " + t.slice(0, 50)));
  ok(cardBad.length === 0, `no card, chip or badge shows a punctuation dash (${cardBad.slice(0, 4).join(" | ")})`);
  const town = cards.find((c) => c.id === "christmas-town-2026");
  ok(town && town.hook === "Millions of lights and coasters in the dark, included with admission.", "a wf_events hook with an em dash is shown without it (Christmas Town)");
  const pages = CHRISTMAS_PUBLISHED_RESEARCH.slice(0, 400).map((r) => christmasPageRow(r)).concat(merged.filter((m) => m.christmas_research_id && !m.christmas_excluded).map((m) => christmasPageRow(m)));
  const pageFixture = christmasPageRow({ ...merged.find((m) => m.event_id === "christmas-town-2026"), skip_if: "You hate theme-park pricing \u2014 the event is included.", fun_fact: "Since 2001 \u2013 every year." });
  ok(!CHRISTMAS_DASH_RX.test(pageFixture.skip_if) && !CHRISTMAS_DASH_RX.test(pageFixture.fun_fact) && /theme-park/.test(pageFixture.skip_if), "wf_events page copy (skip_if, fun_fact) loses its dashes and keeps hyphenated words");
  const tpl = read("app/florida-events/[slug]/page.js").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  ok(!/Official site \u2014|go with \u2014|\} \u2014 \$\{eventDatesLabel/.test(tpl), "the event page template text (official site line, share ask, share and OG titles) has no em dash (static)");
  const pageBad = pages.flatMap((p) => [p.when_label, p.schedule_note, p.card_hook, p.venue, p.christmas_price_line, p.audience_label, p.skip_if, p.fun_fact].filter((t) => typeof t === "string" && CHRISTMAS_DASH_RX.test(t)).map((t) => p.event_id + ": " + t.slice(0, 50)));
  ok(pageBad.length === 0, `no Christmas event page fact shows a punctuation dash (${pageBad.slice(0, 4).join(" | ")})`);
  ok(/e\.christmas_research_id \? " to " : "\u2013"/.test(read("app/florida-events/[slug]/page.js")), "the event page time range reads \"to\" on Christmas listings (static)");
  const ui = ["app/components/ChristmasBrowse.js", "app/christmas-in-florida/page.js", "lib/christmasBrowse.js", "lib/christmasCardCopy.js"].map((f) => read(f).replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, ""));
  const strings = ui.flatMap((src) => src.match(/"[^"\n]{3,}"|`[^`\n]{3,}`|>[^<>{}\n]{3,}</g) || []).filter((t) => /[\u2013\u2014]| - /.test(t) && !/RX|regex|replace/.test(t));
  ok(strings.length === 0, `the new browse copy has no punctuation dash (${strings.slice(0, 3).join(" | ")})`);
}

// ── 10. Fable audit fixes (2026-10-13) ──────────────────────────────────────
{
  // 1. The state decides: a confirmed season with no official dates is never dated.
  const undatedIds = new Set(RAW.filter((r) => r.state === "confirmed_season_undated").map((r) => r.id));
  const datedUndated = CHRISTMAS_PUBLISHED_RESEARCH.filter((r) => undatedIds.has(r.event_id) && (r.start_date || r.end_date || !r.season_undated));
  ok(datedUndated.length === 0, `no published listing whose state is confirmed_season_undated carries a date (${datedUndated.map((r) => r.event_id).slice(0, 4).join(", ")})`);
  const datedUndatedCards = cards.filter((c) => undatedIds.has(c.christmas_research_id) && (c.start_date || c.end_date || c.when?.value !== "Dates TBA"));
  ok(datedUndatedCards.length === 0, `no card from a confirmed_season_undated row shows a date (${datedUndatedCards.map((c) => c.id).slice(0, 4).join(", ")})`);
  const thirdParty = researchEvent({ id: "x-undated", state: "confirmed_season_undated", start_date: "2026-12-12", end_date: "2026-12-12", schedule: "Dec 12 per a third party", times: "6 PM", price: "unannounced", event_name: "X", city: "Naples", primary_rail: "parades" });
  ok(thirdParty.season_undated === true && thirdParty.start_date === null && thirdParty.end_date === null, "a third party date on an undated row is never published as the date");
  // Light Up Sistrunk left this list on Dec 16, 2026: the city of Fort Lauderdale page now prints the date itself.
  const sistrunk = CHRISTMAS_PUBLISHED_RESEARCH.find((r) => r.event_id === "light-up-sistrunk-2026");
  ok(sistrunk && sistrunk.christmas_state === "confirmed_dated" && sistrunk.start_date === "2026-12-04", "Light Up Sistrunk carries the official city date (Dec 4, 2026)");
  for (const id of ["high-springs-christmas-parade-2026", "high-springs-tree-lighting-2026"]) {
    const r = RAW.find((x) => x.id === id);
    ok(r && r.start_date === null && r.end_date === null && /per third party, not official/.test(r.schedule), `${id}: the third party date is text only, marked "per third party, not official"`);
  }
  const fst = CHRISTMAS_PUBLISHED_RESEARCH.find((r) => r.event_id === "fst-blunderful-life-2026");
  ok(fst && fst.christmas_state === "confirmed_dated" && fst.start_date === "2026-11-28" && fst.end_date === "2026-12-19", "It's a Blunderful Life is dated from the official FST page (Nov 28 to Dec 19)");
  // 2. Price words that say free, in both directions.
  for (const [p, label] of [["complimentary per tourism site", "Free"], ["photos complimentary", "Free"], ["Parade free; kids activity band $5", "Free to watch"], ["$0 to $20 listed", "Free option"]]) {
    const r = researchPrice(p);
    ok(r.kind === "free" && r.is_free === true && r.label === label, `"${p}" is free ("${label}") because the text says so`);
  }
  for (const p of ["complimentary (2025 listing)", "not complimentary", "$10 to $20", "parade route announced", "free parking, admission unannounced", "unannounced"]) {
    ok(researchPrice(p).is_free !== true, `"${p}" is never free`);
  }
  // 3. An opened run with no published closing date stays open, labelled, never invented.
  const lane = CHRISTMAS_PUBLISHED_RESEARCH.find((r) => r.event_id === "christmas-lane-plant-city-2026");
  ok(lane && lane.start_date === "2026-11-27" && lane.end_date === "2026-12-24" && lane.closing_unannounced !== true, "Christmas Lane opens Nov 27 and the organizer page now ends the nightly run on Dec 24");
  const laneCard = cards.find((c) => c.christmas_research_id === "christmas-lane-plant-city-2026");
  ok(laneCard && !christmasHonestyChips(laneCard, TODAY).some((x) => x.label === "Closing date not announced"), "its card no longer says the closing date is unannounced");
  ok(christmasPageRow(lane).when_label === "Nov 27, 2026 to Dec 24, 2026", "its page uses the published Nov 27 to Dec 24 run");
  const live = (today) => composeChristmasIntentRails(cards, [], { lat: 28.0158, lng: -82.1183, today }).rails.find((r) => r.id === "lights").cards.some((c) => c.christmas_research_id === "christmas-lane-plant-city-2026");
  ok(live("2026-12-20") && !live("2026-12-25") && !live("2027-01-06"), "the published run is still on Dec 20 and off on Dec 25");
  const weekly = researchEvent({ id: "x-weekly", state: "confirmed_dated", start_date: "2026-11-27", end_date: null, schedule: "Opens Nov 27; Thursdays to Sundays", times: "6 PM", price: "unannounced", event_name: "Y", city: "Naples", primary_rail: "lights" });
  const single = researchEvent({ id: "x-single", state: "confirmed_dated", start_date: "2026-12-05", end_date: null, schedule: "single date", times: "6 PM", price: "unannounced", event_name: "Z", city: "Naples", primary_rail: "parades" });
  ok(weekly.end_date === null && weekly.closing_unannounced === true && single.end_date === "2026-12-05" && !single.closing_unannounced, "a weekly run keeps an open end; a single date ends that day");
  // 4. The page and the API share one 10 minute cache keyed by the normalized filters.
  let reads = 0;
  const fetchRows = async () => { reads += 1; return DB; };
  const t0 = 1_800_000_000_000;
  const a1 = await christmasBrowseCached(parseChristmasBrowseQuery({ region: "Tampa Bay" }), TODAY, fetchRows, { fetchPlaces: async () => [], now: t0 });
  const a2 = await christmasBrowseCached(parseChristmasBrowseQuery({ region: "Tampa Bay" }), TODAY, fetchRows, { fetchPlaces: async () => [], now: t0 + 60_000 });
  const b1 = await christmasBrowseCached(parseChristmasBrowseQuery({ region: "Panhandle" }), TODAY, fetchRows, { fetchPlaces: async () => [], now: t0 + 61_000 });
  ok(reads === 1 && a2.cached === true && a1.page.total === a2.page.total && b1.page.total !== a1.page.total, "two requests with the same filters inside 10 minutes read wf_events once; a different filter is its own page");
  await christmasBrowseCached(parseChristmasBrowseQuery({ region: "Tampa Bay" }), TODAY, fetchRows, { fetchPlaces: async () => [], now: t0 + CHRISTMAS_BROWSE_TTL_MS + 5_000 });
  ok(reads === 2 && CHRISTMAS_BROWSE_TTL_MS === 600_000, "after 10 minutes the listings are read again");
  ok(/browse = christmasBrowseCached,/.test(read("lib/christmasPageData.js")) && /browse\(query, today, readChristmasEventRows\)/.test(read("lib/christmasPageData.js")) && /cachedCuratedEventList\("christmasEvents"/.test(read("lib/christmasEventRows.js")) && /await christmasPageData\(\)/.test(read("app/christmas-in-florida/page.js")) && /christmasBrowseCached\(query, today, \(\) => fetchCuratedEvents/.test(read("app/api/christmas/browse/route.js")), "the page and the API both read through christmasBrowseCached (static)");
  // 5. Every published detailHref resolves through the page lookup, collisions included.
  const bySlug = new Map(DB.map((r) => [r.slug, r]));
  const unresolved = cards.filter((c) => c.detailHref).filter((c) => {
    const slug = c.detailHref.replace("/florida-events/", "");
    return !christmasEventPageRow(bySlug.get(slug) || null, slug);
  });
  // A research row claimed by a wf_events row (CHRISTMAS_DB_RESEARCH_IDS) moves
  // its card onto the database page: in production pageSlugs links it, here it
  // must resolve through that row. Both kinds count toward the floor, so a
  // legit duplicate claim (SEO engine 2026-12-11, 11 claims) never reads as a
  // lost page. Stricter than the old 400 research floor: EVERY card must now
  // resolve one way or the other, and there must be at least 600 of them.
  const researchLinked = cards.filter((c) => c.detailHref).length;
  const dbLinked = cards.filter((c) => !c.detailHref && bySlug.has(c.id) && christmasEventPageRow(bySlug.get(c.id), c.id)).length;
  // December 25, 2026: 57 research cards moved onto their wf_events page (duplicate sweep), so the research floor is 300.
  ok(researchLinked >= 300 && researchLinked + dbLinked === cards.length && cards.length >= 600 && unresolved.length === 0, `every card resolves to a page (${unresolved.map((c) => c.detailHref).slice(0, 3).join(", ")}; ${researchLinked} research + ${dbLinked} wf_events of ${cards.length})`);
  const victim = CHRISTMAS_PUBLISHED_RESEARCH.find((r) => !isDbClaimedResearchId(r.event_id) && !r.season_undated);
  const squatter = { event_id: "other-event-2026", slug: victim.slug, event_name: "A different event", city: "Elsewhere", start_date: "2026-11-01", end_date: "2026-11-01", event_status: "scheduled", source_tier: 1, verification_confidence: "high", card_hook: "x", tags: [] };
  const collided = mergeChristmasResearch([squatter]).find((r) => r.event_id === victim.event_id);
  const href = christmasEventCard(collided, { today: TODAY, pageSlugs: new Set([victim.slug]) }).detailHref;
  ok(collided.slug === victim.slug + CHRISTMAS_SLUG_SUFFIX && href === "/florida-events/" + victim.slug + CHRISTMAS_SLUG_SUFFIX && christmasEventPageRow(null, victim.slug + CHRISTMAS_SLUG_SUFFIX)?.event_id === victim.event_id, "a slug collision moves the research page to the suffixed slug, and the card links there and the page resolves it");
  const sm = christmasResearchSitemapRows("https://x", TODAY, new Set([victim.slug]));
  ok(sm.some((r) => r.url === "https://x/florida-events/" + victim.slug + CHRISTMAS_SLUG_SUFFIX) && !sm.some((r) => r.url === "https://x/florida-events/" + victim.slug), "the sitemap lists the same suffixed page, never the slug the other event owns");
}

// ── 11. Live fixes (2026-10-14, read only check of www.gowayfind.com) ───────
{
  // A. Every browse card whose slug has an event page links to it. Counted
  //    once per card over every listing; each slug resolved through the real
  //    page loader (christmasEventPageRow), never assumed.
  const listings = christmasBrowseListings(DB, TODAY);
  const bySlug = new Map(DB.map((r) => [r.slug, r]));
  const hasPage = (c) => !!c.slug && !!christmasEventPageRow(bySlug.get(c.slug) || null, c.slug);
  const withPage = listings.filter(hasPage);
  const internal = listings.filter((c) => c.detailHref === "/florida-events/" + c.slug);
  const hrefCount = new Map();
  for (const c of internal) hrefCount.set(c.detailHref, (hrefCount.get(c.detailHref) || 0) + 1);
  const dbMerged = listings.filter((c) => bySlug.has(c.slug) && c.christmas_research_id);
  const offSite = withPage.filter((c) => c.detailHref !== "/florida-events/" + c.slug);
  ok(dbMerged.length >= 20, `positive control: the fixture holds merged wf_events browse cards (${dbMerged.length})`);
  ok(offSite.length === 0 && internal.length === withPage.length && [...hrefCount.values()].every((n) => n === 1),
    `every browse card whose slug has an event page links to it, exactly once each (${internal.length} internal of ${listings.length} cards, ${withPage.length} with a page; off site: ${offSite.map((c) => c.slug).slice(0, 4).join(", ")})`);
  ok(withPage.length === listings.length, `every browse listing has an event page (${withPage.length} of ${listings.length})`);
  const page1 = christmasBrowsePage(listings, parseChristmasBrowseQuery({ q: "Palm Beach Holiday Boat Parade" }), TODAY).cards.find((c) => c.slug === "palm-beach-holiday-boat-parade-2026");
  ok(page1 && page1.detailHref === "/florida-events/palm-beach-holiday-boat-parade-2026", "the browse JSON sends the merged wf_events card with its internal link");

  // B. The corrections: card, page row, pin and directions say one place.
  //    The wf_events fixture carries the live staging address, which the old
  //    page sent to Apple Maps.
  const staging = { "cocoa-beach-holiday-boat-parade-2026": "Marker 101, Banana River, Cocoa Beach, FL 32931", "winter-park-christmas-parade-2026": "Park Ave, Winter Park, FL 32789" };
  const fixDb = DB.map((r) => (staging[r.event_id] ? { ...r, address: staging[r.event_id], lat: 28.59631, lng: -81.3511 } : r));
  const fixListings = christmasBrowseListings(fixDb, TODAY);
  const fixCards = mergeChristmasResearch(fixDb).filter((e) => isTrusted(e) && christmasEventRail(e)).map((e) => christmasEventCard(enrichChristmasEvent(e, new Map()), { today: TODAY }));
  for (const [rid, fix] of Object.entries(CHRISTMAS_RESEARCH_CORRECTIONS)) {
    const dbId = Object.keys(CHRISTMAS_DB_RESEARCH_IDS).find((k) => CHRISTMAS_DB_RESEARCH_IDS[k] === rid);
    const db = fixDb.find((r) => r.event_id === dbId);
    const line = christmasCorrectionPlaceLine(fix);
    const label = fix.viewing + ": " + line;
    const card = fixCards.find((c) => c.id === dbId);
    const browse = fixListings.find((c) => c.id === dbId);
    const row = await christmasAwareEventBySlug(db.slug, { fetchRow: async () => db });
    const dirs = appleDirectionsUrl(row) || "";
    const daddr = decodeURIComponent((/daddr=([^&]*)/.exec(dirs) || [])[1] || "");
    const q = decodeURIComponent((/[?&]q=([^&]*)/.exec(dirs) || [])[1] || "");
    ok(card && browse && card.venue === label && browse.venue === label && card.lat === fix.lat && card.lng === fix.lng && browse.lat === fix.lat, `${dbId}: rail and browse cards say "${label}" at the corrected pin`);
    ok(row && row.venue === fix.place && row.address === fix.address && row.city === fix.city && row.viewing_label === label && row.lat === fix.lat && row.lng === fix.lng, `${dbId}: the page row carries the same place, street, town, label and pin`);
    const otherDirectionsText = decodeURIComponent(dirs).replace(fix.place, "");
    const expectedPrefix = fix.address.includes(", " + fix.city + ",") ? fix.address : fix.address + ", " + fix.city;
    ok(daddr === addressLine(row) && daddr.startsWith(expectedPrefix) && q === fix.place && !/Marker|Banana River|Intracoastal|Hugh Taylor Birch/.test(otherDirectionsText), `${dbId}: the directions go to "${fix.place}", "${daddr}" (${dirs.slice(0, 90)})`);
  }
  const winterfest = christmasEventPageRow({ ...DB.find((r) => r.event_id === "winterfest-boat-parade-2026"), insider_tip: "Old grandstand at Hugh Taylor Birch State Park", pairing: "Dinner beforehand" }, "winterfest-boat-parade-fort-lauderdale-2026");
  ok(winterfest.venue === "Las Olas Intracoastal Promenade Park" && winterfest.address === "80 Las Olas Circle" && winterfest.lat === 26.1197833 && winterfest.lng === -80.1080812 && winterfest.place_id === null, "Winterfest directions use the exact organizer viewing point and street without the waterway's place ID");
  ok(winterfest.christmas_price_line === "Ticketed viewing area" && /gates.*4 PM/i.test(winterfest.insider_tip) && /6:30 PM/.test(winterfest.insider_tip) && /food vendors/.test(winterfest.pairing) && !/Hugh Taylor Birch/.test(winterfest.insider_tip), "the public Winterfest row distinguishes the viewing ticket, gate time and boats' expected arrival");
  // The fifth correction, Fort Myers Beach: watchlist, so no card anywhere,
  // and its page row's directions agree with its own pin and venue.
  const fmbDb = { event_id: "fort-myers-beach-christmas-boat-parade-2026", slug: "fort-myers-beach-christmas-boat-parade-2026", event_name: "Fort Myers Beach Christmas Boat Parade", city: "Fort Myers Beach", state: "FL", venue: "North Matanzas Pass", address: null, lat: 26.46465, lng: -81.96484, start_date: "2026-12-05", end_date: null, start_time: "18:00:00", event_status: "scheduled", source_tier: 1, verification_confidence: "medium", card_hook: "Lit-up shrimp boats glide down Matanzas Pass.", why_go: "Watchable free from most of the bay side \u2014 no ticket, no gate.", schedule_note: "Parade runs 6-8 p.m.", is_free: true, tags: [] };
  const fmbRow = await christmasAwareEventBySlug(fmbDb.slug, { fetchRow: async () => fmbDb });
  ok(!fixCards.some((c) => c.id === fmbDb.event_id) && !christmasBrowseListings([...fixDb, fmbDb], TODAY).some((c) => c.id === fmbDb.event_id), "Fort Myers Beach: no rail card and no browse card");
  ok(fmbRow && appleDirectionsUrl(fmbRow) === "https://maps.apple.com/?daddr=26.46465,-81.96484&dirflg=d&q=North%20Matanzas%20Pass", "Fort Myers Beach: its page pin and directions agree");

  // C. The year is said once.
  ok(eventTitleWithYear("Cocoa Beach Holiday Boat Parade 2026", 2026) === "Cocoa Beach Holiday Boat Parade 2026" && eventTitleWithYear("Cocoa Beach Holiday Boat Parade 2026", "2026") === "Cocoa Beach Holiday Boat Parade 2026", "a name ending in its year keeps one year (number or string)");
  ok(eventTitleWithYear("Holiday Lights in the Gardens", "2026") === "Holiday Lights in the Gardens 2026" && eventTitleWithYear("Light Up 2026 Gala", 2026) === "Light Up 2026 Gala 2026" && eventTitleWithYear("Night Parade 12026", 2026) === "Night Parade 12026 2026" && eventTitleWithYear("Tree Lighting (2026)", 2026) === "Tree Lighting (2026)" && eventTitleWithYear("X", null) === "X", "otherwise the year is appended (controls: mid title year, a longer number, a bracketed year, no year)");
  const doubled = [...merged, fmbDb].map((e) => christmasEventPageRow(e, e.slug) || e).filter((r) => r && r.event_name).map((r) => eventTitleWithYear(r.event_name, r.year || "2026")).filter((t) => /\b(\d{4}) \1$/.test(t));
  const cocoaName = DB.find((r) => r.event_id === "cocoa-beach-holiday-boat-parade-2026")?.event_name || "";
  ok(/ 2026$/.test(cocoaName) && /\b(\d{4}) \1$/.test(cocoaName + " 2026"), "positive control: the Cocoa Beach name already ends in 2026, so a plain append would double it");
  ok(doubled.length === 0, `no Christmas event page title repeats its year (${doubled.slice(0, 3).join(" | ")})`);
  const pageSrc = read("app/florida-events/[slug]/page.js").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
  ok(!/\$\{e\.event_name\} \$\{e\.year\}/.test(pageSrc) && (pageSrc.match(/eventTitleWithYear\(e\.event_name, e\.year\)/g) || []).length === 3 && /const title = eventSeoTitle\(e\);/.test(pageSrc) && /const base = eventTitleWithYear\(eventSearchName\(e\.event_name\), e\.year\);/.test(read("lib/eventSeoTitle.js")), "the page titles (answer box, share, footer share, and metadata through lib/eventSeoTitle.js) all use eventTitleWithYear (static)");

  // D. Watchlist twins: page stays, says 2026 not confirmed yet, no date, no
  //    Event JSON-LD, no dash, not in the sitemap. Every wf_events row whose
  //    research twin is not published.
  const canon = new Map(CHRISTMAS_RESEARCH_CANONICAL.map((r) => [r.id, r]));
  const twinIds = Object.entries(CHRISTMAS_DB_RESEARCH_IDS).filter(([, rid]) => { const r = canon.get(CHRISTMAS_RESEARCH_ALIASES[rid] || rid); return r && !CHRISTMAS_PUBLISHED_STATES.includes(r.state); }).map(([dbId]) => dbId);
  // The zoo festival and Sanford street parade are distinct non-published twins.
  ok(twinIds.length === 7 && twinIds.includes("sanford-holiday-parade-of-lights-2026") && twinIds.includes("asian-lantern-festival-central-florida-zoo-2026") && twinIds.includes("fort-myers-beach-christmas-boat-parade-2026") && !twinIds.includes("lights-4-hope-drive-thru-light-show-2026") && !twinIds.includes("zootampa-christmas-wild-2026"), `the twin probe finds the known twins (${twinIds.length}: Fort Myers Beach remains; Lights 4 Hope and ZooTampa are published)`);
  const twinRow = (id) => ({ ...fmbDb, event_id: id, slug: id === "zootampa-christmas-wild-2026" ? "zootampa-christmas-in-the-wild-2026" : id, event_name: "Twin " + id + " 2026", year: 2026, start_date: "2026-12-05", end_date: "2026-12-06", last_verified_at: "2026-10-06T00:00:00Z" });
  const twins = twinIds.map(twinRow);
  for (const db of twins) {
    const row = await christmasAwareEventBySlug(db.slug, { fetchRow: async () => db });
    const shown = [row?.when_label, row?.schedule_note, row?.card_hook, row?.why_go, row?.venue, row?.christmas_price_line, row?.event_name];
    ok(row && row.christmas_watchlist === true && row.when_label === CHRISTMAS_WATCHLIST_PAGE_LINE && /^2026 not confirmed yet\./.test(row.schedule_note), `${db.event_id}: the page stays and says "${CHRISTMAS_WATCHLIST_PAGE_LINE}"`);
    ok(row && row.start_date === null && row.end_date === null && row.start_time === null && row.end_time === null && !row.occurrence_dates && !row.season_undated, `${db.event_id}: no date or time claim (so no Event JSON-LD)`);
    ok(row && row.is_free !== true && row.christmas_price_line && !shown.some((t) => typeof t === "string" && CHRISTMAS_DASH_RX.test(t)), `${db.event_id}: no unconfirmed free, no punctuation dash (${shown.filter((t) => typeof t === "string" && CHRISTMAS_DASH_RX.test(t)).join(" | ")})`);
    ok(isChristmasWatchlistTwin(db), `${db.event_id}: recognised as a watchlist twin`);
  }
  ok(/const ld = e\.season_undated \|\| !e\.start_date \? null : eventJsonLd\(e/.test(pageSrc), "the page emits Event JSON-LD only with a start_date (static)");
  const control = { ...fmbDb, event_id: "db-only-market-2026", slug: "db-only-market-2026", event_name: "Holiday Market" };
  const smAll = floridaEventSitemapRows([...twins, control, ...DB.filter((r) => r.event_id === "christmas-town-2026")], "https://x", { now: new Date("2026-10-13T12:00:00Z") });
  const smKept = withoutChristmasWatchlistTwins(smAll, [...twins, control], "https://x");
  ok(twins.every((t) => smAll.some((r) => r.url === "https://x/florida-events/" + t.slug)), `positive control: before the filter the twins are sitemap rows (${smAll.length})`);
  ok(twins.every((t) => !smKept.some((r) => r.url === "https://x/florida-events/" + t.slug)) && smKept.some((r) => r.url === "https://x/florida-events/db-only-market-2026") && smKept.some((r) => r.url === "https://x/florida-events/christmas-town-2026"), `the sitemap drops every twin (${twins.length}) and keeps the other events`);
  ok(/withoutChristmasWatchlistTwins\(events, eventRows, SITE_URL\)/.test(read("app/sitemap.js")), "app/sitemap.js filters the wf_events rows through withoutChristmasWatchlistTwins (static)");

  // E. Florida Botanical Gardens ends Jan 3, 2027. Re-read 2026-11-22:
  //    the header and the Nightly Illumination block both say Jan 3.
  const fbg = CHRISTMAS_PUBLISHED_RESEARCH.find((r) => r.event_id === "florida-botanical-gardens-holiday-lights-2026");
  const fbgRaw = RAW.find((r) => r.id === "florida-botanical-gardens-holiday-lights-2026");
  ok(fbg && fbg.start_date === "2026-11-27" && fbg.end_date === "2027-01-03" && /Jan 3, 2027/.test(fbgRaw.evidence_quote), "Florida Botanical Gardens runs Nov 27, 2026 to Jan 3, 2027, with the evidence quote recorded");
}

// ── 9. Server only ──────────────────────────────────────────────────────────
{
  // Source exclusions apply to directory names, not an absolute path that
  // would exclude every descendant of a build rooted inside .next.
  const walkSource = (dir, out = []) => { for (const n of readdirSync(dir)) { const f = path.join(dir, n); const st = statSync(f); if (st.isDirectory()) { if (!["node_modules", ".next", ".wf-jsx"].includes(n)) walkSource(f, out); } else if (/\.m?js$/.test(n)) out.push(f); } return out; };
  const walkProductionJs = (dir, out = []) => { for (const n of readdirSync(dir)) { const f = path.join(dir, n); const st = statSync(f); if (st.isDirectory()) walkProductionJs(f, out); else if (/\.js$/.test(n)) out.push(f); } return out; };
  // Research-only FIELD markers (data/christmas-2026-research.json working
  // notes). A row slug used to stand in here, but event slugs are public: the
  // Dec 5 Google Maps photo batch keys the shipped photo map
  // (lib/christmasStaticGalleryAdditions.js) by that same slug, which is a
  // photo, not research, and turned this check red with no leak.
  const RESEARCH_IN_CLIENT = /evidence_quote|coord_source|other_sources|US Census 2023 Gazetteer/;
  const EXPECTED_CLIENT_ROUTES = ["/page", "/christmas-in-florida/page"];
  // Shared by real build verification and the fail proofs below. Route-owned
  // entry chunks establish coverage independently of user-facing copy.
  const productionResearchCheck = (manifest, sources) => {
    const errors = [], expected = new Set();
    if (!manifest || typeof manifest !== "object" || !manifest.pages || typeof manifest.pages !== "object" || !Object.keys(manifest.pages).length) errors.push("missing or empty app build manifest");
    for (const route of EXPECTED_CLIENT_ROUTES) {
      const entries = manifest?.pages?.[route];
      if (!Array.isArray(entries) || !entries.length || entries.some((entry) => typeof entry !== "string")) {
        errors.push(`missing or empty manifest route ${route}`);
        continue;
      }
      const js = entries.filter((entry) => /\.js$/.test(entry));
      const entryPrefix = `static/chunks/app${route.replace(/\/page$/, "/page-")}`;
      if (!js.some((entry) => entry.startsWith(entryPrefix) && !entry.slice(entryPrefix.length).includes("/"))) errors.push(`missing nested entry for ${route}`);
      for (const entry of js) {
        if (!entry.startsWith("static/chunks/") || entry.split("/").some((part) => part === ".." || part === ".")) errors.push(`invalid manifest chunk ${entry}`);
        expected.add(entry);
        if (!sources.has(entry)) errors.push(`missing scanned manifest chunk ${entry}`);
      }
    }
    if (sources.size <= 50) errors.push(`production corpus too small: ${sources.size}`);
    const hits = [...sources].filter(([, source]) => RESEARCH_IN_CLIENT.test(source)).map(([name]) => name);
    if (hits.length) errors.push("research data in production client chunks");
    return { errors, hits, expectedCount: expected.size };
  };
  const homeEntry = "static/chunks/app/page-fixture.js", christmasEntry = "static/chunks/app/christmas-in-florida/page-fixture.js";
  const fixtureManifest = { pages: { "/page": ["static/chunks/shared.js", homeEntry], "/christmas-in-florida/page": ["static/chunks/shared.js", christmasEntry] } };
  const fixtureSources = new Map(Array.from({ length: 51 }, (_, i) => [`static/chunks/fixture-${i}.js`, "export{};"]));
  for (const entry of ["static/chunks/shared.js", homeEntry, christmasEntry]) fixtureSources.set(entry, "export{};");
  ok(productionResearchCheck(fixtureManifest, fixtureSources).errors.length === 0, "production corpus positive control has both manifest routes and nested entries");
  for (const missing of [undefined, {}, { pages: {} }]) ok(productionResearchCheck(missing, fixtureSources).errors.includes("missing or empty app build manifest"), "missing or empty manifest fails the same production check");
  ok(productionResearchCheck({ pages: { ...fixtureManifest.pages, "/christmas-in-florida/page": [] } }, fixtureSources).errors.includes("missing or empty manifest route /christmas-in-florida/page"), "an empty expected route fails the production check");
  const omittedNested = new Map(fixtureSources); omittedNested.delete(christmasEntry);
  ok(omittedNested.size > 50 && productionResearchCheck(fixtureManifest, omittedNested).errors.includes(`missing scanned manifest chunk ${christmasEntry}`), "omitting a nested manifest chunk fails even with more than 50 scanned chunks");
  const leakedNested = new Map(fixtureSources); leakedNested.set(christmasEntry, 'const fixture = "evidence_quote";');
  const nestedLeakResult = productionResearchCheck(fixtureManifest, leakedNested);
  ok(nestedLeakResult.errors.includes("research data in production client chunks") && nestedLeakResult.hits.includes(christmasEntry), "research marker injected into a nested route chunk fails the same production check");
  const leakedUnreferenced = new Map(fixtureSources); leakedUnreferenced.set("static/chunks/app/other/deep/page-fixture.js", 'const fixture = "US Census 2023 Gazetteer";');
  const unreferencedLeakResult = productionResearchCheck(fixtureManifest, leakedUnreferenced);
  ok(unreferencedLeakResult.errors.includes("research data in production client chunks") && unreferencedLeakResult.hits.includes("static/chunks/app/other/deep/page-fixture.js"), "nested chunks outside the expected route references also fail the same production check on leaks");
  ok(productionResearchCheck(fixtureManifest, new Map([[homeEntry, "export{};"], [christmasEntry, "export{};"], ["static/chunks/shared.js", "export{};"]])).errors.some((error) => error.startsWith("production corpus too small:")), "manifest coverage cannot bypass the production corpus floor");
  const SERVER_ONLY = /christmasResearch|christmasBrowse|christmasCards|christmasEventPage|christmasDiscoveries2026|christmas-2026-research\.json/;
  const clients = walkSource(path.join(ROOT, "app")).concat(walkSource(path.join(ROOT, "lib"))).filter((f) => /^\s*["']use client["']/.test(readFileSync(f, "utf8")));
  const leaks = clients.filter((f) => SERVER_ONLY.test(readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "")));
  ok(clients.length > 20 && leaks.length === 0, `no client module imports the Christmas server data (${clients.length} client files scanned; leaks: ${leaks.map((f) => path.relative(ROOT, f)).join(", ")})`);
  ok(!/^\s*import/m.test(read("lib/christmasCardCopy.js")), "the client card copy imports nothing");
  // The data is read with fs at runtime: every route that reaches lib/christmasResearch.js
  // must trace the file (next.config.js outputFileTracingIncludes), or the deployed lambda has none.
  const cfg = read("next.config.js");
  for (const route of ["/api/events", "/api/events/christmas", "/api/christmas/browse", "/api/christmas/plan-votes", "/api/cron/affiliate-coverage", "/christmas-in-florida", "/florida-events/[slug]", "/sitemap.xml", "/api/cron/ai-why-go"]) {
    ok(cfg.includes(JSON.stringify(route) + ': ["./data/christmas-2026-research.json"]'), `next.config.js traces the research data into ${route}`);
  }
  ok(/readFileSync\(path\.join\(process\.cwd\(\), CHRISTMAS_RESEARCH_FILE\)/.test(read("lib/christmasResearch.js")) && !/christmas-2026-research\.json" with/.test(read("lib/christmasResearch.js")), "the module reads the file with fs (jsxLoad safe), never a JSON import");
  const importers = walkSource(path.join(ROOT, "app")).filter((f) => /from "[^"]*lib\/(?:christmasResearch|christmasBrowse|christmasCards|christmasEventPage)(?:\.js)?"/.test(readFileSync(f, "utf8"))).map((f) => path.relative(ROOT, f));
  const traced = { "app/api/events/christmas/route.js": 1, "app/api/christmas/browse/route.js": 1, "app/api/christmas/plan-votes/route.js": 1, "app/api/cron/affiliate-coverage/route.js": 1, "app/api/cron/ai-why-go/route.js": 1, "app/christmas-in-florida/page.js": 1, "app/florida-events/[slug]/page.js": 1, "app/sitemap.js": 1 };
  ok(importers.length >= 5 && importers.every((f) => traced[f]), `every app file that reaches the research data is a traced route (${importers.join(", ")})`);
  const chunks = path.join(ROOT, ".next/static/chunks");
  // Only a production build (.next/BUILD_ID) has production chunks; `next dev` output is skipped.
  if (existsSync(path.join(ROOT, ".next/BUILD_ID"))) {
    const files = existsSync(chunks) ? walkProductionJs(chunks) : [];
    const buildRoot = path.join(ROOT, ".next"), manifestPath = path.join(buildRoot, "app-build-manifest.json");
    let manifest;
    try { manifest = JSON.parse(readFileSync(manifestPath, "utf8")); } catch { /* Missing, empty or invalid manifests fail the shared coverage check. */ }
    const sources = new Map(files.map((f) => [path.relative(buildRoot, f).split(path.sep).join("/"), readFileSync(f, "utf8")]));
    const result = productionResearchCheck(manifest, sources);
    const controlLabel = CHRISTMAS_CARD_LABELS["popup-bars"];
    const control = typeof controlLabel === "string" && controlLabel.length > 0 && [...sources.values()].some((source) => source.includes(controlLabel));
    ok(result.errors.length === 0 && control, `no production client chunk carries the research data (${files.length} chunks swept; ${result.expectedCount} manifest-referenced route chunks covered; positive client control: ${control}; errors: ${result.errors.join(", ")}; hits: ${result.hits.join(", ")})`);
  } else console.log("  note: no production .next build here, the production chunk sweep runs after next build");
}

// Verified hospitality uses the poster projection, with truthful browse dates.
{
  const day = "2026-12-03";
  const claim = { name: "Browse Fixture", city: "Winter Park", place_id: "browse-fixture", status: "confirmed_2026", experience: "decorated_bar", season: ["christmas"], source_url: "https://example.com/christmas-2026", offering: "Christmas rooms and drinks.", checked_at: "2026-10-18", start_date: null, end_date: null, occurrence_dates: [] };
  const inventory = { place_id: claim.place_id, name: claim.name, lat: 28.59, lng: -81.36, status: "OPERATIONAL", excluded: false, photo_url: "/fixture-venue.jpg", signals: { rating: 4.8, reviews: 300 } };
  const listed = (patch = {}, venuePatch = {}) => christmasBrowseListings([], day, [{ ...inventory, ...venuePatch }], [{ ...claim, ...patch }]).filter((card) => card.kind === "place");
  const undated = listed();
  ok(undated.length === 1 && undated[0].detailHref === "/p/browse-fixture" && undated[0].season_undated === true, "hospitality browse uses exact owned identity and canonical /p detail with no invented dates");
  ok(filterChristmasBrowse(undated, parseChristmasBrowseQuery({ category: "popup-bars", undated: "1" }), day).length === 1 && filterChristmasBrowse(undated, parseChristmasBrowseQuery({ when: "dec" }), day).length === 0, "undated hospitality appears in its category and dates-pending filter, never in a date total");
  ok(filterChristmasBrowse(undated, parseChristmasBrowseQuery({ price: "free" }), day).length === 0 && filterChristmasBrowse(undated, parseChristmasBrowseQuery({ audience: "all-ages" }), day).length === 0, "hospitality invents neither free admission nor all-ages access");
  const dated = listed({ start_date: "2026-12-10", end_date: "2026-12-24", select_nights: false, experience: "themed_food_drink" });
  ok(filterChristmasBrowse(dated, parseChristmasBrowseQuery({ category: "dining", date: "2026-12-15" }), day).length === 1 && filterChristmasBrowse(dated, parseChristmasBrowseQuery({ date: "2026-12-25" }), day).length === 0, "dated menus enter dining and only the verified date range");
  const select = listed({ occurrence_dates: ["2026-12-05", "2026-12-12"] });
  ok(filterChristmasBrowse(select, parseChristmasBrowseQuery({ date: "2026-12-05" }), day).length === 1 && filterChristmasBrowse(select, parseChristmasBrowseQuery({ date: "2026-12-06" }), day).length === 0, "select-date hospitality filters on real occurrences even without a start_date");
  const unknownCalendar = listed({ start_date: "2026-11-18", select_nights: true });
  ok(filterChristmasBrowse(unknownCalendar, parseChristmasBrowseQuery({ date: "2026-12-25" }), day).length === 0, "a select-night club with no verified calendar does not claim service on Christmas Day");
  ok(["next7", "weekend"].every((when) => filterChristmasBrowse(unknownCalendar, parseChristmasBrowseQuery({ when }), "2026-12-24").length === 0), "an unknown select-night calendar cannot qualify for next7 or weekend service filters");
  ok(filterChristmasBrowse(unknownCalendar, parseChristmasBrowseQuery({ when: "dec" }), day).length === 1, "a month filter may retain the qualified seasonal envelope with its select-night disclosure");
  ok(["next7", "weekend"].every((when) => filterChristmasBrowse(select, parseChristmasBrowseQuery({ when }), day).length === 1), "verified occurrence dates can qualify for next7 and weekend filters");
  ok(listed({ end_date: "2026-12-02" }).length === 0 && listed({ occurrence_dates: ["2026-12-02"] }).length === 0 && listed({ status: "pending_2026" }).length === 0 && listed({}, { excluded: true }).length === 0, "past, exhausted, unconfirmed and excluded hospitality never enters browse");
  const duplicate = { event_id: "browse-fixture-event", slug: "browse-fixture-event", event_name: claim.name, card_hook: "Verified holiday rooms.", city: claim.city, place_id: claim.place_id, start_date: "2026-12-10", end_date: "2026-12-24", event_status: "scheduled", source_tier: 1, verification_confidence: "high", christmas_rail: "popup-bars", tags: ["christmas"] };
  const mergedBrowse = christmasBrowseListings([duplicate], day, [inventory], [claim, claim]);
  ok(mergedBrowse.filter((card) => card.place_id === claim.place_id).length === 1 && mergedBrowse.some((card) => card.id === duplicate.event_id), "the same takeover keeps its event identity; duplicate hospitality claims do not add a second card");
  const distinctParty = christmasBrowseListings([{ ...duplicate, event_id: "fixture-christmas-gala", slug: "fixture-christmas-gala", event_name: "Fixture Christmas Gala", tags: ["christmas", "party"], subcategory: "christmas-party" }], day, [inventory], [claim]);
  ok(distinctParty.filter((card) => card.place_id === claim.place_id).length === 2, "a distinct gala at the same venue does not hide its separately verified hospitality offering");
  ok(listed({ start_date: "2026-12-10", end_date: "2026-12-24", select_nights: true })[0].select_nights === true && listed({ start_date: "2026-12-10", end_date: "2026-12-24", select_nights: false })[0].select_nights === false, "browse preserves the helper's select-night and daily service distinction");
  const serialized = christmasBrowsePage(undated, parseChristmasBrowseQuery({}), day).cards[0];
  ok(serialized.kind === "place" && serialized.wfScore > 0 && serialized.take === claim.offering && serialized.sourceUrl === claim.source_url && serialized.seasonalWhen.includes("dates pending"), "serialization retains real place score, offering, proof source and truthful season chip");
  let eventReads = 0, placeReads = 0, failed = false;
  const fetchRows = async () => { eventReads += 1; return []; };
  const broken = async () => { placeReads += 1; throw new Error("inventory unavailable"); };
  try { await christmasBrowseCached(parseChristmasBrowseQuery({}), day, fetchRows, { now: 1_900_000_000_000, fetchPlaces: broken, catalog: [claim] }); } catch { failed = true; }
  const fetchPlaces = async (ids) => { placeReads += 1; ok(ids.length === 1 && ids[0] === claim.place_id, "owned fetch receives exactly eligible hospitality IDs"); return [inventory]; };
  const recovered = await christmasBrowseCached(parseChristmasBrowseQuery({}), day, fetchRows, { now: 1_900_000_000_001, fetchPlaces, catalog: [claim] });
  await christmasBrowseCached(parseChristmasBrowseQuery({ category: "popup-bars" }), day, fetchRows, { now: 1_900_000_000_002, fetchPlaces, catalog: [claim] });
  ok(failed && eventReads === 2 && placeReads === 2 && recovered.listings.some((card) => card.id === claim.place_id), "inventory failure is not cached; recovery includes hospitality and both owned reads are then reused");
}

{
  // Schedule notes join the schedule and the times. A schedule that already ends
  // a sentence must not gain a second stop ("December 25.. 6:30 p.m.", live Dec 9).
  const notes = RAW.map(researchEvent).filter(Boolean).map((e) => e.schedule_note || "");
  ok(notes.length > 0 && notes.every((n) => !/\.\.(?!\.)/.test(n)), "no research schedule note shows a doubled full stop");
  const taxi = christmasResearchEventBySlug("water-taxi-holiday-lights-cruise-2026");
  ok(taxi && taxi.schedule_note.includes("December 25. 6:30 p.m."), "the water taxi cruise note reads December 25. 6:30 p.m., one stop");
  ok(joinSentences(["Fridays and Saturdays", "6 to 9 p.m."]) === "Fridays and Saturdays. 6 to 9 p.m." && joinSentences(["Nightly", null, ""]) === "Nightly", "joinSentences still adds a stop between pieces that lack one and drops empty pieces");
}

console.log(`\ncheck-christmas-research: ${fail ? "FAIL" : "OK"}: ${pass} assertions (executed the merge, ${cards.length} cards, the browse, the event page loader and the composer for 17 cities on ${RAW.length} research rows)`);
process.exit(fail ? 1 : 0);
