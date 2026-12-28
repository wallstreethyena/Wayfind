#!/usr/bin/env node
// check-event-pairings — the "make it an outing" nearby module and the visual
// event cards. Two owner asks (2026-08-23): "other places near the location
// worth going to that pair well," and "turn these into the place cards we have."
//
// v3 (2026-09-22): eventPairings now runs every candidate through the outing
// engine (lib/eventOuting.js) instead of a bare governed-score sort — the
// SLOT-FILL behavior (which archetype gets which places, AVOID, timing) is
// scripts/check-event-outing.mjs's job. This file stays the plumbing guard:
// the module's public contract (signature, self-exclusion, the floor, the
// "genuinely nearby" cap, /p/ links), the v3 Data Cache boundary (now keyed
// on the event's CLASSIFICATION as well as its coordinates), and the two
// honesty rules the visual cards must never break:
//   1. AN EVENT NEVER CARRIES A WAYFIND SCORE. A place is quality-ranked; an
//      event is dated. The hub card badge is the DATE, and the hub must not
//      render a score chip on the event. (The PLACES inside the pairing module
//      are real places and DO carry their score — that is correct and different.)
//   2. NEVER A THIN SHELF. Below a three-card floor the section does not render,
//      so an event with little owned inventory nearby (Daytona, measured) shows
//      nothing rather than one lonely card.
// Hermetic fixture: WRITE stub creds unconditionally (never read ambient env),
// so buildNearbyPool proceeds past its "no creds -> []" guard and uses the
// injected fetchImpl below. The stub URL is never actually fetched.
const STUB_SUPABASE_URL = "https://stub.supabase.co";
const STUB_SUPABASE_ANON_KEY = "stub-anon-key";
process.env.NEXT_PUBLIC_SUPABASE_URL = STUB_SUPABASE_URL;
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = STUB_SUPABASE_ANON_KEY;

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { eventNearbyPlaces } from "../lib/eventNearbyPlaces.js";
import { mergeEventMapPlaces } from "../lib/eventMapPlaces.js";
import { eventPairings, pairingHref } from "../lib/eventPairings.js";
import { storedPlaceHeader } from "../lib/locationHonesty.js";
import { timeEventPairings } from "../lib/eventOutingTiming.js";
import { classifyEvent, fillOutingSlots, outingCacheKey } from "../lib/eventOuting.js";
import { parkOutingPolicy, parkOutingPosition } from "../lib/eventParkAccess.js";
import {
  createCachedEventPairings,
  EVENT_PAIRINGS_CACHE_KEY,
  EVENT_PAIRINGS_REVALIDATE_SECONDS,
} from "../lib/eventPairingsCache.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let pass = 0;
const fail = [];
const ok = (c, m) => { if (c) pass++; else fail.push(m); };

// A valid wf_inventory row (passes placeAllowed(food) + governedScore). Default
// type/distance are tuned so an ORIGIN with no name/segment/time (classifies
// as the generic_day archetype's plain lunch/coffee/dinner/dessert slots)
// stays inside every default per-slot maxMi without widening — plumbing tests
// below care about counts and identity, not the outing engine's slot-fill
// judgment (that is scripts/check-event-outing.mjs's job).
const mkRow = (i, { dLat = 0.002, primaryType = "restaurant", types } = {}) => ({
  place_id: "p" + i, name: "Test Kitchen " + i,
  lat: 25.7272 + dLat * i, lng: -80.2578,
  primary_type: primaryType, google_types: types || [primaryType, "food", "point_of_interest"],
  signals: { rating: 4.8, reviews: 2000 + i, priceNum: 2 }, status: "OPERATIONAL",
  photo_ref: "places/p" + i + "/photos/x",
});
// Only the "food" ring is fed, so a stub is enough; the other cats return [].
const stub = (rows) => async (url) => ({ ok: true, json: async () => (String(url).includes("category=eq.food") ? rows : []) });
const ORIGIN = { lat: 25.7272, lng: -80.2578, city: "Miami", place_id: "p2" };

// Venue geography is a search origin. Each stop needs its own evidence.
{
  const rows = Array.from({ length: 8 }, (_, i) => mkRow(i + 1));
  const run = fields => eventPairings(ORIGIN, { fetchImpl: stub(rows.map(p => ({ ...p, ...fields }))) });
  const none = await run({});
  const local = await run({ locality: "Coral Gables" });
  const postal = await run({ postal_city: "South Miami", locality: "Coral Gables" });
  const loc = p => new URL(pairingHref(p), "https://www.gowayfind.com").searchParams.get("loc");
  const ids = picks => picks.map(p => p.id).join(",");
  ok(none.length >= 3 && ids(none) === ids(local) && ids(local) === ids(postal), "correcting a city keeps place IDs and order");
  ok(none.every(p => !p.city && !storedPlaceHeader(p) && !loc(p)), "missing place geography never inherits the venue city");
  ok(local.every(p => storedPlaceHeader(p).startsWith("Coral Gables") && loc(p) === "Coral Gables"), "Census locality on both card and link");
  ok(postal.every(p => storedPlaceHeader(p).startsWith("South Miami") && loc(p) === "South Miami"), "verified postal city wins on both card and link");
  const [old, fresh] = timeEventPairings(ORIGIN, [{ ...none[0], city: ORIGIN.city }, postal[1]]);
  ok(!loc(old) && !storedPlaceHeader(old) && loc(fresh) === "South Miami", "prior venue-only cities cannot leak while older rows age out");
}

const EPCOT_EVENT = { event_id: "epcot-festival-holidays-2026", place_id: "ChIJGzFs3q9_3YgRvZd1y2NSJOo", lat: 28.3747, lng: -81.5494, audience: ["families"] };
const MICKEY_EVENT = { event_id: "mnsshp-2026", place_id: "ChIJgUulalN-3YgRGoTaWM2LawY", lat: 28.4177, lng: -81.5812, audience: ["families"], start_time: "19:00" };
{
  // Coordinates from identified owned venues; deliberately neutral fixture
  // names and IDs ensure neither the position nor the label depends on a name.
  const epcot = parkOutingPolicy(EPCOT_EVENT.event_id);
  const magic = parkOutingPolicy(MICKEY_EVENT.event_id);
  const point = (lat, lng) => ({ id: "fixture", name: "Ordinary place", lat, lng });
  for (const [lat, lng] of [[28.3735297, -81.5467623], [28.3715732, -81.547478], [28.3718849, -81.5472193], [28.3704824, -81.5518782], [28.374021, -81.5525481]]) {
    ok(parkOutingPosition(epcot, point(lat, lng)) === "inside", "Space 220 and the reported EPCOT pavilions and rides have inside positions");
  }
  for (const [lat, lng] of [[28.4193576, -81.5811934], [28.4194726, -81.5846579], [28.41799, -81.58336], [28.4183892, -81.5796832]]) {
    ok(parkOutingPosition(magic, point(lat, lng)) === "inside", "the identified castle, lands and theater have inside positions at Magic Kingdom");
  }
  ok(parkOutingPosition(epcot, point(28.378397, -81.548224)) === "outside" && parkOutingPosition(epcot, point(28.371274, -81.5571201)) === "outside", "the EPCOT visitor lot and Beaches & Cream are outside even though the old 900 metre circle encloses both");
  ok(parkOutingPosition(epcot, point(28.368861, -81.5544334)) === null && parkOutingPosition(epcot, point(NaN, -81.55)) === null, "an edge pin or missing coordinate cannot establish access");
  ok(parkOutingPosition(epcot, point(28.3575, -81.5583)) === null && parkOutingPosition(epcot, point(28.3656, -81.529)) === null, "stops inside another theme or water park cannot be promoted as outside alternatives");

  for (const [event, inside, outside, expectedSlots, admission] of [
    [EPCOT_EVENT, point(28.3735297, -81.5467623), point(28.371274, -81.5571201), ["lunch_before", "breakfast_before", "ice_cream_after", "park_time_after"], "Park admission required"],
    [MICKEY_EVENT, point(28.4193576, -81.5811934), point(28.405792, -81.58436), ["dinner_before", "ice_cream_after", "dessert_cafe_after"], "Separate party ticket required during the event"],
  ]) {
    const ctx = classifyEvent(event);
    const types = ["restaurant", "bakery", "ice_cream_shop", "park", "coffee_shop", "tourist_attraction"];
    const candidates = types.flatMap((primaryType, i) => [inside, outside].map((p, j) => ({
      ...p, id: `fixture-${i}-${j}`, primaryType, types: [primaryType], governed_score: j ? 78 : 97, distMi: j ? 1.45 : 0.15,
    })));
    candidates.push({ ...candidates[0], id: event.place_id }, { ...candidates[0], id: "edge", lat: 28.368861, lng: -81.5544334 });
    const picks = fillOutingSlots(ctx, candidates, { max: 12, photoWorthy: false });
    const outdoor = new Set(picks.filter((p) => p.outing.parkPosition === "outside").map((p) => p.outing.slotKey));
    ok(expectedSlots.every((key) => outdoor.has(key)), "each eligible core slot keeps its own outside choice, including in the bounded wider ring: " + event.event_id);
    const retained = picks.filter((p) => p.outing.parkPosition === "inside");
    ok(retained.length > 0 && retained.every((p) => p.rankingNote.includes(admission) && p.outing.slotLabel.includes(admission)), "kept inside cards and map pins state this event's actual ticket rule");
    ok(picks.every((p) => p.id !== event.place_id && p.id !== "edge" && !/\b(before|after|open|included)\b/i.test(p.outing.slotLabel) && p.outing.timing === "visit"), "a park pick cannot repeat the venue or promise opening before or after the event");
    const namedElsewhere = classifyEvent({ ...event, place_id: "unrelated-hall" });
    const otherAtVenue = classifyEvent({ ...event, event_id: "unrelated-show" });
    ok(!namedElsewhere.parkEvent && !otherAtVenue.parkEvent && outingCacheKey(ctx) !== outingCacheKey(otherAtVenue), "both stored identities are necessary and admission-specific outcomes have a distinct cache identity");
    const controls = fillOutingSlots(otherAtVenue, candidates, { max: 12, photoWorthy: false });
    ok(controls.every((p) => !p.outing.parkPosition) && controls.some((p) => p.outing.timing === "after"), "the same pool at an ordinary event preserves its existing timing and copy");
  }
}

// 1. A healthy set builds cards, excludes the event's own venue, scores each
//    place with THE Wayfind Score, and is stamped with the outing engine's
//    slot + ranking note. Mixed types so the "no more than 3 of the same
//    primaryType" cap (lib/eventOuting.js) doesn't itself trim the count.
{
  const res = await eventPairings(ORIGIN, { fetchImpl: stub([
    mkRow(1),
    mkRow(2),
    mkRow(3, { primaryType: "cafe", types: ["cafe", "food"] }),
    mkRow(4, { primaryType: "ice_cream_shop", types: ["ice_cream_shop", "food"] }),
    mkRow(5),
  ]) });
  ok(res.length === 4, `five nearby minus the event venue yields four pairings (got ${res.length})`);
  ok(!res.some((p) => p.id === "p2"), "the event's own venue (place_id) is never paired with itself");
  ok(res.every((p) => Number.isFinite(p.wfScore) && p.wfScore > 0), "every pairing carries a real Wayfind Score");
  ok(res.every((p) => p.wfScore === p.governed_score), "map, detail-link metadata, card badge, and ordering use the same governed score");
  ok(res.every((p) => Number.isFinite(p.distMi)), "every pairing carries a distance");
  ok(res.every((p) => p.outing && typeof p.outing.slotKey === "string" && p.outing.slotKey.length > 0), "every pairing is stamped with the outing slot it filled");
  ok(res.every((p) => / · \d+\.\d mi from the venue( · (Featured in creator posts|A photo stop worth planning))?$/.test(p.rankingNote || "")), "every pairing's ranking note names its slot and distance");
}

// 2. THE FLOOR. Two nearby places is not a shelf.
{
  const res = await eventPairings(ORIGIN, { fetchImpl: stub([mkRow(1), mkRow(3)]) });   // p2 excluded -> only 1 left anyway
  ok(res.length === 0, `below the three-card floor the module returns nothing (got ${res.length})`);
}

// 3. GENUINELY NEARBY. A place beyond maxMi is not "nearby" and is dropped.
{
  const near = [1, 2, 3].map((i) => mkRow(i, { dLat: 0.01 }));      // ~0.7–2mi
  const far = mkRow(9, { dLat: 0.09 });                              // ~55mi north
  const res = await eventPairings({ lat: 25.7272, lng: -80.2578, city: "Miami" }, { fetchImpl: stub([...near, far]) });
  ok(res.length >= 3 && !res.some((p) => p.id === "p9"), "a place beyond the nearby cap is excluded from the outing");
}

// An excluded ID cannot take a slot (including overflow) or reach either reader surface from an old result.
{
  const deniedId = "ChIJWSN54VZBw4gRJeqLPipSLEM";
  const publicId = "public-namesake";
  const restaurant = { ...mkRow(1), name: "Le Mans Kitchen" };
  const control = { ...restaurant, place_id: publicId };
  const denied = { ...restaurant, place_id: deniedId };
  const rows = [control, mkRow(3), mkRow(4), mkRow(5)];
  const select = (pool) => eventPairings(ORIGIN, { fetchImpl: stub(pool), max: 3 });
  const expected = await select(rows);
  const cold = await select([denied, ...rows]);
  ok(expected.some((p) => p.id === publicId) && JSON.stringify(cold) === JSON.stringify(expected), "restricted ID takes no slot or score from eligible controls, including its exact namesake");

  const misc = { name: "Le Mans Kitchen", primaryType: "florist", types: ["florist"], distMi: 0.1, governed_score: 90 };
  const overflow = fillOutingSlots(classifyEvent(ORIGIN), [{ ...misc, id: deniedId }, { ...misc, id: publicId }], { photoWorthy: false });
  ok(overflow.length === 1 && overflow[0].id === publicId && overflow[0].outing.slotKey === "also_nearby", "overflow retains the eligible namesake only");

  const publicCard = expected.find((p) => p.id === publicId);
  const oldPicks = [publicCard, { ...publicCard, id: deniedId }].map((p) => ({ ...p, href: pairingHref(p) }));
  const rail = eventNearbyPlaces(oldPicks, true);
  const pins = mergeEventMapPlaces(rail, []);
  ok(rail.length === 1 && rail[0].id === publicId && pins.length === 1 && pins[0].id === publicId, "previously selected cards and map pins both suppress the restricted ID");
}

// 3b. A place that no longer operates is never recommended (2026-09-30).
//     buildNearbyPool passes an explicit CLOSED_PERMANENTLY through; the
//     pairing boundary must not. Red proof: the same set with the row
//     OPERATIONAL does include it, so the absence is the gate, not luck.
{
  const closed = { ...mkRow(4, { primaryType: "cafe", types: ["cafe", "food"] }), status: "CLOSED_PERMANENTLY" };
  const set = [mkRow(1), mkRow(3), mkRow(5), mkRow(6, { primaryType: "ice_cream_shop", types: ["ice_cream_shop", "food"] })];
  const without = await eventPairings({ lat: 25.7272, lng: -80.2578, city: "Miami" }, { fetchImpl: stub([...set, closed]) });
  const withOpen = await eventPairings({ lat: 25.7272, lng: -80.2578, city: "Miami" }, { fetchImpl: stub([...set, { ...closed, status: "OPERATIONAL" }]) });
  ok(withOpen.some((p) => p.id === "p4"), "control: the same cafe is paired while it operates");
  ok(without.length >= 3 && !without.some((p) => p.id === "p4"), "a CLOSED_PERMANENTLY place is never paired with an event");
  const open = { ...withOpen.find(p => p.id === "p4"), id: "open", href: "/p/open" };
  const stale = [
    { ...open, id: "old", status: "CLOSED_PERMANENTLY" },
    { ...open, id: "temporary", status: "OPERATIONAL", businessStatus: "CLOSED_TEMPORARILY" },
    { ...open, id: "excluded", excluded: true },
    open,
  ];
  const remaining = (places) => places.length === 1 && places[0].id === open.id;
  ok(remaining(fillOutingSlots(classifyEvent(ORIGIN), stale, { photoWorthy: false })), "explicit closures cannot occupy outing or overflow slots");
  ok(remaining(eventNearbyPlaces(stale, true)), "cached and re-anchored nearby cards admit only the operating namesake");
  ok(remaining(mergeEventMapPlaces(stale, [])), "map admission independently drops old closure rows");
}

// 3c. A dense downtown fills a real shelf: twelve by default, not eight.
//     Before 2026-09-30 the concert slot quotas summed to 8, so no `max`
//     could ever show more; this runs the real pool + engine end to end.
{
  const food = ["restaurant", "italian_restaurant", "seafood_restaurant", "mexican_restaurant", "steak_house", "pizza_restaurant", "hamburger_restaurant", "diner"];
  const drink = ["bar", "pub", "brewery", "cocktail_bar", "wine_bar", "irish_pub", "lounge"];
  const mk = (t, i) => mkRow(20 + i, { dLat: 0.0002, primaryType: t, types: [t] });   // ~0.3 to 0.5 mi, a real downtown walk
  const foodRows = food.map(mk);
  const drinkRows = drink.map((t, i) => mk(t, food.length + i));
  const denseStub = async (url) => ({ ok: true, json: async () => (String(url).includes("category=eq.food") ? foodRows : String(url).includes("category=eq.nightlife") ? drinkRows : []) });
  const res = await eventPairings({ lat: 25.7272, lng: -80.2578, city: "Miami", name: "Indie Rock Night", segment: "Music", genre: "Rock", time: "20:00" }, { fetchImpl: denseStub });
  ok(res.length === 12, `a dense venue for an evening concert shows twelve picks, not eight (got ${res.length})`);
  ok(res.some((p) => p.outing.timing === "before") && res.some((p) => p.outing.timing === "after"), "the dense shelf covers both before and after the show");
}

// 4. Graceful nulls: no coordinates, no section.
{
  ok((await eventPairings({}, { fetchImpl: stub([mkRow(1)]) })).length === 0, "an event with no coordinates yields no pairings");
}

// The dynamic event route retains its historical fail-soft array API. Cache
// owners opt into completeness so configuration/read failures reject before a
// failure-shaped empty result can enter a persistent cache.
{
  process.env.NEXT_PUBLIC_SUPABASE_URL = "";
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "";
  const failSoft = await eventPairings(ORIGIN, { fetchImpl: stub([]) });
  let strictRejected = false;
  try { await eventPairings(ORIGIN, { fetchImpl: stub([]), requireComplete: true }); }
  catch (error) { strictRejected = /incomplete/.test(String(error?.message)); }
  process.env.NEXT_PUBLIC_SUPABASE_URL = STUB_SUPABASE_URL;
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = STUB_SUPABASE_ANON_KEY;
  ok(failSoft.length === 0, "the existing non-cached pairing API remains fail-soft");
  ok(strictRejected, "a cache-owned pairing load rejects missing configuration instead of returning a cacheable empty shelf");

  const partialFetch = async (requestUrl) => {
    const value = String(requestUrl);
    if (value.includes("category=eq.attractions")) throw new Error("fixture category outage");
    return { ok: true, json: async () => value.includes("category=eq.food") ? [1, 2, 3, 4].map((i) => mkRow(i)) : [] };
  };
  const partial = await eventPairings({ ...ORIGIN, place_id: "not-in-pool" }, { fetchImpl: partialFetch });
  let partialRejected = false;
  try { await eventPairings({ ...ORIGIN, place_id: "not-in-pool" }, { fetchImpl: partialFetch, requireComplete: true }); }
  catch (error) { partialRejected = /things-to-do/.test(String(error?.message)); }
  ok(partial.length >= 3, "the historical fail-soft path can still serve surviving categories");
  ok(partialRejected, "the cached path rejects a biased ranking when one category is unavailable");
}

// 5. The link goes into the app shell at /p/[id], carrying the place's own data.
{
  const href = pairingHref({ id: "abc", name: "Spot", city: "Miami", rating: 4.7, reviews: 900, wfScore: 92, cat: "Restaurant" });
  ok(href.startsWith("/p/abc"), "a pairing links to the canonical /p/[id] place page");
  ok(/sc=92/.test(href) && /t=Spot/.test(href), "the link carries the place's score and title for its card");
}

// 6. SOURCE — the visual event cards keep the events-never-scored rule.
const hub = readFileSync(path.join(ROOT, "app/florida-events/page.js"), "utf8");
ok(/e\.hero_image/.test(hub) && /<img|<CardPhoto/.test(hub), "the hub renders the event's hero image (visual place card)");
ok(/dateRangeLabel\(e\)/.test(hub), "the hub card badge is the DATE (dateRangeLabel)");
ok(!/PlaceScoreChip|wayfindScore\s*\(/.test(hub), "the hub never renders a Wayfind Score on an event card — an event is dated, not quality-ranked");

// 7. CACHE CONTRACT. The curated page is ISR, but the exhaustive inventory
// reader below eventPairings deliberately uses cache: "no-store". Execute the
// real wrapper against a cache double: the loader must run inside the boundary,
// identical identities must coalesce, every input that can change the answer
// must produce its own cache entry, and — v3 — the event's CLASSIFICATION is
// one of those inputs, so a concert and a food festival at the exact same
// venue never share a cache entry.
{
  const stored = new Map();
  const configs = [];
  const loads = [];
  let insideBoundary = false;
  let escapedBoundary = false;
  const cache = (fn, keyParts, options) => {
    configs.push({ keyParts, options });
    return async (...args) => {
      const key = JSON.stringify([...keyParts, ...args]);
      if (stored.has(key)) return stored.get(key);
      insideBoundary = true;
      try {
        const value = await fn(...args);
        stored.set(key, value);
        return value;
      } finally {
        insideBoundary = false;
      }
    };
  };
  const cached = createCachedEventPairings({
    cache,
    load: async (event, options) => {
      if (!insideBoundary) escapedBoundary = true;
      loads.push({ event, options });
      return [{ id: `${event.lat}:${event.lng}:${event.city}:${event.place_id}` }];
    },
  });
  const base = { lat: 28.05, lng: -82.42, city: "Tampa", place_id: "busch-gardens" };
  await cached(base);
  await cached({ ...base });
  await cached({ ...base, note: "a field neither pairings nor classification reads" });
  await cached({ ...base, lat: 28.06 });
  await cached({ ...base, lng: -82.41 });
  await cached({ ...base, city: "Temple Terrace" });
  await cached({ ...base, place_id: "another-venue" });
  await cached({ ...base, place_id: undefined, placeId: "busch-gardens" });
  // v3 — same coordinates, same venue, DIFFERENT event. A concert and a food
  // festival at Busch Gardens classify to different archetypes and must not
  // share a cache entry (a food festival's picks would otherwise leak onto a
  // concert page at the same venue, or vice versa).
  await cached({ ...base, segment: "Music" });
  await cached({ ...base, category: "food", subcategory: "food-festival" });

  ok(configs.length === 1 && configs[0].keyParts[0] === EVENT_PAIRINGS_CACHE_KEY && EVENT_PAIRINGS_CACHE_KEY === "event-pairings-v13", "event pairings use a fresh versioned Data Cache namespace");
  ok(configs[0].options.revalidate === EVENT_PAIRINGS_REVALIDATE_SECONDS && EVENT_PAIRINGS_REVALIDATE_SECONDS === 3600, "the pairing cache and parent ISR page share a one-hour lifetime");
  ok(!escapedBoundary, "every exhaustive pairing load executes inside the Data Cache boundary");
  ok(loads.length === 7, `identical inputs (and fields classifyEvent does not read) coalesce, while lat, lng, city, venue identity, AND classification each split the cache (got ${loads.length} loads)`);
  ok(loads.every(({ event }) => Object.hasOwn(event, "lat") && Object.hasOwn(event, "lng") && Object.hasOwn(event, "city") && Object.hasOwn(event, "place_id") && Object.hasOwn(event, "outing")), "the cached loader receives every field eventPairings reads, including the pre-computed outing classification");
  ok(loads.every(({ options }) => options?.requireComplete === true), "the persistent cache opts into complete candidate pools");

  const atVenue = loads.filter(({ event }) => event.lat === base.lat && event.lng === base.lng && event.city === base.city && event.place_id === base.place_id);
  const archetypesAtVenue = new Set(atVenue.map(({ event }) => event.outing && event.outing.archetype));
  ok(atVenue.length === 3 && archetypesAtVenue.size === 3, `a concert and a food festival at the SAME venue coordinates each earn their own cache entry (got archetypes: ${[...archetypesAtVenue].join(", ")})`);
  const beforePark = loads.length;
  await cached(EPCOT_EVENT);
  await cached({ ...EPCOT_EVENT, event_id: "ordinary-event-at-same-venue" });
  await cached(EPCOT_EVENT);
  ok(loads.length === beforePark + 2 && loads[beforePark].event.outing.parkEvent === EPCOT_EVENT.event_id && !loads[beforePark + 1].event.outing.parkEvent,
    "identical park requests coalesce while a different event at the same coordinates and with the same archetype cannot inherit its admission policy");
}

// The two Parrish trains return at different times. A generic cached outing
// for the same station cannot establish hours or enough time for either trip.
{
  const station = { lat: 27.5901277, lng: -82.423478, city: "Parrish", venue: "Florida Railroad Museum" };
  const candidates = [
    { id: "ChIJJSK6DAolw4gR2-tcgDhSPVI", name: "Parrish Community Park", rankingNote: "Park time after" },
    { id: "ChIJnQifTaUlw4gRnDjF9zalB1g", name: "Parrish Pizzeria", rankingNote: "Lunch before" },
    { id: "ChIJhYw136klw4gRZTEwF75nL_Y", name: "Papa Johns Pizza", rankingNote: "Lunch before" },
    { id: "ChIJT4SyIVMkw4gRZO09tEkWZ2o", name: "Ola Mae Sims Park", rankingNote: "Park time after" },
    { id: "ChIJB8gjMgAlw4gR93CI-p8no74", name: "Foxtail Coffee - North River Ranch", rankingNote: "Something sweet after" },
  ];
  let reads = 0;
  const pairings = createCachedEventPairings({ cache: () => async () => { reads++; return candidates; } });
  const control = await pairings({ ...station, event_id: "same-station-control" });
  ok(control.places === candidates && reads === 1, "a different edition at the station keeps its usual before/after recommendations");
  for (const date of ["2026-12-21", "2026-12-22"]) {
    for (const start_time of ["17:15:00", "19:15:00"]) {
      const result = await pairings({ ...station, event_id: "frrm-north-pole-express-2026", date, start_time });
      ok(!result.unavailable && !result.places.length && !eventNearbyPlaces(result.places, true).length && reads === 1,
        date + " " + start_time + ": omit unverified before/after cards and pins without querying or backfilling");
    }
  }
}

// A rejected load must stay outside the cache while the page remains fail-soft;
// a complete, genuinely empty read is cacheable and should coalesce.
{
  const stored = new Map();
  const attempts = new Map();
  const cache = (fn, keyParts) => async (...args) => {
    const key = JSON.stringify([...keyParts, ...args]);
    if (stored.has(key)) return stored.get(key);
    const value = await fn(...args);
    stored.set(key, value);
    return value;
  };
  const load = async (event, options) => {
    ok(options?.requireComplete === true, "recovery and healthy-empty loads retain strict completeness");
    const key = event.place_id;
    attempts.set(key, (attempts.get(key) || 0) + 1);
    if (key === "recover" && attempts.get(key) === 1) throw new Error("degraded fixture");
    if (key === "recover") return [{ id: "recovered-place" }];
    return [];
  };
  const originalError = console.error;
  console.error = () => {};
  try {
    const cached = createCachedEventPairings({ cache, load });
    const degraded = await cached({ ...ORIGIN, place_id: "recover" });
    const recovered = await cached({ ...ORIGIN, place_id: "recover" });
    const emptyFirst = await cached({ ...ORIGIN, place_id: "healthy-empty" });
    const emptySecond = await cached({ ...ORIGIN, place_id: "healthy-empty" });
    ok(degraded.unavailable === true && degraded.places.length === 0, "an unavailable pairing read stays distinct while the ISR page remains renderable");
    ok(recovered.unavailable === false && recovered.places[0]?.id === "recovered-place" && attempts.get("recover") === 2, "a degraded result is not admitted to the pairing Data Cache and a later cache invocation can recover");
    ok(emptyFirst.unavailable === false && emptyFirst.places.length === 0 && emptySecond.places.length === 0 && attempts.get("healthy-empty") === 1, "a complete empty result remains distinct, cacheable, and coalesced");
  } finally {
    console.error = originalError;
  }
}

// 8. Execute the ISR page's real pairing decision with a cache double.
const slug = readFileSync(path.join(ROOT, "app/florida-events/[slug]/page.js"), "utf8");
const pairingExpression = slug.match(/\bconst pairingResult\s*=\s*([^;]+);/)?.[1];
const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
const pagePairings = pairingExpression ? new AsyncFunction("e", "cachedEventPairings", `return (${pairingExpression});`) : null;
const ordinaryEvent = { ...ORIGIN, event_id: "ordinary-event" };
const parkEvent = { ...ORIGIN, event_id: "ticketed-park-event", christmas_park_admission_note: "Enter with a party ticket." };
const cacheResult = { places: [{ id: "cache-fixture-place" }], unavailable: false };
const cacheCalls = [];
const readCached = async (event) => { cacheCalls.push(event); return cacheResult; };
const ordinaryResult = await pagePairings?.(ordinaryEvent, readCached);
ok(ordinaryResult === cacheResult && cacheCalls.length === 1 && cacheCalls[0] === ordinaryEvent
  && /timeEventPairings\(e, pairingResult\.places\)\.map/.test(slug) && /href: pairingHref\(p\)/.test(slug),
  "the ordinary ISR event page fetches pairings through the cache boundary and links complete places");
const parkResult = await pagePairings?.(parkEvent, readCached);
ok(parkResult?.places?.length === 0 && parkResult.unavailable === false && cacheCalls.length === 1,
  "the verified park admission note prevents unverified nearby pairings without reporting an outage");
ok(!/import\s*\{[^}]*\beventPairings\b[^}]*\}\s*from/.test(slug), "the ISR event page cannot bypass the cached pairing entrypoint");
ok(/pairingResult\.unavailable[\s\S]*Nearby picks are temporarily unavailable/.test(slug), "the ISR page distinguishes unavailable pairing inventory from a healthy empty shelf");
// v8.99 — the nearby cards render INSIDE the shared <EventWhere> block (with
// the map pins), so the never-a-thin-shelf gate lives there now: the page must
// hand its pairings to EventWhere, and EventWhere must render the shelf only
// when it has pins.
// 2026-12-24 (owner, each place once per page): Where gets the pairings minus
// the places the tonight row already shows as cards (wherePicks), never fewer
// than the full list when that would leave Where empty.
ok(/<EventWhere[\s\S]*?picks=\{(?:pairings|wherePicks)\}/.test(slug)
  && (!/picks=\{wherePicks\}/.test(slug) || /const wherePicks = [^;]*pairings\.some\([^;]*\? pairings\.filter\([^;]*: pairings;/.test(slug)),
  "the event page hands its pairings to <EventWhere>");
const whereSrc = readFileSync(path.join(ROOT, "app/components/EventWhere.js"), "utf8");
ok(/pins\.length\s*>\s*0\s*\?/.test(whereSrc), "EventWhere renders the nearby section only when there are pairings");

// ── red-proofs ──────────────────────────────────────────────────────────────
{
  // the floor is real: the same rows, if the floor were removed, would be >0
  const one = await eventPairings(ORIGIN, { fetchImpl: stub([mkRow(1), mkRow(3)]) });
  ok(one.length === 0, "self-test: a two-place set really does fall under the floor (floor is not vacuous)");
  ok(!/PlaceScoreChip/.test(hub.replace(/\bhero_image\b/g, "x")), "self-test: the no-score assertion is scanning the real hub source");
}

if (fail.length) {
  for (const m of fail) console.log("  FAIL:", m);
  console.log(`check-event-pairings: FAIL — ${fail.length} of ${pass + fail.length} assertions`);
  process.exit(1);
}
console.log(`check-event-pairings: OK — ${pass} assertions (nearby outing: excludes self, floor holds, genuinely nearby, map/card score parity, /p/ links; visual event cards stay date-badged and never scored)`);
