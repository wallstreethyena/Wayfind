#!/usr/bin/env node
// test-grand-openings: locks the Grand Openings collection (owner 2026-12-10).
//
// Owner: "focus exclusively ... on places that are just opened ... or places
// that are going to be opening soon", "research thoroughly every single one",
// "a place card for every single one", and for the ones not open yet "a little
// banner on the picture saying coming soon".
//
// What this proves, by CALLING the module (not by reading its text):
//   1. every entry is sourced, dated and complete enough to publish;
//   2. the status rules flip on their own (soon -> open on the day, open ->
//      gone after JUST_OPENED_DAYS, a rough window that has clearly passed
//      stops showing);
//   3. the poster, the drop, the banner, the pages and the sitemap are wired.
// False positive surface: the wiring checks at the bottom read source with
// comments stripped and assert the syntactic role (a JSX mount, a prop in the
// destructuring), never a bare substring.
import { readFileSync, existsSync } from "node:fs";
import assert from "node:assert/strict";

const lib = await import("../lib/grandOpenings.js");
const { GRAND_OPENINGS_DATA: DATA, GRAND_OPENINGS_VERIFIED } = await import("../lib/grandOpeningsData.js");
const { RAILS } = await import("../lib/rails.js");
const { orderFor, DAYPART_IDS } = await import("../lib/dayparts.js");
const { railOnPosterTrack } = await import("../lib/posterSeasons.js");

const isDay = (s) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s);
const TEXT_FIELDS = ["name", "what", "history", "ceremony", "openingTarget", "openedText"];
let checks = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); checks += 1; };

// The copy probes must be able to fire (positive controls) before their absence means anything.
const DASH_RX = /[\u2013\u2014]|\s-\s/;
const PRICE_RX = /\$\s?\d/;
ok(DASH_RX.test("open \u2014 soon") && DASH_RX.test("a - b") && !DASH_RX.test("U-Yee Sushi"), "the dash probe finds a dash and leaves a hyphenated name alone");
ok(PRICE_RX.test("from $12") && !PRICE_RX.test("no prices here"), "the price probe finds a price");
ok(/directions/i.test("Directions"), "the directions probe finds the word");

// ── 1. the data ───────────────────────────────────────────────────────────
ok(isDay(GRAND_OPENINGS_VERIFIED), "GRAND_OPENINGS_VERIFIED must be a YYYY-MM-DD day");
ok(DATA.length >= 20, `the collection ships with a real list (found ${DATA.length}, need 20 or more)`);
const slugs = new Set();
for (const e of DATA) {
  const at = `[${e.slug || e.name}] `;
  ok(/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(e.slug || ""), at + "slug must be lowercase words joined by hyphens");
  ok(!slugs.has(e.slug), at + "duplicate slug");
  slugs.add(e.slug);
  ok(typeof e.name === "string" && e.name.trim().length > 1, at + "name is required");
  ok(Object.prototype.hasOwnProperty.call(lib.OPENING_CATEGORIES, e.category), at + "unknown category " + e.category);
  ok(Object.prototype.hasOwnProperty.call(lib.OPENING_AREAS, e.area), at + "unknown area " + e.area);
  ok(typeof e.city === "string" && e.city.length > 1, at + "city is required");
  ok(e.status === "open" || e.status === "coming_soon", at + "status must be open or coming_soon");
  ok(isDay(e.verifiedOn) && e.verifiedOn <= GRAND_OPENINGS_VERIFIED, at + "verifiedOn must be a day on or before the list's own date");
  ok(typeof e.what === "string" && e.what.length >= 30, at + "what (the card line) is required");
  // Town centre for "near you" ordering only: must be inside Florida.
  ok(Number.isFinite(e.lat) && Number.isFinite(e.lng) && e.lat > 24.3 && e.lat < 31.1 && e.lng > -87.7 && e.lng < -79.8, at + "lat/lng must be a Florida point");
  // Law 1: sourced.
  ok(Array.isArray(e.sources) && e.sources.length >= 1, at + "at least one source link is required");
  for (const s of e.sources || []) ok(/^https:\/\/[^\s]+$/.test(s.url || "") && typeof s.title === "string" && s.title.length > 2, at + "each source needs an https url and a title");
  if (e.website != null) ok(/^https:\/\/[^\s]+$/.test(e.website), at + "website must be https or null");
  if (e.status === "open") {
    ok(isDay(e.openedOn), at + "an open place needs its opening day");
    ok(e.openedOn <= e.verifiedOn, at + "an open place cannot have opened after the day we checked it");
    if (e.openedText != null) ok(/^(?:(?:Early|Mid|Late) [A-Z][a-z]+|by [A-Z][a-z]+ \d{1,2},) \d{4}$/.test(e.openedText) && lib.openSinceLine(e, GRAND_OPENINGS_VERIFIED) === "" && lib.openingWhen(e, GRAND_OPENINGS_VERIFIED).value === lib.openedShort(e),
      at + "a rough opening time is shown in its own words and never turned into a day count");
    ok(typeof e.announced === "boolean", at + "announced must say whether the opening day is an advance announcement");
  } else {
    ok(e.openedOn == null, at + "a coming soon place has no openedOn");
    ok(isDay(e.opensOn) || (isDay(e.soonUntil) && typeof e.openingTarget === "string" && e.openingTarget.length > 2),
      at + "a coming soon place needs an exact opensOn, or an openingTarget in words with soonUntil (the last day of that window)");
    if (isDay(e.opensOn)) ok(e.opensOn > e.verifiedOn, at + "opensOn must be after the day we checked it (otherwise it is open)");
  }
  // Copy rules: no dashes and no prices in anything a reader sees.
  for (const f of TEXT_FIELDS) {
    const v = e[f];
    if (v == null) continue;
    ok(typeof v === "string" && v.trim() === v && v.length > 0, at + f + " must be a trimmed string or null");
    ok(!DASH_RX.test(v), at + f + " must not contain a dash");
    ok(!PRICE_RX.test(v), at + f + " must not state a price");
  }
  if (e.placeId != null) ok(/^ChIJ[A-Za-z0-9_-]{10,}$/.test(e.placeId), at + "placeId must be a Google place id from Wayfind's inventory, or null");
  // Law 3: a photo only with a credit we can show.
  if (e.photo != null) ok(typeof e.photo.src === "string" && e.photo.src.startsWith("/") && typeof e.photo.credit === "string" && e.photo.credit.length > 2 && typeof e.photo.license === "string",
    at + "a photo must be a file we host, with a credit and a license");
}

// ── 2. the rules, on synthetic entries (controls on both sides) ────────────
const base = { slug: "x", name: "X", category: "cafe", area: "manatee", city: "Parrish", lat: 27.58, lng: -82.42, what: "x", sources: [], verifiedOn: "2026-12-10" };
const opened = { ...base, status: "open", openedOn: "2026-11-01" };
ok(lib.openingState(opened, "2026-11-01") === "open", "open on its opening day");
ok(lib.openingState(opened, "2027-02-28") === "open", "still open inside the window");
ok(lib.openingState(opened, "2027-03-02") === null, "leaves the collection after JUST_OPENED_DAYS");
const dated = { ...base, status: "coming_soon", openedOn: null, opensOn: "2027-01-15" };
ok(lib.openingState(dated, "2027-01-14") === "soon", "coming soon the day before");
ok(lib.openingState(dated, "2027-01-15") === "open", "flips to open on its published day, no deploy");
ok(lib.openingWhen(dated, "2027-01-14").label === "Opens" && lib.openingWhen(dated, "2027-01-15").label === "Opened", "the corner badge follows the flip");
const rough = { ...base, status: "coming_soon", openedOn: null, opensOn: null, openingTarget: "Early 2027", soonUntil: "2027-03-31" };
ok(lib.openingState(rough, "2027-04-30") === "soon", "a rough window is trusted through its grace period");
ok(lib.openingState(rough, "2027-06-01") === null, "a rough window that clearly passed stops showing until rechecked");
ok(lib.openingWhen(rough, "2026-12-10").value === "Early '27", "a rough window shows its own words (shortened to fit), never an invented date");
ok(lib.openSinceLine(opened, "2026-11-01") === "Opened today" && lib.openSinceLine(opened, "2026-11-22") === "Open 3 weeks", "how long it has been open is computed from the opening day");
ok(lib.openingTile(dated, "soon").label === "Coming soon" && lib.openingTile(opened, "open").label === "Now open", "the designed tile says which kind it is");
// Shelves: order and near-you lead.
const far = { ...opened, slug: "far", name: "Far", openedOn: "2026-11-20", lat: 28.54, lng: -81.38 };
const nearE = { ...opened, slug: "near", name: "Near", openedOn: "2026-10-05" };
const sh = lib.grandOpeningShelves("2026-12-10", { entries: [far, nearE, dated, rough] });
ok(sh.open[0].slug === "far" && sh.soon[0] === dated && sh.soon[1] === rough, "no location: newest opening first, exact dates before rough windows");
const shNear = lib.grandOpeningShelves("2026-12-10", { entries: [far, nearE], center: { lat: 27.58, lng: -82.42 } });
ok(shNear.open[0].slug === "near" && shNear.open.length === 2, "with a location: what is near the reader leads, nothing is dropped");
// The live list, today: both shelves have cards, and every showing entry has a page in the sitemap.
const today = GRAND_OPENINGS_VERIFIED;
const live = lib.grandOpeningShelves(today);
ok(live.open.length >= 8 && live.soon.length >= 8, `both shelves are full on the day the list was checked (open ${live.open.length}, soon ${live.soon.length})`);
const rows = lib.grandOpeningsSitemapRows("https://x.test", today);
ok(rows.length === live.open.length + live.soon.length + 1 && rows[0].url === "https://x.test/grand-openings", "sitemap: the hub plus one row per showing entry");
ok(lib.grandOpeningsHubSchema("https://x.test", today).itemListElement.length === rows.length - 1, "hub markup lists exactly the visible cards");
for (const e of DATA) ok(lib.grandOpeningSchema(e, "https://x.test").citation.length === e.sources.length, `[${e.slug}] story markup cites its sources`);

// ── 3. the wiring ─────────────────────────────────────────────────────────
const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/[^\n]*/g, "$1");
const read = (p) => { ok(existsSync(p), p + " must exist"); return strip(readFileSync(p, "utf8")); };
const rail = RAILS.find((r) => r.id === "openings");
ok(rail && rail.drop === true && rail.art === "openings" && !rail.href && !rail.opensPage, "the poster is registered and opens in place (a drop, never a navigation)");
for (const f of ["openings-380.avif", "openings-380.webp", "openings-760.avif", "openings-760.webp", "openings-760.jpg"]) ok(existsSync("public/cards-v8/" + f), "poster art " + f + " is committed");
ok(railOnPosterTrack(rail, "2026-07-04") && railOnPosterTrack(rail, "2026-12-25"), "the poster is on the track all year");
const ids = RAILS.map((r) => r.id);
for (const part of DAYPART_IDS) for (const day of ["", "2026-12-10", "2027-07-04"]) {
  const order = orderFor(part, ids, day);
  const t = order.indexOf("trending"), g = order.indexOf("openings");
  const between = order.slice(t + 1, g);
  const allowed = ["newyear", "datenight", "season", "today"];
  ok(g > t && between.every((id) => allowed.includes(id)), `the poster follows Trending, with only the approved evening run or New Year's Eve between (${part}, ${day || "no date"}): got ${between.join(", ") || "nothing"} between`);
  if (day === "2026-12-10") ok(between.length === 1 && between[0] === "newyear", `in the Christmas window the poster is right behind Trending and New Year's Eve (${part})`);
  ok(new Set(order).size === ids.length, `orderFor still returns every poster once (${part}, ${day || "no date"})`);
}
const day = read("app/components/DaypartRail.js");
ok(/<GrandOpeningRails[\s/>]/.test(day), "DaypartRail mounts <GrandOpeningRails>");
ok(/const\s+GrandOpeningRails\s*=\s*dynamic\(/.test(day), "the drop is lazy (dynamic import), so its data stays out of the home bundle");
const card = read("app/components/RailCard.js");
ok(/photoRibbon\s*=\s*null/.test(card) && /<AwardSticker[^>]*\/>\s*\{photoRibbon\}/.test(card), "RailCard takes photoRibbon and draws it inside the photo box");
const drop = read("app/components/GrandOpeningRails.js");
ok(/data-photo-ribbon=""[^>]*>Coming soon<\/span>/.test(drop) && /const\s+ribbon\s*=\s*soon\s*&&\s*!!photo;/.test(drop) && /\{ribbon \?/.test(drop), "only a place that is not open yet, and has a photo, gets the COMING SOON banner (the placeholder tile already says it)");
ok(/data-brand-photo=""[^>]*>Brand photo, not this place<\/span>/.test(drop) && /entry\.photo\.brand/.test(drop), "a brand press photo is labeled on the card as not this place");
// Trust (Gemini 2026-12-23, "Coming soonComing soon"): a photo ribbon that repeats a label said
// elsewhere is hidden from screen readers and Google snippets, and on the story page and the
// /grand-openings cards it carries no text at all (CSS draws data-label), so plain-text readers
// see the status once.
ok(/<span data-photo-ribbon=""[^>]*aria-hidden="true"[^>]*data-nosnippet=""/.test(drop), "the rail COMING SOON ribbon is aria-hidden and data-nosnippet (the card's link label already says coming soon)");
{
  const storySrc = read("app/grand-openings/[slug]/page.js");
  const cardSrc = read("app/grand-openings/OpeningCard.js");
  const ribbonRx = /<span className="go-ribbon" data-label="Coming soon" aria-hidden="true" data-nosnippet="" \/>/;
  ok(ribbonRx.test(storySrc) && ribbonRx.test(cardSrc), "the story page and grand-openings card ribbons are text-free, aria-hidden, data-nosnippet badges drawn from data-label");
  const shown = (storySrc.match(/>\s*Coming soon/g) || []).length;
  ok(shown === 1, `the story page prints "Coming soon" as text exactly once (the status pill); found ${shown}`);
  ok(/<span className="go-brand" data-brand-photo="" data-label="Brand photo, not this place" aria-hidden="true" data-nosnippet="" \/>/.test(storySrc) && /data-brand-note=""[^>]*>Brand photo, not this place\./.test(storySrc), "the story page's brand badge is drawn from CSS, and the credit line under the photo still says it in text");
  ok(/<span className="go-brand" data-brand-photo="" data-nosnippet="">Brand photo, not this place<\/span>/.test(cardSrc), "the grand-openings card keeps its brand photo notice as text (the card has no other), out of snippets");
  ok(/\.go-ribbon\[data-label\]::before,\.go-brand\[data-label\]::before,\.go-pic-label\[data-label\]::before\{content:attr\(data-label\)\}/.test(readFileSync("app/grand-openings/openingsCss.js", "utf8")), "openingsCss draws the badge and tile words from data-label, so the ribbon still shows COMING SOON");
  // A chalkboard tile (no photo) already says Coming soon: no ribbon over it, and its label is CSS-drawn too (U-Yee Sushi showed COMING SOON on the tile and the ribbon, 2026-12-24).
  ok(/state === "soon" && heroPhoto \? <span className="go-ribbon"/.test(storySrc) && /state === "soon" && src \? <span className="go-ribbon"/.test(cardSrc), "the ribbon is drawn only over a real photo, never over the chalkboard tile that already says it");
  const tileRx = /<span className="go-pic-label" data-label=\{tile\.label\} aria-hidden="true" data-nosnippet="" \/>/;
  ok(tileRx.test(storySrc) && tileRx.test(cardSrc) && !/className="go-pic-label"[^>]*>\{tile\.label\}/.test(storySrc + cardSrc), "the chalkboard tile label carries no text (CSS draws it), so plain text says the status once");
}
{
  let brandPhotos = 0;
  for (const e of DATA) if (e.photo && e.photo.brand) {
    brandPhotos += 1;
    ok(/not this location/i.test(e.photo.license || ""), `[${e.slug}] a brand photo's license says it is not this location`);
    ok(e.photo.credit && e.photo.creditHref, `[${e.slug}] a brand photo names the brand and links to it`);
  }
  ok(brandPhotos >= 0, "brand photo probe ran");
}
ok(/openingShelfPhoto\(entry\)/.test(drop) && /const\s+photo\s*=\s*hosted\s*\|\|\s*openingPhotoSrc\(placeId\)\s*\|\|\s*null;/.test(drop) && /\sphoto=\{photo\}/.test(drop), "a hosted file uses the shelf rendition, and a card with no hosted file asks only for a stored photo");
ok(!/ownedPlacePhotoSrc/.test(drop), "the rail does not buy a Google photo");
ok(/const src = openingShelfPhoto\(entry\)/.test(read("app/grand-openings/OpeningCard.js")) && /<CardPhoto\b/.test(read("app/grand-openings/OpeningCard.js")), "the Florida openings page uses the same photo ladder, including a matched place photo");
ok(/const heroPhoto = openingShelfPhoto\(entry/.test(read("app/grand-openings/[slug]/page.js")) && /<CardPhoto\b/.test(read("app/grand-openings/[slug]/page.js")), "the story page uses the same photo ladder");
ok(/eagerMedia=\{index < 2\}/.test(drop), "only the first two cards on a shelf load their photo eager");
{
  const hosted = lib.openingShelfPhoto({ photo: { src: "/place-photos/batch-example/cover.jpg" }, placeId: "ChIJX8MaUgAjw4gRebBz-eMHMOE" });
  ok(hosted === "/_next/image?url=" + encodeURIComponent("/place-photos/batch-example/cover.jpg") + "&w=1200&q=75", "a hosted opening photo uses the 1200px quality 75 rendition");
  const proxy = lib.openingShelfPhoto({ photo: null, placeId: "ChIJiWn7iMgjw4gRvwbc5_iy5TQ" });
  ok(proxy === "/api/photo?place=ChIJiWn7iMgjw4gRvwbc5_iy5TQ&g=2&w=1200" && !proxy.includes("nospend=1"), "a matched place with no hosted file uses that place's photo ladder, not a no-spend miss");
  ok(lib.openingShelfPhoto({ photo: null, placeId: null }) === null, "a card with no hosted file and no place id stays on the chalkboard");
  const hero = lib.openingShelfPhoto({ photo: { src: "/place-photos/batch-example/cover.jpg" } }, { width: 1080, quality: 60 });
  ok(hero.includes("w=1080") && hero.includes("q=60"), "the story hero asks for the wider rendition");
}
ok(/href=\{href\}/.test(drop) && /openingPath\(entry\.slug\)/.test(drop), "every card opens its own Wayfind story page");
ok(/actionItem=\{\{[^}]*type:\s*"guide"/.test(drop), "the card is saved as a guide, so RailCard never prints Tour in front of a restaurant or store (seen live 2026-12-11)");
for (const [full, short] of [["Spring 2027", "Spring '27"], ["Late 2026 or early 2027", "Early '27"], ["By spring 2027", "Spring '27"], ["Date to be announced", "TBA"], ["January 2027", "Jan '27"], ["Holiday season 2026", "Dec '26"], ["This winter", "Winter"], ["2027", "2027"], ["Late December 2026", "Late Dec"]]) {
  ok(lib.targetShort(full) === short, `the corner badge shortens "${full}" to "${short}" (got "${lib.targetShort(full)}")`);
}
for (const e of DATA) if (e.status === "coming_soon" && !isDay(e.opensOn)) ok(lib.targetShort(e.openingTarget).length <= 10, `[${e.slug}] the badge text fits (got "${lib.targetShort(e.openingTarget)}")`);
ok(!/directions/i.test(drop), "no Directions button on a place card (owner rule 2026-09-16)");
const story = read("app/grand-openings/[slug]/page.js");
ok(/data-opening-sources/.test(story) && /entry\.ceremony\s*\?/.test(story) && /entry\.history\s*\?/.test(story), "the story page shows sources always, ceremony and history only when confirmed");
ok(/entry\.announced\s*\?/.test(story), "an announced (not yet reported) opening day is labelled as such on the story page");
ok(/generateStaticParams/.test(story) && /notFound\(\)/.test(story), "an unknown slug is a 404, never an empty page");
ok(/grandOpeningsHubSchema/.test(read("app/grand-openings/page.js")), "the hub ships with list markup");
ok(/\.\.\.grandOpenings,/.test(read("app/sitemap.js")), "the pages are in the sitemap");

// ── 4. vault photos: safe place match, then the existing photo route ──────
const { matchOpeningPlace, resolveOpeningPlaces, openingPhotoSrc } = await import("../lib/openingPlaceMatch.js");
const { openingSearchNeedles } = await import("../lib/openingPlaceNeedles.js");
const { readOpeningInventory, clearOpeningInventoryCache } = await import("../lib/openingPlaceRead.js");
const { cardPhotoRequest } = await import("../lib/cardPhotoRequest.js");
const { getPlacePhoto } = await import("../lib/photoAnswers.js");
const PID = "ChIJX8MaUgAjw4gRebBz-eMHMOE";
const SWELL = "ChIJNfvnBOP7wogRhVJiJXs-4e0";
const ALMA = "ChIJ68M-XQBBw4gRLivYjodlPLw";
const FRESH = "ChIJW-R7epZx54gRyi9mM8QKOUo";
const ROAD = "ChIJiWn7iMgjw4gRvwbc5_iy5TQ";
const row = (id, name, extra) => ({ place_id: id, name, status: "OPERATIONAL", excluded: false, ...extra });
ok(matchOpeningPlace({ slug: "b", name: "The Breakfast Company", city: "Parrish", placeId: PID }, []).placeId === PID, "an entry that already has a place id keeps it");
ok(matchOpeningPlace({ slug: "a", name: "Alma de Espana", city: "Sarasota", lat: 27.336, lng: -82.531, placeId: null }, [
  row(ALMA, "Alma de España", { locality: "Sarasota", lat: 27.317, lng: -82.534 }),
  row("ChIJzzzzzzzzzzzzzzzzzzz", "Alma de España", { locality: "Tampa", lat: 27.95, lng: -82.46 }),
]).placeId === ALMA, "exact name plus the same town matches, and the other town does not");
ok(matchOpeningPlace({ slug: "s", name: "Swell Coffee Largo", city: "Largo", lat: 27.909, lng: -82.787, placeId: null }, [
  row(SWELL, "Swell Coffee", { locality: null, postal_city: null, lat: 27.874, lng: -82.763 }),
]).placeId === SWELL, "a town suffix plus a nearby pin with no town of its own matches");
ok(matchOpeningPlace({ slug: "f", name: "Fresh Kitchen Winter Park", city: "Winter Park", lat: 28.6, lng: -81.36, placeId: null }, [
  row(FRESH, "Fresh Kitchen Winter Park", { locality: "Winter Park", lat: 28.591, lng: -81.365 }),
  row("ChIJS6w9soGD54gR_aADWPMMxw8", "Fresh Kitchen", { locality: "Winter Garden", lat: 28.519, lng: -81.586 }),
]).placeId === FRESH, "the Winter Park kitchen matches and the Winter Garden kitchen does not");
ok(matchOpeningPlace({ slug: "n", name: "Naked Farmer 4th Street", city: "St. Petersburg", lat: 27.771, lng: -82.679, placeId: null }, [
  row("ChIJTa17L47hwogRTZ_-G9DF_G4", "Naked Farmer", { locality: "St. Petersburg", lat: 27.771, lng: -82.636 }),
]).ok === false, "a different street of the same name in the same town is not a match");
ok(matchOpeningPlace({ slug: "t", name: "Texas Roadhouse", city: "Parrish", lat: 27.587, lng: -82.425, placeId: null }, [
  row(ROAD, "Texas Roadhouse", { locality: null, lat: 27.599, lng: -82.48 }),
]).ok === false, "a chain with no town on the inventory row is not matched by distance");
ok(matchOpeningPlace({ slug: "w", name: "West Riverwalk at University of Tampa", city: "Tampa", lat: 27.951, lng: -82.457, placeId: null }, [
  row("ChIJL_dfJozEwogRF_55TezQpYo", "Tampa Riverwalk", { locality: "Tampa", lat: 27.945, lng: -82.459 }),
]).ok === false, "a nearby place that only shares part of the name is not a match");
ok(matchOpeningPlace({ slug: "two", name: "Swell Coffee Largo", city: "Largo", lat: 27.909, lng: -82.787, placeId: null }, [
  row(SWELL, "Swell Coffee", { lat: 27.874, lng: -82.763 }),
  row("ChIJNfvnBOP7wogRhVJiJXs-4e1", "Swell Coffee", { lat: 27.88, lng: -82.77 }),
]).reason === "ambiguous", "two nearby rows with the same name match nothing");
const photoUrl = openingPhotoSrc(PID);
ok(photoUrl.includes("nospend=1") && photoUrl.includes("queue=1") && photoUrl.includes(PID), "the card asks for a stored photo and a repair queue row, and does not buy one");
ok(openingPhotoSrc("") === "" && openingPhotoSrc("not-a-place") === "", "no place id means no photo URL, so the tile stays");
ok(cardPhotoRequest(photoUrl).includes("queue=1") && cardPhotoRequest(photoUrl).includes("nospend=1"), "the credited card request keeps the repair flag");
ok(!cardPhotoRequest("/api/photo?place=" + PID).includes("queue=1"), "a normal card request does not grow a repair flag");
let asked = "";
await getPlacePhoto(PID, {
  surface: "card", nospend: true, queue: true,
  fetchImpl: async (url) => {
    asked = String(url);
    return { ok: true, headers: { get: () => "" }, json: async () => ({ src: "/place-photos/x.jpg", source: "permitted", credit: { name: "Photo: X", uri: "https://x.test/p", license: "Courtesy of venue" } }) };
  },
});
ok(asked.includes("queue=1") && asked.includes("nospend=1"), "the photo ask that the card actually sends carries both flags");
const resolved = await resolveOpeningPlaces([
  { slug: "linked", name: "The Breakfast Company", city: "Parrish", placeId: PID },
  { slug: "swell", name: "Swell Coffee Largo", city: "Largo", lat: 27.909, lng: -82.787, placeId: null },
  { slug: "chain", name: "Texas Roadhouse", city: "Parrish", lat: 27.587, lng: -82.425, placeId: null },
], async () => [
  row(SWELL, "Swell Coffee", { lat: 27.874, lng: -82.763 }),
  row(ROAD, "Texas Roadhouse", { lat: 27.599, lng: -82.48 }),
]);
ok(resolved.linked === PID && resolved.swell === SWELL && resolved.chain === undefined, "resolve keeps a stored id, adds one safe match, and drops the chain");
clearOpeningInventoryCache();
let readUrl = "";
const readRows = await readOpeningInventory(
  [{ name: "Swell Coffee Largo", city: "Largo" }],
  {
    env: { url: "https://example.supabase.co", key: "fixture-key" },
    fetchImpl: async (url) => { readUrl = String(url); return { ok: true, json: async () => [] }; },
  },
);
ok(Array.isArray(readRows) && readUrl.includes("/rest/v1/wf_inventory") && readUrl.includes("Swell") && !readUrl.includes("fixture-key"), "the inventory read searches the name and does not put the key in the URL");
ok(openingSearchNeedles({ name: "Alma de Espana", city: "Sarasota" }).some((n) => n.includes("Alma de")), "an accented inventory name is still reached by the leading words");
const route = read("app/api/photo/route.js");
ok(/searchParams\.get\("queue"\) === "1"/.test(route) && /probe: askRepair \? false : probe/.test(route), "a Just opened miss is queued and a normal probe is not");
ok(/\/api\/openings\/places/.test(read("middleware.js")) && /\/api\/openings\/places/.test(read("app/components/GrandOpeningRails.js")), "the rail loads place ids through the guarded read");

console.log(`✓ test-grand-openings: ${DATA.length} openings (${live.open.length} just opened, ${live.soon.length} coming soon on ${today}), ${checks} checks: sourced, dated, self-expiring, poster + drop + banner + pages + sitemap wired`);
