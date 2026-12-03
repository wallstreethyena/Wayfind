#!/usr/bin/env node
/**
 * test-creator-pages — the indexable /creators layer is REAL, not a URL farm.
 *
 * v8.33 shipped one crawlable page per creator, each carrying a followed link
 * to that creator's own profile and posts. That is a genuine SEO asset and it
 * is also the exact shape of the two things that get a domain penalised, so
 * both are asserted here rather than trusted:
 *
 *   THIN PAGES. A page per handle would have produced seventeen URLs, four of
 *   them listing a single place. MIN_SPOTS is the line; this proves the line is
 *   real and that the sitemap and generateStaticParams see the SAME set (a
 *   sitemap advertising URLs that 404 under dynamicParams:false is worse than
 *   no sitemap entry).
 *
 *   FALSE ENDORSEMENT. These pages put a real person's photograph and handle on
 *   a commercial site. check-creator-rights.mjs already scans the SOURCE for
 *   the banned phrases; this checks the RENDERED page, which is where a claim
 *   assembled from three template pieces would actually appear, and asserts the
 *   independence disclosure and the removal route render on every one of them.
 */
import { fileURLToPath } from "node:url";
import { readFileSync } from "node:fs";
import path from "node:path";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { renderToStaticMarkup } from "react-dom/server";
import { allCreators, videosByKey, CREATOR_PAGE_MIN_SPOTS, hasCreatorPage, FEATURED_CREATOR } from "../lib/creatorVideos.js";
import { isEmbeddable } from "../lib/videoEmbed.js";
import { claimsAffiliation, REMOVAL_CONTACT, FEATURED_CREATOR_DISCLOSURE } from "../lib/creatorRights.js";

const REPO = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const pagesMod = await loadComponent(fileURLToPath(new URL("../lib/creatorPages.js", import.meta.url)), REPO);
const { creatorSlugs, creatorProfile, creatorMetadata, CreatorPage, CreatorsIndexPage, pagedCreators } = pagesMod;

let pass = 0;
const fail = [];
const ok = (c, m) => { if (c) pass++; else fail.push(m); };

const slugs = creatorSlugs();
const { creators } = allCreators();

// ── the set of pages ────────────────────────────────────────────────────────
ok(slugs.length >= 5, `creators have pages (got ${slugs.length}) — an empty set makes everything below vacuous`);
ok(slugs.length < creators.length, "…and NOT every handle gets one, which is the whole point of the floor");
for (const h of slugs) {
  const row = creators.find((c) => c.handle === h);
  ok(row && row.count >= CREATOR_PAGE_MIN_SPOTS, `@${h} clears MIN_SPOTS (${row ? row.count : 0})`);
}
for (const c of creators) {
  if (c.count >= CREATOR_PAGE_MIN_SPOTS) continue;
  ok(!slugs.includes(c.handle), `@${c.handle} has only ${c.count} spot(s) and correctly gets NO page`);
  ok(hasCreatorPage(c.handle) === false, `…and hasCreatorPage() agrees, so no in-app link points at that 404`);
}
ok(new Set(slugs).size === slugs.length, "no duplicate slug — two pages on one URL is one page that loses");
ok(slugs.every((h) => /^[A-Za-z0-9._-]{1,40}$/.test(h)), "every slug is URL-safe without escaping");
ok(hasCreatorPage(FEATURED_CREATOR), "the featured creator has a page — the homepage rail's CTA points at it");
ok(hasCreatorPage("nobody-has-ever-posted-this") === false, "an unknown handle is never claimed to have a page");

// The sitemap must advertise exactly the prerendered set: dynamicParams=false
// makes anything else a 404 served from our own sitemap.
const sitemapSrc = await import("node:fs").then((fs) => fs.readFileSync(path.join(REPO, "app/sitemap.js"), "utf8"));
ok(sitemapSrc.includes("creatorSlugs()"), "the sitemap builds creator URLs from creatorSlugs(), not a second hand-kept list");

// ── the rendered page ───────────────────────────────────────────────────────
const featured = creatorProfile(FEATURED_CREATOR);
ok(!!featured, "the featured creator resolves a profile");
ok(featured.cities.length >= 2, `…across real cities (got ${featured.cities.length})`);
ok(featured.placeCount >= CREATOR_PAGE_MIN_SPOTS, "…with a real body of work on it");

// CreatorPage is ASYNC (v8.94) — it awaits the wf_inventory join behind its
// map. Rendering the un-awaited Promise would have produced an empty string and
// silently passed nothing: renderToStaticMarkup(Promise) is not an error.
//
// TWO RENDERS, because the map has two legitimate states and only one of them
// is reachable in a bare-node guard on its own. `html` is the page WITH rows
// injected through CreatorPage's documented seam (the shape lib/creatorPlaces.js
// returns, verified against real wf_inventory rows); `htmlNoMap` is the page
// with the join returning nothing, which is what a reader gets when Supabase is
// unreachable. The second is the negative control: it must still be a complete
// page, and it must not claim a map it does not have.
const MAP_ROWS = [
  { id: "ChIJIQGDwpgXw4gRxIJcGmjtyK4", name: "Spinning Coffee", lat: 27.4949284, lng: -82.5966988, primary_type: "coffee_shop", category: "food", rating: 4.9, reviews: 214, city: "Bradenton", videoUrl: "https://www.tiktok.com/@cindy.selects/video/7668348057171365133" },
  { id: "ChIJ1RqNFQB954gR3YpxvP7m-Gs", name: "Jabal Coffee House", lat: 28.44425, lng: -81.4268183, primary_type: "coffee_shop", category: "food", rating: 4.8, reviews: 640, city: "Orlando", videoUrl: null },
  { id: "ChIJzybHW0dj54gRu_MY96JT_zk", name: "NeuroPlay", lat: 28.4581435, lng: -81.2990885, primary_type: "indoor_playground", category: "attractions", rating: 5, reviews: 41, city: "Orlando", videoUrl: null },
];
const rendered = await CreatorPage({ handle: FEATURED_CREATOR, mapPlaces: MAP_ROWS });
const html = renderToStaticMarkup(rendered);
const htmlNoMap = renderToStaticMarkup(await CreatorPage({ handle: FEATURED_CREATOR, mapPlaces: [] }));
const roundupProfile = creatorProfile("yanetfins");
const roundupHtml = renderToStaticMarkup(await CreatorPage({ handle: "yanetfins", mapPlaces: [] }));
ok(roundupProfile.placeCount === 5 && roundupProfile.count === 1 && roundupProfile.spots.length === 5, "one native carousel across five parent venues is five places and one post, with every association retained");
ok(creators.find((creator) => creator.handle === "yanetfins").postCount === 1, "the shared creator-library post count also counts distinct native URLs");
ok(/>1<\/span> post</.test(roundupHtml) && />5<\/span> places featured</.test(roundupHtml), "the actual roundup page visibly discloses five places and one post");
ok(roundupHtml.includes("open available posts in Wayfind") && !roundupHtml.includes("original Instagram video"), "a roundup profile describes available posts without a universal video promise");
ok(roundupProfile.spots.every((spot) => roundupHtml.includes(spot.placeId)), "all five exact parent-venue links survive the post-count deduplication");
ok(htmlNoMap.length > 2000, `negative control: with no map rows the page still renders in full (${htmlNoMap.length} bytes)`);
ok(!htmlNoMap.includes("wfcm-grid"), "…and renders NO map frame rather than an empty panel");
ok(!/on the map/.test(htmlNoMap), "…and makes no claim about pins it does not have");
ok(htmlNoMap.includes("Share this page"), "…while the share control survives a database that is down");
ok(html.length > 2000, `positive control: the page rendered real markup (${html.length} bytes) — every assertion below is vacuous on an empty string`);
ok(html.includes("ProfilePage"), "emits ProfilePage JSON-LD");
ok(html.includes("BreadcrumbList") && html.includes("ItemList"), "…plus breadcrumbs and the place ItemList");
ok(!/"@type"\s*:\s*"VideoObject"/.test(html), "does NOT emit VideoObject — still gated by lib/videoObjectGate.js");
ok(!/property="og:video"/.test(html), "…and no og:video either");
ok(html.includes("tiktok.com/@" + FEATURED_CREATOR), "links to the creator's own profile — the backlink that makes this worth their while");
ok(!/rel="[^"]*nofollow/.test(html), "no nofollow on a creator link: a followed link is the deal, not a favour");
ok(!claimsAffiliation(html), "the RENDERED page makes no affiliation claim");
// 2026-10-29: the featured creator is NOT independent (owner's family, Wayfind's
// own series, her own score term), so her page must say that, never the
// independence line.
ok(html.replace(/&#x27;|&#39;|&apos;/g, "'").includes(FEATURED_CREATOR_DISCLOSURE) && !/not affiliated with Wayfind/i.test(html), "…and states her real connection to Wayfind outright, never the independence line");
ok(html.includes(REMOVAL_CONTACT), "…and offers the removal route before anyone has to ask");
ok(html.includes("/creators\"") || html.includes("href=\"/creators\""), "links back to the index — no orphan page");

// Audit every published creator page, not only Cindy's positive control.
// Real rendered cover buttons must carry the SVG matching their media kind.
let auditedCovers = 0;
let auditedUnavailable = 0;
function creatorCards(markup) {
  return [...markup.matchAll(/<article class="wfcr-card">[\s\S]*?<\/article>/g)].map(([card]) => card);
}
const photoProfile = renderToStaticMarkup(await CreatorPage({ handle: "fashion.eat.travel", mapPlaces: [] }));
const mayfair = creatorCards(photoProfile).find((card) => card.includes(">Mayfair Grill<"));
ok(mayfair?.includes('data-creator-embed-action="view-post"') &&
  /<button[^>]*data-creator-video-action="in-app"[^>]*>View post<\/button>/.test(mayfair) &&
  !/Watch in Wayfind|data-creator-play-icon/.test(mayfair), "Mayfair Grill's photo carousel has a View post cover and Details action");
const cindyCards = creatorCards(html);
const parrish = featured.cities.find(group => group.city === "Parrish");
const parrishSection = html.match(/<section><h2[^>]*>Parrish[^<]*[\s\S]*?<\/section>/)?.[0] || "";
ok(parrish.spots.length === 2 && parrishSection.includes("Parrish — 2 spots") && creatorCards(parrishSection).length === 2,
  "Parrish has one visible card per venue and counts the two venues");
for (const venue of parrish.spots) {
  const venueLink = 'href="/p/' + venue.placeId + '"';
  const card = creatorCards(parrishSection).find(item => item.includes(venueLink));
  ok(venue.posts.length === 2 && new Set(venue.posts.map(post => post.video.url)).size === 2 &&
    card?.includes('data-creator-embed-action=') &&
    (card.match(/data-creator-embed-action=/g) || []).length === venue.posts.filter(post => isEmbeddable(post.video.platform, post.video.url)).length &&
    card.includes('1 more post from @cindy.selects') && card.split(venueLink).length === 2,
    venue.name + ": one venue link, playable primary post, and expandable credit for its other post");
}

for (const name of ["Orange Blossom Coffee", "Cedar Fox Coffee", "Riviera French Café"]) {
  const card = cindyCards.find((item) => item.includes(">" + name + "<"));
  ok(card?.includes("Instagram post unavailable in Wayfind") && !card.includes("data-creator-video-action"),
    name + ": unavailable source shows credit and no playback action");
}

function auditVideoCovers(markup, route) {
  const covers = [...markup.matchAll(/<button\b[^>]*data-creator-embed-action="(play|view-post)"[^>]*>[\s\S]*?<\/button>/g)];
  for (const [button, action] of covers) {
    auditedCovers++;
    ok(button.includes(action === "play" ? "data-creator-play-icon" : "data-creator-post-icon"), `${route}: ${action} has a visible SVG control`);
    ok(!button.includes("◎") && !button.includes("<iframe"), `${route}: no circle substitute or eager provider iframe`);
  }
  return covers.length;
}
for (const handle of slugs) {
  const markup = renderToStaticMarkup(await CreatorPage({ handle, mapPlaces: [] }));
  const expected = creatorProfile(handle).spots.filter(s => isEmbeddable(s.video.platform, s.video.url)).length;
  ok(auditVideoCovers(markup, `/creators/${handle}`) === expected, `${handle}: every embeddable post has a rendered cover (${expected})`);
  // Owner 2026-11-19 ("I need the reels to look like this"): EVERY creator page
  // shows its videos as the Cindy Selects card, in the swipe rail.
  const tiles = [...markup.matchAll(/<button[^>]*data-creator-embed-action="[^"]*"[^>]*>/g)].map(m => m[0]);
  ok(tiles.length === expected && tiles.every(t => /aspect-ratio:\s*3\s*\/\s*4/.test(t)), `${handle}: all ${expected} video tiles use the card face (3:4 cover), not the plain 9:16 tile`);
  const cards = creatorCards(markup);
  const spots = [...creatorProfile(handle).cities.flatMap(g => g.spots), ...creatorProfile(handle).noCity];
  ok(cards.length === spots.length, `${handle}: every spot is a card`);
  for (const [index, spot] of spots.entries()) {
    const card = cards[index];
    const playable = spot.posts.filter(post => isEmbeddable(post.video.platform, post.video.url)).length;
    auditedUnavailable += spot.posts.length - playable;
    ok(card?.includes("Explore place") &&
      (card.match(/data-creator-video-action="in-app"/g) || []).length === playable &&
      (card.match(/data-creator-post-unavailable/g) || []).length === spot.posts.length - playable &&
      spot.posts.every(post => !card.includes("href=\"" + post.video.url)), `${handle}: every credited post retains its own media state inside the card for ${spot.name}`);

  }
  ok(/aria-label="[^"]* posts"[^>]*role="region"|role="region"[^>]*aria-label="[^"]* posts"/.test(markup) || /Swipe to find your next stop/.test(markup), `${handle}: cards sit in the swipe rail`);
  if (handle === "cindy.selects") ok(markup.includes("THE CINDY SELECTS EDIT"), "Cindy keeps her own label");
  else {
    // Owner 2026-11-20: a post Instagram only links out for has no video tile, so a page
    // whose posts are all handoffs has no tile to carry the label.
    ok(expected === 0 || markup.includes(`THE @${handle} EDIT`), `${handle}: cards carry the creator's own label`);
    ok(!markup.includes("THE CINDY SELECTS EDIT") && !markup.includes("cindy-selects-portrait"), `${handle}: never Cindy's label or photo on another creator's page`);
  }
}
const trendingMod = await loadComponent(path.join(REPO, "lib/trending.js"), REPO);
for (const slug of trendingMod.trendingCitySlugs()) {
  const markup = renderToStaticMarkup(await trendingMod.TrendingCityPage({ slug }));
  const expected = trendingMod.TRENDING[slug].places.flatMap(p => videosByKey(p.key)).filter(v => isEmbeddable(v.platform, v.url)).length;
  ok(auditVideoCovers(markup, `/trending/${slug}`) === expected, `${slug}: every embeddable post has a rendered cover (${expected})`);
  const tTiles = [...markup.matchAll(/<button[^>]*data-creator-embed-action="[^"]*"[^>]*>/g)].map(m => m[0]);
  ok(tTiles.length === expected && tTiles.every(t => /aspect-ratio:\s*3\s*\/\s*4/.test(t)), `${slug}: trending video tiles use the card face`);
  ok((expected === 0 || /THE @[^<]+ EDIT|CREATOR POST/.test(markup)) && !markup.includes("cindy-selects-portrait"), `${slug}: trending cards carry a creator label, never Cindy's photo`);
}
ok(auditedUnavailable > 100, "non-vacuous test covers more than 100 unavailable profile posts");
ok(auditedCovers > 50, `non-vacuous sitewide creator/trending audit (${auditedCovers} covers)`);

// ── v8.94: the creator's own map, and the share control ─────────────────────
//
// Both are rendered here rather than grepped in the source, because both are
// composed from other components and a source grep cannot tell a mounted
// <CreatorMapPanel/> from a mention of the name.
//
// THE MAP PANEL IS ASSERTED THROUGH ITS SIDEBAR, NOT ITS <MapView>. MapView is
// a next/dynamic({ssr:false}) child: it renders NOTHING on the server, in this
// guard and in production alike. What must exist in the server HTML is the
// frame around it — the heading, the creator's source-post attribution and
// the category rail — because that is the part a crawler and a JS-less reader
// actually receive.
ok(/s map<\/h2>/.test(html), "the creator map panel's heading does not render — the owner's interactive map is missing from the page");
ok(html.includes("wfcm-grid") && html.includes("wfcm-side") && html.includes("wfcm-map"),
  "…the map panel's layout is not in the server HTML");
ok(html.includes(`Every pin is a place featured in @${FEATURED_CREATOR}&#x27;s posts.`) && !/filmed herself/.test(html),
  "the map identifies the creator's own source posts without claiming that announcements and roundups prove a filmed visit");
ok(/All places<\/span><b>\d+<\/b>/.test(html),
  "the category rail has no counted 'All places' row — the counts are the control");
ok(/Share this page/.test(html),
  "the share button is gone — a creator page nobody can share is an SEO asset with no distribution");
ok(html.includes("<span>All places</span><b>3</b>"),
  "the 'All places' count does not match the rows handed to the panel — the sidebar must count what the map draws");
ok(html.includes("<span>Coffee &amp; cafés</span><b>2</b>"),
  "the two coffee_shop rows are not grouped as cafés — the sidebar and the pins must resolve family the same way");
ok(/on the map, across Bradenton and Orlando/.test(html),
  "the map's one-line intro does not name the cities the rows are actually in");

// ── v8.94: the map never approximates ───────────────────────────────────────
//
// CALLED, not read. The rule these enforce is that a spot without real
// coordinates produces NO PIN — never a city-centre dot standing in for a café.
// A regex over lib/creatorPlaces.js would pass on a version that fell back to a
// default lat/lng, because the fallback would be new code the regex never saw.
{
  const { creatorMapRowsFromInventory, placeIdsFor, invRowToMapRow } = await import("../lib/creatorPlaces.js");
  for (const place of ["Bellabean", "ATRIA Cafe", "Fruitville Grove"]) {
    const spots = featured.spots.filter(spot => spot.name === place);
    const first = spots[0];
    const selected = creatorMapRowsFromInventory(spots, [{ place_id: first?.placeId, lat: 27.5, lng: -82.5 }]);
    ok(spots.length === 2 && spots.every(spot => spot.placeId === first?.placeId) &&
      !isEmbeddable(first.video.platform, first.video.url) && selected.length === 1 &&
      selected[0].videoUrl === spots[1].video.url && selected[0].name === first.name,
      place + ": one exact map pin keeps its first label and offers the later available post");
  }
  ok(placeIdsFor([{ placeId: "ChIJIQGDwpgXw4gRxIJcGmjtyK4" }, { placeId: "ChIJIQGDwpgXw4gRxIJcGmjtyK4" }]).length === 1,
    "a placeId curated twice is queried once");
  ok(placeIdsFor([{ placeId: "not,a,place,id" }, { placeId: "'; drop --" }, {}, null]).length === 0,
    "anything that is not a Google place id is DROPPED before it reaches the query string, never escaped into it");
  ok(placeIdsFor([]).length === 0 && placeIdsFor(null).length === 0, "…and no spots is not a crash");
  const noCoords = invRowToMapRow({ place_id: "x", name: "Nowhere", lat: null, lng: null }, { name: "Nowhere" });
  ok(noCoords === null, "a row with no coordinates yields NO pin — the map must never invent a location");
  ok(invRowToMapRow({ place_id: "x", name: "Nowhere", lat: "abc", lng: 1 }, {}) === null, "…and a non-numeric coordinate is not coerced into one either");
  ok(invRowToMapRow(null, {}) === null, "a placeId wf_inventory has never seen is simply absent");
  const row = invRowToMapRow(
    { place_id: "pid", name: "Dolce and Bake Cafe/Bakery", lat: 28.44, lng: -81.42, primary_type: "cafeteria", category: "food", signals: { rating: 4.7, reviews: 88 } },
    { name: "Dolce", city: "Orlando", video: { url: "https://example.com/v" } },
  );
  ok(row && row.name === "Dolce", "the pin carries the name the creator used, not the directory's legal name");
  ok(row && row.primary_type === "cafeteria" && row.category === "food",
    "the classification is carried through untouched — the pin colour is inventory's own answer, not a second opinion");
  ok(row && row.rating === 4.7 && row.reviews === 88, "rating and review count ride along for the tapped-pin card");
  ok(row && row.videoUrl === "https://example.com/v", "…and so does her own video, which is the whole point of the page");
}
{
  // The map must never claim more pins than it drew. mapIntro() is the one
  // place that number is written, so it is CALLED rather than pattern-matched.
  const { mapIntro } = pagesMod;
  ok(typeof mapIntro === "function", "mapIntro is exported so its arithmetic can be checked");
  ok(mapIntro({ placeCount: 11 }, []) === "", "no rows -> no claim at all");
  const two = mapIntro({ placeCount: 11 }, [{ city: "Orlando" }, { city: "Bradenton" }]);
  ok(two.startsWith("2 of them are on the map"), `the count is the ROW count, not the curated count (got: ${two})`);
  ok(two.includes("9 more spots are listed below but not yet mapped"),
     `…and the gap between them is disclosed rather than hidden (got: ${two})`);
  ok(mapIntro({ placeCount: 3 }, [{ city: "Orlando" }, { city: "Orlando" }, { city: "Tampa" }]).includes("across Orlando and Tampa"),
     "cities are de-duplicated and read as prose");
  ok(!mapIntro({ placeCount: 2 }, [{ city: "Orlando" }, { city: "Tampa" }]).includes("more spot"),
     "no phantom gap when every curated spot is mapped");
}

// Every spot on the page has somewhere real to go.
for (const g of featured.cities) {
  for (const s of g.spots) {
    ok(!!(s.placeId || s.name), `${s.name}: has a resolvable destination`);
    ok(!!s.video && typeof s.video.url === "string" && s.video.url.length > 0,
       `${s.name}: carries a renderable video (a staged url:"" entry must never reach a page)`);
  }
}

const index = renderToStaticMarkup(CreatorsIndexPage());
for (const h of slugs) ok(index.includes(`/creators/${h}`), `the index links @${h}`);
ok(!claimsAffiliation(index), "the index makes no affiliation claim either");
ok(index.includes("places featured in local creators") && !/actually been somewhere|what each one has filmed/.test(index), "the creator index describes public posts without inventing filmed visits");

// Metadata: a canonical, and a title that names the creator.
const meta = creatorMetadata(FEATURED_CREATOR);
ok(meta.alternates && typeof meta.alternates.canonical === "string" && meta.alternates.canonical.includes("/creators/"),
   "the page self-canonicals");
ok(meta.openGraph.images[0].url.includes("/api/og/rail?id=cindy&creator=1&v=23"), "Cindy shares her portrait card rather than the generic homepage image");
ok(html.includes("← Back to Wayfind"), "Cindy page has a prominent return to the main page");
ok(meta.title.includes(FEATURED_CREATOR), "the title names the creator");
ok(creatorMetadata("someone-with-no-page").robots.index === false, "a handle with no page is noindex, never a soft-404 200");


// Creator redesign: default collection, photo facades and category pins.
{
  ok(html.includes("cindy-selects-portrait-760.jpg"), "Cindy hero uses the supplied portrait");
  ok(html.includes('aria-label="Bradenton posts"'), "city posts render in a labeled horizontal rail that supports both photos and videos");
  // 2026-10-14: a Google place photo is only served to a credited surface, and a cover has nowhere to print the credit,
  // so the cover never carries a bare /api/photo <img> (it 404'd for every Google-only place); the branded cover shows.
  ok(!/<img[^>]+src="\/api\/photo/.test(html) && !html.includes('poster="/api/photo'), "video covers never emit a bare /api/photo <img> (credited lane only)");
  ok(/aria-pressed="true"[^>]*><img[^>]*><span>All places/.test(html), "All places is selected on initial render");
  const { createCreatorAppleMap, creatorMapGlyph } = await import("../lib/creatorAppleMap.js");
  ok(html.includes("Cindy Selects · Video guide"), "creator portrait fallback identifies itself as a video guide, never a venue photo");
  ok(creatorMapGlyph({ primary_type: "unknown", category: "food" }) !== "•", "an unknown food subtype uses a food symbol, not a generic dot");
  let drawn = [], fitted = [], destroyed = false;
  const listeners = {};
  const mapkit = {
    Map: class { addAnnotations(a) { drawn = a; } showItems(a) { fitted = a; } addEventListener(t, fn) { listeners[t] = fn; } removeEventListener(t) { delete listeners[t]; } destroy() { destroyed = true; } },
    Coordinate: class { constructor(lat, lng) { this.latitude = lat; this.longitude = lng; } },
    // Like MapKit JS 6: one pin is selected at a time, and assigning `selected`
    // fires deselect/select synchronously, exactly as a tap would.
    ImageAnnotation: class {
      constructor(c, o) { this.coordinate = c; this._selected = false; Object.assign(this, o); }
      get selected() { return this._selected; }
      set selected(v) {
        v = !!v; if (v === this._selected) return;
        if (v) for (const other of drawn) if (other !== this && other._selected) other.selected = false;
        this._selected = v; listeners[v ? "select" : "deselect"]?.({ annotation: this });
      }
    },
    Padding: class {},
  };
  const lifted = pin => decodeURIComponent(pin.image[1]).includes('stroke="white"');
  let selected;
  const controller = createCreatorAppleMap({ mapkit, container: {}, places: [
    { id: "cafe", name: "Coffee", lat: 27, lng: -82, primary_type: "coffee_shop" },
    { id: "park", name: "Park", lat: 28, lng: -81, primary_type: "park" },
    { id: "missing", lat: null, lng: null },
  ], onSelect: id => { selected = id; } });
  ok(drawn.length === 2 && fitted.length === 2, "all valid reviewed places fit, with no fabricated center pin");
  ok(drawn[0].image[1] !== drawn[1].image[1], "cafe and park have representative distinct glyphs");
  drawn[0].selected = true;
  ok(selected === "cafe", "pin selection resolves the real place ID");
  ok(typeof controller.select === "function", "the map controller exposes card-to-pin selection");
  selected = "no tap";
  controller.select("park");
  ok(drawn[1].selected === true && drawn[0].selected === false, "viewing a guide card elevates only its matching map pin");
  // Card-driven selection must never come back as a tap. MapKit fires select
  // for code-driven selection too; reporting it made the rail snap back to the
  // card in view, so tapping a pin never brought its card forward
  // (/guides/florida-fall-festivals-2026, 2026-09-22).
  ok(selected === "no tap", "a card selecting its pin is not reported back as a pin tap");
  ok(lifted(drawn[1]) && !lifted(drawn[0]), "the pin matching the card in view is visibly lifted, every other pin is plain");
  drawn[0].selected = true;
  ok(selected === "cafe" && lifted(drawn[0]) && !lifted(drawn[1]), "a real tap after card-driven selection still reaches the card and moves the lift");
  // A selected pin must never ask Apple for a callout. Our pins are SVG data
  // URLs with no declared size, so MapKit cannot measure one until it loads and
  // throws positioning its callout -- and because it re-positions the selected
  // callout on every later annotation add, one selected pin aborts the add loop
  // and the map renders a single pin instead of the whole category (shipped
  // 2026-09-22 on /guides/florida-fall-festivals-2026, nine pins became one).
  ok(drawn.every(pin => pin.calloutEnabled === false), "no pin asks Apple Maps to position a callout it cannot measure");
  const addedSingle = [];
  const removedSingle = [];
  const userMapkit = {
    ...mapkit,
    Map: class {
      addAnnotations(a) { drawn = [...a]; }
      addAnnotation(a) { addedSingle.push(a); }
      removeAnnotation(a) { removedSingle.push(a); }
      showItems(a) { fitted = [...a]; }
      addEventListener(t, fn) { listeners[t] = fn; }
      removeEventListener(t, fn) { delete listeners[t]; }
      destroy() { destroyed = true; }
    },
  };
  let userSel = "unchanged";
  const uCtrl = createCreatorAppleMap({
    mapkit: userMapkit, container: {},
    places: [
      { id: "cafe", name: "Coffee", lat: 27, lng: -82, primary_type: "coffee_shop" },
      { id: "park", name: "Park", lat: 28, lng: -81, primary_type: "park" },
    ],
    onSelect: id => { userSel = id; },
  });
  ok(addedSingle.length === 0 && fitted.length === 2, "creator map draws zero user dot without a real deviceLoc (no synthetic centroid)");
  uCtrl.setUserLocation({ lat: 27.5, lng: -82.4 });
  ok(addedSingle.length === 1 && addedSingle[0].__wayfindOrigin === true && addedSingle[0].calloutEnabled === false && addedSingle[0].enabled === false && decodeURIComponent(addedSingle[0].image[1]).includes("#F97316"), "setUserLocation adds one non-interactive Wayfind Orange dot without altering showItems(pins)");
  ok(fitted.length === 2, "setUserLocation never alters creator map framing");
  listeners.select?.({ annotation: addedSingle[0] });
  ok(userSel === "unchanged", "selecting the orange user dot never fires onSelect");
  uCtrl.destroy();
  ok(removedSingle.length === 1 && removedSingle[0] === addedSingle[0], "destroy cleans up the creator map user location annotation");
  controller.destroy(); ok(destroyed, "map is destroyed when filters change or page unmounts");
  const { RAILS } = await import("../lib/rails.js");
  ok(RAILS.find(r => r.id === "lunchcity").posterHidden === true, "Lunch poster is hidden");
  ok(RAILS.find(r => r.id === "drive").posterHidden === true, "Drive poster is hidden");
  ok(!RAILS.find(r => r.id === "cindy").posterHidden, "Cindy poster stays visible");
}

// ── Guide map explorer: tapping a pin must hold the rail's sync (#1429) ────
//
// e9453520 fixed this only on the Florida Fall Guide's own (now-deleted)
// FallGuideExplorer.js: tapping a map pin must hold that pin selected while
// the rail smooth-scrolls to its card, ignoring every card the scroll passes
// on the way — otherwise the first scroll frame re-selects the card still in
// view and the rail snaps back home. #1422 generalized that explorer into
// the shared app/components/GuideMapExplorer.js, and reconciling the two
// required hand-porting this fix with no guard behind the port — precisely
// the kind of step a later merge can silently drop again.
// lib/mapRailFollow.js holds the extracted decision logic so it can be
// EXECUTED here rather than merely grepped for; the source checks below
// confirm GuideMapExplorer.js still calls that shared logic rather than a
// local reimplementation (or nothing at all) a future edit could drop
// uncovered.
{
  const { clampRailTarget, isAtRailTarget, followShouldRelease } = await import("../lib/mapRailFollow.js");

  // clampRailTarget — a tapped pin's card never asks the rail to scroll past
  // either end.
  ok(clampRailTarget(-40, 2000, 400) === 0, "a negative desired scroll clamps to 0, not a negative scrollLeft");
  ok(clampRailTarget(5000, 2000, 400) === 1600, "a desired scroll past the rail's end clamps to (scrollWidth - clientWidth)");
  ok(clampRailTarget(300, 2000, 400) === 300, "a desired scroll inside the rail's range passes through unclamped");
  ok(clampRailTarget(100, 300, 400) === 0, "a rail shorter than its own viewport (scrollWidth < clientWidth) clamps to 0, never negative");

  // isAtRailTarget — the smooth-scroll snap tolerance.
  ok(isAtRailTarget(100, 101) === true, "within snap tolerance counts as arrived");
  ok(isAtRailTarget(100, 103) === false, "outside snap tolerance does not count as arrived");

  // followShouldRelease — THE bug: tapping a pin must hold it selected while
  // the rail travels, ignoring every card the scroll passes on the way.
  const follow = { id: "spot-9", left: 840 };
  ok(followShouldRelease(follow, "spot-3", 120) === false,
    "mid-scroll, the rail is passing a DIFFERENT card (spot-3) — the tapped pin's hold must not release (this is the exact #1429 regression: releasing here snaps the rail back to the card in view)");
  ok(followShouldRelease(follow, "spot-9", 500) === true,
    "the rail's own scroll handler judges the TAPPED card best-centred — release, arrival by content");
  ok(followShouldRelease(follow, null, 839) === true,
    "no card is fully centred but the rail sits at the tapped card's scroll target — release, arrival by position (the last card on a rail can never centre)");
  ok(followShouldRelease(follow, null, 400) === false,
    "no card centred and nowhere near the target — still travelling, hold stays");
  ok(followShouldRelease(null, "spot-9", 840) === false, "no active hold — nothing to release");
  ok(followShouldRelease({ id: "spot-1", left: null }, null, 0) === false,
    "a hold with no scroll target yet (scrollTo was skipped because the card was already centred) is released only by id match, never by position");
  ok(followShouldRelease({ id: "spot-1", left: null }, "spot-1", 0) === true,
    "…and IS released once its id matches");

  // The extraction only guards the math. The historical bug was an entire
  // FILE losing this behaviour in a merge — so the real guard is that
  // GuideMapExplorer.js still calls this shared logic, not a local
  // reimplementation a future edit can silently diverge from or drop.
  const explorerSrc = readFileSync(path.join(REPO, "app/components/GuideMapExplorer.js"), "utf8");
  ok(/from ["']\.\.\/\.\.\/lib\/mapRailFollow\.js["']/.test(explorerSrc),
    "GuideMapExplorer.js no longer imports lib/mapRailFollow.js — the pin-tap hold fix (#1429) has been dropped or reimplemented uncovered by this guard");
  ok(/followShouldRelease\(follow, best, rail\.scrollLeft\)/.test(explorerSrc),
    "GuideMapExplorer.js's scroll handler no longer consults followShouldRelease — a pin tap will lose its hold to the first scroll frame again");
  ok(/clampRailTarget\(left, rail\.scrollWidth, rail\.clientWidth\)/.test(explorerSrc),
    "GuideMapExplorer.js no longer clamps the pin-tap scroll target to the rail's real range");
  ok(/isAtRailTarget\(rail\.scrollLeft, target\)/.test(explorerSrc),
    "GuideMapExplorer.js no longer releases the hold immediately when the tapped card is already in view");
  ok(/const followMap = useRef\(null\)/.test(explorerSrc) && /const railZone = useRef\(null\)/.test(explorerSrc),
    "GuideMapExplorer.js is missing the followMap/railZone refs the pin-tap hold depends on");
  ok(/ref=\{railZone\}/.test(explorerSrc), "the rail's DOM node no longer carries the railZone ref — takeover listeners would attach to nothing real");
  ok(["pointerdown", "touchstart", "wheel", "keydown"].every((t) => explorerSrc.includes(`"${t}"`)) && /takeOverEvents/.test(explorerSrc),
    "GuideMapExplorer.js no longer cancels the pin-tap hold on pointer/touch/wheel/keyboard use of the rail");
}

if (fail.length) {
  console.log("test-creator-pages: FAIL");
  for (const f of fail) console.log("  - " + f);
  process.exit(1);
}
console.log(`test-creator-pages: OK — ${pass} assertions; ${slugs.length} creator pages, ${trendingMod.trendingCitySlugs().length} trending pages, ${auditedCovers} rendered covers`);
