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
//   Impact (ticketmaster.evyy.net): subId1 keeps the surface it always had;
//   the token rides in subId2. Host and /c/<sid>/<campaign>/<ad> path are
//   untouched.
import { randomBytes } from "node:crypto";
import { sbAdmin } from "./commandCenter/supabaseAdmin.js";
import { evaluateProductionWrite } from "./productionWriteFirewall.js";
import { hasCjPid } from "./deals.js";

export const CLICK_TOKEN_RX = /^wf_[0-9a-f]{32}$/;
// The longest referral window either network applies to these advertisers is
// well under this; a sale reported later than this cannot honestly be joined.
export const AFFILIATE_CLICK_TTL_DAYS = 45;
const MAX_ATTRIBUTION_MS = 1500;

// Providers whose outbound link is a CJ dlg raw-path link (lib/deals.js
// rawPathDeepLink / tnRawPathDeepLink / fandangoRawPathDeepLink) and so carry
// a replaceable `/sid/<value>/` segment.
export const CJ_DLG_PROVIDERS = new Set(["undercover_tourist", "ticketnetwork", "fandango"]);
const CJ_DLG_RX = /^(https:\/\/www\.anrdoezrs\.net\/links\/\d+\/type\/dlg\/sid\/)([^/]+)(\/https:\/\/.+)$/;
const IMPACT_TM_RX = /^https:\/\/ticketmaster\.evyy\.net\/c\/\d+\/\d+\/\d+$/;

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

/** Add the click token as Impact subId2 on a Ticketmaster Impact link. null when not that shape. */
export function withImpactSubId2(url, token) {
  let u;
  try { u = new URL(String(url || "")); } catch { return null; }
  if (!IMPACT_TM_RX.test(u.origin + u.pathname) || !u.searchParams.get("u")) return null;
  if (!isClickToken(token)) return null;
  u.searchParams.set("subId2", token);
  return u.toString();
}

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
  if (network === "cj" && !CJ_DLG_PROVIDERS.has(provider)) return { error: "provider-not-supported" };
  if (network === "impact" && provider !== "ticketmaster") return { error: "provider-not-supported" };
  if (trafficClass && trafficClass !== "human") return { error: "non-human-traffic" };
  if (!trackedUrl) return { error: "missing-tracked-url" };

  // Shape check BEFORE any write: a link we cannot tag must not leave a
  // click row behind that no sale can ever join.
  const probeToken = "wf_" + "0".repeat(32);
  const shapeOk = network === "cj" ? withCjSid(trackedUrl, probeToken) : withImpactSubId2(trackedUrl, probeToken);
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

  const dest = network === "cj" ? withCjSid(trackedUrl, token) : withImpactSubId2(trackedUrl, token);
  return dest ? { dest, token } : { error: "link-shape-unsupported" };
}
