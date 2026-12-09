// Memory layer: merge, distance, flag off, and no location means no strip.
import { readFileSync } from "node:fs";
import { distanceMiles } from "../lib/deviceDistance.js";
import { SIGNAL_WEIGHT } from "../lib/taste.js";
import {
  LOVED_NEARBY_COPY,
  MEMORY_LAYER_FLAG,
  feedbackLovedRecords,
  gatherLovedNearby,
  lovedNearbyEventProps,
  lovedOutcomesPath,
  lovedPlaceHref,
  mergeLovedPlaces,
  nearbyLovedPlaces,
  outcomeCountsAsLoved,
  outcomesToLovedPlaces,
  readBrowserLovedStorage,
  readMemoryLayerEnabled,
  tasteActionIsLoved,
} from "../lib/lovedNearby.js";

let pass = 0;
const fail = (m) => { console.error("test-loved-nearby: FAIL — " + m); process.exit(1); };
const ok = (c, m) => { if (!c) fail(m); pass++; };

const NOW = Date.parse("2026-12-07T18:00:00Z");
const ORIGIN = { lat: 27.95, lng: -82.45 };
const NEAR = { lat: ORIGIN.lat + 0.02, lng: ORIGIN.lng };
const FAR = { lat: ORIGIN.lat + 0.2, lng: ORIGIN.lng };
ok(distanceMiles(ORIGIN, NEAR) <= 5, "control: the near fixture is inside 5 miles (" + distanceMiles(ORIGIN, NEAR) + ")");
ok(distanceMiles(ORIGIN, FAR) > 5, "control: the far fixture is outside 5 miles (" + distanceMiles(ORIGIN, FAR) + ")");

ok(!/[-–—]/.test(LOVED_NEARBY_COPY) && LOVED_NEARBY_COPY === "You loved this, and it is nearby", "the strip copy has no dash");
ok(MEMORY_LAYER_FLAG === "memory_layer_v1", "the flag key is memory_layer_v1");

ok(readMemoryLayerEnabled({}) === false, "no client means the flag is off");
ok(readMemoryLayerEnabled({ posthog: { isFeatureEnabled() { return undefined; } } }) === false, "an unloaded flag is off");
ok(readMemoryLayerEnabled({ posthog: { isFeatureEnabled() { return false; } } }) === false, "false stays off");
ok(readMemoryLayerEnabled({ posthog: { isFeatureEnabled() { return "control"; } } }) === false, "a non true flag is off");
ok(readMemoryLayerEnabled({ posthog: { isFeatureEnabled() { throw new Error("nope"); } } }) === false, "a thrown flag read is off");
let seenKey = "";
ok(readMemoryLayerEnabled({ posthog: { isFeatureEnabled(key) { seenKey = key; return true; } } }) === true && seenKey === "memory_layer_v1", "exactly true on memory_layer_v1 turns the strip on");
ok(readMemoryLayerEnabled({ search: "?memory_layer_v1=1", hostname: "www.gowayfind.com" }) === false, "production ignores the query override");
ok(readMemoryLayerEnabled({ search: "?memory_layer_v1=1", hostname: "wayfind-abc.vercel.app" }) === true, "a Vercel preview honors ?memory_layer_v1=1");
ok(readMemoryLayerEnabled({ search: "?memory_layer_v1=1", hostname: "localhost" }) === true, "localhost honors the query override");

ok(tasteActionIsLoved("save") && tasteActionIsLoved("like") && tasteActionIsLoved("share"), "save, like, and share stay loved at the taste weights");
ok(!tasteActionIsLoved("open") && !tasteActionIsLoved("dislike") && !tasteActionIsLoved("nope"), "open and dislike are not loved");
ok(SIGNAL_WEIGHT.save === 2 && SIGNAL_WEIGHT.like === 2 && SIGNAL_WEIGHT.open === 0.5, "taste weights are read, not rewritten");

const cafe = { id: "ChIJcafe000001", name: "Harbor Cafe", lat: NEAR.lat, lng: NEAR.lng, wfScore: 91, rating: 4.8 };
const pier = { id: "ChIJpier0000001", name: "Feedback Pier", lat: NEAR.lat + 0.01, lng: NEAR.lng };
const museum = { id: "ChIJmuseum00001", name: "Liked Museum", lat: ORIGIN.lat, lng: ORIGIN.lng };
const storage = {
  lists: {
    favorites: { id: "favorites", name: "Favorites", places: [cafe, { id: "ChIJfarplace0001", name: "Far Park", lat: FAR.lat, lng: FAR.lng }] },
    disliked: { id: "disliked", name: "Disliked", places: [{ id: "ChIJshouldskip1", name: "Skipped", lat: NEAR.lat, lng: NEAR.lng }] },
  },
  likedItems: { ChIJcafe000001: { place: { ...cafe, name: "Harbor Cafe" }, ts: NOW - 5000 } },
  disliked: { ChIJhatedplace01: true },
  signals: [
    { id: "ChIJmuseum00001", action: "like", ts: NOW },
    { id: "ChIJopenonly0001", action: "open", ts: NOW },
    { id: "ChIJcafe000001", action: "open", ts: NOW },
  ],
  feedbackQueue: [
    { answer: "Loved it", place: pier, ts: NOW - 1000 },
    { answer: "Not for me", place: { id: "ChIJnotloved0001", name: "Nope Grill", lat: NEAR.lat, lng: NEAR.lng } },
    { nope: true },
  ],
  listsAlso: null,
};

const merged = mergeLovedPlaces({
  storage: {
    ...storage,
    lists: {
      ...storage.lists,
      favorites: {
        ...storage.lists.favorites,
        places: [...storage.lists.favorites.places, { id: "ChIJhatedplace01", name: "Hated Spot", lat: NEAR.lat, lng: NEAR.lng }],
      },
    },
  },
  catalog: [museum, { id: "ChIJopenonly0001", name: "Just Opened", lat: NEAR.lat, lng: NEAR.lng }],
});
const ids = merged.map((p) => p.id).sort();
ok(ids.includes("ChIJcafe000001") && merged.filter((p) => p.id === "ChIJcafe000001").length === 1, "a save and a like of the same place collapse to one record");
ok(merged.find((p) => p.id === "ChIJcafe000001").source === "save", "the save wins the dedupe over the like");
ok(!ids.includes("ChIJhatedplace01"), "a disliked place is not loved");
ok(!ids.includes("ChIJshouldskip1"), "the disliked list is not a love source");
ok(!ids.includes("ChIJopenonly0001"), "an open signal is not loved");
ok(!ids.includes("ChIJnotloved0001"), "a feedback answer other than Loved it is ignored");
ok(ids.includes("ChIJpier0000001"), "a Loved it feedback answer is a love source when the key is present");
ok(ids.includes("ChIJmuseum00001"), "a like signal picks up its name and coordinates from the catalog");
ok(!("wfScore" in merged[0]) && !("rating" in merged[0]) && !("miles" in merged[0]), "merged records carry no score and no rating");

const near = nearbyLovedPlaces(merged, ORIGIN, { now: NOW });
const nearIds = near.map((p) => p.id);
ok(!nearIds.includes("ChIJfarplace0001"), "a place beyond 5 miles is left out");
ok(nearIds.includes("ChIJcafe000001") && nearIds.includes("ChIJpier0000001") && nearIds.includes("ChIJmuseum00001"), "places inside 5 miles stay");
ok(near[0].id === "ChIJmuseum00001", "the nearest loved place leads, got " + (near[0] && near[0].id));
ok(!("miles" in near[0]) && near[0].href === lovedPlaceHref(near[0].id) && near[0].href.indexOf("/p/") === 0, "the strip links to the existing place page and hides the distance");

const oldTs = NOW - (181 * 24 * 60 * 60 * 1000);
const aged = nearbyLovedPlaces([
  { id: "ChIJoldplace0001", name: "Old Cafe", coords: NEAR, ts: oldTs, source: "save" },
  { id: "ChIJyoungplace01", name: "Young Cafe", coords: NEAR, ts: NOW - 1000, source: "save" },
  { id: "ChIJundated00001", name: "Undated Cafe", coords: NEAR, ts: null, source: "save" },
], ORIGIN, { now: NOW });
ok(aged.map((p) => p.id).join(",") === "ChIJyoungplace01,ChIJundated00001", "a love older than the recency cap drops, an undated save can still show (" + aged.map((p) => p.id).join(",") + ")");

let storageReads = 0;
const poison = new Proxy({}, { get() { storageReads += 1; throw new Error("storage read"); } });
const flaggedOff = gatherLovedNearby({ enabled: false, origin: ORIGIN, storage: poison, catalog: [cafe], serverPlaces: [{ id: cafe.id, source: "outcome" }], now: NOW });
ok(flaggedOff.place === null && storageReads === 0, "flag off does not read storage, catalog, or outcomes");
const noLocation = gatherLovedNearby({
  enabled: true,
  origin: null,
  storage: { lists: { favorites: { name: "Favorites", places: [cafe] } } },
  now: NOW,
});
ok(noLocation.place === null, "no location means no strip");
const seed = gatherLovedNearby({
  enabled: true,
  origin: { lat: 27.5689, lng: -82.4393 },
  storage: { lists: { favorites: { name: "Favorites", places: [cafe] } } },
  now: NOW,
});
ok(seed.place === null, "the unresolved map seed is not a visitor location");

const shown = gatherLovedNearby({
  enabled: true,
  origin: ORIGIN,
  storage,
  catalog: [museum],
  now: NOW,
  session: { shownId: "ChIJpier0000001" },
});
ok(shown.place && shown.place.id === "ChIJpier0000001", "one strip per session keeps the place already shown");
const dismissed = gatherLovedNearby({
  enabled: true,
  origin: ORIGIN,
  storage,
  catalog: [museum],
  now: NOW,
  session: { dismissed: true },
});
ok(dismissed.place === null, "a dismissed session shows nothing else");

const props = lovedNearbyEventProps({ id: cafe.id, source: "save", lat: cafe.lat, lng: cafe.lng, name: cafe.name });
ok(JSON.stringify(props) === JSON.stringify({ place_id: cafe.id, source: "save" }), "analytics props are the place id and source only");
ok(!("lat" in props) && !("lng" in props) && !("latitude" in props), "analytics props have no coordinates");

ok(feedbackLovedRecords(null).length === 0 && feedbackLovedRecords("{").length === 0, "a missing or broken feedback queue adds nothing");
ok(feedbackLovedRecords({ ChIJmapform0001: "Loved it" }).length === 0 || feedbackLovedRecords({ ChIJmapform0001: "Loved it" })[0].id === "ChIJmapform0001", "a map of Loved it answers is readable when that shape is present");
ok(feedbackLovedRecords({ ChIJmapform0001: "Loved it" })[0].id === "ChIJmapform0001", "a Loved it map entry keeps the place id");

ok(outcomeCountsAsLoved({ item_type: "place", partner_clicked: true }) === true, "a partner click is a loved outcome");
ok(outcomeCountsAsLoved({ item_type: "place", commission_usd: 12 }) === true, "a commission is a loved outcome");
ok(outcomeCountsAsLoved({ item_type: "place", opened: true, bounce: true }) === false, "an open or a bounce is not loved");
ok(outcomeCountsAsLoved({ item_type: "place", sale_state: "refunded" }) === false, "a refund is not loved");
ok(outcomesToLovedPlaces([
  { item_id: "ChIJclicked00001", item_type: "place", shown_at: "2026-12-07T12:00:00Z", partner_clicked: true },
  { item_id: "ChIJopened000001", item_type: "place", shown_at: "2026-12-07T12:00:00Z", partner_clicked: false },
]).length === 1, "only loved outcome rows become places");

const badPath = lovedOutcomesPath("22222222-2222-4222-8222-222222222222,or=(distinct_id.eq.other)");
ok(badPath === null, "a visitor id that could widen the filter is refused");
const ownPath = lovedOutcomesPath("11111111-1111-4111-8111-111111111111");
ok(ownPath && ownPath.includes("distinct_id=eq.11111111-1111-4111-8111-111111111111") && !ownPath.includes("lat") && !/select=[^&]*distinct_id/.test(ownPath), "the outcome read is scoped to one user and has no coordinates");

const brokenStore = { getItem(key) { if (key === "wayfind_lists") return "{"; return null; } };
ok(readBrowserLovedStorage(brokenStore).lists === null && readBrowserLovedStorage(brokenStore).feedbackQueue === null, "bad local JSON is skipped");

const comp = readFileSync(new URL("../app/components/LovedNearby.js", import.meta.url), "utf8");
ok(comp.indexOf("if (!enabled)") !== -1 && comp.indexOf("if (!enabled)") < comp.indexOf("visitorOrigin("), "the component checks the flag before location");
ok(comp.indexOf("visitorOrigin(") < comp.indexOf("readBrowserLovedStorage("), "no location check happens before storage is read");
ok(comp.includes('track("loved_nearby_shown"') && comp.includes('track("loved_nearby_click"') && comp.includes('track("loved_nearby_dismiss"'), "the three analytics events go through track");
ok(comp.includes("lovedNearbyEventProps(place)"), "track payloads are built by the coordinate-free helper");
ok(!/getCurrentPosition|\/api\/geo|wfScore|toDisplayScore|navigator\.geolocation/.test(comp), "the strip does not prompt for location and does not show a score");
ok(!/wf-place-card/.test(comp), "the strip is not a second place card");
ok(comp.includes(LOVED_NEARBY_COPY) || comp.includes("LOVED_NEARBY_COPY"), "the visible line is the shared copy");

const home = readFileSync(new URL("../app/home.js", import.meta.url), "utf8");
ok(home.includes('const LovedNearby = nextDynamic(() => import("./components/LovedNearby.js"), { ssr: false });') && !home.includes('import LovedNearby from'), "home mounts the shared strip lazily, off the first-load bundle");
ok(home.indexOf("{railMenuBand}") !== -1 && home.indexOf("{railMenuBand}") < home.indexOf("<LovedNearby"), "the rail still leads the feed");

const mw = readFileSync(new URL("../middleware.js", import.meta.url), "utf8");
ok(mw.includes('"/api/memory/loved"'), "the member read is same-origin guarded");

const USER = "11111111-1111-4111-8111-111111111111";
const OTHER = "22222222-2222-4222-8222-222222222222";
const TOKEN = "signed-in-member-token-not-real";
const FIXTURE_URL = "https://example.supabase.co";
const FIXTURE_SERVICE = "test-service-role-key-not-real-value";
const FIXTURE_ANON = "e2e-placeholder-anon-key-not-real";
const realFetch = globalThis.fetch;

function jsonResponse(body, status = 200) {
  return new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });
}

const { GET } = await import("../app/api/memory/loved/route.js");

try {
  delete process.env.SUPABASE_URL;
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  const unconfigured = await GET(new Request("https://preview.example/api/memory/loved"));
  ok(unconfigured.status === 503, "a missing service configuration is a loud 503, got " + unconfigured.status);

  process.env.SUPABASE_URL = FIXTURE_URL;
  process.env.NEXT_PUBLIC_SUPABASE_URL = "";
  process.env.SUPABASE_SERVICE_ROLE_KEY = FIXTURE_SERVICE;
  process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = FIXTURE_ANON;
  let calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), init });
    throw new Error("unauthenticated read must not fetch");
  };
  const anon = await GET(new Request("https://wayfind-abc.vercel.app/api/memory/loved?user=" + OTHER + "&lat=27.9&lng=-82.4", {
    headers: { authorization: "Bearer short" },
  }));
  ok(anon.status === 401 && calls.length === 0, "a missing session does not read the outcomes table");

  calls = [];
  globalThis.fetch = async (url, init) => {
    const href = String(url);
    calls.push({ url: href, auth: init && init.headers && init.headers.Authorization });
    ok(!href.includes("lat=") && !href.includes("lng="), "this feature does not send coordinates");
    ok(!href.includes(OTHER), "another visitor id is never queried");
    if (href.includes("/auth/v1/user")) {
      ok(init.headers.Authorization === "Bearer " + TOKEN, "the session token is checked with the anon key");
      ok(init.headers.apikey === FIXTURE_ANON, "auth verification uses the anon key");
      return jsonResponse({ id: USER });
    }
    if (href.includes("/rest/v1/wf_recommendation_outcomes")) {
      ok(href.includes("distinct_id=eq." + USER), "the read is filtered to the signed-in user");
      ok(init.headers.Authorization === "Bearer " + FIXTURE_SERVICE, "the denied-all table is read with the service role");
      return jsonResponse([
        { item_id: "ChIJclicked00001", item_type: "place", shown_at: "2026-12-07T12:00:00Z", partner_clicked: true, commission_usd: null, sale_state: null },
        { item_id: "ChIJopened000001", item_type: "place", shown_at: "2026-12-07T12:00:00Z", partner_clicked: false, commission_usd: null, sale_state: null, distinct_id: OTHER },
      ]);
    }
    throw new Error("unexpected " + href);
  };
  const owned = await GET(new Request("https://wayfind-abc.vercel.app/api/memory/loved?user=" + OTHER + "&lat=27.9&lng=-82.4", {
    headers: { authorization: "Bearer " + TOKEN },
  }));
  const body = await owned.json();
  ok(owned.status === 200 && calls.length === 2, "a signed-in read checks the session and then one scoped query, calls " + calls.length);
  ok(Array.isArray(body.places) && body.places.length === 1 && body.places[0].id === "ChIJclicked00001", "only this member's loved outcome is returned");
  ok(!JSON.stringify(body).includes(OTHER) && !JSON.stringify(body).includes("lat"), "the response has no other visitor and no coordinates");

  calls = [];
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    if (String(url).includes("/auth/v1/user")) return jsonResponse({ id: USER });
    return jsonResponse({ code: "PGRST205", message: "Could not find the table" }, 404);
  };
  const missing = await GET(new Request("https://wayfind-abc.vercel.app/api/memory/loved", {
    headers: { authorization: "Bearer " + TOKEN },
  }));
  const missingBody = await missing.json();
  ok(missing.status === 200 && missingBody.places.length === 0, "a missing outcomes table returns no places");
} finally {
  globalThis.fetch = realFetch;
  delete process.env.SUPABASE_URL;
  delete process.env.NEXT_PUBLIC_SUPABASE_URL;
  delete process.env.SUPABASE_SERVICE_ROLE_KEY;
  delete process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
}

console.log("test-loved-nearby: OK — " + pass + " assertions");
