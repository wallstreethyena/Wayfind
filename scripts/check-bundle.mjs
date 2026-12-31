// Deploy gate (July 2026 decomposition, G0): the homepage JS budget, measured
// from the real build output so the decomposition's savings can never silently
// regress. Reads .next/app-build-manifest.json (run after `next build`; wired
// into audit:regression, which builds first) and gzips every JS asset the "/"
// route ships. Two budgets, both ratcheted DOWN as G1–G4 extract code out of
// the eager route chunk — raising either number back up is a product decision,
// not a fix:
//   G0 baseline (v5.44): route chunk 172.4 KB gz, total 321.1 KB gz.
// Ratchet plan: G1 (screens) ≈ −18, G2 (sheets) ≈ −18, G3 (detail) ≈ −27,
// G4 (map shell/experience/intro) ≈ −17 — all from the route chunk.
import { readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { fileURLToPath } from "node:url";
import { scanBuiltRegexes } from "./lib/browserRegexCompatibility.mjs";
import { brokenCss, scanBuiltPages } from "./lib/builtCssCheck.mjs";
import { runFunctionSizeGate } from "./check-function-size.mjs";
import { formatCriticalRouteReport, measureCriticalRouteBundles } from "./lib/criticalRouteBundles.mjs";

// ─── v7.29: THIS GUARD WAS NEVER RUNNING, AND IT HAD BEEN RED FOR MONTHS ────
// It was wired ONLY into `npm run audit:regression`, which nothing runs
// automatically and which is absent from scripts/guards.txt. Measured on a
// pristine clone of origin/main on 2026-08-12: route chunk 212.0KB against the
// 175 below, total 535.8KB against the 325 — i.e. the deploy gate had been
// failing silently for long enough that nobody knew it existed.
//
// So it is now `postbuild` in package.json: it runs on every real build, which
// is the only version of a deploy gate worth having.
//
// AND THE NUMBERS ARE RE-BASED TO THE HONEST CURRENT ONES. Leaving them at
// 175/325 would mean wiring in a gate that fails on the first deploy, which is
// how a guard gets commented out instead of fixed. These are RATCHETS: they may
// only ever be lowered. The targets that produced 175/325 are still the right
// targets — app/home.js is 388KB parsed and 58% of the route chunk, the guide
// corpus rides along via LocalEdit, and lib/trendTaxonomy.js reaches the client
// through the Exploding rail. Each of those lands as its own step DOWN.
// THE 175 IS MET AGAIN. It was set as a target during the July decomposition and
// had been failing at 212.0KB on main ever since, unseen. Splitting the guide
// corpus out of LocalEdit (lib/localEdit.js — the corpus reached the client to
// compute a read-time label) and putting ThingsToDoList behind next/dynamic took
// the route chunk to 165.6KB, so the original number is restored rather than
// left at the loosened 215 this file briefly carried.
//
// The total is 500 and not 325: 325 was never grounded in a measurement, and
// 490.0KB is what the route honestly weighs today. RATCHETS — lower only. The
// next real lever is app/home.js itself (388KB parsed, still the majority of
// the route chunk) and lib/trendTaxonomy.js reaching the client through the
// Exploding rail.
const ROUTE_CHUNK_BUDGET_KB = 175; // static/chunks/app/page-*.js, gzipped. RATCHET: lower only.
// 2026-11-05: 504 -> 492. #2197 raised 501 -> 504 to unblock production when
// the homepage measured 501.1KB on Vercel; later code splits brought it to
// 488.1KB on Vercel (488.0 here), so the raise is no longer needed and the
// ratchet comes back down to measured + 4KB.
const TOTAL_BUDGET_KB = 489;       // every JS asset for route "/", gzipped.  RATCHET: lower only.
// 2026-11-12 owner decision (Gabe, in chat): raised 492 -> 494 so the eight
// Christmas creator reels (PR #2418) ship; main sat at 490.9KB with 1.1KB headroom.
// 2026-11-12, same day: 494 -> 489 after the browser Buffer polyfill left
// every client bundle (next.config.js webpack hook; 484.4KB here), measured + ~4.6KB.
//
// FIRST LOAD (2026-11-12). The "/page" list above is NOT everything a visitor
// downloads: the root layout's chunks load on every page too, and ~70KB of
// them (the Supabase client among them) never appeared in "/page", so this
// gate could not see them. FIRST_LOAD is the de-duplicated union of "/page"
// and "/layout", which is what the browser actually fetches for "/". Measured
// 553.5KB here after the polyfill removal (2026-11-12); main grew to 564.0KB by
// 2026-11-14 before this landed, so the budget is set at that measurement + ~5KB.
//
// 2026-11-28 (owner ask: "is there a permanent fix to the size issue?"). The
// root layout statically imported lib/supabase.js through PostHogProvider.js
// and NativeShellInit.js, so the whole Supabase client (auth-js GoTrueClient,
// postgrest, storage, realtime, phoenix: 53.2KB gz) rode in the first load of
// EVERY page, although app/home.js had already moved its own use behind
// lib/lazySupabase.js. Both now load it after the page opens, and
// scripts/check-home-eager-supabase.mjs walks the layout's client graph too,
// so it cannot come back. Measured 567.9KB -> 514.7KB here. 545 locks 24KB of
// that win and keeps ~30KB of real room, about a month of homepage growth at
// the Nov 12-28 rate, so ordinary features stop colliding with the gate.
const budgets = JSON.parse(readFileSync(new URL("../ops/performance-budgets.json", import.meta.url), "utf8"));
const FIRST_LOAD_BUDGET_KB = 545;  // Existing homepage ratchet, locked by test-sentry-lazy.
if (budgets.routes?.["/"]?.initialJsLimitKiB !== FIRST_LOAD_BUDGET_KB) {
  throw new Error(`The central homepage budget must match the existing ${FIRST_LOAD_BUDGET_KB} KiB ratchet`);
}
const WARN_HEADROOM_KB = 2;        // print a loud warning below this. See below.
const FIRST_LOAD_WARN_HEADROOM_KB = 8; // shout well before the first-load gate turns red.
// ONE ENFORCED NUMBER (2026-11-28). TOTAL_BUDGET_KB above measures only the
// "/page" half of what a visitor downloads. FIRST_LOAD is the union of "/page"
// and "/layout", so every byte that grows TOTAL grows FIRST_LOAD by the same
// amount: TOTAL is a strict subset and adds no protection, only a second,
// tighter tripwire (1.9KB of room on 2026-11-28) that kept blocking work the
// honest number had room for. It is still measured and printed on every build
// so the split stays visible; FIRST_LOAD is the gate.
const TOTAL_IS_ENFORCED = false;
// DEPLOYS ARE NOT THE PLACE TO FAIL ON A FEW HUNDRED BYTES (2026-11-28). The
// size budget is enforced on the PR (guards.yml "Homepage bundle ratchet",
// part of the one required check, with the CI margin below). Vercel's build
// bakes in production env values the CI build does not have, so it measures
// slightly more for the same tree; on 2026-11-28 #2909 passed every PR check
// and then failed the production build 0.1KB over, which blocked every later
// deploy, fixes included. On Vercel an overage up to VERCEL_DRIFT_KB is
// therefore a loud warning, not a failed deploy. A larger overage (something
// that skipped the PR gate) still fails the build.
const VERCEL_DRIFT_KB = 2.0;
// Vercel's gzip has measured up to ~0.6KB more than this machine for the same
// tree (500.9 here vs 501.1 on Vercel for #2190, 2026-11-04, which failed six
// production deploys in a row). In CI the gate therefore keeps this margin, so
// a PR that passes here cannot die on Vercel's measurement after merge. Only
// GitHub Actions applies it: Vercel also sets CI, and the margin must never
// block a production build whose own measurement is under budget.
const CI_GAP_KB = 1.0;
// ─── WHY 500, AND WHY THIS GATE STARTED BLOCKING EVERYTHING (2026-08-26) ────
// #950 set 496 from a LOCAL measurement of 495.2 — 0.8KB of headroom, which
// looked generous and was not, for two reasons nobody had measured:
//
//   1. DRIFT. Ordinary work moved main to 495.9 within days. Nothing regressed;
//      a homepage simply accretes.
//   2. ENVIRONMENT. gzip output is not portable. Vercel measured a comparable
//      tree at 496.1 while local said 495.7 — a ~0.4-0.6KB gap between zlib
//      builds. On an 0.8KB budget that gap IS the budget.
//
// Net: a gate with tens of BYTES of headroom stopped measuring the code and
// started measuring which machine ran it. Four PRs (#951, #955, #956, #957)
// died on it, including #956 whose only job was to fix a live ErrorBoundary
// crash. A deploy gate that blocks an outage fix over 100 bytes is not
// protecting the product; it is the outage.
//
// And the obvious escape route does not exist: removing 12.9KB of provably
// unreferenced source from app/home.js moved this number by TEN BYTES, because
// webpack had already tree-shaken all of it. Dead code is not the lever. The
// only real lever is moving LIVE code off the client, and app/home.js at 388KB
// parsed is that whole job.
//
// 500 was the pre-#950 value and still a large ratchet DOWN from the 535.8
// this gate was silently failing at for months. Lower it again when live code
// leaves the client — but keep >=2KB of headroom, because gzip is
// environment-dependent and a budget without slack measures the weather.
//
// v8.63, same day: the CSS-comment strip (below) freed 7.2KB — measured
// 488.8 at level 6. 493 locks ~6KB of that win while keeping 4.2KB of
// headroom, honoring both halves of the lesson above: real savings ratchet
// down, and the slack floor stays comfortably above 2KB.
// 2026-08-26: CULTURE corpus left the homepage client (lib/cultureCorpus.js).
// Measured 495.2KB gz after the split. 496 locked the savings; 500 was the
// previous ratchet that #949 died against (500.1).
// 2026-08-26 (v8.63): 15.5KB of PROSE COMMENTS were shipping inside the CSS
// template strings of app/components/css.js — a template literal is not
// minified, so every /* rationale */ block rode to every visitor. Stripped
// (git history keeps the prose; the guards keep the rules) and measured
// 488.8KB gz. 493 locked it (see above); check-css-comment-bytes.mjs stops the creep-back.
//
// v8.91 (2026-08-29): the 10pm tonight-leads split adds a fifth rail band.
// Measured 492.7KB gz here; CI on the first push reported 493.1 against the
// 493 ratchet — 100 bytes, the exact "gate measuring the machine" failure
// this comment exists for. Owner cap for that PR is 496. 496 restores the
// >=2KB slack floor (3.3KB here; gzip drift is ~0.5KB). Lower again when
// live code leaves the client.
//
// 2026-08-31: HomeAside, BestNearby and CreatorFinds were all deliberately
// unmounted from "/" but remained eager imports. Removing those unreachable
// module edges moved the measured total from 494.8KB to 486.2KB gzipped and
// Next's reported first-load JS from 505KB to 496KB. 492 locks 4KB of that
// real reduction while retaining 5.8KB of local headroom for zlib drift.
//
// 2026-09-07 security upgrade: Next 14.2.35 -> 15.5.25 moved the same route to
// 495.2KB gz while removing the browser Places SDK and direct provider paths.
// 498 is a bounded framework-security allowance with 2.8KB local headroom;
// it does not excuse adding product code. Ratchet it down after the remaining
// Next/Sentry major upgrade or the next real client extraction.
//
// 2026-10-26: brand collapse and the detail photo gallery are live on the
// homepage client (dedupePlaces, rankRailPlaces, and the healed photo list).
// GitHub guards and a local level-6 gzip both measured 498.9KB, 932 bytes
// over 498. 501 puts back the >=2KB slack floor. Lower it when that live
// code leaves the client.
//
// 2026-11-04: the same route measured 500.9KB gz locally and 501.1KB on the
// Vercel build of #2190 (creator-intake videos in the homepage chunk, plus
// zlib drift). 501 had 0.1KB of local headroom, so the deploy gate was
// measuring the machine again. 504 restores about 3KB locally and about 2KB
// on Vercel. Lower it when live code leaves the client.

const fail = (m) => { console.error("check-bundle: FAIL — " + m); process.exit(1); };

let manifest;
try {
  manifest = JSON.parse(readFileSync(new URL("../.next/app-build-manifest.json", import.meta.url), "utf8"));
} catch {
  fail("cannot read .next/app-build-manifest.json — run `next build` first (audit:regression does)");
}
const assets = (manifest.pages && manifest.pages["/page"]) || [];
if (!assets.length) fail('route "/" ("/page") missing from app-build-manifest.json');
const buildDirectory = fileURLToPath(new URL("../.next", import.meta.url));
let criticalRoutes;
try {
  criticalRoutes = measureCriticalRouteBundles(buildDirectory, manifest, budgets);
  const release = process.env.GITHUB_SHA || process.env.VERCEL_GIT_COMMIT_SHA || null;
  const report = formatCriticalRouteReport(criticalRoutes, release);
  writeFileSync(new URL("../.next/wayfind-critical-route-js.json", import.meta.url), JSON.stringify(report, null, 2) + "\n");
} catch (error) {
  fail(error.message);
}

// The homepage must stay an hourly ISR page (scripts/lib/homeIsr.mjs). A
// Dynamic "/" re-renders on every visit and blew the 3s homepage budget.
{
  const { homeIsrStatus } = await import("./lib/homeIsr.mjs");
  let prerender = null;
  try { prerender = JSON.parse(readFileSync(new URL("../.next/prerender-manifest.json", import.meta.url), "utf8")); } catch {}
  const home = homeIsrStatus(prerender);
  if (!home.ok) fail(home.reason);
  console.log(`check-bundle: homepage is ISR, revalidate ${home.revalidate}s`);
}

let total = 0, routeChunk = 0, routeChunkName = null;
for (const f of assets) {
  if (!f.endsWith(".js")) continue;
  // level pinned: gzipSync's default is whatever the running zlib calls default,
  // which is exactly the portability problem documented above.
  const gz = gzipSync(readFileSync(new URL("../.next/" + f, import.meta.url)), { level: 6 }).length;
  total += gz;
  if (/^static\/chunks\/app\/page-/.test(f)) { routeChunk = gz; routeChunkName = f; }
}
if (!routeChunkName) fail("no static/chunks/app/page-*.js in the route's assets");
const firstLoad = criticalRoutes.find(({ route }) => route === "/").initialJsBytes;
if (firstLoad < total) fail(`first load ${firstLoad}B is smaller than the "/page" share ${total}B`);
const pageFiles = new Set(assets.filter((file) => file.endsWith(".js")));
const layoutOnly = [...new Set(manifest.pages["/layout"])].filter((file) => file.endsWith(".js") && !pageFiles.has(file));
if (layoutOnly.length && firstLoad === total) fail(`the root layout ships ${layoutOnly.length} JS file(s) of its own, but none were added to first load`);

const kb = (n) => (n / 1024).toFixed(1);
for (const metric of criticalRoutes) {
  const cap = metric.initialJsLimitBytes === null ? "baseline pending" : `limit ${kb(metric.initialJsLimitBytes)} KiB`;
  console.log(`check-bundle: ${metric.route} initial JS ${kb(metric.initialJsBytes)} KiB gzip, ${cap}, target ${kb(metric.initialJsTargetBytes)} KiB`);
  if (metric.route !== "/" && metric.overLimit) {
    fail(`${metric.route} initial JS exceeds its budget: ${kb(metric.initialJsBytes)} KiB > ${kb(metric.initialJsLimitBytes)} KiB`);
  }
}
const over = [];
if (routeChunk > ROUTE_CHUNK_BUDGET_KB * 1024) over.push(`route chunk ${kb(routeChunk)}KB gz > budget ${ROUTE_CHUNK_BUDGET_KB}KB (${routeChunkName})`);
if (TOTAL_IS_ENFORCED && total > TOTAL_BUDGET_KB * 1024) over.push(`total route JS ${kb(total)}KB gz > budget ${TOTAL_BUDGET_KB}KB`);
const firstLoadOverKb = (firstLoad - FIRST_LOAD_BUDGET_KB * 1024) / 1024;
if (firstLoadOverKb > 0) over.push(`first load JS (page + layout) ${kb(firstLoad)}KB gz > budget ${FIRST_LOAD_BUDGET_KB}KB`);
const onVercel = process.env.VERCEL === "1";
if (over.length) {
  // Only size overages reach here; the ISR, Buffer, regex and function-size
  // checks below stay fatal everywhere.
  const routeOver = routeChunk > ROUTE_CHUNK_BUDGET_KB * 1024;
  if (onVercel && !routeOver && firstLoadOverKb <= VERCEL_DRIFT_KB) {
    console.warn(`check-bundle: WARNING (Vercel, not failing the deploy) — ${over.join("; ")}. ` +
      `The PR gate measured this tree under budget; Vercel's build measures up to ${VERCEL_DRIFT_KB}KB more. Move live code off first paint before the next feature lands.`);
  } else {
    fail(over.join("; ") + ". Split or lazy-load live homepage code (next/dynamic, a dynamic import() after the page opens) instead of raising the budget; raising it is a product decision.");
  }
}
const headroomKb = (TOTAL_BUDGET_KB * 1024 - total) / 1024;
const firstLoadHeadroomKb = (FIRST_LOAD_BUDGET_KB * 1024 - firstLoad) / 1024;
if (process.env.GITHUB_ACTIONS === "true" && firstLoadHeadroomKb < CI_GAP_KB) {
  fail(`first load JS ${kb(firstLoad)}KB gz leaves ${firstLoadHeadroomKb.toFixed(1)}KB under the ${FIRST_LOAD_BUDGET_KB}KB budget, inside the ${CI_GAP_KB}KB CI margin. ` +
    "Vercel's build measures slightly more than CI, so this would pass here and land at the limit in production. " +
    "Split or lazy-load live homepage code (next/dynamic, a dynamic import() after the page opens) instead of raising the budget; raising it is a product decision.");
}
console.log(`check-bundle: ${over.length ? "WARN" : "OK"} — first load (page + layout) ${kb(firstLoad)}KB gz (budget ${FIRST_LOAD_BUDGET_KB}, enforced), headroom ${firstLoadHeadroomKb.toFixed(1)}KB; route chunk ${kb(routeChunk)}KB gz (budget ${ROUTE_CHUNK_BUDGET_KB}); "/page" share ${kb(total)}KB gz (reported${TOTAL_IS_ENFORCED ? `, budget ${TOTAL_BUDGET_KB}` : ", part of first load"}${TOTAL_IS_ENFORCED ? `, headroom ${headroomKb.toFixed(1)}KB` : ""})`);
// The margin is PRINTED on every build, and shouts before it becomes fatal.
// The 2026-08-26 failure mode was that this gate went from "fine" to "blocks an
// outage fix" with no warning in between, because nobody could see the trend.
if (firstLoadHeadroomKb < FIRST_LOAD_WARN_HEADROOM_KB) {
  console.warn(`check-bundle: WARNING — only ${firstLoadHeadroomKb.toFixed(1)}KB of first-load headroom (want >=${FIRST_LOAD_WARN_HEADROOM_KB}KB).`);
  console.warn("  Move LIVE code off first paint (next/dynamic, a dynamic import() after the page opens) before the next feature hits the gate.");
}
if (TOTAL_IS_ENFORCED && headroomKb < WARN_HEADROOM_KB) {
  console.warn(`check-bundle: WARNING — only ${headroomKb.toFixed(1)}KB of "/page" headroom (want >=${WARN_HEADROOM_KB}KB).`);
}

// Check all shipped chunks, including lazy and third-party modules. SWC can
// turn a regex literal into RegExp("..."); both forms must remain Safari-safe.
// No Buffer polyfill in the browser (2026-11-12, next.config.js webpack hook).
// Positive control first: the probe is a string from Next's own compiled
// polyfill, so it must be found there, or the scan below proves nothing.
const { bufferPolyfillChunks, unguardedBufferUses, BUFFER_POLYFILL_PROBE } = await import("./lib/clientBufferScan.mjs");
const nextBuffer = readFileSync(fileURLToPath(new URL("../node_modules/next/dist/compiled/buffer/index.js", import.meta.url)), "utf8");
if (!nextBuffer.includes(BUFFER_POLYFILL_PROBE)) fail("buffer polyfill probe no longer matches next/dist/compiled/buffer; update BUFFER_POLYFILL_PROBE");
const chunksDir = fileURLToPath(new URL("../.next/static/chunks", import.meta.url));
const polyfilled = bufferPolyfillChunks(chunksDir);
if (polyfilled.length) fail(`the Buffer polyfill is back in ${polyfilled.length} browser chunk(s): ${polyfilled.slice(0, 3).join(", ")}. Some client code names \`Buffer\`; guard it (typeof Buffer / TextEncoder / atob) or keep it server only`);
const unguarded = unguardedBufferUses(chunksDir);
if (unguarded.length) fail(`browser code uses \`Buffer\` with no guard, which throws in the browser now that the polyfill is gone: ${unguarded.slice(0, 3).map((u) => u.file + " … " + u.snippet).join(" | ")}`);
console.log("check-bundle: no Buffer polyfill in any browser chunk, and every browser use of Buffer is guarded");

// The CSS inside the built pages is still whole (2026-12-31: the minifier cut a hole in the home stylesheet and the home
// page went live unstyled while every source check was green). Controls first: the real break is caught, good CSS passes.
if (!brokenCss("a{b:c}@media(min-width:900@media(max-width:899px){.x{y:z}}")) fail("the built CSS check no longer catches the 2026-12-31 break");
if (brokenCss('@media(min-width:900px){.a:not(.b)>c{d:url(data:x;y)}}.e:before{content:"}{"}')) fail("the built CSS check rejects good CSS");
const builtCss = scanBuiltPages(fileURLToPath(new URL("../.next/server/app", import.meta.url)));
if (!builtCss.home.includes(".wf-search-row{") || !builtCss.home.includes(".wf-search-ask{")) fail("the built home page (index.html) does not carry its search box styles; without them the home page shows unstyled");
if (builtCss.issues.length) fail("broken CSS in the built pages, so the browser drops the rest of that stylesheet: " + JSON.stringify(builtCss.issues.slice(0, 5)));
console.log(`check-bundle: CSS whole in ${builtCss.sheets} inline stylesheets across ${builtCss.pages} built pages`);

const compatibility = scanBuiltRegexes(fileURLToPath(new URL("../.next/static/chunks", import.meta.url)));
if (compatibility.issues.length) fail("Safari-incompatible lookbehind in browser chunks: " + JSON.stringify(compatibility.issues));
console.log(`check-bundle: browser regex compatibility OK — ${compatibility.files} built chunks checked`);

// Every server function under Vercel's 250 MiB size limit, measured from this
// same build output (scripts/check-function-size.mjs). It lives here because
// this file is the one post-build step BOTH shipping paths run: GitHub's
// `guards` job ("Homepage bundle ratchet", after its `npx next build`) and
// Vercel's `npm run build` (postbuild). 2026-11-11: an oversized
// /api/og/movie passed every check and then failed three production deploys.
const fnSize = runFunctionSizeGate(fileURLToPath(new URL("../.next", import.meta.url)));
for (const line of fnSize.lines) (fnSize.ok ? console.log : console.error)(line);
if (!fnSize.ok) process.exit(1);
