#!/usr/bin/env node
// 2026-10-19 site fixes (Script Director concept pack WF-CREATIVE-20261019-001):
//  1. beach / things-to-do / nightlife landing headers and /best-beaches no
//     longer claim "no ads" next to partner rails; the stay CTA on
//     /best-beaches carries the visible commission line; the FAQ JSON-LD says
//     "Rankings are never for sale."
//  2. Florida MLB home games take first pitch + title from MLB's schedule
//     (Rays ALCS Game 6 was listed at 17:00; first pitch 8:08 PM ET).
//  3. /best-beaches never ranks a charter, tour or other non-beach business.
//  4. /florida/[town] no longer sends a website reader "to the app".
//  5. The Siesta Key drum circle starts about an hour before sunset.
import { readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { applyMlbSchedule, scheduleGames, easternWallClock, isFloridaMlbHomeGame, reconcileMlbGames } from "../lib/mlbGameTimes.js";
import { eventJsonLdDates } from "../lib/eventTime.js";
import { isRankableBeach, rankBeaches } from "../lib/beaches.js";
import { GUIDE_OFFER_COMMISSION_LINE } from "../lib/affiliateDisclosure.js";
import { GUIDES } from "../lib/guides.js";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const read = (f) => readFileSync(join(ROOT, f), "utf8");
let fails = 0, pass = 0;
const ok = (c, m) => { if (c) pass++; else { console.error("  FAIL: " + m); fails++; } };

// ── 1. honest merit copy ──────────────────────────────────────────────────
const landingPage = read("lib/landingPage.js");
const hero = (landingPage.match(/<PremiumIntentHero[\s\S]*?\/>/) || [""])[0];
ok(hero && !/no ads/i.test(hero), "landing hero (beaches / things-to-do / nightlife) makes no 'no ads' claim");
ok(/never for sale/.test(hero) && /commission/.test(hero), "landing hero says rankings are never for sale and partner links may earn a commission");
ok(!/no ads/i.test(read("lib/landing.js").slice(read("lib/landing.js").indexOf("export async function landingMetadata"))),
  "landingMetadata descriptions make no 'no ads' claim");
ok(!/no ads, no paid placement/i.test(landingPage), "landing FAQ JSON-LD makes no 'no ads' claim");
const bb = read("app/best-beaches/[metro]/page.js");
ok(/on the Wayfind Score\. Rankings are never for sale\."/.test(bb), "best-beaches FAQ JSON-LD says 'Rankings are never for sale.'");
ok(!/No ads, no paid placement/.test(bb), "best-beaches JSON-LD no longer says 'No ads, no paid placement'");
ok(!/no ads/i.test(read("app/best-beaches/[metro]/parts.js")), "best-beaches share text makes no 'no ads' claim");
const stayAt = bb.indexOf("Check rates ↗");
const lineAt = bb.indexOf("{GUIDE_OFFER_COMMISSION_LINE}", stayAt);
ok(stayAt > 0 && lineAt > stayAt && lineAt - stayAt < 900, "the commission line renders directly under the partner stay CTA");
ok(/<p data-stay-commission[^>]*>\{GUIDE_OFFER_COMMISSION_LINE\}<\/p>/.test(bb), "the stay commission line is visible text, not a title/hover");
ok(GUIDE_OFFER_COMMISSION_LINE === "Wayfind may earn a commission, which never changes our picks or their order.", "commission sentence is the approved wording");
// Gabriel-locked pages stay untouched.
ok(/no ads and no paid placement on Wayfind/.test(read("app/how-wayfind-ranks/page.js")), "/how-wayfind-ranks wording unchanged");
ok(/No ads, no paid placement\./.test(read("app/date-night/page.js")), "/date-night wording unchanged");

// ── 2. MLB first pitch ────────────────────────────────────────────────────
const payload = { dates: [{ date: "2026-10-19", games: [{
  gamePk: 849815, gameDate: "2026-10-20T00:08:00Z", officialDate: "2026-10-19", description: "ALCS Game 6",
  status: { detailedState: "Scheduled", startTimeTBD: false },
  teams: { away: { team: { id: 114, name: "Cleveland Guardians" } }, home: { team: { id: 139, name: "Tampa Bay Rays" } } },
}] }] };
const games = scheduleGames(payload);
ok(games.length === 1 && games[0].home === "Tampa Bay Rays", "schedule payload flattens to the Rays home game");
const ew = easternWallClock("2026-10-20T00:08:00Z");
ok(ew && ew.date === "2026-10-19" && ew.time === "20:08:00", "00:08Z on Oct 20 is 8:08 PM ET on Oct 19");
const tm = { id: "tm_Z7r9jZ1AAZsP4", name: "Cleveland Guardians at Tampa Bay Rays: ALCS (Home Game 3, If Necessary)", date: "2026-10-19", time: "17:00:00", subGenre: "MLB", genre: "Baseball", venue: "Tropicana Field", lat: 27.7373, lng: -82.6461 };
ok(isFloridaMlbHomeGame(tm), "a Ticketmaster Rays home game is recognised");
const [fixed] = applyMlbSchedule([tm], games);
ok(fixed.time === "20:08:00", "the 17:00 placeholder becomes MLB's 20:08 first pitch (got " + fixed.time + ")");
ok(fixed.name === "Cleveland Guardians at Tampa Bay Rays: ALCS Game 6", "the ticket-feed title becomes MLB's description");
ok(eventJsonLdDates(fixed).startDate === "2026-10-19T20:08:00-04:00", "JSON-LD startDate is Eastern with the -04:00 offset");
ok(fixed.id === tm.id && fixed.date === tm.date, "id and date are untouched");
const concert = { name: "Breaking Benjamin", date: "2026-10-19", time: "19:00:00", genre: "Rock" };
ok(applyMlbSchedule([concert], games)[0] === concert, "a non-MLB row is returned untouched");
const away = { ...tm, name: "Tampa Bay Rays at Cleveland Guardians" };
ok(!isFloridaMlbHomeGame(away), "a Rays ROAD game is not reconciled");
const spring = { ...tm, name: "Baltimore Orioles vs. Tampa Bay Rays", date: "2027-02-24", time: "" };
ok(applyMlbSchedule([spring], games)[0] === spring, "no MLB match leaves the row exactly as it was");
const tbd = scheduleGames({ dates: [{ date: "2026-10-19", games: [{ ...payload.dates[0].games[0], status: { detailedState: "Scheduled", startTimeTBD: true } }] }] });
ok(applyMlbSchedule([tm], tbd)[0].time === "", "an MLB TBD start shows no time instead of a placeholder");
const boom = async () => { throw new Error("network"); };
const failSoft = await reconcileMlbGames([tm], { fetchImpl: boom });
ok(failSoft[0] === tm, "a network failure leaves the feed untouched");
let calls = 0;
await reconcileMlbGames([concert], { fetchImpl: async () => { calls++; return { ok: false }; } });
ok(calls === 0, "a feed with no Florida MLB home game makes no MLB request");
const route = read("app/api/events/route.js");
ok(/payload\.events = await reconcileMlbGames\(payload\.events\)/.test(route), "the shared event feed reconciles at read time (cached rows too)");
ok(/cset\(evK, events, 21 \* DAY\)/.test(route), "the event-feed cache rule is unchanged");
const slugPage = read("app/events/[city]/[slug]/page.js");
ok(/reconcileMlbGames\(\[e\]\)/.test(slugPage), "the event detail page applies the same correction");
ok(/value: fmtClock\(e\.time\) \|\| "All day"/.test(slugPage) && !/e\.time\.slice\(0, 5\) : "All day"/.test(slugPage), "list cards print 12-hour time, not the raw 24-hour feed value");

// ── 3. beaches only ───────────────────────────────────────────────────────
ok(!isRankableBeach({ name: "Apollo Beach Fishing Charters", primary_type: "fishing_charter" }), "a fishing charter is not a beach");
ok(!isRankableBeach({ name: "Apollo Beach Fishing Charters", primary_type: "" }), "…even when its type is missing (name rule)");
ok(!isRankableBeach({ name: "Chadillac Adventures - Clearwater Beach", primary_type: "tour_agency" }), "a tour agency is not a beach");
ok(!isRankableBeach({ name: "Beach Town Yoga - St. Petersburg", primary_type: "yoga_studio" }), "a yoga studio is not a beach");
ok(!isRankableBeach({ name: "Cortez Beach, South Pier-", primary_type: "fishing_pier" }), "a fishing pier is not a beach");
for (const n of ["Siesta Beach", "North Beach At Fort DeSoto Park", "Treasure Island Beach", "Fort De Soto", "Davis Island Dog Beach", "Bean Point Beach"]) {
  ok(isRankableBeach({ name: n, primary_type: "beach" }), n + " stays rankable");
}
const rows = [
  { id: "a", name: "Apollo Beach Fishing Charters", primary_type: "fishing_charter", rating: 5, reviews: 921 },
  { id: "b", name: "North Beach At Fort DeSoto Park", primary_type: "beach", rating: 4.8, reviews: 4599 },
  { id: "c", name: "Treasure Island Beach", primary_type: "beach", rating: 4.8, reviews: 2728 },
  { id: "d", name: "Fort De Soto", primary_type: "beach", rating: 4.8, reviews: 2559 },
];
const before = rankBeaches(rows).map((b) => b.name).filter((n) => n !== "Apollo Beach Fishing Charters");
const after = rankBeaches(rows.filter(isRankableBeach)).map((b) => b.name);
ok(JSON.stringify(before) === JSON.stringify(after), "removing the charter keeps the real beaches in the same Wayfind Score order");
ok(/isRankableBeach\(\{ name: b\.name, primary_type: types\[b\.place_id\]/.test(bb), "/best-beaches applies the gate before ranking");

// ── 4. a website, not an app ──────────────────────────────────────────────
const town = read("app/florida/[town]/page.js");
ok(!/in the app|download the app/i.test(town.replace(/^\s*\/\/.*$/gm, "")), "/florida/[town] visible copy never says 'in the app'");
ok(!/no ads/i.test(town), "/florida/[town] makes no 'no ads' claim");

// ── 5. drum circle timing (Visit Sarasota, Siesta Key Chamber, Sarasota Magazine) ──
const drum = GUIDES["siesta-key-drum-circle"];
const drumText = JSON.stringify(drum);
ok(drum && !/two hours before sunset/i.test(drumText), "the drum circle guide no longer says two hours before sunset");
ok(/about an hour before sunset/.test(drum.intro) && /about an hour before sunset/.test(drum.faq[0].a) && /about an hour before sunset/.test(drum.picks[0].blurb), "intro, FAQ (JSON-LD) and pick all say about an hour before sunset");
ok(!/start at sunset/i.test(drum.teaser), "the teaser does not say the drums start at sunset");
ok(!/no ads|paid placement/i.test(drumText), "the drum circle guide makes no 'no ads' or 'no paid placement' claim");

if (fails) {
  console.error("test-site-fixes-20261019: FAIL — " + fails);
  process.exit(1);
}
console.log("test-site-fixes-20261019: OK — " + pass + " assertions");
