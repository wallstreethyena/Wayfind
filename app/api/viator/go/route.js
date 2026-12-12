// v4.23 — Viator exact-product redirect. Every "Book" click routes through
// here; we resolve the query against the Viator Partner API and 302 the user
// to the exact product page with affiliate attribution.
//
// v5.52 (BOOKING_INTEGRITY_DIAGNOSIS.md, Phase 1-3): "first region-token
// match" is replaced with the same scored resolver used by
// /api/viator/tours -- a candidate only redirects to a real product page if
// it clears the hard invariant in lib/verifiedOffers.js.
//
// 2026-08-25 integrity lock: a failed Book resolve NEVER becomes
// searchResults or the Viator homepage. Those pages are not Book. Honest
// Search Viator is an explicit intent=search from experienceGoUrl. Book
// fails closed to our own site.
export const runtime = "nodejs";

import { countryFromHeaders, gpcFromHeaders } from "../../../../lib/adConsentRegion.js";
import { landingFromCookieHeader } from "../../../../lib/campaignAttribution.js";
import { randomUUID } from "node:crypto";
import { resolveVerified } from "../../../../lib/bookingResolver.js";
import { getFanoutCount, persistOffer } from "../../../../lib/verifiedOfferStore.js";
import { captureServerInBackground, distinctIdFromCookies } from "../../../../lib/serverEvents.js";
import { commercePayload, sanitizeClientClickId } from "../../../../lib/commerce.js";
import { withViatorTracking, viatorCampaign, viatorPageHint } from "../../../../lib/affiliates.js";
import { attributedViatorDestination } from "../../../../lib/viatorAttribution.js";
import { FALLBACK } from "../../../../lib/commerceProviders.js";
import { isCrawler, isInternalVerifier, isSyntheticMonitor } from "../../../../lib/crawler.js";
import { gateRedirectTraffic, headResponse, noStoreHeaders, noStoreRedirect, clickProof, fetchSiteLabel, canonicalRedirectOfferKey } from "../../../../lib/redirectTrafficClass.js";
import {
  chooseViatorGoLocation,
  isDeniedViatorSku,
  isViatorSearchOrHomeUrl,
} from "../../../../lib/viatorIntegrity.js";

export { sanitizeClientClickId };
import { credential } from "../../../../lib/envPlaceholder.js";
import { providerSpendAllow } from "../../../../lib/providerSpend.js";
import { cget, cset } from "../../../../lib/serverCache.js";
import { classifySyntheticTraffic } from "../../../../lib/productionWriteFirewall.js";

// v4.29: bracket-notation env reads inside call time. Next inlines dot-access
// process.env.NEXT_PUBLIC_* at build; bracket access forces a true runtime
// lookup, so a value present in the runtime can never be baked out as "".
const getKey = () => credential(process.env["VIATOR_API_KEY"]);

// Warm-instance memory cache: query -> { url, exp }. v2: the key is prefixed with
// RESOLVER_VERSION so a resolver change (like this geo-whitelist) invalidates every
// stale resolution instead of serving a 24h-old wrong product; TTL dropped to 1h.
const mem = new Map();
const RESOLVER_VERSION = "v2-geo-whitelist";
const TTL = 3600 * 1000;
// VIATOR SPEND PROTECTION (2026-10-29). Until today the ?q= Book 302 carried
// public, s-maxage=3600 (60 on a fail): one Partner API search per unique
// query per hour across ALL instances, enforced by the CDN (#196). The redirect
// is now private, no-store so the classifier sees every request, and the same
// protection moves to the RESOLVED URL: warm memory (above) plus the shared
// wf_places_cache row (lib/serverCache.js) so a cold lambda reuses another's
// answer. Same TTLs as the old edge cache: a product 1h, a miss 60s. The
// monthly ledger (providerSpendAllow) is still the hard cap behind both.
const NEG_TTL = 60 * 1000;
const SHARED_PREFIX = "viator-go-resolve|";
const SHARED_READ_TIMEOUT_MS = 400;
async function sharedResolved(ck) {
  try {
    const hit = await Promise.race([
      cget(SHARED_PREFIX + ck),
      new Promise((r) => setTimeout(() => r(null), SHARED_READ_TIMEOUT_MS)),
    ]);
    if (!hit || hit.stale || !hit.v || typeof hit.v !== "object") return undefined;
    return typeof hit.v.url === "string" && hit.v.url ? hit.v.url : null;
  } catch { return undefined; }
}
async function remember(ck, url) {
  const ttl = url ? TTL : NEG_TTL;
  mem.set(ck, { url: url || null, exp: Date.now() + ttl });
  try { await cset(SHARED_PREFIX + ck, { url: url || null }, ttl); } catch { /* best effort */ }
}

function searchFallback(q, opts = {}) {
  const u = new URL("https://www.viator.com/searchResults/all");
  u.searchParams.set("text", String(q || ""));
  // Shared builder, not a hand-built query string. pid, mcid, and medium
  // live in withViatorTracking (lib/affiliates.js / lib/viatorPid.js).
  return withViatorTracking(u.toString(), undefined, opts);
}

// Every viator.com Location this route returns — exact product, honest
// search, and a resolved Partner API productUrl — goes through the shared
// builder. Fail-closed Locations stay on our origin: the builder would tag
// any valid URL, including the homepage.
function partnerLocation(location) {
  const loc = String(location || "");
  try {
    const u = new URL(loc);
    const host = u.hostname.toLowerCase();
    if (host === "viator.com" || host.endsWith(".viator.com")) {
      return withViatorTracking(u.toString()) || u.toString();
    }
  } catch { /* relative or unparseable: caller uses siteLocation */ }
  return loc;
}

// Response.redirect requires an absolute URL. Book fail-closed is our own
// origin, never a partner guess.
function siteLocation(req, location) {
  const loc = String(location || FALLBACK || "/");
  try {
    return new URL(loc, req.url).toString();
  } catch {
    return new URL("/", req.url).toString();
  }
}

// EXACT-PRODUCT PASSTHROUGH (2026-07-31).
//
// /culture/[metro] shipped its curated picks as BARE viator.com hrefs via
// viatorDirectUrl() — a live monetized link straight in the DOM, bypassing this
// route entirely. That meant no provider_redirect_started, no server-side
// record, and no way to join a click to its outcome. The same class of problem
// as the CJ deals rail: a partner URL in the DOM is also a click for every
// crawler that renders JS.
//
// Those links now come here with ?product=<exact url>. The destination is
// PRESERVED (it is the same URL the page would have linked to) and attribution
// is re-applied by the same withViatorTracking() viatorDirectUrl used.
//
// THE SECURITY PROPERTY. Accepting a destination from the request is exactly
// what lib/commerceProviders refuses to do, because it is an open redirect. The
// difference here is that the value is not trusted: it must match a viator.com
// product URL literally, or it is REFUSED and reported as
// provider_redirect_failed. Anything else — another host, a protocol-relative
// URL, a javascript: URI, a userinfo trick like https://www.viator.com@evil.tld
// — never reaches Location.
const VIATOR_PRODUCT_RE = /^https:\/\/www\.viator\.com\/[^\s"'<>\\]*$/i;

export function isValidViatorProduct(url) {
  const s = String(url || "");
  if (!s || s.length > 500) return false;
  if (!VIATOR_PRODUCT_RE.test(s)) return false;
  // Parse as a second gate: the regex proves the prefix, URL proves the HOST.
  // "https://www.viator.com@evil.tld/x" passes a naive prefix check and resolves
  // to evil.tld, because everything before @ is userinfo.
  try {
    const u = new URL(s);
    return u.protocol === "https:" && u.hostname.toLowerCase() === "www.viator.com";
  } catch (e) { return false; }
}

function regionTokens(region) {
  return String(region || "").toLowerCase().split(/[,\s]+/).map((x) => x.trim()).filter((x) => x.length >= 4);
}

// searchTerm: what's sent to Viator's freetext search (name + city, for
// recall). name: the bare place/query name, used to score candidates
// against (see lib/bookingResolver.js — distinctive-token extraction needs
// the name isolated from the city, not the combined search string).
async function resolveProduct(searchTerm, name, region, kind, placeId) {
  const tokens = regionTokens(region);
  const ck = RESOLVER_VERSION + "|" + searchTerm + "|" + tokens.join("+") + "|" + (kind || "");
  const hit = mem.get(ck);
  if (hit && hit.exp > Date.now()) return hit.url;
  const KEY = getKey();
  if (!KEY) return null;
  const shared = await sharedResolved(ck);
  if (shared !== undefined) {
    mem.set(ck, { url: shared, exp: Date.now() + (shared ? TTL : NEG_TTL) });
    return shared;
  }
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 4500);
  try {
    if (!(await providerSpendAllow("viator"))) return null;
    const res = await fetch("https://api.viator.com/partner/search/freetext", {
      method: "POST",
      signal: ctrl.signal,
      headers: {
        "exp-api-key": KEY,
        "Accept": "application/json;version=2.0",
        "Accept-Language": "en-US",
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        searchTerm,
        currency: "USD",
        // Phase 2a: pool 3 -> 10. The geo-gated resolver (#196) only redirects to
        // a product that clears the hard invariant; with a top-3 pool the real
        // venue product for Mote/Selby/Ca' d'Zan sits below Viator's generic city
        // tours, so it never entered the candidate set and every CTA fell back to
        // search. A wider pool lets the venue product surface; the resolver still
        // default-denies, so a bigger pool can only add correct hits, never wrong ones.
        searchTypes: [{ searchType: "PRODUCTS", pagination: { start: 1, count: 10 } }],
      }),
    });
    if (!res.ok) {
      try { console.log(JSON.stringify({ tag: "booking_integrity_diag", route: "go", q: searchTerm, tokens, upstreamStatus: res.status, decision: "upstream_error" })); } catch (e) {}
      await remember(ck, null);
      return null;
    }
    const data = await res.json();
    const results = data && data.products && Array.isArray(data.products.results) ? data.products.results : [];
    const candidates = results.filter((r) => r && r.productUrl && r.title
      && !isDeniedViatorSku(r.productCode || r.productUrl)
      && !isViatorSearchOrHomeUrl(r.productUrl));
    const fanoutByCode = {};
    await Promise.all(candidates.map(async (r) => {
      const key = r.productCode || r.productUrl;
      fanoutByCode[key] = await getFanoutCount("viator", r.productCode || r.productUrl);
    }));
    // v5.52 (BOOKING_INTEGRITY_DIAGNOSIS.md, Phase 1-3): "first region-token
    // match" -> the scored resolver. A candidate only wins if it clears the
    // hard invariant in lib/verifiedOffers.js — a bare city mention is no
    // longer sufficient on its own.
    const offer = resolveVerified({ id: placeId, name }, candidates, { region, kind, fanoutByCode, placeId });
    try {
      console.log(JSON.stringify({
        tag: "booking_integrity_diag",
        route: "go", q: searchTerm, name, tokens,
        rawCount: results.length,
        candidateTitles: candidates.map((r) => r.title),
        chosenTitle: offer ? candidates.find((r) => (r.productCode || r.productUrl) === (offer.productCode || offer.productUrl))?.title : null,
        confidence: offer ? offer.confidence : null,
        decision: offer ? "redirect_to_product" : "search_fallback",
      }));
    } catch (e) {}
    if (!offer || isDeniedViatorSku(offer.productCode || offer.productUrl) || isViatorSearchOrHomeUrl(offer.productUrl)) {
      await remember(ck, null);
      return null;
    }
    await persistOffer(offer);
    // The Partner API productUrl is not trusted to carry our pid. GET stamps
    // every viator.com Location through partnerLocation → withViatorTracking.
    await remember(ck, offer.productUrl);
    return offer.productUrl;
  } catch (e) {
    try { console.log(JSON.stringify({ tag: "booking_integrity_diag", route: "go", q: searchTerm, tokens, decision: "exception", error: String((e && e.message) || e).slice(0, 200) })); } catch (e2) {}
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// The product code at the end of a viator.com product path
// (".../d663-5467OHEP" -> "5467OHEP"); null when the shape is unfamiliar.
function viatorProductCode(raw) {
  try {
    const last = new URL(raw).pathname.split("/").filter(Boolean).pop() || "";
    const m = last.match(/^d\d+-([A-Za-z0-9]+)$/);
    return m ? m[1] : null;
  } catch { return null; }
}

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim().slice(0, 120);
  const city = (searchParams.get("city") || "").trim().slice(0, 60);
  const region = searchParams.get("region") || city;
  const kind = (searchParams.get("kind") || "").trim().slice(0, 40) || null;
  const placeId = (searchParams.get("placeId") || "").trim().slice(0, 200) || (q ? "q:" + q.toLowerCase() : null);
  // CONFLICT RESOLUTION (rebase onto main, 2026-07-31). Both sides were right
  // about different things; this keeps main's PUBLIC CONTRACT and the hub's
  // VALIDATION.
  //
  //   param name  -> main's `click_id`. The hub sent `cid`. The parameter is
  //                  public API: analytics, the documented contract and any
  //                  in-flight link all say click_id, and renaming it silently
  //                  orphans every join between commerce_cta_clicked and
  //                  provider_redirect_started.
  //   surface cap -> main's 60. The hub's 40 truncated longer surface names,
  //                  which silently merges two surfaces into one bucket.
  //   validation  -> the HUB's sanitizer, not main's UUID_LIKE. main only
  //                  accepted a bare UUID, so the DOCUMENTED fallback from
  //                  lib/commerce.mintClickId ("wf-<base36>-<base36>", used
  //                  whenever the browser has no crypto.randomUUID) was
  //                  rejected and silently replaced server-side — the client
  //                  event and the redirect event then carried DIFFERENT ids
  //                  and could never be joined. [A-Za-z0-9_-]{8,64} accepts a
  //                  UUID and a wf- id and still rejects anything injectable.
  const surface = (searchParams.get("surface") || "").trim().slice(0, 60) || "viator_legacy";
  const contentId = (searchParams.get("content") || "").trim().slice(0, 120) || null;
  const rawProduct = (searchParams.get("product") || "").trim();
  const clientClickId = sanitizeClientClickId(searchParams.get("click_id"));
  const clickId = clientClickId || randomUUID();
  // The visitor's PostHog id when the cookie is present; otherwise the click id,
  // sent personless so a cookie-less click never becomes a new "visitor".
  const cookieDistinctId = distinctIdFromCookies(req.headers.get("cookie"));
  const distinctId = cookieDistinctId || clickId;

  const baseProps = {
    provider: "viator",
    offer_id: placeId || q || "unknown",
    // main's fields win: `surface` already defaults above, and content_id
    // prefers the explicit ?content= that main added for attribution.
    surface,
    content_id: contentId || q || placeId || "unknown",
    city_id: city || null,
    category: kind || null,
    click_id: clickId,
  };

  // Our own verifier scripts (WayfindVerify UA, bare node fetch) and synthetic
  // monitors still get the real redirect; only the class changes so zero click rows write.
  const synthTraffic = classifySyntheticTraffic(req);
  let trafficClass = isInternalVerifier(req.headers.get("user-agent")) ? "automation" : "human";
  if (trafficClass === "human" && synthTraffic.synthetic) trafficClass = "synthetic";
  const emit = (event, extra) => {
    try {
      const props = commercePayload(event, { ...baseProps, ...landingFromCookieHeader(req.headers.get("cookie")), traffic_class: trafficClass, click_proof: clickProof(req, surface), fetch_site: fetchSiteLabel(req.headers), ...(extra || {}) });
      captureServerInBackground(event, { distinctId, properties: props, headers: req.headers, personless: !cookieDistinctId });
    } catch {}
  };

  const failAndRedirect = (reason, url) => {
    emit("provider_redirect_failed", { failure_reason: reason });
    return noStoreRedirect(url, 302);
  };

  // Refuse crawlers BEFORE resolving anything, matching /api/commerce/go,
  // /api/hotels/go and /api/ticketmaster/go: no freetext search is even
  // attempted, so a bot can never spend the Viator search-API ledger or mint
  // an exact-product handoff. (2026-09-15 07:00Z: 94 provider_redirect_started
  // in one hour, 106 IPs, desktop Chrome/Mac UAs, `q:`-prefixed offer ids —
  // this route was the only /go route with no isCrawler gate.)
  if (isCrawler(req.headers.get("user-agent"))) {
    trafficClass = "crawler";
    const chosen = chooseViatorGoLocation({ siteFallback: FALLBACK });
    emit("provider_redirect_failed", { failure_reason: "crawler-refused", resolver_path: chosen.resolver_path });
    return noStoreRedirect(siteLocation(req, chosen.location), 302);
  }

  // Prefetch / QA opt-in / single-offer hammer / burst: refused before any search or product handoff.
  const traffic = await gateRedirectTraffic(req, {
    offerKey: canonicalRedirectOfferKey("viator", rawProduct ? (viatorProductCode(rawProduct) || rawProduct) : (placeId || q || "unknown")),
    siteLocation: siteLocation(req, FALLBACK),
    emitRefused: (extra) => emit("provider_redirect_refused", extra),
  });
  if (traffic.response) return traffic.response;

  // The provider-health probe used to be public and made a real metered
  // Partner API request. Operator health checks belong in authenticated
  // command-center/cron surfaces, never in a customer redirect route.
  if (searchParams.get("probe") === "1") {
    return Response.json({ error: "retired" }, { status: 410, headers: { "Cache-Control": "no-store" } });
  }

  const intent = (searchParams.get("intent") || "").trim();
  // Same-host Referer path fallback for Viator campaign & wf_viator_clicks.page_key
  // when ?page= is omitted (matching /api/commerce/go and /api/ticketmaster/go;
  // this route has been private, no-store since 2026-10-29). Explicit ?page= always wins.
  const refererPath = (() => {
    try {
      const ref = new URL(req.headers.get("referer") || "");
      const self = new URL(req.url);
      const ours = (h) => h === self.hostname || h === "gowayfind.com" || h === "www.gowayfind.com";
      return ours(ref.hostname) ? ref.pathname : "";
    } catch { return ""; }
  })();

  // EXACT PRODUCT. A curated pick already knows its destination, so there is
  // nothing to resolve: re-apply attribution and hand off — unless the SKU
  // is denylisted or the URL is a search/homepage pretending to be Book.
  if (rawProduct) {
    if (isValidViatorProduct(rawProduct)) {
      const pageHintVal = viatorPageHint({ page: searchParams.get("page"), refererPath, surface });
      const offerCode = viatorProductCode(rawProduct);
      const chosen = chooseViatorGoLocation({
        // Campaign from QUERY params only (surface + page + product code),
        // never the Referer. (This 302 was CDN-cached per URL until
        // 2026-10-29; it is no-store now, but the campaign stays a pure
        // function of the URL so links stay reproducible and joinable.)
        rawProduct: withViatorTracking(rawProduct, undefined, {
          campaign: viatorCampaign({
            page: pageHintVal,
            surface,
            offerId: offerCode,
          }),
        }) || rawProduct,
        siteFallback: FALLBACK,
      });
      if (chosen.ok) {
        let finalLocation = chosen.location;
        if (trafficClass === "human") {
          try {
            const attributed = await attributedViatorDestination({
              offerId: offerCode || placeId || "product",
              destinationUrl: chosen.location,
              pageHint: pageHintVal,
              surface,
              contentId: contentId || placeId,
              clientClickId: clickId,
              cookieHeader: req.headers.get("cookie") || "",
              visitorCountry: countryFromHeaders(req.headers),
              gpc: gpcFromHeaders(req.headers),
              distinctId: cookieDistinctId || null,
              trafficClass,
            }, { headers: req.headers });
            if (attributed && attributed.url) finalLocation = attributed.url;
          } catch {}
        }
        emit("provider_redirect_started", { offer_id: "product:" + rawProduct.slice(0, 120), resolver_path: chosen.resolver_path });
        return new Response(null, {
          status: 302,
          // private, no-store (2026-10-29): this used to be public,
          // s-maxage=3600. That bought no Viator API spend (this branch makes
          // no Partner API call) and let the edge replay the partner 302 to
          // the next requester without running gateRedirectTraffic.
          headers: noStoreHeaders({
            Location: partnerLocation(finalLocation),
            "Referrer-Policy": "no-referrer",
          }),
        });
      }
      emit("provider_redirect_failed", { failure_reason: chosen.reason, resolver_path: chosen.resolver_path });
      return noStoreRedirect(siteLocation(req, chosen.location), 302);
    }
    emit("provider_redirect_failed", { failure_reason: "invalid-product-url", resolver_path: "fail-closed" });
    return noStoreRedirect(siteLocation(req, FALLBACK), 302);
  }

  // Honest Search Viator (intent=search). Book never uses this rung.
  if (intent === "search") {
    const term = q
      ? (city && !q.toLowerCase().includes(city.toLowerCase()) ? `${q} ${city}` : q)
      : (city ? "things to do in " + city : "");
    const pageHintVal = viatorPageHint({ page: searchParams.get("page"), refererPath, surface });
    const searchOfferId = placeId || (q ? "q:" + q.toLowerCase().slice(0, 48) : (city ? "city:" + city.toLowerCase().slice(0, 48) : "search"));
    const searchCampaign = viatorCampaign({
      page: pageHintVal,
      surface,
      offerId: searchOfferId,
    });
    const chosen = chooseViatorGoLocation({
      intent: "search",
      searchUrl: () => (term ? searchFallback(term, { campaign: searchCampaign }) : null),
      siteFallback: FALLBACK,
    });
    let finalSearchLocation = chosen.location;
    if (chosen.ok && trafficClass === "human") {
      try {
        const attributed = await attributedViatorDestination({
          offerId: searchOfferId,
          destinationUrl: chosen.location,
          pageHint: pageHintVal,
          surface,
          contentId: contentId || placeId || q || null,
          clientClickId: clickId,
          cookieHeader: req.headers.get("cookie") || "",
          visitorCountry: countryFromHeaders(req.headers),
          gpc: gpcFromHeaders(req.headers),
          distinctId: cookieDistinctId || null,
          trafficClass,
        }, { headers: req.headers });
        if (attributed && attributed.url) finalSearchLocation = attributed.url;
      } catch {}
    }
    emit(chosen.ok ? "provider_redirect_started" : "provider_redirect_failed", {
      failure_reason: chosen.ok ? undefined : chosen.reason,
      resolver_path: chosen.resolver_path,
    });
    return noStoreRedirect(chosen.ok ? partnerLocation(finalSearchLocation) : siteLocation(req, chosen.location), 302, { "Referrer-Policy": "no-referrer" });
  }

  // BOOK. Missing query or a failed resolve used to 302 to searchResults /
  // the Viator homepage and look like a product handoff. That is forbidden.
  if (!q) {
    const chosen = chooseViatorGoLocation({ siteFallback: FALLBACK });
    emit("provider_redirect_failed", { failure_reason: "missing-query", resolver_path: chosen.resolver_path });
    return noStoreRedirect(siteLocation(req, chosen.location), 302);
  }

  // OUR OWN SYNTHETIC MONITOR MUST NEVER SPEND THE METERED VIATOR LEDGER.
  // This is the only remaining branch that reaches resolveProduct() ->
  // providerSpendAllow("viator") + a real Partner API fetch — every other
  // branch above (rawProduct, intent=search, missing-q) is free. Every
  // rendered link the app actually builds for a Book CTA either carries
  // ?product= (an exact-product passthrough, no spend) or ?intent=search
  // (lib/affiliates.experienceGoUrl always appends it — the honest,
  // non-spend search rung), so a bare ?q= WITHOUT either of those is not a
  // shape any real page renders today. But scripts/lib/synthetic/scenarios.mjs's
  // "book-links" scenario scrapes whatever /api/viator/go link it finds on a
  // live page and fetches it directly from CI every 30 minutes
  // (.github/workflows/synthetic-monitor.yml) — a future rail that ever
  // rendered this exact shape would otherwise let a scheduled job silently
  // spend 48 Partner API calls/day against a 1,000/month cap. This is a
  // defense-in-depth backstop, not the primary fix — the scenario itself is
  // ALSO changed to never pick this shape (see scenarios.mjs's book-links
  // comment) — so this branch is not expected to fire from that scenario,
  // only from a direct hit or a future regression.
  //
  // Failing closed here is the SAME outcome a genuine "no candidates found"
  // resolve failure already produces for a human (chooseViatorGoLocation
  // with a null resolvedProductUrl) — never searchResults, never the Viator
  // homepage, per this file's own 2026-08-25 integrity lock above. Never
  // checked for any other UA: a human's ?q= Book attempt always reaches
  // resolveProduct(), same as before this change.
  if (isSyntheticMonitor(req.headers.get("user-agent"))) {
    const chosen = chooseViatorGoLocation({ siteFallback: FALLBACK });
    emit("provider_redirect_failed", { failure_reason: "synthetic-monitor-search-skipped", resolver_path: chosen.resolver_path });
    return noStoreRedirect(siteLocation(req, chosen.location), 302);
  }

  const term = city && !q.toLowerCase().includes(city.toLowerCase()) ? `${q} ${city}` : q;
  const resolved = await resolveProduct(term, q, region, kind, placeId);
  const chosen = chooseViatorGoLocation({
    resolvedProductUrl: resolved,
    siteFallback: FALLBACK,
  });

  const pageHintVal = viatorPageHint({ page: searchParams.get("page"), refererPath, surface });
  const resolvedOfferId = chosen.ok ? (viatorProductCode(chosen.location) || placeId || "resolved") : null;
  let finalResolvedLocation = chosen.ok
    ? (withViatorTracking(chosen.location, undefined, {
        campaign: viatorCampaign({ page: pageHintVal, surface, offerId: resolvedOfferId }),
      }) || chosen.location)
    : chosen.location;
  if (chosen.ok && trafficClass === "human") {
    try {
      const attributed = await attributedViatorDestination({
        offerId: resolvedOfferId,
        destinationUrl: finalResolvedLocation,
        pageHint: pageHintVal,
        surface,
        contentId: contentId || placeId,
        clientClickId: clickId,
        cookieHeader: req.headers.get("cookie") || "",
        visitorCountry: countryFromHeaders(req.headers),
        gpc: gpcFromHeaders(req.headers),
        distinctId: cookieDistinctId || null,
        trafficClass,
      }, { headers: req.headers });
      if (attributed && attributed.url) finalResolvedLocation = attributed.url;
    } catch {}
  }

  emit(chosen.ok ? "provider_redirect_started" : "provider_redirect_failed", {
    failure_reason: chosen.ok ? undefined : chosen.reason,
    resolver_path: chosen.resolver_path,
  });

  // private, no-store (2026-10-29). The old edge cache (s-maxage 3600 on a
  // product, 60 on a fail) existed to save Partner API spend (#196). That
  // protection now lives in resolveProduct()'s cache of the RESOLVED URL
  // (warm memory + the shared wf_places_cache row, same TTLs), never in a
  // cached HTTP redirect the classifier cannot see.
  return noStoreRedirect(chosen.ok ? partnerLocation(finalResolvedLocation) : siteLocation(req, chosen.location), 302, { "Referrer-Policy": "no-referrer" });
}

// HEAD is never a click (link checkers, unfurlers): 204, no event, no partner.
export async function HEAD() {
  return headResponse();
}
