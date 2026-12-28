#!/usr/bin/env node
// The Christmas page never shows one event twice (2026-11-12 duplicate sweep).
// 28 events had rendered as two cards: a wf_events row plus its own research
// twin, never linked. Asserted on the CALL of the real helpers:
//   1. each reviewed twin is linked, so the merge emits ONE card under the
//      wf_events id, and the retired research URL redirects to it;
//   2. the detector flags a real twin and leaves distinct look-alikes alone
//      (positive + negative controls), and the published research has none
//      unreviewed;
//   3. the DeFuniak update keeps its verified dates through the merge.
// The live database side runs every 30 minutes in the canary
// (scripts/check-christmas-twins-live.mjs).
import assert from "node:assert/strict";
import fs from "node:fs";
import { christmasStaticPhotos } from "../lib/christmasPlacePhotos.js";
import { christmasTicketmasterUrl } from "../lib/christmasTicketmaster.js";
import { reviewedStayDates } from "../lib/eventStayCalendars.js";
import { christmasBrowseListings } from "../lib/christmasBrowse.js";
import { christmasTicketsModel } from "../lib/christmasTickets.js";
import { CHRISTMAS_RESEARCH_ALIASES, CHRISTMAS_DB_RESEARCH_IDS, CHRISTMAS_PUBLISHED_RESEARCH, mergeChristmasResearch, isDbClaimedResearchId, christmasResearchEventBySlug, christmasResearchMatchForNewEvent, unclaimedSameIdResearchSlugs, christmasResearchSitemapRows, unclaimedResearchRowTwins } from "../lib/christmasResearch.js";
import { christmasEventPageRow, retiredChristmasEventTarget, CHRISTMAS_CLAIMED_RESEARCH_TARGETS } from "../lib/christmasEventPage.js";
import { findChristmasTwinCandidates, pairKey, REVIEWED_DISTINCT, christmasTwinFailureNote } from "../lib/christmasTwins.js";

import { eventJsonLd, eventDetailTicketAction } from "../lib/curatedEvents.js";
import { reminderFactsFor } from "../lib/eventReminderFacts.js";
import { eventSocialPosts } from "../lib/eventSocial.js";
import { HOLIDAYS_2026_GUIDES } from "../lib/guidesHolidays2026.js";

let checks = 0;
const ok = (c, m) => { assert.ok(c, m); checks += 1; };

// [wf_events id, research id] reviewed 2026-11-12 (docs/curation/christmas-duplicates-2026-11-12.md).
const FOLDED = [
  ["surfing-santas-of-cocoa-beach-2026", "surfing-santas-cocoa-beach-2026"],
  ["fishermens-village-holiday-festival-of-lights-2026", "fishermens-village-festival-of-lights-2026"],
  ["holiday-light-display-dorothy-b-oven-park-2026", "tallahassee-oven-park-lights-2026"],
  ["beach-home-for-the-holidays-panama-city-beach-2026", "beach-home-for-the-holidays-2026"],
  ["seaside-holiday-parade-turn-on-the-town-2026", "seaside-turn-on-the-town-2026"],
  ["fantasy-lights-festival-palm-coast-2026", "fantasy-lights-palm-coast-2026"],
  ["holiday-house-and-stroll-fort-myers-2026", "fort-myers-holiday-house-stroll-2026"],
  ["martin-county-christmas-boat-parade-2026", "martin-boat-parade-2026"],
  ["vero-beach-christmas-boat-parade-2026", "vero-boat-parade-2026"],
  ["cocoa-rockledge-holiday-parade-2026", "cocoa-rockledge-parade-festival-2026"],
  ["christmas-reflections-defuniak-springs-2026", "christmas-reflections-defuniak-2026"],
  ["the-mayors-hometown-christmas-venice-2026", "venice-mayors-hometown-christmas-2026"],
  ["lake-worth-beach-holiday-tree-lighting-2026", "lwb-tree-lighting-2026"],
  ["light-up-the-night-punta-gorda-tree-lighting-2026", "punta-gorda-light-up-the-night-2026"],
  ["luminary-holiday-stroll-sanibel-2026", "sanibel-luminary-holiday-stroll-2026"],
  ["tavares-christmas-parade-and-festival-2026", "tavares-christmas-parade-2026"],
  ["lake-worth-beach-holiday-parade-2026", "lwb-holiday-parade-2026"],
  ["key-west-art-and-historical-society-holiday-concert-and-bazaar-2026", "key-west-custom-house-concert-bazaar-2026"],
  ["christmas-on-the-coast-port-st-joe-2026", "port-st-joe-christmas-on-the-coast-2026"],
  ["holiday-on-the-harbor-carrabelle-2026", "carrabelle-holiday-on-the-harbor-2026"],
  ["christmas-island-style-street-parade-marco-island-2026", "marco-street-parade-2026"],
  ["st-lucie-county-christmas-boat-parade-2026", "st-lucie-boat-parade-2026"],
  ["christmas-boat-parade-on-naples-bay-2026", "naples-bay-christmas-boat-parade-2026"],
  ["enchanted-forest-of-trees-clermont-2026", "clermont-enchanted-forest-2026"],
  ["pslinlights-at-the-port-2026", "pslinlights-port-2026"],
  ["port-st-lucie-festival-of-lights-2026", "psl-festival-of-lights-2026"],
  ["marianna-christmas-in-wonder-land-2026", "marianna-christmas-in-wonderland-2026"],
  ["allison-christmas-spectacular-2026", "havana-allison-christmas-spectacular-2026"],
];
ok(FOLDED.length === 28, "28 reviewed twins");

const published = new Map(CHRISTMAS_PUBLISHED_RESEARCH.map((r) => [r.event_id, r]));
for (const [dbId, rid] of FOLDED) {
  ok(CHRISTMAS_DB_RESEARCH_IDS[dbId] === rid, `${dbId} is linked to its research twin ${rid}`);
  ok(isDbClaimedResearchId(rid), `${rid} is claimed`);
  ok(retiredChristmasEventTarget(rid) === dbId, `/florida-events/${rid} redirects to ${dbId}, got ${retiredChristmasEventTarget(rid)}`);
  ok(retiredChristmasEventTarget(dbId) === null, `the surviving ${dbId} is never itself redirected`);
  // The CALL: a wf_events row shaped like the live one merges into ONE row.
  const r = published.get(rid);
  ok(r, `${rid} is a published research listing`);
  const db = { event_id: dbId, slug: dbId, event_name: r.event_name, city: r.city, start_date: r.start_date, end_date: null, lat: r.lat, lng: r.lng };
  const merged = mergeChristmasResearch([db]);
  const hits = merged.filter((row) => row.event_id === dbId || row.event_id === rid);
  ok(hits.length === 1 && hits[0].event_id === dbId && hits[0].christmas_research_id === rid, `${dbId} + ${rid} merge into one card under ${dbId}`);
}

// December 25, 2026 duplicate sweep: coverage rows added under a new slug for
// listings the research already had (benchmark run, Dec 24: the Conch Tour
// Train tour on two pages, $32.25 and $34.95). Each folds into the kept
// wf_events page; the research URL redirects there and leaves the sitemap.
const FOLDED_DEC25 = [
  ["holiday-sights-festive-nights-tour-key-west-2026", "conch-train-holiday-lights-tour-2026"],
  ["garden-of-lights-heathcote-fort-pierce-2026", "heathcote-garden-of-lights-2026"],
  ["harbor-walk-of-lights-key-west-2026", "key-west-harbor-walk-of-lights-2026"],
  ["christmas-zoobilee-gulf-breeze-zoo-2026", "gulf-breeze-christmas-zoobilee-2026"],
  ["jingle-eve-orlando-2026", "jingle-eve-ivanhoe-2026"],
  ["christkindlmarkt-2026", "agc-christkindlmarkt-2026"],
  ["cape-coral-holiday-lighting-ceremony-2026", "cultural-park-theatre-holiday-lighting-2026"],
  ["north-port-poinsettia-parade-and-festival-2026", "north-port-poinsettia-parade-2026"],
  ["orlando-philharmonic-fierce-holiday-orlando-2026", "orlando-phil-fierce-holiday-2026"],
  ["jim-brickman-christmas-celebration-sarasota-2026", "van-wezel-jim-brickman-a-christmas-celebration-2026"],
  ["a-christmas-carol-ruth-eckerd-hall-clearwater-2026", "christmas-carol-ruth-eckerd-2026"],
  ["winter-wonder-williams-park-st-petersburg-2026", "winterwonder-stpete-2026"],
  ["oaks-by-the-bay-holiday-lights-panama-city-2026", "st-andrews-oaks-by-the-bay-lighting-2026"],
  ["pasco-celebration-of-lights-shady-hills-2026", "celebration-of-lights-concourse-2026"],
  ["community-nutcracker-jacksonville-2026", "communitynutcracker-jax-2026"],
  ["gumbo-limbo-aglow-boca-raton-2026", "boca-raton-gumbo-limbo-aglow-2026"],
  ["holiday-nights-celebration-sunset-walk-kissimmee-2026", "sunset-walk-holiday-nights-2026"],
  ["wonderland-circus-sarasota-2026", "utc-wonderland-circus-2026"],
  ["grand-boulevard-hometown-holiday-parade-2026", "grand-boulevard-holiday-parade-2026"],
  ["fernandina-black-friday-pajama-party-tree-lighting-2026", "fernandina-tree-lighting-2026"],
  ["whiteys-christmas-boat-parade-fleming-island-2026", "whiteys-boat-parade-2026"],
  ["mckee-jungle-lights-vero-beach-2026", "mckee-jungle-lights-2026"],
  ["grand-illuminations-naples-2026", "venetian-village-grand-illuminations-2026"],
  ["holiday-on-the-bay-naples-2026", "venetian-village-holiday-on-the-bay-2026"],
  ["palm-coast-tree-lighting-ceremony-2026", "palm-coast-tree-lighting-2026"],
  ["papa-joes-deck-the-hulls-boat-parade-islamorada-2026", "islamorada-deck-the-hulls-holiday-boat-parade-2026"],
  ["kikis-lighted-boat-parade-drone-show-little-torch-key-2026", "little-torch-key-kikis-lighted-boat-parade-2026"],
  ["holiday-hootenanny-busch-wildlife-sanctuary-jupiter-2026", "busch-hootenanny-2026"],
  ["nutcracker-magical-christmas-ballet-sarasota-2026", "van-wezel-nutcracker-magical-christmas-ballet-2026"],
  ["cartin-tarpon-christmas-golf-cart-parade-2026", "tarpon-springs-cartin-tarpon-golf-cart-parade-2026"],
  ["now-snowing-celebration-2026", "celebration-now-snowing-2026"],
  ["snowfest-lake-mirror-2026", "lakeland-snowfest-2026"],
  ["eden-gardens-christmas-candlelight-open-house-2026", "eden-gardens-christmas-luminaries-2026"],
  ["first-coast-nutcracker-jacksonville-symphony-2026", "firstcoastnutcracker-jaxsymphony-2026"],
  ["festival-of-trees-junior-league-space-coast-2026", "festival-of-trees-melbourne-2026"],
  ["oh-what-fun-holiday-festival-lake-nona-2026", "lake-nona-oh-what-fun-2026"],
  ["festival-of-trees-arc-tampa-bay-clearwater-2026", "clearwater-festival-of-trees-2026"],
  ["nutcracker-magical-christmas-ballet-fort-myers-2026", "bbmann-nutcracker-magical-christmas-ballet-2026"],
  ["jacksonville-symphony-holiday-pops-2026", "jaxsymphony-holidaypops-2026"],
  ["clearwater-bright-and-beautiful-tree-lighting-2026", "clearwater-bright-beautiful-tree-lighting-2026"],
  ["light-up-sistrunk-fort-lauderdale-2026", "light-up-sistrunk-2026"],
  ["miracle-on-34th-street-radio-play-tampa-2026", "tamparep-miracle-on-34th-street-2026"],
  ["a-christmas-carol-van-wezel-sarasota-2026", "van-wezel-a-christmas-carol-at-van-wezel-2026"],
  ["a-very-broadway-christmas-orlando-2026", "a-very-broadway-christmas-dr-phillips-2026"],
  ["naples-philharmonic-holiday-pops-2026", "artis-naples-holiday-pops-2026"],
  ["saint-augustine-ballet-nutcracker-2026", "staug-ballet-nutcracker-2026"],
  ["a-very-broadway-christmas-sarasota-2026", "van-wezel-a-very-broadway-christmas-2026"],
  ["st-lucie-ballet-nutcracker-stuart-2026", "stuart-lyric-nutcracker-2026"],
  ["stranahan-house-victorian-christmas-tours-fort-lauderdale-2026", "stranahan-victorian-christmas-2026"],
  ["dance-alive-nutcracker-gainesville-2026", "gainesville-nutcracker-phillips-center-2026"],
  ["winter-wonderland-at-the-ben-west-palm-beach-2026", "the-ben-winter-wonderland-2026"],
  ["cirque-musica-holiday-wonderland-sarasota-2026", "van-wezel-cirque-musica-holiday-wonderland-2026"],
  ["noche-buena-port-st-lucie-2026", "psl-noche-buena-2026"],
  ["we-three-kings-irish-dance-christmas-daytona-beach-2026", "we-three-kings-peabody-2026"],
  ["next-generation-ballet-nutcracker-tampa-2026", "ngb-nutcracker-straz-2026"],
  ["eola-wonderland-christmas-tree-show-2026", "lights-at-lake-eola-2026"],
  ["luminary-nights-at-the-jupiter-inlet-lighthouse-2026", "jupiter-luminary-nights-2026"],
];
ok(FOLDED_DEC25.length === 57, "57 reviewed twins in the December 25 sweep, got " + FOLDED_DEC25.length);
{
  const sitemapUrls = new Set(christmasResearchSitemapRows("https://gowayfind.com", "2026-12-01").map((r) => r.url));
  for (const [dbId, rid] of FOLDED_DEC25) {
    ok(CHRISTMAS_DB_RESEARCH_IDS[dbId] === rid && isDbClaimedResearchId(rid), `${dbId} claims ${rid}`);
    ok(retiredChristmasEventTarget(rid) === dbId && retiredChristmasEventTarget(dbId) === null, `/florida-events/${rid} redirects once to the kept ${dbId}`);
    ok(!sitemapUrls.has("https://gowayfind.com/florida-events/" + rid), `${rid} left the research sitemap`);
    const r = published.get(rid);
    ok(r, `${rid} is a published research listing`);
    const merged = mergeChristmasResearch([{ event_id: dbId, slug: dbId, event_name: r.event_name, city: r.city, start_date: r.start_date, end_date: r.end_date || null, lat: r.lat, lng: r.lng }]);
    const hits = merged.filter((row) => row.event_id === dbId || row.event_id === rid);
    ok(hits.length === 1 && hits[0].event_id === dbId && hits[0].christmas_research_id === rid, `${dbId} + ${rid} merge into one card under ${dbId}`);
  }
  // The three pairs the benchmark run named, by name.
  ok(retiredChristmasEventTarget("conch-train-holiday-lights-tour-2026") === "holiday-sights-festive-nights-tour-key-west-2026", "the Conch Tour Train research page redirects to the page checked Dec 24");
  ok(retiredChristmasEventTarget("heathcote-garden-of-lights-2026") === "garden-of-lights-heathcote-fort-pierce-2026", "Heathcote Garden of Lights has one page");
  ok(retiredChristmasEventTarget("key-west-harbor-walk-of-lights-2026") === "harbor-walk-of-lights-key-west-2026", "Key West Harbor Walk of Lights has one page");
  // The kept pages show ONE set of facts, the newest check (Dec 24 official reads).
  const keptPage = (id, name, city, start, end) => christmasEventPageRow({ event_id: id, slug: id, event_name: name, city, state: "FL", start_date: start, end_date: end, event_status: "scheduled" }, id);
  const conch = keptPage("holiday-sights-festive-nights-tour-key-west-2026", "Holiday Sights & Festive Nights Tour (Conch Tour Train)", "Key West", "2026-12-08", "2026-12-27");
  ok(/\$34\.95 adults/.test(conch?.christmas_price_line || "") && !/32\.25/.test(JSON.stringify(conch)), "the Conch Tour Train page shows $34.95 adults, never the old $32.25: " + conch?.christmas_price_line);
  const heath = keptPage("garden-of-lights-heathcote-fort-pierce-2026", "Garden of Lights at Heathcote Botanical Gardens", "Fort Pierce", "2026-12-04", "2026-12-28");
  ok(heath?.end_date === "2026-12-28" && /\$15 adults/.test(heath?.christmas_price_line || "") && /28/.test(heath?.schedule_note || heath?.when_label || ""), "Heathcote's page body matches its header: Dec 28 and the adult price: " + heath?.end_date + " " + heath?.christmas_price_line + " / " + heath?.schedule_note);
  ok(christmasStaticPhotos("holiday-sights-festive-nights-tour-key-west-2026")[0]?.src === christmasStaticPhotos("conch-train-holiday-lights-tour-2026")[0]?.src && christmasStaticPhotos("conch-train-holiday-lights-tour-2026").length > 0, "the kept Conch Tour Train page shows the reviewed gallery");
}

// What a research listing earned or knew follows it onto the kept page: the
// partner Ticketmaster night (the Sarasota Nutcracker, Dec 29) and the reviewed
// stay calendar (the Conch Tour Train nights), for every fold, not one id.
// The CALL: the kept wf_events row, merged as the page and the browse merge it.
{
  const day = "2026-12-25";
  let tmChecked = 0;
  for (const [dbId, rid] of FOLDED_DEC25) {
    const r = published.get(rid);
    const db = { event_id: dbId, slug: dbId, event_name: r.event_name, city: r.city, state: "FL", start_date: r.start_date, end_date: r.end_date || null,
      event_status: "scheduled", source_tier: 1, verification_confidence: "high", lat: r.lat, lng: r.lng };
    const [kept] = mergeChristmasResearch([db]).filter((row) => row.event_id === dbId);
    const cal = reviewedStayDates({ slug: rid, event_id: rid });
    ok(!cal || JSON.stringify(reviewedStayDates(kept)) === JSON.stringify(cal), `${dbId} keeps ${rid}'s reviewed stay nights`);
    const tm = christmasTicketmasterUrl(rid, day);
    if (!tm) continue;
    tmChecked += 1;
    const enc = encodeURIComponent(tm);
    const page = eventDetailTicketAction(kept, { today: day });
    ok(page?.href?.includes("/api/ticketmaster/go?") && page.href.includes(enc), `the kept ${dbId} page keeps ${rid}'s Ticketmaster night (${page?.href})`);
    const card = christmasBrowseListings([db], day).find((c) => c.id === dbId);
    const row = card && christmasTicketsModel([card], day, { dealsById: new Map(), max: 3 }).rows.find((x) => x.id === dbId);
    ok(row?.cta?.href?.includes("/api/ticketmaster/go?") && row.cta.href.includes(enc), `the kept ${dbId} card keeps ${rid}'s Ticketmaster night (${row?.cta?.href})`);
  }
  ok(tmChecked >= 1, "at least one fold still has an upcoming Ticketmaster night to carry (the Sarasota Nutcracker)");
  ok(reviewedStayDates({ slug: "not-a-calendar-2026", event_id: "not-a-calendar-2026" }) === null, "control: no calendar, no invented nights");
}

// Row level detector (unclaimedResearchRowTwins): the CALL on rows shaped like
// the live table. Positive: an unclaimed research listing copied under a new slug.
{
  const target = CHRISTMAS_PUBLISHED_RESEARCH.find((r) => !isDbClaimedResearchId(r.event_id) && r.city && r.start_date && r.official_event_url);
  ok(target, "control needs an unclaimed published listing with an official page");
  const copy = { event_id: "zz-copy-" + target.event_id, slug: "zz-copy-" + target.event_id, event_name: target.event_name, city: target.city, venue: target.venue, start_date: target.start_date, end_date: target.end_date, official_event_url: target.official_event_url, event_status: "scheduled" };
  const pos = unclaimedResearchRowTwins([copy]);
  ok(pos.twins.length === 1 && pos.twins[0].researchId === target.event_id, "a coverage row under a new slug is flagged as a second page: " + JSON.stringify(pos));
  ok(unclaimedResearchRowTwins([{ ...copy, event_status: "cancelled" }]).twins.length === 0, "a called off row is a status page, not a twin");
  ok(unclaimedResearchRowTwins([copy], { reviewedDistinct: new Set([pairKey(copy.event_id, target.event_id)]) }).twins.length === 0, "a reviewed distinct pair is left alone");
  // A kept page is never flagged against the listing it folded.
  ok(unclaimedResearchRowTwins(FOLDED_DEC25.map(([dbId, rid]) => { const r = published.get(rid); return { event_id: dbId, slug: dbId, event_name: r.event_name, city: r.city, start_date: r.start_date, end_date: r.end_date, event_status: "scheduled" }; })).twins.length === 0, "the 57 kept pages raise no twin");
  // A second wf_events row for an already claimed listing is reported apart.
  const [claimedDb, claimedRid] = FOLDED_DEC25[0];
  const r0 = published.get(claimedRid);
  const second = unclaimedResearchRowTwins([{ event_id: "zz-second-row-2026", slug: "zz-second-row-2026", event_name: r0.event_name, city: r0.city, start_date: r0.start_date, end_date: r0.end_date, official_event_url: r0.official_event_url, event_status: "scheduled" }]);
  ok(second.twins.length === 0 && second.dbDuplicates.length === 1 && second.dbDuplicates[0].researchId === claimedRid, "a second wf_events row for " + claimedDb + "'s listing is reported, never folded twice");
}

// The research corrects visitor details on the surviving Cocoa Beach event.
{
  const id = "surfing-santas-of-cocoa-beach-2026";
  const path = "/florida-events/" + id;
  const day = "2026-12-24";
  const address = "3 Minutemen Cswy, Cocoa Beach, FL 32931";
  const detail = christmasEventPageRow({ event_id: id, slug: id, event_name: "Surfing Santas of Cocoa Beach",
    start_date: day, end_date: null, start_time: "07:30:00", end_time: null, is_free: true, event_status: "scheduled",
    venue: "Minutemen Causeway beach", address, city: "Cocoa Beach", state: "FL" }, id);
  const event = eventJsonLd(detail);
  ok(event.url.endsWith(path) && event.offers?.price === "0" && event.startDate === day + "T07:30:00-05:00"
    && event.endDate === day + "T12:00:00-05:00", "the free beach event keeps the full Christmas Eve morning schedule");
  ok(/3 Minutemen (?:Cswy|Causeway), Cocoa Beach, FL 32931/i.test(event.location.address.streetAddress)
    && /10:15/.test(detail.schedule_note) && /paddle.?out/i.test(detail.schedule_note), "the paddle-out is part of the beach program, distinct from opening time");
  const parking = detail.parking_tip || "";
  const sidney = parking.split(/(?<=[.!?])\s+/).filter(line => /Sidney Fischer/i.test(line));
  ok(/Lori Wilson Park/i.test(parking) && /1500 N(?:orth)? Atlantic/i.test(parking)
    && /Freedom 7 Elementary/i.test(parking) && /400 S(?:outh)? 4th/i.test(parking)
    && /\$20 per vehicle/i.test(parking) && /shuttle/i.test(parking), "the two named parking lots include the shuttle in their per-vehicle charge");
  ok(sidney.length > 0 && sidney.some(line => /overflow/i.test(line) && /2200 N(?:orth)? Atlantic/i.test(line))
    && sidney.every(line => !/\$|free of charge|free parking/i.test(line)), "Sidney Fischer remains an overflow option without an invented parking fee");
  const links = (detail.parking_links || []).map(link => link.url);
  ok(links.includes("https://surfingsantas.org/event-day-full-schedule/")
    && links.includes("https://surfingsantas.org/2026/09/surfing-santas-parking-guide/"),
    "readers can open the organizer’s parking map and holiday program");
  const faq = HOLIDAYS_2026_GUIDES["florida-santa-and-christmas-trains-2026"].faq.find(item => /free way to see Santa/i.test(item.q));
  ok(/free/i.test(faq?.a) && /7:30/.test(faq.a) && /noon/i.test(faq.a) && /10:15/.test(faq.a) && faq.link?.href === path,
    "the existing free-Santa guide FAQ gives both morning times and opens the canonical event");
  const reminder = reminderFactsFor(detail, { href: path, today: "2026-12-05" });
  const posts = eventSocialPosts("wfc:" + id);
  ok(reminder?.slug === id && reminder.start_date === day && posts.length === 1
    && posts[0].creator === "surfingsantas" && posts[0].url === "https://www.instagram.com/reel/DfmcNtqh7jN/",
    "the existing event key still resolves its reminder and the organizer’s original Reel");
}

// The DeFuniak update keeps the verified 2026 dates instead of erasing them.
{
  const [row] = mergeChristmasResearch([{ event_id: "christmas-reflections-defuniak-springs-2026", slug: "christmas-reflections-defuniak-springs-2026", event_name: "Christmas Reflections", city: "DeFuniak Springs", start_date: "2026-11-27", end_date: "2026-12-31" }]);
  ok(row.start_date === "2026-11-27" && row.end_date === "2026-12-31" && !row.season_undated, `DeFuniak keeps Nov 27 to Dec 31, got ${row.start_date}..${row.end_date}`);
}

// No redirect chain or self redirect anywhere in the claimed map.
for (const [from, to] of Object.entries(CHRISTMAS_CLAIMED_RESEARCH_TARGETS)) ok(from !== to && !CHRISTMAS_CLAIMED_RESEARCH_TARGETS[to], `claimed redirect ${from} -> ${to} is one hop`);

// Detector controls. Positive: the Surfing Santas pair as it rendered.
const surf = [
  { id: "surfing-santas-of-cocoa-beach-2026", title: "Surfing Santas of Cocoa Beach", city: "Cocoa Beach", start_date: "2026-12-24", url: "https://surfingsantas.org/event/surfing-santas-of-cocoa-beach-main-event-2026/", lat: 28.3185, lng: -80.6082 },
  { id: "surfing-santas-cocoa-beach-2026", title: "Surfing Santas of Cocoa Beach", city: "Cocoa Beach", start_date: "2026-12-24", url: "https://surfingsantas.org/event/surfing-santas-of-cocoa-beach-main-event-2026", lat: 28.3185, lng: -80.6082 },
];
ok(findChristmasTwinCandidates(surf).length === 1, "detector flags the same event listed twice");
// Negative: same name, different day is a different event.
ok(findChristmasTwinCandidates([surf[0], { ...surf[1], start_date: "2027-12-24" }]).length === 0, "different dates are never twins");
// Negative: one city calendar, different entries (query kept).
ok(findChristmasTwinCandidates([
  { id: "a", title: "Winter Wonderland Experience", city: "Homestead", start_date: "2026-11-21", url: "https://www.homesteadfl.gov/calendar.aspx?EID=7619" },
  { id: "b", title: "Tree Lighting & Winter Wonderland Grand Opening", city: "Homestead", start_date: "2026-11-22", url: "https://www.homesteadfl.gov/calendar.aspx?EID=7618" },
]).length === 0, "separate calendar entries are not twins");
// Negative: same name in another city.
ok(findChristmasTwinCandidates([surf[0], { ...surf[1], city: "Pensacola Beach" }]).length === 0, "another city is never a twin");
// Reviewed distinct pairs stay apart even when the rule would match.
ok(REVIEWED_DISTINCT.has(pairKey("lostpearl-boatparade-tampa-2026", "yacht-starship-tampa-boat-parade-dinner-cruise-2026")), "different boat parade cruises are reviewed distinct");
ok(findChristmasTwinCandidates(surf, { reviewedDistinct: new Set([pairKey(surf[0].id, surf[1].id)]) }).length === 0, "a reviewed distinct pair is not flagged");
// A folded pair is never also marked distinct.
for (const [a, b] of FOLDED) ok(!REVIEWED_DISTINCT.has(pairKey(a, b)), `${a} is not marked distinct from its own twin`);

// 2026-12-01 canary. Live wf_events rows beside the research rows for the same
// night and venue. Fort Pierce's fairgrounds lights stay linked; Dover is a
// different event and is not in this list.
const CANARY_2026_12_01 = [
  ["dave-koz-christmas-tour-sarasota-2026", "van-wezel-dave-koz-and-friends-christmas-tour-2026"],
  ["dave-koz-christmas-tour-clearwater-2026", "ruth-eckerd-dave-koz-christmas-2026"],
  ["victorian-christmas-stroll-henry-b-plant-museum-2026", "henry-plant-museum-victorian-christmas-stroll-2026"],
  ["symphony-in-lights-wiregrass-2026", "wiregrass-symphony-in-lights-2026"],
  ["st-lucie-county-fair-festival-of-lights-2026", "fairgrounds-festival-of-lights-2026"],
  ["st-augustine-christmas-parade-2026", "staug-christmas-parade-2026"],
  ["tampa-santa-fest-and-tree-lighting-2026", "tampa-santa-fest-parade-tree-lighting-2026"],
];
for (const [dbId, rid] of CANARY_2026_12_01) {
  ok(CHRISTMAS_DB_RESEARCH_IDS[dbId] === rid, `${dbId} is linked to its research twin ${rid}`);
  ok(!REVIEWED_DISTINCT.has(pairKey(dbId, rid)), `${dbId} is not marked distinct from its own twin`);
  ok(isDbClaimedResearchId(rid), `${rid} is claimed`);
  ok(retiredChristmasEventTarget(rid) === dbId, `/florida-events/${rid} redirects to ${dbId}, got ${retiredChristmasEventTarget(rid)}`);
  const r = published.get(rid);
  ok(r, `${rid} is a published research listing`);
  const db = { event_id: dbId, slug: dbId, event_name: r.event_name, city: r.city, start_date: r.start_date, end_date: r.end_date, lat: r.lat, lng: r.lng, official_event_url: r.official_event_url };
  const merged = mergeChristmasResearch([db]);
  const hits = merged.filter((row) => row.event_id === dbId || row.event_id === rid);
  ok(hits.length === 1 && hits[0].event_id === dbId && hits[0].christmas_research_id === rid, `${dbId} + ${rid} merge into one card under ${dbId}`);
}

// 2026-12-04 same-id sweep. A wf_events row that already uses the research id
// as its slug still let the research row publish a second page: the
// "-christmas" twin (scheduled rows) or a current-looking page for a finished
// event (Red Note, Dec 1). Each is claimed, renders no research page, and the
// suffixed URL redirects to the one wf_events page.
const SAME_ID_2026_12_04 = [
  "grand-central-district-christmas-market-2026",
  "sarasota-orchestra-masterworks-tchaikovsky-strauss-2026",
  "illuminate-east-tampa-tree-lighting-coles-pond-2026",
  "venice-christmas-boat-parade-2026",
  "red-note-world-aids-day-tampa-2026",
  "lakeland-christmas-parade-2026",
];
const SAME_ID_2026_12_28 = ["indian-rocks-beach-christmas-boat-parade-2026"];
for (const id of [...SAME_ID_2026_12_04, ...SAME_ID_2026_12_28]) {
  ok(CHRISTMAS_DB_RESEARCH_IDS[id] === id, `${id} claims its own research row`);
  ok(isDbClaimedResearchId(id), `${id} is claimed`);
  ok(christmasResearchEventBySlug(id) === null, `/florida-events/${id} never falls back to the research row`);
  ok(christmasResearchEventBySlug(id + "-christmas") === null, `/florida-events/${id}-christmas is not a second page`);
  ok(retiredChristmasEventTarget(id + "-christmas") === id, `/florida-events/${id}-christmas redirects to ${id}`);
  ok(retiredChristmasEventTarget(id) === null, `${id} never redirects to itself`);
  const r = published.get(id);
  ok(r, `${id} is a published research listing`);
  const db = { event_id: id, slug: id, event_name: r.event_name, city: r.city, start_date: r.start_date, end_date: r.end_date, lat: r.lat, lng: r.lng, official_event_url: r.official_event_url };
  const hits = mergeChristmasResearch([db]).filter((row) => row.event_id === id || String(row.slug || "").startsWith(id));
  ok(hits.length === 1 && hits[0].slug === id, `${id} merges into one card under its own slug`);
}

// 2026-12-11 same-id sweep (SEO engine). Ten more wf_events rows took the
// research id as their slug (Dec 5 to 8); each had a live "-christmas" twin
// page in the sitemap. Same assertions as the Dec 4 sweep, plus the detector
// the live canary now runs: it flags an unclaimed same-id slug and stays
// silent once claimed (positive and negative control on the real helper).
const SAME_ID_2026_12_11 = [
  "monticello-christmas-2026",
  "cape-coral-holiday-festival-of-lights-2026",
  "charlotte-county-chamber-christmas-parade-2026",
  "sarasota-ballet-nutcracker-venice-2026",
  "dunedin-holiday-parade-old-fashioned-christmas-2026",
  "christmas-near-the-beach-hollywood-2026",
  "stock-island-holiday-lighted-boat-parade-2026",
  "brandon-parade-of-lights-2026",
  "christmas-lane-plant-city-2026",
  "pinellas-park-holiday-christmas-parade-2026",
];
for (const id of SAME_ID_2026_12_11) {
  ok(CHRISTMAS_DB_RESEARCH_IDS[id] === id, `${id} claims its own research row`);
  ok(isDbClaimedResearchId(id), `${id} is claimed`);
  ok(christmasResearchEventBySlug(id + "-christmas") === null, `/florida-events/${id}-christmas is not a second page`);
  ok(retiredChristmasEventTarget(id + "-christmas") === id, `/florida-events/${id}-christmas redirects to ${id}`);
  ok(retiredChristmasEventTarget(id) === null, `${id} never redirects to itself`);
  ok(published.get(id), `${id} is a published research listing`);
}
ok(unclaimedSameIdResearchSlugs(SAME_ID_2026_12_11).length === 0, "claimed same-id slugs are not reported");
{
  // Positive control: an unclaimed published research slug used as a wf_events slug is reported.
  const claimedIds = new Set(Object.values(CHRISTMAS_DB_RESEARCH_IDS));
  const unclaimed = CHRISTMAS_PUBLISHED_RESEARCH.find((r) => !isDbClaimedResearchId(r.event_id) && !claimedIds.has(r.event_id));
  ok(unclaimed, "an unclaimed published research row exists for the control");
  ok(JSON.stringify(unclaimedSameIdResearchSlugs([unclaimed.slug, "not-a-research-slug-2026"])) === JSON.stringify([unclaimed.slug]), `the detector reports ${unclaimed.slug} and nothing else`);
  ok(unclaimedSameIdResearchSlugs([]).length === 0 && unclaimedSameIdResearchSlugs(null).length === 0, "empty input reports nothing");
}
const sitemapSuffixed = new Set(christmasResearchSitemapRows("https://x", "2026-12-11", new Set(SAME_ID_2026_12_11)).map((r) => r.url));
for (const id of SAME_ID_2026_12_11) ok(!sitemapSuffixed.has("https://x/florida-events/" + id + "-christmas"), `sitemap drops ${id}-christmas`);
// 2026-12-15 (SEO engine): the 21 indexed "-2026-christmas" twins in Search Console.
// venice-holiday-parade and siesta-key-holiday-parade claimed their own id with no
// suffix alias, so retiredChristmasEventTarget answered null and the twin was a soft
// 404 (Google still held it at 55 impressions). A self claimed id now folds its
// "-christmas" twin back to the one page, with no hand written alias needed.
const TWIN_BASES_2026_12_15 = [
  "riverside-avondale-luminaria", "charlotte-county-chamber-christmas-parade", "key-largo-boat-parade", "crestview-christmas-parade",
  "mount-dora-christmas-walk", "pinellas-park-holiday-christmas-parade", "palm-bay-holiday-light-parade", "light-up-clermont",
  "light-up-longboat", "light-up-rockledge", "sarasota-ballet-nutcracker-venice", "dunedin-holiday-parade-old-fashioned-christmas",
  "merritt-island-holiday-parade", "blackhawk-bluff-christmas-lights", "lakeland-christmas-parade", "titusville-christmas-parade",
  "venice-christmas-boat-parade", "palm-coast-starlight-parade", "christmas-lane-plant-city", "siesta-key-holiday-parade",
  "venice-holiday-parade",
].map((b) => b + "-2026");
ok(TWIN_BASES_2026_12_15.length === 21 && new Set(TWIN_BASES_2026_12_15).size === 21, "21 distinct indexed twin bases");
const twinSitemap = christmasResearchSitemapRows("https://x", "2026-12-15", new Set(TWIN_BASES_2026_12_15)).map((r) => r.url);
for (const id of TWIN_BASES_2026_12_15) {
  ok(retiredChristmasEventTarget(id + "-christmas") === id, `/florida-events/${id}-christmas 308s to ${id}, got ${retiredChristmasEventTarget(id + "-christmas")}`);
  ok(retiredChristmasEventTarget(id) === null, `${id} (the canonical) never redirects`);
  ok(christmasResearchEventBySlug(id + "-christmas") === null, `${id}-christmas renders no second page (no soft 404, no duplicate)`);
  ok(!twinSitemap.includes("https://x/florida-events/" + id + "-christmas"), `sitemap never lists ${id}-christmas`);
  ok(!twinSitemap.includes("https://x/florida-events/" + id), `sitemap research rows never list ${id} (wf_events owns it)`);
}
// Every self claimed id, not just the 21: its "-christmas" twin redirects, never null.
for (const [dbId, rid] of Object.entries(CHRISTMAS_DB_RESEARCH_IDS)) {
  if (dbId !== rid) continue;
  ok(retiredChristmasEventTarget(dbId + "-christmas") === dbId, `self claimed ${dbId}: the -christmas twin redirects to it`);
}
// Oven Park: the wf_events slug is the one page; the research id 308s to it (live check
// 2026-12-15: tallahassee-oven-park-lights-2026 308 to holiday-light-display-dorothy-b-oven-park-2026).
ok(retiredChristmasEventTarget("tallahassee-oven-park-lights-2026") === "holiday-light-display-dorothy-b-oven-park-2026", "Oven Park research id redirects to the one canonical page");
ok(retiredChristmasEventTarget("holiday-light-display-dorothy-b-oven-park-2026") === null, "the Oven Park canonical never redirects");
// Negative control: an unrelated slug and a never claimed -christmas slug stay null.
ok(retiredChristmasEventTarget("no-such-event-2026-christmas") === null, "an unknown -christmas slug is not redirected");
// Dec 11 canary: the Van Wezel research page folds into the Dec 10 wf_events row.
ok(retiredChristmasEventTarget("van-wezel-leslie-odom-jr-the-christmas-tour-2026") === "leslie-odom-jr-christmas-tour-sarasota-2026", "Leslie Odom Jr research URL redirects to the wf_events page");
ok(christmasResearchEventBySlug("van-wezel-leslie-odom-jr-the-christmas-tour-2026") === null, "Leslie Odom Jr research row no longer renders its own page");

// The city describes the same walk on its holiday page and in a news post.
// Keep the scheduled listing and its URL, separate from the weekend market.
{
  const keep = "bonita-springs-holiday-stroll-2026";
  const old = "bonita-holiday-in-the-park-stroll-2026";
  const db = {
    event_id: keep, slug: keep, event_name: "Bonita Springs Holiday Stroll",
    city: "Bonita Springs", start_date: "2026-12-01", end_date: "2027-01-01",
    event_status: "scheduled", official_event_url: "https://www.cityofbonitasprings.org/services___departments/communications_department/holiday",
  };
  const cards = mergeChristmasResearch([db]).filter(r => [keep, old].includes(r.event_id));
  ok(cards.length === 1 && cards[0].slug === keep && cards[0].christmas_research_id === old, "one Bonita Holiday Stroll card under the scheduled slug");
  ok(cards[0].is_free && cards[0].end_date === "2027-01-01" && /except during special events/i.test(cards[0].schedule_note), "free walk keeps the city's exception for music");
  const sitemap = christmasResearchSitemapRows("https://x", "2026-12-21", new Set([keep]));
  for (const from of [old, old + "-christmas"]) {
    ok(retiredChristmasEventTarget(from) === keep && !christmasResearchEventBySlug(from), from + " goes to the scheduled walk");
    ok(!sitemap.some(row => row.url.endsWith("/" + from)), from + " is absent from the sitemap");
  }
  ok(!retiredChristmasEventTarget(keep) && !retiredChristmasEventTarget("bonita-kris-kringle-village-2026"), "the walk and the market keep distinct pages");
}

// December 7, 2026 canary. Eight wf_events rows created December 3 to 6 beside
// the research listings. The database page stays. Both old URLs redirect to it.
// A proposed new slug for the same event is refused before insert.
const CANARY_2026_12_07 = [
  ["naples-ballet-nutcracker-artis-naples-2026", "naples-ballet-nutcracker-artis-2026", {
    event_name: "The Nutcracker with Naples Ballet & Naples Philharmonic", city: "Naples", venue: "Hayes Hall, Artis Naples",
    start_date: "2026-12-05", end_date: "2026-12-06", official_event_url: "https://artisnaples.org/events/nutcracker-naples-ballet",
  }],
  ["ballet-palm-beach-nutcracker-west-palm-beach-2026", "ballet-palm-beach-nutcracker-2026", {
    event_name: "Ballet Palm Beach: The Nutcracker", city: "West Palm Beach", venue: "Alexander W. Dreyfoos Concert Hall, Kravis Center",
    start_date: "2026-12-04", end_date: "2026-12-06", official_event_url: "https://www.kravis.org/events/bpb-nutcracker",
  }],
  ["gatorland-holiday-ho-ho-ho-down-2026", "gatorland-holiday-ho-down-2026", {
    event_name: "Gatorland Holiday Ho, Ho, Ho-Down", city: "Orlando", venue: "Gatorland",
    start_date: "2026-12-05", end_date: "2026-12-20", official_event_url: "https://www.gatorland.com/plan-your-visit/events/",
  }],
  ["nightmare-before-christmas-in-concert-st-petersburg-2026", "florida-orchestra-nightmare-before-christmas-2026", {
    event_name: "Disney Tim Burton's The Nightmare Before Christmas in Concert (The Florida Orchestra)", city: "St. Petersburg", venue: "Mahaffey Theater",
    start_date: "2026-12-05", end_date: "2026-12-06", official_event_url: "https://themahaffey.com/shows-and-events/",
  }],
  ["florida-orchestra-holiday-pops-tampa-bay-2026", "florida-orchestra-holiday-pops-2026", {
    event_name: "The Florida Orchestra: Holiday Pops", city: "Tampa", venue: "Straz Center, Mahaffey Theater & Ruth Eckerd Hall",
    start_date: "2026-12-10", end_date: "2026-12-13", official_event_url: "https://floridaorchestra.org/event/holiday-pops-tampa-bays-beloved-holiday-tradition/",
  }],
  ["kenny-g-miracles-holiday-and-hits-tour-clearwater-2026", "kenny-g-miracles-holiday-ruth-eckerd-2026", {
    event_name: "Kenny G: The Miracles Holiday and Hits Tour", city: "Clearwater", venue: "Ruth Eckerd Hall",
    start_date: "2026-12-12", end_date: null, official_event_url: "https://www.rutheckerdhall.com/events/detail/kenny-g",
  }],
  ["greater-pompano-beach-holiday-boat-parade-2026", "pompano-holiday-boat-parade-2026", {
    event_name: "64th Annual Greater Pompano Beach Holiday Boat Parade", city: "Pompano Beach", venue: "Intracoastal Waterway",
    start_date: "2026-12-11", end_date: "2026-12-11", official_event_url: "https://www.pompanobeachfl.gov/events/the-greater-pompano-beach-holiday-boat-parade",
  }],
  ["jtaa-jupiter-tequesta-christmas-parade-2026", "jtaa-jupiter-tequesta-parade-2026", {
    event_name: "50th Annual JTAA Jupiter-Tequesta Christmas Parade", city: "Jupiter", venue: "Central Blvd to Abacoa Community Park",
    start_date: "2026-12-13", end_date: null, official_event_url: "https://jtaa.org/holiday-parade/",
  }],
];
ok(CANARY_2026_12_07.length === 8, "eight December 7 twins");
for (const [dbId, rid, shape] of CANARY_2026_12_07) {
  ok(CHRISTMAS_DB_RESEARCH_IDS[dbId] === rid, `${dbId} is linked to its research twin ${rid}`);
  ok(!REVIEWED_DISTINCT.has(pairKey(dbId, rid)), `${dbId} is not marked distinct from its own twin`);
  ok(isDbClaimedResearchId(rid), `${rid} is claimed`);
  ok(retiredChristmasEventTarget(rid) === dbId, `/florida-events/${rid} redirects to ${dbId}, got ${retiredChristmasEventTarget(rid)}`);
  ok(retiredChristmasEventTarget(rid + "-christmas") === dbId, `/florida-events/${rid}-christmas redirects to ${dbId}, got ${retiredChristmasEventTarget(rid + "-christmas")}`);
  ok(retiredChristmasEventTarget(dbId) === null, `the surviving ${dbId} is never itself redirected`);
  ok(christmasResearchEventBySlug(rid) === null && christmasResearchEventBySlug(rid + "-christmas") === null, `${rid} no longer has its own page`);
  const r = published.get(rid);
  ok(r, `${rid} is a published research listing`);
  const db = { event_id: dbId, slug: dbId, ...shape, lat: r.lat, lng: r.lng };
  const hits = mergeChristmasResearch([db]).filter((row) => row.event_id === dbId || row.event_id === rid);
  ok(hits.length === 1 && hits[0].event_id === dbId && hits[0].christmas_research_id === rid, `${dbId} + ${rid} merge into one card under ${dbId}`);
  const proposed = { ...shape, event_id: "new-" + rid, slug: "new-" + rid };
  const match = christmasResearchMatchForNewEvent(proposed);
  ok(match && match.researchId === rid, `a new slug for ${rid} is refused, got ${match && match.researchId}`);
  ok(christmasResearchMatchForNewEvent({ ...shape, event_id: dbId, slug: dbId }) === null, `the kept ${dbId} page is not blocked`);
}
{
  const id = "nightmare-before-christmas-in-concert-st-petersburg-2026";
  const [row] = mergeChristmasResearch([{
    event_id: id, slug: id, event_name: "Disney Tim Burton's The Nightmare Before Christmas in Concert (The Florida Orchestra)",
    city: "St. Petersburg", venue: "Mahaffey Theater", start_date: "2026-12-05", end_date: "2026-12-06",
    official_event_url: "https://themahaffey.com/shows-and-events/", official_ticket_url: null,
  }]);
  ok(row.official_ticket_url === "https://themahaffey.com/show/disney-tim-burtons-the-nightmare-before-christmas-in-concert/"
    && row.event_id === id, "the Mahaffey show page fills the empty ticket link on the kept page");
}
ok(retiredChristmasEventTarget("floridaorchestra-holidaypops-2026") === "florida-orchestra-holiday-pops-tampa-bay-2026", "the older Holiday Pops alias lands on the kept page");
ok(christmasResearchMatchForNewEvent({
  event_id: "clearwater-jazz-holiday-2026", slug: "clearwater-jazz-holiday-2026",
  event_name: "Clearwater Jazz Holiday", city: "Clearwater", venue: "Coachman Park",
  start_date: "2026-12-12", end_date: "2026-12-12", official_event_url: "https://www.clearwaterjazz.com/holiday",
}) === null, "another Clearwater concert on the same day is not a twin");
ok(christmasResearchMatchForNewEvent({
  event_id: "kenny-g-miami-2026", slug: "kenny-g-miami-2026",
  event_name: "Kenny G: The Miracles Holiday and Hits Tour", city: "Miami", venue: "Adrienne Arsht Center",
  start_date: "2026-12-18", end_date: "2026-12-18", official_event_url: "https://www.arshtcenter.org/kenny-g",
}) === null, "the same tour in another city on another day is not a twin");
ok(christmasResearchMatchForNewEvent(null) === null && christmasResearchMatchForNewEvent({}) === null, "an empty proposal is not a twin");
{
  const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
  const src = strip(fs.readFileSync("scripts/festivals/publish.mjs", "utf8"));
  const iCall = src.indexOf("christmasResearchMatchForNewEvent(r)");
  const iPost = src.indexOf("/rest/v1/wf_events?on_conflict=event_id");
  ok(iCall > 0 && iPost > iCall, "the event insert checks the Christmas research list before it writes a wf_events row");
  ok(!(() => { const bare = "await fetch(`${base}/rest/v1/wf_events?on_conflict=event_id`)"; return bare.indexOf("christmasResearchMatchForNewEvent(r)") > 0 && bare.indexOf("/rest/v1/wf_events?on_conflict=event_id") > bare.indexOf("christmasResearchMatchForNewEvent(r)"); })(), "control: a write with no research check does not satisfy the probe");
}

// The research file has no unreviewed twins of its own.
const standing = CHRISTMAS_PUBLISHED_RESEARCH.filter((r) => !isDbClaimedResearchId(r.event_id));
const twins = findChristmasTwinCandidates(standing);
ok(twins.length === 0, "published research has no unreviewed twins: " + twins.map((t) => t.key).join(", "));

// The canary stays red on these live pairs. The pulse has to say what they are.
{
  const livePairs = [
    "naples-ballet-nutcracker-artis-2026 + naples-ballet-nutcracker-artis-naples-2026",
    "ballet-palm-beach-nutcracker-2026 + ballet-palm-beach-nutcracker-west-palm-beach-2026",
    "gatorland-holiday-ho-down-2026 + gatorland-holiday-ho-ho-ho-down-2026",
    "florida-orchestra-nightmare-before-christmas-2026 + nightmare-before-christmas-in-concert-st-petersburg-2026",
    "florida-orchestra-holiday-pops-2026 + florida-orchestra-holiday-pops-tampa-bay-2026",
    "kenny-g-miracles-holiday-and-hits-tour-clearwater-2026 + kenny-g-miracles-holiday-ruth-eckerd-2026",
    "greater-pompano-beach-holiday-boat-parade-2026 + pompano-holiday-boat-parade-2026",
    "jtaa-jupiter-tequesta-christmas-parade-2026 + jtaa-jupiter-tequesta-parade-2026",
  ].map((key) => ({ key }));
  const note = christmasTwinFailureNote(livePairs);
  ok(/^8 duplicate Christmas event pairs still showing as two cards: /.test(note), "the canary note says eight duplicate pairs are still on the page: " + note);
  ok(note.includes("naples ballet nutcracker artis") && note.length <= 150, "the note names a real pair and fits the pulse: " + note.length);
  ok(christmasTwinFailureNote([{ key: "a-2026 + b-2026" }]) === "1 duplicate Christmas event pair still showing as two cards: a", "one pair is singular and named");
  ok(christmasTwinFailureNote([]) === "0 duplicate Christmas event pairs still showing as two cards", "an empty list does not invent a pair");
}

// A folded duplicate keeps the wf_events page. When the research row holds the
// photo gallery, the kept card and page must still show it (Dec 9, 2026: the
// Gulfshore Nutcracker card fell back to the blank Christmas tile after its fold).
{
  const bare = [];
  for (const [dbId, rid0] of Object.entries(CHRISTMAS_DB_RESEARCH_IDS)) {
    const rid = CHRISTMAS_RESEARCH_ALIASES[rid0] || rid0;
    if (christmasStaticPhotos(rid).length && !christmasStaticPhotos(dbId).length) bare.push(dbId + " -> " + rid);
  }
  ok(bare.length === 0, "every kept page of a folded duplicate reads its research gallery (add a CHRISTMAS_STATIC_ALIAS row): " + bare.join(", "));
  ok(christmasStaticPhotos("gulfshore-ballet-nutcracker-fort-myers-2026")[0]?.src === christmasStaticPhotos("bbmann-gulfshore-ballet-nutcracker-2026")[0]?.src, "the kept Gulfshore Nutcracker page shows the Barbara B. Mann gallery");
  ok(christmasStaticPhotos("not-a-folded-event-2026").length === 0, "control: an id with no gallery and no alias stays bare");
}

console.log(`test-christmas-twins: OK — ${checks} assertions (28 folded twins merge to one card and redirect, detector controls, ${standing.length} research rows clean)`);
