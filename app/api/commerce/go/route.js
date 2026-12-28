// app/api/commerce/go/route.js — the commerce redirect. GET → 302.
//
// THIS ROUTE IS THE MISSING HALF OF #469. lib/commerce.js `commerceHref()` has
// been returning "/api/commerce/go?..." since that PR merged, and nothing served
// it: every link built through the documented, schema-approved path would have
// 404'd. A money link that 404s is worse than no money link, because it looks
// shipped. This is that endpoint.
//
// WHAT IT IS FOR
// The UI never constructs a partner URL (lib/commerce.js rule 2). It links here
// with an OFFER ID; this route resolves that id to a destination server-side,
// mints the opaque click_id, records the handoff, and 302s. That is what makes a
// click attributable: the browser leaves our origin at the redirect, so the
// server is the only place the handoff can be witnessed.
//
// THE DESTINATION IS NEVER READ FROM THE REQUEST.
// `offer` is an id we look up in OUR OWN table; the URL comes from that row. A
// route that accepted a destination URL — even "validated" — is an open redirect,
// and an open redirect on a domain users trust is a phishing primitive. Because
// the URL can only come from wf_experiences, there is no input that makes this
// route emit an arbitrary host. The host allowlist below is a SECOND check on
// data we already control, defending against a poisoned row rather than a
// crafted request.
//
// Travelpayouts sub_id is allowed only on a verified tp.st mapping, after the
// exact opaque token is durably stored. Other providers preserve their existing
// tracking rules. If attribution storage fails, the validated classic affiliate
// URL remains usable and no unjoinable provider token leaves Wayfind.
//
// FAIL-SOFT. Destination failures emit provider_redirect_failed and return to
// Wayfind. A Travelpayouts measurement-only failure uses the already validated
// classic affiliate link and records the degraded resolver path.
export const runtime = "nodejs";

import { countryFromHeaders, gpcFromHeaders } from "../../../../lib/adConsentRegion.js";
import { landingFromCookieHeader } from "../../../../lib/campaignAttribution.js";
import { randomUUID } from "node:crypto";
// Explicit .js extensions: scripts/check-commerce-redirect.mjs imports this route
// under raw node ESM to drive the real handler, and node will not resolve an
// extensionless specifier. Next resolves both, so this costs nothing and is what
// makes the route executable by a guard.
import { captureServerInBackground, distinctIdFromCookies } from "../../../../lib/serverEvents.js";
import { commercePayload, rankBucket, sanitizeClientClickId } from "../../../../lib/commerce.js";
import { PROVIDERS, FALLBACK, resolveOffer } from "../../../../lib/commerceProviders.js";
import { isCrawler, isInternalVerifier } from "../../../../lib/crawler.js";
import { gateRedirectTraffic, headResponse, noStoreHeaders, clickProof, fetchSiteLabel, canonicalRedirectOfferKey } from "../../../../lib/redirectTrafficClass.js";
import { viatorCampaign, viatorPageHint } from "../../../../lib/affiliates.js";
import { attributedTravelpayoutsDestination } from "../../../../lib/travelpayoutsAttribution.js";
import { attributedViatorDestination } from "../../../../lib/viatorAttribution.js";
import { attributedNetworkDestination, CJ_ATTRIBUTED_PROVIDERS } from "../../../../lib/affiliateClickAttribution.js";
import { classifySyntheticTraffic } from "../../../../lib/productionWriteFirewall.js";
import { ensureDurableClippEvidenceHydrated } from "../../../../lib/clippDurableStore.js";
import { EVENT_UNAVAILABLE_HEADER, noSaleEvent, unavailableDestination } from "../../../../lib/ticketAvailability.js";

const ATTRIBUTED_TP = new Set(["tiqets", "klook", "gocity"]);

export async function GET(req) {
  const sp = new URL(req.url).searchParams;
  const provider = String(sp.get("provider") || "").trim().toLowerCase();
  const offerId = String(sp.get("offer") || "").trim();
  const surface = String(sp.get("surface") || "").trim();
  const contentId = String(sp.get("content") || "").trim();
  const rank = sp.get("rank");
  // Page the click came from, for the Viator campaign tag only. Explicit
  // `page` param first (guide links send no Referer: rel="noreferrer"), then a
  // SAME-HOST Referer pathname, then a surface fallback for noreferrer place
  // clicks. viatorPageKey() reduces it to [a-z0-9-]; it never reaches anything
  // but that tag.
  const refererPath = (() => {
    try {
      const ref = new URL(req.headers.get("referer") || "");
      const self = new URL(req.url);
      const ours = (h) => h === self.hostname || h === "gowayfind.com" || h === "www.gowayfind.com";
      return ours(ref.hostname) ? ref.pathname : "";
    } catch { return ""; }
  })();
  const pageHint = viatorPageHint({ page: sp.get("page"), refererPath, surface });
  // Same sanitizer as /api/viator/go. UUID_LIKE dropped the documented
  // mintClickId fallback (`wf-…`) and reminted, so a human same-tab Book
  // hop could not join provider_redirect_started.
  const clickId = sanitizeClientClickId(sp.get("click_id")) || randomUUID();
  // The visitor's PostHog id when the cookie is present; otherwise the click id,
  // sent personless so a cookie-less click never becomes a new "visitor".
  const cookieDistinctId = distinctIdFromCookies(req.headers.get("cookie"));
  const distinctId = cookieDistinctId || clickId;

  const base = {
    provider, offer_id: offerId, surface, content_id: contentId,
    click_id: clickId, rank_bucket: rankBucket(rank),
  };

  // "human" until a gate below says otherwise; stamped on every redirect event.
  // Our own verifier scripts (WayfindVerify UA, bare node fetch) and synthetic
  // monitors still get the real redirect; only the class changes so zero click rows write.
  const synthTraffic = classifySyntheticTraffic(req);
  let trafficClass = isInternalVerifier(req.headers.get("user-agent")) ? "automation" : "human";
  if (trafficClass === "human" && synthTraffic.synthetic) trafficClass = "synthetic";
  const emit = (event, extra) => {
    // commercePayload enforces the field whitelist, so nothing outside the
    // schema can leave here even if a caller passes it.
    const props = commercePayload(event, { ...base, ...landingFromCookieHeader(req.headers.get("cookie")), traffic_class: trafficClass, click_proof: clickProof(req, surface), fetch_site: fetchSiteLabel(req.headers), ...(extra || {}) });
    // Deliberately NOT awaited: a slow analytics POST must not delay the user's
    // redirect. Errors are swallowed inside captureServer.
    // Visitor UA/IP attach inside captureServer (after the whitelist). Passing
    // them through commercePayload would drop them.
    captureServerInBackground(event, { distinctId, properties: props, headers: req.headers, personless: !cookieDistinctId });
  };

  const fail = (reason) => {
    try { emit("provider_redirect_failed", { failure_reason: reason }); } catch {}
    // Built by hand rather than via Response.redirect(), which sets no cache
    // headers: a CDN-cached failure 302 would serve one user's outcome to
    // everyone after them and suppress every later provider_redirect_failed,
    // hiding a broken provider behind a cache hit. Caught by
    // scripts/check-commerce-redirect.mjs on its first run.
    return new Response(null, {
      status: 302,
      headers: {
        Location: new URL(FALLBACK, req.url).toString(),
        ...noStoreHeaders(),
        "Referrer-Policy": "no-referrer",
      },
    });
  };

  // Refuse crawlers BEFORE resolving anything: no partner URL is even looked up,
  // so there is no path from an automated request to a CJ click.
  if (isCrawler(req.headers.get("user-agent"))) { trafficClass = "crawler"; return fail("crawler-refused"); }

  // Prefetch / QA opt-in / single-offer hammer / burst (lib/redirectTrafficClass.js): decided BEFORE
  // any partner URL is resolved. Humans fall straight through, unchanged.
  const traffic = await gateRedirectTraffic(req, {
    offerKey: canonicalRedirectOfferKey(provider || "commerce", offerId || "unknown"),
    siteLocation: new URL(FALLBACK, req.url).toString(),
    emitRefused: (extra) => emit("provider_redirect_refused", extra),
  });
  if (traffic.response) return traffic.response;

  if (!provider || !offerId) return fail("missing-provider-or-offer");
  if (!PROVIDERS[provider]) return fail("unknown-provider");

  // The explicitly enabled local preview reads the public production catalog.
  // Resolve its offer IDs against that same source, not placeholder local DB
  // credentials. Keep the destination fixed to our own tracked resolver.
  if (process.env.WAYFIND_PREVIEW_PUBLIC_EVENTS === "1" && !process.env.VERCEL) {
    const previewDestination = new URL("https://www.gowayfind.com/api/commerce/go");
    for (const [key, value] of Object.entries({ provider, offer: offerId, surface, content: contentId, click_id: clickId, page: sp.get("page") || "" })) {
      if (value) previewDestination.searchParams.set(key, value);
    }
    return new Response(null, { status: 302, headers: {
      Location: previewDestination.toString(),
      ...noStoreHeaders(),
      "Referrer-Policy": "no-referrer",
    } });
  }

  // AVAILABILITY (owner rule 2026-11-04; enforced here 2026-11-19). A click for
  // an event wf_events marks sold out, off sale, cancelled or postponed never
  // reaches a partner checkout, even from a cached page or a guide whose
  // button was built before the status changed. The visitor lands on our own
  // event page, which says so and offers available alternatives. A failed
  // status read returns no entry, so ordinary clicks are never blocked by it.
  if (contentId) {
    const unavailable = await noSaleEvent(contentId, { timeoutMs: 1200 });
    const dest = unavailableDestination(unavailable);
    if (dest) {
      try { emit("provider_redirect_refused", { refusal_class: "unavailable", refusal_reason: "event_" + unavailable.kind }); } catch {}
      return new Response(null, { status: 302, headers: {
        Location: new URL(dest, req.url).toString(),
        [EVENT_UNAVAILABLE_HEADER]: "1",
        ...noStoreHeaders(),
        "Referrer-Policy": "no-referrer",
      } });
    }
  }

  // The surface rides along as the provider's tracking sub-id, where the
  // network supports one (CityPASS/CJ today; every other provider ignores it).
  // It can only change an attribution tag on a link we were already going to
  // emit — never the destination, never the host allowlist — and
  // cityPassTrackedUrl re-sanitises it to [\w.:-]{0,40} before it reaches a
  // URL, so a crafted surface cannot shape the outbound link.
  // Viator: wf-<page>-<placement>-<offer> in the documented `campaign` param,
  // so a partner-reported booking can be tied to the page, placement and offer
  // that produced it (see lib/affiliates.js). No click token, no utm/gclid.
  if (provider === "clipp") {
    try { await ensureDurableClippEvidenceHydrated(); } catch {}
  }
  const campaign = provider === "viator" ? viatorCampaign({ page: pageHint, surface, offerId }) : null;
  const evalNow = process.env.WF_COMMERCE_TEST_NOW ? new Date(process.env.WF_COMMERCE_TEST_NOW) : new Date();
  // Vrbo only: the night the page already showed for its hotel link. The
  // resolver re-checks both days and falls back to the verified market page.
  const stay = provider === "vrbo" && sp.get("checkin") && sp.get("checkout")
    ? { checkin: String(sp.get("checkin")).slice(0, 10), checkout: String(sp.get("checkout")).slice(0, 10) }
    : null;
  const { dest, sourceUrl, error } = await resolveOffer(provider, offerId, { subId: surface, campaign, now: evalNow, clickId, ...(stay ? { stay } : {}) });
  if (error || !dest) return fail(error || "unresolved");

  let finalDest = dest;
  let resolverPath = null;
  if (ATTRIBUTED_TP.has(provider) && trafficClass === "human") {
    let attributed;
    try {
      attributed = await attributedTravelpayoutsDestination({
        provider, offerId, destinationUrl: sourceUrl, surface, contentId,
        clientClickId: clickId, trafficClass,
      }, { headers: req.headers });
    } catch {
      attributed = { error: "attribution-exception" };
    }
    if (attributed.dest) {
      finalDest = attributed.dest;
      resolverPath = "travelpayouts-attributed";
    } else {
      resolverPath = attributed.error === "mapping-missing"
        ? "travelpayouts-unattributed-mapping-missing"
        : "travelpayouts-unattributed-error";
      try {
        console.warn(JSON.stringify({
          tag: "travelpayouts_attribution_failed", provider, offerId,
          reason: attributed.error || "unknown",
        }));
      } catch {}
    }
  } else if (provider === "viator" && trafficClass === "human") {
    try {
      const attributed = await attributedViatorDestination({
        offerId,
        destinationUrl: dest,
        pageHint,
        surface,
        contentId,
        clientClickId: clickId,
        cookieHeader: req.headers.get("cookie") || "",
        visitorCountry: countryFromHeaders(req.headers),
        gpc: gpcFromHeaders(req.headers),
        distinctId: cookieDistinctId || null,
        trafficClass,
      }, { headers: req.headers });
      if (attributed && attributed.url) {
        finalDest = attributed.url;
        resolverPath = "viator-attributed";
      }
    } catch {}
  } else if (CJ_ATTRIBUTED_PROVIDERS.has(provider) && trafficClass === "human") {
    // CJ (Undercover Tourist, TicketNetwork, Fandango, CityPASS, TicketSmarter,
    // Epic Pass, Vrbo, Clipp): stamp a durable wf_ click token into CJ sid so every CJ
    // commission can be traced to this page and card. Any failure keeps the
    // classic tracked link, which still pays Wayfind. lib/affiliateClickAttribution.js.
    let attributed;
    try {
      attributed = await attributedNetworkDestination({
        network: "cj", provider, offerId, trackedUrl: dest, surface, contentId,
        page: sp.get("page") || refererPath, clientClickId: clickId, trafficClass,
      }, { headers: req.headers });
    } catch {
      attributed = { error: "attribution-exception" };
    }
    if (attributed && attributed.dest) {
      finalDest = attributed.dest;
      resolverPath = "cj-attributed";
    } else {
      resolverPath = "cj-unattributed";
      try { console.warn(JSON.stringify({ tag: "cj_click_attribution_failed", provider, offerId, reason: attributed?.error || "unknown" })); } catch {}
    }
  }

  try { emit("provider_redirect_started", resolverPath ? { resolver_path: resolverPath } : undefined); } catch {}
  return new Response(null, {
    status: 302,
    headers: {
      Location: finalDest,
      // A redirect that carries a click_id must never be cached — a cached 302
      // would hand every later user the FIRST user's click_id and collapse
      // attribution to one person.
      ...noStoreHeaders(),
      "Referrer-Policy": "no-referrer",
    },
  });
}

// HEAD is never a click (link checkers, unfurlers): 204, no event, no partner.
export async function HEAD() {
  return headResponse();
}
