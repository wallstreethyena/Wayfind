export const runtime = "nodejs";
// /api/fever/go — server-side redirect for Fever ticket links.
//
// Fever pages used to leave as fever.pxf.io Impact URLs in the DOM, with only
// a surface tag in subId1. A later Impact sale could not be joined to the
// Wayfind click. This route stores an opaque wf_ click token first, then
// sends that same token as Impact subId2. subId1 stays the surface.
//
// SECURITY: the destination is accepted from the request and gated by
// isFeverUrl() before any redirect, so only feverup.com pages can pass.
// A non-Fever URL falls back to /events. The token is emitted only after
// its wf_affiliate_clicks row is stored. A store failure keeps the classic
// Impact link (still attributed to Wayfind, not joinable to a click).

import { landingFromCookieHeader } from "../../../../lib/campaignAttribution.js";
import { randomUUID } from "node:crypto";
import { captureServerInBackground, distinctIdFromCookies } from "../../../../lib/serverEvents.js";
import { commercePayload, rankBucket, sanitizeClientClickId } from "../../../../lib/commerce.js";
import { feverOutUrl, isFeverImpactLink, isFeverUrl, unwrapFeverImpactLink } from "../../../../lib/affiliates.js";
import { isCrawler, isInternalVerifier } from "../../../../lib/crawler.js";
import { gateRedirectTraffic, headResponse, noStoreHeaders, clickProof, fetchSiteLabel, canonicalRedirectOfferKey } from "../../../../lib/redirectTrafficClass.js";
import { classifySyntheticTraffic } from "../../../../lib/productionWriteFirewall.js";
import { attributedNetworkDestination } from "../../../../lib/affiliateClickAttribution.js";

const FALLBACK = "/events";

function feverDestination(raw) {
  const value = String(raw || "").trim();
  if (isFeverUrl(value)) return value;
  if (isFeverImpactLink(value)) {
    const dest = unwrapFeverImpactLink(value);
    return isFeverUrl(dest) ? dest : null;
  }
  return null;
}

export async function GET(req) {
  const sp = new URL(req.url).searchParams;
  const rawUrl = String(sp.get("url") || "").trim();
  const surface = String(sp.get("surface") || "").trim().slice(0, 60) || "fever_legacy";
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
  const cookieDistinctId = distinctIdFromCookies(req.headers.get("cookie"));
  const distinctId = cookieDistinctId || clickId;

  const base = {
    provider: "fever",
    merchant: "Fever",
    category: "events",
    offer_id: offerId || rawUrl || "unknown",
    surface,
    content_id: contentId,
    click_id: clickId,
    rank_bucket: rankBucket(rank),
  };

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
    offerKey: canonicalRedirectOfferKey("fever", rawUrl || offerId || "unknown"),
    siteLocation: new URL(FALLBACK, req.url).toString(),
    emitRefused: (extra) => emit("provider_redirect_refused", extra),
  });
  if (traffic.response) return traffic.response;
  if (!rawUrl) return fail("missing-url");
  const destUrl = feverDestination(rawUrl);
  if (!destUrl) return fail("url-not-fever");

  const dest = feverOutUrl(destUrl, surface);
  if (!dest) return fail("tracking-failed");

  let finalDest = dest;
  let resolverPath = null;
  if (trafficClass === "human") {
    let attributed;
    try {
      attributed = await attributedNetworkDestination({
        network: "impact", provider: "fever", offerId: offerId || contentId || "unknown",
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

export async function HEAD() {
  return headResponse();
}
