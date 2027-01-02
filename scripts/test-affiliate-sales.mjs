// scripts/test-affiliate-sales.mjs — locks CJ + Impact sales tracking
// (lib/affiliateClickAttribution.js, lib/affiliateSales.js,
// /api/commerce/go, /api/ticketmaster/go, /api/cron/affiliate-sales).
//
// Drives the REAL route handlers and parsers against local fetch fixtures.
// Never contacts a network, never follows a partner URL.
import assert from "node:assert/strict";

process.env.WF_SUPPRESS_ANALYTICS = "1";
const SB = "https://affsales-fixture.supabase.co";
process.env.SUPABASE_URL = SB;
process.env.NEXT_PUBLIC_SUPABASE_URL = SB;
process.env.SUPABASE_SERVICE_ROLE_KEY = "fixture-service-key";
process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "fixture-anon-key";
process.env.CRON_SECRET = "fixture-cron-secret";
for (const k of ["CJ_API_TOKEN", "CJ_PERSONAL_ACCESS_TOKEN", "CJ_PUBLISHER_COMPANY_ID", "IMPACT_ACCOUNT_SID", "IMPACT_AUTH_TOKEN"]) delete process.env[k];

const attr = await import("../lib/affiliateClickAttribution.js");
const sales = await import("../lib/affiliateSales.js");
const { tmImpactLink } = await import("../lib/affiliates.js");
const { rawPathDeepLink, CJ_PID } = await import("../lib/deals.js");
const { GET: commerceGET } = await import("../app/api/commerce/go/route.js");
const { GET: tmGET } = await import("../app/api/ticketmaster/go/route.js");
const { GET: feverGET } = await import("../app/api/fever/go/route.js");
const { GET: cronGET } = await import("../app/api/cron/affiliate-sales/route.js");

let checks = 0;
const check = (cond, msg) => { assert.ok(cond, msg); checks += 1; };
const originalFetch = globalThis.fetch;
const HUMAN = { "user-agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1" };

// ── 1. Link tagging is exact and refuses foreign shapes ──────────────────
const utDest = "https://www.undercovertourist.com/orlando/walt-disney-world-tickets/";
const utLink = rawPathDeepLink(utDest, "coupon_wdw");
const tok = "wf_" + "ab".repeat(16);
const tagged = attr.withCjSid(utLink, tok);
check(tagged === `https://www.anrdoezrs.net/links/${CJ_PID}/type/dlg/sid/${tok}/${utDest}`, "CJ sid segment replaced, PID and destination untouched");
check(attr.withCjSid("https://www.dpbolvw.net/click-101643573-12174096?url=x", tok) === null, "non-dlg CJ link is refused");
check(attr.withCjSid(utLink, "bad sid!") === null, "unsafe sid refused");
check(attr.withCjSid(utLink.replace(CJ_PID, "999"), tok) === null, "a link without our PID is refused");
const tmLink = tmImpactLink("https://www.ticketmaster.com/event/Z7r9jZ1AAvk77", "event_page");
const tmTagged = new URL(attr.withImpactSubId2(tmLink, tok));
check(tmTagged.hostname === "ticketmaster.evyy.net" && tmTagged.searchParams.get("subId1") === "event_page" && tmTagged.searchParams.get("subId2") === tok, "Impact keeps subId1 surface, adds subId2 token");
check(tmTagged.searchParams.get("u") === "https://www.ticketmaster.com/event/Z7r9jZ1AAvk77", "Impact destination untouched");
check(attr.withImpactSubId2("https://evil.example/c/1/2/3?u=x", tok) === null, "foreign Impact host refused");
check(attr.withImpactSubId2(tmLink, "not-a-token") === null, "non-token subId2 refused");
const { feverOutUrl } = await import("../lib/affiliates.js");
const feverLink = feverOutUrl("https://feverup.com/m/766582", "event_detail");
const feverTagged = new URL(attr.withImpactSubId2(feverLink, tok));
check(feverTagged.hostname === "fever.pxf.io" && feverTagged.searchParams.get("subId1") === "event_detail" && feverTagged.searchParams.get("subId2") === tok, "Fever Impact keeps subId1 surface and adds subId2 token");

// ── 2. /api/commerce/go tags a UT click only after the click row is stored ──
function routeFetch({ writeStatus = 201, saved }) {
  return async (url, init = {}) => {
    const u = String(url);
    if (u.startsWith(SB + "/rest/v1/wf_deals")) {
      return new Response(JSON.stringify([{ id: 5, affiliate_url: utLink, link_ok: true }]), { status: 200, headers: { "content-type": "application/json" } });
    }
    if (u.startsWith(SB + "/rest/v1/wf_affiliate_clicks")) {
      assert.equal(init.method, "POST");
      saved.push(JSON.parse(init.body));
      return new Response(null, { status: writeStatus });
    }
    if (u.startsWith(SB)) return new Response("[]", { status: 200, headers: { "content-type": "application/json" } });
    throw new Error("unexpected network request in fixture: " + u);
  };
}

{
  const saved = [];
  globalThis.fetch = routeFetch({ saved });
  const res = await commerceGET(new Request("https://wayfind.test/api/commerce/go?provider=undercover_tourist&offer=5&surface=coupons_tab&page=/coupons&click_id=wf-client-1", { headers: HUMAN }));
  const loc = res.headers.get("location") || "";
  check(res.status === 302, "commerce/go redirects");
  check(saved.length === 1, "exactly one click row written");
  const row = saved[0];
  check(attr.isClickToken(row.click_token) && row.network === "cj" && row.provider === "undercover_tourist", "click row carries token, network and provider");
  check(row.surface === "coupons_tab" && row.page === "/coupons" && row.offer_id === "5", "click row carries surface, page and offer");
  check(loc === attr.withCjSid(utLink, row.click_token), "Location carries the SAME token that was stored");
}
{
  const saved = [];
  globalThis.fetch = routeFetch({ saved, writeStatus: 500 });
  const res = await commerceGET(new Request("https://wayfind.test/api/commerce/go?provider=undercover_tourist&offer=5&surface=coupons_tab", { headers: HUMAN }));
  check(res.headers.get("location") === utLink, "store failure keeps the classic tracked link (still pays), no token emitted");
}
{
  const saved = [];
  globalThis.fetch = routeFetch({ saved });
  const res = await commerceGET(new Request("https://wayfind.test/api/commerce/go?provider=undercover_tourist&offer=5&surface=x", { headers: { "user-agent": "Googlebot/2.1" } }));
  check(saved.length === 0 && !String(res.headers.get("location")).includes("anrdoezrs"), "crawler never writes a click or reaches CJ");
}

// ── 3. /api/ticketmaster/go adds subId2 only after the click row is stored ──
{
  const saved = [];
  globalThis.fetch = routeFetch({ saved });
  const res = await tmGET(new Request("https://wayfind.test/api/ticketmaster/go?url=" + encodeURIComponent("https://www.ticketmaster.com/event/Z7r9jZ1AAvk77") + "&surface=event_page&offer=tm-z7", { headers: HUMAN }));
  const loc = new URL(res.headers.get("location"));
  check(saved.length === 1 && saved[0].network === "impact" && saved[0].provider === "ticketmaster", "TM click row stored");
  check(loc.searchParams.get("subId2") === saved[0].click_token && loc.searchParams.get("subId1") === "event_page", "TM Location carries the stored token as subId2");
}
{
  const saved = [];
  globalThis.fetch = routeFetch({ saved, writeStatus: 503 });
  const res = await tmGET(new Request("https://wayfind.test/api/ticketmaster/go?url=" + encodeURIComponent("https://www.ticketmaster.com/event/Z7r9jZ1AAvk77") + "&surface=event_page", { headers: HUMAN }));
  const loc = new URL(res.headers.get("location"));
  check(loc.hostname === "ticketmaster.evyy.net" && !loc.searchParams.get("subId2"), "TM store failure keeps the classic Impact link, no token");
}

// ── 3b. /api/fever/go stores the click, then puts that token on Impact subId2 ──
{
  const saved = [];
  globalThis.fetch = routeFetch({ saved });
  const res = await feverGET(new Request("https://wayfind.test/api/fever/go?url=" + encodeURIComponent("https://feverup.com/m/766582") + "&surface=event_detail&offer=fever-766582", { headers: HUMAN }));
  const loc = new URL(res.headers.get("location"));
  check(saved.length === 1 && saved[0].network === "impact" && saved[0].provider === "fever", "Fever click row stored");
  check(loc.hostname === "fever.pxf.io" && loc.searchParams.get("subId2") === saved[0].click_token && loc.searchParams.get("subId1") === "event_detail", "Fever Location carries the stored token as subId2 and the surface as subId1");
  check(isClickTokenSafe(saved[0].click_token) && !String(saved[0].click_token).includes("@"), "Fever click token is opaque and not personal");
}
{
  const saved = [];
  globalThis.fetch = routeFetch({ saved, writeStatus: 503 });
  const res = await feverGET(new Request("https://wayfind.test/api/fever/go?url=" + encodeURIComponent("https://feverup.com/m/766582") + "&surface=event_detail", { headers: HUMAN }));
  const loc = new URL(res.headers.get("location"));
  check(loc.hostname === "fever.pxf.io" && !loc.searchParams.get("subId2"), "Fever store failure keeps the classic Impact link, no token");
}
{
  const saved = [];
  globalThis.fetch = routeFetch({ saved });
  const res = await feverGET(new Request("https://wayfind.test/api/fever/go?url=" + encodeURIComponent("https://evil.example/m/1") + "&surface=event_detail", { headers: HUMAN }));
  check(saved.length === 0 && !String(res.headers.get("location") || "").includes("fever.pxf.io"), "a non-Fever destination never writes a click or reaches Fever");
}

function isClickTokenSafe(value) {
  return attr.isClickToken(value);
}

// ── 4. Network record parsers ────────────────────────────────────────────
const cjRow = sales.normalizeCjRecord({
  commissionId: "2873612345", actionStatus: "new", actionTrackerName: "Sale", advertiserId: "4535786",
  advertiserName: "Undercover Tourist", orderId: "UT-1", postingDate: "2026-12-01T10:00:00Z",
  eventDate: "2026-11-30T21:15:00Z", lockingDate: "2027-01-10T00:00:00Z", original: true,
  pubCommissionAmountUsd: "12.345", saleAmountUsd: "246.90", shopperId: tok,
});
check(cjRow.provider === "undercover_tourist" && cjRow.click_token === tok && cjRow.state === "pending", "CJ record maps provider, token and state");
check(cjRow.commission_usd === 12.35 && cjRow.sale_amount_usd === 246.9 && cjRow.event_at === "2026-11-30T21:15:00.000Z", "CJ amounts and dates");
const cjStatic = sales.normalizeCjRecord({ commissionId: "1", actionStatus: "locked", advertiserName: "TicketNetwork", postingDate: "2026-12-01T00:00:00Z", shopperId: "coupon_wdw" });
check(cjStatic.click_token === null && cjStatic.sub_id === "coupon_wdw" && cjStatic.state === "approved" && cjStatic.provider === "ticketnetwork", "untokened CJ sale is KEPT with its sid");
check(sales.normalizeCjRecord({ commissionId: "2", advertiserName: "Fandango", postingDate: "2026-12-01T00:00:00Z", original: false }).state === "corrected", "CJ correction record flagged");
check(sales.normalizeCjRecord({ commissionId: "bad id;", postingDate: "2026-12-01" }) === null, "unsafe CJ id dropped");

const imRow = sales.normalizeImpactAction({
  Id: "19816.4567.123", CampaignId: 4272, CampaignName: "Ticketmaster", ActionTrackerName: "Online Sale",
  State: "APPROVED", Payout: "4.50", Amount: "180.00", Currency: "USD", EventDate: "2026-11-29T19:00:00-05:00",
  CreationDate: "2026-11-29T19:05:00-05:00", LockingDate: "2026-12-29T00:00:00-05:00", ClearedDate: "",
  SubId1: "event_page", SubId2: tok,
});
check(imRow.provider === "ticketmaster" && imRow.click_token === tok && imRow.sub_id === "event_page", "Impact maps provider, token, surface");
check(imRow.state === "approved" && imRow.commission_usd === 4.5 && imRow.sale_amount_usd === 180, "Impact state and USD amounts");
const imCad = sales.normalizeImpactAction({ Id: "9", CampaignName: "Ticketmaster CA", State: "PENDING", Payout: "3", Amount: "90", Currency: "CAD", EventDate: "2026-11-29T19:00:00Z" });
check(imCad.commission_usd === null && imCad.currency === "CAD", "non-USD payout never written into a USD column");
check(sales.providerFor("cj", "Some New Brand Inc.") === "cj_some_new_brand_inc", "unknown advertiser gets a stable provider key");

// ── 5. Config honesty: missing credentials are named, never "0 sales" ────
check(JSON.stringify(sales.cjConfig({}).missing) === JSON.stringify(["CJ_API_TOKEN", "CJ_PUBLISHER_COMPANY_ID"]), "CJ names both missing envs");
check(sales.cjConfig({ CJ_API_TOKEN: "t", CJ_PUBLISHER_COMPANY_ID: "abc" }).missing[0] === "CJ_PUBLISHER_COMPANY_ID", "CJ company id must be numeric");
check(JSON.stringify(sales.impactConfig({}).missing) === JSON.stringify(["IMPACT_ACCOUNT_SID", "IMPACT_AUTH_TOKEN"]), "Impact names both missing envs");

// ── 6. Sync: paging, isolation, upsert ───────────────────────────────────
{
  const upserts = [];
  let cjCalls = 0;
  const fetchImpl = async (url, init = {}) => {
    const u = String(url);
    if (u === "https://commissions.api.cj.com/query") {
      cjCalls += 1;
      const q = JSON.parse(init.body).query;
      check(/forPublishers: \["7654321"\]/.test(q) && init.headers["User-Agent"] === sales.WAYFIND_BOT_UA, "CJ query uses the company id and the generic bot UA");
      const second = /sinceCommissionId: "100"/.test(q);
      return new Response(JSON.stringify({ data: { publisherCommissions: {
        count: 1, payloadComplete: second, maxCommissionId: "100",
        records: [{ commissionId: second ? "101" : "100", actionStatus: "new", advertiserName: "Undercover Tourist", postingDate: "2026-12-01T00:00:00Z", pubCommissionAmountUsd: 5, saleAmountUsd: 100, shopperId: tok }],
      } } }), { status: 200 });
    }
    if (u.startsWith("https://api.impact.com/Mediapartners/IRabc1234567/Actions")) {
      check(init.headers.Authorization === "Basic " + Buffer.from("IRabc1234567:imp-token").toString("base64"), "Impact basic auth");
      return new Response(JSON.stringify({ Actions: [{ Id: "1.2.3", CampaignName: "Ticketmaster", State: "PENDING", Payout: "2", Amount: "50", Currency: "USD", EventDate: "2026-12-01T00:00:00Z", SubId2: tok }], "@nextpageuri": "https://evil.example/next" }), { status: 200 });
    }
    if (u.startsWith(SB + "/rest/v1/wf_affiliate_commissions")) {
      check(/on_conflict=network,action_id/.test(u) && /merge-duplicates/.test(init.headers.Prefer), "idempotent upsert");
      upserts.push(...JSON.parse(init.body));
      return new Response(null, { status: 201 });
    }
    throw new Error("unexpected " + u);
  };
  const env = { CJ_API_TOKEN: "cj-token", CJ_PUBLISHER_COMPANY_ID: "7654321", IMPACT_ACCOUNT_SID: "IRabc1234567", IMPACT_AUTH_TOKEN: "imp-token" };
  const out = await sales.syncAffiliateSales({ sb: { url: SB, key: "k" }, env, fetchImpl, now: new Date("2026-12-04T12:00:00Z") });
  check(cjCalls === 2 && out.cj.received === 2 && out.cj.pages === 2, "CJ follows maxCommissionId until payloadComplete");
  check(out.impact.status === "ok" && out.impact.pages === 1, "Impact never follows a next-page URL on a foreign host");
  check(upserts.length === 3 && upserts.every((r) => r.last_seen_at && !("first_seen_at" in r)), "all rows upserted; first_seen_at left to the insert default");

  const failing = async (url, init) => (String(url).includes("cj.com") ? new Response("no", { status: 401 }) : fetchImpl(url, init));
  const out2 = await sales.syncAffiliateSales({ sb: { url: SB, key: "k" }, env, fetchImpl: failing });
  check(out2.cj.status === "failed" && out2.cj.error === "cj_http_401" && out2.impact.status === "ok", "a CJ failure never hides Impact sales");
  check(/cj: failed cj_http_401; impact: 1 records/.test(sales.salesPulseNote(out2)), "pulse note names the failure");
}

// ── 7. Cron route contract ───────────────────────────────────────────────
{
  globalThis.fetch = async (url) => {
    if (String(url).startsWith(SB)) return new Response("[]", { status: 201 });
    throw new Error("unexpected " + url);
  };
  const unauth = await cronGET(new Request("https://wayfind.test/api/cron/affiliate-sales"));
  check(unauth.status === 401, "cron requires CRON_SECRET");
  const res = await cronGET(new Request("https://wayfind.test/api/cron/affiliate-sales", { headers: { authorization: "Bearer fixture-cron-secret" } }));
  const body = await res.json();
  check(res.status === 200 && body.configured === false && body.result.cj.status === "not_configured" && body.result.impact.missing.includes("IMPACT_AUTH_TOKEN"), "unconfigured networks are reported as awaiting credentials, not as 0 sales");

  process.env.CJ_API_TOKEN = "cj-token";
  process.env.CJ_PUBLISHER_COMPANY_ID = "7654321";
  globalThis.fetch = async (url) => {
    if (String(url).includes("commissions.api.cj.com")) return new Response("down", { status: 502 });
    if (String(url).startsWith(SB)) return new Response("[]", { status: 201 });
    throw new Error("unexpected " + url);
  };
  const failed = await cronGET(new Request("https://wayfind.test/api/cron/affiliate-sales", { headers: { authorization: "Bearer fixture-cron-secret" } }));
  check(failed.status === 500, "a network error is a failed job (job-watch sees it)");
  delete process.env.CJ_API_TOKEN;
  delete process.env.CJ_PUBLISHER_COMPANY_ID;
}

// ── 8. The cron is scheduled ─────────────────────────────────────────────
{
  const { readFileSync } = await import("node:fs");
  const v = JSON.parse(readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
  check(v.crons.filter((c) => c.path === "/api/cron/affiliate-sales").length === 1, "affiliate-sales cron scheduled exactly once");
}

globalThis.fetch = originalFetch;
console.log(`test-affiliate-sales: OK (${checks} checks)`);
