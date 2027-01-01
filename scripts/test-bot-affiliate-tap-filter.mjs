#!/usr/bin/env node
/**
 * scripts/test-bot-affiliate-tap-filter.mjs — End-to-end regression guard for
 * automated partner-tap filtering across the live gateway, click writers,
 * additive Postgres click-quality views (executed in PGlite), and reporting.
 *
 * Proves:
 *   1. Real Postgres 16 (PGlite) execution of 20261210120000_wf_partner_clicks_bot_filter.sql:
 *      - Multi-day unattached-visitor single-offer Viator robot spike is flagged
 *        `unattached_offer_spike` while raw rows stay intact (zero deletions).
 *      - Attached visitors clicking the SAME offer during the spike still count.
 *      - Low-volume cookieless humans and mixed-cookie viral tours still count.
 *      - Multi-offer bursts, rapid repeats, continuous same-offer chains, and
 *        synthetic fixtures are separated cleanly across Viator, CJ/Impact, and TP.
 *      - JS classifyViatorClickRows() matches Postgres wf_viator_click_quality 100%.
 *      - All 8 views are security_invoker = true and closed to anon/authenticated.
 *   2. Live gateway protection across ALL 6 /api/<provider>/go routes:
 *      - Single-offer unproven repeat hammer (same IP+UA, including US non-FL and
 *        mobile UA, with cache-buster query evasion attempts) stops after hit 3
 *        at the 200 Continue interstitial (zero partner redirect, zero started event),
 *        and one tap (wf_confirm=1) still lets a human proceed.
 *      - Forged-Referer cookieless single-offer hammer stops after hit 15 (12 passes).
 *      - Distributed rotating-IP unattached single-offer flood stops after hit 20,
 *        while cookied humans, page-tapped visitors, direct_link visitors, and
 *        wf_confirm=1 taps on the exact same offer still reach the partner cleanly.
 *      - Real human controls (iOS Safari, Instagram/Facebook/Pinterest in-app,
 *        Android Chrome, desktop Chrome) pass on every /go route.
 *      - Off-switch (REDIRECT_SINGLE_OFFER_GATE=off) and fail-open on store throw.
 *   3. Click writer deduplication in lib/viatorAttribution.js & lib/travelpayoutsAttribution.js.
 *   4. Non-browser HTTP client rejection in lib/crawler.js with human carve-outs.
 *   5. middleware.js rate-limit coverage for all 6 /api/<provider>/go routes, app/robots.js
 *      disallow coverage, and Command Center / PostHog click-quality readers.
 */
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PGlite } from "@electric-sql/pglite";

const REPO = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
let pass = 0;
const fail = [];
const ok = (cond, msg) => { if (cond) pass += 1; else fail.push(msg); };

// Hermetic fixture env (WRITE and DELETE only — check-guard-hermeticity).
process.env.NEXT_PUBLIC_POSTHOG_KEY = "phc_guardtest_not_a_real_key";
process.env.STUBHUB_PARTNERIZE_CAMREF = "guardcamref1";
delete process.env.WF_SUPPRESS_ANALYTICS;
delete process.env.REDIRECT_BURST_GATE;
delete process.env.REDIRECT_ZERO_PROOF_GATE;
delete process.env.REDIRECT_PROOF_MISMATCH_GATE;
delete process.env.REDIRECT_SINGLE_OFFER_GATE;
delete process.env.WAYFIND_PREVIEW_PUBLIC_EVENTS;
delete process.env.SUPABASE_URL;
delete process.env.NEXT_PUBLIC_SUPABASE_URL;
delete process.env.SUPABASE_SERVICE_ROLE_KEY;

const captured = [];
const realFetch = globalThis.fetch;
globalThis.fetch = async (url, init) => {
  if (String(url).includes("i.posthog.com/capture/")) {
    try { captured.push(JSON.parse((init && init.body) || "{}")); } catch {}
    return { ok: true, status: 200 };
  }
  throw new Error("guard: unexpected network fetch to " + url);
};
const settle = () => new Promise((r) => setTimeout(r, 15));

const rtc = await import("../lib/redirectTrafficClass.js");
const { isCrawler } = await import("../lib/crawler.js");
const viatorAttr = await import("../lib/viatorAttribution.js");
const tpAttr = await import("../lib/travelpayoutsAttribution.js");
const tpLib = await import("../lib/travelpayouts.js");
const hygiene = await import("../lib/attributionHygiene.js");
const firstParty = await import("../lib/commandCenter/sources/firstParty.js");
const posthogSrc = await import("../lib/commandCenter/sources/posthog.js");

const UA = {
  desktopChrome: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
  mobileSafari: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.7 Mobile/15E148 Safari/604.1",
  androidChrome: "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Mobile Safari/537.36",
  instagramIos: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_7 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/22E240 Instagram 352.0.0.0 Safari/604.1",
  instagramAndroid: "Mozilla/5.0 (Linux; Android 14; Pixel 7a Build/UQ1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36 Instagram 352.0.0.0",
  facebookAndroid: "Mozilla/5.0 (Linux; Android 14; Pixel 7 Pro Build/UQ1A; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/131.0.0.0 Mobile Safari/537.36 [FB_IAB/FB4A;FBAV/480.0.0.0;]",
  pinterestIos: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 [Pinterest/iOS]",
  cubotAndroid: "Mozilla/5.0 (Linux; Android 13; CUBOT P80) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0.0.0 Mobile Safari/537.36",
};
const FETCH_META = {
  "sec-fetch-mode": "navigate",
  "sec-fetch-dest": "document",
  "sec-fetch-site": "same-origin",
  "sec-fetch-user": "?1",
};
const PH_COOKIE = "ph_phc_guardtest_not_a_real_key_posthog=" + encodeURIComponent(JSON.stringify({ distinct_id: "person-guard-1" }));

function mkReq(url, { ua, meta = false, extra = {} } = {}) {
  const h = new Headers();
  if (ua) h.set("user-agent", ua);
  if (meta) for (const [k, v] of Object.entries(FETCH_META)) h.set(k, v);
  for (const [k, v] of Object.entries(extra)) h.set(k, v);
  return new Request(url, { headers: h });
}

/* ── 1. PGlite Postgres 16 execution of additive click-quality views ──────── */
{
  const db = new PGlite();
  await db.exec(`DO $$ BEGIN
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN CREATE ROLE anon; END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN CREATE ROLE authenticated; END IF;
    IF NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'service_role') THEN CREATE ROLE service_role; END IF;
  END $$;`);
  for (const mig of [
    "supabase/migrations/20261103220000_wf_viator_booking_attribution.sql",
    "supabase/migrations/20261113105510_wf_viator_upload_consent_basis.sql",
    "supabase/migrations/20260909183204_wf_travelpayouts_attribution.sql",
    "supabase/migrations/20261204223000_wf_affiliate_sales.sql",
    "supabase/migrations/20261209150000_wf_affiliate_clicks_counted.sql",
    "supabase/migrations/20261210120000_wf_partner_clicks_bot_filter.sql",
  ]) {
    await db.exec(readFileSync(path.join(REPO, mig), "utf8"));
  }
  // Idempotency: applying the new migration a second time succeeds cleanly.
  let reapplyErr = null;
  try {
    await db.exec(readFileSync(path.join(REPO, "supabase/migrations/20261210120000_wf_partner_clicks_bot_filter.sql"), "utf8"));
  } catch (e) {
    reapplyErr = String(e && e.message ? e.message : e);
  }
  ok(reapplyErr === null, `SQL migration applies cleanly and idempotently on Postgres 16 (PGlite) (error: ${reapplyErr || "none"})`);

  // Build realistic synthetic dataset reproducing a 4-day unattached single-offer Viator spike
  // alongside genuine attached visitors, cookieless humans, a viral mixed-cookie tour,
  // a multi-offer burst, a rapid double-tap, and a synthetic fixture row.
  let seq = 0;
  const tok = (prefix) => prefix + (++seq).toString(16).padStart(32, "0");
  const baseMs = Date.parse("2026-12-01T10:00:00Z");
  const viatorRows = [];
  const addViator = (offerId, offsetMs, opts = {}) => {
    const clickedAt = new Date(baseMs + offsetMs).toISOString();
    const expiresAt = new Date(baseMs + offsetMs + 30 * 86400000).toISOString();
    const redactAfter = new Date(baseMs + offsetMs + 90 * 86400000).toISOString();
    viatorRows.push({
      click_token: tok("wfv_"),
      client_click_id: opts.clientClickId || `cid_${seq}`,
      visitor_context_hash: opts.visitorHash || null,
      provider: "viator",
      offer_id: offerId,
      page_key: opts.pageKey || null,
      surface: opts.surface || "viator_legacy",
      content_id: opts.contentId || null,
      placement_campaign: opts.campaign || "wf-legacy-link",
      attributed_campaign: (opts.campaign || "wf-legacy-link") + "-wfv-" + "a".repeat(32),
      destination_host: "www.viator.com",
      gclid: opts.gclid || null,
      gbraid: null,
      wbraid: null,
      clicked_at: clickedAt,
      expires_at: expiresAt,
      redact_after: redactAfter,
      _expect: opts.expect,
    });
  };

  // A. 4-day unattached-visitor robot spike on ONE old Viator offer ("OLD999P1"):
  //    240 unattached rows across 4 days (60/day in 4 clusters of 15 spaced 2 min apart)
  for (let day = 0; day < 4; day++) {
    for (let cluster = 0; cluster < 4; cluster++) {
      const start = day * 86400000 + cluster * 6 * 3600000;
      for (let i = 0; i < 15; i++) {
        addViator("OLD999P1", start + i * 120000, { surface: "viator_legacy", expect: "unattached_offer_spike" });
      }
    }
  }
  // B. Real cookied visitor clicking that EXACT same OLD999P1 offer during the spike -> MUST STILL COUNT!
  addViator("OLD999P1", 86400000 + 3600000, { visitorHash: "1".repeat(32), surface: "guide_pick", expect: null });
  // C. Real Google Ads gclid click (no PostHog cookie) on OLD999P1 during the spike -> MUST STILL COUNT!
  addViator("OLD999P1", 2 * 86400000 + 3600000, { gclid: "EAIaIQobChMI_real_ad", surface: "guide_pick", expect: null });
  // D. Low-volume cookieless human clicks on a normal tour (3 hits in 90 min) -> ALL 3 COUNT!
  addViator("REAL100P1", 5 * 86400000, { surface: "place_page", expect: null });
  addViator("REAL100P1", 5 * 86400000 + 25 * 60000, { surface: "place_page", expect: null });
  addViator("REAL100P1", 5 * 86400000 + 55 * 60000, { surface: "place_page", expect: null });
  // E. Viral tour with mixed real visitors (28 attached + 12 cookieless = 30% unattached in 2h) -> ALL 40 COUNT!
  for (let i = 0; i < 40; i++) {
    const attached = i % 10 < 7; // 28 attached, 12 cookieless
    addViator("VIRAL200P1", 6 * 86400000 + i * 90000, {
      surface: "guide_pick",
      visitorHash: attached ? (i + 10).toString(16).padStart(32, "b") : null,
      expect: null,
    });
  }
  // F. Multi-offer robot sweep (4 distinct offers in 9s) -> ALL 4 flagged burst!
  const burstBase = 7 * 86400000;
  for (let i = 0; i < 4; i++) {
    addViator(`SWEEP${i}P1`, burstBase + i * 3000, { surface: "rail", expect: "burst" });
  }
  // G. Rapid double-tap on a real tour (1.2s apart) -> 1st counts, 2nd flagged repeat!
  const repBase = 8 * 86400000;
  addViator("DOUBLE55P1", repBase, { surface: "guide_pick", visitorHash: "c".repeat(32), expect: null });
  addViator("DOUBLE55P1", repBase + 1200, { surface: "guide_pick", visitorHash: "c".repeat(32), expect: "repeat" });
  // H. Synthetic fixture row -> flagged synthetic_fixture!
  addViator("1234P5", 9 * 86400000, { surface: "culture", campaign: "wf-culture-1234p5", expect: "synthetic_fixture" });

  for (const r of viatorRows) {
    await db.query(
      `insert into public.wf_viator_clicks (
         click_token, client_click_id, visitor_context_hash, provider, offer_id, page_key,
         surface, content_id, placement_campaign, attributed_campaign, destination_host,
         gclid, gbraid, wbraid, clicked_at, expires_at, redact_after
       ) values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
      [
        r.click_token, r.client_click_id, r.visitor_context_hash, r.provider, r.offer_id, r.page_key,
        r.surface, r.content_id, r.placement_campaign, r.attributed_campaign, r.destination_host,
        r.gclid, r.gbraid, r.wbraid, r.clicked_at, r.expires_at, r.redact_after,
      ],
    );
  }

  const rawCount = (await db.query("select count(*)::int as n from public.wf_viator_clicks")).rows[0].n;
  ok(rawCount === viatorRows.length, `PGlite: raw wf_viator_clicks preserves every row (${rawCount} === ${viatorRows.length}, zero deleted)`);

  const sqlQuality = (await db.query("select click_token, offer_id, has_visitor, not_counted_reason, counted from public.wf_viator_click_quality order by clicked_at, click_token")).rows;
  const sqlByToken = new Map(sqlQuality.map((r) => [r.click_token, r]));
  let sqlMismatches = 0;
  for (const r of viatorRows) {
    const got = sqlByToken.get(r.click_token);
    if (!got || got.not_counted_reason !== r._expect || got.counted !== (r._expect === null)) {
      sqlMismatches += 1;
    }
  }
  ok(sqlMismatches === 0, `PGlite wf_viator_click_quality matches every expected classification across ${viatorRows.length} rows (mismatches: ${sqlMismatches})`);

  const countedViewN = (await db.query("select count(*)::int as n from public.wf_viator_clicks_counted")).rows[0].n;
  const expectedCounted = viatorRows.filter((r) => r._expect === null).length; // 1+1+3+40+1 = 46
  ok(countedViewN === expectedCounted, `PGlite wf_viator_clicks_counted returns exactly ${expectedCounted} genuine taps (got ${countedViewN}, filtering 240 unattached spike + 4 burst + 1 repeat + 1 fixture)`);

  // Verify JS classifyViatorClickRows() matches Postgres 100% row-for-row!
  const jsClassified = hygiene.classifyViatorClickRows(viatorRows);
  const jsByToken = new Map(jsClassified.map((r) => [r.click_token, r]));
  let parityMismatches = 0;
  for (const r of sqlQuality) {
    const j = jsByToken.get(r.click_token);
    if (!j || j.not_counted_reason !== r.not_counted_reason || j.counted !== r.counted || j.has_visitor !== r.has_visitor) {
      parityMismatches += 1;
    }
  }
  ok(parityMismatches === 0, `JS classifyViatorClickRows() matches Postgres wf_viator_click_quality 100% row-for-row (mismatches: ${parityMismatches})`);

  // Also test wf_affiliate_clicks, wf_tp_clicks, and unified wf_partner_clicks_audit / wf_partner_clicks_counted
  const affBase = Date.parse("2026-12-09T12:00:00Z");
  const insAff = async (provider, offer, offsetMs, surface = "nye_hub") => {
    const t = tok("wf_");
    const cAt = new Date(affBase + offsetMs).toISOString();
    const eAt = new Date(affBase + offsetMs + 30 * 86400000).toISOString();
    await db.query(
      `insert into public.wf_affiliate_clicks (click_token, network, provider, offer_id, surface, clicked_at, expires_at)
       values ($1, $2, $3, $4, $5, $6, $7)`,
      [t, provider === "ticketmaster" ? "impact" : "cj", provider, offer, surface, cAt, eAt],
    );
    return t;
  };
  await insAff("ticketmaster", "tm_real_1", 0);
  await insAff("ticketmaster", "tm_real_1", 900); // repeat (< 5s)
  await insAff("undercover_tourist", "ut_qa", 60000, "qa"); // synthetic_fixture
  // Continuous 10-hit same-offer chain (every 4s) -> same_offer_burst!
  for (let i = 0; i < 10; i++) await insAff("ticketmaster", "tm_hammer", 300000 + i * 4000);

  await db.query(
    `insert into public.wf_tp_links (provider, offer_id, campaign_id, destination_url, short_url, marker, trs, verified_at)
     values ('tiqets', 'tp_offer_1', 100, 'https://www.tiqets.com/en/orlando/', 'https://tp.st/test123', 12345, 99999, now())`,
  );
  const tpTok1 = tok("wf_");
  const tpTokQa = tok("wf_");
  await db.query(
    `insert into public.wf_tp_clicks (click_token, network, provider, campaign_id, offer_id, surface, clicked_at, expires_at)
     values ($1, 'travelpayouts', 'tiqets', 100, 'tp_offer_1', 'guide_pick', $2, $3),
            ($4, 'travelpayouts', 'tiqets', 100, 'tp_offer_1', 'qa', $5, $6)`,
    [
      tpTok1, new Date(affBase + 600000).toISOString(), new Date(affBase + 600000 + 25 * 86400000).toISOString(),
      tpTokQa, new Date(affBase + 660000).toISOString(), new Date(affBase + 660000 + 25 * 86400000).toISOString(),
    ],
  );

  const auditRows = (await db.query("select source_table, network, provider, offer_id, has_visitor, counted, not_counted_reason from public.wf_partner_clicks_audit")).rows;
  const auditSummary = hygiene.summarizePartnerClickQuality(auditRows);
  const unifiedCountedN = (await db.query("select count(*)::int as n from public.wf_partner_clicks_counted")).rows[0].n;
  ok(auditSummary.counted === expectedCounted + 2 && unifiedCountedN === auditSummary.counted, `unified wf_partner_clicks_counted reports exact cross-partner human taps (${unifiedCountedN}, expected ${expectedCounted + 2})`);
  ok(auditSummary.byReason.unattached_offer_spike === 240, `audit summary isolates all 240 unattached_offer_spike rows (got ${auditSummary.byReason.unattached_offer_spike})`);
  ok(auditSummary.byReason.same_offer_burst === 10, `audit summary isolates 10 same_offer_burst rows on wf_affiliate_clicks (got ${auditSummary.byReason.same_offer_burst})`);
  ok(auditSummary.byReason.synthetic_fixture === 3, `audit summary isolates all 3 synthetic_fixture rows across tables (got ${auditSummary.byReason.synthetic_fixture})`);
  ok(auditSummary.byReason.burst === 4 && auditSummary.byReason.repeat === 2, `audit summary isolates 4 burst + 2 repeat rows (got burst=${auditSummary.byReason.burst}, repeat=${auditSummary.byReason.repeat})`);

  // Verify RLS / ACL: anon and authenticated cannot read ANY of the 8 views, and all are security_invoker.
  const views = [
    "wf_viator_click_quality", "wf_viator_clicks_counted",
    "wf_tp_click_quality", "wf_tp_clicks_counted",
    "wf_affiliate_click_quality", "wf_affiliate_clicks_counted",
    "wf_partner_clicks_audit", "wf_partner_clicks_counted",
  ];
  for (const v of views) {
    const inv = (await db.query(
      `select reloptions from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relname = $1`,
      [v],
    )).rows[0];
    ok(Array.isArray(inv?.reloptions) && inv.reloptions.includes("security_invoker=true"), `view ${v} has security_invoker=true`);
    const privs = (await db.query(
      `select has_table_privilege('anon', $1, 'SELECT') as a,
              has_table_privilege('authenticated', $1, 'SELECT') as u,
              has_table_privilege('service_role', $1, 'SELECT') as s`,
      [`public.${v}`],
    )).rows[0];
    ok(privs.a === false && privs.u === false && privs.s === true, `view ${v} grants SELECT only to service_role (anon=${privs.a}, auth=${privs.u}, service=${privs.s})`);
  }
  await db.close();
}

/* ── 2. Live Gateway Single-Offer Repeat Hammer & Distributed Flood ───────── */
{
  const viatorRoute = await import("../app/api/viator/go/route.js");
  const commerceRoute = await import("../app/api/commerce/go/route.js");
  const hotelsRoute = await import("../app/api/hotels/go/route.js");
  const tmRoute = await import("../app/api/ticketmaster/go/route.js");
  const feverRoute = await import("../app/api/fever/go/route.js");
  const stubhubRoute = await import("../app/api/stubhub/go/route.js");
  const reserveRoute = await import("../app/api/reserve/go/route.js");

  const OLD_VIATOR_URL = "https://www.viator.com/tours/Sarasota/Legacy-Boat-Tour/d22502-8888P1";
  const goUrl = (extra = "") => `https://www.gowayfind.com/api/viator/go?product=${encodeURIComponent(OLD_VIATOR_URL)}${extra}`;

  // 2a. Single IP+UA unproven repeat hammer from US outside Florida (bypasses zeroProofDesktopReason!)
  //     AND with query-string cache-busters appended inside ?product=
  rtc.__resetMemorySingleOfferStore();
  const nyHeaders = {
    "x-forwarded-for": "198.51.100.42",
    "x-vercel-ip-country": "US",
    "x-vercel-ip-country-region": "VA",
  };
  const nyStatuses = [];
  let nyRefusedReason = null;
  for (let i = 1; i <= 6; i++) {
    const before = captured.length;
    const bustedProduct = `${OLD_VIATOR_URL}?cb=${i}`;
    const res = await viatorRoute.GET(mkReq(
      `https://www.gowayfind.com/api/viator/go?product=${encodeURIComponent(bustedProduct)}`,
      { ua: UA.desktopChrome, meta: true, extra: nyHeaders },
    ));
    await settle();
    const evs = captured.slice(before);
    nyStatuses.push(res.status);
    if (i > rtc.SINGLE_OFFER_UNPROVEN_MAX) {
      const ref = evs.find((e) => e.event === "provider_redirect_refused");
      if (ref) nyRefusedReason = ref.properties.refusal_reason;
      ok(!evs.some((e) => e.event === "provider_redirect_started"), `US-non-FL single-offer hammer hit #${i} emits ZERO provider_redirect_started`);
      ok(!res.headers.get("location"), `US-non-FL single-offer hammer hit #${i} returns no partner Location`);
    }
  }
  ok(
    nyStatuses.slice(0, 3).every((s) => s === 302) && nyStatuses.slice(3).every((s) => s === 200),
    `US-non-FL single-offer unproven hammer passes hits 1..3 (302) and holds hits 4..6 (200 Continue) even with cache-busters (got ${nyStatuses.join(",")})`,
  );
  ok(nyRefusedReason === rtc.SINGLE_OFFER_REASONS.UNPROVEN_REPEAT, `single-offer unproven hammer records refusal_reason=${rtc.SINGLE_OFFER_REASONS.UNPROVEN_REPEAT} (got ${nyRefusedReason})`);

  // Human tapping Continue (wf_confirm=1) from that same IP+UA proceeds cleanly!
  {
    const before = captured.length;
    const res = await viatorRoute.GET(mkReq(goUrl("&wf_confirm=1"), { ua: UA.desktopChrome, meta: true, extra: nyHeaders }));
    await settle();
    const evs = captured.slice(before);
    ok(res.status === 302 && String(res.headers.get("location")).includes("viator.com"), "human tapping Continue (wf_confirm=1) after single-offer hold still reaches Viator");
    ok(evs.some((e) => e.event === "provider_redirect_started" && e.properties.click_proof === "continue_tap"), "Continue tap records click_proof=continue_tap");
  }

  // 2b. Mobile-UA single-offer unproven hammer (bypasses desktop-only rules) is also stopped at hit 4+!
  rtc.__resetMemorySingleOfferStore();
  const mobResults = [];
  for (let i = 1; i <= 5; i++) {
    const res = await viatorRoute.GET(mkReq(goUrl(), { ua: UA.mobileSafari, extra: { "x-forwarded-for": "203.0.113.77" } }));
    mobResults.push(res.status);
  }
  ok(
    mobResults.slice(0, 3).every((s) => s === 302) && mobResults.slice(3).every((s) => s === 200),
    `mobile-UA single-offer unproven hammer passes 1..3 and holds 4..5 (got ${mobResults.join(",")})`,
  );

  // 2c. Forged-Referer cookieless single-offer hammer: hits 1..15 pass (preserving 12-hit guard), hit 16+ held!
  rtc.__resetMemorySingleOfferStore();
  const forgedExtra = {
    "x-forwarded-for": "198.51.100.88",
    referer: "https://www.gowayfind.com/guides/sarasota",
  };
  let passCount = 0;
  let holdStatus = null;
  let holdReason = null;
  for (let i = 1; i <= 17; i++) {
    const before = captured.length;
    const res = await viatorRoute.GET(mkReq(goUrl(), { ua: UA.desktopChrome, meta: true, extra: forgedExtra }));
    await settle();
    if (i <= 15 && res.status === 302) passCount += 1;
    if (i === 16) {
      holdStatus = res.status;
      const ref = captured.slice(before).find((e) => e.event === "provider_redirect_refused");
      holdReason = ref && ref.properties.refusal_reason;
    }
  }
  ok(passCount === 15, `forged-Referer cookieless single-offer hits 1..15 pass (${passCount}/15)`);
  ok(holdStatus === 200 && holdReason === rtc.SINGLE_OFFER_REASONS.COOKIELESS_REPEAT, `forged-Referer single-offer hit 16 gets Continue (${holdStatus}/${holdReason})`);

  // 2d. Distributed rotating-IP unattached flood (25 unique IPs hitting ONE old Viator link with zero proof!)
  rtc.__resetMemorySingleOfferStore();
  const floodStatuses = [];
  let floodReason = null;
  for (let i = 1; i <= 24; i++) {
    const before = captured.length;
    const res = await viatorRoute.GET(mkReq(goUrl(), {
      ua: UA.mobileSafari,
      extra: { "x-forwarded-for": `192.0.2.${i}` },
    }));
    await settle();
    floodStatuses.push(res.status);
    if (i === 21) {
      const ref = captured.slice(before).find((e) => e.event === "provider_redirect_refused");
      floodReason = ref && ref.properties.refusal_reason;
    }
  }
  ok(
    floodStatuses.slice(0, 20).every((s) => s === 302) && floodStatuses.slice(20).every((s) => s === 200),
    `distributed rotating-IP unattached flood passes 1..20 and holds 21..24 at Continue (20=${floodStatuses[19]}, 21=${floodStatuses[20]})`,
  );
  ok(floodReason === rtc.SINGLE_OFFER_REASONS.UNATTACHED_FLOOD, `distributed flood records refusal_reason=${rtc.SINGLE_OFFER_REASONS.UNATTACHED_FLOOD} (got ${floodReason})`);

  // Positive human controls DURING the active flood on the EXACT same offer:
  for (const [label, url, reqOpts] of [
    ["cookied human (wf_device)", goUrl(), { ua: UA.mobileSafari, extra: { "x-forwarded-for": "192.0.2.201", cookie: "wf_device=d_real_visitor" } }],
    ["cookied human (PostHog cookie)", goUrl(), { ua: UA.desktopChrome, meta: true, extra: { "x-forwarded-for": "192.0.2.202", cookie: PH_COOKIE } }],
    ["page-tapped human (same-site Referer)", goUrl(), { ua: UA.desktopChrome, meta: true, extra: { "x-forwarded-for": "192.0.2.203", referer: "https://www.gowayfind.com/guides/sarasota" } }],
    ["page-tapped human (client click_id)", goUrl("&click_id=wf-human-tap-12345"), { ua: UA.desktopChrome, meta: true, extra: { "x-forwarded-for": "192.0.2.204" } }],
    ["off-site bio link (direct_link surface)", goUrl("&surface=instagram_bio"), { ua: UA.instagramIos, extra: { "x-forwarded-for": "192.0.2.205" } }],
    ["human tapping Continue (wf_confirm=1)", goUrl("&wf_confirm=1"), { ua: UA.mobileSafari, extra: { "x-forwarded-for": "192.0.2.206" } }],
  ]) {
    const res = await viatorRoute.GET(mkReq(url, reqOpts));
    ok(res.status === 302 && String(res.headers.get("location")).includes("viator.com"), `during active flood, ${label} STILL reaches Viator cleanly (status ${res.status})`);
  }

  // 2e. Real human taps (iOS, Instagram, Facebook, Pinterest, Android, desktop) pass across ALL 6 /api/*/go routes!
  rtc.__resetMemorySingleOfferStore();
  const routeMatrix = [
    ["viator", viatorRoute, `https://www.gowayfind.com/api/viator/go?product=${encodeURIComponent("https://www.viator.com/tours/Tampa/Clean-Tour/d666-7777P1")}`, "viator.com"],
    ["hotels", hotelsRoute, "https://www.gowayfind.com/api/hotels/go?name=" + encodeURIComponent("Days Inn Bradenton - Near the Gulf") + "&address=" + encodeURIComponent("3506 1st Street West, Bradenton, FL") + "&content=wfh-days-inn-bradenton-near-the-gulf-27469", "stay22.com"],
    ["ticketmaster", tmRoute, "https://www.gowayfind.com/api/ticketmaster/go?url=" + encodeURIComponent("https://www.ticketmaster.com/event/Z777"), "ticketmaster.com"],
    ["fever", feverRoute, "https://www.gowayfind.com/api/fever/go?url=" + encodeURIComponent("https://feverup.com/m/766582"), "fever.pxf.io"],
    ["stubhub", stubhubRoute, "https://www.gowayfind.com/api/stubhub/go?url=" + encodeURIComponent("https://www.stubhub.com/event/S777"), "stubhub.prf.hn"],
    ["commerce", commerceRoute, "https://www.gowayfind.com/api/commerce/go?provider=unknown&offer=clean777", null],
    ["reserve", reserveRoute, "https://www.gowayfind.com/api/reserve/go?placeId=ChIJ3Vyq7WTEwogRA-WDC7Mze2E&date=2026-12-20&time=19:00&party=2", null],
  ];
  for (const [name, mod, url, host] of routeMatrix) {
    for (const [label, ua, meta, extra] of [
      ["iOS Safari", UA.mobileSafari, false, {}],
      ["Instagram iOS", UA.instagramIos, false, {}],
      ["Instagram Android WV", UA.instagramAndroid, false, {}],
      ["Facebook Android WV", UA.facebookAndroid, false, {}],
      ["Pinterest iOS", UA.pinterestIos, false, {}],
      ["Android Chrome", UA.androidChrome, true, {}],
      ["Desktop Chrome + cookie", UA.desktopChrome, true, { cookie: "wf_device=d_human1" }],
    ]) {
      const before = captured.length;
      const res = await mod.GET(mkReq(url, { ua, meta, extra }));
      await settle();
      const evs = captured.slice(before);
      ok(res.status === 302 && !evs.some((e) => e.event === "provider_redirect_refused"), `${name} (${label}) is never refused (status ${res.status})`);
      if (host) ok(String(res.headers.get("location")).includes(host), `${name} (${label}) reaches ${host}`);
    }
  }

  // 2f. Off-switch and fail-open controls
  {
    rtc.__resetMemorySingleOfferStore();
    const throwingStore = { async record() { throw new Error("store-error"); } };
    const fo = await rtc.classifyRedirectRequest(
      mkReq(goUrl(), { ua: UA.mobileSafari, extra: { "x-forwarded-for": "198.51.100.99" } }),
      { offerKey: "viator:8888P1", singleOfferStore: throwingStore, env: {} },
    );
    ok(fo.klass === "human", `fail-open: throwing singleOfferStore classifies human (got ${fo.klass})`);

    const off = await rtc.classifyRedirectRequest(
      mkReq(goUrl(), { ua: UA.mobileSafari, extra: { "x-forwarded-for": "198.51.100.99" } }),
      { offerKey: "viator:8888P1", singleOfferStore: { async record() { return { actorCount: 999, offerUnprovenCount: 999 }; } }, env: { REDIRECT_SINGLE_OFFER_GATE: "off" } },
    );
    ok(off.klass === "human", `off-switch: REDIRECT_SINGLE_OFFER_GATE=off disables single-offer gate (got ${off.klass})`);
  }
}

/* ── 3. Click Writer Deduplication (Viator & Travelpayouts) ──────────────── */
{
  const viatorPosts = [];
  const sb = { url: "https://viator-dedupe.supabase.invalid", key: "test_key" };
  const vFetch = async (url, init = {}) => {
    if ((init.method || "GET") === "POST" && String(url).endsWith("/wf_viator_clicks")) {
      viatorPosts.push(JSON.parse(init.body));
      return new Response("", { status: 201 });
    }
    return new Response("[]", { status: 200 });
  };
  const t0 = new Date("2026-12-10T10:00:00Z");
  const H = (ip, ua) => new Headers({ "x-forwarded-for": ip, "user-agent": ua });
  const baseArgs = {
    offerId: "8888P1",
    destinationUrl: "https://www.viator.com/tours/Sarasota/Legacy-Boat-Tour/d22502-8888P1",
    pageHint: "viator-legacy",
    surface: "viator_legacy",
    trafficClass: "human",
  };

  viatorAttr.__resetViatorRecentHandoffs();
  const v1 = await viatorAttr.attributedViatorDestination({ ...baseArgs, distinctId: null }, { sb, fetch: vFetch, headers: H("198.51.100.10", UA.mobileSafari), now: t0 });
  const v2 = await viatorAttr.attributedViatorDestination({ ...baseArgs, distinctId: null }, { sb, fetch: vFetch, headers: H("198.51.100.10", UA.mobileSafari), now: new Date(t0.getTime() + 1500) });
  ok(v1.clickToken && v2.repeat === true && v2.clickToken === v1.clickToken && viatorPosts.length === 1, "Viator writer deduplicates rapid same-browser unattached repeat (1 row written)");

  // Two distinct cookied visitors behind the SAME IP+UA (shared Wi-Fi) MUST write separate rows!
  const vA = await viatorAttr.attributedViatorDestination({ ...baseArgs, distinctId: "visitor-a" }, { sb, fetch: vFetch, headers: H("198.51.100.10", UA.mobileSafari), now: new Date(t0.getTime() + 2000) });
  const vB = await viatorAttr.attributedViatorDestination({ ...baseArgs, distinctId: "visitor-b" }, { sb, fetch: vFetch, headers: H("198.51.100.10", UA.mobileSafari), now: new Date(t0.getTime() + 2500) });
  ok(vA.clickToken !== vB.clickToken && viatorPosts.length === 3, "Viator writer keeps distinct cookied visitors behind shared IP+UA strictly isolated");

  // After VIATOR_REPEAT_HANDOFF_MS (15s), a fresh row is written
  const vLater = await viatorAttr.attributedViatorDestination({ ...baseArgs, distinctId: null }, { sb, fetch: vFetch, headers: H("198.51.100.10", UA.mobileSafari), now: new Date(t0.getTime() + viatorAttr.VIATOR_REPEAT_HANDOFF_MS + 100) });
  ok(!vLater.repeat && vLater.clickToken !== v1.clickToken && viatorPosts.length === 4, "Viator writer writes a new row after VIATOR_REPEAT_HANDOFF_MS");

  // Travelpayouts writer deduplication
  const tpPosts = [];
  const tiqetsProg = tpLib.TP_PROGRAMS.tiqets;
  const tpReady = tpLib.tpReadiness();
  const tpFetch = async (url, init = {}) => {
    const u = String(url);
    if ((init.method || "GET") === "GET" && u.includes("/rest/v1/wf_tp_links")) {
      return new Response(JSON.stringify([{
        provider: "tiqets", offer_id: "tp_1", campaign_id: Number(tiqetsProg.campaignId),
        destination_url: "https://www.tiqets.com/en/orlando/", short_url: "https://tp.st/abc123",
        marker: Number(tpReady.marker), trs: Number(tpLib.TP_TRS), enabled: true,
      }]), { status: 200 });
    }
    if ((init.method || "GET") === "POST" && u.includes("/rest/v1/wf_tp_clicks")) {
      tpPosts.push(JSON.parse(init.body));
      return new Response("", { status: 201 });
    }
    return new Response("[]", { status: 200 });
  };
  tpAttr.__resetTpRecentHandoffs();
  const tpBase = { provider: "tiqets", offerId: "tp_1", destinationUrl: "https://www.tiqets.com/en/orlando/", surface: "guide_pick", trafficClass: "human" };
  const tp1 = await tpAttr.attributedTravelpayoutsDestination(tpBase, { sb, fetch: tpFetch, headers: H("198.51.100.20", UA.mobileSafari), now: t0 });
  const tp2 = await tpAttr.attributedTravelpayoutsDestination(tpBase, { sb, fetch: tpFetch, headers: H("198.51.100.20", UA.mobileSafari), now: new Date(t0.getTime() + 1000) });
  ok(tp1.token && tp2.repeat === true && tp2.token === tp1.token && tpPosts.length === 1, "Travelpayouts writer deduplicates rapid same-browser repeat (1 row written)");
}

/* ── 4. Crawler UA hardening with human carve-outs ───────────────────────── */
{
  for (const botUa of [
    "Go-http-client/2.0",
    "python-httpx/0.27.0",
    "Python-urllib/3.12",
    "axios/1.7.2",
    "Apache-HttpClient/4.5.14 (Java/17)",
    "PostmanRuntime/7.40.0",
    "Mozilla/5.0 Playwright/1.48",
    "Mozilla/5.0 Puppeteer",
    "Barkrowler/0.9",
  ]) {
    ok(isCrawler(botUa) === true, `isCrawler rejects automated client UA: ${botUa}`);
  }
  for (const humanUa of [
    UA.mobileSafari, UA.desktopChrome, UA.androidChrome,
    UA.instagramIos, UA.instagramAndroid, UA.facebookAndroid,
    UA.pinterestIos, UA.cubotAndroid, "", null,
  ]) {
    ok(isCrawler(humanUa) === false, `isCrawler allows human/in-app/empty UA: ${String(humanUa).slice(0, 40)}`);
  }
}

/* ── 5. Edge rate-limiting, robots.txt, and Command Center / PostHog readers */
{
  const mw = readFileSync(path.join(REPO, "middleware.js"), "utf8");
  const navBlock = (/const NAV_302_ROUTES = new Set\(\[([^\]]*)\]\)/.exec(mw) || [, ""])[1];
  const rlBlock = (/const RATE_LIMIT_ONLY_ROUTES = new Set\(\[([^\]]*)\]\)/.exec(mw) || [, ""])[1];
  const matcherBlock = (/matcher:\s*\[([\s\S]*?)\n\s*\],/.exec(mw) || [, ""])[1];
  for (const routePath of ["/api/viator/go", "/api/commerce/go", "/api/hotels/go", "/api/ticketmaster/go", "/api/fever/go", "/api/stubhub/go", "/api/reserve/go"]) {
    ok(matcherBlock.includes(`"${routePath}"`), `middleware.js matcher includes ${routePath}`);
    ok(navBlock.includes(`"${routePath}"`) || rlBlock.includes(`"${routePath}"`), `middleware.js treats ${routePath} as rate-limit-only (never same-origin 403)`);
  }

  const robotsSrc = readFileSync(path.join(REPO, "app/robots.js"), "utf8");
  ok(robotsSrc.includes('"/api/partner/outbound"'), "app/robots.js disallows /api/partner/outbound alongside all /api/*/go routes");

  // Command Center firstParty.partnerClickQuality — connected AND honest pre-migration 404
  const ccEnv = { SUPABASE_URL: "https://cc-fixture.supabase.invalid", SUPABASE_SERVICE_ROLE_KEY: "service_key_fixture" };
  const okAudit = await firstParty.partnerClickQuality(new Date("2026-12-01T00:00:00Z"), new Date("2026-12-10T00:00:00Z"), {
    env: ccEnv,
    cacheImpl: (_k, _t, fn) => fn(),
    fetchImpl: async () => new Response(JSON.stringify([
      { source_table: "wf_viator_clicks", provider: "viator", offer_id: "OLD1", has_visitor: false, counted: false, not_counted_reason: "unattached_offer_spike" },
      { source_table: "wf_viator_clicks", provider: "viator", offer_id: "OLD1", has_visitor: false, counted: false, not_counted_reason: "unattached_offer_spike" },
      { source_table: "wf_viator_clicks", provider: "viator", offer_id: "REAL1", has_visitor: true, counted: true, not_counted_reason: null },
      { source_table: "wf_affiliate_clicks", provider: "ticketmaster", offer_id: "TM1", has_visitor: null, counted: true, not_counted_reason: null },
    ]), { status: 200 }),
  });
  ok(
    okAudit.source.connected === true && okAudit.data.raw === 4 && okAudit.data.counted === 2 && okAudit.data.filtered === 2 && okAudit.data.byReason.unattached_offer_spike === 2,
    `firstParty.partnerClickQuality summarizes raw=4, counted=2, filtered=2 (got ${JSON.stringify(okAudit.data)})`,
  );
  const notMigrated = await firstParty.partnerClickQuality(new Date("2026-12-01T00:00:00Z"), new Date("2026-12-10T00:00:00Z"), {
    env: ccEnv,
    cacheImpl: (_k, _t, fn) => fn(),
    fetchImpl: async () => new Response("Not Found", { status: 404 }),
  });
  ok(notMigrated.source.connected === false && notMigrated.data === null && /20261210120000_wf_partner_clicks_bot_filter\.sql/.test(notMigrated.source.nextStep || ""), "firstParty.partnerClickQuality fails loudly (never fake 0) when SQL views are not applied yet");

  // PostHog partnerRedirectQuality HogQL shape
  const phQueries = [];
  const phRes = await posthogSrc.partnerRedirectQuality(new Date("2026-12-01T00:00:00Z"), new Date("2026-12-10T00:00:00Z"), {
    env: { POSTHOG_PERSONAL_API_KEY: "ph-test-key", POSTHOG_PROJECT_ID: "507756", POSTHOG_API_HOST: "https://posthog.invalid" },
    excludedUserIds: ["owner-1"],
    fetchImpl: async (_url, init) => {
      phQueries.push(JSON.parse(init.body || "{}"));
      return { ok: true, status: 200, json: async () => ({ columns: ["provider", "raw_human_redirects", "proven_human_redirects", "unproven_redirects", "refused_redirects"], results: [["viator", 120, 40, 80, 200]] }), text: async () => "" };
    },
  });
  const sqlText = phQueries[0]?.query?.query || "";
  ok(phRes.source.connected === true && phRes.data[0].proven_human_redirects === 40 && phRes.data[0].unproven_redirects === 80, "posthog.partnerRedirectQuality separates proven_human_redirects from unproven_redirects");
  ok(/click_proof/.test(sqlText) && /provider_redirect_refused/.test(sqlText), "posthog.partnerRedirectQuality HogQL queries click_proof and provider_redirect_refused");
}

globalThis.fetch = realFetch;

if (fail.length) {
  console.error("test-bot-affiliate-tap-filter: FAIL");
  for (const f of fail) console.error("  - " + f);
  process.exit(1);
}
console.log(`test-bot-affiliate-tap-filter: OK — ${pass} assertions (PGlite Postgres 16 SQL views + JS parity, 6 /api/*/go routes single-offer hammer & distributed flood vs human controls, Viator & TP writer dedupe, crawler UA hardening, middleware/robots/Command Center audit)`);
