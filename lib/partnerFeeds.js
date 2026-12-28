// lib/partnerFeeds.js — read every joined partner's commission terms and Florida product feed
// from the affiliate networks, into wf_partner_rates and wf_partner_products.
//
// Owner, 2026-12-18: "I want Wayfind to have a comprehensive listing of events and shows" and
// "make sure Wayfind has all those affiliates inventory on them". Before this, only Ticketmaster
// reached the site through a live feed; TicketNetwork, TicketSmarter and the other CJ programs
// were hand-picked rows, so shows only they sold were missing.
//
// WHAT THIS READS (CJ, the network for TicketNetwork, TicketSmarter, Undercover Tourist,
// CityPASS, Fandango, VRBO and Epic Pass; see lib/affiliateSales.js)
//   1. Advertiser Lookup v2 (joined programs): each program's actions and their default
//      commission. A percent becomes rate_pct; a flat amount or a tiered rule is kept as
//      rate_text with rate_pct null, because a flat fee cannot be ranked against a percent
//      without the order value. lib/partnerChoice.js ranks only known percents.
//   2. Product Search (GraphQL `products`, every feed type) for the joined programs, one call per
//      Florida keyword, with the CJ tracked click URL built by CJ itself (linkCode).
//
// HONESTY RULES
//   - No credentials: `not_configured`, never "0 products".
//   - A network error is a failed step with its message; rows already read are still stored.
//   - When CJ rejects the product query (a field name it does not know), the cron records the
//     field list CJ reports through GraphQL introspection, so the query can be corrected from
//     what CJ says instead of guessed.
//   - Rows here are raw feed rows. Nothing is drawn on a page from this table without a
//     matching step that checks date, venue and link (lib/partnerChoice.js only reads rates).
//
// No I/O at import time; every network call takes an injectable fetch.
import { cjConfig, providerFor, WAYFIND_BOT_UA } from "./affiliateSales.js";
import { CJ_PID } from "./deals.js";

export const CJ_LOOKUP_URL = "https://advertiser-lookup.api.cj.com/v2/advertiser-lookup";
export const CJ_GRAPHQL_URL = "https://ads.api.cj.com/query";

// Florida search words for the product feeds. City names, not "Florida" alone: a ticket feed
// titles a listing "<show> - <venue> - <city>", and many never say the state.
export const FLORIDA_FEED_KEYWORDS = Object.freeze([
  "Florida", "Orlando", "Kissimmee", "Tampa", "St. Petersburg", "Clearwater", "Sarasota",
  "Bradenton", "Lakeland", "Miami", "Miami Beach", "Fort Lauderdale", "Hollywood", "Sunrise",
  "West Palm Beach", "Boca Raton", "Jacksonville", "St. Augustine", "Daytona Beach",
  "Melbourne", "Fort Myers", "Estero", "Naples", "Tallahassee", "Gainesville", "Pensacola",
  "Ocala", "Key West", "Panama City",
]);

// Programs whose product feed is inventory Wayfind lists (tickets, attractions, passes).
// VRBO and Epic Pass feeds are homes and ski passes, not Florida shows or attractions.
export const FEED_PROVIDERS = Object.freeze(["ticketnetwork", "ticketsmarter", "undercover_tourist", "citypass", "fandango"]);

export const PAGE_LIMIT = 1000;
export const MAX_PAGES_PER_KEYWORD = 5;

// ── Advertiser Lookup (XML) ─────────────────────────────────────────────────

function tag(xml, name) {
  const m = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i").exec(xml);
  return m ? decodeXml(m[1].trim()) : "";
}
function tagsAll(xml, name) {
  const out = [];
  const re = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "gi");
  let m;
  while ((m = re.exec(xml))) out.push(m[1]);
  return out;
}
function decodeXml(s) {
  return String(s)
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");
}

/** "8.00%" -> 8; "USD 5.00" or "" -> null. Only a single plain percent is a rate. */
export function parseRatePct(text) {
  const t = String(text || "").trim();
  const m = /^(\d{1,3}(?:\.\d+)?)\s*%$/.exec(t);
  if (!m) return null;
  const n = Number(m[1]);
  return Number.isFinite(n) && n >= 0 && n <= 100 ? Math.round(n * 1000) / 1000 : null;
}

/** Parse one Advertiser Lookup page into advertisers with their actions. */
export function parseAdvertiserLookup(xml) {
  const body = String(xml || "");
  const totalMatch = /<advertisers[^>]*total-matched="(\d+)"/i.exec(body);
  const advertisers = tagsAll(body, "advertiser").map((a) => {
    const actions = tagsAll(a, "action").map((act) => {
      const commission = tag(act, "commission");
      const defaultText = tag(commission, "default") || commission.replace(/<[^>]+>/g, " ").trim();
      return {
        id: tag(act, "id"),
        name: tag(act, "name"),
        type: tag(act, "type"),
        rate_text: defaultText.slice(0, 200),
        rate_pct: parseRatePct(defaultText),
      };
    }).filter((x) => x.id);
    return {
      advertiser_id: tag(a, "advertiser-id"),
      advertiser_name: tag(a, "advertiser-name"),
      relationship: tag(a, "relationship-status"),
      account_status: tag(a, "account-status"),
      actions,
    };
  }).filter((a) => a.advertiser_id);
  return { total: totalMatch ? Number(totalMatch[1]) : advertisers.length, advertisers };
}

// CJ's advertiser lookup echoes the request's token in its 401 body
// ("Not Authenticated: Bearer <token>"). That body lands in wf_job_pulse, so
// no part of a token may survive into an error (live 2026-12-24: the first
// characters of the CJ token were stored in a pulse note).
export function redactBearer(text) {
  return String(text || "").replace(/\bBearer\s+[^\s<>"']+/gi, "Bearer [redacted]");
}

export async function fetchCjJoinedAdvertisers({ token, cid, fetchImpl = fetch, signal }) {
  const all = [];
  for (let page = 1; page <= 10; page++) {
    const url = `${CJ_LOOKUP_URL}?requestor-cid=${encodeURIComponent(cid)}&advertiser-ids=joined&records-per-page=100&page-number=${page}`;
    const res = await fetchImpl(url, { headers: { Authorization: `Bearer ${token}`, "User-Agent": WAYFIND_BOT_UA, Accept: "application/xml" }, signal });
    const text = await res.text();
    if (!res.ok) throw new Error(`cj_lookup_${res.status}: ${redactBearer(text.replace(/\s+/g, " ")).slice(0, 160)}`);
    const { total, advertisers } = parseAdvertiserLookup(text);
    all.push(...advertisers);
    if (!advertisers.length || all.length >= total) break;
  }
  return all;
}

export function rateRowsFromAdvertisers(advertisers, now = new Date()) {
  const read_at = now.toISOString();
  const rows = [];
  for (const a of advertisers || []) {
    for (const act of a.actions || []) {
      rows.push({
        network: "cj",
        advertiser_id: String(a.advertiser_id).slice(0, 40),
        action_id: String(act.id).slice(0, 60),
        provider: providerFor("cj", a.advertiser_name),
        advertiser_name: a.advertiser_name ? String(a.advertiser_name).slice(0, 160) : null,
        action_name: act.name ? String(act.name).slice(0, 160) : null,
        action_type: act.type ? String(act.type).slice(0, 40) : null,
        rate_pct: act.rate_pct,
        rate_text: act.rate_text || null,
        read_at,
      });
    }
  }
  return rows;
}

// ── Product Search (GraphQL) ────────────────────────────────────────────────

// `products` covers shopping AND travel experience feeds; `shoppingProducts` covers
// shop goods only. Tickets, attractions and passes answered 0 from Dec 18 to Dec 25
// 2026 while we only asked the shopping one (developers.cj.com, Product Feed reference).
export function productQuery({ cid, pid, partnerIds, keyword, offset = 0, limit = PAGE_LIMIT, minimal = false }) {
  const ids = partnerIds.map((id) => JSON.stringify(String(id))).join(", ");
  const link = pid ? ` linkCode(pid: ${JSON.stringify(String(pid))}) { clickUrl }` : "";
  const kw = keyword ? `, keywords: [${JSON.stringify(keyword)}]` : "";
  return `{ products(companyId: ${JSON.stringify(String(cid))}, partnerIds: [${ids}]${kw}, offset: ${offset}, limit: ${limit}) { totalCount count resultList { id title description ${minimal ? "" : "link imageLink advertiserName "}advertiserId price { amount currency }${link} } } }`;
}

/**
 * Which product feeds the partners publish to us at all. An empty product search
 * cannot tell "no feed" from "our search is wrong"; this can. A feed a partner
 * marks private never appears here (CJ's own note), so zero feeds means the
 * partner has to open one, not that our code failed.
 */
export function feedListQuery({ cid, partnerIds }) {
  const ids = partnerIds.map((id) => JSON.stringify(String(id))).join(", ");
  return `{ productFeeds(companyId: ${JSON.stringify(String(cid))}, partnerIds: [${ids}]) { totalCount count resultList { adId feedName advertiserId advertiserName productCount lastUpdated sourceFeedType } } }`;
}

export async function fetchCjFeedList({ token, cid, partnerIds, fetchImpl = fetch, signal }) {
  const json = await gql(feedListQuery({ cid, partnerIds }), { token, fetchImpl, signal });
  if (Array.isArray(json.errors) && json.errors.length) return { error: String(json.errors[0]?.message || "error").slice(0, 300), feeds: [] };
  const list = json?.data?.productFeeds?.resultList;
  if (!Array.isArray(list)) return { error: "no productFeeds in CJ's answer", feeds: [] };
  return {
    error: null,
    feeds: list.slice(0, 50).map((f) => ({
      ad_id: String(f?.adId ?? "").slice(0, 40), name: String(f?.feedName || "").slice(0, 120),
      advertiser_id: String(f?.advertiserId ?? "").slice(0, 40), advertiser_name: String(f?.advertiserName || "").slice(0, 120),
      products: Number(f?.productCount) || 0, type: f?.sourceFeedType ? String(f.sourceFeedType).slice(0, 40) : null,
      last_updated: f?.lastUpdated ? String(f.lastUpdated).slice(0, 40) : null,
    })),
  };
}

export const INTROSPECTION_QUERY = `{ q: __type(name: "Query") { fields { name args { name type { name kind ofType { name kind ofType { name kind } } } } type { name kind ofType { name kind } } } } }`;

async function gql(query, { token, fetchImpl, signal }) {
  const res = await fetchImpl(CJ_GRAPHQL_URL, {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json", "User-Agent": WAYFIND_BOT_UA },
    body: JSON.stringify({ query }),
    signal,
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch {}
  if (!res.ok && !json) throw new Error(`cj_graphql_${res.status}: ${text.replace(/\s+/g, " ").slice(0, 200)}`);
  return json || {};
}

/** What CJ says the product query and product type look like (for a rejected query). */
export async function introspectProductSearch({ token, fetchImpl = fetch, signal }) {
  const q = await gql(INTROSPECTION_QUERY, { token, fetchImpl, signal });
  const fields = q?.data?.q?.fields || [];
  const sp = fields.find((f) => f.name === "products") || fields.find((f) => /product/i.test(f.name));
  const out = { query_fields: fields.map((f) => f.name).slice(0, 80), product_field: sp?.name || null, args: (sp?.args || []).map((a) => `${a.name}:${a.type?.name || a.type?.ofType?.name || a.type?.ofType?.ofType?.name || a.type?.kind}`) };
  const typeName = sp?.type?.name || sp?.type?.ofType?.name;
  if (typeName) {
    const t = await gql(`{ t: __type(name: ${JSON.stringify(typeName)}) { fields { name type { name kind ofType { name kind ofType { name } } } } } }`, { token, fetchImpl, signal });
    out.list_type = typeName;
    out.list_fields = (t?.data?.t?.fields || []).map((f) => f.name);
    const rl = (t?.data?.t?.fields || []).find((f) => f.name === "resultList");
    const itemType = rl?.type?.ofType?.ofType?.name || rl?.type?.ofType?.name || rl?.type?.name;
    if (itemType) {
      const it = await gql(`{ t: __type(name: ${JSON.stringify(itemType)}) { fields { name args { name } } } }`, { token, fetchImpl, signal });
      out.item_type = itemType;
      out.item_fields = (it?.data?.t?.fields || []).map((f) => (f.args?.length ? `${f.name}(${f.args.map((a) => a.name).join(",")})` : f.name));
    }
  }
  return out;
}

function money(v) {
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
}
function safeHttps(u) {
  const s = String(u || "").trim();
  return /^https:\/\/[^\s]+$/i.test(s) ? s.slice(0, 2000) : null;
}

export function normalizeCjProduct(p, { keyword, provider, now = new Date() } = {}) {
  if (!p || typeof p !== "object") return null;
  const id = String(p.id ?? "").trim();
  const title = String(p.title || "").replace(/\s+/g, " ").trim();
  if (!id || !title) return null;
  const iso = now.toISOString();
  return {
    network: "cj",
    product_id: id.slice(0, 200),
    provider: provider || providerFor("cj", p.advertiserName),
    advertiser_id: p.advertiserId != null ? String(p.advertiserId).slice(0, 40) : null,
    advertiser_name: p.advertiserName ? String(p.advertiserName).slice(0, 160) : null,
    title: title.slice(0, 500),
    description: p.description ? String(p.description).replace(/\s+/g, " ").trim().slice(0, 2000) : null,
    link: safeHttps(p.link),
    click_url: safeHttps(p.linkCode?.clickUrl),
    image_url: safeHttps(p.imageLink),
    price: money(p.price?.amount),
    currency: p.price?.currency ? String(p.price.currency).slice(0, 8) : null,
    keyword: keyword ? String(keyword).slice(0, 60) : null,
    raw: null, // every field we ask for has its own column
    last_seen_at: iso,
  };
}

// A product names Florida when its text says Florida or FL, or names a city that is only (or
// overwhelmingly) a Florida city. Gainesville, Naples, Melbourne, Hollywood and Sunrise are
// left out on purpose: each is also a big city elsewhere.
const FL_TEXT = /\bFlorida\b|,\s*FL\b|\bFL\s+\d{5}\b|\b(?:Orlando|Kissimmee|Tampa|St\.?\s*Petersburg|Clearwater|Sarasota|Bradenton|Lakeland|Miami|Fort\s+Lauderdale|Ft\.?\s+Lauderdale|West\s+Palm\s+Beach|Boca\s+Raton|Jacksonville|St\.?\s*Augustine|Daytona\s+Beach|Fort\s+Myers|Estero|Tallahassee|Pensacola|Ocala|Key\s+West)\b/i;
export function isFloridaProduct(row) {
  return FL_TEXT.test([row?.title, row?.description, row?.link].filter(Boolean).join(" "));
}

export const CATALOG_MAX_PAGES = 40;
// Reading stops here so the rows already read are stored inside the cron's 280 second limit.
export const FEED_READ_BUDGET_MS = 150000;

/**
 * Two ways in, because CJ's keyword match does not reach every catalog's text:
 *   1. one search per Florida keyword across the feed partners;
 *   2. when that finds nothing, each partner's whole catalog page by page, keeping the
 *      products whose own text names Florida (isFloridaProduct).
 * Both keep only products whose own text names Florida: "Hollywood", "Naples" and
 * "Melbourne" are also places elsewhere, and a keyword match alone cannot tell.
 * Past `budgetMs` it returns what it has, with `diag.stoppedAt` naming where it stopped.
 * `diag` records the totals CJ reported for both, so an empty result says which it was.
 */
export async function fetchCjProducts({ token, cid, pid, partnerIds, keywords = FLORIDA_FEED_KEYWORDS, fetchImpl = fetch, signal, maxPages = MAX_PAGES_PER_KEYWORD, catalogPages = CATALOG_MAX_PAGES, providers = {}, budgetMs = FEED_READ_BUDGET_MS, clock = Date.now }) {
  const byId = new Map();
  const errors = [];
  const diag = { keywordTotal: 0, keywordRead: 0, catalog: {} };
  const startedAt = clock();
  const outOfTime = (where) => {
    if (clock() - startedAt < budgetMs) return false;
    diag.stoppedAt = where;
    return true;
  };
  const done = (rejected) => ({ products: [...byId.values()], errors, calls, rejected, diag });
  let calls = 0;
  // CJ rejects a whole query over one unknown field. Fall back once to the exact fields
  // in its own `products` sample, so a renamed extra never empties the feed.
  let minimal = false;
  const page = async (ids, keyword, offset) => {
    calls++;
    let json = await gql(productQuery({ cid, pid, partnerIds: ids, keyword, offset, minimal }), { token, fetchImpl, signal });
    if (!minimal && Array.isArray(json.errors) && json.errors.length) {
      minimal = true; calls++; diag.fieldsRejected = String(json.errors[0]?.message || "error").slice(0, 200);
      json = await gql(productQuery({ cid, pid, partnerIds: ids, keyword, offset, minimal }), { token, fetchImpl, signal });
    }
    if (Array.isArray(json.errors) && json.errors.length) {
      errors.push({ keyword: keyword || null, message: String(json.errors[0]?.message || "error").slice(0, 300) });
      return null;
    }
    const sp = json?.data?.products;
    return { list: Array.isArray(sp?.resultList) ? sp.resultList : [], total: Number(sp?.totalCount) || 0 };
  };
  for (const keyword of keywords) {
    for (let p = 0; p < maxPages; p++) {
      if (outOfTime(`keyword ${keyword} page ${p}`)) return done(false);
      const got = await page(partnerIds, keyword, p * PAGE_LIMIT);
      if (!got) return done(true);
      if (p === 0) diag.keywordTotal += got.total;
      for (const item of got.list) {
        diag.keywordRead++;
        const row = normalizeCjProduct(item, { keyword, provider: providers[item?.advertiserId] });
        if (row && isFloridaProduct(row) && !byId.has(row.product_id)) byId.set(row.product_id, row);
      }
      if (got.list.length < PAGE_LIMIT || (p + 1) * PAGE_LIMIT >= got.total) break;
    }
  }
  if (byId.size === 0) {
    for (const id of partnerIds) {
      const seen = { total: 0, scanned: 0, florida: 0 };
      for (let p = 0; p < catalogPages; p++) {
        if (outOfTime(`catalog ${id} page ${p}`)) { diag.catalog[id] = seen; return done(false); }
        const got = await page([id], null, p * PAGE_LIMIT);
        if (!got) return done(true);
        if (p === 0) seen.total = got.total;
        seen.scanned += got.list.length;
        for (const item of got.list) {
          const row = normalizeCjProduct(item, { keyword: null, provider: providers[item?.advertiserId] });
          if (row && isFloridaProduct(row) && !byId.has(row.product_id)) { byId.set(row.product_id, row); seen.florida++; }
        }
        if (got.list.length < PAGE_LIMIT || (p + 1) * PAGE_LIMIT >= got.total) break;
      }
      diag.catalog[id] = seen;
    }
  }
  return done(false);
}

// ── Storage ─────────────────────────────────────────────────────────────────

async function upsert(sb, table, conflict, rows, { fetchImpl, signal }) {
  let stored = 0;
  for (let i = 0; i < rows.length; i += 500) {
    const chunk = rows.slice(i, i + 500);
    const res = await fetchImpl(`${sb.url}/rest/v1/${table}?on_conflict=${conflict}`, {
      method: "POST",
      headers: { apikey: sb.key, Authorization: `Bearer ${sb.key}`, "Content-Type": "application/json", Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify(chunk),
      signal,
    });
    if (!res.ok) {
      const t = await res.text().catch(() => "");
      throw new Error(`${table}_upsert_${res.status}: ${t.slice(0, 160)}`);
    }
    stored += chunk.length;
  }
  return stored;
}

async function logRun(sb, row, { fetchImpl, signal }) {
  try {
    await fetchImpl(`${sb.url}/rest/v1/wf_partner_feed_runs`, {
      method: "POST",
      headers: { apikey: sb.key, Authorization: `Bearer ${sb.key}`, "Content-Type": "application/json", Prefer: "return=minimal" },
      body: JSON.stringify(row),
      signal,
    });
  } catch {}
}

// ── One run ─────────────────────────────────────────────────────────────────

export async function syncPartnerFeeds({ sb, env = process.env, fetchImpl = fetch, signal, now = new Date(), keywords = FLORIDA_FEED_KEYWORDS } = {}) {
  const cfg = cjConfig(env);
  if (!cfg.ok) return { cj: { status: "not_configured", missing: cfg.missing } };
  // Our one CJ property id, the same constant every earning link carries. Until Dec 26 2026
  // this came from NEXT_PUBLIC_CJ_PID, which held a number CJ does not know as ours, and CJ
  // refuses the whole product search over it.
  const pid = CJ_PID;
  const result = { cj: { status: "ok", advertisers: 0, rates: 0, ratesStored: 0, products: 0, productsStored: 0, feedPartners: [], errors: [] } };
  const r = result.cj;

  let advertisers = [];
  try {
    advertisers = await fetchCjJoinedAdvertisers({ token: cfg.token, cid: cfg.cid, fetchImpl, signal });
    const rows = rateRowsFromAdvertisers(advertisers, now);
    r.advertisers = advertisers.length;
    r.rates = rows.length;
    r.ratesStored = rows.length ? await upsert(sb, "wf_partner_rates", "network,advertiser_id,action_id", rows, { fetchImpl, signal }) : 0;
    await logRun(sb, { network: "cj", step: "rates", ok: true, detail: { advertisers: r.advertisers, rates: r.rates } }, { fetchImpl, signal });
  } catch (e) {
    r.status = "failed";
    r.errors.push({ step: "rates", message: String(e?.message || e).slice(0, 300) });
    await logRun(sb, { network: "cj", step: "rates", ok: false, detail: { message: String(e?.message || e).slice(0, 300) } }, { fetchImpl, signal });
  }

  const feedAdvertisers = advertisers.filter((a) => FEED_PROVIDERS.includes(providerFor("cj", a.advertiser_name)));
  r.feedPartners = feedAdvertisers.map((a) => providerFor("cj", a.advertiser_name));
  if (!feedAdvertisers.length) return result;

  try {
    const got = await fetchCjProducts({ token: cfg.token, cid: cfg.cid, pid, partnerIds: feedAdvertisers.map((a) => a.advertiser_id), providers: Object.fromEntries(feedAdvertisers.map((a) => [a.advertiser_id, providerFor("cj", a.advertiser_name)])), keywords, fetchImpl, signal });
    r.products = got.products.length;
    r.productsStored = got.products.length ? await upsert(sb, "wf_partner_products", "network,product_id", got.products, { fetchImpl, signal }) : 0;
    let schema = null;
    if (got.rejected) {
      r.status = "failed";
      r.errors.push(...got.errors.map((x) => ({ step: "products", ...x })));
      try { schema = await introspectProductSearch({ token: cfg.token, fetchImpl, signal }); } catch (e) { schema = { error: String(e?.message || e).slice(0, 200) }; }
    }
    r.diag = got.diag;
    let feedList;
    try { feedList = await fetchCjFeedList({ token: cfg.token, cid: cfg.cid, partnerIds: feedAdvertisers.map((a) => a.advertiser_id), fetchImpl, signal }); }
    catch (e) { feedList = { error: String(e?.message || e).slice(0, 200), feeds: [] }; }
    r.feedList = feedList;
    await logRun(sb, { network: "cj", step: "products", ok: !got.rejected, detail: { calls: got.calls, products: r.products, stored: r.productsStored, partners: r.feedPartners, partnerIds: feedAdvertisers.map((a) => a.advertiser_id), diag: got.diag, feedList, errors: got.errors, schema } }, { fetchImpl, signal });
  } catch (e) {
    r.status = "failed";
    r.errors.push({ step: "products", message: String(e?.message || e).slice(0, 300) });
    await logRun(sb, { network: "cj", step: "products", ok: false, detail: { message: String(e?.message || e).slice(0, 300) } }, { fetchImpl, signal });
  }
  return result;
}

export function feedsPulseNote(result) {
  const r = result?.cj;
  if (!r) return "cj: no result";
  if (r.status === "not_configured") return `cj: awaiting ${(r.missing || []).join("+")}`;
  const err = r.errors?.length ? `; errors: ${r.errors.map((e) => `${e.step}: ${e.message}`).join(" | ").slice(0, 300)}` : "";
  // Say which kind of zero it is: the partner publishes no feed, or it does and nothing matched.
  const fl = r.feedList;
  const feeds = !fl ? "" : fl.error ? `; feed list unread: ${fl.error.slice(0, 80)}` : `; ${fl.feeds.length} feeds open to us`;
  return `cj: ${r.advertisers} programs, ${r.ratesStored} rates, ${r.productsStored} Florida products from ${r.feedPartners.join(",") || "none"}${feeds}${err}`;
}
