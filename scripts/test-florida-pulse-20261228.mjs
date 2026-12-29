#!/usr/bin/env node
// Locks the December 28, 2026 Florida Trends overlay: verified towns, official
// ticket URLs, no invented Viator pid, Shen Yun dates, and ended Christmas
// rails that keep their permanent URLs.
import { readFileSync } from "node:fs";
import {
  FLORIDA_PULSE_2026_12_28_EVENTS,
  floridaPulse20261228LiveRow,
  floridaPulse20261228EndedRow,
  mergeFloridaPulse20261228Events,
  floridaPulse20261228PlaceEditorial,
  ENDED_DEC_2026_RAIL_SLUGS,
} from "../lib/floridaPulse20261228.js";
import { fetchCuratedEventBySlug, fetchCuratedEvents, fetchEndedEventBySlug } from "../lib/curatedEvents.js";
import { nyeRegionForCity } from "../lib/newYearsEve.js";
import { christmasResearchSitemapRows } from "../lib/christmasResearch.js";

let failures = 0;
const ok = (cond, msg) => { if (!cond) { failures++; console.error("  FAIL " + msg); } };

const bySlug = Object.fromEntries(FLORIDA_PULSE_2026_12_28_EVENTS.map((row) => [row.slug, row]));

ok(bySlug["tampa-water-lantern-festival-dade-city-2026"]?.city === "Dade City", "lantern festival stays in Dade City");
ok(bySlug["tampa-water-lantern-festival-dade-city-2026"]?.start_date === "2026-12-31", "lantern festival is December 31, 2026");
ok(bySlug["tampa-water-lantern-festival-dade-city-2026"]?.official_ticket_url === "https://thelightsfest.com/tampa-water-lantern-festival/", "lantern tickets use the organizer page");

ok(bySlug["yacht-starship-nye-dinner-cruise-2026"]?.start_time === "22:30:00", "dinner cruise uses the official 10:30 PM sailing");
ok(bySlug["yacht-starship-nye-dinner-cruise-2026"]?.city === "Tampa", "dinner cruise stays in Tampa");
ok(bySlug["yacht-starship-nye-cruise-2026"]?.start_time === "21:30:00", "premium cruise keeps the official 9:30 PM sailing");
ok(!JSON.stringify(FLORIDA_PULSE_2026_12_28_EVENTS).includes("viator.com"), "no invented Viator product URL");
ok(bySlug["yacht-starship-nye-dinner-cruise-2026"]?.official_ticket_url === "https://yachtstarship.com/event/new-years-eve-dinner-cruise/", "dinner cruise tickets stay on the official page");

ok(bySlug["new-years-eve-at-utc-2026"]?.city === "Sarasota", "UTC NYE stays in Sarasota");
ok(bySlug["new-years-eve-at-utc-2026"]?.slug !== "utc-holidays-2026", "UTC NYE is a separate page from Holidays at UTC");
ok(nyeRegionForCity("Dade City") === "tampa-bay", "Dade City belongs to the Tampa Bay New Year's region");

ok(bySlug["cedar-hollow-christmas-lights-sarasota-2026"]?.city === "Sarasota", "Cedar Hollow stays in Sarasota");
ok(bySlug["cedar-hollow-christmas-lights-sarasota-2026"]?.end_date === "2026-12-31", "Cedar Hollow runs through December 31");

ok(bySlug["tampa-bay-rodeo-family-festival-2027"]?.city === "Dover", "rodeo stays in Dover, not Tampa");
ok(bySlug["tampa-bay-rodeo-family-festival-2027"]?.start_date === "2027-01-15", "rodeo opens January 15, 2027");

ok(bySlug["shen-yun-mahaffey-theater-2027"]?.start_date === "2027-01-29", "Shen Yun opens January 29, 2027");
ok(bySlug["shen-yun-mahaffey-theater-2027"]?.end_date === "2027-01-31", "Shen Yun run includes the January 31 matinee");
ok(bySlug["shen-yun-mahaffey-theater-2027"]?.city === "St. Petersburg", "Shen Yun stays in St. Petersburg");
ok(!FLORIDA_PULSE_2026_12_28_EVENTS.some((row) => /guava/i.test(row.event_name + row.slug)), "Big Guava stays out");

const today = "2026-12-28";
ok(floridaPulse20261228LiveRow("tampa-water-lantern-festival-dade-city-2026", today)?.slug, "lantern page is live on December 28");
ok(floridaPulse20261228EndedRow("cedar-hollow-christmas-lights-sarasota-2026", "2027-01-01")?.event_status === "completed", "Cedar Hollow ends after December 31 without deleting the slug");
ok(ENDED_DEC_2026_RAIL_SLUGS.includes("winter-wonder-lights-dover-2026"), "Dover lights stay on the ended-rail list");

const merged = mergeFloridaPulse20261228Events([{ event_id: "utc-holidays-2026", slug: "utc-holidays-2026" }], { upcomingFrom: today });
ok(merged.some((row) => row.slug === "new-years-eve-at-utc-2026"), "overlay adds UTC NYE beside the existing holidays page");
ok(merged.filter((row) => row.slug === "utc-holidays-2026").length === 1, "Holidays at UTC is not duplicated");

const cma = floridaPulse20261228PlaceEditorial("ChIJiZrtZSvxwogRE9eu4Xpy9Yc");
const guppy = floridaPulse20261228PlaceEditorial("ChIJcfbNVFbwwogR80cj3AA365M");
ok(cma?.why_here.length >= 160 && (cma.why_here + cma.local_tip + cma.best_time).length >= 220, "CMA editorial clears the place-page copy floor");
ok(guppy?.why_here.length >= 160 && (guppy.why_here + guppy.local_tip + guppy.best_time).length >= 220, "Guppy's editorial clears the place-page copy floor");
ok(/online ticketing is temporarily unavailable/i.test(cma.local_tip), "CMA holiday note keeps the ticketing warning");

function fakeReader(rows) {
  const chain = {
    select: () => chain, in: () => chain, or: () => chain, order: () => chain, eq: () => chain, retry: () => chain,
    abortSignal: () => chain, limit: async () => ({ data: rows, error: null }),
    range: async (from) => ({ data: from === 0 ? rows : [], error: null }),
    maybeSingle: async () => ({ data: rows[0] || null, error: null, status: 200 }),
  };
  return { from: () => chain };
}

const listed = await fetchCuratedEvents({ db: fakeReader([]), signal: null });
ok(Array.isArray(listed) && listed.length === 0, "a successful empty catalog read stays empty");
ok(mergeFloridaPulse20261228Events([], { upcomingFrom: today }).some((row) => row.slug === "tampa-water-lantern-festival-dade-city-2026"), "the overlay merge adds the lantern page to a live catalog");
// Every date-dependent read below takes the fixed reference day, so this guard
// reads the same on Jan 2 as on Dec 28 (reviewer, Dec 28).
const dinner = await fetchCuratedEventBySlug("yacht-starship-nye-dinner-cruise-2026", { db: fakeReader([]), today });
ok(dinner?.city === "Tampa" && dinner.start_time === "22:30:00", "slug read serves the overlay dinner cruise on December 28");
const ended = await fetchEndedEventBySlug("cedar-hollow-christmas-lights-sarasota-2026", { db: fakeReader([]), today });
ok(ended == null, "a live overlay slug is not treated as ended on December 28");
const endedLater = await fetchEndedEventBySlug("cedar-hollow-christmas-lights-sarasota-2026", { db: fakeReader([]), today: "2027-01-02" });
ok(endedLater?.event_status === "completed", "the same overlay slug reads as ended on January 2");
ok((await fetchCuratedEventBySlug("yacht-starship-nye-dinner-cruise-2026", { db: fakeReader([]), today: "2027-01-02" })) === null, "the dinner cruise is no longer served live on January 2");

// Dedupe before filtering (reviewer, Dec 28): the catalog's own record for an
// overlay key, read with no status or date filter, wins over the overlay. A
// night the catalog cancelled never comes back as the older scheduled copy.
const cancelledUtc = { event_id: "utc-nye-2026", slug: "new-years-eve-at-utc-2026", event_status: "cancelled" };
ok(!mergeFloridaPulse20261228Events([], { upcomingFrom: today, known: [cancelledUtc] }).some((row) => row.slug === "new-years-eve-at-utc-2026"), "a cancelled catalog record keeps its older overlay out");
ok(mergeFloridaPulse20261228Events([], { upcomingFrom: today, known: [cancelledUtc] }).some((row) => row.slug === "tampa-water-lantern-festival-dade-city-2026"), "positive control: overlay rows with no catalog record still join");
// The same single catalog read returns every row carrying an overlay key,
// whatever its status, and the filters run after the dedupe.
function scopedReader(rows) {
  const asked = [];
  const c = {
    select: () => c, in: (col) => { asked.push({ in: col }); return c; }, or: (f) => { asked.push({ or: f }); return c; }, order: () => c, eq: () => c, lte: () => c, retry: () => c, abortSignal: () => c,
    limit: async () => ({ data: rows, error: null }),
    range: async (from) => ({ data: from === 0 ? rows : [], error: null }),
  };
  return { asked, from: () => c };
}
const catalogUtc = { ...cancelledUtc, start_date: "2026-12-31", end_date: "2026-12-31", state: "FL", city: "Sarasota" };
const withCancelled = scopedReader([catalogUtc]);
const served = await fetchCuratedEvents({ db: withCancelled, overlay: true, signal: null, upcomingFrom: today });
ok(!served.some((row) => row.slug === "new-years-eve-at-utc-2026"), "the catalog read keeps a cancelled overlay night out (and never serves the cancelled row)");
ok(served.some((row) => row.slug === "tampa-water-lantern-festival-dade-city-2026"), "the catalog read still adds overlay nights with no catalog record");
ok(withCancelled.asked.length === 1 && withCancelled.asked[0].or && /^and\(event_status\.in\.\(scheduled,sold_out\),or\(end_date\.gte\.2026-12-28/.test(withCancelled.asked[0].or) && /slug\.in\./.test(withCancelled.asked[0].or) && /event_id\.in\.\([^)]*"utc-nye-2026"/.test(withCancelled.asked[0].or), "one read: live rows filtered by status and date, plus every overlay key in any status");
const movedLater = await fetchCuratedEvents({ db: scopedReader([{ event_id: "tampa-water-lantern-festival-dade-city-2026", slug: "tampa-water-lantern-festival-dade-city-2026", event_status: "scheduled", start_date: "2027-03-06", end_date: "2027-03-06", state: "FL" }]), overlay: true, signal: null, upcomingFrom: today, startsThrough: "2027-01-10" });
ok(!movedLater.some((row) => row.slug === "tampa-water-lantern-festival-dade-city-2026"), "a catalog row moved out of the window keeps its older overlay date out too");
const liveUtc = await fetchCuratedEvents({ db: scopedReader([{ ...catalogUtc, event_status: "scheduled", event_name: "Catalog UTC" }]), overlay: true, signal: null, upcomingFrom: today });
ok(liveUtc.filter((row) => row.slug === "new-years-eve-at-utc-2026").length === 1 && liveUtc.find((row) => row.slug === "new-years-eve-at-utc-2026")?.event_name === "Catalog UTC", "a live catalog record wins over the overlay copy, listed once");
const scheduledLater = await fetchEndedEventBySlug("cedar-hollow-christmas-lights-sarasota-2026", { db: fakeReader([{ slug: "cedar-hollow-christmas-lights-sarasota-2026", event_status: "scheduled", state: "FL", city: "Sarasota" }]), today: "2027-01-02" });
ok(scheduledLater == null, "a catalog row in another state is never replaced by the overlay's ended copy");

const sitemapChristmas = christmasResearchSitemapRows("https://www.gowayfind.com", "2026-12-28", new Set());
ok(!sitemapChristmas.some((row) => row.url.endsWith("/winter-wonder-lights-dover-2026")), "Dover lights leave the upcoming Christmas sitemap after December 27");
ok(!sitemapChristmas.some((row) => /christmas-eve|christmas-day/.test(row.url)), "ended Christmas Eve and Christmas Day research pages are off the upcoming sitemap");

const research = readFileSync(new URL("../lib/christmasLocalPlaces2026.js", import.meta.url), "utf8");
ok(research.includes("winter-wonder-lights-dover-2026") && research.includes('end_date: "2026-12-27"'), "Dover lights keep their permanent research row and December 27 end");

if (failures) {
  console.error(`test-florida-pulse-20261228: FAIL (${failures})`);
  process.exit(1);
}
console.log(`test-florida-pulse-20261228: OK (${FLORIDA_PULSE_2026_12_28_EVENTS.length} overlay events, 2 place pages, ended Dover URL kept)`);
