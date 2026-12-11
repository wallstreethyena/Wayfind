export const runtime = "nodejs";
// /api/ticketmaster/go — server-side redirect for Ticketmaster-family event links.
//
// WHY THIS EXISTS
// Event ticket CTAs (detail sheet, events grid) were rendering direct Ticketmaster
// URLs wrapped only by lib/affiliates.ticketOutUrl() on the client. The click
// carried Impact attribution, but it never produced a server-side
// provider_redirect_started event, so the money funnel could not join the click
// to the redirect. This route closes that gap.
//
// SECURITY: the destination URL is accepted from the request, which is normally
// an open-redirect risk. It is gated by Aff.isTicketmasterFamily() BEFORE any
// redirect, so only ticketmaster.com / livenation.com / etc. URLs can pass. The
// URL is then re-validated and wrapped server-side by Aff.ticketOutUrl(). A
// non-Ticketmaster URL errors to the fallback.
//
// Outbound tags: Impact subId1 = the surface; subId2 = an opaque wf_ click
// token, emitted only after its wf_affiliate_clicks row is stored (2026-12-04,
// lib/affiliateClickAttribution.js). No other id leaves Wayfind.

import { landingFromCookieHeader } from "../../../../lib/campaignAttribution.js";
import { randomUUID } from "node:crypto";
import { captureServerInBackground, distinctIdFromCookies } from "../../../../lib/serverEvents.js";
import { commercePayload, rankBucket, sanitizeClientClickId } from "../../../../lib/commerce.js";
import { isTicketmasterFamily, ticketOutUrl } from "../../../../lib/affiliates.js";
import { isCrawler, isInternalVerifier } from "../../../../lib/crawler.js";
import { gateRedirectTraffic, headResponse, noStoreHeaders, clickProof, fetchSiteLabel, canonicalRedirectOfferKey } from "../../../../lib/redirectTrafficClass.js";
import { classifySyntheticTraffic } from "../../../../lib/productionWriteFirewall.js";
import { ticketHandoffVerdict } from "../../../../lib/ticketHandoffVerdict.js";
import { supabase, supabaseLive } from "../../../../lib/supabase.js";
import { attributedNetworkDestination } from "../../../../lib/affiliateClickAttribution.js";

const FALLBACK = "/events";

export async function GET(req) {
  const sp = new URL(req.url).searchParams;
  const rawUrl = String(sp.get("url") || "").trim();
  const surface = String(sp.get("surface") || "").trim().slice(0, 60) || "ticketmaster_legacy";
  const contentId = String(sp.get("content") || "").trim().slice(0, 120) || null;
  const offerId = String(sp.get("offer") || "").trim().slice(0, 120) || null;
  const rank = sp.get("rank");
  const refererPath = (() => {
    try {
      const ref = new URL(req.headers.get("referer") || "");
      const self = new URL(req.url);
      const ours = (h) => h === self.hostname || h === "gowayfind.com" || h === "www.gowayfind.com";
      return ours(ref.hostname) ? ref.pathname : "";
    } catch { return ""; }
  })();
  const clickId = sanitizeClientClickId(sp.get("click_id")) || randomUUID();
  // The visitor's PostHog id when the cookie is present; otherwise the click id,
  // sent personless so a cookie-less click never becomes a new "visitor".
  const cookieDistinctId = distinctIdFromCookies(req.headers.get("cookie"));
  const distinctId = cookieDistinctId || clickId;

  const base = {
    provider: "ticketmaster",
    merchant: "Ticketmaster",
    category: "events",
    offer_id: offerId || rawUrl || "unknown",
    surface,
    content_id: contentId,
    click_id: clickId,
    rank_bucket: rankBucket(rank),
  };

  // Our own verifier scripts (WayfindVerify UA, bare node fetch) and synthetic
  // monitors still get the real redirect; only the class changes.
  const synthTraffic = classifySyntheticTraffic(req);
  let trafficClass = isInternalVerifier(req.headers.get("user-agent")) ? "automation" : "human";
  if (trafficClass === "human" && synthTraffic.synthetic) trafficClass = "synthetic";
  const emit = (event, extra) => {
    try {
      const props = commercePayload(event, { ...base, ...landingFromCookieHeader(req.headers.get("cookie")), traffic_class: trafficClass, click_proof: clickProof(req, surface), fetch_site: fetchSiteLabel(req.headers), ...(extra || {}) });
      captureServerInBackground(event, { distinctId, properties: props, headers: req.headers, personless: !cookieDistinctId });
    } catch {}
  };

  const fail = (reason) => {
    try { emit("provider_redirect_failed", { failure_reason: reason }); } catch {}
    return new Response(null, {
      status: 302,
      headers: {
        Location: new URL(FALLBACK, req.url).toString(),
        ...noStoreHeaders(),
        "Referrer-Policy": "no-referrer",
      },
    });
  };

  if (isCrawler(req.headers.get("user-agent"))) { trafficClass = "crawler"; return fail("crawler-refused"); }
  const traffic = await gateRedirectTraffic(req, {
    offerKey: canonicalRedirectOfferKey("ticketmaster", rawUrl || offerId || "unknown"),
    siteLocation: new URL(FALLBACK, req.url).toString(),
    emitRefused: (extra) => emit("provider_redirect_refused", extra),
  });
  if (traffic.response) return traffic.response;
  if (!rawUrl) return fail("missing-url");
  if (!isTicketmasterFamily(rawUrl)) return fail("url-not-ticketmaster-family");

  // 2026-11-11: never hand a visitor to a show that has ended, was called off,
  // or is held. A refusal is not a failure (nothing went wrong with tracking):
  // it is provider_redirect_refused with refusal_class "event", and the visitor
  // lands on our live listings instead. See lib/ticketHandoffVerdict.js.
  const verdict = await ticketHandoffVerdict({ url: rawUrl, contentId: contentId || offerId, db: supabaseLive || supabase });
  if (!verdict.ok) {
    try { emit("provider_redirect_refused", { refusal_class: "event", refusal_reason: verdict.reason }); } catch {}
    return new Response(null, {
      status: 302,
      headers: {
        Location: new URL(verdict.christmas ? "/christmas-in-florida" : FALLBACK, req.url).toString(),
        ...noStoreHeaders(),
        "Referrer-Policy": "no-referrer",
      },
    });
  }

  const dest = ticketOutUrl(rawUrl, surface);
  if (!dest) return fail("tracking-failed");

  // Impact subId2 = a durable click token, so a Ticketmaster sale can be traced
  // to this page and card (subId1 keeps the surface). Stored BEFORE it leaves;
  // any failure keeps the classic tracked link. lib/affiliateClickAttribution.js.
  let finalDest = dest;
  let resolverPath = null;
  if (trafficClass === "human") {
    let attributed;
    try {
      attributed = await attributedNetworkDestination({
        network: "impact", provider: "ticketmaster", offerId: offerId || contentId || "unknown",
        trackedUrl: dest, surface, contentId, page: sp.get("page") || refererPath, clientClickId: clickId, trafficClass,
      }, { headers: req.headers });
    } catch {
      attributed = { error: "attribution-exception" };
    }
    if (attributed && attributed.dest) {
      finalDest = attributed.dest;
      resolverPath = "impact-attributed";
    } else {
      resolverPath = "impact-unattributed";
      try { console.warn(JSON.stringify({ tag: "impact_click_attribution_failed", reason: attributed?.error || "unknown" })); } catch {}
    }
  }

  try { emit("provider_redirect_started", resolverPath ? { resolver_path: resolverPath } : undefined); } catch {}
  return new Response(null, {
    status: 302,
    headers: {
      Location: finalDest,
      ...noStoreHeaders(),
      "Referrer-Policy": "no-referrer",
    },
  });
}

// HEAD is never a click (link checkers, unfurlers): 204, no event, no partner.
export async function HEAD() {
  return headResponse();
}
