// scripts/test-partner-choice.mjs — locks the owner rule (2026-12-18): the same event, show,
// tour or ticket sold by several partners is shown ONCE, and its button goes to the partner
// that pays the most; an unknown rate is never guessed (the old order decides). Also locks the
// partner feed reader (lib/partnerFeeds.js): CJ terms parsing, product normalising, honest
// not_configured, a rejected product query recorded with CJ's own field list.
import assert from "node:assert/strict";
import { orderByPayout, choosePartner, ratesFromRows, parseManualRates, rateFor } from "../lib/partnerChoice.js";
import {
  parseRatePct, parseAdvertiserLookup, rateRowsFromAdvertisers, normalizeCjProduct,
  syncPartnerFeeds, feedsPulseNote, productQuery, fetchCjJoinedAdvertisers, redactBearer,
} from "../lib/partnerFeeds.js";

let n = 0;
const ok = (name, fn) => { fn(); n++; };

const A = { provider: "ticketmaster", tag: "A" };
const B = { provider: "ticketsmarter", tag: "B" };
const C = { provider: "fever", tag: "C" };

ok("no rates keeps the old first-match order", () => {
  assert.equal(choosePartner([A, B, C], null), A);
  assert.equal(choosePartner([A, B, C], new Map()), A);
  assert.equal(orderByPayout([A, B, C], {}).decidedBy, "existing_order");
});
ok("highest known rate wins when every rate is known", () => {
  const r = orderByPayout([A, B, C], { ticketmaster: 1, ticketsmarter: 9, fever: 6 });
  assert.deepEqual(r.order.map((x) => x.tag), ["B", "C", "A"]);
  assert.equal(r.decidedBy, "payout");
});
ok("an unknown rate keeps its place; known ones reorder among their own places", () => {
  const r = orderByPayout([A, B, C], { ticketsmarter: 5, fever: 6 });
  assert.deepEqual(r.order.map((x) => x.tag), ["A", "C", "B"]);
  assert.deepEqual(r.unknown, ["ticketmaster"]);
  assert.equal(r.winner, A, "unknown first seller is not overtaken by a guess");
});
ok("ties keep the old order", () => {
  assert.equal(choosePartner([A, B], { ticketmaster: 6, ticketsmarter: 6 }), A);
});
ok("the same partner twice is one listing", () => {
  const A2 = { provider: "TicketMaster", tag: "A2" };
  assert.deepEqual(orderByPayout([A, A2, B], {}).order.map((x) => x.tag), ["A", "B"]);
});
ok("bad rate values are unknown, never zero", () => {
  assert.equal(rateFor({ x: "abc" }, "x"), null);
  assert.equal(rateFor({ x: 150 }, "x"), null);
  assert.equal(rateFor({ x: "" }, "x"), null);
  assert.equal(rateFor(new Map([["x", 4]]), "X"), 4);
});
ok("rate rows: lowest sale percent per program, non-sale and flat amounts ignored, manual terms win", () => {
  const m = ratesFromRows([
    { provider: "ticketnetwork", action_type: "advanced sale", rate_pct: 9 },
    { provider: "ticketnetwork", action_type: "sale", rate_pct: 6 },
    { provider: "ticketnetwork", action_type: "lead", rate_pct: 50 },
    { provider: "fandango", action_type: "sale", rate_pct: null },
  ], parseManualRates('{"fever": 6, "bad": "x"}'));
  assert.equal(m.get("ticketnetwork"), 6);
  assert.equal(m.has("fandango"), false);
  assert.equal(m.get("fever"), 6);
  assert.equal(m.has("bad"), false);
  assert.equal(parseManualRates("not json"), null);
  assert.equal(parseManualRates("[1]"), null);
});

// ── Feed reader ──
ok("only a plain percent is a rate", () => {
  assert.equal(parseRatePct("8.00%"), 8);
  assert.equal(parseRatePct(" 12.5 % "), 12.5);
  assert.equal(parseRatePct("USD 5.00"), null);
  assert.equal(parseRatePct(""), null);
});
const XML = `<?xml version="1.0"?><cj-api><advertisers total-matched="2" records-returned="2" page-number="1">
<advertiser><advertiser-id>111</advertiser-id><advertiser-name>TicketNetwork</advertiser-name><account-status>Active</account-status><relationship-status>joined</relationship-status>
<actions><action><name>Sale</name><type>advanced sale</type><id>900</id><commission><default type="item-level">9.00%</default></commission></action>
<action><name>Bonus</name><type>lead</type><id>901</id><commission><default>USD 2.00</default></commission></action></actions></advertiser>
<advertiser><advertiser-id>222</advertiser-id><advertiser-name>Undercover Tourist &amp; Co</advertiser-name><actions><action><name>Sale</name><type>sale</type><id>902</id><commission><default>4.00%</default></commission></action></actions></advertiser>
</advertisers></cj-api>`;
ok("advertiser lookup XML becomes rate rows", () => {
  const { total, advertisers } = parseAdvertiserLookup(XML);
  assert.equal(total, 2);
  const rows = rateRowsFromAdvertisers(advertisers, new Date("2026-12-18T00:00:00Z"));
  assert.equal(rows.length, 3);
  assert.deepEqual(rows.map((r) => [r.provider, r.action_id, r.rate_pct]), [["ticketnetwork", "900", 9], ["ticketnetwork", "901", null], ["undercover_tourist", "902", 4]]);
  assert.equal(rows[1].rate_text, "USD 2.00");
});
ok("product rows keep only https links and real numbers", () => {
  const row = normalizeCjProduct({ id: "p1", title: " A Christmas Carol  - Ruth Eckerd Hall ", link: "http://x", imageLink: "https://img/x.jpg", advertiserName: "TicketNetwork", price: { amount: "45.5", currency: "USD" }, linkCode: { clickUrl: "https://www.anrdoezrs.net/click" } }, { keyword: "Clearwater" });
  assert.equal(row.title, "A Christmas Carol - Ruth Eckerd Hall");
  assert.equal(row.link, null);
  assert.equal(row.click_url, "https://www.anrdoezrs.net/click");
  assert.equal(row.price, 45.5);
  assert.equal(row.provider, "ticketnetwork");
  assert.equal(normalizeCjProduct({ id: "", title: "x" }), null);
  assert.match(productQuery({ cid: "1", pid: "2", partnerIds: ["111"], keyword: "Tampa" }), /linkCode\(pid: "2"\)/);
});

// ── One run against a fake network ──
const sb = { url: "https://sb.test", key: "k" };
function fakeFetch({ rejectProducts = false } = {}) {
  const writes = [], queries = [];
  const fn = async (url, init = {}) => {
    const u = String(url);
    if (u.startsWith(sb.url)) { writes.push({ u, body: init.body ? JSON.parse(init.body) : null }); return new Response(null, { status: 201 }); }
    if (u.startsWith("https://advertiser-lookup.api.cj.com/")) return new Response(XML, { status: 200 });
    if (u === "https://ads.api.cj.com/query") {
      const q = JSON.parse(init.body).query;
      queries.push(q);
      if (q.includes("__type")) return Response.json({ data: { q: { fields: [{ name: "products", args: [{ name: "companyId", type: { name: "ID" } }], type: { name: "ShoppingProductList" } }] }, t: { fields: [{ name: "resultList", type: { kind: "LIST", ofType: { name: "Product" } } }] } } });
      if (q.includes("productFeeds(")) return Response.json({ data: { productFeeds: { totalCount: 1, count: 1, resultList: [{ adId: "9", feedName: "Tickets", advertiserId: "111", advertiserName: "TicketNetwork", productCount: 12, sourceFeedType: "TRAVEL" }] } } });
      if (rejectProducts) return Response.json({ errors: [{ message: "Cannot query field \"imageLink\" on type \"Product\"." }] });
      return Response.json({ data: { products: { totalCount: 1, count: 1, resultList: [{ id: "p1", title: "NUTCRACKER! - Van Wezel - Sarasota", advertiserId: "111", advertiserName: "TicketNetwork", link: "https://www.ticketnetwork.com/x" }] } } });
    }
    throw new Error("unexpected fetch " + u);
  };
  return { fn, writes, queries };
}
const env = { CJ_API_TOKEN: "tok_live_value", CJ_PUBLISHER_COMPANY_ID: "123", NEXT_PUBLIC_CJ_PID: "456" };

const noCreds = await syncPartnerFeeds({ sb, env: {}, fetchImpl: async () => { throw new Error("no network without credentials"); } });
assert.equal(noCreds.cj.status, "not_configured");
assert.match(feedsPulseNote(noCreds), /awaiting CJ_API_TOKEN/);
n++;

{
  const f = fakeFetch();
  const r = await syncPartnerFeeds({ sb, env, fetchImpl: f.fn, keywords: ["Sarasota"] });
  assert.equal(r.cj.status, "ok");
  assert.equal(r.cj.ratesStored, 3);
  assert.equal(r.cj.productsStored, 1);
  assert.deepEqual(r.cj.feedPartners, ["ticketnetwork", "undercover_tourist"]);
  assert.ok(f.writes.some((w) => w.u.includes("wf_partner_products") && w.body[0].title.startsWith("NUTCRACKER!")));
  assert.match(feedsPulseNote(r), /3 rates, 1 Florida products/);
  const { CJ_PID } = await import("../lib/deals.js");
  const asked = f.queries.filter((q) => q.includes("products("));
  assert.ok(asked.length && asked.every((q) => q.includes(`linkCode(pid: "${CJ_PID}")`)) && !asked.some((q) => q.includes('"456"')), "the product search sends our own CJ property id, never the env value");
  assert.match(feedsPulseNote(r), /; 1 feeds open to us/, "the note says whether partners publish a feed");
  const logged = f.writes.find((w) => w.u.includes("wf_partner_feed_runs") && w.body.step === "products");
  assert.deepEqual(logged.body.detail.feedList.feeds.map((x) => [x.advertiser_id, x.products, x.type]), [["111", 12, "TRAVEL"]]);
  assert.match(productQuery({ cid: "1", partnerIds: ["111"] }), /^\{ products\(/, "asks for every feed type, not shop goods only");
  const { CLIPP_CJ_PRODUCTS_QUERY } = await import("../lib/clippDurableStore.js");
  const { CJ_CLIPP_ADVERTISER_ID, CJ_CLIPP_LINK_ID } = await import("../lib/deals.js");
  assert.ok(CLIPP_CJ_PRODUCTS_QUERY.includes(`partnerIds: ["${CJ_CLIPP_ADVERTISER_ID}"]`) && !CLIPP_CJ_PRODUCTS_QUERY.includes(CJ_CLIPP_LINK_ID), "Clipp is asked for by advertiser id, never by link id");
  n++;
}
{
  const f = fakeFetch({ rejectProducts: true });
  const r = await syncPartnerFeeds({ sb, env, fetchImpl: f.fn, keywords: ["Sarasota"] });
  assert.equal(r.cj.status, "failed");
  assert.equal(r.cj.ratesStored, 3, "rates still stored when the product query is rejected");
  const run = f.writes.find((w) => w.u.includes("wf_partner_feed_runs") && w.body.step === "products");
  assert.ok(run && run.body.ok === false && run.body.detail.schema && run.body.detail.schema.product_field === "products", "the rejected query records CJ's own field list");
  n++;
}

// ── The cron is closed without the secret ──
{
  process.env.CRON_SECRET = "s3cret";
  const { GET } = await import("../app/api/cron/partner-feeds/route.js");
  const res = await GET(new Request("https://wayfind.test/api/cron/partner-feeds"));
  assert.equal(res.status, 401);
  delete process.env.CRON_SECRET;
  n++;
}

// ── The event button goes through the shared rule ──
{
  const src = (await import("node:fs")).readFileSync(new URL("../lib/curatedEvents.js", import.meta.url), "utf8")
    .replace(/\/\/.*$/gm, "").replace(/\/\*[\s\S]*?\*\//g, "");
  const body = src.slice(src.indexOf("export function eventDetailTicketAction"));
  assert.match(body.slice(0, 4000), /choosePartner\(candidates,/, "eventDetailTicketAction picks through choosePartner");
  const page = (await import("node:fs")).readFileSync(new URL("../app/florida-events/[slug]/page.js", import.meta.url), "utf8");
  assert.match(page, /eventDetailTicketAction\(e, \{[^}]*rates: await loadPartnerRates\(\)/, "the Florida event page passes live rates");
  n++;
}

console.log(`test-partner-choice: ${n} checks passed (payout order, unknown-rate fallback, dedupe, CJ terms and feed parsing, cron auth, event page wiring)`);

// ── Whole-catalog fallback when CJ's keyword search finds nothing ──
{
  const { fetchCjProducts, isFloridaProduct } = await import("../lib/partnerFeeds.js");
  assert.equal(isFloridaProduct({ title: "Hamilton - Straz Center - Tampa" }), true);
  assert.equal(isFloridaProduct({ title: "Hamilton - Fox Theatre - Atlanta, GA" }), false);
  assert.equal(isFloridaProduct({ title: "Show - Hollywood, CA" }), false);
  const calls = [];
  const fetchImpl = async (url, init) => {
    const q = JSON.parse(init.body).query;
    calls.push(q);
    if (q.includes("keywords:")) return Response.json({ data: { products: { totalCount: 0, resultList: [] } } });
    return Response.json({ data: { products: { totalCount: 2, resultList: [
      { id: "fl1", title: "A Christmas Carol - Ruth Eckerd Hall - Clearwater, FL", advertiserName: "TicketNetwork" },
      { id: "ga1", title: "A Christmas Carol - Alliance Theatre - Atlanta, GA", advertiserName: "TicketNetwork" },
    ] } } });
  };
  const got = await fetchCjProducts({ token: "t", cid: "1", pid: null, partnerIds: ["111"], keywords: ["Tampa"], fetchImpl });
  assert.deepEqual(got.products.map((p) => p.product_id), ["fl1"], "only the Florida product is kept");
  assert.deepEqual(got.diag.catalog["111"], { total: 2, scanned: 2, florida: 1 });
  assert.ok(calls.some((q) => !q.includes("keywords:")), "the whole catalog was read without keywords");
  console.log("test-partner-choice: catalog fallback OK (Florida filter, per-partner totals)");
}

// ── Keyword matches from other states are dropped, and a slow feed still keeps what it read ──
{
  const { fetchCjProducts } = await import("../lib/partnerFeeds.js");
  const fetchImpl = async () => Response.json({ data: { products: { totalCount: 2, resultList: [
    { id: "ca", title: "Show - Hollywood, CA", advertiserId: "111" }, { id: "fl", title: "Show - Hollywood, FL", advertiserId: "111" },
  ] } } });
  const base = { token: "t", cid: "1", pid: "2", partnerIds: ["111"], fetchImpl, providers: { 111: "ticketnetwork" } };
  const got = await fetchCjProducts({ ...base, keywords: ["Hollywood"] });
  assert.deepEqual(got.products.map((p) => [p.product_id, p.provider]), [["fl", "ticketnetwork"]], "only the Florida show, credited by advertiser id");
  let t = 0;
  const slow = await fetchCjProducts({ ...base, keywords: ["Hollywood", "Tampa"], budgetMs: 10, clock: () => (t += 6) });
  assert.equal(slow.products.length, 1, "rows read before the time budget are kept");
  assert.equal(slow.rejected, false);
  assert.match(slow.diag.stoppedAt, /keyword Tampa/);
  console.log("test-partner-choice: out of state matches dropped, time budget keeps partial reads");
}

// ── The partner feed runs once a day (it ran every 20 minutes only while its first runs were read) ──
{
  const vercel = JSON.parse((await import("node:fs")).readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
  const jobs = (vercel.crons || []).filter((c) => c.path === "/api/cron/partner-feeds");
  assert.equal(jobs.length, 1, "exactly one partner-feeds cron");
  const [min, hour] = jobs[0].schedule.split(/\s+/);
  assert.ok(/^\d+$/.test(min) && /^\d+$/.test(hour), "partner-feeds runs once a day, not every few minutes: " + jobs[0].schedule);
  console.log("test-partner-choice: partner-feeds cron is daily (" + jobs[0].schedule + ")");
}

// ── The partner feed runs once a day (every 20 minutes was only for reading its first runs) ──
{
  const vercel = JSON.parse((await import("node:fs")).readFileSync(new URL("../vercel.json", import.meta.url), "utf8"));
  const jobs = (vercel.crons || []).filter((c) => c.path === "/api/cron/partner-feeds");
  assert.equal(jobs.length, 1, "exactly one partner-feeds cron");
  const [min, hour] = jobs[0].schedule.split(/\s+/);
  assert.ok(/^\d+$/.test(min) && /^\d+$/.test(hour), "partner-feeds runs once a day: " + jobs[0].schedule);
  console.log("test-partner-choice: partner-feeds cron is daily (" + jobs[0].schedule + ")");
}

// A CJ 401 echoes the token back; the error that reaches wf_job_pulse must not
// carry any part of it (live 2026-12-24).
{
  const secret = "RpPzOlSfaketoken0123456789";
  let msg = "";
  try {
    await fetchCjJoinedAdvertisers({ token: secret, cid: "1", fetchImpl: async () => ({ ok: false, status: 401, text: async () => `<?xml version="1.0"?> <cj-api><error-message>Not Authenticated: Bearer ${secret}</error-message></cj-api>` }) });
  } catch (e) { msg = String(e.message); }
  assert.ok(msg.startsWith("cj_lookup_401:"), "a refused lookup still names its status: " + msg);
  assert.ok(!msg.includes(secret.slice(0, 6)) && msg.includes("Bearer [redacted]"), "no part of the token survives into the error");
  assert.equal(redactBearer("x Bearer abc.def-123 y"), "x Bearer [redacted] y", "redactBearer hides the whole token");
  console.log("test-partner-choice: a CJ 401 never stores the token it echoes");
}
