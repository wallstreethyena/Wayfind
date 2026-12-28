#!/usr/bin/env node
// scripts/test-tonight-location-consistency.mjs — Red-Green behavioral guard
// for user-specific /tonight location consistency:
//   1. Explicit known Florida city wins over mismatched URL coords, conflicting
//      saved localStorage (wf_center), and IP geolocation across heading,
//      metadata, /api/night-out, /api/experiences, /api/events, and share URL.
//   2. Cold visits, denied geolocation, stale saved centers, and out-of-coverage
//      points (e.g. Boston) NEVER invent a guessed Tampa Bay or Sarasota local
//      default and NEVER auto-prompt geolocation or leak precise coordinates.
//   3. Unknown/invalid ?city=NotARealCity NEVER echoes raw user input in title,
//      H1, or deck and NEVER fires wasted Tampa Bay requests.
//   4. Compact city switcher is always accessible when a city is active, and
//      fast switching (Orlando -> Tampa -> Sarasota) + slow /api/geo races
//      cancel/ignore stale responses with zero cross-market bleed.
//
// Hermetic: no network, no env, no file writes.

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import ts from "typescript";
import { COVERED_CITIES } from "../lib/landingCities.js";
import { readStoredCenter } from "../lib/intentLocationFallback.js";
import { STORED_PIN_TTL_MS } from "../lib/locationHonesty.js";

const ROOT = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

let pass = 0;
const fail = [];
const ok = (cond, msg) => { if (cond) pass += 1; else fail.push(msg); };

function transpileCjs(relPath) {
  const abs = path.join(ROOT, relPath);
  const src = readFileSync(abs, "utf8");
  return ts.transpileModule(src, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2020,
      jsx: ts.JsxEmit.React,
    },
  }).outputText;
}

function loadWithMocks(relPath, imports, globals = {}) {
  const exportsObj = {};
  const mod = { exports: exportsObj };
  const code = transpileCjs(relPath);
  const req = (id) => {
    if (Object.prototype.hasOwnProperty.call(imports, id)) return imports[id];
    return new Proxy({}, { get: (_, k) => (k === "__esModule" ? true : (() => null)) });
  };
  new Function("require", "exports", "module", ...Object.keys(globals), code)(
    req, exportsObj, mod, ...Object.values(globals),
  );
  return mod.exports;
}

function walkElements(node, visit) {
  if (!node || typeof node !== "object") return;
  if (Array.isArray(node)) {
    for (const child of node) walkElements(child, visit);
    return;
  }
  visit(node);
  const children = node.props?.children;
  if (children) walkElements(children, visit);
}

function findElements(tree, predicate) {
  const found = [];
  walkElements(tree, (node) => { if (predicate(node)) found.push(node); });
  return found;
}

const ORLANDO = COVERED_CITIES.orlando;
const TAMPA = COVERED_CITIES.tampa;
const SARASOTA = COVERED_CITIES.sarasota;
const NOW = Date.parse("2026-12-25T20:00:00Z");

// ── 1. Pure location resolver (lib/tonightLocation.js) ──────────────────────
let tonightLocMod = null;
try {
  tonightLocMod = await import("../lib/tonightLocation.js");
} catch {
  tonightLocMod = null;
}
ok(!!tonightLocMod && typeof tonightLocMod.resolveTonightLocation === "function",
  "lib/tonightLocation.js exports resolveTonightLocation");

if (tonightLocMod) {
  const {
    resolveTonightLocation,
    resolveFloridaCity,
    buildTonightShareUrl,
    buildTonightCityHref,
    deviceOverrideMatchesUrl,
    tonightLocationSourceCopy,
    tonightPageDescription,
  } = tonightLocMod;

  const freshSarasota = { lat: SARASOTA.lat, lng: SARASOTA.lng, loc: "Sarasota, FL", ts: NOW - 60000 };
  const freshOrlando = { lat: ORLANDO.lat, lng: ORLANDO.lng, loc: "Orlando, FL", ts: NOW - 60000 };
  const staleTampa = { lat: TAMPA.lat, lng: TAMPA.lng, loc: "Tampa, FL", ts: NOW - STORED_PIN_TTL_MS - 60000 };
  const noTsTampa = { lat: TAMPA.lat, lng: TAMPA.lng, loc: "Tampa, FL" };
  const freshBoston = { lat: 42.3601, lng: -71.0589, loc: "Boston, MA", ts: NOW - 60000 };

  // Explicit city + mismatched Sarasota URL coords + conflicting Sarasota stored
  const orlandoMismatch = resolveTonightLocation({
    urlCity: "Orlando",
    urlLat: SARASOTA.lat,
    urlLng: SARASOTA.lng,
    stored: freshSarasota,
    now: NOW,
  });
  ok(orlandoMismatch.ready === true && orlandoMismatch.city === "Orlando" && orlandoMismatch.headingCity === "Orlando"
    && Math.abs(orlandoMismatch.lat - ORLANDO.lat) < 0.01 && Math.abs(orlandoMismatch.lng - ORLANDO.lng) < 0.01,
    "explicit ?city=Orlando beats mismatched Sarasota URL coords and stored Sarasota");

  // Explicit Tampa & Sarasota beat conflicting saved centers
  const tampaWins = resolveTonightLocation({ urlCity: "Tampa", stored: freshSarasota, now: NOW });
  ok(tampaWins.ready === true && tampaWins.city === "Tampa" && Math.abs(tampaWins.lat - TAMPA.lat) < 0.01,
    "explicit ?city=Tampa beats conflicting saved Sarasota");
  const sarasotaWins = resolveTonightLocation({ urlCity: "Sarasota", stored: freshOrlando, now: NOW });
  ok(sarasotaWins.ready === true && sarasotaWins.city === "Sarasota" && Math.abs(sarasotaWins.lat - SARASOTA.lat) < 0.01,
    "explicit ?city=Sarasota beats conflicting saved Orlando");

  // Aliases & covered Florida market cities resolve cleanly; non-FL states & foreign qualifiers rejected
  ok(resolveFloridaCity("St. Pete")?.slug === "st-petersburg", "Florida city alias St. Pete resolves to St. Petersburg");
  ok(resolveFloridaCity("Naples")?.slug === "naples", "covered Florida market city Naples resolves");
  ok(resolveFloridaCity("Orlando, FL 32801, USA")?.slug === "orlando", "Florida state + FL ZIP + USA qualifiers resolve");
  ok(resolveFloridaCity("NotARealCity") === null, "unknown city NotARealCity is rejected");
  ok(resolveFloridaCity("Boston, MA") === null && resolveFloridaCity("Venice, CA") === null,
    "non-Florida US cities (Boston, MA; Venice, CA) are rejected");
  ok(resolveFloridaCity("Venice, Italy") === null
    && resolveFloridaCity("Naples, Italy") === null
    && resolveFloridaCity("Melbourne, Australia") === null
    && resolveFloridaCity("St. Petersburg, Russia") === null,
    "foreign comma-qualified cities (Venice, Italy; Naples, Italy; Melbourne, Australia; St. Petersburg, Russia) never match Florida markets");

  // MARKET_CITIES coordinate-label pairing law (all 31 MARKET_CITIES, not just 14 LANDING_CITIES)
  const mismatchedMarketStored = { lat: SARASOTA.lat, lng: SARASOTA.lng, loc: "Jacksonville, FL", ts: NOW - 60000 };
  const marketStoredRes = resolveTonightLocation({ stored: mismatchedMarketStored, now: NOW });
  ok(marketStoredRes.ready === false && !Number.isFinite(marketStoredRes.lat) && !/jacksonville/i.test(marketStoredRes.city),
    `corrupt MARKET_CITIES stored pair (Sarasota coords + Jacksonville label) is rejected (got ${marketStoredRes.city}:${marketStoredRes.lat})`);
  const mismatchedMarketIp = { lat: SARASOTA.lat, lng: SARASOTA.lng, loc: "Key West, FL", source: "ip" };
  const marketIpRes = resolveTonightLocation({ ip: mismatchedMarketIp, now: NOW });
  ok(marketIpRes.ready === true && marketIpRes.city === "Sarasota" && !/key west/i.test(marketIpRes.city),
    `mismatched MARKET_CITIES IP label (Sarasota coords + Key West label) falls back to honest nearest city Sarasota (got ${marketIpRes.city})`);

  // Valid URL coords WITHOUT ?city= use those coords honestly
  const coordsOnly = resolveTonightLocation({ urlLat: SARASOTA.lat, urlLng: SARASOTA.lng, stored: freshOrlando, now: NOW });
  ok(coordsOnly.ready === true && coordsOnly.city === "Sarasota" && Math.abs(coordsOnly.lat - SARASOTA.lat) < 0.001,
    "valid Florida URL coords without ?city= rank from those coords and name nearest covered city honestly");

  // Out-of-coverage URL coords (Boston) never fall back to Tampa/Sarasota
  const bostonUrl = resolveTonightLocation({ urlLat: 42.3601, urlLng: -71.0589, now: NOW });
  ok(bostonUrl.ready === false && bostonUrl.status === "out-of-coverage" && !Number.isFinite(bostonUrl.lat) && bostonUrl.needsAsyncLookup === false,
    "Boston URL coords fail closed as out-of-coverage with no Tampa/Sarasota fallback");

  // Fresh valid Florida stored center works on bare /tonight
  const validStored = resolveTonightLocation({ stored: freshSarasota, now: NOW });
  ok(validStored.ready === true && validStored.source === "stored" && validStored.city === "Sarasota",
    "fresh valid Florida stored center resolves on bare /tonight");

  // Stale, missing-ts, and out-of-coverage stored centers are rejected (NO Tampa fallback!)
  const staleRes = resolveTonightLocation({ stored: staleTampa, now: NOW });
  ok(staleRes.ready === false && staleRes.noticeKind === "stale-location" && !Number.isFinite(staleRes.lat),
    "stale stored center (>6h) is rejected instead of serving stale picks or Tampa default");
  const noTsRes = resolveTonightLocation({ stored: noTsTampa, now: NOW });
  ok(noTsRes.ready === false && noTsRes.noticeKind === "stale-location" && !Number.isFinite(noTsRes.lat),
    "stored center without timestamp is rejected");
  const bostonStoredRes = resolveTonightLocation({ stored: freshBoston, now: NOW });
  ok(bostonStoredRes.ready === false && bostonStoredRes.noticeKind === "out-of-coverage" && !Number.isFinite(bostonStoredRes.lat),
    "out-of-coverage Boston stored center is rejected with no Tampa default");

  // Cold visit with nothing -> unresolved, NO Tampa/Sarasota coordinates
  const coldRes = resolveTonightLocation({ now: NOW });
  ok(coldRes.ready === false && coldRes.status === "needs-location" && !Number.isFinite(coldRes.lat)
    && !/tampa|sarasota/i.test(coldRes.headingCity),
    "cold visit never defaults to Tampa Bay or Sarasota");

  // Unknown city -> never echoes raw input, never triggers async IP/Tampa lookup
  const unknownRes = resolveTonightLocation({ urlCity: "NotARealCity", stored: freshSarasota, now: NOW });
  ok(unknownRes.ready === false && unknownRes.status === "unknown-city" && unknownRes.needsAsyncLookup === false
    && !/NotARealCity/i.test(unknownRes.city) && !/NotARealCity/i.test(unknownRes.headingCity) && !Number.isFinite(unknownRes.lat),
    "unknown ?city=NotARealCity never echoes NotARealCity and never falls back to stored/Tampa");

  // Share URL and switcher href never leak conflicting or raw GPS coordinates
  const shared = buildTonightShareUrl("http://localhost:3111/tonight?city=Orlando&lat=27.3364&lng=-82.5307", orlandoMismatch);
  ok(shared === "https://www.gowayfind.com/tonight?city=Orlando",
    `share URL carries canonical Orlando without mismatched Sarasota coords (got ${shared})`);
  const sharedUnknown = buildTonightShareUrl("https://www.gowayfind.com/tonight?city=NotARealCity", unknownRes);
  ok(sharedUnknown === "https://www.gowayfind.com/tonight",
    `share URL for unknown city strips NotARealCity (got ${sharedUnknown})`);
  const switchHref = buildTonightCityHref("city=Orlando&lat=27.3364&lng=-82.5307&utm_source=ig", { name: "Tampa" });
  ok(switchHref.includes("city=Tampa") && switchHref.includes("utm_source=ig") && !switchHref.includes("lat=") && !switchHref.includes("lng="),
    `city switcher href updates city cleanly and drops stale lat/lng (got ${switchHref})`);

  // Gap 2 pure contract: deviceOverrideMatchesUrl & honest source/description copy
  const offCenterTampaDevice = resolveTonightLocation({ device: { lat: 27.85, lng: -82.5 } });
  ok(offCenterTampaDevice.ready === true && offCenterTampaDevice.source === "device"
    && offCenterTampaDevice.city === "Tampa" && offCenterTampaDevice.citySlug === "tampa"
    && Math.abs(offCenterTampaDevice.lat - 27.85) < 0.001 && Math.abs(offCenterTampaDevice.lng - (-82.5)) < 0.001,
    `off-center Tampa GPS (27.85,-82.50) resolves device source near Tampa keeping exact GPS coords (got ${JSON.stringify(offCenterTampaDevice)})`);
  ok(typeof deviceOverrideMatchesUrl === "function"
    && deviceOverrideMatchesUrl(offCenterTampaDevice, { urlCity: "Tampa", urlLat: null, urlLng: null }) === true
    && deviceOverrideMatchesUrl(offCenterTampaDevice, { urlCity: "Orlando", urlLat: null, urlLng: null }) === false
    && deviceOverrideMatchesUrl(offCenterTampaDevice, { urlCity: "Tampa", urlLat: "27.33", urlLng: "-82.53" }) === false,
    "deviceOverrideMatchesUrl retains fresh Tampa GPS through ?city=Tampa re-render and clears on Orlando or explicit coords");
  const gpsSourceCopy = typeof tonightLocationSourceCopy === "function" ? tonightLocationSourceCopy(offCenterTampaDevice) : "";
  const citySourceCopy = typeof tonightLocationSourceCopy === "function" ? tonightLocationSourceCopy(orlandoMismatch) : "";
  ok(/current location/i.test(gpsSourceCopy) && /Tampa/.test(gpsSourceCopy) && !/city center/i.test(gpsSourceCopy),
    `device source copy clearly names user's current location near Tampa (got ${JSON.stringify(gpsSourceCopy)})`);
  ok(/city center/i.test(citySourceCopy) && /Orlando/.test(citySourceCopy) && !/current location|near you|short drive/i.test(citySourceCopy),
    `city-center source copy clearly labels Orlando city center without claiming visitor location/drive (got ${JSON.stringify(citySourceCopy)})`);
  const descOrlando = typeof tonightPageDescription === "function" ? tonightPageDescription("Orlando") : "";
  ok(/Orlando/.test(descOrlando) && !/short drive/i.test(descOrlando),
    `tonightPageDescription for Orlando avoids dishonest short-drive claim (got ${JSON.stringify(descOrlando)})`);
}

// readStoredCenter preserves ts while remaining backward-compatible without ts
const storedWithTs = readStoredCenter({ getItem: () => JSON.stringify({ lat: 27.95, lng: -82.46, loc: "Tampa, FL", ts: NOW }) });
ok(storedWithTs && storedWithTs.ts === NOW && storedWithTs.lat === 27.95,
  "readStoredCenter preserves finite positive ts for staleness enforcement");

// ── 2. Server metadata (app/tonight/page.js) ────────────────────────────────
{
  const pageMod = loadWithMocks("app/tonight/page.js", {
    react: { Suspense: "Suspense", createElement: (t, p, ...c) => ({ type: t, props: { ...p, children: c } }), Fragment: "Fragment" },
    "next/headers": { headers: async () => new Map() },
    "./client": { default: "Client" },
    "../components/BuzzingNearYou": { default: "BuzzingNearYou" },
    "../components/PlanMyNightEntry": { default: "PlanMyNightEntry" },
    "../../lib/planMyNightFlag.js": { planMyNightEnabled: () => false, PLAN_MY_NIGHT_FLAG: "plan_my_night_v1" },
    "../../lib/site": { SITE_URL: "https://www.gowayfind.com" },
    "../../lib/grokBuzz.js": { grokBuzzEnabled: () => false, sameTown: () => false, railReady: () => false, citationUrl: () => "", BUZZ_MIN_ITEMS: 3 },
    "../../lib/grokBuzzRead.js": { readBuzzForPage: async () => ({ items: [] }) },
    "../../lib/trendingRails.js": { localBuzzShelf: () => [] },
    "../../lib/tonightLocation.js": tonightLocMod || {},
  });
  const metaOrlando = await pageMod.generateMetadata({ searchParams: Promise.resolve({ city: "Orlando", lat: "27.3364", lng: "-82.5307" }) });
  ok(metaOrlando.title.includes("Orlando") && !metaOrlando.title.includes("Sarasota"),
    `server metadata for ?city=Orlando&lat=27.3364&lng=-82.5307 names Orlando (got ${metaOrlando.title})`);
  const metaUnknown = await pageMod.generateMetadata({ searchParams: Promise.resolve({ city: "NotARealCity" }) });
  ok(!/NotARealCity/i.test(metaUnknown.title) && !/NotARealCity/i.test(metaUnknown.description)
    && !/NotARealCity/i.test(metaUnknown.openGraph?.images?.[0]?.url || ""),
    `server metadata for ?city=NotARealCity never echoes NotARealCity (got ${metaUnknown.title})`);
}

// ── 3. NightOutIntentPage behavioral harness ────────────────────────────────
function mountNightOutPage({
  search = "",
  stored = null,
  geoPermission = "prompt",
  geoPosition = null,
  geoDeferred = null,
  ipDeferred = null,
} = {}) {
  let cursor = 0;
  let values = [];
  let deps = [];
  let effects = [];
  let cleanups = [];
  let currentSearch = search;
  let geoPromptCalls = 0;
  let ipCalls = 0;
  let lastPosterOpts = null;
  const historyUrls = [];
  const same = (a, b) => a && b && a.length === b.length && a.every((x, i) => Object.is(x, b[i]));
  const react = {
    createElement: (type, props, ...children) => ({ type, props: { ...(props || {}), children } }),
    Fragment: "Fragment",
    useState: (init) => {
      const i = cursor++;
      if (!(i in values)) values[i] = typeof init === "function" ? init() : init;
      return [values[i], (v) => { values[i] = typeof v === "function" ? v(values[i]) : v; }];
    },
    useRef: (init) => {
      const i = cursor++;
      if (!(i in values)) values[i] = { current: init };
      return values[i];
    },
    useMemo: (fn, d) => {
      const i = cursor++;
      if (!same(deps[i], d)) { values[i] = fn(); deps[i] = d; }
      return values[i];
    },
    useCallback: (fn, d) => {
      const i = cursor++;
      if (!same(deps[i], d)) { values[i] = fn; deps[i] = d; }
      return values[i];
    },
    useEffect: (fn, d) => {
      const i = cursor++;
      if (!same(deps[i], d)) {
        deps[i] = d;
        effects.push(() => { if (cleanups[i]) cleanups[i](); cleanups[i] = fn(); });
      }
    },
  };

  const locHonesty = loadWithMocks("lib/locationHonesty.js", {
    "./landingCities.js": { COVERED_CITIES },
    "./placeCity.js": { placeCityPick: () => ({ city: "" }) },
  });
  const intentFallback = {
    INTENT_CHOOSER_CITIES: [
      { slug: "tampa", name: "Tampa", lat: TAMPA.lat, lng: TAMPA.lng },
      { slug: "orlando", name: "Orlando", lat: ORLANDO.lat, lng: ORLANDO.lng },
      { slug: "sarasota", name: "Sarasota", lat: SARASOTA.lat, lng: SARASOTA.lng },
    ],
    readStoredCenter: () => stored,
    fetchIpCenter: () => {
      ipCalls += 1;
      if (ipDeferred) return ipDeferred.promise;
      return Promise.resolve(null);
    },
  };
  const visitorLoc = {
    resolveVisitorLocation: () => ({ lat: TAMPA.lat, lng: TAMPA.lng, loc: "Tampa Bay", source: "default", approximate: true }),
    requestDevicePoint: async ({ geolocation, permissions, ask }) => {
      if (ask === "granted" && permissions) {
        const status = await permissions.query({ name: "geolocation" });
        if (status?.state !== "granted") return null;
      }
      if (!geolocation) return null;
      return await new Promise((resolve) => {
        geolocation.getCurrentPosition(
          (pos) => resolve(pos?.coords ? { lat: pos.coords.latitude, lng: pos.coords.longitude, loc: "" } : null),
          () => resolve(null),
        );
      });
    },
  };
  const collectionHeader = {
    editorialIntentHeader: (_intent, city) => ({
      eyebrow: "Night Out",
      title: `${city || "your town"} after dark, without the guesswork`,
      deck: `Tables, stages and last stops that fit ${city || "your town"} at this hour.`,
    }),
  };

  const fakeWindow = {
    location: { href: "https://www.gowayfind.com/tonight" + (search ? "?" + search : ""), search: search ? "?" + search : "" },
    history: {
      replaceState: (_state, _title, url) => {
        historyUrls.push(String(url));
        const q = String(url).includes("?") ? String(url).split("?")[1] : "";
        currentSearch = q;
        fakeWindow.location.search = q ? "?" + q : "";
        fakeWindow.location.href = "https://www.gowayfind.com" + String(url);
      },
    },
  };
  const fakeDocument = { title: "" };
  const fakeNavigator = {
    permissions: { query: async () => ({ state: geoPermission }) },
    geolocation: {
      getCurrentPosition: (onSuccess, onError) => {
        geoPromptCalls += 1;
        if (geoDeferred) {
          geoDeferred.promise.then((coords) => {
            if (coords && onSuccess) onSuccess({ coords });
            else if (onError) onError({ code: 1 });
          });
          return;
        }
        if (geoPosition && onSuccess) onSuccess({ coords: geoPosition });
        else if (onError) onError({ code: 1 });
      },
    },
  };

  const pageMod = loadWithMocks("app/components/NightOutIntentPage.js", {
    react,
    "next/navigation": { useSearchParams: () => new URLSearchParams(currentSearch) },
    "../../lib/shareFlow.js": { openShareFlow: () => {} },
    "../../lib/shareOut.js": { shareOut: () => {} },
    "../../lib/collectionHeader": collectionHeader,
    "../../lib/intentPages": { INTENT_PAGES: { tonight: { accent: "#F97316" } } },
    "../../lib/areaSeasonalContext": { areaSeasonalContext: () => null },
    "../../lib/seasons": { currentSeason: () => "winter" },
    "../../lib/locationHonesty": locHonesty,
    "../../lib/site": { canonicalShareUrl: (u) => u },
    "../../lib/styleHtml.js": { styleHtml: (s) => ({ __html: s }) },
    "../../lib/intentLocationFallback.js": intentFallback,
    "../../lib/visitorLocation.js": visitorLoc,
    "../../lib/tonightLocation.js": tonightLocMod || {},
    "./RankedExperiencePage": { default: "RankedExperiencePage" },
    "./NightOutRails": { default: "NightOutRails" },
    "../best-beaches/[metro]/parts": { BackControl: "BackControl" },
    "./usePosterEvents": {
      usePosterEvents: (opts) => {
        lastPosterOpts = opts;
        return { pending: false, failed: false, byRail: {} };
      },
    },
    "./PosterEventCard": { default: "PosterEventCard" },
    "./IntentLocationChooser": { default: "IntentLocationChooser" },
    "./VisitorAreaNotice": { default: "VisitorAreaNotice" },
  }, {
    React: react,
    window: fakeWindow,
    document: fakeDocument,
    navigator: fakeNavigator,
    Date: { now: () => NOW },
  });

  const Comp = pageMod.default;
  const render = () => {
    cursor = 0;
    const tree = Comp();
    const jobs = effects;
    effects = [];
    for (const run of jobs) run();
    return tree;
  };
  const flush = async () => { await new Promise((r) => setTimeout(r, 0)); await new Promise((r) => setTimeout(r, 0)); };
  const unmount = () => { for (const c of cleanups) if (c) c(); };
  return {
    render,
    flush,
    unmount,
    getGeoPromptCalls: () => geoPromptCalls,
    getIpCalls: () => ipCalls,
    getPosterOpts: () => lastPosterOpts,
    getHistoryUrls: () => historyUrls,
    getTitle: () => fakeDocument.title,
  };
}

// 3a. Live repro: /tonight?city=Orlando&lat=27.3364&lng=-82.5307 with Sarasota in storage
{
  const m = mountNightOutPage({
    search: `city=Orlando&lat=${SARASOTA.lat}&lng=${SARASOTA.lng}`,
    stored: { lat: SARASOTA.lat, lng: SARASOTA.lng, loc: "Sarasota, FL", ts: NOW - 60000 },
  });
  m.render();
  await m.flush();
  const tree = m.render();
  const rails = findElements(tree, (n) => n.type === "NightOutRails")[0];
  const switcherBtns = findElements(tree, (n) => n.type === "button" && n.props?.["data-city-slug"]);
  const poster = m.getPosterOpts();
  ok(tree.props?.titleTop?.includes("Orlando") && !tree.props?.titleTop?.includes("Sarasota"),
    `Orlando heading holds under mismatched Sarasota coords (got ${tree.props?.titleTop})`);
  ok(rails && rails.props?.city === "Orlando"
    && Math.abs(rails.props?.center?.lat - ORLANDO.lat) < 0.01
    && Math.abs(rails.props?.center?.lng - ORLANDO.lng) < 0.01,
    `NightOutRails receives Orlando coords, NOT Sarasota (${JSON.stringify(rails?.props?.center)})`);
  ok(poster && poster.active === true && poster.city === "Orlando"
    && Math.abs(poster.center?.lat - ORLANDO.lat) < 0.01,
    `usePosterEvents receives Orlando coords, NOT Sarasota (${JSON.stringify(poster?.center)})`);
  ok(switcherBtns.length >= 3, `city switcher is visible on active /tonight?city=Orlando (${switcherBtns.length} city buttons)`);
  ok(m.getIpCalls() === 0 && m.getGeoPromptCalls() === 0,
    "explicit city makes 0 /api/geo calls and 0 automatic geolocation prompts");

  // 3b. Fast switching Orlando -> Tampa -> Sarasota updates state & URL cleanly
  const tampaBtn = switcherBtns.find((b) => b.props?.["data-city-slug"] === "tampa");
  const sarasotaBtn = switcherBtns.find((b) => b.props?.["data-city-slug"] === "sarasota");
  ok(!!tampaBtn && !!sarasotaBtn, "city switcher exposes Tampa and Sarasota buttons");
  if (tampaBtn && sarasotaBtn) {
    tampaBtn.props.onClick();
    sarasotaBtn.props.onClick();
    const afterSwitch = m.render();
    const switchedRails = findElements(afterSwitch, (n) => n.type === "NightOutRails")[0];
    ok(afterSwitch.props?.titleTop?.includes("Sarasota")
      && switchedRails?.props?.city === "Sarasota"
      && Math.abs(switchedRails?.props?.center?.lat - SARASOTA.lat) < 0.01,
      "rapid Orlando -> Tampa -> Sarasota switch lands cleanly on Sarasota heading & coords");
    const lastUrl = m.getHistoryUrls().at(-1) || "";
    ok(lastUrl.includes("city=Sarasota") && !lastUrl.includes("lat=") && !lastUrl.includes("lng="),
      `city switch updates URL cleanly to Sarasota without stale coords (got ${lastUrl})`);
  }
  m.unmount();
}

// 3c. Cold bare /tonight (blocked/empty storage, denied GPS, slow stubbed /api/geo) ->
// Picker-first IMMEDIATELY: ZERO /api/geo calls, ZERO ranking/events calls, NEVER locating=true!
{
  let resolveSlowIp;
  const slowIp = { promise: new Promise((r) => { resolveSlowIp = r; }) };
  const m = mountNightOutPage({ search: "", stored: null, geoPermission: "denied", ipDeferred: slowIp });
  const initialTree = m.render();
  const initialRails = findElements(initialTree, (n) => n.type === "NightOutRails")[0];
  await m.flush();
  const tree = m.render();
  const rails = findElements(tree, (n) => n.type === "NightOutRails")[0];
  const poster = m.getPosterOpts();
  ok(m.getIpCalls() === 0,
    `cold bare /tonight makes ZERO /api/geo calls before user choice (got ${m.getIpCalls()})`);
  ok(initialRails?.props?.emptyLocation?.type === "IntentLocationChooser"
    && initialRails.props.emptyLocation.props?.locating === false
    && rails?.props?.emptyLocation?.type === "IntentLocationChooser"
    && rails.props.emptyLocation.props?.locating === false,
    "cold bare /tonight renders IntentLocationChooser immediately with locating=false (never 'Finding picks near you…')");
  ok(rails && (!rails.props?.center || !Number.isFinite(rails.props.center.lat)),
    `cold visit passes NO guessed Tampa/Sarasota center to NightOutRails (got ${JSON.stringify(rails?.props?.center)})`);
  ok(!poster || !poster.active || !Number.isFinite(poster.center?.lat),
    "cold visit fires NO /api/events fetch for guessed Tampa/Sarasota");
  ok(!/tampa|sarasota/i.test(tree.props?.titleTop || ""),
    `cold visit heading does not guess Tampa or Sarasota (got ${tree.props?.titleTop})`);
  ok(m.getGeoPromptCalls() === 0, "cold visit NEVER auto-prompts navigator.geolocation on mount");
  if (resolveSlowIp) resolveSlowIp({ lat: TAMPA.lat, lng: TAMPA.lng, loc: "Tampa, FL", source: "ip" });
  m.unmount();
}

// 3c2. Stale saved wf_center & out-of-coverage Boston wf_center -> rejected honestly, NO Tampa default
{
  const staleMount = mountNightOutPage({
    search: "",
    stored: { lat: TAMPA.lat, lng: TAMPA.lng, loc: "Tampa, FL", ts: NOW - STORED_PIN_TTL_MS - 120000 },
    geoPermission: "denied",
  });
  staleMount.render();
  await staleMount.flush();
  const staleTree = staleMount.render();
  const staleRails = findElements(staleTree, (n) => n.type === "NightOutRails")[0];
  const staleNotices = findElements(staleTree, (n) => n.props?.["data-tonight-location-notice"] === "stale-location");
  ok(staleRails && (!staleRails.props?.center || !Number.isFinite(staleRails.props.center.lat)) && staleNotices.length === 1,
    "stale saved wf_center is rejected on /tonight with honest stale-location notice and chooser");
  staleMount.unmount();

  const bostonMount = mountNightOutPage({
    search: "",
    stored: { lat: 42.3601, lng: -71.0589, loc: "Boston, MA", ts: NOW - 60000 },
    geoPermission: "denied",
  });
  bostonMount.render();
  await bostonMount.flush();
  const bostonTree = bostonMount.render();
  const bostonRails = findElements(bostonTree, (n) => n.type === "NightOutRails")[0];
  const bostonNotices = findElements(bostonTree, (n) => n.props?.["data-tonight-location-notice"] === "out-of-coverage");
  ok(bostonRails && (!bostonRails.props?.center || !Number.isFinite(bostonRails.props.center.lat)) && bostonNotices.length === 1,
    "out-of-coverage Boston saved wf_center is rejected on /tonight with honest notice and chooser");
  bostonMount.unmount();

  // Opt-in Use my location: off-center Tampa GPS (27.85, -82.50, ~7.5 mi SW of
  // downtown Tampa 27.9506,-82.4572) MUST stay effective through the Next.js
  // replaceState("/tonight?city=Tampa") URL re-render WITHOUT leaking raw coords
  // into URL/share, show honest opted-in source copy, and clear cleanly when
  // switching to Orlando!
  const gpsFl = mountNightOutPage({
    search: "",
    stored: null,
    geoPermission: "prompt",
    geoPosition: { latitude: 27.85, longitude: -82.5 },
  });
  gpsFl.render();
  await gpsFl.flush();
  const gpsBefore = gpsFl.render();
  ok(gpsFl.getGeoPromptCalls() === 0, "opt-in GPS test confirms 0 geolocation calls before click");
  const gpsChooser = findElements(gpsBefore, (n) => n.type === "NightOutRails")[0]?.props?.emptyLocation;
  if (typeof gpsChooser?.props?.onUseLocation === "function") {
    gpsChooser.props.onUseLocation();
    // Simulate Next.js useSearchParams() updating to ?city=Tampa and triggering useEffect
    gpsFl.render();
    await gpsFl.flush();
    const gpsSettled = gpsFl.render();
    const gpsUrl = gpsFl.getHistoryUrls().at(-1) || "";
    const gpsRails = findElements(gpsSettled, (n) => n.type === "NightOutRails")[0];
    const gpsPoster = gpsFl.getPosterOpts();
    const gpsSourceEl = findElements(gpsSettled, (n) => n.props?.["data-tonight-location-source"])[0];
    const gpsSourceText = Array.isArray(gpsSourceEl?.props?.children)
      ? gpsSourceEl.props.children.join("")
      : String(gpsSourceEl?.props?.children || "");
    const gpsShare = tonightLocMod?.buildTonightShareUrl?.("https://www.gowayfind.com" + gpsUrl, { city: "Tampa" }) || "";
    ok(gpsFl.getGeoPromptCalls() === 1 && gpsSettled.props?.titleTop?.includes("Tampa")
      && gpsUrl === "/tonight?city=Tampa" && !gpsUrl.includes("27.85") && !gpsUrl.includes("lat=")
      && gpsShare === "https://www.gowayfind.com/tonight?city=Tampa",
      `opt-in off-center Tampa GPS sets coordinate-free URL & Share URL (url=${gpsUrl}, share=${gpsShare})`);
    ok(gpsRails && Math.abs(gpsRails.props?.center?.lat - 27.85) < 0.001 && Math.abs(gpsRails.props?.center?.lng - (-82.5)) < 0.001,
      `settled NightOutRails keeps fresh off-center Tampa GPS (27.85,-82.50) through ?city=Tampa re-render instead of reverting to downtown Tampa (got ${JSON.stringify(gpsRails?.props?.center)})`);
    ok(gpsPoster && gpsPoster.active === true
      && Math.abs(gpsPoster.center?.lat - 27.85) < 0.001 && Math.abs(gpsPoster.center?.lng - (-82.5)) < 0.001,
      `settled usePosterEvents keeps fresh off-center Tampa GPS (27.85,-82.50) through ?city=Tampa re-render (got ${JSON.stringify(gpsPoster?.center)})`);
    ok(gpsSourceEl?.props?.["data-tonight-location-source"] === "device"
      && /current location/i.test(gpsSourceText) && /Tampa/.test(gpsSourceText),
      `visible source copy reflects opted-in current location near Tampa (got source=${gpsSourceEl?.props?.["data-tonight-location-source"]}, text=${JSON.stringify(gpsSourceText)})`);

    // Switching to Orlando clears the GPS override and uses Orlando city center + city-center copy
    const orlBtn = findElements(gpsSettled, (n) => n.type === "button" && n.props?.["data-city-slug"] === "orlando")[0];
    ok(!!orlBtn, "city switcher exposes Orlando pill after opt-in Tampa GPS");
    if (orlBtn) {
      orlBtn.props.onClick();
      gpsFl.render();
      await gpsFl.flush();
      const orlSettled = gpsFl.render();
      const orlRails = findElements(orlSettled, (n) => n.type === "NightOutRails")[0];
      const orlPoster = gpsFl.getPosterOpts();
      const orlSourceEl = findElements(orlSettled, (n) => n.props?.["data-tonight-location-source"])[0];
      const orlSourceText = Array.isArray(orlSourceEl?.props?.children)
        ? orlSourceEl.props.children.join("")
        : String(orlSourceEl?.props?.children || "");
      ok(orlRails && orlRails.props?.city === "Orlando"
        && Math.abs(orlRails.props?.center?.lat - ORLANDO.lat) < 0.01
        && Math.abs(orlRails.props?.center?.lng - ORLANDO.lng) < 0.01
        && orlPoster && Math.abs(orlPoster.center?.lat - ORLANDO.lat) < 0.01,
        `switching to Orlando after opt-in GPS clears override and requests Orlando city center (rails=${JSON.stringify(orlRails?.props?.center)})`);
      ok(orlSourceEl?.props?.["data-tonight-location-source"] === "url-city"
        && /city center/i.test(orlSourceText) && /Orlando/.test(orlSourceText),
        `switching to Orlando updates visible source copy to Orlando city center (got ${JSON.stringify(orlSourceText)})`);
    }
  }
  gpsFl.unmount();

  // Opt-in off-center Tampa GPS from /tonight?city=Orlando also retains (27.85,-82.50)
  // through replaceState("/tonight?city=Tampa"), and clicking Tampa pill resets to city center
  const gpsFromOrlando = mountNightOutPage({
    search: "city=Orlando",
    stored: null,
    geoPermission: "prompt",
    geoPosition: { latitude: 27.85, longitude: -82.5 },
  });
  gpsFromOrlando.render();
  await gpsFromOrlando.flush();
  const gpsOrlBefore = gpsFromOrlando.render();
  const gpsOrlBtn = findElements(gpsOrlBefore, (n) => n.type === "button" && n.props?.className?.includes("wf-tonight-switcher-gps"))[0];
  ok(!!gpsOrlBtn, "Orlando switcher renders Use my location button");
  if (gpsOrlBtn) {
    gpsOrlBtn.props.onClick();
    gpsFromOrlando.render();
    await gpsFromOrlando.flush();
    const gpsOrlSettled = gpsFromOrlando.render();
    const settledRails = findElements(gpsOrlSettled, (n) => n.type === "NightOutRails")[0];
    const settledUrl = gpsFromOrlando.getHistoryUrls().at(-1) || "";
    ok(settledUrl === "/tonight?city=Tampa"
      && settledRails && Math.abs(settledRails.props?.center?.lat - 27.85) < 0.001
      && Math.abs(settledRails.props?.center?.lng - (-82.5)) < 0.001,
      `opt-in off-center Tampa GPS from /tonight?city=Orlando retains (27.85,-82.50) with coordinate-free URL (url=${settledUrl}, center=${JSON.stringify(settledRails?.props?.center)})`);
    const tampaCityBtn = findElements(gpsOrlSettled, (n) => n.type === "button" && n.props?.["data-city-slug"] === "tampa")[0];
    if (tampaCityBtn) {
      tampaCityBtn.props.onClick();
      gpsFromOrlando.render();
      await gpsFromOrlando.flush();
      const tampaCenterTree = gpsFromOrlando.render();
      const tampaCenterRails = findElements(tampaCenterTree, (n) => n.type === "NightOutRails")[0];
      const tampaCenterSource = findElements(tampaCenterTree, (n) => n.props?.["data-tonight-location-source"])[0];
      ok(tampaCenterRails && Math.abs(tampaCenterRails.props?.center?.lat - TAMPA.lat) < 0.001
        && tampaCenterSource?.props?.["data-tonight-location-source"] === "url-city",
        `clicking Tampa city pill after GPS resets cleanly to downtown Tampa city center (got ${JSON.stringify(tampaCenterRails?.props?.center)})`);
    }
  }
  gpsFromOrlando.unmount();

  // Opt-in Use my location outside Florida (Boston) from /tonight?city=Orlando:
  // MUST stay out-of-coverage (NEVER fall through to conflicting Sarasota wf_center or Tampa IP)
  // and render exactly ONE out-of-coverage notice (never stacked duplicates).
  const gpsOutsideStored = mountNightOutPage({
    search: "city=Orlando",
    stored: { lat: SARASOTA.lat, lng: SARASOTA.lng, loc: "Sarasota, FL", ts: NOW - 60000 },
    geoPermission: "prompt",
    geoPosition: { latitude: 42.3601, longitude: -71.0589 },
  });
  gpsOutsideStored.render();
  await gpsOutsideStored.flush();
  const gpsOutBefore = gpsOutsideStored.render();
  const gpsOutBtn = findElements(gpsOutBefore, (n) => n.type === "button" && n.props?.className?.includes("wf-tonight-switcher-gps"))[0];
  ok(!!gpsOutBtn, "active city switcher renders opt-in Use my location button");
  if (gpsOutBtn) {
    gpsOutBtn.props.onClick();
    // Simulate Next.js re-rendering with updated empty searchParams after replaceState("/tonight")
    gpsOutsideStored.render();
    await gpsOutsideStored.flush();
    const gpsOutAfter = gpsOutsideStored.render();
    const gpsOutRails = findElements(gpsOutAfter, (n) => n.type === "NightOutRails")[0];
    const gpsOutNotices = findElements(gpsOutAfter, (n) => n.props?.["data-tonight-location-notice"] === "out-of-coverage");
    const chooserGpsStatus = gpsOutRails?.props?.emptyLocation?.props?.gpsStatus;
    ok(gpsOutRails && (!gpsOutRails.props?.center || !Number.isFinite(gpsOutRails.props.center.lat))
      && !/sarasota/i.test(gpsOutAfter.props?.titleTop || ""),
      `opt-in Boston GPS on /tonight?city=Orlando does NOT silently load Sarasota wf_center (got ${gpsOutAfter.props?.titleTop}, center=${JSON.stringify(gpsOutRails?.props?.center)})`);
    ok(gpsOutNotices.length === 1 && chooserGpsStatus !== "outside",
      `opt-in Boston GPS renders one out-of-coverage notice without duplicate chooser status (notices=${gpsOutNotices.length}, gpsStatus=${chooserGpsStatus})`);
  }
  gpsOutsideStored.unmount();

  let resolveOutsideIp;
  const gpsOutsideIp = mountNightOutPage({
    search: "city=Orlando",
    stored: null,
    geoPermission: "prompt",
    geoPosition: { latitude: 42.3601, longitude: -71.0589 },
    ipDeferred: { promise: new Promise((r) => { resolveOutsideIp = r; }) },
  });
  gpsOutsideIp.render();
  await gpsOutsideIp.flush();
  const gpsIpBefore = gpsOutsideIp.render();
  const gpsIpBtn = findElements(gpsIpBefore, (n) => n.type === "button" && n.props?.className?.includes("wf-tonight-switcher-gps"))[0];
  if (gpsIpBtn) {
    gpsIpBtn.props.onClick();
    gpsOutsideIp.render();
    if (resolveOutsideIp) resolveOutsideIp({ lat: TAMPA.lat, lng: TAMPA.lng, loc: "Tampa, FL", source: "ip" });
    await gpsOutsideIp.flush();
    const gpsIpAfter = gpsOutsideIp.render();
    const gpsIpRails = findElements(gpsIpAfter, (n) => n.type === "NightOutRails")[0];
    ok(gpsOutsideIp.getIpCalls() === 0
      && gpsIpRails && (!gpsIpRails.props?.center || !Number.isFinite(gpsIpRails.props.center.lat))
      && !/tampa/i.test(gpsIpAfter.props?.titleTop || ""),
      `opt-in Boston GPS on /tonight?city=Orlando with empty storage does NOT fall through to /api/geo Tampa (ipCalls=${gpsOutsideIp.getIpCalls()}, title=${gpsIpAfter.props?.titleTop})`);
  }
  gpsOutsideIp.unmount();
}

// 3d. Unknown city (?city=NotARealCity) -> NO raw echo, NO Tampa fetches, chooser offered
{
  const m = mountNightOutPage({
    search: "city=NotARealCity",
    stored: { lat: SARASOTA.lat, lng: SARASOTA.lng, loc: "Sarasota, FL", ts: NOW - 60000 },
  });
  const initialTree = m.render();
  await m.flush();
  const tree = m.render();
  const rails = findElements(tree, (n) => n.type === "NightOutRails")[0];
  const notices = findElements(tree, (n) => n.props?.["data-tonight-location-notice"] === "unknown-city");
  ok(!/NotARealCity/i.test(initialTree.props?.titleTop || "") && !/NotARealCity/i.test(tree.props?.titleTop || "")
    && !/NotARealCity/i.test(tree.props?.subtitle || "") && !/Tampa Bay/i.test(tree.props?.titleTop || ""),
    `unknown city never echoes NotARealCity or defaults to Tampa Bay (got ${initialTree.props?.titleTop} -> ${tree.props?.titleTop})`);
  // Positive control for the absence probe above
  ok(/NotARealCity/i.test("NotARealCity after dark") && /Tampa Bay/i.test("Tampa Bay after dark"),
    "positive control: unknown-city and Tampa Bay probes match known-bad titles");
  ok(rails && (!rails.props?.center || !Number.isFinite(rails.props.center.lat)),
    `unknown city passes NO coordinates to NightOutRails (got ${JSON.stringify(rails?.props?.center)})`);
  ok(m.getIpCalls() === 0, "unknown city makes 0 wasted /api/geo calls");
  ok(notices.length === 1 && rails?.props?.emptyLocation?.type === "IntentLocationChooser",
    "unknown city renders honest unknown-city notice + IntentLocationChooser");
  m.unmount();
}

// 3e. Slow already-granted GPS race: picker is immediately usable; user picks
// Sarasota before slow granted GPS resolves with Tampa -> Sarasota wins!
{
  let resolveGrantedGps;
  const geoDeferred = { promise: new Promise((r) => { resolveGrantedGps = r; }) };
  const m = mountNightOutPage({ search: "", stored: null, geoPermission: "granted", geoDeferred });
  m.render();
  await m.flush();
  const pickerTree = m.render();
  const railsBefore = findElements(pickerTree, (n) => n.type === "NightOutRails")[0];
  const chooser = railsBefore?.props?.emptyLocation;
  ok(typeof chooser?.props?.onSelectCity === "function" && chooser?.props?.locating === false,
    "NightOutIntentPage renders immediately usable chooser (locating=false) with onSelectCity even while already-granted GPS is pending");
  if (typeof chooser?.props?.onSelectCity === "function") {
    chooser.props.onSelectCity({ slug: "sarasota", name: "Sarasota", lat: SARASOTA.lat, lng: SARASOTA.lng });
    m.render();
    // Now slow already-granted GPS finally responds with Tampa!
    resolveGrantedGps({ latitude: TAMPA.lat, longitude: TAMPA.lng });
    await m.flush();
    const afterLateGps = m.render();
    const railsAfter = findElements(afterLateGps, (n) => n.type === "NightOutRails")[0];
    ok(afterLateGps.props?.titleTop?.includes("Sarasota")
      && railsAfter?.props?.city === "Sarasota"
      && Math.abs(railsAfter?.props?.center?.lat - SARASOTA.lat) < 0.01,
      "late already-granted Tampa GPS response is ignored after user selected Sarasota");
  }
  m.unmount();
}

// ── 4. NightOutRails fast-switch cancellation & late-response isolation ─────
{
  let cursor = 0, values = [], deps = [], effects = [], cleanups = [];
  const pending = [];
  const same = (a, b) => a && b && a.length === b.length && a.every((x, i) => Object.is(x, b[i]));
  const react = {
    createElement: (type, props, ...children) => ({ type, props: { ...(props || {}), children } }),
    Fragment: "Fragment",
    useState: (init) => {
      const i = cursor++;
      if (!(i in values)) values[i] = typeof init === "function" ? init() : init;
      return [values[i], (v) => { values[i] = typeof v === "function" ? v(values[i]) : v; }];
    },
    useRef: (init) => {
      const i = cursor++;
      if (!(i in values)) values[i] = { current: init };
      return values[i];
    },
    useMemo: (fn, d) => {
      const i = cursor++;
      if (!same(deps[i], d)) { values[i] = fn(); deps[i] = d; }
      return values[i];
    },
    useEffect: (fn, d) => {
      const i = cursor++;
      if (!same(deps[i], d)) {
        deps[i] = d;
        effects.push(() => { if (cleanups[i]) cleanups[i](); cleanups[i] = fn(); });
      }
    },
  };
  const railsMod = loadWithMocks("app/components/NightOutRails.js", {
    react,
    "../../lib/posterEvents.js": { selectPosterEvents: () => ({}) },
    "../../lib/nightOutIntent.js": { composeNightOutRails: () => ({ rails: [{ id: "cocktails", title: "Cocktails", places: [] }, { id: "night-tours", title: "Night Tours", places: [] }] }) },
    "../../lib/nightTourProducts.js": { nightTourCacheCovers: () => true, nightTourProducts: (items) => items || [] },
    "../../lib/posterJson.js": {
      fetchPosterJson: (url, opts) => new Promise((resolve, reject) => pending.push({ url, opts, resolve, reject })),
      fetchClassifiedPosterJson: (url, opts) => new Promise((resolve, reject) => pending.push({ url, opts, resolve, reject })),
    },
    "../../lib/railFailure.js": {
      emitRailDegraded: () => true,
      isRailCancelled: (e) => e?.kind === "cancelled",
      railDeveloperFailure: (r) => Object.assign(new Error(r), { kind: "developer" }),
    },
    "../../lib/curatorPicks.js": { useCuratedRows: (x) => x },
    "./kit.js": { directionsUrl: () => null, RailDevError: "RailDevError", RailMascotBusy: "RailMascotBusy" },
  }, { React: react });
  const NightOutRails = railsMod.default;
  const render = (props) => {
    cursor = 0;
    const tree = NightOutRails(props);
    const jobs = effects;
    effects = [];
    for (const run of jobs) run();
    return tree;
  };
  const flush = async () => { await new Promise((r) => setTimeout(r, 0)); };

  // Start on Orlando -> switch to Tampa -> switch to Sarasota before Orlando resolves!
  render({ active: true, center: { lat: ORLANDO.lat, lng: ORLANDO.lng }, city: "Orlando" });
  const orlandoMain = pending.find((r) => r.url.startsWith("/api/night-out?") && r.url.includes("28.54"));
  const orlandoTours = pending.find((r) => r.url.startsWith("/api/experiences?") && r.url.includes("28.54"));
  ok(!!orlandoMain?.opts?.signal && !!orlandoTours?.opts?.signal,
    "NightOutRails attaches AbortSignal to BOTH /api/night-out and /api/experiences");

  render({ active: true, center: { lat: TAMPA.lat, lng: TAMPA.lng }, city: "Tampa" });
  ok(orlandoMain?.opts?.signal?.aborted === true && orlandoTours?.opts?.signal?.aborted === true,
    "switching Orlando -> Tampa aborts BOTH in-flight Orlando /api/night-out and /api/experiences");

  render({ active: true, center: { lat: SARASOTA.lat, lng: SARASOTA.lng }, city: "Sarasota" });
  const sarasotaMain = pending.find((r) => r.url.startsWith("/api/night-out?") && r.url.includes("27.34"));
  const sarasotaTours = pending.find((r) => r.url.startsWith("/api/experiences?") && r.url.includes("27.34"));

  // Late Orlando responses arrive AFTER Sarasota is active (and resolve Sarasota!)
  orlandoMain.resolve({ rails: [{ id: "cocktails", title: "Cocktails", places: [{ id: "orlando-bar-bleed", name: "Orlando Bleed" }] }] });
  orlandoTours.resolve({ items: [{ code: "ORL-TOUR-BLEED", title: "Orlando Ghost Tour" }] });
  sarasotaMain.resolve({ rails: [{ id: "cocktails", title: "Cocktails", places: [{ id: "sarasota-bar-ok", name: "Sarasota Bar" }] }, { id: "night-tours", title: "Night Tours", places: [] }] });
  sarasotaTours.resolve({ items: [{ code: "SRQ-TOUR-OK", title: "Sarasota Kayak Night Tour" }] });
  await flush();
  const finalJson = JSON.stringify(render({ active: true, center: { lat: SARASOTA.lat, lng: SARASOTA.lng }, city: "Sarasota" }));
  ok(finalJson.includes("sarasota-bar-ok") && finalJson.includes("SRQ-TOUR-OK"),
    "Sarasota venues and cached tours render after Orlando -> Tampa -> Sarasota switch");
  ok(!finalJson.includes("orlando-bar-bleed") && !finalJson.includes("ORL-TOUR-BLEED"),
    "late Orlando /api/night-out and /api/experiences responses NEVER bleed into Sarasota");
  // Positive control for the absence probe above
  ok("orlando-bar-bleed ORL-TOUR-BLEED".includes("orlando-bar-bleed") && "orlando-bar-bleed ORL-TOUR-BLEED".includes("ORL-TOUR-BLEED"),
    "positive control: bleed-marker probe matches bleed strings");
}

// ── 5. posterEventsCore stale-response law (Orlando -> Sarasota) ────────────
{
  const coreMod = loadWithMocks("app/components/posterEventsCore.js", {
    react: {},
    "../../lib/clientJson.js": { fetchJsonWithDeadline: async () => ({ events: [] }) },
  });
  const orlKey = coreMod.posterEventsKey({ active: true, disabled: false, lat: ORLANDO.lat, lng: ORLANDO.lng, city: "Orlando", mode: "night-out" });
  const srqKey = coreMod.posterEventsKey({ active: true, disabled: false, lat: SARASOTA.lat, lng: SARASOTA.lng, city: "Sarasota", mode: "night-out" });
  const emptyKey = coreMod.posterEventsKey({ active: false, disabled: false, lat: null, lng: null, city: "", mode: "night-out" });
  ok(emptyKey === "", "posterEventsKey stays empty when unresolved");
  ok(coreMod.isSettledCurrent({ key: srqKey }, srqKey) === true && coreMod.isSettledCurrent({ key: orlKey }, srqKey) === false,
    "posterEventsCore rejects late Orlando events once Sarasota is active");
}

if (fail.length) {
  console.error(`test-tonight-location-consistency: FAIL (${pass} passed, ${fail.length} failed)`);
  for (const m of fail) console.error("  ✗ " + m);
  process.exit(1);
}
console.log(`test-tonight-location-consistency: OK — ${pass} behavioral assertions passed`);
