#!/usr/bin/env node
/**
 * test-home-rails-render-smoke — actually RENDER the home rails, don't grep them.
 *
 * THE INCIDENT THIS EXISTS FOR (2026-08-09, deploy-blocking class). The Top 40
 * rail landed in #684 with one character missing:
 *
 *     const load = (id) =        // the '>' of the arrow was gone
 *       id === "eat" ? ... : ...
 *
 * That parses. `(id) = <ternary>` is an assignment expression, so the ternary is
 * evaluated the moment the component body runs — against an `id` that was never
 * declared. Every render of BestNearby threw
 *     ReferenceError: id is not defined
 * and Vercel's prerender of "/" failed, which left `main` UNDEPLOYABLE: the merge
 * succeeded, so every subsequent PR would have failed to deploy too.
 *
 * WHY EVERYTHING ELSE WAS GREEN, and why this is a RENDER and not another grep:
 *   295 guards     all read source as TEXT. check-top40-rail asserted the sort,
 *                  the dedupe, the disclosure and the CTA — every one of those
 *                  strings was present and correct. None of them called anything.
 *   next build     compiled it. Webpack has no opinion about an unbound
 *                  identifier; it is legal JavaScript right up until it runs.
 *   LOCAL next build  passed, because "/" is not prerendered without the real
 *                  env keys — the failure only appears where the page is
 *                  statically generated. A green local build was not evidence.
 *
 * Same lesson as test-detail-render-smoke, on a different surface: the only
 * thing that separates "the source looks right" from "the component works" is
 * calling it. So this calls it.
 */
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { selectPlacePhotoRef } from "../lib/placePhoto.js";

const REPO = path.resolve(fileURLToPath(new URL("..", import.meta.url)));
const load = (rel) => loadComponent(fileURLToPath(new URL("../" + rel, import.meta.url)), REPO);

let pass = 0;
const fail = [];
const ok = (c, m) => { if (c) pass++; else fail.push(m); };

const CENTER = { lat: 27.5864, lng: -82.4257 };
const WEATHER = { temp: 88, label: "Clear", sunset: null };

// Missing-card imagery may hydrate only from the same Google place. Exact IDs
// win; a name-only result from another city is refused even if it has a photo.
{
  const target = { place_id: "ChIJ-target", name: "P J's Sandwich Shop", lat: 27.5, lng: -82.5 };
  const exact = { id: "ChIJ-target", displayName: { text: "PJ Sandwich" }, location: { latitude: 28.1, longitude: -81.3 }, photos: [{ name: "places/ChIJ-target/photos/exact" }] };
  const wrongCity = { id: "ChIJ-other", displayName: { text: "P J's Sandwich Shop" }, location: { latitude: 40.7, longitude: -74.0 }, photos: [{ name: "places/ChIJ-other/photos/wrong" }] };
  ok(selectPlacePhotoRef([wrongCity, exact], target) === "places/ChIJ-target/photos/exact",
    "missing imagery hydrates from the exact Google Place ID");
  ok(selectPlacePhotoRef([wrongCity], target) === null,
    "an exact-name venue in the wrong city cannot donate its photo");
}

// Every prop shape the home page really passes, including the empty and the
// absent ones — a rail that only survives the happy path is a rail that breaks
// on the first reader whose location has no coverage.
const CASES = [
  ["full props", { center: CENTER, weather: WEATHER, events: [], videoPlaces: [], onOpenPlace: () => {}, onLog: () => {} }],
  ["no center yet (first paint, before geolocation resolves)", { center: null, weather: null, events: [], videoPlaces: [], onOpenPlace: () => {}, onLog: () => {} }],
  ["no callbacks wired", { center: CENTER, weather: WEATHER, events: [], videoPlaces: [] }],
  ["null events + null videoPlaces", { center: CENTER, weather: WEATHER, events: null, videoPlaces: null, onOpenPlace: () => {}, onLog: () => {} }],
];

const BestNearby = (await load("app/components/BestNearby.js")).default;
for (const [label, props] of CASES) {
  let html = null;
  let err = null;
  try { html = renderToStaticMarkup(createElement(BestNearby, props)); } catch (e) { err = e; }
  ok(!err, `BestNearby renders with ${label} — threw: ${err && err.message}`);
  // A component that renders to nothing would pass a mere "did not throw", so
  // assert it produced the panel the home page depends on.
  if (!err) ok(typeof html === "string" && html.length > 0, `BestNearby produced markup with ${label}, not an empty string`);
}

{
  const TrendingRails = (await load("app/components/TrendingRails.js")).default;
  const center = { lat: 27.5859, lng: -82.4254 };
  const now = Date.parse("2026-11-30T19:00:00Z");
  const ordinary = { ...center, id: "parrish-fixture", name: "Ordinary Parrish Restaurant",
    locality: "Parrish", primaryType: "restaurant", wfScore: 90 };
  const trends = { area: "parrish", reason: "no_match", places: [] };
  const render = (props) => renderToStaticMarkup(createElement(TrendingRails, {
    places: [ordinary], center, city: "Parrish", now, localTrends: trends, isSignedIn: true, ...props,
  }));
  // Owner, 2026-12-05: an empty Grok shelf and an empty AI picks result are one
  // short line, never two, and never a sentence that reads as "Grok is broken".
  {
    const { TrendingNotice } = await load("app/components/TrendingRails.js");
    const line = (props) => renderToStaticMarkup(createElement(TrendingNotice, props));
    const buzzOnly = line({ status: null, buzzEmpty: true });
    ok(buzzOnly.includes("No picks from X near you yet.") && !/unavailable|Grok/i.test(buzzOnly),
      "an empty Grok shelf alone says there are no picks yet, not that Grok is unavailable");
    ok(line({ status: null, buzzEmpty: false }) === "" && !line({ status: "AI picks need current local weather.", buzzEmpty: false }).includes("/buzzing"),
      "no notice without a reason, and no field guides link unless the Grok shelf is empty");
  }
  // A settled empty Buzz response comes after hydration. Inject just that
  // state into the render fixture so this exercises the full empty panel.
  {
    const file = path.join(REPO, "app/components/TrendingRails.js");
    const source = readFileSync(file, "utf8");
    const withSettledBuzz = source.replace(
      "const [buzz, setBuzz] = useState(null);",
      'const [buzz, setBuzz] = useState({ town: buzzTown, items: [], reason: "too_few" });',
    );
    if (withSettledBuzz === source) throw new Error("Missing Trending Buzz state for empty panel fixture");
    const EmptyTrending = (await loadComponent(file, REPO, {
      sourceOverrides: new Map([[file, withSettledBuzz]]),
    })).default;
    const panel = (failed, placesFailed = false) => renderToStaticMarkup(createElement(EmptyTrending, {
      places: [], placesFailed, eventsSlot: () => ({ failed }),
    }));
    const noPicks = panel(false);
    const unavailable = panel(true);
    const placesUnavailable = panel(false, true);
    ok([noPicks, unavailable, placesUnavailable].every((html) => (
      (html.match(/role="status"/g) || []).length === 1
      && (html.match(/href="\/buzzing"/g) || []).length === 1
    )) && noPicks.includes("Nothing verified is trending near you yet.")
      && [unavailable, placesUnavailable].every((html) => html.includes("Trending is temporarily unavailable.")),
    "settled empty Trending shows one notice and one guide link in both empty and failure states");
    const settled = withSettledBuzz.replace("const [intelligence, setIntelligence] = useState(null);",
      'const [intelligence, setIntelligence] = useState(center ? { url: "/api/intelligence/florida?" + new URLSearchParams({ lat: center.lat, lng: center.lng, mi: NIGHT_OUT_MAX_MI }), packet: null } : null);');
    if (settled === withSettledBuzz) throw new Error("Missing settled regional intelligence fixture");
    const withProof = (known, items) => {
      const out = settled.replace("const [proof, setProof] = useState(null);",
        `const [proof, setProof] = useState(center ? { url: "/api/trending-now/proof?" + new URLSearchParams({ lat: center.lat, lng: center.lng }), asked: { at: Date.now(), tick: performance.now() }, settled: true, goodForMs: 1800000, known: ${known}, items: ${JSON.stringify(items)} } : null);`);
      if (out === settled) throw new Error("Missing settled proof fixture");
      return out;
    };
    const FallbackTrending = (await loadComponent(file, REPO, { sourceOverrides: new Map([[file, withProof(true, [])]]) })).default;
    // Owner, 2026-12-31: only a measured rise is called trending, and its proof is on the card.
    {
      const proven = { ...ordinary, id: "proven-fixture", name: "Proven Gardens", primaryType: "botanical_garden", trending: true, trend_reason: "Wikipedia reads up 62% this week" };
      const row = { kind: "place", id: proven.id, proof: proven.trend_reason, source: "wikipedia", measuredAt: "2026-11-30T10:00:00Z", goodForMs: 1800000, place: proven };
      const ProvenTrending = (await loadComponent(file, REPO, { sourceOverrides: new Map([[file, withProof(true, [row])]]) })).default;
      const html = renderToStaticMarkup(createElement(ProvenTrending, { center, city: "Parrish, FL", places: [{ ...ordinary, trending: true, trend_reason: "Two creators" }, proven] }));
      const [top, below] = html.split("data-not-trending");
      ok(top.includes("Trending now near Parrish") && top.includes("Proven Gardens") && top.includes("Wikipedia reads up 62% this week") && top.includes("is-trending"),
        "a proven place leads the panel with its proof on the card");
      ok(below && below.includes("Worth a look near Parrish") && below.includes(ordinary.name) && !below.includes("Proven Gardens") && !below.includes("is-trending"),
        "unproven places sit below, never pulse, and the proven one is not repeated");
      const none = renderToStaticMarkup(createElement(FallbackTrending, { center, city: "Parrish, FL", places: [ordinary] }));
      ok(!none.includes("Trending now near") && none.includes("Nothing nearby is proven trending right now."), "with nothing proven the panel says so and claims nothing");
      const Unknown = (await loadComponent(file, REPO, { sourceOverrides: new Map([[file, withProof(false, [])]]) })).default;
      ok(!renderToStaticMarkup(createElement(Unknown, { center, city: "Parrish, FL", places: [ordinary] })).includes("Nothing nearby is proven"), "a failed check is not reported as a finding");
    }
    const nearbyPlaces = [
      ordinary,
      { ...ordinary, id: "far", name: "Outside local radius", lat: 28.5, distMi: 1 },
      { ...ordinary, id: "closed", name: "Known closed place", status: "CLOSED_PERMANENTLY" },
    ];
    const fallback = (props) => renderToStaticMarkup(createElement(FallbackTrending, {
      center, city: "Parrish", placesFailed: true, nearbyPlaces, ...props,
    }));
    const local = fallback();
    ok(local.includes("data-nearby-alternatives") && local.includes(ordinary.name)
      && !/Outside local radius|Known closed place|data-trending-ai-pick|temporarily unavailable/.test(local),
    "a failed refresh shows operational local alternatives only, without a Trending label or outage message");
    ok(!fallback({ center: null }).includes("data-nearby-alternatives")
      && !fallback({ places: [ordinary] }).includes("data-nearby-alternatives"),
    "never use the fallback without a local origin or replace existing verified trending cards");

  }
  // Owner, 2026-12-07 ("Remove this disclosure globally"): a Trending panel
  // that has cards never prints a status line about AI picks above them, in
  // any state. The cards themselves stay.
  const sourced = { ...trends, reason: "ok", places: [
    { place_id: ordinary.id, signal: "openai", trending: true, sources: ["https://example.com/fixture"] },
  ] };
  const weather = { temp: 72, code: 0, observedAt: now };
  const quietStates = {
    "confirmed empty AI result": {},
    "model provider error": { localTrends: { ...trends, reason: "provider" } },
    "unverified cache": { localTrends: { ...trends, reason: "cache_unverified", cached: true } },
    "no local center": { center: null, localTrends: null },
    "guest": { isSignedIn: false },
    "more pages loading": { hasMore: true, localTrends: { ...trends, reason: "ok" } },
    "sourced match without weather": { localTrends: sourced },
    "sourced match with expired weather": { localTrends: sourced, weather: { ...weather, observedAt: now - 31 * 60 * 1000 } },
    "match that is not on the poster": { localTrends: { ...sourced, places: [{ ...sourced.places[0], place_id: "not-on-the-poster" }] } },
  };
  for (const [label, props] of Object.entries(quietStates)) {
    const html = render(props);
    ok(html.includes(ordinary.name) && !html.includes("data-trending-ai-status=") && !/AI picks/i.test(html) && !html.includes('role="status"'),
      `Trending with cards prints no AI picks line (${label})`);
  }
  ok(render({ active: false }) === "", "a closed poster renders nothing");
  ok(!render({ localTrends: sourced }).includes("data-trending-ai-pick="),
    "a sourced match still waits for current weather before it is badged");
  const matched = render({ localTrends: sourced, weather });
  ok(matched.includes("data-trending-ai-pick=") && !matched.includes("data-trending-ai-status=")
    && matched.includes('href="https://example.com/fixture" target="_blank" rel="noopener noreferrer"'),
    "a verified match links its exact citation from the badge and suppresses the empty notice");
  const invalid = render({ localTrends: { ...sourced, places: [{ ...sourced.places[0], sources: ["https://invalid"] }] }, weather });
  ok(!invalid.includes("data-trending-ai-pick=") && !invalid.includes("data-trending-ai-status="),
    "a malformed source never becomes a flame or a clickable link");
}

// The shared rail card, rendered in both the shapes the three rails use: a
// place (a real Wayfind Score) and an event (no score, a when badge instead).
const RailCard = (await load("app/components/RailCard.js")).default;
const RAIL_CASES = [
  ["a place card (score, facts, chips, actions)", {
    photo: "/x.jpg", title: "Smoke Test Place", eyebrow: "Fine dining", rank: 1, score: 9.4,
    facts: ["8.7k reviews", "Open"], award: { tone: 1, icon: "1", label: "Top food pick" },
    chips: [{ key: "c", icon: "🎬", label: "Creator video" }], onOpen: () => {}, onShare: () => {},
  }],
  ["an event card (NO score, a when badge)", {
    photo: "/x.jpg", title: "Smoke Test Event", eyebrow: "Comedy", rank: 2,
    when: { label: "TONIGHT", value: "8:50 PM", tone: "now" }, facts: ["A Venue"],
    cta: { label: "Get tickets ↗", href: "/x", external: true }, onOpen: () => {},
  }],
  ["the bare minimum — title only, every enrichment absent", { title: "Just A Title" }],
  ["no title at all (must render nothing, not throw)", {}],
];
for (const [label, props] of RAIL_CASES) {
  let err = null;
  try { renderToStaticMarkup(createElement(RailCard, props)); } catch (e) { err = e; }
  ok(!err, `RailCard renders with ${label} — threw: ${err && err.message}`);
}

// Creator evidence has two real card paths. Places resolve the compact registry
// from their identity; fall events arrive with compact, pre-verified reel credit
// because an event is deliberately not passed as a place. Render both paths and
// the empty event control so a source-level prop assertion cannot claim a mark
// that never reaches the DOM.
{
  const eventWithCreator = renderToStaticMarkup(createElement(RailCard, {
    title: "Scream-A-Geddon", eyebrow: "Haunted Houses & Fright Nights",
    href: "/florida-events/scream-a-geddon-dade-city-2026",
    creatorVideos: [{ platform: "instagram", creator: "funtampa" }],
  }));
  const eventWithoutCreator = renderToStaticMarkup(createElement(RailCard, {
    title: "No Social Event", eyebrow: "Fall Festivals",
    href: "/florida-events/no-social-event",
    creatorVideos: [],
  }));
  const ordinaryCuratedPlace = renderToStaticMarkup(createElement(RailCard, {
    title: "Hashtag Café", eyebrow: "Coffee",
    place: { id: "ChIJEUEmzE1Bw4gRHHXe_oxJF7E", name: "Hashtag Café", city: "Sarasota" },
  }));
  ok(eventWithCreator.includes("wf-place-card-credit") && eventWithCreator.includes("@funtampa") && eventWithCreator.includes("Instagram"),
    "an event card renders its explicit, attributed Instagram reel credit");
  ok(!eventWithoutCreator.includes("wf-place-card-credit"),
    "an event with no creator reels renders no empty or invented creator mark");
  ok(ordinaryCuratedPlace.includes("wf-place-card-credit") && ordinaryCuratedPlace.includes("@cindy.selects"),
    "an ordinary place card still resolves creator credit from its place identity");
  // RailCard owns body activation on its article, including keyboard activation;
  // `href` is intentionally consumed by the click handler rather than emitted as
  // a nested anchor around four in-card controls. The raw server markup should
  // therefore stay button-shaped and the inert credit must not introduce a link.
  ok(eventWithCreator.includes('role="button"') && !eventWithCreator.includes('href="/florida-events/scream-a-geddon'),
    "the event remains a body-activatable RailCard without nesting its detail href around creator credit");
}

// VideoFacade must start as Wayfind-owned markup only. The official third-party
// iframe appears after a reader action, which renderToStaticMarkup cannot fire.
// Known video URLs show a visible SVG play control. Ambiguous Instagram /p/
// posts retain a distinct post control without claiming they are videos.
const videoFacadeModule = await load("app/components/VideoFacade.js");
const VideoFacade = videoFacadeModule.default;
const playbackDetailsModule = await load("app/components/CreatorPlaybackDetails.js");
const CreatorPlaybackDetails = playbackDetailsModule.default;
{
  const reel = renderToStaticMarkup(createElement(VideoFacade, {
    platform: "instagram", url: "https://www.instagram.com/reel/Dc2WqU-xuCD/",
    label: "@funtampa's post about Scream-A-Geddon",
  }));
  const post = renderToStaticMarkup(createElement(VideoFacade, {
    platform: "instagram", url: "https://www.instagram.com/p/Dc_KiM5xqhv/",
    label: "@flacoffeefestival's post about Florida Coffee Festival",
  }));
  ok(reel.includes('aria-label="Play in Wayfind: @funtampa') && reel.includes("data-creator-play-icon") && !reel.includes("◎"),
    "an Instagram reel has a visible SVG play triangle and an in-app play label");
  ok(!reel.includes("<iframe") && !reel.includes("instagram.com/reel/Dc2WqU-xuCD/embed"),
    "a reel facade makes no Instagram iframe request before the reader clicks");
  ok(post.includes('aria-label="View post: @flacoffeefestival') && post.includes("data-creator-post-icon") && !post.includes("data-creator-play-icon"),
    "an Instagram /p/ initially renders View with no video-only play mark");
  ok(!post.includes("<iframe") && !post.includes("instagram.com/p/Dc_KiM5xqhv/embed"),
    "a /p/ facade makes no Instagram iframe request before the reader clicks");

  const grouped = renderToStaticMarkup(createElement(CreatorPlaybackDetails, {
    details: createElement("a", { href: "https://www.instagram.com/reel/example/" }, "Creator's original post"),
  }, createElement(VideoFacade, {
    platform: "instagram", url: "https://www.instagram.com/reel/Dc2WqU-xuCD/",
    label: "creator post", coverTitle: "A premium cover", coverCity: "Sarasota",
  })));
  ok(grouped.includes("data-creator-playback-details") && grouped.includes('aria-expanded="true"') && grouped.includes("Creator&#x27;s original post"),
    "playback Details starts expanded in server markup with its attribution link");
  ok(!grouped.includes("<iframe") && grouped.includes("aspect-ratio:3 / 4"),
    "a premium poster keeps its 3:4 cover before interaction and still creates no eager iframe");

  let open = true;
  let playing = false;
  videoFacadeModule.startCreatorPlayback(
    (value) => { playing = value; },
    () => { open = playbackDetailsModule.playbackDetailsReducer(open, "play"); },
  );
  ok(playing === true && open === false, "the real facade Play handler starts playback and collapses Details");
  open = playbackDetailsModule.playbackDetailsReducer(open, "toggle");
  ok(open === true, "the executed Details transition reopens the supporting content");

  const facadeSource = readFileSync(path.join(REPO, "app/components/VideoFacade.js"), "utf8");
  const playerSource = readFileSync(path.join(REPO, "app/components/CreatorVideoPlayer.js"), "utf8");
  ok(/if \(play\)[\s\S]*?<CreatorVideoPlayer/.test(facadeSource) && /aspectRatio: platform === "youtube" \? "16 \/ 9" : "9 \/ 16"/.test(playerSource),
    "the facade delegates to the shared player with portrait social and landscape YouTube frames");
}

// v7.05 — THE FOUR INTENT RAILS. IntentRailBody is the newest member of the
// menu and the one with the most ways to throw at render time: it reads an
// INTENT_PAGES entry, an IntersectionObserver, a module-level pool and six
// optional callbacks, and it is server-rendered before any of the browser APIs
// exist. Rendering it in plain node is the only check that proves the SSR path
// is clean — the exact gap that let the #684 ReferenceError reach production.
const IntentRailBody = (await load("app/components/IntentRail.js")).default;
const INTENT_CASES = [
  ["hidden-gems with a centre and every callback", {
    intent: "hidden-gems", href: "/hidden-gems", label: "Hidden gems", unit: "hidden gems",
    active: true, center: CENTER, weather: WEATHER, city: "Parrish, FL",
    onOpenPlace: () => {}, onLog: () => {}, onExperience: () => {},
    isSaved: () => false, liked: {}, disliked: {}, onSave: () => {}, onLike: () => {}, onDislike: () => {}, onShare: () => {},
  }],
  ["tonight, collapsed and with no centre yet", { intent: "tonight", href: "/tonight", unit: "picks for tonight", active: false, center: null, weather: null }],
  ["worth-the-drive with no callbacks wired at all", { intent: "worth-the-drive", href: "/worth-the-drive", unit: "day trips", active: true, center: CENTER }],
  ["budget", { intent: "budget", href: "/budget", unit: "low-cost picks", active: true, center: CENTER, weather: WEATHER }],
  ["an intent that does not exist (must render nothing, not throw)", { intent: "no-such-intent", active: true, center: CENTER }],
];
for (const [label, props] of INTENT_CASES) {
  let err = null;
  try { renderToStaticMarkup(createElement(IntentRailBody, props)); } catch (e) { err = e; }
  ok(!err, `IntentRailBody renders with ${label} — threw: ${err && err.message}`);
}

// And the menu with a creator slot in it: the creator row is no longer a
// sibling of BestNearby, it is a React element handed to it, so a change that
// broke that hand-off would take the whole panel down rather than one row.
{
  let err = null;
  try {
    renderToStaticMarkup(createElement(BestNearby, {
      center: CENTER, weather: WEATHER, events: [], videoPlaces: [],
      city: "Parrish, FL", creatorSlot: createElement("div", null, "creator row"),
      onOpenPlace: () => {}, onLog: () => {},
    }));
  } catch (e) { err = e; }
  ok(!err, `BestNearby renders with a creatorSlot element — threw: ${err && err.message}`);
}

// Events are a first-class accordion answer again. The slot is built once in
// home.js and rendered once by BestNearby, so restoring it cannot duplicate the
// event rail elsewhere in the menu.
{
  const withEvents = renderToStaticMarkup(createElement(BestNearby, {
    center: CENTER, weather: WEATHER, events: [], videoPlaces: [],
    eventsSlot: createElement("div", { "data-smoke-events": "1" }, "events rail"),
    onOpenPlace: () => {}, onLog: () => {},
  }));
  const without = renderToStaticMarkup(createElement(BestNearby, {
    center: CENTER, weather: WEATHER, events: [], videoPlaces: [],
    eventsSlot: null, onOpenPlace: () => {}, onLog: () => {},
  }));
  ok(withEvents.includes("Events Near You") && without.includes("Events Near You"),
    "the Events Near You accordion row is present with or without loaded event data");
  ok((withEvents.match(/data-smoke-events="1"/g) || []).length === 1,
    "the provided events rail renders exactly once inside its accordion row");
  const home = readFileSync(path.join(REPO, "app/home.js"), "utf8");
  ok(/const eventsRailSlot\s*=/.test(home) && /setScreen\("events"\)/.test(home),
    "event discovery remains connected through home.js and its full Events screen");
}

// ── v8.92 — <DateNightRails>, the EXTRACTION, actually CALLED ───────────────
//
// CLAUDE.md's extraction rule: moving rendering code between modules is the
// most dangerous refactor in this repo, and it ships green through every
// source-as-text guard because nothing calls the component. #486 cost hours of
// production on exactly this. So the newly extracted component is rendered here
// across the two prop shapes that exist — the DROP (every card handler live)
// and the PAGE (none of them, the card's own href is the answer) — plus the
// degenerate shapes a real homepage passes before a pin resolves.
//
// WHAT THIS PROVES AND WHAT IT DOES NOT. renderToStaticMarkup does not run
// effects, so this executes the module, the hook order, the memo key and the
// skeleton / inactive branches. It does NOT reach the rails.map() branch, which
// needs a resolved fetch. That branch's prop pairing is asserted statically by
// check-card-actions (which reads this exact call site) and its data by
// test-date-night-intent, which EXECUTES the composer. Naming the gap is the
// point — a weaker check that reads as proof is worse than no check.
const DateNightRails = (await load("app/components/DateNightRails.js")).default;
const DN_CASES = [
  ["the DROP shape — every handler live", {
    active: true, center: CENTER, city: "Bradenton", onTrack: () => {}, onOpenPlace: () => {},
    isSaved: () => false, isOnTrip: () => false, isLiked: () => false, isDisliked: () => false,
    onSave: () => {}, onItinerary: () => {}, onLike: () => {}, onDislike: () => {}, onShare: () => {},
  }],
  ["the PAGE shape — no handlers, the card href is the answer", { active: true, center: CENTER, city: "Sarasota" }],
  ["closed drop", { active: false, center: CENTER, city: "Bradenton" }],
  ["no pin yet", { active: true, center: null, city: "" }],
  ["a half-resolved center", { active: true, center: { lat: 27.5, lng: null }, city: "Tampa" }],
  ["the legacy map shape (liked/disliked objects, not predicates)", {
    active: true, center: CENTER, city: "Tampa", liked: {}, disliked: {},
  }],
  ["no props at all — every default has to be total", {}],
];
for (const [label, props] of DN_CASES) {
  let err = null, html = "";
  try { html = renderToStaticMarkup(createElement(DateNightRails, props)); } catch (e) { err = e; }
  ok(!err, `DateNightRails renders with ${label} — threw: ${err && err.message}`);
  if (!err) ok(typeof html === "string", `DateNightRails returned markup (or null) with ${label}`);
}
{
  const open = renderToStaticMarkup(createElement(DateNightRails, { active: true, center: CENTER, city: "Bradenton" }));
  const closed = renderToStaticMarkup(createElement(DateNightRails, { active: false, center: CENTER, city: "Bradenton" }));
  ok(/aria-busy="true"/.test(open), "an OPEN drop paints the ranking skeleton, not an empty box — 'empty' must never read as 'still ranking'");
  ok(closed === "", "a CLOSED drop renders nothing at all — the lazy mount is what keeps the homepage free of it");
}

if (fail.length) {
  console.error("test-home-rails-render-smoke: FAIL");
  fail.forEach((f) => console.error("  - " + f));
  process.exit(1);
}
console.log(`test-home-rails-render-smoke: OK — ${pass} assertions; rendered BestNearby, TrendingRails, RailCard, VideoFacade, IntentRailBody and DateNightRails with real component fixtures`);
