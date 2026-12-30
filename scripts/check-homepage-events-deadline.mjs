#!/usr/bin/env node
// Execute Page's blocking events dependency through the installed Next cache
// and Supabase SDK. Only unrelated presentation/ranking imports are stubbed;
// the transport and incremental-cache store are controlled, with no network.
import { AsyncLocalStorage } from "node:async_hooks";
import { createRequire } from "node:module";
import { readFileSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import path from "node:path";
import ts from "typescript";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const require = createRequire(import.meta.url);
// Match the React renderer vendored by this installed Next App Router, not
// the separately installed compatibility React package.
const React = require("next/dist/compiled/react");
const { renderToReadableStream } = require("next/dist/compiled/react-dom/server.edge");
const read = name => readFileSync(path.join(root, name), "utf8");
let pass = 0, fails = 0;
const ok = (value, message) => { if (value) pass++; else { fails++; console.error("FAIL: " + message); } };

// Set placeholders before importing the real SDK client. Never use production
// credentials, and never let a build-phase skip stand in for the runtime read.
process.env.NEXT_PUBLIC_SUPABASE_URL = "https://homepage-control.supabase.co";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "homepage-control-anon-key-not-real";
delete process.env.NEXT_PHASE;
globalThis.AsyncLocalStorage = AsyncLocalStorage;
const entries = new Map(), writes = [], requests = [];
let mode = "stall", fixture = [];
globalThis.__incrementalCache = {
  generateSimpleCacheKey: async key => key,
  get: async key => entries.has(key) ? { value: entries.get(key), isStale: false } : null,
  set: async (key, value, options) => { writes.push({ value, options }); entries.set(key, value); },
};
globalThis.fetch = async (url, init) => {
  requests.push({ url: String(url), signal: init.signal, cache: init.cache });
  if (new URL(url).origin !== "https://homepage-control.supabase.co") throw new Error("Unexpected upstream");
  if (mode === "healthy") return new Response(JSON.stringify(fixture), { headers: { "content-type": "application/json" } });
  return new Promise((_, reject) => {
    const abort = () => reject(init.signal.reason);
    if (init.signal.aborted) abort();
    else init.signal.addEventListener("abort", abort, { once: true });
  });
};

// Node needs explicit file extensions where Next's bundler supplies them.
// Keep the real unstable_cache implementation and the server module's code.
const serverSource = read("lib/thisWeekEventsServer.js")
  .replace('"next/cache"', JSON.stringify(pathToFileURL(require.resolve("next/cache.js")).href))
  .replace(/from "(\.\/[^\"]+)"/g, (_, spec) => "from " + JSON.stringify(new URL(spec, pathToFileURL(path.join(root, "lib/thisWeekEventsServer.js"))).href));
const server = await import("data:text/javascript;base64," + Buffer.from(serverSource).toString("base64"));
const siteTime = await import("../lib/siteTime.js");
const { addDaysStr, weeklyTrendGuideCard } = await import("../lib/thisWeekEvents.js");
const { christmasHubStripCard } = await import("../lib/christmasHubCard.js");
const { guideDiscoveryIndex } = await import("../lib/guideDiscoveryIndex.js");
const { resolveRailCity } = await import("../lib/locationHonesty.js");
// Reviewed code-overlay events (lib/floridaPulse20261223.js and lib/floridaPulse20261228.js, applied together by lib/floridaPulseOverlay.js) join live curated
// reads by design, so on dates they run they may sit beside the fixture rows.
const { FLORIDA_PULSE_2026_12_23_EVENTS } = await import("../lib/floridaPulse20261223.js");
const { FLORIDA_PULSE_2026_12_28_EVENTS } = await import("../lib/floridaPulse20261228.js");
const OVERLAY_SLUGS = new Set([...FLORIDA_PULSE_2026_12_23_EVENTS, ...FLORIDA_PULSE_2026_12_28_EVENTS].map(e => e.slug));
const railCalls = [];
let proofLookup = () => Promise.resolve([]);
const proofCalls = [];
function Home() { return React.createElement("main", { id: "fixture-home-shell" }, "Home shell"); }
function compile(source, dependencies) {
  const compiled = ts.transpileModule(source, { compilerOptions: {
    module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.React, jsxFactory: "React.createElement", target: ts.ScriptTarget.ES2022,
  } }).outputText;
  const module = { exports: {} };
  new Function("require", "module", "exports", "React", compiled)(name => {
    if (!(name in dependencies)) throw new Error("Unmodelled homepage dependency: " + name);
    return dependencies[name];
  }, module, module.exports, React);
  return module.exports;
}
const veil = compile(read("app/components/ProofVeil.js"), { react: React });
const deps = {
  react: React,
  "./home": { default: Home },
  "./homeHeading.module.css": { default: { heading: "fixture-home-heading" } },
  "./components/SiteDaySeed": { default: function SiteDaySeed() {} },
  "./components/HomeShellStyles": { default: function HomeShellStyles() { return null; } },
  // Weekly email signup: a static server form passed into <Home> as markup; no data read.
  "./components/NewsletterSignup": { default: function NewsletterSignup() { return null; } },
  // Plan this with friends (2026-12-11): a static server link into Group Vote passed into <Home> as markup; no data read.
  "./components/PlanWithFriends": { default: function PlanWithFriends() { return null; } },
  // The snowman (2026-12-22): client-only, renders nothing on the server.
  "./components/SnowmanVisitLoader": { default: function SnowmanVisitLoader() { return null; } },
  // The seasonal sky (2026-12-29): client-only, decides in the browser after load, renders nothing on the server.
  "./components/HomeSeasonBackdropLoader": { default: function HomeSeasonBackdropLoader() { return null; } },
  "../lib/floridaWeekend.js": { FLORIDA_WEEKEND_PATH: "/florida/this-weekend" },
  "../lib/siteTime": siteTime,
  "../lib/posterSeasons.js": await import("../lib/posterSeasons.js"),
  "./components/ProofVeil": veil,
  "../lib/locationHonesty": { homeProofCopy: () => ({ kicker: "Example", heading: "Fixture proof", sub: "Verified control" }) },
  "../lib/landing": { rankedFor: (...args) => { proofCalls.push(args); return proofLookup(); }, whyLine: place => `About ${place.name}` },
  "../lib/cultureNotes": { TOWN_PROFILES: {} },
  "../lib/cultureHubs": { TOWN_HUBS: {} },
  "../lib/guides": { GUIDES: [] },
  "../lib/guideLifecycle": { currentGuides: rows => rows },
  "../lib/localEdit": { localEditIndex: rows => rows },
  "../lib/thisWeekEventsServer": server,
  "../lib/guideDiscoveryIndex": { guideDiscoveryIndex },
  "../lib/thisWeekEvents": { weeklyTrendGuideCard },
  "../lib/christmasHubCard": { christmasHubStripCard },
  "../lib/floridaIntelligenceServer": { readFloridaIntelligence: async () => null },
  "../lib/homeSeo": await import("../lib/homeSeo.js"),
  "../lib/railsData": { railMenuData: async slug => {
    railCalls.push(slug);
    if (resolveRailCity(slug, {}) !== null) throw new Error("Unexpected location-specific homepage work");
    return { covered: false, places: {} };
  } },
};
const Page = compile(read("app/page.js"), deps).default;
const homeProps = tree => React.Children.toArray(tree.props.children).find(child => child.type === Home)?.props;

// AbortSignal.timeout is unref'd; the real server keeps the event loop alive.
const keepAlive = setInterval(() => {}, 1000);
try {
  // `next build` (2026-11-27): the build-phase skip must happen OUTSIDE the
  // hourly data cache. Inside it, every deploy stored an empty success for
  // today's key and the homepage strip stayed blank for up to an hour, and
  // the first regeneration read that stale [] back. Executed, not grepped.
  process.env.NEXT_PHASE = "phase-production-build";
  const buildRows = await server.thisWeekEventsForHome(siteTime.siteTodayStr());
  delete process.env.NEXT_PHASE;
  ok(Array.isArray(buildRows) && buildRows.length === 0 && requests.length === 0,
    "a build-phase homepage read returns no strip without touching Supabase");
  ok(writes.length === 0 && entries.size === 0,
    "a build-phase homepage read never writes an empty success into the hourly data cache");
  const started = Date.now();
  const stalled = homeProps(await Page());
  const elapsed = Date.now() - started;
  ok(stalled && Array.isArray(stalled.thisWeekEvents) && stalled.thisWeekEvents.length === 0,
    "the cold stalled optional strip settles into the existing empty fallback");
  ok(elapsed < 6000, `the actual cold Page settles before the unchanged 6s homepage probe (observed ${elapsed}ms)`);
  ok(requests.length > 0 && requests.every(request => request.url.includes("/rest/v1/wf_events?") && request.cache === "no-store"),
    "the cold Page executes real SDK live reads instead of skipping its dependency");
  ok(new Set(requests.map(request => request.signal)).size === 1 && requests[0]?.signal.aborted,
    "all SDK attempts share the expired overall signal; retries cannot reset the deadline");
  ok(writes.length === 0 && entries.size === 0, "an unavailable read never populates the hourly data cache with an empty success");

  const today = siteTime.siteTodayStr();
  fixture = [1, 2].map(i => ({
    event_id: "homepage-control-" + i, slug: "homepage-control-" + i, event_name: "Control event " + i,
    event_status: "scheduled", source_tier: 2, verification_confidence: "high", card_hook: "Verified control.",
    city: "Sarasota", state: "FL", lat: 27.3, lng: -82.5,
    start_date: addDaysStr(today, i), end_date: addDaysStr(today, i), select_nights: false, hero_image: "/control.webp",
  }));
  const beforeHealthy = requests.length;
  mode = "healthy";
  const healthy = homeProps(await Page());
  ok(requests.length === beforeHealthy + 1, "a healthy cold read requires exactly one SDK fetch");
  const expectedHub = christmasHubStripCard(today);
  const healthyCards = expectedHub ? healthy.thisWeekEvents.slice(1) : healthy.thisWeekEvents;
  const healthyEvents = healthyCards.filter(card => !OVERLAY_SLUGS.has(card.slug));
  // Both fixtures, in any order: the strip deals one card per day before any
  // day's second, so a fixture sharing a busy day with higher-ranked overlay
  // events (Dec 31 NYE picks) lands after a fixture on a quieter later day.
  // Checking position made this guard fail on 2026-12-30 with correct output.
  const healthySlugs = healthyEvents.map(card => card.slug).sort();
  ok(healthy?.thisWeekEvents && healthyEvents.length === 2 && healthySlugs.join("|") === fixture.map(f => f.slug).sort().join("|"),
    "the actual healthy Page receives both verified event cards, never an empty-success strip");
  ok(healthyCards.every(card => card.slug && (fixture.some(f => f.slug === card.slug) || OVERLAY_SLUGS.has(card.slug))),
    "the healthy strip holds only the verified rows and reviewed overlay events, nothing else");
  ok(!expectedHub || (healthy.thisWeekEvents[0]?.hub === true && healthy.thisWeekEvents[0]?.href === expectedHub.href && healthy.thisWeekEvents.length === 1 + healthyCards.length && !healthyCards.some(card => card.hub)),
    "when the Christmas poster is in season the hub card leads those events and is absent otherwise");
  ok(writes.length === 1 && writes[0].value.revalidate === 3600 && writes[0].options.tags.includes("curated-events"),
    "healthy rows retain the existing hourly tagged cache");
  const beforeWarm = requests.length;
  mode = "stall";
  const warm = homeProps(await Page());
  ok(requests.length === beforeWarm && JSON.stringify(warm?.thisWeekEvents) === JSON.stringify(healthy.thisWeekEvents),
    "warm cached event cards survive unavailable transport without another upstream call");
  ok(railCalls.length === 3 && railCalls.every(slug => slug === null), "all three actual Page calls retain the city-neutral rail path");

  // Render the actual Page/HomeProof/ProofVeil with Next's Fizz renderer.
  // Control only ranking IO and unrelated shell content. A delayed proof must
  // not delay the shell or emit a second segment that needs $RS to fill an
  // already-emitted wrapper (the production S:1/P:1 failure topology).
  let releaseProof;
  const proofPending = new Promise(resolve => { releaseProof = resolve; });
  proofLookup = () => proofPending;
  const bounded = async (promise, label) => {
    let timer;
    try { return await Promise.race([promise, new Promise((_, reject) => { timer = setTimeout(() => reject(new Error(label)), 2000); })]); }
    finally { clearTimeout(timer); }
  };
  // Fizz only flushes incomplete boundaries for a hydratable document. Match
  // Next's document/bootstrap shape; fragment-only static rendering waits for
  // all data and would test a different protocol.
  const documentTree = tree => React.createElement("html", null, React.createElement("head"), React.createElement("body", null, tree));
  const render = tree => renderToReadableStream(documentTree(tree), { bootstrapScripts: ["/fixture-next-entry.js"] });
  const pageTree = await bounded(Page(), "optional proof delayed Page's shell");
  ok(proofCalls.length === 0, "Page does not pre-await or initiate optional proof IO before returning the shell");
  const stream = await bounded(render(pageTree), "optional proof delayed the document stream");
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let html = decoder.decode((await bounded(reader.read(), "optional proof delayed the first shell bytes")).value);
  ok(html.includes('id="fixture-home-shell"') && !html.includes("Fixture proof"), "real renderer flushes the shell while proof IO is still pending");
  releaseProof([1, 2, 3, 4, 5, 6].map(id => ({ id: `proof-${id}`, name: `Place ${id}` })));
  for (;;) { const chunk = await reader.read(); if (chunk.done) break; html += decoder.decode(chunk.value, { stream: true }); }
  ok(html.includes("Fixture proof") && html.includes("About Place 5") && !html.includes("Place 6"), "completed streamed proof retains its heading, explanations and five-place limit");
  ok(html.includes('/?q=Place%201') && html.includes('aria-label="Example Wayfind picks"'), "completed proof retains its search links and landmark");
  ok(!/\$RS\(/.test(html) && !/id="P:/.test(html), "resolved proof wrapper emits no nested segment swap or placeholder");
  ok(/\$RC\(/.test(html), "outer Suspense still completes its independent streamed boundary");
  ok(proofCalls.length === 1 && JSON.stringify(proofCalls[0]) === JSON.stringify(["things-to-do", "sarasota"]), "proof retains exactly one unchanged ranking call");
  for (const lookup of [() => Promise.resolve([]), () => Promise.reject(new Error("fixture proof unavailable"))]) {
    proofLookup = lookup;
    const emptyStream = await render(await Page());
    const emptyHtml = await new Response(emptyStream).text();
    ok(emptyHtml.includes('id="fixture-home-shell"') && !emptyHtml.includes("Fixture proof") && !/\$RS\(/.test(emptyHtml), "empty or failed optional proof preserves the shell without partial proof markup");
  }
} finally { clearInterval(keepAlive); }

if (fails) { console.error(`check-homepage-events-deadline: FAIL (${fails}/${pass + fails})`); process.exit(1); }
console.log(`check-homepage-events-deadline: OK (${pass} assertions; actual Page, Next cache, SDK, deadline and healthy content)`);
