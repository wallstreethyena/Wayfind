// lib/affiliateSales.js — pull sales and commissions from the CJ and Impact
// networks into wf_affiliate_commissions.
//
// WHO IS ON WHICH NETWORK (verified in this repo, 2026-12-04)
//   CJ (publisher PID 101643573): Undercover Tourist, TicketNetwork, Fandango,
//     Clipp, CityPASS, VRBO, TicketSmarter, Epic Pass. lib/deals.js.
//   Impact (media partner SID 7475855): Ticketmaster (and any other Impact
//     brand). lib/affiliates.js tmImpactLink.
//
// One pull per network covers EVERY advertiser on it, so this ledger also
// shows CJ and Impact sales from partners other than the two this was built
// for. A record is never dropped because it has no Wayfind click token: an
// unmatched sale is still money, and the owner briefing must see it.
//
// CREDENTIALS (server env only, never NEXT_PUBLIC_)
//   CJ:     CJ_API_TOKEN (or CJ_PERSONAL_ACCESS_TOKEN) + CJ_PUBLISHER_COMPANY_ID
//   Impact: IMPACT_ACCOUNT_SID + IMPACT_AUTH_TOKEN (read-only API token)
// A network whose credentials are absent is reported as `not_configured`,
// never as "0 sales".
//
// No I/O happens at import time. Every network call takes an injectable fetch
// so scripts/test-affiliate-sales.mjs exercises the real parsers.
import { credential } from "./envPlaceholder.js";
import { isClickToken } from "./affiliateClickAttribution.js";

export const WAYFIND_BOT_UA = "WayfindBot/1.0 (https://gowayfind.com)";
const CJ_ENDPOINT = "https://commissions.api.cj.com/query";
const IMPACT_BASE = "https://api.impact.com";
// CJ allows at most 31 days per posting-date window; Impact 45 days per
// last-updated window. Both stay a day inside the limit.
export const CJ_WINDOW_DAYS = 30;
export const IMPACT_WINDOW_DAYS = 44;
const MAX_PAGES = 20;

export function cjConfig(env = process.env) {
  const token = credential(env.CJ_API_TOKEN) || credential(env.CJ_PERSONAL_ACCESS_TOKEN);
  const cid = String(credential(env.CJ_PUBLISHER_COMPANY_ID) || "").trim();
  const missing = [];
  if (!token) missing.push("CJ_API_TOKEN");
  if (!/^\d+$/.test(cid)) missing.push("CJ_PUBLISHER_COMPANY_ID");
  return missing.length ? { ok: false, missing } : { ok: true, token, cid };
}

export function impactConfig(env = process.env) {
  const sid = String(credential(env.IMPACT_ACCOUNT_SID) || "").trim();
  const token = credential(env.IMPACT_AUTH_TOKEN);
  const missing = [];
  if (!/^[A-Za-z0-9]{10,64}$/.test(sid)) missing.push("IMPACT_ACCOUNT_SID");
  if (!token) missing.push("IMPACT_AUTH_TOKEN");
  return missing.length ? { ok: false, missing } : { ok: true, sid, token };
}

/** Map a network advertiser/campaign name to the Wayfind provider key. */
export function providerFor(network, name) {
  const n = String(name || "").toLowerCase();
  if (/undercover\s*tourist/.test(n)) return "undercover_tourist";
  if (/ticketmaster|live\s*nation|ticketweb/.test(n)) return "ticketmaster";
  if (/\bfever\b/.test(n)) return "fever";
  if (/ticketnetwork/.test(n)) return "ticketnetwork";
  if (/fandango/.test(n)) return "fandango";
  if (/clipp|clipper|localflavor/.test(n)) return "clipp";
  if (/citypass/.test(n)) return "citypass";
  if (/vrbo/.test(n)) return "vrbo";
  if (/ticketsmarter/.test(n)) return "ticketsmarter";
  if (/epic\s*pass|vail/.test(n)) return "epicpass";
  const slug = n.replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40);
  return slug ? `${network}_${slug}` : `${network}_unknown`;
}

function num(v) {
  if (v === null || v === undefined || v === "") return null;
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n * 100) / 100 : null;
}

function iso(v) {
  if (!v) return null;
  const d = new Date(v);
  return Number.isFinite(d.getTime()) ? d.toISOString() : null;
}

function subIdFields(raw) {
  const sub = String(raw || "").trim().slice(0, 120) || null;
  if (!sub) return { sub_id: null, click_token: null };
  return { sub_id: sub, click_token: isClickToken(sub) ? sub : null };
}

// ── CJ ────────────────────────────────────────────────────────────────────
// Commission Detail API, publisher side. shopperId is the `sid` we put on the
// outbound link; a correction arrives as its own commission record with
// original=false and a (usually negative) amount, so summing is correct.
const CJ_STATUS = { new: "pending", extended: "pending", locked: "approved", closed: "approved" };

export function normalizeCjRecord(r) {
  if (!r || typeof r !== "object") return null;
  const actionId = String(r.commissionId ?? "").trim();
  if (!/^[A-Za-z0-9_.:-]{1,160}$/.test(actionId)) return null;
  const eventAt = iso(r.eventDate);
  const postedAt = iso(r.postingDate);
  if (!eventAt && !postedAt) return null;
  const status = String(r.actionStatus || "").toLowerCase();
  const corrected = r.original === false;
  return {
    network: "cj",
    action_id: actionId,
    provider: providerFor("cj", r.advertiserName),
    advertiser_id: r.advertiserId != null ? String(r.advertiserId).slice(0, 40) : null,
    advertiser_name: r.advertiserName ? String(r.advertiserName).slice(0, 120) : null,
    action_name: r.actionTrackerName ? String(r.actionTrackerName).slice(0, 120) : null,
    order_ref: r.orderId ? String(r.orderId).slice(0, 120) : null,
    ...subIdFields(r.shopperId),
    state: corrected ? "corrected" : (CJ_STATUS[status] || "pending"),
    event_at: eventAt || postedAt,
    posted_at: postedAt,
    locked_at: iso(r.lockingDate),
    sale_amount_usd: num(r.saleAmountUsd),
    commission_usd: num(r.pubCommissionAmountUsd),
    currency: "USD",
    provider_updated_at: postedAt || eventAt,
  };
}

export function cjQuery(cid, since, before, sinceCommissionId) {
  const args = [
    `forPublishers: ["${cid}"]`,
    `sincePostingDate: "${since}"`,
    `beforePostingDate: "${before}"`,
  ];
  if (sinceCommissionId) args.push(`sinceCommissionId: "${String(sinceCommissionId).replace(/[^A-Za-z0-9_-]/g, "")}"`);
  return `{ publisherCommissions(${args.join(", ")}) { count payloadComplete maxCommissionId records { commissionId actionStatus actionTrackerName advertiserId advertiserName orderId postingDate eventDate lockingDate original pubCommissionAmountUsd saleAmountUsd shopperId } } }`;
}

/** Fetch every CJ commission posted in [since, before). */
export async function fetchCjCommissions({ token, cid, since, before, fetchImpl = fetch, signal }) {
  const rows = [];
  let cursor = null;
  for (let page = 0; page < MAX_PAGES; page++) {
    const res = await fetchImpl(CJ_ENDPOINT, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
        Accept: "application/json",
        "User-Agent": WAYFIND_BOT_UA,
      },
      body: JSON.stringify({ query: cjQuery(cid, since, before, cursor) }),
      cache: "no-store",
      signal,
    });
    if (!res.ok) throw new Error(`cj_http_${res.status}`);
    const body = await res.json();
    if (Array.isArray(body?.errors) && body.errors.length) {
      throw new Error("cj_graphql: " + String(body.errors[0]?.message || "error").slice(0, 120));
    }
    const data = body?.data?.publisherCommissions;
    if (!data || !Array.isArray(data.records)) throw new Error("cj_invalid_payload");
    rows.push(...data.records);
    if (data.payloadComplete !== false || !data.maxCommissionId || data.records.length === 0) {
      return { records: rows, pages: page + 1 };
    }
    cursor = data.maxCommissionId;
  }
  throw new Error("cj_page_limit");
}

// ── Impact ────────────────────────────────────────────────────────────────
// Partner API, GET /Mediapartners/{AccountSID}/Actions. SubId1 is the
// surface (Ticketmaster and Fever); SubId2 is the click token. Impact
// returns those values on the action, which is how a sale joins a click.
const IMPACT_STATE = { pending: "pending", approved: "approved", reversed: "reversed" };

export function normalizeImpactAction(a) {
  if (!a || typeof a !== "object") return null;
  const actionId = String(a.Id ?? "").trim();
  if (!/^[A-Za-z0-9_.:-]{1,160}$/.test(actionId)) return null;
  const eventAt = iso(a.EventDate) || iso(a.CreationDate);
  if (!eventAt) return null;
  const token = isClickToken(a.SubId2) ? a.SubId2 : (isClickToken(a.SubId1) ? a.SubId1 : null);
  const surface = String(a.SubId1 || "").trim().slice(0, 120) || null;
  const state = IMPACT_STATE[String(a.State || "").toLowerCase()] || "pending";
  const currency = /^[A-Z]{3}$/.test(String(a.Currency || "")) ? a.Currency : "USD";
  return {
    network: "impact",
    action_id: actionId,
    provider: providerFor("impact", a.CampaignName),
    advertiser_id: a.CampaignId != null ? String(a.CampaignId).slice(0, 40) : null,
    advertiser_name: a.CampaignName ? String(a.CampaignName).slice(0, 120) : null,
    action_name: a.ActionTrackerName ? String(a.ActionTrackerName).slice(0, 120) : null,
    order_ref: a.Oid ? String(a.Oid).slice(0, 120) : null,
    sub_id: surface,
    click_token: token,
    // ClearedDate means Impact cleared the commission for withdrawal. That is
    // not cash received. Cash stays unknown until a bank remittance is read.
    state,
    event_at: eventAt,
    posted_at: iso(a.CreationDate),
    locked_at: iso(a.LockingDate),
    // Impact reports Amount/Payout in the action's own currency. Store USD
    // figures only when the action is in USD; anything else keeps the raw
    // values out of the USD columns rather than mislabel them.
    sale_amount_usd: currency === "USD" ? num(a.Amount) : null,
    commission_usd: currency === "USD" ? num(a.Payout) : null,
    currency,
    provider_updated_at: iso(a.ClearedDate) || iso(a.LockingDate) || iso(a.CreationDate) || eventAt,
  };
}

/** Fetch every Impact action updated in [start, end]. */
export async function fetchImpactActions({ sid, token, start, end, fetchImpl = fetch, signal }) {
  const auth = "Basic " + Buffer.from(`${sid}:${token}`).toString("base64");
  const q = new URLSearchParams({ StartDate: start, EndDate: end, PageSize: "1000", Page: "1" });
  let url = `${IMPACT_BASE}/Mediapartners/${encodeURIComponent(sid)}/Actions?${q}`;
  const rows = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const res = await fetchImpl(url, {
      headers: { Authorization: auth, Accept: "application/json", "User-Agent": WAYFIND_BOT_UA },
      cache: "no-store",
      signal,
    });
    if (!res.ok) throw new Error(`impact_http_${res.status}`);
    const body = await res.json();
    if (!body || !Array.isArray(body.Actions)) throw new Error("impact_invalid_payload");
    rows.push(...body.Actions);
    const next = String(body["@nextpageuri"] || "").trim();
    // Only follow a relative next page on Impact's own API, never a host the
    // response names.
    if (!next || body.Actions.length === 0 || !next.startsWith(`/Mediapartners/${sid}/Actions`)) {
      return { records: rows, pages: page + 1 };
    }
    url = IMPACT_BASE + next;
  }
  throw new Error("impact_page_limit");
}

/** Upsert normalized rows. first_seen_at is left to its column default on insert. */
export async function upsertCommissions(sb, rows, { fetchImpl = fetch, signal } = {}) {
  const clean = rows.filter(Boolean);
  if (!clean.length) return 0;
  const now = new Date().toISOString();
  for (let i = 0; i < clean.length; i += 500) {
    const batch = clean.slice(i, i + 500).map((r) => ({ ...r, last_seen_at: now }));
    const res = await fetchImpl(`${sb.url}/rest/v1/wf_affiliate_commissions?on_conflict=network,action_id`, {
      method: "POST",
      headers: {
        apikey: sb.key,
        Authorization: `Bearer ${sb.key}`,
        "Content-Type": "application/json",
        Prefer: "resolution=merge-duplicates,return=minimal",
      },
      body: JSON.stringify(batch),
      cache: "no-store",
      signal,
    });
    if (!res.ok) {
      const t = await res.text().catch(() => "");
      throw new Error(`commissions_upsert_${res.status}: ${t.slice(0, 120)}`);
    }
  }
  return clean.length;
}

function dayStart(d) {
  const x = new Date(d);
  x.setUTCHours(0, 0, 0, 0);
  return x;
}

/** The windows each network is asked for on one run. */
export function syncWindows(now = new Date()) {
  const end = new Date(now);
  const cjSince = dayStart(new Date(end.getTime() - CJ_WINDOW_DAYS * 86400000));
  const impactStart = dayStart(new Date(end.getTime() - IMPACT_WINDOW_DAYS * 86400000));
  return {
    cj: { since: cjSince.toISOString(), before: end.toISOString() },
    impact: { start: impactStart.toISOString().replace(/\.\d{3}Z$/, "Z"), end: end.toISOString().replace(/\.\d{3}Z$/, "Z") },
  };
}

/**
 * Run both networks independently. A failure or missing credential on one
 * never hides the other's sales.
 */
export async function syncAffiliateSales({ sb, env = process.env, now = new Date(), fetchImpl = fetch, signal } = {}) {
  const win = syncWindows(now);
  const out = { cj: null, impact: null };

  const cj = cjConfig(env);
  if (!cj.ok) {
    out.cj = { status: "not_configured", missing: cj.missing };
  } else {
    try {
      const { records, pages } = await fetchCjCommissions({ token: cj.token, cid: cj.cid, ...win.cj, fetchImpl, signal });
      const rows = records.map(normalizeCjRecord);
      const stored = await upsertCommissions(sb, rows, { fetchImpl, signal });
      out.cj = { status: "ok", received: records.length, stored, skipped: rows.filter((r) => !r).length, pages };
    } catch (e) {
      out.cj = { status: "failed", error: String(e?.message || e).slice(0, 160) };
    }
  }

  const imp = impactConfig(env);
  if (!imp.ok) {
    out.impact = { status: "not_configured", missing: imp.missing };
  } else {
    try {
      const { records, pages } = await fetchImpactActions({ sid: imp.sid, token: imp.token, ...win.impact, fetchImpl, signal });
      const rows = records.map(normalizeImpactAction);
      const stored = await upsertCommissions(sb, rows, { fetchImpl, signal });
      out.impact = { status: "ok", received: records.length, stored, skipped: rows.filter((r) => !r).length, pages };
    } catch (e) {
      out.impact = { status: "failed", error: String(e?.message || e).slice(0, 160) };
    }
  }
  return out;
}

/** One-line pulse note a human can act on. */
export function salesPulseNote(result) {
  const part = (name, r) => {
    if (!r) return `${name}: not run`;
    if (r.status === "ok") return `${name}: ${r.received} records, ${r.stored} stored`;
    if (r.status === "not_configured") return `${name}: awaiting ${r.missing.join("+")}`;
    return `${name}: failed ${r.error}`;
  };
  return (part("cj", result.cj) + "; " + part("impact", result.impact)).slice(0, 180);
}
