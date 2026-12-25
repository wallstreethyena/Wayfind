export const runtime = "nodejs";

import { landingFromCookieHeader } from "../../../../lib/campaignAttribution.js";
import { randomUUID } from "node:crypto";
import { commercePayload, sanitizeClientClickId } from "../../../../lib/commerce.js";
import { isCrawler, isInternalVerifier } from "../../../../lib/crawler.js";
import { gateRedirectTraffic, headResponse, noStoreHeaders, clickProof, fetchSiteLabel, canonicalRedirectOfferKey } from "../../../../lib/redirectTrafficClass.js";
import { classifySyntheticTraffic } from "../../../../lib/productionWriteFirewall.js";
import { isHotelBookingVerified, hotelBookingVerification } from "../../../../lib/hotelBookingVerification.js";
import {
  HOTEL_REDIRECT_FALLBACK,
  normalizedHotelLocation,
  stay22HotelRedirectUrl,
  stay22NearbyStayUrl,
  stay22ExactHotelUrl,
} from "../../../../lib/hotelRedirect.js";
import { HOTEL_BOOKING_LINKS } from "../../../../lib/hotelBookingLinksData.js";
import { captureServerInBackground, distinctIdFromCookies } from "../../../../lib/serverEvents.js";

const EXACT_SLUG = new Map(HOTEL_BOOKING_LINKS.map((r) => [r.placeId, r.slug]));

const boundedContext = (value, max, fallback = null) => {
  const text = String(value || "").replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();
  return text && text.length <= max ? text : fallback;
};

export async function GET(req) {
  const params = new URL(req.url).searchParams;
  const clickId = sanitizeClientClickId(params.get("click_id")) || randomUUID();
  // The visitor's PostHog id when the cookie is present; otherwise the click id,
  // sent personless so a cookie-less click never becomes a new "visitor".
  const cookieDistinctId = distinctIdFromCookies(req.headers.get("cookie"));
  const distinctId = cookieDistinctId || clickId;
  const surface = boundedContext(params.get("surface"), 60, "hotel_search");
  const contentId = boundedContext(params.get("content"), 120);
  const hotel = normalizedHotelLocation({
    name: params.get("name"),
    address: params.get("address"),
    lat: params.has("lat") ? params.get("lat") : null,
    lng: params.has("lng") ? params.get("lng") : null,
    checkin: params.get("checkin"),
    checkout: params.get("checkout"),
  });

  const base = {
    provider: "stay22",
    merchant: "Booking.com",
    category: "hotels",
    offer_id: contentId || "hotel-search",
    surface,
    content_id: contentId,
    click_id: clickId,
  };

  // Our own verifier scripts (WayfindVerify UA, bare node fetch) and synthetic
  // monitors still get the real redirect; only the class changes.
  const synthTraffic = classifySyntheticTraffic(req);
  let trafficClass = isInternalVerifier(req.headers.get("user-agent")) ? "automation" : "human";
  if (trafficClass === "human" && synthTraffic.synthetic) trafficClass = "synthetic";
  const emit = (event, extra) => {
    try {
      const properties = commercePayload(event, { ...base, ...landingFromCookieHeader(req.headers.get("cookie")), traffic_class: trafficClass, click_proof: clickProof(req, surface), fetch_site: fetchSiteLabel(req.headers), ...(extra || {}) });
      captureServerInBackground(event, { distinctId, properties, headers: req.headers, personless: !cookieDistinctId });
    } catch {}
  };

  const redirect = (location) => new Response(null, {
    status: 302,
    headers: {
      Location: location,
      ...noStoreHeaders(),
      "Referrer-Policy": "no-referrer",
    },
  });

  const fail = (reason) => {
    emit("provider_redirect_failed", { failure_reason: reason });
    return redirect(new URL(HOTEL_REDIRECT_FALLBACK, req.url).toString());
  };

  if (isCrawler(req.headers.get("user-agent"))) { trafficClass = "crawler"; return fail("crawler-refused"); }
  const traffic = await gateRedirectTraffic(req, {
    offerKey: canonicalRedirectOfferKey("stay22", (params.get("mode") === "area" ? "area:" : "") + (contentId || params.get("name") || "hotel-search")),
    siteLocation: new URL(HOTEL_REDIRECT_FALLBACK, req.url).toString(),
    emitRefused: (extra) => emit("provider_redirect_refused", extra),
  });
  if (traffic.response) return traffic.response;
  // 2026-12-04 — STAY NEARBY area mode (lib/stayNearby.js). The event page's
  // "Hotels near <venue>" box: an area search, never a named hotel, so the
  // verified-property gate below does not apply. The destination is still
  // built from a fixed host (Stay22 Allez) and bounded inputs only.
  if (params.get("mode") === "area") {
    const area = stay22NearbyStayUrl({
      lat: params.get("lat"),
      lng: params.get("lng"),
      address: params.get("address"),
      checkin: params.get("checkin"),
      checkout: params.get("checkout"),
    }, [surface, clickId]);
    if (!area) return fail("invalid-stay-area");
    emit("provider_redirect_started", {
      resolver_path: "stay22-allez-booking-area",
      offer_id: contentId || "stay-area",
      stay_dates: params.get("checkin") ? "prefilled" : "none",
    });
    return redirect(area);
  }
  // 2026-12-22: a hotel with its exact page on file goes straight to that page.
  // The slug is looked up here by the full place id; nothing in the request can
  // choose where the visitor lands.
  const slug = contentId ? EXACT_SLUG.get(contentId) || EXACT_SLUG.get(hotelBookingVerification({ id: contentId })?.placeId) : null;
  if (slug) {
    const stay = { checkin: params.get("checkin"), checkout: params.get("checkout") };
    const exact = stay22ExactHotelUrl(slug, stay, [clickId, surface]);
    if (!exact) return fail("tracking-url-failed");
    emit("provider_redirect_started", {
      resolver_path: "stay22-exact-hotel-page",
      stay_dates: new URL(exact).searchParams.has("checkin") ? "prefilled" : "none",
    });
    return redirect(exact);
  }
  if (!hotel) return fail("invalid-hotel-location");
  // 2026-09-23: the button is gated in lib/affiliates.hotelGoUrl, but this URL
  // is shareable and guessable, so the same fail-closed rule is enforced here
  // against the card id the link carries. A request for a hotel we have not
  // verified does not reach Stay22 at all — it falls back like any other
  // refusal. See lib/hotelBookingVerification.js for what earns a pass.
  if (!isHotelBookingVerified({ id: contentId })) return fail("unverified-property");

  const destination = stay22HotelRedirectUrl(
    {
      name: hotel.name,
      address: hotel.address,
      lat: hotel.lat,
      lng: hotel.lng,
      checkin: hotel.dates?.checkin,
      checkout: hotel.dates?.checkout,
    },
    clickId,
    surface ? { surface } : undefined,
  );
  if (!destination) return fail("tracking-url-failed");

  emit("provider_redirect_started", {
    resolver_path: "stay22-allez-booking-search",
    stay_dates: hotel.dates ? "prefilled" : "none",
  });
  return redirect(destination);
}

// HEAD is never a click (link checkers, unfurlers): 204, no event, no partner.
export async function HEAD() {
  return headResponse();
}
