#!/usr/bin/env node
// Locks Festivals in Florida (lib/festivals.js, /festivals-in-florida). Owner
// 2026-12-31: his six Reel events must be on Wayfind and may have their own page.
// Asserts on the model's output, with positive and negative controls.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  FESTIVALS_MIN_EVENTS, FESTIVAL_LEADS, FESTIVAL_TYPES, festivalMonths, festivalTypes, festivalsDescription, festivalsFaq,
  festivalsModel, festivalsQuickSummary, festivalsSearchTitle, festivalsStays, festivalsTypeRows, festivalsYear, isFestival,
} from "../lib/festivals.js";

let n = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); n++; };
const TODAY = "2026-12-31";
const NOW = new Date("2026-12-31T17:00:00Z");
const row = (over = {}) => ({
  event_id: "f-1", slug: "f-1", event_name: "Test Seafood Festival", event_status: "scheduled", category: "food", subcategory: null, tags: [],
  start_date: "2027-02-06", end_date: "2027-02-07", start_time: null, city: "Tampa", county: "Hillsborough", state: "FL", venue: "River Park",
  source_tier: 1, verification_confidence: "high", card_hook: "Two days of shrimp by the river.",
  is_free: null, price_min: null, official_event_url: "https://example.org/fest", official_ticket_url: null, link_ok: true, timezone: "America/New_York",
  ...over,
});
const model = (rows, today = TODAY, now = NOW) => festivalsModel(rows, today, { now });

// The year and the window roll on their own.
ok(festivalsYear("2026-11-30") === 2026 && festivalsYear("2026-12-01") === 2027 && festivalsYear("2027-01-01") === 2027, "December already names next year");
const months = festivalMonths(TODAY);
ok(months.length === 12 && months[0].id === "2026-12" && months[2].id === "2027-02" && months[2].to === "2027-02-28" && months[11].id === "2027-11", "twelve months from this one, with real month ends");
assert.throws(() => festivalsYear("soon")); n++;

// What counts as a festival.
for (const [name, over] of [
  ["Gasparilla Pirate Fest 2027", { category: "festival", subcategory: "parade" }], ["Florida State Fair 2027", { category: "festival", subcategory: "fair" }],
  ["THE PLAYERS Championship 2027", { category: "sports", subcategory: "golf" }], ["DAYTONA 500 2027", { category: "sports", subcategory: "motorsport" }],
  ["Daytona Beach Bike Week 2027", { category: "sports" }], ["Ultra Music Festival 2027", { category: "music" }], ["Welcome to Rockville 2027", { category: "music", subcategory: "rock festival" }], ["Miami Open 2027", { category: "sports", subcategory: "tennis", tags: ["tentpole"] }],
  ["Miami International Boat Show 2027", { category: "market" }], ["Mount Dora Arts Festival", { category: "arts" }],
]) ok(isFestival(row({ event_name: name, ...over })), name + " belongs");
for (const [name, over] of [
  ["Candlelight: Coldplay & Imagine Dragons", { category: "music", subcategory: "concert" }], ["Ballet of Lights: Snow White", { category: "theater" }],
  ["A Big Band Tour", { category: "music", subcategory: "concert" }], ["Orlando Magic vs Miami Heat", { category: "sports", subcategory: "basketball" }],
  ["New Year's Eve Block Party", { category: "festival" }], ["Kissimmee Festival of Lights", { category: "festival" }], ["Hamlet", { category: "theater", subcategory: "theatre" }], ["", {}],
]) ok(!isFestival(row({ event_name: name, ...over })), "control: " + (name || "a row with no name") + " does not belong");

// Kinds.
const kinds = (event_name, over = {}) => festivalTypes(row({ event_name, category: "festival", ...over }));
ok(kinds("Florida Strawberry Festival 2027")[0] === "strawberry" && kinds("Florida Strawberry Festival 2027").includes("food"), "a strawberry festival is filed under strawberry and food");
ok(kinds("Collier Fair", { subcategory: "fair" })[0] === "fairs" && kinds("Everglades Seafood Festival")[0] === "seafood", "fairs and seafood festivals are filed first under their own kind");
ok(kinds("THE PLAYERS Championship 2027", { category: "sports", subcategory: "golf" }).join() === "sports", "a golf weekend is a sports weekend only");
ok(kinds("Celebration Days").join() === "community", "with no other clue it is a hometown festival");
const ids = new Set(FESTIVAL_TYPES.map((t) => t.id));
ok(["strawberry", "seafood", "fairs", "shows", "parades", "music", "culture", "arts", "food", "sports", "community"].every((id) => ids.has(id)), "every kind has a filter button");

// The model: trust gates, window, order, no invented facts.
const m = model([
  row({ event_id: "later", slug: "later", start_date: "2027-04-02", end_date: "2027-04-04" }),
  row(), row(),
  row({ event_id: "ultra-miami-2027", slug: "ultra", event_name: "Ultra Music Festival 2027", category: "music", start_date: "2027-03-26", end_date: "2027-03-28", city: "Miami", county: "Miami-Dade" }),
  row({ event_id: "gasparilla-pirate-fest-2027", slug: "gasparilla", event_name: "Gasparilla Pirate Fest 2027", start_date: "2027-01-30", end_date: "2027-01-30", is_free: true }),
  row({ event_id: "long", slug: "long", event_name: "Test Florida Fair", category: "festival", subcategory: "fair", start_date: "2027-02-25", end_date: "2027-03-14", price_min: 12 }),
  row({ event_id: "tier5", slug: "tier5", source_tier: 5 }),
  row({ event_id: "ga", slug: "ga", state: "GA", city: "Savannah" }),
  row({ event_id: "past", slug: "past", start_date: "2026-11-01", end_date: "2026-11-02" }),
  row({ event_id: "far", slug: "far", start_date: "2027-12-04", end_date: "2027-12-05" }),
]);
ok(m.all.length === 5 && !m.all.some((c) => ["tier5", "ga", "past", "far"].includes(c.id)), "untrusted, out of state, finished and next season rows stay out, and a repeat shows once (" + m.all.map((c) => c.id).join() + ")");
ok(m.ordered.map((c) => c.id).join() === "gasparilla-pirate-fest-2027,ultra-miami-2027,f-1,long,later", "the statewide names lead, then everything by date (" + m.ordered.map((c) => c.id).join() + ")");
const long = m.all.find((c) => c.id === "long");
ok(long.months.join() === "2027-02,2027-03", "a fair that crosses a month shows under both");
ok(m.all.find((c) => c.id === "f-1").price === null && long.price === "From $12" && m.all.find((c) => c.id.startsWith("gasparilla")).price === "Free", "Free only from is_free, no price when unknown");
ok(m.all.find((c) => c.id === "f-1").region === "tampa-bay" && m.all.find((c) => c.id === "ultra-miami-2027").region === "miami", "areas come from the county");
ok(m.all.every((c) => c.jsonLd?.["@type"] === "Event" && c.detailHref.startsWith("/florida-events/")), "each card links its event page and carries Event schema");
ok(!/sold out/i.test(JSON.stringify(m.all)), "nothing is labeled sold out");
ok(!m.indexable && model([]).all.length === 0 && FESTIVALS_MIN_EVENTS >= 10, "a thin list is not offered to search engines");
ok(new Set(FESTIVAL_LEADS).size === 6, "the six events of the Reel lead");

// The words are built only from the listings.
const words = [festivalsQuickSummary(m), festivalsDescription(m), ...festivalsFaq(m).flatMap((f) => [f.q, f.a])].join(" ");
ok(!/[‒-―−]/.test(words) && !/undefined|null|NaN/.test(words), "no long dashes and no holes in the words: " + words);
ok(festivalsFaq(model([])).length === 0, "control: with no listings there are no answers");
ok(!festivalsFaq(m).some((f) => /strawberry/i.test(f.q)), "control: no strawberry answer without a strawberry festival");
ok(festivalsTypeRows(m, "music").map((r) => r.id).join() === "ultra-miami-2027", "a kind table holds only that kind");
ok(/^Festivals in Florida 2027/.test(festivalsSearchTitle(2027)) && festivalsSearchTitle(2027).length <= 60 && festivalsDescription({ year: 2027, all: Array(999) }).length <= 155, "title and description fit a search result");

// Hotels: one card per city, on its next big weekend, through our own routes.
const stays = festivalsStays(m);
ok(stays.map((p) => p.id).join() === "tampa,miami" && stays[0].why === "Gasparilla Pirate Fest 2027, Jan 30", "a city shows its next big weekend (" + stays.map((p) => p.id + ": " + p.why).join() + ")");
ok(stays.every((p) => /^\/(?:api\/|hotels-nearby)/.test(p.hotels.href)) && new URL(stays[0].hotels.href, "https://x.test").searchParams.get("checkin") === "2027-01-30", "hotel links stay on our routes with the festival night filled in");
ok(festivalsStays({ ...m, today: "2027-03-27" }).length === 0, "a weekend that has started or passed offers no stay");

const page = readFileSync(new URL("../app/festivals-in-florida/page.js", import.meta.url), "utf8");
ok(/export const dynamic\s*=\s*"force-dynamic"/.test(page) && /<HolidayPage[\s/>]/.test(page) && /model\.indexable \?/.test(page), "the page is the shared holiday page, per request, and thin lists are noindex");
const sm = readFileSync(new URL("../app/sitemap.js", import.meta.url), "utf8");
ok(/festivalsModel\([^\n]*\.indexable/.test(sm) && /\.\.\.festivals\b/.test(sm), "the sitemap lists it by the same rule");

console.log(`test-festivals: OK (${n} assertions)`);
