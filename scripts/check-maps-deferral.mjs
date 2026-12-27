#!/usr/bin/env node
// scripts/check-maps-deferral.mjs — v6.99, P1 homepage speed.
//
// THE INVARIANT: the Maps JS SDK is absent, never a boot cost or spend bypass. The owner
// measured ~6.2s DOM-ready with the full maps.googleapis.com stack loading on
// a homepage that is not a map — because the three search functions imported
// the Places library BEFORE trying the server proxy, and reverseGeocode
// pulled the geocoding library on every located first visit. The fix moved
// every paid data call behind a server proxy. This guard pins that boundary.
//
// Order is asserted per-FUNCTION SLICE, not per-file — a file-wide indexOf
// would pass with one compliant function and five regressed ones.
import { readFileSync } from "node:fs";
const fail = (m) => { console.error("check-maps-deferral: FAIL — " + m); process.exit(1); };
let pass = 0;
const ok = (c, m) => { if (!c) fail(m); pass++; };

const g = readFileSync(new URL("../lib/google.js", import.meta.url), "utf8");

// Positive control: the probe must find the functions it claims to scan.
const fnSlice = (name, next) => {
  const at = g.indexOf("async function " + name);
  if (at < 0) fail("positive control failed: async function " + name + " not found — the probe is scanning the wrong file");
  const end = next ? g.indexOf("async function " + next, at + 1) : g.length;
  return g.slice(at, end > at ? end : g.length);
};

for (const [fn, next] of [["_searchPlaces", "fetchPlaceDetail"], ["_searchNearbyPlaces", "_findPlace"], ["_findPlace", "_searchPlaces"]]) {
  const s = fnSlice(fn, null);
  const proxyAt = s.indexOf("await proxySearch(");
  ok(proxyAt >= 0, fn + " still tries the server proxy");
  ok(!/importLibrary\(|Place\.searchByText|new Place\(/.test(s), fn + " has no paid browser SDK fallback after a proxy denial");
}
ok(!/@googlemaps\/js-api-loader|NEXT_PUBLIC_GOOGLE_MAPS_KEY/.test(g), "the client data module has no Google browser loader or public key");

// reverseGeocode: the server proxy is consulted before the SDK path.
{
  const at = g.indexOf("async function _reverseGeocodeUncached");
  ok(at >= 0, "positive control: _reverseGeocodeUncached exists");
  const s = g.slice(at, at + 2500);
  const proxyAt = s.indexOf('"/api/geocode?lat="');
  ok(proxyAt >= 0, "reverseGeocode consults the shared server proxy first");
  ok(!/importLibrary\(|Geocoder/.test(s), "reverseGeocode has no paid browser SDK fallback");
}

// The proxy route exists, is cache-headed, and is matcher-guarded (metered).
{
  const route = readFileSync(new URL("../app/api/geocode/route.js", import.meta.url), "utf8");
  ok(/s-maxage/.test(route) && /stale-while-revalidate/.test(route), "/api/geocode responses are edge-cacheable");
  ok(/GOOGLE_MAPS_SERVER_KEY/.test(route), "/api/geocode uses the SERVER key, never the browser key");
  const mw = readFileSync(new URL("../middleware.js", import.meta.url), "utf8");
  ok(/"\/api\/geocode",/.test(mw), "/api/geocode is in the middleware matcher — a metered proxy outside the guard is the v6.41 bill bug again");
}

// Events payload: the rail thumb rides beside the hero pick, and the rail
// consumes it (the 1024px-hero-into-110px-card waste the owner measured).
{
  const ev = readFileSync(new URL("../app/api/events/route.js", import.meta.url), "utf8");
  const picker = readFileSync(new URL("../lib/ticketmasterEventImage.js", import.meta.url), "utf8");
  ok(/THUMB_MIN_W = 320/.test(picker) && /pickTicketmasterFeedImages\(e\.images\)/.test(ev) && /thumb: thumb \|\| img/.test(ev), "Ticketmaster events ship a right-sized 16:9 thumb beside the hero image");
  const home = readFileSync(new URL("../app/home.js", import.meta.url), "utf8");
  ok(/event\.thumb \|\| event\.image/.test(home), "the event rail card renders the thumb, not the hero pick");
}

// Third-party gating: PostHog at idle. Travelpayouts Drive (the tp-em.com
// verification/tracking script this block used to pin to app/layout.js,
// gated behind first interaction) was REMOVED OUTRIGHT 2026-09-22, not just
// re-gated — see app/layout.js's own note. scripts/check-no-sitewide-autolinker.mjs
// now owns "no site-wide third-party auto-linker in app/layout.js" (it covers
// Stay22 LinkSwap's route-scoping too, for the same click-hijack reason), so
// this block no longer re-asserts a script that no longer exists.
{
  const ph = readFileSync(new URL("../app/components/PostHogProvider.js", import.meta.url), "utf8");
  ok(/requestIdleCallback\(boot/.test(ph) && /setTimeout\(boot/.test(ph), "PostHog inits at idle with a timer fallback, off the image critical path");
}

console.log("check-maps-deferral: OK — " + pass + " assertions (browser SDK absent; place/geocode data server-guarded; TM thumbs ship+render; TP/PostHog off the critical path)");
