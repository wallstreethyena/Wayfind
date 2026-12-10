// scripts/test-reserve-area.mjs — the Book a table chat reads a city and a cuisine (audit 2026-12-10).
// "Italian in Sarasota tonight around 7 for two" used to be searched as a restaurant NAME with no location,
// which listed every place named "...Italian..." statewide (Kissimmee, Lake Buena Vista, Altamonte Springs,
// The Villages). This calls the real concierge with a fake repository and asserts on what it answers.
import { runConcierge } from "../lib/reserveConcierge.js";
import { reserveAreaFromText, stripReserveArea, reserveCuisineOnly, RESERVE_CUISINE_WORDS } from "../lib/reserveArea.js";
import { ALL_CUISINES } from "../lib/cuisine.js";

let failed = 0, count = 0;
const ok = (cond, msg) => { count++; if (!cond) { failed++; console.error("test-reserve-area: FAIL - " + msg); } };

// ---- pure readers
ok(reserveAreaFromText("Italian in Sarasota tonight around 7 for two")?.slug === "sarasota", "city after 'in' is read");
ok(reserveAreaFromText("sushi near St. Pete friday")?.slug === "st-petersburg", "an alias with punctuation is read");
ok(reserveAreaFromText("steakhouse in West Palm Beach")?.slug === "west-palm-beach", "the longest city name wins");
ok(reserveAreaFromText("Tampa Bay Brewing tonight") === null, "a city word inside a name, with no 'in', is not an area");
ok(reserveAreaFromText("Italian tonight for two") === null, "no city, no area");
const sarasota = reserveAreaFromText("x in Sarasota");
ok(stripReserveArea("Italian in Sarasota", sarasota) === "Italian", "the area tail comes off");
ok(stripReserveArea("Marina Jack in Sarasota, FL", sarasota) === "Marina Jack", "a ', FL' tail comes off too");
ok(stripReserveArea("Bern's in St. Petersburg", reserveAreaFromText("in St. Petersburg")) === "Bern's", "the apostrophe in a name survives");
ok(reserveCuisineOnly("Italian") === "italian" && reserveCuisineOnly("italian food") === "italian" && reserveCuisineOnly("a sushi place") === "sushi", "a cuisine phrase is a cuisine");
ok(reserveCuisineOnly("bbq") === "barbecue" && reserveCuisineOnly("steak") === "steakhouse", "plain words map to the stored cuisine");
ok(reserveCuisineOnly("Marina Jack") === null && reserveCuisineOnly("Italian Kitchen Bistro") === null && reserveCuisineOnly("Olive Garden Italian") === null, "a restaurant name is never a cuisine");
const real = new Set(ALL_CUISINES);
const fake = Object.values(RESERVE_CUISINE_WORDS).filter((c) => !real.has(c));
ok(fake.length === 0, "every cuisine word maps to a cuisine the inventory stores (" + fake.join(", ") + ")");

// ---- the concierge, called for real
const NOW = Date.parse("2026-12-10T15:00:00Z");
const pt = (lat, lng) => ({ lat, lng });
const INVENTORY = [
  { place_id: "ChIJsarasotaital0001", name: "Bella Italia", locality: "Sarasota", cuisines: ["italian"], status: "OPERATIONAL", ...pt(27.33, -82.53), signals: { rating: 4.6, reviews: 400 } },
  { place_id: "ChIJsarasotaital0002", name: "Mamma Rosa", locality: "Sarasota", cuisines: ["italian"], status: "OPERATIONAL", ...pt(27.30, -82.50), signals: { rating: 4.5, reviews: 200 } },
  { place_id: "ChIJkissimmeeital001", name: "Italian Kitchen Kissimmee", locality: "Kissimmee", cuisines: ["italian"], status: "OPERATIONAL", ...pt(28.29, -81.40) },
  { place_id: "ChIJvillagesital0001", name: "The Italian Place", locality: "The Villages", cuisines: ["italian"], status: "OPERATIONAL", ...pt(28.90, -81.98) },
  { place_id: "ChIJmarinajacksrq001", name: "Marina Jack", locality: "Sarasota", cuisines: ["seafood"], status: "OPERATIONAL", ...pt(27.333, -82.545) },
  { place_id: "ChIJmarinajackfake01", name: "Marina Jack's Bait Shop", locality: "Pensacola", cuisines: ["seafood"], status: "OPERATIONAL", ...pt(30.42, -87.21) },
];
const within = (r, a) => {
  if (!(Number.isFinite(a.lat) && Number.isFinite(a.lng))) return true;
  const dLat = a.radiusMiles / 69, dLng = a.radiusMiles / Math.max(5, 69 * Math.cos((a.lat * Math.PI) / 180));
  return Math.abs(r.lat - a.lat) <= dLat && Math.abs(r.lng - a.lng) <= dLng;
};
const repo = {
  async searchRestaurants(a) {
    return INVENTORY.filter((r) => within(r, a)
      && (!a.cuisine || r.cuisines.includes(a.cuisine))
      && (!a.nameLike || r.name.toLowerCase().includes(a.nameLike.toLowerCase()))
      && (!a.placeIds || a.placeIds.includes(r.place_id)));
  },
  async listVisiblePartners() { return []; },
  async listPlatformLinks() { return []; },
  async listActivePlatformPlaceIds() { return []; },
  async getPartner() { return null; },
  async getInventoryPlace(id) { return INVENTORY.find((r) => r.place_id === id) || null; },
};
const turn = (text, callModel = null) => runConcierge({ repository: repo, registry: { async forPlace() { return { kind: "none" }; } }, env: { VERCEL_ENV: "production" }, nowMs: NOW, callModel, messages: [{ role: "user", content: text }] });
const named = (card) => (card?.picks || card?.restaurants || []).map((p) => p.name);

let r = await turn("Italian in Sarasota tonight around 7 for two");
ok(r.card?.type === "alternatives" && r.card.keepTime === true, "a cuisine and a city answer with picks, keeping the time: " + JSON.stringify(r.card));
ok(named(r.card).length === 2 && named(r.card).every((n) => ["Bella Italia", "Mamma Rosa"].includes(n)), "only Sarasota Italian places: " + named(r.card));
ok(!named(r.card).some((n) => /Kissimmee|Villages|Italian Place/.test(n)), "no statewide name matches");
ok(r.state.time === "19:00" && r.state.partySize === 2 && r.state.date === "2026-12-10", "date, time and party are kept: " + JSON.stringify(r.state));
ok(/Sarasota/.test(r.say) && r.card.title === "Italian near Sarasota", "the answer names the city: " + r.say);

// The model reads the restaurant as just "Italian" (the city dropped): still a browse near the typed city.
r = await turn("Italian in Sarasota tonight around 7 for two", async () => JSON.stringify({ restaurant: "Italian", date: "2026-12-10", time: "19:00", partySize: 2 }));
ok(r.card?.type === "alternatives" && named(r.card).every((n) => ["Bella Italia", "Mamma Rosa"].includes(n)), "model output 'Italian' is still a cuisine browse near Sarasota: " + named(r.card));

r = await turn("italian tonight for 2");
ok(r.card === null && /Which city/.test(r.say), "a cuisine with no city asks for the city instead of listing name matches: " + r.say);

r = await turn("Marina Jack in Sarasota tonight at 7 for 2");
ok(r.card?.type !== "choose" || !named(r.card).includes("Marina Jack's Bait Shop"), "a name with a city keeps only matches near that city: " + JSON.stringify(r.card));
ok(r.state.placeId === "ChIJmarinajacksrq001" || named(r.card).join() === "Marina Jack", "Marina Jack in Sarasota resolves to the Sarasota restaurant: " + JSON.stringify({ state: r.state, card: r.card }));

if (failed) { console.error(`test-reserve-area: ${failed} of ${count} FAILED`); process.exit(1); }
console.log(`test-reserve-area: OK (${count} assertions: city and cuisine read, cuisine browses near the city, names stay near it)`);
