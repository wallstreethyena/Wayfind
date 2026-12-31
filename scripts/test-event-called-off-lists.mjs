#!/usr/bin/env node
// test-event-called-off-lists: an event whose TICKETS are cancelled or postponed is off every list.
//
// 2026-12-31: the daily ticket sweep writes a cancellation to wf_events.ticket_status and never
// edits event_status. isTrusted() and the searches asked event_status alone, so a called-off event
// kept its regular card, search result and venue-sheet line. This EXECUTES each list with the same
// row twice, called off and not, so a list that rejects everything fails too. Sold out stays listed.
import { readFileSync } from "node:fs";
import { eventCalledOff, resetNoSaleEventsMemo } from "../lib/ticketAvailability.js";
import { EVENT_COLUMNS, curatedFeedEvents, eventStillOn, isEligible, isTrusted } from "../lib/curatedEvents.js";
import { filterEligibleVenueEvents } from "../lib/gamePlan.js";
import { GUIDE_EVENT_LINKS, guideEventLinkRows, fetchGuideEventLinks } from "../lib/guideEventLinks.js";
import { buildCandidates } from "../lib/itineraryTemplates.js";
import { buildFloridaIntelligencePacket } from "../lib/floridaIntelligence.js";
import { relatedUpcomingEvents } from "../lib/eventRelatedPicks.js";
import { searchLibrary } from "../lib/unifiedSearch.js";
import { searchExperienceCatalogCards, searchResultCards } from "../lib/searchCards.js";

let pass = 0;
const fail = [];
const ok = (condition, message) => { if (condition) pass++; else fail.push(message); };

const TODAY = "2026-12-31";
const NOW = new Date("2026-12-31T17:00:00Z");
const EVENT = Object.freeze({
  event_id: "called-off-control-2026", slug: "called-off-control-2026", event_name: "Harborlight Concert", short_title: "Harborlight Concert",
  city: "Sarasota", state: "FL", lat: 27.336, lng: -82.53, venue: "Harbor Hall Control", place_id: "ChIJcontrolcontrolcontrol",
  category: "music", subcategory: "concert", tags: ["music"], audience: [], event_status: "scheduled", ticket_status: "on_sale",
  start_date: "2026-12-31", end_date: "2027-01-02", start_time: "19:00:00", timezone: "America/New_York",
  source_tier: 1, verification_confidence: "high", card_hook: "A real hook.", why_go: "A real reason to go.",
  official_event_url: "https://example.org/harborlight", source_url: "https://example.org/harborlight", link_ok: true,
});
const OFF = ["cancelled", "canceled", "Cancelled", "postponed"];
const ON = [null, "", "on_sale", "not_yet_on_sale", "free", "sold_out", "off_sale"];
const withTickets = (ticket_status) => ({ ...EVENT, ticket_status });

/** The same check for every list: called off is out, everything else is in. */
async function lists(name, shows) {
  for (const status of ON) ok(await shows(withTickets(status)) === true, `${name}: CONTROL, tickets "${status}" still shows`);
  for (const status of OFF) ok(await shows(withTickets(status)) === false, `${name}: tickets "${status}" is off the list`);
}

const json = (body) => ({ ok: true, status: 200, json: async () => body });
const env = { NEXT_PUBLIC_SUPABASE_URL: "https://abcdefghijklmnop.supabase.co", NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon", SUPABASE_URL: "https://abcdefghijklmnop.supabase.co", SUPABASE_ANON_KEY: "anon" };
/** A database that answers only the columns a read asks for: a filter on a column nobody selected cannot work. */
const dbFor = (row, { index = false } = {}) => async (input) => {
  const url = new URL(String(input));
  if (url.pathname.endsWith("/rpc/wf_search_documents_query")) return index ? json([INDEXED]) : { ok: false, status: 404, json: async () => ({}) };
  if (!url.pathname.endsWith("/wf_events")) return json([]);
  const columns = (url.searchParams.get("select") || "").split(",");
  return json([Object.fromEntries(columns.filter((c) => c in row).map((c) => [c, row[c]]))]);
};
/** The search index row: it holds no ticket status at all. */
const INDEXED = { document_id: "event:" + EVENT.event_id, kind: "event", title: EVENT.event_name, href: "/florida-events/" + EVENT.slug, city_slug: "sarasota", city_name: "Sarasota", category: "events", start_date: EVENT.start_date, end_date: EVENT.end_date };
const mentions = (value) => JSON.stringify(value ?? null).includes(EVENT.slug);

await lists("eventCalledOff", async (row) => eventCalledOff(row) === false);
await lists("eventStillOn", async (row) => eventStillOn(row));
await lists("isTrusted", async (row) => isTrusted(row));
await lists("isEligible", async (row) => isEligible(row, { now: NOW }));
await lists("events feed cards", async (row) => curatedFeedEvents([row], { now: NOW }).length === 1);
await lists("venue sheet", async (row) => filterEligibleVenueEvents([row], { id: EVENT.place_id, name: EVENT.venue }, { now: NOW }).length === 1);
await lists("guide event links", async (row) => guideEventLinkRows([row], { today: TODAY }).length === 1);
await lists("day plan templates", async (row) => mentions(buildCandidates([], [row], { todayStr: TODAY, horizonStr: "2027-01-10" })));
await lists("trending packet", async (row) => mentions(buildFloridaIntelligencePacket({ today: TODAY, nowMs: NOW.getTime(), events: [row] })));
await lists("coming up nearby", async (row) => mentions(relatedUpcomingEvents([row], { slug: "another", event_id: "another", city: "Sarasota", lat: 27.33, lng: -82.53 }, TODAY)));
await lists("guide links read", async (row) => mentions(await fetchGuideEventLinks(Object.keys(GUIDE_EVENT_LINKS)[0], { today: TODAY, env, fetcher: dbFor(row) })));

// Every read below feeds one of those filters, so each must select the column.
for (const [file, find] of [
  ["lib/searchCards.js", /url\.searchParams\.set\("select", "event_id,([^"]+)"/],
  ["lib/searchCards.js", /EXPERIENCE_EVENT_FIELDS = "([^"]+)"/],
  ["lib/unifiedSearch.js", /set\("select", "event_id,([^"]+)"/],
  ["lib/grokBuzzServer.js", /EVENT_FIELDS = "([^"]+)"/],
  ["lib/guideEventLinks.js", /q\.set\("select", "([^"]+)"/],
  ["lib/itineraryTemplates.js", /select=(event_id,[a-z_,]+)/],
  ["lib/floridaIntelligenceServer.js", /wf_events\?select=([a-z_,]+)/],
]) {
  const found = readFileSync(new URL("../" + file, import.meta.url), "utf8").match(find);
  ok(!!found && found[1].split(",").includes("ticket_status"), `${file} reads ticket_status with its events`);
}
ok(EVENT_COLUMNS.split(",").includes("ticket_status"), "the shared event read selects ticket_status");

await lists("library search", async (row) => mentions(await searchLibrary({ query: "harborlight", env, fetchImpl: dbFor(row), today: TODAY, nowMs: NOW.getTime() })));
await lists("library search over the index", async (row) => {
  resetNoSaleEventsMemo();
  return mentions(await searchLibrary({ query: "harborlight", env, fetchImpl: dbFor(row, { index: true }), today: TODAY, nowMs: NOW.getTime() }));
});
await lists("search cards", async (row) => mentions(await searchResultCards({ query: "harborlight", lat: 27.336, lng: -82.53, env, fetchImpl: dbFor(row), places: [], guides: [], ownedPlaces: [], today: TODAY, nowMs: NOW.getTime() })));
await lists("experience search", async (row) => mentions(await searchExperienceCatalogCards({ query: "harborlight concert", near: "Sarasota", env, fetchImpl: dbFor(row), nowMs: NOW.getTime() })));

if (fail.length) {
  console.error(`test-event-called-off-lists: FAIL ${fail.length} of ${pass + fail.length}`);
  for (const f of fail) console.error("  - " + f);
  process.exit(1);
}
console.log(`test-event-called-off-lists: OK ${pass} checks`);
