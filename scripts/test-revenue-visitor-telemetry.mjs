#!/usr/bin/env node
/**
 * scripts/test-revenue-visitor-telemetry.mjs — Executable regression lock for:
 *   1. First-party site-wide visitor telemetry (`lib/firstPartyVisit.js`,
 *      `app/api/metrics/visit/route.js`, `app/components/PostHogProvider.js`):
 *      bot/synthetic/prefetch filtering, private-route refusal (incl. encoded &
 *      traversal), query/referrer sanitization, dedupe & per-IP rate-limiting,
 *      cross-origin refusal, loud unconfigured 503 (AGENTS.md §5), and
 *      production write firewall enforcement.
 *   2. Command Center `taps_per_100_visitors` (`lib/commandCenter/sources/firstParty.js`,
 *      `lib/commandCenter/eventMap.js`, `app/api/command-center/[panel]/route.js`):
 *      PostHog priority, first-party `active_devices` fallback when PostHog is
 *      down, zero-denominator loud unavailable (`value: null`, never fake 0/NaN),
 *      missing-source handling, and live panel handler execution on `overview`
 *      and `places`.
 *   3. Partner conversion & attribution leak fixes:
 *      - Verified hotel date prefill (`checkin`/`checkout`/`group_adults`) +
 *        surface attribution across `lib/affiliates.js`, `lib/hotelRedirect.js`,
 *        `app/api/hotels/go/route.js`, `app/components/EventStayCards.js`,
 *        and `app/components/BookingCTA.js`.
 *      - Viator `intent=search` campaign + durable `wf_viator_clicks` token
 *        attribution in `app/api/viator/go/route.js`.
 *      - CJ durable per-click `wf_` token attribution for `citypass` (dlg) and
 *        `vrbo`/`ticketsmarter` (click-sid) in `lib/affiliateClickAttribution.js`
 *        and `app/api/commerce/go/route.js`.
 *      - Ticketmaster same-host Referer `page` fallback & `ticketmasterGoUrl`
 *        `page`/`rank` forwarding in `app/api/ticketmaster/go/route.js` &
 *        `lib/affiliates.js`.
 */

import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let pass = 0;
const fail = [];
const ok = (cond, msg) => { if (cond) pass += 1; else fail.push(msg); };

// Hermetic fixture env (WRITE and DELETE only — check-guard-hermeticity).
const SB_FIXTURE = "https://rev-telemetry-fixture.supabase.invalid";
process.env.WF_SUPPRESS_ANALYTICS = "1";
process.env.SUPABASE_URL = SB_FIXTURE;
process.env.NEXT_PUBLIC_SUPABASE_URL = SB_FIXTURE;
process.env.SUPABASE_SERVICE_ROLE_KEY = "fixture-service-role-key";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "fixture-anon-key";
process.env.METRICS_SECRET = "fixture-cc-secret-123456";
delete process.env.POSTHOG_PERSONAL_API_KEY;
delete process.env.POSTHOG_PROJECT_ID;
delete process.env.NEXT_PUBLIC_POSTHOG_KEY;
delete process.env.STAY22_REPORTING_API_KEY;
delete process.env.TRAVELPAYOUTS_TOKEN;
delete process.env.SENTRY_AUTH_TOKEN;
delete process.env.REDIRECT_SINGLE_OFFER_GATE;
delete process.env.REDIRECT_BURST_GATE;
delete process.env.REDIRECT_ZERO_PROOF_GATE;
delete process.env.REDIRECT_PROOF_MISMATCH_GATE;

const realFetch = globalThis.fetch;

const fpVisit = await import("../lib/firstPartyVisit.js");
const visitRoute = await import("../app/api/metrics/visit/route.js");
const firstParty = await import("../lib/commandCenter/sources/firstParty.js");
const { EVENT_MAP, KPI_DEFS } = await import("../lib/commandCenter/eventMap.js");
const { srcOk, srcMissing, srcError } = await import("../lib/commandCenter/respond.js");
const ccRoute = await loadComponent(path.join(REPO, "app/api/command-center/[panel]/route.js"), REPO);
const { hotelGoUrl, ticketmasterGoUrl } = await import("../lib/affiliates.js");
const { bookingHotelSearchUrl, stay22HotelRedirectUrl } = await import("../lib/hotelRedirect.js");
const hotelsRoute = await import("../app/api/hotels/go/route.js");
const viatorRoute = await import("../app/api/viator/go/route.js");
const viatorAttr = await import("../lib/viatorAttribution.js");
const commerceRoute = await import("../app/api/commerce/go/route.js");
const tmRoute = await import("../app/api/ticketmaster/go/route.js");
const affAttr = await import("../lib/affiliateClickAttribution.js");
const { CJ_PID } = await import("../lib/deals.js");
const rtc = await import("../lib/redirectTrafficClass.js");

const UA = {
  mobileSafari: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.7 Mobile/15E148 Safari/604.1",
  desktopChrome: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  instagramIos: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22E240 Instagram 352.0.0.0 Safari/604.1",
  pinterestIos: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [Pinterest/iOS]",
  staleRotationWin: "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
};

function mkVisitReq(body, { ua = UA.mobileSafari, extra = {} } = {}) {
  const h = new Headers({
    "user-agent": ua,
    "content-type": "text/plain;charset=UTF-8",
    origin: "https://www.gowayfind.com",
    "sec-fetch-site": "same-origin",
    "x-forwarded-for": "198.51.100.12",
    ...extra,
  });
  return new Request("https://www.gowayfind.com/api/metrics/visit", {
    method: "POST",
    headers: h,
    body: typeof body === "string" ? body : JSON.stringify(body),
  });
}

/* ── 1. First-Party Visit Beacon: real humans, bots, private paths, limits ── */
{
  fpVisit.__resetVisitLimiter();
  const written = [];
  const mockFetch = async (url, init = {}) => {
    if (String(url) === `${SB_FIXTURE}/rest/v1/events` && init.method === "POST") {
      written.push({ row: JSON.parse(init.body), headers: init.headers });
      return new Response(null, { status: 201 });
    }
    throw new Error("unexpected fetch in visit test: " + url);
  };
  const baseDeps = {
    sb: { url: SB_FIXTURE, key: "fixture-service-role-key" },
    fetchImpl: mockFetch,
    nowMs: 1_765_000_000_000,
    log: () => {},
  };

  // 1a. Real human visits across SSR & app routes insert clean page_view rows
  for (const [rawPath, expectedPath, expectedSurface, dev] of [
    ["/guides/things-to-do-orlando-not-theme-parks?gclid=secret&email=test@example.com#top", "/guides/things-to-do-orlando-not-theme-parks", "guides", "d_human_guide_1"],
    ["/florida-events/enchant-st-petersburg", "/florida-events/enchant-st-petersburg", "florida_events", "d_human_evt_2"],
    ["/christmas-in-florida", "/christmas-in-florida", "christmas", "d_human_xmas_3"],
    ["/new-years-in-florida/orlando", "/new-years-in-florida/orlando", "new_years", "d_human_nye_4"],
    ["/places/ringling-museum", "/places/ringling-museum", "places", "d_human_place_5"],
    ["/start", "/start", "start", "d_human_start_6"],
  ]) {
    const before = written.length;
    const res = await fpVisit.handleFirstPartyVisit(
      mkVisitReq({ path: rawPath, device_id: dev, ref_domain: "https://www.google.com/search?q=private" }),
      baseDeps,
    );
    ok(res.status === 204 && written.length === before + 1, `visit beacon stores human visit for ${expectedPath} (status=${res.status})`);
    const saved = written[written.length - 1];
    ok(
      saved.row.action === "page_view" &&
      saved.row.device_id === dev &&
      saved.row.user_id === null &&
      saved.row.meta.path === expectedPath &&
      saved.row.meta.ref_domain === "google.com" &&
      saved.row.meta.surface === expectedSurface &&
      saved.row.meta.source === "first_party_visit",
      `stored visit row is sanitized and tagged accurately for ${expectedPath}: ${JSON.stringify(saved.row)}`,
    );
  }

  // Cookie fallback for device_id + in-app human browser carve-outs (Instagram, Pinterest)
  {
    const before = written.length;
    const res = await fpVisit.handleFirstPartyVisit(
      mkVisitReq(
        { path: "/reports/florida-holiday-events-2026", ref_domain: "https://www.gowayfind.com/start" },
        { ua: UA.instagramIos, extra: { cookie: "wf_device=d_cookie_ig_1" } },
      ),
      baseDeps,
    );
    const saved = written[written.length - 1];
    ok(res.status === 204 && written.length === before + 1 && saved.row.device_id === "d_cookie_ig_1" && saved.row.meta.ref_domain === null, "Instagram in-app browser with wf_device cookie writes clean row and strips own-host referrer");

    const beforePin = written.length;
    const resPin = await fpVisit.handleFirstPartyVisit(
      mkVisitReq({ path: "/beaches/sarasota", device_id: "d_pinterest_1" }, { ua: UA.pinterestIos }),
      baseDeps,
    );
    ok(resPin.status === 204 && written.length === beforePin + 1, "Pinterest in-app browser human visit is accepted");
  }

  // 1b. Bots, crawlers, synthetic monitors, prefetches, stale-rotation scraper -> 204, ZERO writes
  const beforeBots = written.length;
  for (const [label, req] of [
    ["Googlebot", mkVisitReq({ path: "/guides/orlando", device_id: "d_bot_1111" }, { ua: "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)" })],
    ["curl", mkVisitReq({ path: "/guides/orlando", device_id: "d_bot_2222" }, { ua: "curl/8.4.0" })],
    ["Go-http-client", mkVisitReq({ path: "/guides/orlando", device_id: "d_bot_3333" }, { ua: "Go-http-client/2.0" })],
    ["HeadlessChrome", mkVisitReq({ path: "/guides/orlando", device_id: "d_bot_4444" }, { ua: "Mozilla/5.0 HeadlessChrome/120.0.0.0" })],
    ["WayfindSyntheticMonitor", mkVisitReq({ path: "/guides/orlando", device_id: "d_bot_5555" }, { ua: "WayfindSyntheticMonitor/1.0" })],
    ["WayfindVerify", mkVisitReq({ path: "/guides/orlando", device_id: "d_bot_6666" }, { ua: "Mozilla/5.0 WayfindVerify/1.0" })],
    ["bare node", mkVisitReq({ path: "/guides/orlando", device_id: "d_bot_7777" }, { ua: "node" })],
    ["x-wf-synthetic header", mkVisitReq({ path: "/guides/orlando", device_id: "d_bot_8888" }, { extra: { "x-wf-synthetic": "1" } })],
    ["x-wayfind-qa header", mkVisitReq({ path: "/guides/orlando", device_id: "d_bot_9999" }, { extra: { "x-wayfind-qa": "1" } })],
    ["sec-purpose prefetch", mkVisitReq({ path: "/guides/orlando", device_id: "d_bot_aaaa" }, { extra: { "sec-purpose": "prefetch" } })],
    ["next-router-prefetch", mkVisitReq({ path: "/guides/orlando", device_id: "d_bot_bbbb" }, { extra: { "next-router-prefetch": "1" } })],
    ["2023-rotation scraper at 1280x720", mkVisitReq({ path: "/guides/orlando", device_id: "d_bot_cccc", vw: 1280, vh: 720 }, { ua: UA.staleRotationWin })],
  ]) {
    const r = await fpVisit.handleFirstPartyVisit(req, baseDeps);
    ok(r.status === 204 && written.length === beforeBots, `bot/automated traffic ignored with 204 and zero DB writes: ${label}`);
  }

  // 1c. Private paths refused (including URL-encoded and path traversal) -> 204, ZERO writes
  const beforePriv = written.length;
  for (const privPath of [
    "/group-plans",
    "/group-plans/new",
    "/group-plans/secret-ballot-123",
    "/bell-estates",
    "/bell-estates/residents",
    "/command-center",
    "/command-center/ops",
    "/api/viator/go",
    "/s/abc123share",
    "/share/xyz",
    "/auth/confirm",
    "/trips/my-trip",
    "/%67roup-plans/encoded",
    "/guides/../group-plans/tricky",
    "/places/550e8400-e29b-41d4-a716-446655440000",
  ]) {
    const r = await fpVisit.handleFirstPartyVisit(
      mkVisitReq({ path: privPath, device_id: "d_priv_tester_1" }),
      baseDeps,
    );
    ok(r.status === 204 && written.length === beforePriv, `private path refused with 204 and zero DB writes: ${privPath}`);
  }

  // 1d. Deduplication (same device + path inside 60s) & per-IP rate limiting (max 30/min)
  fpVisit.__resetVisitLimiter();
  const dedupeBefore = written.length;
  await fpVisit.handleFirstPartyVisit(mkVisitReq({ path: "/things-to-do/tampa", device_id: "d_dedupe_1" }), { ...baseDeps, nowMs: 1_000_000 });
  await fpVisit.handleFirstPartyVisit(mkVisitReq({ path: "/things-to-do/tampa", device_id: "d_dedupe_1" }), { ...baseDeps, nowMs: 1_010_000 });
  ok(written.length === dedupeBefore + 1, "same (device_id, path) within 60s is deduped to 1 DB row");
  await fpVisit.handleFirstPartyVisit(mkVisitReq({ path: "/things-to-do/tampa", device_id: "d_dedupe_1" }), { ...baseDeps, nowMs: 1_061_000 });
  ok(written.length === dedupeBefore + 2, "same (device_id, path) after 60s is accepted again");

  fpVisit.__resetVisitLimiter();
  const rlBefore = written.length;
  for (let i = 0; i < fpVisit.VISIT_RATE_MAX_PER_WINDOW + 5; i++) {
    await fpVisit.handleFirstPartyVisit(
      mkVisitReq({ path: `/guides/page-${i}`, device_id: `d_rl_dev_${i}` }, { extra: { "x-forwarded-for": "203.0.113.55" } }),
      { ...baseDeps, nowMs: 2_000_000 + i * 100 },
    );
  }
  ok(written.length === rlBefore + fpVisit.VISIT_RATE_MAX_PER_WINDOW, `per-IP rate limit caps at ${fpVisit.VISIT_RATE_MAX_PER_WINDOW}/min (wrote ${written.length - rlBefore})`);

  // 1e. Cross-origin request refused with 403 and zero writes
  fpVisit.__resetVisitLimiter();
  const xOriginBefore = written.length;
  const xRes = await fpVisit.handleFirstPartyVisit(
    mkVisitReq({ path: "/start", device_id: "d_xorigin_1" }, { extra: { origin: "https://evil.example", "sec-fetch-site": "cross-site" } }),
    baseDeps,
  );
  ok(xRes.status === 403 && written.length === xOriginBefore, `cross-site origin refused with 403 and zero DB writes (status=${xRes.status})`);

  // 1f. Unconfigured Supabase fails loudly in logs + HTTP 503 (AGENTS.md §5)
  fpVisit.__resetVisitLimiter();
  const errLogs = [];
  const uncfgRes = await fpVisit.handleFirstPartyVisit(
    mkVisitReq({ path: "/start", device_id: "d_uncfg_1" }),
    { sb: null, fetchImpl: mockFetch, log: (m) => errLogs.push(m), nowMs: 3_000_000 },
  );
  const uncfgBody = await uncfgRes.json();
  ok(
    uncfgRes.status === 503 && uncfgBody.reason === "not_configured" && errLogs.some((l) => /first_party_visit_unconfigured/.test(l) && /SUPABASE_SERVICE_ROLE_KEY/.test(l)),
    `unconfigured Supabase fails loudly with 503 + structured log (status=${uncfgRes.status}, logs=${errLogs.length})`,
  );

  // 1g. Production write firewall blocks live-shaped Supabase host in non-prod runtime
  fpVisit.__resetVisitLimiter();
  let liveCalled = false;
  const fwRes = await fpVisit.handleFirstPartyVisit(
    mkVisitReq({ path: "/start", device_id: "d_fw_1" }),
    {
      env: { SUPABASE_URL: "https://abcdefghijklmnopqrst.supabase.co", SUPABASE_SERVICE_ROLE_KEY: "real-shaped-key", WF_GUARD_SUITE: "1" },
      fetchImpl: async () => { liveCalled = true; return new Response(null, { status: 201 }); },
      nowMs: 4_000_000,
      log: () => {},
    },
  );
  ok(fwRes.status === 204 && !liveCalled, "production write firewall blocks live Supabase writes from guard/non-prod context");

  // 1h. Real route export check (Next.js App Router POST handler wired cleanly)
  fpVisit.__resetVisitLimiter();
  globalThis.fetch = mockFetch;
  const routeBefore = written.length;
  const routeRes = await visitRoute.POST(mkVisitReq({ path: "/guides/sarasota", device_id: "d_route_live_1" }));
  ok(routeRes.status === 204 && written.length === routeBefore + 1, "app/api/metrics/visit POST handler writes via handleFirstPartyVisit");
  globalThis.fetch = realFetch;

  // 1i. PostHogProvider lazy dynamic import + firstPartyVisitClient deferred beacon contract
  const phSrc = readFileSync(path.join(REPO, "app/components/PostHogProvider.js"), "utf8");
  const fpClientSrc = readFileSync(path.join(REPO, "lib/firstPartyVisitClient.js"), "utf8");
  ok(
    /import\(["']\.\.\/\.\.\/lib\/firstPartyVisitClient\.js["']\)/.test(phSrc) &&
      !/^\s*import\s+.*firstPartyVisitClient/m.test(phSrc),
    "PostHogProvider dynamically lazy-loads lib/firstPartyVisitClient.js off first paint (zero root-layout first-load JS bloat)"
  );
  ok(
    /\/api\/metrics\/visit/.test(fpClientSrc) && /sendBeacon/.test(fpClientSrc) && /requestIdleCallback/.test(fpClientSrc),
    "firstPartyVisitClient emits deferred post-idle sendBeacon to /api/metrics/visit"
  );
  ok(
    /bell-estates/.test(fpClientSrc) && /command-center/.test(fpClientSrc) && /isGroupPlanPath/.test(fpClientSrc),
    "firstPartyVisitClient skips /group-plans, /bell-estates, /command-center, /api before beaconing"
  );
  ok(
    /fpSentPaths/.test(fpClientSrc) && /wfOptedOut\(\)/.test(fpClientSrc) && /INTERNAL_BROWSER_KEY/.test(fpClientSrc),
    "firstPartyVisitClient dedupes per pathname and honors opt-out + internal browser exclusion"
  );
}

/* ── 2. Command Center `taps_per_100_visitors` Math, Provenance & Panels ─── */
{
  const cqOk = { source: srcOk("Supabase (partner click quality audit)"), data: { raw: 80, counted: 43, filtered: 37 } };
  const fpOk = srcOk("Supabase (first-party events)");
  const phOk = srcOk("PostHog");
  const phDown = srcError("PostHog", "HTTP 401 invalid token");

  // 2a. PostHog connected -> uses PostHog unique visitors
  const rPh = firstParty.computeTapsPer100Visitors({
    clickQuality: cqOk,
    posthogVisitors: 250,
    firstPartyDevices: 200,
    posthogSource: phOk,
    firstPartySource: fpOk,
  });
  ok(rPh.status === "measured" && rPh.value === 17.2 && rPh.denominator_source === "posthog" && rPh.numerator === 43 && rPh.denominator === 250, `PostHog connected computes 43/250*100 = 17.2 (got ${JSON.stringify(rPh)})`);

  // 2b. PostHog down (2026-12-08 token outage) -> cleanly falls back to first-party active_devices
  const rFp = firstParty.computeTapsPer100Visitors({
    clickQuality: cqOk,
    posthogVisitors: null,
    firstPartyDevices: 200,
    posthogSource: phDown,
    firstPartySource: fpOk,
  });
  ok(rFp.status === "measured" && rFp.value === 21.5 && rFp.denominator_source === "first_party_active_devices" && rFp.numerator === 43 && rFp.denominator === 200 && /first-party/i.test(rFp.note || ""), `PostHog outage falls back to first-party active_devices (43/200*100 = 21.5, got ${JSON.stringify(rFp)})`);

  // 2c. Zero visitors -> value: null, status: unavailable, reason: zero_visitors (NEVER fake 0 / NaN / Infinity)
  const rZero = firstParty.computeTapsPer100Visitors({
    clickQuality: cqOk,
    posthogVisitors: null,
    firstPartyDevices: 0,
    posthogSource: phDown,
    firstPartySource: fpOk,
  });
  ok(rZero.value === null && rZero.status === "unavailable" && rZero.reason === "zero_visitors" && rZero.denominator === 0, `zero visitors returns loud unavailable null, never fake 0 or Infinity (got ${JSON.stringify(rZero)})`);

  // 2d. Genuine 0 counted taps with 100 real visitors -> measured 0
  const rZeroTaps = firstParty.computeTapsPer100Visitors({
    clickQuality: { source: srcOk("Supabase (partner click quality audit)"), data: { raw: 0, counted: 0, filtered: 0 } },
    posthogVisitors: null,
    firstPartyDevices: 100,
    posthogSource: phDown,
    firstPartySource: fpOk,
  });
  ok(rZeroTaps.value === 0 && rZeroTaps.status === "measured", `0 counted taps across 100 visitors is a genuine measured 0 (got ${JSON.stringify(rZeroTaps)})`);

  // 2e. Missing clickQuality or missing visitor sources -> loud unavailable
  const rNoCq = firstParty.computeTapsPer100Visitors({
    clickQuality: { source: srcMissing("Supabase (partner click quality audit)", "Apply migration"), data: null },
    posthogVisitors: null,
    firstPartyDevices: 200,
    posthogSource: phDown,
    firstPartySource: fpOk,
  });
  ok(rNoCq.value === null && rNoCq.status === "unavailable" && rNoCq.source.connected === false, "missing clickQuality yields loud unavailable");

  const rNoVis = firstParty.computeTapsPer100Visitors({
    clickQuality: cqOk,
    posthogVisitors: null,
    firstPartyDevices: null,
    posthogSource: phDown,
    firstPartySource: srcError("Supabase (first-party events)", "rpc timeout"),
  });
  ok(rNoVis.value === null && rNoVis.status === "unavailable" && rNoVis.reason === "visitor_source_unavailable", "missing visitor sources yields loud unavailable");

  // 2f. Dictionary entries exist and pass contract
  ok(EVENT_MAP.page_view && EVENT_MAP.page_view.tracked === true && EVENT_MAP.page_view.sources.some((s) => /page_view/.test(s.match)), "EVENT_MAP.page_view documents first-party page_view");
  ok(typeof KPI_DEFS.taps_per_100_visitors === "string" && KPI_DEFS.taps_per_100_visitors.length > 30, "KPI_DEFS.taps_per_100_visitors carries plain-English definition");

  // 2g. Execute REAL /api/command-center/overview and /api/command-center/places handlers!
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u.includes("/rest/v1/rpc/wf_cc_kpis")) {
      return new Response(JSON.stringify([
        { metric: "active_devices", n: 200 },
        { metric: "sessions", n: 180 },
        { metric: "detail_opens", n: 90 },
        { metric: "engaged_devices", n: 60 },
        { metric: "out_clicks", n: 45 },
      ]), { status: 200, headers: { "content-type": "application/json" } });
    }
    if (u.includes("/rest/v1/wf_partner_clicks_audit")) {
      const rows = Array.from({ length: 43 }, (_, i) => ({
        source_table: "wf_viator_clicks", provider: "viator", offer_id: `O${i}`,
        has_visitor: true, counted: true, not_counted_reason: null,
      }));
      return new Response(JSON.stringify(rows), { status: 200, headers: { "content-type": "application/json" } });
    }
    if (u.includes("/rest/v1/rpc/")) {
      return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
    }
    // Synthetic self-check URLs
    return new Response("ok", { status: 200 });
  };
  const ownerReq = (panel) => new Request(`https://www.gowayfind.com/api/command-center/${panel}?range=7d`, {
    headers: { "x-wf-cc-key": "fixture-cc-secret-123456" },
  });
  const ovRes = await ccRoute.GET(ownerReq("overview"), { params: Promise.resolve({ panel: "overview" }) });
  const ovJson = await ovRes.json();
  ok(
    ovRes.status === 200 &&
    ovJson.data?.taps_per_100_visitors?.status === "measured" &&
    ovJson.data?.taps_per_100_visitors?.value === 21.5 &&
    ovJson.data?.taps_per_100_visitors?.denominator_source === "first_party_active_devices" &&
    ovJson.data?.affiliate?.clickQuality?.data?.counted === 43,
    `Command Center overview panel exposes taps_per_100_visitors=21.5 from first-party active_devices + wf_partner_clicks_audit (got ${JSON.stringify(ovJson.data?.taps_per_100_visitors)})`,
  );

  const plRes = await ccRoute.GET(ownerReq("places"), { params: Promise.resolve({ panel: "places" }) });
  const plJson = await plRes.json();
  ok(
    plRes.status === 200 &&
    plJson.data?.taps_per_100_visitors?.status === "measured" &&
    plJson.data?.taps_per_100_visitors?.value === 21.5 &&
    plJson.data?.conversion?.data?.taps_per_100_visitors === 21.5,
    `Command Center places panel exposes taps_per_100_visitors=21.5 alongside conversion metrics (got ${JSON.stringify(plJson.data?.taps_per_100_visitors)})`,
  );
  globalThis.fetch = realFetch;
}

/* ── 3. Partner Conversion & Attribution Leak Fixes (EXECUTED) ───────────── */
{
  const verifiedHotel = {
    id: "wfh-days-inn-bradenton-near-the-gulf-27469",
    name: "Days Inn Bradenton - Near the Gulf",
    address: "3506 1st Street West, Bradenton, FL 34205",
    lat: 27.4989,
    lng: -82.5748,
    category: "hotels",
    types: ["lodging", "hotel"],
    rating: 4.4,
    reviews: 812,
    wfScore: 88,
    detailHref: "/p/wfh-days-inn-bradenton-near-the-gulf-27469",
  };

  // 3a. Hotel date prefill + surface attribution through hotelGoUrl -> bookingHotelSearchUrl -> /api/hotels/go
  const datedGo = hotelGoUrl(verifiedHotel, "Bradenton, FL", {
    surface: "event_stays",
    checkin: "2026-12-31",
    checkout: "2027-01-01",
  });
  const datedParsed = new URL(datedGo, "https://www.gowayfind.com");
  ok(
    datedParsed.pathname === "/api/hotels/go" &&
    datedParsed.searchParams.get("surface") === "event_stays" &&
    datedParsed.searchParams.get("checkin") === "2026-12-31" &&
    datedParsed.searchParams.get("checkout") === "2027-01-01",
    `hotelGoUrl forwards explicit surface and event stay dates (got ${datedGo})`,
  );

  const badDatesGo = hotelGoUrl(verifiedHotel, "Bradenton, FL", {
    surface: "event_stays",
    checkin: "2026-12-31",
    checkout: "2026-12-30",
  });
  const badDatesParsed = new URL(badDatesGo, "https://www.gowayfind.com");
  ok(!badDatesParsed.searchParams.has("checkin") && !badDatesParsed.searchParams.has("checkout"), "hotelGoUrl drops reversed/invalid dates cleanly without breaking the link");

  const bookingDated = new URL(bookingHotelSearchUrl({
    name: verifiedHotel.name,
    address: verifiedHotel.address,
    lat: verifiedHotel.lat,
    lng: verifiedHotel.lng,
    checkin: "2026-12-31",
    checkout: "2027-01-01",
  }));
  ok(
    bookingDated.searchParams.get("checkin") === "2026-12-31" &&
    bookingDated.searchParams.get("checkout") === "2027-01-01" &&
    bookingDated.searchParams.get("group_adults") === "2" &&
    bookingDated.searchParams.get("dest_type") === "latlong",
    "bookingHotelSearchUrl prefills checkin, checkout, and group_adults=2 while preserving latlong anchor",
  );

  const s22Dated = new URL(stay22HotelRedirectUrl(
    { ...verifiedHotel, checkin: "2026-12-31", checkout: "2027-01-01" },
    "0f1e2d3c-aaaa-bbbb-cccc-1234567890ab",
    { surface: "event_stays" },
  ));
  const s22Campaigns = s22Dated.searchParams.getAll("campaign");
  ok(
    s22Campaigns[0] === "0f1e2d3c_aaaa_bbbb_cccc_1234567890ab" && s22Campaigns.includes("event_stays"),
    `stay22HotelRedirectUrl preserves dash-free clickId first and appends surface campaign (got ${s22Campaigns.join(",")})`,
  );

  // Execute REAL /api/hotels/go with event stay dates + surface
  rtc.__resetMemorySingleOfferStore();
  const hotelRes = await hotelsRoute.GET(new Request(
    `https://www.gowayfind.com${datedGo}&click_id=wf-hotel-nye-1234`,
    { headers: { "user-agent": UA.mobileSafari, cookie: "wf_device=d_hotel_test_1" } },
  ));
  const hotelLoc = new URL(hotelRes.headers.get("location") || "https://invalid.test");
  const innerBooking = new URL(hotelLoc.searchParams.get("link") || "https://invalid.test");
  ok(
    hotelRes.status === 302 &&
    hotelLoc.hostname === "www.stay22.com" &&
    hotelLoc.searchParams.getAll("campaign").includes("event_stays") &&
    hotelLoc.searchParams.getAll("campaign").includes("wf_hotel_nye_1234") &&
    innerBooking.pathname === "/hotel/us/days-inn-bradenton-near-the-gulf.html" &&
    hotelLoc.searchParams.get("checkin") === "2026-12-31" &&
    hotelLoc.searchParams.get("checkout") === "2027-01-01" &&
    hotelLoc.searchParams.get("adults") === "2",
    `/api/hotels/go forwards event dates and surface into Stay22 -> Booking.com handoff (loc=${hotelLoc.toString().slice(0, 140)})`,
  );

  // Render REAL EventStayCards with stayDates and verify DOM href + honest date cue + zero card commission line
  const { default: EventStayCards } = await loadComponent(path.join(REPO, "app/components/EventStayCards.js"), REPO);
  const stayCardsHtml = renderToStaticMarkup(createElement(EventStayCards, {
    places: [verifiedHotel],
    stayDates: { checkin: "2026-12-31", checkout: "2027-01-01" },
  }));
  const decodedStayHtml = stayCardsHtml.replace(/&amp;/g, "&");
  ok(
    decodedStayHtml.includes("surface=event_stays") &&
    decodedStayHtml.includes("checkin=2026-12-31") &&
    decodedStayHtml.includes("checkout=2027-01-01"),
    "EventStayCards renders Check rates href with surface=event_stays and prefilled event checkin/checkout dates",
  );
  ok(/Dates prefilled for Thu, Dec 31 to Fri, Jan 1/.test(stayCardsHtml), "EventStayCards surfaces honest prefilled-date cue");
  ok(!/earn a commission/i.test(stayCardsHtml), "EventStayCards renders ZERO per-card commission line (owner rule 2026-12-05)");

  // 3b. Viator `intent=search` stamps placement campaign AND stores durable wf_viator_clicks token!
  viatorAttr.__resetViatorRecentHandoffs();
  rtc.__resetMemorySingleOfferStore();
  delete process.env.WF_SUPPRESS_ANALYTICS;
  process.env.WF_VIATOR_ATTRIBUTION_TEST = "1";
  const viatorSaved = [];
  globalThis.fetch = async (url, init = {}) => {
    const u = String(url);
    if (u.startsWith(`${SB_FIXTURE}/rest/v1/wf_viator_clicks`)) {
      if ((init.method || "GET") === "POST") {
        viatorSaved.push(JSON.parse(init.body));
        return new Response(null, { status: 201 });
      }
      return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
    }
    throw new Error("unexpected fetch in Viator search test: " + u);
  };
  const vSearchRes = await viatorRoute.GET(new Request(
    "https://www.gowayfind.com/api/viator/go?q=Everglades+Airboat&city=Orlando&intent=search&surface=detail_tour_fallback&page=/places/gatorland&click_id=wf-vsearch-1234",
    { headers: { "user-agent": UA.mobileSafari, "x-forwarded-for": "198.51.100.71", cookie: "wf_device=d_vsearch_1" } },
  ));
  const vSearchLoc = new URL(vSearchRes.headers.get("location") || "https://invalid.test");
  const vSearchCampaign = vSearchLoc.searchParams.get("campaign") || "";
  const vSearchToken = viatorAttr.extractViatorClickToken(vSearchCampaign);
  ok(
    vSearchRes.status === 302 &&
    vSearchLoc.hostname === "www.viator.com" &&
    vSearchLoc.pathname === "/searchResults/all" &&
    vSearchLoc.searchParams.get("pid") === "P00320881" &&
    viatorSaved.length === 1 &&
    vSearchToken &&
    vSearchToken === viatorSaved[0].click_token &&
    vSearchCampaign.startsWith("wf-place-"),
    `Viator intent=search writes wf_viator_clicks and stamps matching wfv_ click token in campaign (campaign=${vSearchCampaign}, rows=${viatorSaved.length})`,
  );
  delete process.env.WF_VIATOR_ATTRIBUTION_TEST;
  process.env.WF_SUPPRESS_ANALYTICS = "1";

  // 3c. CJ durable click attribution expanded to CityPASS (dlg) & Vrbo / TicketSmarter (click-sid)
  affAttr.__resetRecentHandoffs();
  rtc.__resetMemorySingleOfferStore();
  const cjSaved = [];
  globalThis.fetch = async (url, init = {}) => {
    const u = String(url);
    if (u.startsWith(`${SB_FIXTURE}/rest/v1/wf_affiliate_clicks`) && init.method === "POST") {
      cjSaved.push(JSON.parse(init.body));
      return new Response(null, { status: 201 });
    }
    if (u.startsWith(SB_FIXTURE)) return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
    throw new Error("unexpected fetch in CJ test: " + u);
  };

  const cpRes = await commerceRoute.GET(new Request(
    "https://www.gowayfind.com/api/commerce/go?provider=citypass&offer=citypass-orlando&surface=coupons_tab&page=/coupons&click_id=wf-cp-1234",
    { headers: { "user-agent": UA.mobileSafari, "x-forwarded-for": "198.51.100.72" } },
  ));
  const cpLoc = cpRes.headers.get("location") || "";
  const cpRow = cjSaved.find((r) => r.provider === "citypass");
  ok(
    cpRes.status === 302 &&
    cpRow &&
    cpRow.network === "cj" &&
    affAttr.isClickToken(cpRow.click_token) &&
    cpLoc === `https://www.anrdoezrs.net/links/${CJ_PID}/type/dlg/sid/${cpRow.click_token}/https://www.citypass.com/orlando`,
    `CityPASS clicks write wf_affiliate_clicks and emit matching durable wf_ token in CJ dlg sid (loc=${cpLoc})`,
  );

  const vrboRes = await commerceRoute.GET(new Request(
    "https://www.gowayfind.com/api/commerce/go?provider=vrbo&offer=vrbo-orlando&surface=guide_vrbo&page=/guides/disney&click_id=wf-vrbo-1234",
    { headers: { "user-agent": UA.mobileSafari, "x-forwarded-for": "198.51.100.73" } },
  ));
  const vrboLoc = new URL(vrboRes.headers.get("location") || "https://invalid.test");
  const vrboRow = cjSaved.find((r) => r.provider === "vrbo");
  ok(
    vrboRes.status === 302 &&
    vrboRow &&
    vrboRow.network === "cj" &&
    affAttr.isClickToken(vrboRow.click_token) &&
    vrboLoc.hostname === "www.dpbolvw.net" &&
    vrboLoc.pathname.includes(CJ_PID) &&
    vrboLoc.searchParams.get("sid") === vrboRow.click_token,
    `Vrbo clicks write wf_affiliate_clicks and emit matching durable wf_ token in CJ click sid (loc=${vrboLoc.toString()})`,
  );

  ok(affAttr.withCjClickSid("https://evil.example/click-101643573-123?url=https://vrbo.com", "wf_" + "a".repeat(32)) === null, "withCjClickSid refuses foreign hosts");
  ok(affAttr.withCjClickSid("https://www.dpbolvw.net/click-999-123?url=https://vrbo.com", "wf_" + "a".repeat(32)) === null, "withCjClickSid refuses links without Wayfind CJ_PID");

  // 3d. Ticketmaster same-host Referer page fallback + ticketmasterGoUrl page/rank params
  const tmBuilt = new URL(ticketmasterGoUrl("https://www.ticketmaster.com/event/Z999", {
    surface: "nye_hub",
    contentId: "nye-orlando-2026",
    offerId: "tm-z999",
    page: "/new-years-in-florida/orlando",
    rank: 2,
  }), "https://www.gowayfind.com");
  ok(
    tmBuilt.searchParams.get("page") === "/new-years-in-florida/orlando" && tmBuilt.searchParams.get("rank") === "2",
    `ticketmasterGoUrl forwards page and rank attribution params (got ${tmBuilt.search})`,
  );

  affAttr.__resetRecentHandoffs();
  const tmSaved = [];
  globalThis.fetch = async (url, init = {}) => {
    const u = String(url);
    if (u.startsWith(`${SB_FIXTURE}/rest/v1/wf_affiliate_clicks`) && init.method === "POST") {
      tmSaved.push(JSON.parse(init.body));
      return new Response(null, { status: 201 });
    }
    if (u.startsWith(SB_FIXTURE)) return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
    throw new Error("unexpected fetch in TM test: " + u);
  };
  const tmResSameHost = await tmRoute.GET(new Request(
    "https://www.gowayfind.com/api/ticketmaster/go?url=" + encodeURIComponent("https://www.ticketmaster.com/event/Z999") + "&surface=nye_hub&offer=tm-z999",
    { headers: { "user-agent": UA.mobileSafari, referer: "https://www.gowayfind.com/new-years-in-florida/orlando?utm_source=google", "x-forwarded-for": "198.51.100.74" } },
  ));
  ok(
    tmResSameHost.status === 302 && tmSaved.length === 1 && tmSaved[0].page === "/new-years-in-florida/orlando",
    `Ticketmaster /go preserves same-host Referer pathname (without query) when ?page= is omitted (got ${JSON.stringify(tmSaved[0])})`,
  );

  const tmResForeignRef = await tmRoute.GET(new Request(
    "https://www.gowayfind.com/api/ticketmaster/go?url=" + encodeURIComponent("https://www.ticketmaster.com/event/Z998") + "&surface=nye_hub&offer=tm-z998",
    { headers: { "user-agent": UA.mobileSafari, referer: "https://evil.example/phish", "x-forwarded-for": "198.51.100.75" } },
  ));
  ok(
    tmResForeignRef.status === 302 && tmSaved.length === 2 && tmSaved[1].page === null,
    `Ticketmaster /go ignores foreign Referer hosts (page=${tmSaved[1]?.page})`,
  );
  globalThis.fetch = realFetch;
}

if (fail.length) {
  console.error(`test-revenue-visitor-telemetry: FAIL (${fail.length} failed, ${pass} passed)`);
  for (const f of fail) console.error("  - " + f);
  process.exit(1);
}
console.log(`test-revenue-visitor-telemetry: OK — ${pass} assertions (first-party visit beacon bot/private/rate-limit/firewall gates, Command Center taps_per_100_visitors math + live overview/places panels, hotel event-date prefill + surface sync, Viator search token attribution, CJ CityPASS/Vrbo click tokens, Ticketmaster page attribution)`);
