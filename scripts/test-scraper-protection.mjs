#!/usr/bin/env node
// scripts/test-scraper-protection.mjs — the 2026-11-09 scraper protections.
//
// Evidence (Vercel observability, wf_spend_ledger, PostHog; see the PR body):
// provider_viator hit 1,000/1,000 at 2026-11-05 02:31 UTC and details_enterprise
// hit 988/988 at 2026-11-03 11:53 UTC, with crawlers, page-speed robots,
// headless browsers and Tencent cloud clients behind a large share of the
// paid-route traffic. This guard pins four promises:
//   1. automation never buys a NEW Viator or Google Places call, while real
//      browsers, in-app browsers and every cached answer are unaffected;
//   2. HTTP libraries and empty User-Agents are refused on same-origin JSON
//      routes, never on images, 302 navigations or pages (link previews and
//      search crawlers keep working);
//   3. a shared Viator answer is reused across lambdas, and a non-answer
//      (denied grant, error) is never stored;
//   4. affiliate reporting gets one honest flag, counted_click.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { automatedSpendReason, isAutomatedSpendCaller } from "../lib/automatedCaller.js";
import { guardPaidRoute, isScraperLibraryUa, PLACES_DETAILS_RL, VIATOR_RAIL_RL } from "../lib/apiGuard.js";
import { viatorShared, readViatorShared, writeViatorShared } from "../lib/viatorSharedCache.js";
import { isCountableClick } from "../lib/countableClick.js";
import { commercePayload } from "../lib/commerce.js";
import { VIATOR_PROVIDER_STATES } from "../lib/viatorProviderState.js";

let n = 0;
const ok = (cond, msg) => { assert.ok(cond, msg); n++; };
const H = (ua, extra = {}) => new Headers({ ...(ua == null ? {} : { "user-agent": ua }), ...extra });

const UA = {
  iphone: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.7 Mobile/15E148 Safari/604.1",
  chromeMac: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Safari/537.36",
  android: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Mobile Safari/537.36",
  instagram: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 400.0.0.0 (iPhone15,2; iOS 18_7; en_US)",
  pinterest: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [Pinterest/iOS]",
  fban: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [FBAN/FBIOS;FBAV/480.0.0]",
  googlebot: "Mozilla/5.0 (Linux; Android 6.0.1; Nexus 5X Build/MMB29P) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/148.0.0.0 Mobile Safari/537.36 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)",
  bingbot: "Mozilla/5.0 (compatible; bingbot/2.0; +http://www.bing.com/bingbot.htm)",
  fbhit: "facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)",
  twitterbot: "Twitterbot/1.0",
  slackbot: "Slackbot-LinkExpanding 1.0 (+https://api.slack.com/robots)",
  headless: "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/153.0.8010.0 Safari/537.36",
  lighthouse: "Mozilla/5.0 (Linux; Android 11; moto g power (2022)) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/136.0.0.0 Mobile Safari/537.36 Chrome-Lighthouse",
  photoMonitor: "WayfindPhotoMonitor/1.0 (+https://www.gowayfind.com)",
  python: "python-requests/2.32.3",
  go: "Go-http-client/2.0",
  curl: "curl/8.7.1",
};

// 1. Spend classifier.
for (const k of ["iphone", "chromeMac", "android", "instagram", "pinterest", "fban"]) {
  ok(automatedSpendReason(H(UA[k])) === null, `a person (${k}) may still spend`);
}
for (const k of ["googlebot", "bingbot", "fbhit", "twitterbot", "slackbot", "headless", "lighthouse", "photoMonitor", "python", "go", "curl"]) {
  ok(isAutomatedSpendCaller(H(UA[k])), `automation (${k}) never buys a new paid call`);
}
ok(automatedSpendReason(H(null)) === "no-user-agent", "a request with no User-Agent never spends");
ok(VIATOR_PROVIDER_STATES.includes("automated_caller"), "the tours route can name the automated refusal");

// 2. Edge refusal for HTTP libraries on same-origin JSON routes only.
const same = { "sec-fetch-site": "same-origin" };
const req = (path, ua, extra = {}) => new Request("https://www.gowayfind.com" + path, { headers: H(ua, { ...same, "x-forwarded-for": `203.0.113.${(n % 200) + 1}`, ...extra }) });
for (const k of ["python", "go"]) ok(isScraperLibraryUa(UA[k]), `${k} is a scraping library`);
ok(isScraperLibraryUa(""), "an empty User-Agent is refused on JSON routes");
for (const k of ["iphone", "chromeMac", "googlebot", "bingbot", "fbhit", "twitterbot", "slackbot", "curl", "headless"]) {
  ok(!isScraperLibraryUa(UA[k]), `${k} is not refused at the edge`);
}
{
  const r = guardPaidRoute(req("/api/viator/tours", UA.python), { denyScraperUa: true });
  ok(r && r.status === 403, "a forged same-origin python-requests call is refused");
  ok(guardPaidRoute(req("/api/viator/tours", UA.iphone), { denyScraperUa: true }) === null, "a same-origin browser call passes");
  ok(guardPaidRoute(req("/api/photo", UA.python), { rateLimitOnly: true, denyScraperUa: true }) === null,
    "image and 302 routes are never UA refused (rate limit only)");
}
{
  ok(PLACES_DETAILS_RL.limit >= 20 && VIATOR_RAIL_RL.limit >= 40, "per-route ceilings stay far above a person's use");
  const ip = { "x-forwarded-for": "198.51.100.77" };
  let last = null;
  for (let i = 0; i <= PLACES_DETAILS_RL.limit; i++) last = guardPaidRoute(req("/api/places/details", UA.iphone, ip), { routeLimit: PLACES_DETAILS_RL, denyScraperUa: true });
  ok(last && last.status === 429, "one IP is capped on /api/places/details after the route ceiling");
}
{
  // Load the real middleware with next/server stubbed (no Next runtime here).
  const guardUrl = new URL("../lib/apiGuard.js", import.meta.url).href;
  const mwSrc = readFileSync(new URL("../middleware.js", import.meta.url), "utf8")
    .replace(/^import \{ NextResponse \} from "next\/server";\n/m, 'const NextResponse = { next: () => new Response(null, { status: 200, headers: { "x-middleware-next": "1" } }) };\n')
    .replace('from "./lib/apiGuard"', `from "${guardUrl}"`);
  assert.ok(!/from "next\/server"/.test(mwSrc), "middleware stub applied");
  const { middleware } = await import("data:text/javascript," + encodeURIComponent(mwSrc));
  const mw = (path, ua, extra = {}) => {
    const r = new Request("https://www.gowayfind.com" + path, { headers: H(ua, { "x-forwarded-for": "192.0.2." + ((n++ % 200) + 1), ...extra }) });
    r.nextUrl = new URL(r.url);
    return middleware(r);
  };
  const passes = (res) => !res || res.status === 200 || res.headers.get("x-middleware-next") === "1";
  ok(passes(mw("/api/photo", UA.fbhit)), "facebookexternalhit still loads /api/photo previews");
  ok(passes(mw("/api/photo", UA.twitterbot)), "Twitterbot still loads /api/photo previews");
  ok(passes(mw("/api/viator/go", UA.googlebot)), "a crawler following a 302 is not refused at the edge");
  ok(passes(mw("/api/places/details", UA.iphone, same)), "a person's same-origin details call passes");
  ok(mw("/api/places/details", UA.python, same).status === 403, "python-requests is refused on details");
  ok(mw("/api/viator/tours", "", same).status === 403, "an empty User-Agent is refused on tours");
  ok(mw("/api/viator/tours", UA.go, same).status === 403, "Go-http-client is refused on tours");
}

// 3. Shared Viator cache.
{
  const store = new Map();
  const deps = { get: async (k) => (store.has(k) ? { v: store.get(k), stale: false } : null), set: async (k, v) => { store.set(k, v); }, timeoutMs: 50 };
  let loads = 0;
  const denied = await viatorShared("k1", 1000, async () => { loads++; return undefined; }, deps);
  ok(denied.value === undefined && store.size === 0, "a non-answer (denied grant, error) is never stored");
  const first = await viatorShared("k1", 1000, async () => { loads++; return { url: "https://www.viator.com/tours/x" }; }, deps);
  const second = await viatorShared("k1", 1000, async () => { loads++; return { url: "WRONG" }; }, deps);
  ok(first.source === "loader" && second.source === "shared" && second.value.url === first.value.url && loads === 2,
    "a stored answer is reused by the next caller without a new load");
  const nul = await viatorShared("k2", (v) => (v ? 1000 : 10), async () => null, deps);
  ok(nul.value === null && (await readViatorShared("k2", deps)).answer === null, "an honest empty answer is stored (short TTL)");
  const slow = await readViatorShared("k3", { get: () => new Promise(() => {}), timeoutMs: 20 });
  ok(slow === null, "a hung shared read fails open to the loader");
  await writeViatorShared("k4", undefined, 1000, deps);
  ok(!store.has("viator-shared|v1|k4"), "writeViatorShared refuses undefined");
}

// Source order: every paid Viator/Places caller reads the shared answer or
// refuses automation BEFORE it touches the ledger.
const src = (p) => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const before = (s, a, b, msg) => { const i = s.indexOf(a), j = s.indexOf(b); ok(i > -1 && j > -1 && i < j, msg); };
{
  const tours = src("app/api/viator/tours/route.js");
  before(tours, "readViatorShared(sharedKey(ck))", "providerSpendDecision(\"viator\")", "tours reads the shared answer before the ledger");
  before(tours, "automatedSpendReason(req.headers)", "providerSpendDecision(\"viator\")", "tours refuses automation before the ledger");
  ok(/"automated_caller", \{ headers: \{ "Cache-Control": "private, no-store" \} \}/.test(tours), "the automated empty answer is never CDN cached");
  const curated = src("app/api/viator/curated/route.js");
  before(curated, "readViatorShared(sharedCardKey(code))", "providerSpendAllow(\"viator\")", "curated reads the shared card before the ledger");
  before(curated, "if (automated) return null;", "providerSpendAllow(\"viator\")", "curated refuses automation before the ledger");
  ok(/automated && live\.some\(\(card\) => !card\)[\s\S]{0,200}private, no-store/.test(curated), "a degraded automated answer stays out of the warm cache and the CDN");
  const server = src("lib/viatorServer.js");
  before(server, "viatorShared(key,", "providerSpendAllow(\"viator\")", "culture SSR reads the shared product before the ledger");
  const guide = src("lib/guideProductResolveCache.js");
  ok(/shared\(key, GUIDE_PRODUCT_SHARED_TTL_MS/.test(guide) && /return out \|\| undefined/.test(guide), "guide products share resolved answers and never store a null");
  const details = src("app/api/places/details/route.js");
  before(details, "automatedSpendReason(req.headers)", "await spendAllowDetailsAtmosphere(legacySku) : await spendAllow(legacySku)", "places details refuses automation before the Google ledger");
  before(details, "kind === \"place\"", "automatedSpendReason(req.headers)", "owned and cached identities are still served to every caller first");
}

// 4. Countable clicks.
ok(isCountableClick({ trafficClass: "human", clickProof: "client_click_id" }), "a human tap with a click id counts");
ok(isCountableClick({ trafficClass: "human", clickProof: "direct_link" }), "a bio or newsletter link counts");
ok(!isCountableClick({ trafficClass: "human", clickProof: "none" }), "a human-classed request with no proof does not count");
ok(!isCountableClick({ trafficClass: "crawler", clickProof: "first_party_cookie" }), "a crawler never counts");
ok(!isCountableClick({ trafficClass: "automation", clickProof: "client_click_id" }), "our own automation never counts");
{
  const base = { provider: "viator", offer_id: "1234P5", surface: "guide", content_id: "x", click_id: "abcdefgh12" };
  const started = commercePayload("provider_redirect_started", { ...base, traffic_class: "human", click_proof: "first_party_cookie" });
  ok(started.counted_click === true, "provider_redirect_started carries counted_click");
  const bare = commercePayload("provider_redirect_started", { ...base, traffic_class: "human", click_proof: "none" });
  ok(bare.counted_click === false, "an unproven redirect is stamped counted_click=false");
  const refused = commercePayload("provider_redirect_refused", { ...base, traffic_class: "crawler" });
  ok(!("counted_click" in refused), "refusals carry no counted_click");
}

console.log(`test-scraper-protection: OK — ${n} assertions (automation never buys Viator/Places calls, edge refuses HTTP libraries only on JSON routes, shared answers reused and non-answers never stored, counted_click honest)`);
