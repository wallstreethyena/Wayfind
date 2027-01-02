// lib/affiliateClickAttribution.js — server-only click tokens for the CJ and
// Impact networks (Undercover Tourist, TicketNetwork, Fandango via CJ;
// Ticketmaster via Impact).
//
// WHY THIS EXISTS (2026-12-04)
// Undercover Tourist and Ticketmaster took 25 of 56 partner redirects in four
// days, and Wayfind could not see a single sale from either: the outbound link
// carried only a fixed CJ sid per deal row (`coupon_wdw`) or the surface name
// as Impact subId1. A network report could say "one sale on coupon_wdw", never
// which page, post or card produced it. Viator and Travelpayouts already solve
// this with a durable opaque token; this is the same rule for CJ and Impact.
//
// THE RULE (same as lib/travelpayoutsAttribution.js)
// A token leaves Wayfind only AFTER its click row is durably stored. If the
// insert fails, times out, or the request is not a human, the caller keeps the
// already validated classic affiliate URL (still attributed to Wayfind, just
// not joinable to a page). Never emit a token the database cannot later join.
//
// WHAT CHANGES ON THE OUTBOUND LINK, AND WHAT DOES NOT
//   CJ dlg raw-path links: only the `/sid/<value>/` path segment is replaced
//   by the token. PID, link type and destination are untouched, and the
//   result must still carry our PID (hasCjPid) or it is refused.
//   Impact (ticketmaster.evyy.net and fever.pxf.io): subId1 keeps the surface
//   it always had; the token rides in subId2. Host and /c/<sid>/<ad>/<program>
//   path are untouched. Impact documents subId1 and subId2 as partner-only
//   values up to 255 characters. The Wayfind token is `wf_` plus 32 hex
//   characters (35), the same shape the click ledger already stores.
import { createHash, randomBytes } from "node:crypto";
import { sbAdmin } from "./commandCenter/supabaseAdmin.js";
import { evaluateProductionWrite } from "./productionWriteFirewall.js";
import { hasCjPid } from "./deals.js";

export const CLICK_TOKEN_RX = /^wf_[0-9a-f]{32}$/;
// The longest referral window either network applies to these advertisers is
// well under this; a sale reported later than this cannot honestly be joined.
export const AFFILIATE_CLICK_TTL_DAYS = 45;
const MAX_ATTRIBUTION_MS = 1500;

// Providers whose outbound link is a CJ dlg raw-path link (lib/deals.js
// rawPathDeepLink / tnRawPathDeepLink / fandangoRawPathDeepLink and
// lib/cityPassOffers.js cityPassTrackedUrl) and so carry a replaceable
// `/sid/<value>/` path segment.
export const CJ_DLG_PROVIDERS = new Set(["undercover_tourist", "ticketnetwork", "fandango", "citypass"]);
// Providers whose outbound link is a CJ click-<PID>-<linkId>?url=...&sid=...
// link (lib/cjPartners.js cjPartnerDeepLink, lib/deals.js clippDeepLink).
export const CJ_CLICK_PROVIDERS = new Set(["ticketsmarter", "epicpass", "vrbo", "clipp"]);
export const CJ_ATTRIBUTED_PROVIDERS = new Set([...CJ_DLG_PROVIDERS, ...CJ_CLICK_PROVIDERS]);
const CJ_DLG_RX = /^(https:\/\/www\.anrdoezrs\.net\/links\/\d+\/type\/dlg\/sid\/)([^/]+)(\/https:\/\/.+)$/;
const CJ_CLICK_HOST_RX = /^(?:www\.)?(?:kqzyfj\.com|jdoqocy\.com|dpbolvw\.net|anrdoezrs\.net|tkqlhce\.com)$/i;
const CJ_CLICK_PATH_RX = /^\/click-\d+-\d+$/;
const IMPACT_TM_RX = /^https:\/\/ticketmaster\.evyy\.net\/c\/\d+\/\d+\/\d+$/;
const IMPACT_FEVER_RX = /^https:\/\/fever\.pxf\.io\/c\/\d+\/\d+\/\d+$/;
// Impact partner docs: SubId2 is alphanumeric, 255 characters max.
export const IMPACT_SUBID_MAX = 255;

export function isClickToken(value) {
  return CLICK_TOKEN_RX.test(String(value || ""));
}

/** Replace the sid segment of a CJ dlg raw-path link. null when the URL is not that shape. */
export function withCjSid(url, sid) {
  const m = CJ_DLG_RX.exec(String(url || ""));
  if (!m || !/^[A-Za-z0-9_.:-]{1,64}$/.test(String(sid || ""))) return null;
  const out = m[1] + sid + m[3];
  return hasCjPid(out) ? out : null;
}

/** Set the sid query param of a CJ /click-<pid>-<linkId>?url=... link. null when not that shape. */
export function withCjClickSid(url, sid) {
  if (!/^[A-Za-z0-9_.:-]{1,64}$/.test(String(sid || ""))) return null;
  let u;
  try { u = new URL(String(url || "")); } catch { return null; }
  if (u.protocol !== "https:" || !CJ_CLICK_HOST_RX.test(u.hostname) || !CJ_CLICK_PATH_RX.test(u.pathname)) return null;
  if (!u.searchParams.get("url")) return null;
  u.searchParams.set("sid", String(sid));
  const out = u.toString();
  return hasCjPid(out) ? out : null;
}

function tagNetworkUrl(network, provider, trackedUrl, token) {
  if (network === "impact") return withImpactSubId2(trackedUrl, token);
  if (CJ_CLICK_PROVIDERS.has(provider)) return withCjClickSid(trackedUrl, token);
  return withCjSid(trackedUrl, token);
}

/** Add the click token as Impact subId2 on a Ticketmaster or Fever Impact link. null when not that shape. */
export function withImpactSubId2(url, token) {
  let u;
  try { u = new URL(String(url || "")); } catch { return null; }
  const hostPath = u.origin + u.pathname;
  if ((!IMPACT_TM_RX.test(hostPath) && !IMPACT_FEVER_RX.test(hostPath)) || !u.searchParams.get("u")) return null;
  if (!isClickToken(token)) return null;
  if (String(token).length > IMPACT_SUBID_MAX) return null;
  u.searchParams.set("subId2", token);
  return u.toString();
}

// ONE VISITOR, ONE OFFER, ONE CLICK ROW (2026-12-09).
// Dec 7 to 9: 16 of 61 rows were the same offer asked for again 0.4 to 1.3 s
// later by the same tap (lib/partnerTapGuard.js has the page side). A repeat
// hand-off of the same offer from the same browser inside REPEAT_HANDOFF_MS
// reuses the first click's token instead of writing a second row: the partner
// sees the same subId either way, and the count stays one intent per row.
// Kept in this function instance's memory only (a short-lived, salted hash of
// address + browser + offer; nothing about the visitor is stored). A repeat
// that lands on another instance still writes a row, and
// wf_affiliate_clicks_counted (migration 20261209150000) leaves it out.
export const REPEAT_HANDOFF_MS = 15000;
const RECENT_HANDOFFS = new Map(); // key -> { token, at }
const RECENT_MAX = 2000;
const RECENT_SALT = randomBytes(16).toString("hex"); // per instance, never stored

function hget(h, k) {
  try { return h && typeof h.get === "function" ? String(h.get(k) || "").trim() : ""; } catch { return ""; }
}

/** Opaque per-instance key for (browser, offer), or null when the request names no browser. */
export function repeatHandoffKey(headers, { network, provider, offerId, surface }) {
  const xff = hget(headers, "x-forwarded-for");
  const ip = (xff ? xff.split(",")[0].trim() : "") || hget(headers, "x-real-ip");
  const ua = hget(headers, "user-agent");
  if (!ip || !ua) return null;
  return createHash("sha256")
    .update([RECENT_SALT, ip, ua, network, provider, offerId || "", surface || ""].join("|"))
    .digest("hex").slice(0, 32);
}

function recentToken(key, nowMs) {
  if (!key) return null;
  const hit = RECENT_HANDOFFS.get(key);
  if (!hit) return null;
  if (nowMs - hit.at >= 0 && nowMs - hit.at < REPEAT_HANDOFF_MS) return hit.token;
  RECENT_HANDOFFS.delete(key);
  return null;
}

function rememberToken(key, token, nowMs) {
  if (!key) return;
  if (RECENT_HANDOFFS.size >= RECENT_MAX) {
    for (const [k, v] of RECENT_HANDOFFS) if (nowMs - v.at >= REPEAT_HANDOFF_MS) RECENT_HANDOFFS.delete(k);
    if (RECENT_HANDOFFS.size >= RECENT_MAX) RECENT_HANDOFFS.clear();
  }
  RECENT_HANDOFFS.set(key, { token, at: nowMs });
}

export function __resetRecentHandoffs() { RECENT_HANDOFFS.clear(); }

function clean(value, max) {
  const s = String(value || "").trim();
  return s && s.length <= max && /^[A-Za-z0-9_.:\/-]+$/.test(s) ? s : null;
}

/**
 * Store a click, then return the tagged outbound URL.
 * @returns {Promise<{dest:string, token:string}|{error:string}>}
 */
export async function attributedNetworkDestination({
  network, provider, offerId, trackedUrl, surface, contentId, page, clientClickId, trafficClass = "human",
}, deps = {}) {
  if (network !== "cj" && network !== "impact") return { error: "network-not-supported" };
  if (network === "cj" && !CJ_ATTRIBUTED_PROVIDERS.has(provider)) return { error: "provider-not-supported" };
  if (network === "impact" && provider !== "ticketmaster" && provider !== "fever") return { error: "provider-not-supported" };
  if (trafficClass && trafficClass !== "human") return { error: "non-human-traffic" };
  if (!trackedUrl) return { error: "missing-tracked-url" };

  // Shape check BEFORE any write: a link we cannot tag must not leave a
  // click row behind that no sale can ever join.
  const probeToken = "wf_" + "0".repeat(32);
  const shapeOk = tagNetworkUrl(network, provider, trackedUrl, probeToken);
  if (!shapeOk) return { error: "link-shape-unsupported" };

  const env = deps.sb || sbAdmin(deps.env);
  if (!env || !env.url || !env.key) return { error: "no-service-env" };
  const target = `${env.url}/rest/v1/wf_affiliate_clicks`;
  const fw = evaluateProductionWrite({
    surface: "affiliate_click_attribution",
    table: "wf_affiliate_clicks",
    method: "POST",
    targetUrl: target,
    payload: { offer_id: offerId, surface, content_id: contentId },
    headers: deps.headers || null,
    hasExplicitTestDouble: Boolean(deps.sb || deps.fetch),
  });
  if (!fw.allowed) return { error: `firewall-blocked:${fw.reason}` };

  const now = deps.now instanceof Date ? deps.now : new Date();
  if (!Number.isFinite(now.getTime())) return { error: "invalid-attribution-time" };
  const repeatKey = repeatHandoffKey(deps.headers, { network, provider, offerId: clean(offerId, 300) || "unknown", surface: clean(surface, 60) });
  const earlier = recentToken(repeatKey, now.getTime());
  if (earlier) {
    // Same browser, same offer, seconds later: the first row already stands for
    // this intent. Hand off with the same token; write nothing.
    const again = tagNetworkUrl(network, provider, trackedUrl, earlier);
    if (again) return { dest: again, token: earlier, repeat: true };
  }
  const token = "wf_" + randomBytes(16).toString("hex");
  const row = {
    click_token: token,
    network,
    provider,
    offer_id: clean(offerId, 300) || "unknown",
    surface: clean(surface, 60),
    content_id: clean(contentId, 160),
    page: clean(page, 160),
    client_click_id: clean(clientClickId, 64),
    clicked_at: now.toISOString(),
    expires_at: new Date(now.getTime() + AFFILIATE_CLICK_TTL_DAYS * 86400000).toISOString(),
  };
  const doFetch = deps.fetch || fetch;
  try {
    const res = await doFetch(target, {
      method: "POST",
      headers: {
        apikey: env.key,
        Authorization: `Bearer ${env.key}`,
        "content-type": "application/json",
        Prefer: "return=minimal",
      },
      body: JSON.stringify(row),
      cache: "no-store",
      signal: deps.signal || AbortSignal.timeout(MAX_ATTRIBUTION_MS),
    });
    if (!res.ok) return { error: `click-${res.status}` };
  } catch (e) {
    return { error: e && e.name === "TimeoutError" ? "click-timeout" : "click-write-failed" };
  }

  const dest = tagNetworkUrl(network, provider, trackedUrl, token);
  if (dest) rememberToken(repeatKey, token, now.getTime());
  return dest ? { dest, token } : { error: "link-shape-unsupported" };
}
