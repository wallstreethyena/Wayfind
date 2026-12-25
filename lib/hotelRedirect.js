// Hotel booking links always enter Wayfind through /api/hotels/go. The route
// builds both outbound URLs from fixed hosts, so request data can describe a
// hotel but can never choose a redirect destination.

export const HOTEL_REDIRECT_FALLBACK = "/?go=hotels";

const BOOKING_SEARCH = "https://www.booking.com/searchresults.html";
const STAY22_ALLEZ_BOOKING = "https://www.stay22.com/allez/booking";
const STAY22_AID = "wayfindllc";

const LIMITS = Object.freeze({
  name: 250,
  address: 500,
});

function boundedText(value, max) {
  const text = String(value || "").replace(/[\u0000-\u001f\u007f]+/g, " ").replace(/\s+/g, " ").trim();
  return text && text.length <= max ? text : null;
}

export function normalizedStayDates(checkin, checkout) {
  const inMs = isoDayMs(checkin);
  const outMs = isoDayMs(checkout);
  if (inMs === null || outMs === null) return null;
  const nights = Math.round((outMs - inMs) / 86400000);
  if (nights < 1 || nights > STAY_AREA_MAX_NIGHTS) return null;
  return { checkin: String(checkin).trim(), checkout: String(checkout).trim() };
}

export function normalizedHotelLocation({ name, address, lat, lng, checkin, checkout } = {}) {
  const safeName = boundedText(name, LIMITS.name);
  const safeAddress = boundedText(address, LIMITS.address);
  if (!safeName || !safeAddress) return null;

  const hasLat = lat !== undefined && lat !== null && String(lat).trim() !== "";
  const hasLng = lng !== undefined && lng !== null && String(lng).trim() !== "";
  if (hasLat !== hasLng) return null;

  let safeLat = null;
  let safeLng = null;
  if (hasLat) {
    safeLat = Number(lat);
    safeLng = Number(lng);
    if (!Number.isFinite(safeLat) || safeLat < -90 || safeLat > 90 ||
        !Number.isFinite(safeLng) || safeLng < -180 || safeLng > 180) return null;
  }

  const dates = normalizedStayDates(checkin, checkout);
  return dates
    ? { name: safeName, address: safeAddress, lat: safeLat, lng: safeLng, dates }
    : { name: safeName, address: safeAddress, lat: safeLat, lng: safeLng };
}

export function bookingHotelSearchUrl(location) {
  const hotel = normalizedHotelLocation(location);
  if (!hotel) return null;
  const url = new URL(BOOKING_SEARCH);
  url.searchParams.set("ss", `${hotel.name}, ${hotel.address}`);
  // 2026-09-22: `ss` is text search — on a chain with several nearby
  // properties (or two towns sharing a street name) it can surface a generic
  // results page instead of this exact hotel. normalizedHotelLocation() above
  // already fail-closes a half-supplied or out-of-range pair to null, so by
  // this point lat/lng are either both absent or both a verified coordinate;
  // dest_type=latlong plus the rounded pair anchors Booking.com's first result
  // on the property itself. The host stays BOOKING_SEARCH regardless — these
  // are query params, never how the destination is chosen.
  if (hotel.lat !== null && hotel.lng !== null) {
    url.searchParams.set("latitude", hotel.lat.toFixed(6));
    url.searchParams.set("longitude", hotel.lng.toFixed(6));
    url.searchParams.set("dest_type", "latlong");
  }
  if (hotel.dates) {
    url.searchParams.set("checkin", hotel.dates.checkin);
    url.searchParams.set("checkout", hotel.dates.checkout);
    url.searchParams.set("group_adults", "2");
  }
  return url.toString();
}

// Area discovery is not a verified-property booking. Keep its search explicit,
// but attribute the initial HTML href even when LinkSwap cannot load.
export function stay22AreaSearchUrl(query, campaign) {
  const search = boundedText(query, LIMITS.address);
  if (!search) return null;
  const booking = new URL(BOOKING_SEARCH);
  booking.searchParams.set("ss", search);
  return stay22BookingLink(booking.toString(), campaign);
}

function stay22BookingLink(bookingUrl, campaign, extraCampaigns = []) {
  // 2026-12-04: Stay22 reporting splits a campaign on "-", so a UUID click id
  // or "beaches-tampa" arrived as several unrelated tags. Written with "_".
  const raw = String(campaign || "").trim();
  const tag = /^[A-Za-z0-9_-]{8,64}$/.test(raw) ? stay22CampaignValue(raw) : null;
  if (!bookingUrl || !tag) return null;
  const url = new URL(STAY22_ALLEZ_BOOKING);
  url.searchParams.set("aid", STAY22_AID);
  url.searchParams.set("link", bookingUrl);
  url.searchParams.set("campaign", tag);
  for (const extra of extraCampaigns || []) {
    const cleanExtra = stay22CampaignValue(extra);
    if (cleanExtra && cleanExtra !== tag) url.searchParams.append("campaign", cleanExtra);
  }
  return url.toString();
}


// ── STAY NEARBY (owner, 2026-12-04): the area hotel link on every event page.
// Not a verified-property booking, so it never claims a hotel. 2026-12-22: it
// opens Booking.com through Stay22 with the point and dates filled in. It used
// to open Stay22's "roam" endpoint, which picks the partner per visitor; the
// owner tapped it and landed on Expedia's "are you a human" page with no place
// chosen. Host fixed here; request data can only describe the area.
const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
export const STAY_AREA_MAX_NIGHTS = 30;

function isoDayMs(value) {
  const m = ISO_DAY.exec(String(value || "").trim());
  if (!m) return null;
  const ms = Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const d = new Date(ms);
  return d.getUTCFullYear() === Number(m[1]) && d.getUTCMonth() === Number(m[2]) - 1 && d.getUTCDate() === Number(m[3]) ? ms : null;
}

// Stay22 splits a campaign on "-" ("foo-bar" reports as "foo" and "bar";
// dev.stay22.com/docs/allez/parameters), so every campaign value is written
// with "_" only. A UUID click id keeps its join key as the same hex digits.
export function stay22CampaignValue(value) {
  const tag = String(value || "").trim().replace(/-/g, "_");
  return /^[A-Za-z0-9_]{3,64}$/.test(tag) ? tag : null;
}

export function normalizedStayArea({ lat, lng, address, checkin, checkout } = {}) {
  const hasLat = lat !== undefined && lat !== null && String(lat).trim() !== "";
  const hasLng = lng !== undefined && lng !== null && String(lng).trim() !== "";
  let point = null;
  if (hasLat && hasLng) {
    const la = Number(lat);
    const lo = Number(lng);
    if (Number.isFinite(la) && Number.isFinite(lo) && Math.abs(la) <= 90 && Math.abs(lo) <= 180 && !(la === 0 && lo === 0)) point = { lat: la, lng: lo };
  }
  const place = boundedText(address, LIMITS.address);
  if (!point && !place) return null;
  const dates = normalizedStayDates(checkin, checkout);
  return { point, address: place, dates };
}

export function stay22NearbyStayUrl(area, campaigns = []) {
  const a = normalizedStayArea(area || {});
  if (!a) return null;
  const tags = (Array.isArray(campaigns) ? campaigns : [campaigns]).map(stay22CampaignValue).filter(Boolean);
  if (!tags.length) return null;
  const url = new URL(STAY22_ALLEZ_BOOKING);
  url.searchParams.set("aid", STAY22_AID);
  if (a.point) {
    url.searchParams.set("lat", a.point.lat.toFixed(5));
    url.searchParams.set("lng", a.point.lng.toFixed(5));
  } else {
    url.searchParams.set("address", a.address);
  }
  if (a.dates) {
    url.searchParams.set("checkin", a.dates.checkin);
    url.searchParams.set("checkout", a.dates.checkout);
    url.searchParams.set("adults", "2");
  }
  url.searchParams.set("currency", "USD");
  for (const tag of tags) url.searchParams.append("campaign", tag);
  return url.toString();
}

export function stay22HotelRedirectUrl(location, clickId, opts = {}) {
  const extra = opts && opts.surface ? [opts.surface] : [];
  return stay22BookingLink(bookingHotelSearchUrl(location), clickId, extra);
}

/**
 * One exact hotel: Stay22 tracking around that hotel's own Booking.com page.
 * `slug` comes only from lib/hotelBookingLinksData.js, never from a request.
 */
export function stay22ExactHotelUrl(slug, dates, campaigns = []) {
  if (!/^[a-z0-9-]{2,160}$/.test(String(slug || ""))) return null;
  const tags = (Array.isArray(campaigns) ? campaigns : [campaigns]).map(stay22CampaignValue).filter(Boolean);
  if (!tags.length) return null;
  const url = new URL(STAY22_ALLEZ_BOOKING);
  url.searchParams.set("aid", STAY22_AID);
  url.searchParams.set("link", `https://www.booking.com/hotel/us/${slug}.html`);
  const d = normalizedStayDates(dates && dates.checkin, dates && dates.checkout);
  if (d) {
    url.searchParams.set("checkin", d.checkin);
    url.searchParams.set("checkout", d.checkout);
    url.searchParams.set("adults", "2");
  }
  for (const tag of tags) url.searchParams.append("campaign", tag);
  return url.toString();
}
