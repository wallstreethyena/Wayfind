// v4.51 — Real Viator tour listings for a place. The detail page calls this
// with the place name + city and renders actual bookable products (title,
// price, rating, image) instead of a bare "search on Viator" link. Uses the
// same Basic-access freetext search as the exact-product resolver; productUrl
// from the affiliate API carries partner attribution already. Falls back to
// an empty list on any failure, so the page never breaks on this module.
//
// v5.52 (BOOKING_INTEGRITY_DIAGNOSIS.md, Phase 1-3): the old gate here was a
// bare city-name substring match, which let any Viator product that merely
// mentioned the region render as a definitive, place-specific booking CTA
// (the "Bradenton Riverwalk -> generic tour" failure). Every candidate is
// now scored by lib/bookingResolver.js and must individually clear the hard
// invariant in lib/verifiedOffers.js -- no proof, no card. Default-deny:
// this route can return FEWER (or zero) items than before for the same
// query; it will never again return a loosely-related one.
export const runtime = "nodejs";

import { resolveVerifiedMany } from "../../../../lib/bookingResolver.js";
import { getFanoutCount, persistOffer } from "../../../../lib/verifiedOfferStore.js";
import { offerBelongsToRequestedCity } from "../../../../lib/partnerGeo.js";
import { isDeniedViatorSku, isViatorSearchOrHomeUrl } from "../../../../lib/viatorIntegrity.js";
import { credential } from "../../../../lib/envPlaceholder.js";
import { providerSpendDecision } from "../../../../lib/providerSpend.js";
import { viatorSearchOutcomeState, viatorProviderLog } from "../../../../lib/viatorProviderState.js";
import { automatedSpendReason } from "../../../../lib/automatedCaller.js";
import { readViatorShared, writeViatorShared, DAY_MS } from "../../../../lib/viatorSharedCache.js";

const getKey = () => credential(process.env["VIATOR_API_KEY"]);

// Warm-instance memory cache: query -> { items, provider_state, exp }
const mem = new Map();
const TTL = 6 * 3600 * 1000;
// Scraper protection (2026-11-09): the verified answer is also kept in the
// shared wf_places_cache row so a COLD lambda reuses it instead of buying a new
// freetext search. A verified list lives a day; an honest "nothing verifies"
// answer lives 6h. Spend denials and upstream errors are never stored.
const SHARED_TTL_SUCCESS = DAY_MS;
const SHARED_TTL_EMPTY = 6 * 3600 * 1000;
const sharedKey = (ck) => "tours|" + ck;
const CACHED_HEADERS = { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" };

function toursJson(items, provider_state, init) {
  const body = { items: Array.isArray(items) ? items : [], provider_state };
  try { console.log(JSON.stringify(viatorProviderLog(provider_state, body.items.length))); } catch (e) {}
  return init ? Response.json(body, init) : Response.json(body);
}

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim().slice(0, 120);
  // v5.52: the place's own name, separate from the city-appended search
  // query above -- the resolver needs this to know which tokens are
  // "distinctive to the place" vs. just the region. Falls back to q for
  // any caller that hasn't been updated yet, so this ships without a
  // required client change.
  const name = (searchParams.get("name") || q).trim().slice(0, 120);
  const kind = (searchParams.get("kind") || "").trim().slice(0, 40) || null;
  const placeId = (searchParams.get("placeId") || "").trim().slice(0, 200) || ("q:" + name.toLowerCase());
  // v4.94/v5.83: the place's region (city + metro) is passed to the resolver,
  // which (a) excludes region tokens from the place's "distinctive" name tokens
  // and (b) applies the region gate in lib/bookingResolver.js — a product whose
  // title names a foreign destination absent from this region is hard-rejected,
  // so a Siesta Key place can never show a Key West tour. The vibe rails query by
  // metro name and pass no region (the query itself is the region).
  const region = (searchParams.get("region") || "").trim();
  const regionTokens = region.toLowerCase().split(/[,\s]+/).map((x) => x.trim()).filter((x) => x.length >= 4);
  // v4.84: cap raised 6 -> 20 so the vibe rails can rank top-rated and
  // hidden-gem products client-side from a real pool, not a 6-item sliver.
  // v6.44 (owner): the Events tab wants the FULL local inventory, not a
  // 20-item sliver. City mode may request up to 60 (paginated upstream);
  // per-place resolution keeps the old 20 ceiling.
  const modePeek = (searchParams.get("mode") || "").trim();
  const count = Math.min(Math.max(parseInt(searchParams.get("count") || "3", 10) || 3, 1), modePeek === "city" ? 60 : 20);
  // v6.34 — CITY MODE for the rails. The old rails passed no region at all and
  // trusted freetext relevance ("the query itself is the region") — Viator's
  // freetext returned Hanoi/Naxos/Antigua products into a Florida feed. City
  // mode verifies by the market's Viator destination id and/or coordinates
  // (lib/partnerGeo) instead of the per-place entity resolver (whose
  // entity floor rejects city-generic queries by design).
  const mode = (searchParams.get("mode") || "").trim();
  const destId = (searchParams.get("destId") || "").trim().replace(/^d/i, "");
  const destLat = Number(searchParams.get("lat"));
  const destLng = Number(searchParams.get("lng"));
  const cityReq = {
    destId,
    lat: Number.isFinite(destLat) ? destLat : null,
    lng: Number.isFinite(destLng) ? destLng : null,
  };
  if (!q) return toursJson([], "zero_candidates");

  const ck = q.toLowerCase() + "|" + name.toLowerCase() + "|" + (kind || "") + "|" + count + "|" + regionTokens.join("+") + "|" + mode + "|" + destId + "|" + (Number.isFinite(destLat) ? destLat : "") + "|" + (Number.isFinite(destLng) ? destLng : "");
  const hit = mem.get(ck);
  if (hit && hit.exp > Date.now()) {
    return toursJson(hit.items, hit.provider_state || (hit.items.length ? "success" : "zero_candidates"), { headers: { "Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400" } });
  }

  const shared = await readViatorShared(sharedKey(ck));
  if (shared && shared.answer && Array.isArray(shared.answer.items)) {
    const { items, provider_state } = shared.answer;
    mem.set(ck, { items, provider_state, exp: Date.now() + TTL });
    return toursJson(items, provider_state || (items.length ? "success" : "zero_candidates"), { headers: CACHED_HEADERS });
  }

  // Scraper protection (2026-11-09): a crawler, headless browser, HTTP library
  // or our own monitor gets the cached answer above or nothing; never a new
  // Partner API search. no-store so a CDN can't hand this empty list to a person.
  if (automatedSpendReason(req.headers)) {
    return toursJson([], "automated_caller", { headers: { "Cache-Control": "private, no-store" } });
  }

  const KEY = getKey();
  if (!KEY) return toursJson([], "no_key");

  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), 5000);
  try {
    const spend = await providerSpendDecision("viator");
    if (!spend.allow) return toursJson([], spend.reason);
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
        searchTerm: q,
        currency: "USD",
        // Phase 2a: decouple the SEARCH fanout from the DISPLAY count. Fetch at
        // least 10 candidates so a real venue product below Viator's generic
        // city tours can still be resolved; the display slice below stays
        // verified.slice(0, count) so the caller's requested count is unchanged.
        searchTypes: [{ searchType: "PRODUCTS", pagination: { start: 1, count: Math.min(Math.max(count, 10), 50) } }],
      }),
    });
    if (!res.ok) {
      try { console.log(JSON.stringify({ tag: "booking_integrity_diag", q, name, regionTokens, upstreamStatus: res.status, decision: "upstream_error" })); } catch (e) {}
      return toursJson([], "upstream_error");
    }
    const data = await res.json();
    let results = data && data.products && Array.isArray(data.products.results) ? data.products.results : [];
    // v6.44: freetext pages cap at 50 — when the caller wants more (city mode
    // 60), pull one follow-up page. Fail-soft: a bad second page just means
    // fewer items, never an error.
    if (count > 50 && results.length === 50) {
      try {
        // The first page remains a useful result if the second request cannot
        // obtain a new grant; do not discard it just because pagination stops.
        if ((await providerSpendDecision("viator")).allow) {
          const res2 = await fetch("https://api.viator.com/partner/search/freetext", {
            method: "POST",
            signal: ctrl.signal,
            headers: { "exp-api-key": KEY, "Accept": "application/json;version=2.0", "Accept-Language": "en-US", "Content-Type": "application/json" },
            body: JSON.stringify({ searchTerm: q, currency: "USD", searchTypes: [{ searchType: "PRODUCTS", pagination: { start: 51, count: 50 } }] }),
          });
          if (res2.ok) {
            const d2 = await res2.json();
            const more = d2 && d2.products && Array.isArray(d2.products.results) ? d2.products.results : [];
            const seen = new Set(results.map((r) => r && (r.productCode || r.productUrl)));
            results = results.concat(more.filter((r) => r && !seen.has(r.productCode || r.productUrl)));
          }
        }
      } catch (e) {}
    }
    const candidates = results.filter((r) => r && r.productUrl && r.title
      && !isDeniedViatorSku(r.productCode || r.productUrl)
      && !isViatorSearchOrHomeUrl(r.productUrl));

    // Per-candidate fan-out: how many OTHER distinct places has each product
    // already matched? A generic bundled tour that wins for many queries
    // must not borrow eligibility from a place-specific product sitting
    // next to it in the same result set (see lib/bookingResolver.js).
    const fanoutByCode = {};
    await Promise.all(candidates.map(async (r) => {
      const key = r.productCode || r.productUrl;
      fanoutByCode[key] = await getFanoutCount("viator", r.productCode || r.productUrl);
    }));

    const verified = mode === "city"
      ? candidates.filter((r) => offerBelongsToRequestedCity(r, cityReq))
      : resolveVerifiedMany({ id: placeId, name }, candidates, { region, kind, fanoutByCode, placeId });
    const byCode = {};
    for (const r of candidates) byCode[r.productCode || r.productUrl] = r;

    const items = verified.slice(0, count).map((offer) => {
      const r = byCode[offer.productCode || offer.productUrl] || {};
      return {
        code: offer.productCode || "",
        title: String(r.title || "").slice(0, 140),
        url: offer.productUrl,
        image: (() => {
          try {
            const images = Array.isArray(r.images) ? r.images : [];
            const variants = images.flatMap((img) => Array.isArray(img && img.variants) ? img.variants : [])
              .filter((variant) => variant && typeof variant.url === "string" && variant.url);
            const preferred = variants
              .filter((variant) => Number(variant.width) >= 360 && Number(variant.width) <= 900)
              .sort((a, b) => Number(b.width || 0) - Number(a.width || 0))[0];
            const largest = variants.sort((a, b) => Number(b.width || 0) - Number(a.width || 0))[0];
            const direct = images.find((img) => img && typeof img.url === "string" && img.url);
            return (preferred && preferred.url) || (largest && largest.url) || (direct && direct.url) || null;
          } catch {
            return null;
          }
        })(),
        rating: r.reviews && typeof r.reviews.combinedAverageRating === "number" ? Math.round(r.reviews.combinedAverageRating * 10) / 10 : null,
        reviews: r.reviews && typeof r.reviews.totalReviews === "number" ? r.reviews.totalReviews : null,
        fromPrice: (() => { try { const p = r.pricing && r.pricing.summary && r.pricing.summary.fromPrice; return typeof p === "number" ? Math.round(p) : null; } catch { return null; } })(),
        duration: (() => { try { const d = r.duration && (r.duration.fixedDurationInMinutes || r.duration.variableDurationToMinutes); if (!d) return null; return d >= 60 ? Math.round(d / 60) + "h" : d + "m"; } catch { return null; } })(),
        // v6.44: Viator's OWN demand flag, passed through verbatim — the
        // "Selling fast" badge and sort boost ride ONLY on this. We never
        // compute or guess demand (ticket demand is on the no-source list).
        sellingFast: Array.isArray(r.flags) && r.flags.includes("LIKELY_TO_SELL_OUT"),
        confidence: offer.confidence,
      };
    });

    // Persist every verified (live) offer -- feeds fan-out scoring for
    // future queries and gives Phase 5 a durable record of what actually
    // rendered. Best-effort: persistOffer no-ops without a service key.
    await Promise.all(verified.map((offer) => persistOffer(offer)));

    try {
      console.log(JSON.stringify({
        tag: "booking_integrity_diag",
        q, name, regionTokens,
        rawCount: results.length,
        candidateTitles: candidates.map((x) => x.title),
        keptTitles: items.map((x) => x.title),
        keptCodes: items.map((x) => x.code),
        confidences: verified.map((o) => o.confidence),
        decision: items.length > 0 ? "cta_would_render" : "no_cta",
      }));
    } catch (e) {}
    const provider_state = viatorSearchOutcomeState({ candidateCount: candidates.length, verifiedCount: verified.length });
    mem.set(ck, { items, provider_state, exp: Date.now() + TTL });
    await writeViatorShared(sharedKey(ck), { items, provider_state }, items.length ? SHARED_TTL_SUCCESS : SHARED_TTL_EMPTY);
    return toursJson(items, provider_state, { headers: CACHED_HEADERS });
  } catch (e) {
    try { console.log(JSON.stringify({ tag: "booking_integrity_diag", q, name, regionTokens, decision: "exception", error: String((e && e.message) || e).slice(0, 200) })); } catch (e2) {}
    return toursJson([], "upstream_error");
  } finally {
    clearTimeout(timer);
  }
}
