#!/usr/bin/env node
// scripts/check-photo-surface-registry.mjs — a place-photo-rendering file
// cannot go missing from lib/photoSurfaces.js the way app/api/theme-parks did.
//
// THE INCIDENT THIS CLOSES (2026-09-17). A one-off audit script crawled only
// /api/rails (22 LANDING_CITIES x 4 dayparts) to find and repair places with
// no photo. app/api/theme-parks — "Florida's Biggest Parks", EPCOT included —
// was never in that crawl, so it sat blank the whole time. The audit was not
// wrong about what it checked; it was blind to a surface nobody told it about.
//
// This guard makes that structurally impossible to repeat: it DETECTS, from
// source, every file under app/ that can put a place's photo on screen (the
// same three signals lib/photoSurfaces.js's own header documents — an
// `/api/photo` URL, an `IconicPlaceCard`/`RailCard` import or JSX tag, or a
// `photoRef`/`photo_ref` field reaching an `<img>`/`<Image>`/`src={...}`), then
// requires every one of them to be named in some PHOTO_SURFACES[].components,
// or in this file's own EXEMPT list with a written reason. A new rail
// component, a new city landing page, a new place card anywhere — the day it
// ships without a registry entry, this guard is red.
//
// STRUCTURAL, NOT BEHAVIORAL: pure source-text detection, no import, no
// network, no Next.js runtime. Hermetic by construction.
import { readFileSync, readdirSync, statSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PHOTO_SURFACES, NON_PHOTO_IMAGE_FILES, extractPlaces, extractPlacesFromHtml, photoRequestFor } from "../lib/photoSurfaces.js";
import { imageSignals } from "./lib/photoInventoryAudit.mjs";
import { MENU_PARTNER_OFFERS, HOTLINK_REFUSED_IMAGE_HOSTS } from "../lib/menuPartnerOffers.js";
import { INTENT_PARTNER_PICKS, INTENT_PARTNER_RAILS, intentPartnerPicks, intentPartnerPick } from "../lib/intentPartnerPicks.js";
import { isHotlinkRefusedImage } from "../lib/imageHostPolicy.js";

const REPO = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const APP_DIR = path.join(REPO, "app");

let pass = 0;
const failures = [];
const ok = (c, m) => { if (c) pass++; else failures.push(m); };

// ── detection (see lib/photoSurfaces.js's header for the same three signals) ─
const HAS_JSXISH_RX = /<[A-Za-z][\w.]*[\s/>]/;
const IMAGE_RESPONSE_RX = /\bImageResponse\b/;
const API_PHOTO_RX = /\/api\/photo(?:[?"'`)]|$)/;
const PHOTOREF_FIELD_RX = /\bphotoRef\b|\bphoto_ref\b/;
const IMG_SRC_CONTEXT_RX = /src=\{|<img\b|<Image\b/;
const ICONIC_IMPORT_RX = /from\s+["'][^"']*IconicPlaceCard(?:\.js)?["']/;
const ICONIC_JSX_RX = /<IconicPlaceCard\b/;
const RAILCARD_IMPORT_RX = /from\s+["'][^"']*\/RailCard(?:\.js)?["']/;
const RAILCARD_JSX_RX = /<RailCard\b/;
const CARDIMAGESRC_RX = /\bcardImageSrc\s*\(/;

/** @returns {string[]} the matched signal names, or [] when this file is not a photo-rendering candidate */
function detect(src) {
  const hasJsxish = HAS_JSXISH_RX.test(src) || IMAGE_RESPONSE_RX.test(src);
  if (!hasJsxish) return []; // a route/lib file with no JSX at all never paints a photo
  const hits = [];
  if (ICONIC_IMPORT_RX.test(src) || ICONIC_JSX_RX.test(src)) hits.push("IconicPlaceCard");
  if (RAILCARD_IMPORT_RX.test(src) || RAILCARD_JSX_RX.test(src)) hits.push("RailCard");
  if (API_PHOTO_RX.test(src)) hits.push("/api/photo");
  if (PHOTOREF_FIELD_RX.test(src) && IMG_SRC_CONTEXT_RX.test(src)) hits.push("photoRef-in-img");
  if (CARDIMAGESRC_RX.test(src)) hits.push("cardImageSrc");
  return hits;
}

function walk(dir, out) {
  for (const name of readdirSync(dir)) {
    const p = path.join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) { if (name !== "node_modules") walk(p, out); }
    else if (/\.(js|jsx)$/.test(name)) out.push(p);
  }
  return out;
}

// ── EXEMPT: a detected file that is NOT actually a card renderer. Every entry
// argues for itself in one line — the same discipline
// scripts/check-guard-hermeticity.mjs's EXEMPT list documents. ──────────────
const EXEMPT = {
  "app/components/GrandOpeningRails.js":
    "Grand Openings poster drop: a static curated list (lib/grandOpeningsData.js). A hosted credited file is painted through the image optimizer at card width. A matched inventory place with no hosted file uses that place's own /api/photo src, the same ladder other place cards use (vault, stored Google photo, then a live Google photo of that place). RailCard's onError falls back to the chalkboard tile, so a blank box cannot render. scripts/test-grand-openings.mjs locks the photo rule.",
  "app/api/live-poster/route.js":
    "live event poster image engine: it fetches an EVENT's own artwork server-side so lib/posterImageFit.js can inspect the pixels and crop them to the 9:16 tile. It names /api/photo only because a Wayfind CURATED event stores a relative image URL of that shape, which this route must resolve against its own origin before fetching. It renders no card and paints no place photo; the tile it feeds is a synthetic rail tile whose art is the event's image, not a place-photo surface.",
  "app/api/image-score/route.js":
    "internal vision-scoring backend: it fetches its OWN /api/photo?ref= server-side to hand a candidate photo's bytes to a vision model and grade them — it never renders a card or serves a response a browser paints. The surface it scores (the card that eventually shows the winning photo) is covered by that card's own registry entry.",
};

// (2026-10-08) EXEMPT entry below: PhotoCredit.js is detected only because its header comment names
// /api/photo?fmt=json; the component paints a text credit pill, never a photo.
EXEMPT["app/components/PhotoCredit.js"] =
  "credit pill only: renders the 'Photo: <author> · Google Maps' / licence line for a photo that ANOTHER component (Detail sheet, lightbox, EventHeroBg) already paints. It contains no <img>, no background-image and no place-photo URL; it is detected only because its header comment names /api/photo?fmt=json. The surfaces that paint the photo are registered in lib/photoSurfaces.js.";

// (2026-10-28) Seasonal Movies rail: a movie is not a place. It paints owned poster art from
// self-hosted official posters in /movies/ (registry `art.src`) or the designed placeholder tile, with place={null}.
EXEMPT["app/components/SeasonalMoviesRail.js"] =
  "movie cards, not place cards: it reuses RailCard only for the standard rail card look and passes place={null}, so there is no place id and no Google place photo to source. The image is a self-hosted official poster under /movies/ (registry art.src, downloaded once, no /api/photo) or the designed placeholder tile (EventPlaceholderTile); it never passes photoFallback or a /api/photo URL.";

// (2026-11-12) Reserve a table preview page: a fixture, not a surface visitors see.
EXEMPT["app/components/BuzzingNowRail.js"] =
  "Florida buzzing rail: it reuses RailCard and passes a photo URL the cron already stored. It never calls /api/photo, never passes photoFallback, and never spends a Google photo. The page stays hidden until WAYFIND_GROK_BUZZ_ENABLED is exactly 1, and a card without a stored photo is dropped before it can render.";

EXEMPT["app/components/BuzzingNearYou.js"] =
  "Town buzzing shelf: it reuses RailCard and passes a photo URL the buzz cache already stored. It never calls /api/photo, never passes photoFallback, and never spends a Google photo. The shelf stays hidden until WAYFIND_GROK_BUZZ_ENABLED is exactly 1 and at least 3 same town matches remain, and a card without a stored photo is dropped before it can render.";

EXEMPT["app/reserve/test/TestCard.js"] =
  "preview-only test page (404 in production, noindex, not in the sitemap) for the Reserve a table booking flow. It renders the real IconicPlaceCard for ONE hardcoded fixture place (wf-test-kitchen) whose photo is a bundled repo image (/cards/where-to-eat.jpg) with photoNoSpend:true, so it never requests /api/photo, never spends a Google photo call and has no place photo that can be missing.";

// The fixture exemption's claim is enforced: no photo ref, no /api/photo, a local /cards/ image and photoNoSpend.
{
  const tc = readFileSync(path.join(REPO, "app/reserve/test/TestCard.js"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
  ok(/photoNoSpend:\s*true/.test(tc) && /photo:\s*"\/cards\/[^"]+"/.test(tc) && /photoRef:\s*null/.test(tc) && !/\/api\/photo|googleusercontent|places\.googleapis/.test(tc), "app/reserve/test/TestCard.js is EXEMPT as a bundled-photo fixture but now has a photo ref, an /api/photo or Google URL, or lost photoNoSpend/local photo: register it in a PHOTO_SURFACES entry instead");
}


// The exemption's own claim is enforced, not trusted: PhotoCredit.js must paint no image.
{
  const pc = readFileSync(path.join(REPO, "app/components/PhotoCredit.js"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
  ok(!/<img\b|<Image\b|backgroundImage|url\(|\/api\/photo/.test(pc), "app/components/PhotoCredit.js is EXEMPT as a credit-only component but now paints or references a photo (<img>/backgroundImage/url()//api/photo) — register it in a PHOTO_SURFACES entry instead");
}

// The movies exemption's claim is enforced too: no place-photo plumbing may appear in that component.
{
  const mv = readFileSync(path.join(REPO, "app/components/SeasonalMoviesRail.js"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
  ok(!/\/api\/photo|photoFallback|ownedPlacePhotoSrc|googleusercontent|places\.googleapis/.test(mv) && /place=\{null\}/.test(mv), "app/components/SeasonalMoviesRail.js is EXEMPT as a movie (non place) renderer but now references place-photo plumbing or no longer passes place={null}; register it in a PHOTO_SURFACES entry instead");
}
{
  const buzz = readFileSync(path.join(REPO, "app/components/BuzzingNowRail.js"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
  ok(!/\/api\/photo|photoFallback|ownedPlacePhotoSrc|googleusercontent|places\.googleapis/.test(buzz), "app/components/BuzzingNowRail.js is EXEMPT because it only paints a stored photo URL, but it now requests a live place photo — register it in PHOTO_SURFACES instead");
  const near = readFileSync(path.join(REPO, "app/components/BuzzingNearYou.js"), "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
  ok(!/\/api\/photo|photoFallback|ownedPlacePhotoSrc|googleusercontent|places\.googleapis/.test(near), "app/components/BuzzingNearYou.js is EXEMPT because it only paints a stored photo URL, but it now requests a live place photo — register it in PHOTO_SURFACES instead");
}

const candidates = [];
for (const abs of walk(APP_DIR, [])) {
  const rel = path.relative(REPO, abs).replace(/\\/g, "/");
  const src = readFileSync(abs, "utf8");
  const hits = detect(src);
  if (hits.length) candidates.push({ rel, hits });
}

ok(candidates.length >= 40, `detection found only ${candidates.length} candidate photo-rendering files under app/ — this guard has lost its subject (expected >= 40; lib/photoSurfaces.js's header lists ~55 as of 2026-09-17)`);

const registered = new Set();
for (const surface of PHOTO_SURFACES) {
  for (const c of surface.components || []) registered.add(c);
}

for (const { rel, hits } of candidates) {
  if (registered.has(rel)) { pass++; continue; }
  if (EXEMPT[rel]) { pass++; continue; }
  failures.push(`${rel}: detected as a place-photo renderer (${hits.join(", ")}) but is not listed in any PHOTO_SURFACES[].components in lib/photoSurfaces.js, and is not in this guard's EXEMPT list. Add it to the surface it belongs to, or add a reasoned EXEMPT entry.`);
}

// ── IMPORT-BASED DETECTION (2026-10-14) ────────────────────────────────────
// The literal-only detector above missed app/components/sheets/Detail.js: its
// 'More like' / 'Worth comparing nearby' / 'Where to go next' rows paint photos
// through railPhotoSrc (lib/cardPhotoRequest.js) -> FallbackImg -> CardPhoto and
// never spell "/api/photo", so blank rows there were invisible to this guard.
// So ALSO: any file under app/ or lib/ that imports/uses CardPhoto, cardPhotoRequest,
// railPhotoSrc, FallbackImg, SafeImg or renders a literal <img> must be registered,
// or documented in lib/photoSurfaces.js NON_PHOTO_IMAGE_FILES with a reason.
// (The modules that DEFINE the helpers are not renderers.)
const IMAGE_DEFINERS = new Set(["lib/cardPhotoRequest.js", "lib/imageState.js", "lib/photoSurfaces.js"]); // + the registry itself (its component paths are strings, not renderers)
const registeredAll = new Set(registered);
const importCandidates = [];
{
  const libFiles = walk(path.join(REPO, "lib"), []);
  for (const abs of [...walk(APP_DIR, []), ...libFiles]) {
    const rel = path.relative(REPO, abs).replace(/\\/g, "/");
    if (IMAGE_DEFINERS.has(rel)) continue;
    const sig = imageSignals(readFileSync(abs, "utf8"));
    if (sig.length) importCandidates.push({ rel, sig });
  }
  ok(importCandidates.length >= 35, `import-based detection found only ${importCandidates.length} image-rendering files under app/ + lib/ (expected >= 35) — this guard has lost its subject`);
  for (const { rel, sig } of importCandidates) {
    if (registeredAll.has(rel) || EXEMPT[rel]) { pass++; continue; }
    if (NON_PHOTO_IMAGE_FILES[rel]) {
      // The documented reason is enforced: non-photo art never adopts a photo helper.
      ok(sig.every((n) => n === "<img"), `${rel} is documented as non-photo art in NON_PHOTO_IMAGE_FILES but now uses ${sig.join(", ")} — register it in a PHOTO_SURFACES entry instead`);
      continue;
    }
    failures.push(`${rel}: renders images (${sig.join(", ")}) but is in no PHOTO_SURFACES[].components, no EXEMPT entry here and no NON_PHOTO_IMAGE_FILES reason in lib/photoSurfaces.js. A surface the registry cannot see is a surface blank photos hide on (the Detail.js 'More like' rows).`);
  }
  const seen = new Set(importCandidates.map((c) => c.rel));
  for (const [rel, why] of Object.entries(NON_PHOTO_IMAGE_FILES)) {
    ok(seen.has(rel), `NON_PHOTO_IMAGE_FILES names ${rel}, which no longer renders an image — remove the stale entry`);
    ok(typeof why === "string" && why.length > 30, `NON_PHOTO_IMAGE_FILES["${rel}"] needs a real one-line reason`);
    ok(!registeredAll.has(rel), `${rel} is both registered as a photo surface and listed as non-photo art — pick one`);
  }
  // positive controls: the import signals fire on the exact shapes that hid Detail.js, and on nothing else.
  const has = (src, n) => imageSignals(src).includes(n);
  ok(has('import { railPhotoSrc } from "../../../lib/cardPhotoRequest.js"; const s = railPhotoSrc(p);', "railPhotoSrc"), "control: railPhotoSrc usage is detected");
  ok(has('import CardPhoto from "./CardPhoto.js"; <CardPhoto src={x} />', "CardPhoto"), "control: a CardPhoto import is detected");
  ok(has("<FallbackImg src={x} />", "FallbackImg"), "control: FallbackImg usage is detected");
  ok(has('import SafeImg from "./SafeImg"; <SafeImg src={x} />', "SafeImg"), "control: SafeImg usage is detected");
  ok(imageSignals("// railPhotoSrc FallbackImg <img src=x>\nexport const n = 1;").length === 0, "control: comments alone never flag a file (negative control)");
  const detail = importCandidates.find((c) => c.rel === "app/components/sheets/Detail.js");
  ok(detail && detail.sig.includes("railPhotoSrc") && detail.sig.includes("FallbackImg"), "precondition: Detail.js is detected by import (railPhotoSrc + FallbackImg), not by an /api/photo literal");
  ok(registeredAll.has("app/components/sheets/Detail.js"), "app/components/sheets/Detail.js ('More like' / 'Worth comparing nearby' / 'Where to go next' rows) must be in a PHOTO_SURFACES entry");
}

// ── positive control: every registered file must actually exist ───────────
for (const surface of PHOTO_SURFACES) {
  for (const c of surface.components || []) {
    if (!/\.(js|jsx)$/.test(c)) continue; // components list may also carry API route.js files, same check applies
    const abs = path.join(REPO, c);
    let exists = false;
    try { exists = statSync(abs).isFile(); } catch { exists = false; }
    ok(exists, `lib/photoSurfaces.js surface "${surface.id}" lists component "${c}", which does not exist on disk — a stale or typo'd path registers nothing.`);
  }
}

// ── EXEMPT entries must still name a real, currently-detected file ─────────
const candidateRels = new Set(candidates.map((c) => c.rel));
for (const rel of Object.keys(EXEMPT)) {
  ok(candidateRels.has(rel), `EXEMPT names ${rel}, which the detector no longer flags as a photo-rendering candidate — remove the stale exemption (or the detector regressed).`);
}

// ── NEGATIVE CONTROL — a red-proof that this guard can fail ────────────────
// A synthetic component string using /api/photo, run through the SAME
// detect() this guard applies to real files, checked against a registry that
// does not name it. This must fail, or the guard is not actually checking
// anything.
{
  const SYNTHETIC_UNREGISTERED = `
    "use client";
    export default function SyntheticSurface({ place }) {
      return <img src={"/api/photo?ref=" + encodeURIComponent(place.photoRef) + "&w=640"} alt="" />;
    }
  `;
  const hits = detect(SYNTHETIC_UNREGISTERED);
  ok(hits.length > 0, "red-proof self-test: detect() must flag a synthetic component that builds an /api/photo URL from photoRef in an <img src> — got zero signals, the detector itself is broken");
  const wouldBeCaught = hits.length > 0 && !registered.has("app/components/__synthetic-unregistered-probe.js") && !EXEMPT["app/components/__synthetic-unregistered-probe.js"];
  ok(wouldBeCaught, "red-proof self-test: a detected-but-unregistered synthetic component must be reported as a violation by this guard's own logic — the negative control did not fail as designed");
}

// ── RED-PROOF — removing theme parks from the registry must fail the guard
// (this is the exact EPCOT hole this guard exists to close) ────────────────
{
  const withoutThemeParks = PHOTO_SURFACES.filter((s) => s.id !== "theme-parks");
  const stillRegistered = new Set();
  for (const surface of withoutThemeParks) for (const c of surface.components || []) stillRegistered.add(c);
  const themeParkFile = "app/components/ThemeParkRail.js";
  ok(candidateRels.has(themeParkFile), `red-proof precondition failed: ${themeParkFile} is no longer detected as a photo-rendering file — this guard's red-proof has lost its subject`);
  ok(!stillRegistered.has(themeParkFile) && !EXEMPT[themeParkFile],
    `red-proof failed: removing the "theme-parks" surface from PHOTO_SURFACES must leave ${themeParkFile} unregistered and unexempt (reproducing the EPCOT hole) — it is somehow still covered by another surface, which means this red-proof cannot prove the guard bites`);
}

// ── RED-PROOF — curated event heroes are real venue-photo surfaces too.
// Removing this detail route must reopen the exact registry hole that this
// release exposed; the route must not be hidden behind a renderer exemption.
{
  const eventDetail = "app/florida-events/[slug]/page.js";
  const surface = PHOTO_SURFACES.find((s) => s.id === "event-detail-pages");
  ok(candidateRels.has(eventDetail), `red-proof precondition failed: ${eventDetail} no longer triggers the photo renderer detector`);
  ok(surface?.components.includes(eventDetail) && !EXEMPT[eventDetail],
    "curated event detail belongs to the event-detail-pages photo surface, never a renderer exemption");
  const withoutEventDetail = new Set(PHOTO_SURFACES.flatMap((s) => (s.components || []).filter((c) => c !== eventDetail)));
  ok(!withoutEventDetail.has(eventDetail) && !EXEMPT[eventDetail],
    "red-proof: removing the curated event detail registration leaves a detected, unregistered, unexempt venue-photo renderer");
}

// The assistant guide card is a real photo surface, not a brand-only exception.
// It uses rights-reviewed editorial assets and has no place-photo crawl endpoint.
{
  const renderer = "lib/connectorGuideCardHtml.js";
  const surface = PHOTO_SURFACES.find((s) => s.id === "connector-guide-cards");
  ok(importCandidates.some((c) => c.rel === renderer && c.sig.includes("<img")), "red-proof precondition: connector cards are detected as a real image renderer");
  ok(surface?.components.includes(renderer) && surface.perCity === false && surface.endpoints.length === 0 && !surface.static && !EXEMPT[renderer] && !NON_PHOTO_IMAGE_FILES[renderer], "connector cards are registered separately with no place-photo crawl, never exempt");
  const without = new Set(PHOTO_SURFACES.filter((s)=>s.id!=="connector-guide-cards").flatMap(s=>s.components || []));
  ok(!without.has(renderer), "red-proof: deleting the connector photo surface leaves its renderer unregistered");
}

// ── EXTRACTION HONESTY (2026-09-17, production-measured) ──────────────────
// A rail SECTION HEADER is not a place card, and an RSC-escaped URL must not
// leak "\u0026w=640" into a place id. Both produced false "unsourceable"
// cards in the first live runs (1,590 headers; 35 on /florida-events).
{
  const REAL = "places/ChIJRegistryFixture01/photos/AAA";
  const json = { places: { birthday: [{ id: "upscale", name: "Upscale Birthday Dinner", places: [
    { placeId: "ChIJRegistryFixture01", name: "Real Place", photoRef: REAL },
    { id: "ChIJRegistryFixture02", name: "Id-only Place" },
    { id: "evt-1", title: "An event card", image: "https://cdn.example/event.jpg" },
  ] }] } };
  const got = extractPlaces(json);
  ok(!got.some((p) => p.placeId === "upscale"), "extraction: a section header ({id:'upscale', name, places}) is never counted as a place card");
  ok(got.some((p) => p.placeId === "ChIJRegistryFixture01" && p.photoRef === REAL), "extraction: a real place with a photoRef is kept (positive control)");
  ok(got.some((p) => p.placeId === "ChIJRegistryFixture02"), "extraction: a named object with a real Google place id is kept even without a photo field");
  ok(got.some((p) => p.photo === "https://cdn.example/event.jpg"), "extraction: a named card with its own image URL is kept as a direct-image card");
  ok(got.every((p) => photoRequestFor(p, 640)), "extraction: every extracted card has a photo request (nothing false-unsourceable)");
  const html = 'a "/api/photo?place=ChIJdd8VlMN-54gRoaU0d_zYhfk\\u0026w=640" b /api/photo?ref=places%2FChIJRegistryFixture01%2Fphotos%2FAAA\\u0026w=640';
  const fromHtml = extractPlacesFromHtml(html);
  ok(fromHtml.length === 2 && fromHtml.every((p) => photoRequestFor(p, 640)), `extraction: RSC-escaped URLs yield clean ids with a photo request (got ${JSON.stringify(fromHtml)})`);
  ok(fromHtml.some((p) => p.placeId === "ChIJdd8VlMN-54gRoaU0d_zYhfk"), "extraction: the escaped tail is not part of the place id");
  // red-proofs: the old heuristics, re-implemented inline, fail the same fixtures
  const oldLooksLikePlace = (n) => !!(n && typeof n === "object" && !Array.isArray(n) && (n.placeId || n.place_id || n.id) && String(n.placeId || n.place_id || n.id).length >= 6 && (n.name || n.title));
  ok(oldLooksLikePlace({ id: "upscale", name: "Upscale Birthday Dinner" }), "red-proof: the old heuristic DID treat the header as a place, so the check above is load-bearing");
  const OLD_RX = /\/api\/photo\?(?:[^"'&\s]*&)*(ref|place)=([^"'&\s)]+)/g;
  const oldIds = [...html.matchAll(OLD_RX)].map((m) => m[2]);
  ok(oldIds.some((v) => v.includes("\\u0026")), "red-proof: the old regex DID capture the escaped tail, so the regex fix is load-bearing");
}

// ── NO BROKEN PARTNER IMAGES (2026-09-17) ─────────────────────────────────
{
  const refused = new Set(HOTLINK_REFUSED_IMAGE_HOSTS);
  const bad = MENU_PARTNER_OFFERS.filter((o) => { try { return refused.has(new URL(o.image).hostname); } catch { return false; } });
  ok(bad.length === 0, `partner offers: no placed offer uses an image host that refuses a gowayfind.com referer (found ${bad.map((o) => o.offerId).join(", ")})`);
  const heavy = MENU_PARTNER_OFFERS.filter((o) => /\/(\d{4,})px-/.test(String(o.image)) && Number(String(o.image).match(/\/(\d{4,})px-/)[1]) > 1600);
  ok(heavy.length === 0, `partner offers: no Commons rendition wider than 1600px is served to a card (found ${heavy.map((o) => o.offerId).join(", ")})`);
  ok(!refused.has("upload.wikimedia.org") && refused.size > 0, "partner offers: the refused-host list is non-empty and never names a host cards legitimately use (control)");
  // Intent picks: the ACCESSORS never hand a card a refused-host image, while the data keeps them.
  const cityOf = { "st-augustine": "St. Augustine", "key-west": "Key West", tampa: "Tampa", orlando: "Orlando", clearwater: "Clearwater" };
  let served = 0, refusedInData = 0;
  for (const [cityKey, byIntent] of Object.entries({ ...INTENT_PARTNER_PICKS, ...INTENT_PARTNER_RAILS })) {
    for (const intent of Object.keys(byIntent || {})) {
      const city = cityOf[cityKey] || cityKey.replace(/-/g, " ");
      for (const p of intentPartnerPicks(city, intent)) { served++; ok(!isHotlinkRefusedImage(p.image), `intent picks: ${cityKey}/${intent} never serves a refused-host image (${p.offerId})`); }
      const one = intentPartnerPick(city, intent);
      ok(!one || !isHotlinkRefusedImage(one.image), `intent pick: ${cityKey}/${intent} featured pick never has a refused-host image`);
    }
  }
  for (const byIntent of Object.values(INTENT_PARTNER_PICKS)) for (const p of Object.values(byIntent || {})) if (p && isHotlinkRefusedImage(p.image)) refusedInData++;
  ok(served > 10, `intent picks: the accessors still serve the rest of the catalogue (control, served ${served})`);
  ok(refusedInData > 0, "intent picks red-proof: the raw data DOES contain refused-host images, so the accessor filter is what keeps them off cards");
}

if (failures.length) {
  console.error(`check-photo-surface-registry: ${pass} passed, ${failures.length} FAILED`);
  for (const f of failures) console.error("  ✗ " + f);
  process.exit(1);
}
console.log(`check-photo-surface-registry: OK — ${pass} assertions; ${candidates.length} candidate files detected, ${PHOTO_SURFACES.length} surfaces registered, ${Object.keys(EXEMPT).length} exemptions; import-based scan: ${importCandidates.length} image-rendering files across app/ + lib/, ${Object.keys(NON_PHOTO_IMAGE_FILES).length} documented non-photo`);
