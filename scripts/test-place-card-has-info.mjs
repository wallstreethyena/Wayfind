// No public place card opens empty (owner, 2026-12-31, on the Frozen Ever After
// card: "why do places like this not have any information").
//
// THE TWO CAUSES. (1) The sheet printed a place's description near the very bottom,
// under planners, partner search and share tools, so a card that HELD a description
// opened as a name and a score. (2) Hours, phone, website and description came only
// from live lookups whose free monthly allowance lasts a few hours, so about 20,000
// Florida cards had nothing else to show for the rest of each month.
//
// ASSERTS ON THE CALL: renders the real Detail sheet, drives the real details route
// with the allowance spent, and walks every row of both data files. Each mutant at
// the end re-creates one cause and must be caught.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { openPlaceFactsFor } from "../lib/openPlaceFacts.js";
import { TICKETED_PARKS, insidePark, insideParkPick, parkNotice, placeAboutText, placeFactSentence, withOpenFacts } from "../lib/placeAbout.js";
import { resolveDetailCta } from "../lib/detailCta.js";

let checks = 0;
const ok = (v, m) => { assert.ok(v, m); checks++; };
const eq = (a, b, m) => { assert.deepEqual(a, b, m); checks++; };
const root = fileURLToPath(new URL("..", import.meta.url));
const read = (p) => readFileSync(root + p, "utf8");

// ── 1. THE DATA: every row is usable as printed ─────────────────────────────
const facts = JSON.parse(read("data/open-place-facts.json"));
const described = JSON.parse(read("data/place-descriptions.json"));
const bad = [];
const BLOCKED_HOST = /(disney|facebook|instagram|yelp|tripadvisor|booking\.com|expedia|doordash|ubereats|opentable)/i;
for (const [id, row] of Object.entries(facts.places)) {
  const [street, city, zip, phone, web, park] = row;
  if (!/^[A-Za-z0-9_-]+$/.test(id)) bad.push(`${id}: id`);
  if (street && !/\d/.test(street)) bad.push(`${id}: street ${street}`);
  if (city && !/^[A-Z][A-Za-z.' -]{2,}$/.test(city)) bad.push(`${id}: city ${city}`);
  if (zip && !/^3[2-4]\d{3}$/.test(zip)) bad.push(`${id}: zip ${zip}`);
  if (phone && !/^\(\d{3}\) \d{3}-\d{4}$/.test(phone)) bad.push(`${id}: phone ${phone}`);
  if (web) { let h = ""; try { h = new URL(web).hostname; } catch {} if (!web.startsWith("https://") || !h || BLOCKED_HOST.test(h)) bad.push(`${id}: website ${web}`); }
  if (park && !Object.hasOwn(TICKETED_PARKS, park)) bad.push(`${id}: park ${park}`);
  if (!row.some(Boolean)) bad.push(`${id}: empty row`);
}
eq(bad.slice(0, 10), [], `${bad.length} bad open-fact rows`);
ok(Object.keys(facts.places).length >= 18000, "the open facts still cover the Florida library");
ok(/Overture/.test(facts.source) && /OpenStreetMap/.test(facts.source), "the file names its sources");
const badText = [];
for (const [id, [text, source]] of Object.entries(described.places)) {
  if (typeof text !== "string" || text.length < 60 || text.length > 220 || /[\u2013\u2014!]/.test(text) || !/[.]$/.test(text)) badText.push(`${id}: ${text}`);
  if (!/^https:\/\//.test(source || "") || /disney\.go\.com|disneyparks/i.test(source)) badText.push(`${id}: source ${source}`);
}
eq(badText, [], "every written description is a finished sentence with the page it was read on");
ok(Object.keys(described.places).length >= 180, "the written descriptions are present");

// ── 2. THE WORDS: a sentence for every kind of place, and no claim in it ────
const KINDS = ["restaurant", "park", "coffee_shop", "tourist_attraction", "bar", "hotel", "museum", "beach", "spa", "store", "service", "manufacturer", "point_of_interest"];
for (const category of ["food", "attractions", "nightlife", "shopping", "hotels", "beach"]) {
  for (const t of KINDS) {
    const s = placeFactSentence({ id: "x", name: "X", category, primaryType: t, types: [t, "establishment"], locality: "Ocala", state: "FL" });
    ok(/^An? [^.]+ in Ocala, FL\.$/.test(s), `${category}/${t}: "${s}"`);
  }
}
eq(placeFactSentence({ primaryType: "seafood_restaurant", types: ["seafood_restaurant", "bar", "live_music_venue", "restaurant"], locality: "Cedar Key", state: "FL" }),
  "A seafood restaurant, bar and live music venue in Cedar Key, FL.", "second kinds are named once");
eq(placeFactSentence({ primaryType: "italian_restaurant", types: [], locality: "Naples", state: "FL" }), "An Italian restaurant in Naples, FL.", "a nationality keeps its capital");
eq(placeAboutText({ name: "X", primaryType: "park", locality: "Ocala" }, null), "", "nothing is swapped in front of the reader while the lookup runs");
eq(placeAboutText({ name: "X", primaryType: "park" }, { ok: true, editorial: "Held words.", facts: { about: "Ours." } }), "Held words.", "the lookup's own description wins");

// ── 3. FACTS FILL GAPS, NEVER REPLACE ───────────────────────────────────────
const held = { id: "a", address: "1 Real St, Ocala, FL", locality: "Ocala" };
eq(withOpenFacts(held, { street: "9 Other St", city: "Tampa", state: "FL" }), held, "a held address and town are never replaced");
const filled = withOpenFacts({ id: "a", address: "Kissimmee, FL" }, { street: "9 Main St", city: "Tampa", state: "FL", zip: "33602" });
eq(filled.address, "9 Main St, Tampa, FL 33602", "a town alone is not a street address");
const ev = { id: "a", _event: { name: "Show" }, address: "Arena" };
ok(withOpenFacts(ev, { street: "9 Main St", city: "Tampa" }) === ev, "an event keeps its venue line");

// ── 4. INSIDE A PARK ────────────────────────────────────────────────────────
const FROZEN = "ChIJfU80zqV_3YgRgS-Jpo1PYME";
const frozenFacts = openPlaceFactsFor(FROZEN);
eq(frozenFacts.park, "epcot", "Frozen Ever After stands inside EPCOT");
const raw = { id: FROZEN, name: "Frozen Ever After", lat: 28.37075, lng: -81.54654, rating: 4.3, reviews: 2288, wfScore: 86, category: "attractions", primaryType: "tourist_attraction", types: ["tourist_attraction", "point_of_interest"], photos: [], mapsUrl: "https://www.google.com/maps/place/?q=place_id:" + FROZEN };
const ride = withOpenFacts(raw, frozenFacts);
eq(insidePark(ride).name, "EPCOT", "the card knows the park");
const epcotCta = resolveDetailCta({ detail: { id: "ChIJGzFs3q9_3YgRvZd1y2NSJOo", name: "EPCOT", lat: 28.3747, lng: -81.5494, types: ["amusement_park"] }, kind: "attraction", viaTours: {}, locName: "Orlando, FL", offers: {}, openState: null });
const rideCta = resolveDetailCta({ detail: ride, kind: "attraction", viaTours: {}, locName: "Orlando, FL", offers: {}, openState: null });
eq([rideCta.provider, rideCta.offerId, rideCta.actionSource], [epcotCta.provider, epcotCta.offerId, "partner_park"], "a ride sells the same ticket its park's own card sells");
ok(/^Park tickets at /.test(rideCta.label), "the button says it is a park ticket: " + rideCta.label);
eq(resolveDetailCta({ detail: raw, kind: "attraction", viaTours: {}, locName: "Orlando, FL", offers: {}, openState: null }).actionSource === "partner_park", false, "no park, no park ticket");
const bay = { ...raw, insidePark: "volcano_bay" };
ok(/closed for maintenance/.test(parkNotice(bay, "2027-01-01")), "a shut park says so");
eq(insideParkPick(bay, undefined, "2027-01-01"), null, "a shut park sells no ticket from a ride card");
eq(parkNotice(bay, "2027-04-01"), null, "the notice ends with its own dates");
ok(insideParkPick(bay, undefined, "2027-04-01"), "and the ticket comes back");

// ── 5. THE ROUTE: a spent allowance still answers with what we hold ─────────
{
  const src = read("app/api/places/details/route.js").replace(/^import[^;]+;$/gm, "").replace(/^export const dynamic[^;]+;$/gm, "");
  globalThis.__openFacts = openPlaceFactsFor;
  const prelude = `const NextResponse={json:(b,i)=>Response.json(b,i)};const placeDiscoveryRef=(id)=>id;const getCachedPlaceIdentity=async()=>null;const getInventoryIdentity=async()=>null;
  const openPlaceFactsFor=globalThis.__openFacts;const gateShut=()=>globalThis.__shut;const spendAllow=async()=>false;const spendAllowDetailsAtmosphere=async()=>false;
  const resolveGracefulDetailFallback=async(id)=>({place:{id},partial:true,source:"inventory_partial"});\n`;
  const route = await import("data:text/javascript," + encodeURIComponent(prelude + src));
  process.env.GOOGLE_MAPS_SERVER_KEY = "fixture-not-a-key";
  for (const shut of [true, false]) {
    globalThis.__shut = shut;
    const res = await route.POST(new Request("https://fixture.test/api/places/details", { method: "POST", body: JSON.stringify({ placeId: FROZEN, kind: "detail", allowPartial: true }) }));
    eq((await res.json()).facts, frozenFacts, `${shut ? "gate shut" : "allowance spent"}: the card's own facts still arrive`);
  }
}

// ── 6. THE CARD: what a visitor sees first ──────────────────────────────────
const noop = () => {};
const nothing = () => null;
const ctx = (detail, detailExtra) => ({
  detail, detailExtra, places: [], suggested: [], locName: "Parrish, FL", commentType: "Tip", placeComments: {}, taInfo: {}, viaTours: {}, offers: {}, liked: {}, disliked: {}, myVotes: {}, communityVotes: {},
  placePosts: [], videos: [], venueEvents: [], galleryRef: { current: null }, noteRef: { current: null }, insight: null, insightFull: null, insider: {}, detailContext: null, blurbs: {},
  isBeach: () => false, placeKind: () => "entertainment", primaryCategory: () => "Activities", dedupePlaces: (r) => r, experienceBadges: () => [], similarPlaces: () => [], betterAlternatives: () => [], relatedPicks: () => [],
  liveOpen: () => null, isSaved: () => false, FeaturedTag: nothing, Critter: nothing, FallbackImg: nothing, curatedNote: nothing, curatedFor: nothing, wayfindNotes: nothing, blurbLine: nothing,
  setDetail: noop, setLightbox: noop, logEvent: noop, openDetail: noop, quickSaveFavorite: noop, toggleLike: noop, toggleDislike: noop, sheetDragStart: noop, sheetDragMove: noop, sheetDragEnd: noop, formatEventDate: () => ({}), ticketUrl: (u) => u,
});
const emptyLookup = (f) => ({ ok: false, partial: true, editorial: null, reviews: [], hours: null, oh: null, phone: null, website: null, photos: [], facts: f, _resolved: true });
const DETAIL = fileURLToPath(new URL("../app/components/sheets/Detail.js", import.meta.url));
// Returns the problems a visitor would see on the first screen.
const problems = (Sheet, detail, extra, { needs = [] } = {}) => {
  const html = renderToStaticMarkup(createElement(Sheet, { ctx: ctx(detail, extra) }));
  const out = [];
  const about = /<p data-detail-about[^>]*>([^<]+)<\/p>/.exec(html);
  const dock = html.indexOf("data-detail-secondary-actions");
  if (!about || about[1].length < 8) out.push("no words say what the place is");
  else if (about.index > dock) out.push("the description is below the buttons");
  if (/·<\/span>\s*<span[^>]*>·<\/span>/.test(html)) out.push("a separator with nothing beside it");
  for (const n of needs) { const at = html.indexOf(n); if (at < 0) out.push("missing: " + n); }
  return out;
};
const originalFetch = globalThis.fetch;
globalThis.fetch = () => { throw new Error("No network in this guard"); };
try {
  const { default: Sheet } = await loadComponent(DETAIL, root);
  const words = "Song-filled journey on a slow-moving boat.";
  eq(problems(Sheet, ride, { ...emptyLookup(frozenFacts), ok: true, editorial: words }, { needs: [words, "Inside EPCOT", "You need an EPCOT ticket to get in.", "Park tickets at "] }), [], "Frozen Ever After opens with its description, its park and its ticket");
  const cafe = { id: "ChIJcafe", name: "Corner Cafe", lat: 27.5, lng: -82.5, rating: 4.5, reviews: 80, wfScore: 88, category: "food", primaryType: "cafe", types: ["cafe", "food"], photos: [] };
  const f = { street: "9 Main St", city: "Palmetto", state: "FL", zip: "34221", phone: "(941) 555-0100" };
  eq(problems(Sheet, withOpenFacts(cafe, f), emptyLookup(f), { needs: ["A cafe in Palmetto, FL.", "9 Main St, Palmetto, FL 34221", "tel:9415550100", "We do not have confirmed hours yet, so call before you go."] }), [], "a place with no lookup at all still opens with its kind, street and phone");
  eq(problems(Sheet, { ...cafe, locality: "Ocala", state: "FL" }, emptyLookup(null), { needs: ["A cafe in Ocala, FL."] }), [], "a place with no open facts still says what it is");
  eq(problems(Sheet, { ...cafe, insidePark: "volcano_bay" }, emptyLookup({ park: "volcano_bay" })).length, 0, "a place in a shut park opens complete");

  // ── 7. RED PROOFS: each cause, put back, is caught ────────────────────────
  const source = read("app/components/sheets/Detail.js");
  const mutants = [
    ["the description goes back to the bottom", source.replace("{aboutText ? (", "{false ? (").replace("{/* Log your visit: real Google places only", "{aboutText ? <p data-detail-about>{aboutText}</p> : null}\n              {/* Log your visit: real Google places only"), "below the buttons"],
    ["the description is dropped", source.replace("{aboutText ? (", "{false ? ("), "no words"],
    ["the open facts are ignored", source.replace("|| (openFacts && openFacts.phone) || null", "|| null"), "tel:9415550100"],
  ];
  for (const [name, mutated, expect] of mutants) {
    ok(mutated !== source, `mutant applies: ${name}`);
    const { default: Bad } = await loadComponent(DETAIL, root, { sourceOverrides: new Map([[DETAIL, mutated]]) });
    const found = problems(Bad, withOpenFacts(cafe, f), emptyLookup(f), { needs: ["tel:9415550100"] });
    ok(found.some((p) => p.includes(expect)), `RED: ${name} is caught (${found.join("; ") || "nothing found"})`);
  }
} finally { globalThis.fetch = originalFetch; }

// ── 8. WIRING ───────────────────────────────────────────────────────────────
ok(/extra\.facts\) setDetail\(\(cur\) => \(cur && cur\.id === p\.id \? withOpenFacts\(cur, extra\.facts\)/.test(read("app/home.js")), "opening a place lays the facts under its record");
ok(!/openPlaceFacts/.test(read("app/components/sheets/Detail.js") + read("app/home.js") + read("lib/placeAbout.js") + read("lib/google.js").replace(/\/\/.*$/gm, "")), "the 2 MB fact file stays on the server");
ok(read("scripts/guards.txt").includes("node scripts/test-place-card-has-info.mjs"), "this guard runs in prebuild");
console.log(`test-place-card-has-info: OK — ${checks} assertions; ${Object.keys(facts.places).length} fact rows, ${Object.keys(described.places).length} descriptions, real sheet and route, 3 red proofs`);
