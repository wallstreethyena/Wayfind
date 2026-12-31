#!/usr/bin/env node
// test-event-called-off-lists: an event whose TICKETS are cancelled or postponed is off every list.
//
// 2026-12-31: the daily ticket sweep writes a cancellation to wf_events.ticket_status and never
// edits event_status. isTrusted() and the searches asked event_status alone, so a called-off event
// kept its regular card, search result and venue-sheet line. This EXECUTES each list with the same
// row twice, called off and not, so a list that rejects everything fails too. Sold out stays listed.
import { readFileSync } from "node:fs";
import { eventCalledOff, noSaleEvents, resetNoSaleEventsMemo } from "../lib/ticketAvailability.js";
import { EVENT_COLUMNS, curatedFeedEvents, eventStillOn, isEligible, isTrusted } from "../lib/curatedEvents.js";
import { filterEligibleVenueEvents } from "../lib/gamePlan.js";
import { GUIDE_EVENT_LINKS, guideEventLinkRows, fetchGuideEventLinks } from "../lib/guideEventLinks.js";
import { buildCandidates, liveStops } from "../lib/itineraryTemplates.js";
import { NYE_RESEARCHED_2026, NYE_TICKETED_2026, nyeModel } from "../lib/newYearsEve.js";
import { canScheduleOnDate } from "../lib/plannerGeo.js";
import { currentSeriesEvent } from "../lib/comparePages.js";
import { readNextEditionSlugs, weekendEventCard } from "../lib/weekendItineraryRead.js";
import { fetchNextEditionSlug } from "../lib/curatedEvents.js";
import { mergeChristmasResearch } from "../lib/christmasResearch.js";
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

await lists("planner", async (row) => canScheduleOnDate({ eventStatus: row.event_status, ticketStatus: row.ticket_status, startDate: row.start_date, endDate: row.end_date }, TODAY).allowed);
await lists("compare page", async (row) => currentSeriesEvent([{ ...row, event_series_id: "s1" }], "s1", TODAY) !== null);
await lists("weekend plan card", async (row) => weekendEventCard(row, { slug: "x", today: TODAY }) !== null);
await lists("saved day plan stop", async (row) => {
  resetNoSaleEventsMemo();
  const unavailable = await noSaleEvents({ env, fetchImpl: dbFor(row) });
  return liveStops({ stops: [{ kind: "event", slug: row.slug, ref_id: row.event_id, end_date: row.end_date }] }, TODAY, unavailable).length === 1;
});
/** A Supabase reader that answers only the columns selected. */
const readerFor = (row) => ({ from: () => {
  let columns = [];
  const chain = new Proxy({}, { get: (_, key) => {
    if (key === "then") return (done) => done({ data: [Object.fromEntries(columns.filter((c) => c in row).map((c) => [c, row[c]]))], error: null });
    return (arg) => { if (key === "select") columns = arg.split(","); return chain; };
  } });
  return chain;
} });
await lists("next edition of a weekend plan", async (row) => (await readNextEditionSlugs(["s1"], TODAY, { db: readerFor({ ...row, event_series_id: "s1" }) })).size === 1);
await lists("next edition redirect", async (row) => (await fetchNextEditionSlug({ slug: "older", event_series_id: "s1" }, { db: readerFor({ ...row, event_series_id: "s1" }) })) === EVENT.slug);

// Checked-in Christmas facts carry their own ticket status and must not undo a cancellation.
for (const id of ["a-motown-christmas-wbtt-sarasota-2026", "wbtt-motown-christmas-2026", "selby-nye-gala-2026", "palma-sola-winter-nights-2026", "sarasota-art-museum-barker-holiday-2026"]) {
  const merge = (ticket_status) => mergeChristmasResearch([{ ...withTickets(ticket_status), event_id: id, slug: id }]).filter((row) => row.event_id === id);
  ok(merge("on_sale").length === 1 && merge("on_sale").every(isTrusted), `Christmas facts, ${id}: CONTROL, a live row stays listed`);
  ok(merge("cancelled").every((row) => !isTrusted(row)), `Christmas facts, ${id}: a cancelled row stays off`);
}

// New Year's Eve pages hold their own copy of a party (organizer pick, partner listing). When the
// database row is called off, its copies leave with it instead of coming back as live cards.
{
  const base = nyeModel([], TODAY, { now: NOW });
  ok(base.all.length > 50, "New Year's Eve: CONTROL, the code-held parties are listed");
  let folded = 0;
  for (const pick of [...NYE_RESEARCHED_2026, ...NYE_TICKETED_2026]) {
    const row = { ...EVENT, event_id: "nye-row-2026", slug: "nye-row-2026", event_name: pick.name, short_title: pick.name, city: pick.city, venue: pick.venue,
      tags: ["new-years-eve"], start_date: TODAY, end_date: TODAY, start_time: pick.time || "21:00:00", ticket_status: "on_sale" };
    const on = nyeModel([row], TODAY, { now: NOW });
    if (!on.all.some((c) => c.slug === row.slug) || on.all.length > base.all.length) continue; // stands beside the pick, does not replace it
    folded++;
    const sameName = (model) => model.all.filter((c) => c.name === pick.name && c.city === pick.city).length;
    const off = nyeModel([{ ...row, ticket_status: "cancelled" }], TODAY, { now: NOW });
    ok(off.all.length < base.all.length && sameName(off) < sameName(base), `New Year's Eve: a called-off "${pick.name}" (${pick.city}) takes its copy with it`);
    ok(on.all.length - off.all.length === 1 && off.curatedCount === 0, `New Year's Eve: only "${pick.name}" leaves`);
    const sold = nyeModel([{ ...row, ticket_status: "sold_out" }], TODAY, { now: NOW });
    ok(sold.all.some((c) => c.slug === row.slug), `New Year's Eve: CONTROL, a sold out "${pick.name}" still shows`);
  }
  // Two real rows matched by slug, not by name.
  for (const [slug, id, name, city] of [["lettuce-new-years-eve-miami-beach-bandshell-2026", "tm_Z7r9jZ1AAZbk3", "Lettuce at the Bandshell", "Miami Beach"], ["mosi-quantum-countdown-noon-years-eve-tampa-2026", "quantum-countdown-mosi-2026", "Noon Year's Eve Control", "Tampa"]]) {
    ok(base.all.some((c) => c.id === id), `New Year's Eve: CONTROL, ${id} is held in code`);
    const off = nyeModel([{ ...EVENT, event_id: slug, slug, event_name: name + " New Year's Eve", short_title: null, city, end_date: TODAY, ticket_status: "cancelled" }], TODAY, { now: NOW });
    ok(!off.all.some((c) => c.id === id || c.slug === slug), `New Year's Eve: a called-off ${slug} takes ${id} with it`);
  }
  ok(folded >= 60, `New Year's Eve: CONTROL, the test really replaced code-held parties (${folded})`);
}

// Search waits once, not on every request, when the no-sale read is down.
{
  resetNoSaleEventsMemo();
  let reads = 0;
  const down = async () => { reads++; throw new Error("down"); };
  const at = NOW.getTime();
  await noSaleEvents({ env, fetchImpl: down, now: at, failureRestMs: 60_000 });
  await noSaleEvents({ env, fetchImpl: down, now: at + 1000, failureRestMs: 60_000 });
  ok(reads === 1, "a failed no-sale read is not repeated inside its rest");
  await noSaleEvents({ env, fetchImpl: down, now: at + 61_000, failureRestMs: 60_000 });
  ok(reads === 2, "and is tried again after it");
  await noSaleEvents({ env, fetchImpl: down, now: at + 62_000 });
  ok(reads === 3, "a caller that did not ask for the rest still reads (the partner redirect)");
  resetNoSaleEventsMemo();
}

// Every read below feeds one of those filters, so each must select the column.
for (const [file, find] of [
  ["lib/searchCards.js", /url\.searchParams\.set\("select", "event_id,([^"]+)"/],
  ["lib/searchCards.js", /EXPERIENCE_EVENT_FIELDS = "([^"]+)"/],
  ["lib/unifiedSearch.js", /set\("select", "event_id,([^"]+)"/],
  ["lib/grokBuzzServer.js", /EVENT_FIELDS = "([^"]+)"/],
  ["lib/guideEventLinks.js", /q\.set\("select", "([^"]+)"/],
  ["lib/itineraryTemplates.js", /select=(event_id,[a-z_,]+)/],
  ["lib/communityGuides.js", /&select=(event_id,[a-z_,]+)/],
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
