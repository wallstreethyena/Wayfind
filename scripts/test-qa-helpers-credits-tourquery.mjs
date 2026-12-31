// scripts/test-qa-helpers-credits-tourquery.mjs
// Scoped guard for the 12 zero-overlap helper/credit/attribution/tour-query files:
//   1. app/components/CreatorVideoPlayer.js
//   2. app/components/DaypartRail.js
//   3. app/components/PaidLanding.js
//   4. app/components/PhotoCredit.js
//   5. app/components/Stay22LinkSwap.js
//   6. app/preview/insider-tips/insiderTips.css
//   7. lib/adClickCookie.js
//   8. lib/creatorVideos.js
//   9. lib/experiencesServe.js
//  10. lib/landing.js
//  11. lib/links.js
//  12. lib/placeTourQuery.js
// Executes real components and pure functions (with healthy + failing/native controls).
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";

const ROOT = process.cwd();
let pass = 0;
function ok(cond, msg) {
  assert.equal(Boolean(cond), true, msg);
  pass += 1;
}

// 1. CreatorVideoPlayer.js — 9:16 portrait iframe bounded by 68dvh; YouTube stays 16:9 / 100%
const CreatorVideoPlayerMod = await loadComponent(path.join(ROOT, "app/components/CreatorVideoPlayer.js"), ROOT);
const CreatorVideoPlayer = CreatorVideoPlayerMod.default;
const ttHtml = renderToStaticMarkup(React.createElement(CreatorVideoPlayer, {
  platform: "tiktok",
  url: "https://www.tiktok.com/@wayfind/video/7400000000000000001",
  label: "Test reel",
}));
ok(ttHtml.includes("68dvh") && ttHtml.includes("326px"), "CreatorVideoPlayer bounds 9:16 portrait player to maxHeight 68dvh / min 326px width");
ok(ttHtml.includes("margin:0 auto") && ttHtml.includes("overflow:hidden"), "CreatorVideoPlayer centers and clips bounded portrait frame");
const ytHtml = renderToStaticMarkup(React.createElement(CreatorVideoPlayer, {
  platform: "youtube",
  url: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
  label: "Test video",
}));
ok(ytHtml.includes("aspect-ratio:16 / 9") && ytHtml.includes("width:100%"), "CreatorVideoPlayer keeps YouTube at full-width 16:9");

// 2. DaypartRail.js — hydration-gated inline origin href interpolation & honestCityLabel priority
const daypartSrc = readFileSync(path.join(ROOT, "app/components/DaypartRail.js"), "utf8");
ok(/const \[hydrated, setHydrated\] = useState\(false\);/.test(daypartSrc) && /useEffect\(\(\) => \{ setHydrated\(true\); \}, \[\]\);/.test(daypartSrc), "DaypartRail tracks post-hydration state to prevent React #418");
ok(/cityLabel: hydrated \? \(resolvedCityLabel \|\| cityLabel\) : cityLabel/.test(daypartSrc), "DaypartRail gates resolvedCityLabel on hydrated");
ok(/lat: \(hydrated && center && Number\.isFinite\(center\.lat\) \? center\.lat : lat\)/.test(daypartSrc), "DaypartRail gates center.lat on hydrated");
ok(/lng: \(hydrated && center && Number\.isFinite\(center\.lng\) \? center\.lng : lng\)/.test(daypartSrc), "DaypartRail gates center.lng on hydrated");
ok(/const resolvedCityLabel = honestCityLabel\(locName\)\s*\?\s*\(honestCityLabel\(locName\) \|\|/.test(daypartSrc), "DaypartRail prefers honestCityLabel(locName) over live.cityLabel");

// 3. PaidLanding.js — no stale dark photo-credit color override in drawerHeader
const paidSrc = readFileSync(path.join(ROOT, "app/components/PaidLanding.js"), "utf8");
ok(!/\.drawerHeader \[data-photo-credit\]/.test(paidSrc), "PaidLanding removes stale .drawerHeader [data-photo-credit] dark-color override");
ok(/\.drawerHeader \[data-place-detail-text\]\{padding:30px 48px 0\}/.test(paidSrc), "PaidLanding keeps drawerHeader place detail text padding intact");

// 4. PhotoCredit.js — license deduplication when author string already includes license
const PhotoCreditMod = await loadComponent(path.join(ROOT, "app/components/PhotoCredit.js"), ROOT);
const PhotoCredit = PhotoCreditMod.default;
const dupLicHtml = renderToStaticMarkup(React.createElement(PhotoCredit, {
  credit: { source: "wikimedia", name: "Jane Doe (CC BY-SA 4.0)", license: "CC BY-SA 4.0" },
  onPhoto: true,
}));
ok(dupLicHtml.includes("Jane Doe (CC BY-SA 4.0)") && !dupLicHtml.includes("· CC BY-SA 4.0"), "PhotoCredit omits duplicate license when author already contains it");
const distinctLicHtml = renderToStaticMarkup(React.createElement(PhotoCredit, {
  credit: { source: "wikimedia", name: "Jane Doe", license: "CC BY-SA 4.0" },
  onPhoto: true,
}));
ok(distinctLicHtml.includes("Jane Doe") && distinctLicHtml.includes("· CC BY-SA 4.0"), "PhotoCredit still appends license when author does not contain it");
const googleHtml = renderToStaticMarkup(React.createElement(PhotoCredit, {
  credit: { source: "google", name: "Alex Smith · Google Maps", mapsUri: "https://maps.google.com/?cid=1" },
  onPhoto: true,
}));
ok(googleHtml.includes("Alex Smith") && googleHtml.includes("Google Maps"), "PhotoCredit preserves Google Maps attribution format");

// 5. Stay22LinkSwap.js — native shell blocked inside inline bootstrap (Apple 5.1.2)
const stay22Src = readFileSync(path.join(ROOT, "app/components/Stay22LinkSwap.js"), "utf8");
ok(stay22Src.includes("window.Capacitor.isNativePlatform()") && stay22Src.includes("wayfindnative/"), "Stay22LinkSwap aborts inline loader inside Capacitor / WayfindNative shell");

// 6. insiderTips.css — mobile single-column grid uses minmax(0,1fr) and list items allow shrinking
const itCss = readFileSync(path.join(ROOT, "app/preview/insider-tips/insiderTips.css"), "utf8");
ok(/\.it-grid\{grid-template-columns:minmax\(0,1fr\);gap:16px\}/.test(itCss), "insiderTips.css uses minmax(0,1fr) for .it-grid on mobile");
ok(/\.it-xgrid\{grid-template-columns:minmax\(0,1fr\)\}/.test(itCss), "insiderTips.css uses minmax(0,1fr) for .it-xgrid on mobile");
ok(/\.it-xgrid>li\{min-width:0\}/.test(itCss), "insiderTips.css sets min-width:0 on .it-xgrid>li");

// 7. lib/adClickCookie.js — blocks cookie/ad-click sync inside native shell, works on web
const adClickMod = await loadComponent(path.join(ROOT, "lib/adClickCookie.js"), ROOT);
function makeFakeWin({ ua = "Mozilla/5.0 Safari/605.1.15", isNative = false, search = "?gclid=TEST123456" } = {}) {
  const cookies = [];
  const store = new Map();
  return {
    cookies,
    document: {
      get cookie() { return cookies.join("; "); },
      set cookie(v) { cookies.push(v); },
      referrer: "",
    },
    location: { href: `https://www.gowayfind.com/${search}`, search, pathname: "/", hostname: "www.gowayfind.com" },
    navigator: { userAgent: ua },
    Capacitor: isNative ? { isNativePlatform: () => true } : undefined,
    localStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) },
    sessionStorage: { getItem: (k) => store.get(k) ?? null, setItem: (k, v) => store.set(k, String(v)), removeItem: (k) => store.delete(k) },
  };
}
const capWin = makeFakeWin({ isNative: true });
ok(adClickMod.syncAdClickCookieFromWindow(capWin) === false && capWin.cookies.length === 0, "adClickCookie refuses to sync inside Capacitor native platform");
const uaWin = makeFakeWin({ ua: "Mozilla/5.0 iPhone WayfindNative/1.0" });
ok(adClickMod.syncAdClickCookieFromWindow(uaWin) === false && uaWin.cookies.length === 0, "adClickCookie refuses to sync inside WayfindNative UA");
const adClickSrc = readFileSync(path.join(ROOT, "lib/adClickCookie.js"), "utf8");
ok(/if \(isNativeShellWindow\(w\)\) return false;/.test(adClickSrc), "adClickCookie gates syncAdClickCookieFromWindow on isNativeShellWindow");

// 8. lib/creatorVideos.js — creatorStats().spots exposes placeId and address keys
const cvMod = await loadComponent(path.join(ROOT, "lib/creatorVideos.js"), ROOT);
const { creators } = cvMod.allCreators();
ok(creators.length > 0, "creatorVideos exposes at least one creator");
const stats = cvMod.creatorStats(creators[0].handle);
ok(stats.spots.length > 0 && "placeId" in stats.spots[0] && "address" in stats.spots[0], "creatorStats spots include placeId and address fields");
ok(cvMod.creatorStats("__nonexistent_creator__").count === 0, "creatorStats returns 0 for unknown handle");

// 9. lib/experiencesServe.js — filterCoreMarketExperiences drops out-of-radius & foreign itineraries
const expServeMod = await loadComponent(path.join(ROOT, "lib/experiencesServe.js"), ROOT);
const parrish = { lat: 27.586, lng: -82.426 };
const expRows = [
  { dest_id: "25738", product_code: "OK1", title: "Siesta Key Sunset Kayak Tour", product_url: "https://viator.com/siesta-kayak" },
  { dest_id: "666", product_code: "GOM1", title: "Clearwater Dolphin Cruise in the Gulf of Mexico", product_url: "https://viator.com/clearwater-gulf-of-mexico" },
  { dest_id: "666", product_code: "GOM2", title: "Sunset Sail on the Gulf of Mexico from St Pete", product_url: "https://viator.com/st-pete-gulf-of-mexico" },
  { dest_id: "666", product_code: "NYY1", title: "New York Yankees Spring Training Experience in Tampa", product_url: "https://viator.com/nyy-spring-training-tampa" },
  { dest_id: "663", product_code: "FAR1", title: "Kennedy Space Center Day Trip from Orlando", product_url: "https://viator.com/ksc" },
  { dest_id: "666", product_code: "FOR1", title: "Bahamas Cruise Day Excursion from Tampa", product_url: "https://viator.com/bahamas" },
  { dest_id: "666", product_code: "FOR2", title: "Mexico City Historic Walking Tour", product_url: "https://viator.com/mexico-city" },
  { dest_id: "666", product_code: "FOR3", title: "New York City Manhattan Food Tour", product_url: "https://viator.com/nyc-manhattan" },
  { dest_id: "999999", product_code: "UNK1", title: "Unknown Dest Tour", product_url: "https://viator.com/unk" },
];
const kept = expServeMod.filterCoreMarketExperiences(expRows, { loc: parrish, radiusMi: 60 });
ok(kept.some((r) => r.product_code === "OK1"), "filterCoreMarketExperiences keeps local Siesta Key row within 60 mi of Parrish");
ok(kept.some((r) => r.product_code === "GOM1"), "filterCoreMarketExperiences keeps Gulf of Mexico dolphin cruise (never drops bare 'mexico')");
ok(kept.some((r) => r.product_code === "GOM2"), "filterCoreMarketExperiences keeps Gulf of Mexico sunset sail from St Pete");
ok(kept.some((r) => r.product_code === "NYY1"), "filterCoreMarketExperiences keeps New York Yankees Spring Training Experience in Tampa");
ok(!kept.some((r) => r.product_code === "FOR1"), "filterCoreMarketExperiences drops explicitly foreign Bahamas itinerary");
ok(!kept.some((r) => r.product_code === "FOR2"), "filterCoreMarketExperiences drops explicitly foreign Mexico City itinerary");
ok(!kept.some((r) => r.product_code === "FOR3"), "filterCoreMarketExperiences drops explicitly foreign New York City / Manhattan itinerary");
ok(kept.some((r) => r.product_code === "UNK1"), "filterCoreMarketExperiences does not drop unknown dest_id rows");
const tampaKept = expServeMod.filterCoreMarketExperiences(expRows, { loc: { lat: 27.951, lng: -82.457 }, radiusMi: 60 });
ok(tampaKept.some((r) => r.product_code === "GOM1") && tampaKept.some((r) => r.product_code === "GOM2") && tampaKept.some((r) => r.product_code === "NYY1") && !tampaKept.some((r) => r.product_code === "FOR1"), "Tampa located read at 60 mi keeps Gulf of Mexico & Yankees rows while dropping Bahamas");
const farKept = expServeMod.filterCoreMarketExperiences(
  [{ dest_id: "666", product_code: "KW1", title: "Key West Day Trip from Tampa", product_url: "https://viator.com/key-west" }],
  { loc: { lat: 27.951, lng: -82.457 }, radiusMi: 50 }
);
ok(farKept.length === 0, "filterCoreMarketExperiences drops Key West day trip from Tampa at 50 mi");
ok(expServeMod.filterCoreMarketExperiences(expRows, { loc: null, radiusMi: 50 }).length === expRows.length, "filterCoreMarketExperiences is a no-op when loc is missing");

// 10. lib/landing.js — landingNearbyCityLinks scopes non-evergreen links to same state
const landingMod = await loadComponent(path.join(ROOT, "lib/landing.js"), ROOT);
const flLinks = landingMod.landingNearbyCityLinks("restaurants", "tampa", false);
ok(flLinks.length > 0 && flLinks.every((l) => landingMod.LANDING_CITIES[l.slug]?.state === "FL"), "landingNearbyCityLinks keeps FL pages strictly within FL");
ok(!flLinks.some((l) => l.slug === "honolulu" || l.slug === "tampa"), "landingNearbyCityLinks excludes HI cities and self on Tampa page");
const hiLinks = landingMod.landingNearbyCityLinks("restaurants", "honolulu", false);
ok(hiLinks.length > 0 && hiLinks.every((l) => landingMod.LANDING_CITIES[l.slug]?.state === "HI"), "landingNearbyCityLinks keeps HI pages strictly within HI");
ok(!hiLinks.some((l) => l.slug === "tampa" || l.slug === "honolulu"), "landingNearbyCityLinks excludes FL cities and self on Honolulu page");

// 11. lib/links.js — openExternal skips anchor fallback when native WKWebView returns null
const linksMod = await loadComponent(path.join(ROOT, "lib/links.js"), ROOT);
const origWindow = globalThis.window;
const origNavDesc = Object.getOwnPropertyDescriptor(globalThis, "navigator");
const origDocument = globalThis.document;
let anchorClicks = 0;
try {
  globalThis.window = { open: () => null, Capacitor: { isNativePlatform: () => true } };
  Object.defineProperty(globalThis, "navigator", { value: { userAgent: "WayfindNative/1.0" }, configurable: true });
  globalThis.document = {
    body: { appendChild: () => {}, removeChild: () => {} },
    createElement: () => ({ setAttribute: () => {}, click: () => { anchorClicks += 1; }, remove: () => {}, style: {} }),
  };
  const nativeOpened = linksMod.openExternal("https://www.gowayfind.com/go/test");
  ok(nativeOpened === true && anchorClicks === 0, "openExternal skips anchor fallback inside native shell when window.open returns null");

  globalThis.window = { open: () => null };
  Object.defineProperty(globalThis, "navigator", { value: { userAgent: "Mozilla/5.0 Safari" }, configurable: true });
  const webOpened = linksMod.openExternal("https://www.gowayfind.com/go/test");
  ok(webOpened === true && anchorClicks === 1, "openExternal still runs anchor fallback on web when popup is blocked");
} finally {
  if (origWindow === undefined) delete globalThis.window; else globalThis.window = origWindow;
  if (origNavDesc) Object.defineProperty(globalThis, "navigator", origNavDesc);
  if (origDocument === undefined) delete globalThis.document; else globalThis.document = origDocument;
}

// 12. lib/placeTourQuery.js — cityFromAddress & buildPlaceTourQuery fail-safe behavior
const ptq = await loadComponent(path.join(ROOT, "lib/placeTourQuery.js"), ROOT);
ok(ptq.cityFromAddress("123 Main St, Boca Raton, FL 33432, USA") === "Boca Raton", "cityFromAddress parses full US address with country suffix");
ok(ptq.cityFromAddress("Pier 60, Clearwater") === "Clearwater", "cityFromAddress parses stateless venue address");
ok(ptq.cityFromAddress("Main St, FL") === "", "cityFromAddress rejects street token before state slot");
ok(ptq.cityFromAddress("PO Box 12, Ste 4, Delray Beach") === "Delray Beach", "cityFromAddress skips unit/PO box tokens");
ok(ptq.cityFromAddress("123 Main St, Suite 200") === "", "cityFromAddress rejects trailing unit token");
const bocaFromParrish = ptq.buildPlaceTourQuery(
  { name: "Morikami Museum", address: "4000 Morikami Park Rd, Delray Beach, FL 33446", lat: 26.467, lng: -80.148 },
  {
    locName: "Parrish, FL",
    center: { lat: 27.586, lng: -82.426 },
    resolveMetro: (s) => (/delray/i.test(s) ? "palmbeach" : /parrish/i.test(s) ? "sarasota" : null),
    cultureTitles: { palmbeach: "Palm Beach", sarasota: "Sarasota" },
  }
);
ok(bocaFromParrish.placeCity === "Delray Beach" && !bocaFromParrish.q.includes("Parrish") && bocaFromParrish.region === "Delray Beach,Palm Beach", "buildPlaceTourQuery uses venue city/metro, never distant visitor city");
const noCityUnknownCoords = ptq.buildPlaceTourQuery(
  { name: "Mystery Spot" },
  { locName: "Parrish, FL", center: { lat: 27.586, lng: -82.426 } }
);
ok(noCityUnknownCoords.placeCity === "" && noCityUnknownCoords.q === "Mystery Spot" && noCityUnknownCoords.region === "", "buildPlaceTourQuery fails safe when place city and coords are unknown");
const noCityFarPlace = ptq.buildPlaceTourQuery(
  { name: "Far Spot", lat: 28.538, lng: -81.379 },
  { locName: "Parrish, FL", center: { lat: 27.586, lng: -82.426 }, maxFallbackMi: 40 }
);
ok(noCityFarPlace.placeCity === "" && noCityFarPlace.region === "", "buildPlaceTourQuery refuses visitor city fallback beyond maxFallbackMi");
const noCityNearPlace = ptq.buildPlaceTourQuery(
  { name: "Local Spot", lat: 27.59, lng: -82.43 },
  { locName: "Parrish, FL", center: { lat: 27.586, lng: -82.426 }, maxFallbackMi: 40 }
);
ok(noCityNearPlace.placeCity === "Parrish" && noCityNearPlace.q === "Local Spot Parrish", "buildPlaceTourQuery allows visitor city fallback within maxFallbackMi");
const streetPoison = ptq.buildPlaceTourQuery(
  { name: "Bay Bistro", address: "500 Orlando Blvd, Sarasota, FL 34236" },
  {
    resolveMetro: (s) => (/orlando/i.test(s) ? "orlando" : /sarasota/i.test(s) ? "sarasota" : null),
    cultureTitles: { orlando: "Orlando", sarasota: "Sarasota" },
  }
);
ok(streetPoison.placeCity === "Sarasota" && streetPoison.region === "Sarasota", "buildPlaceTourQuery never lets street name 'Orlando Blvd' poison resolveMetro and dedupes region");

console.log(`test-qa-helpers-credits-tourquery: OK — ${pass} assertions (12/12 files covered by real calls & contracts)`);
