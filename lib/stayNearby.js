// lib/stayNearby.js — THE "STAY NEARBY" BOX ON EVERY EVENT PAGE (owner, 2026-12-04).
//
// Owner: "add hotel links to your event pages" and "we gotta make sure that's
// the standard for the event pages ... whenever we build a new event, we gotta
// make sure that's incorporated in there."
//
// Every event page already showed a "Stay near this event" hotel rail, but a
// hotel card only gets a booking button when its Stay22 handoff was verified
// to land on that exact property (40 of 394 hotels, lib/hotelBookingVerification.js),
// so most event pages offered no way to book a room at all. This builds the one
// AREA link every event page carries instead: our own /api/hotels/go in area
// mode, with the event's point (or address) and dates. The route turns it into
// a Stay22 Booking.com area link (lib/hotelRedirect.stay22NearbyStayUrl), tracked
// in PostHog and in Stay22 reporting by surface. Since 2026-12-22 buttons open
// our own hotel cards first; that area link is `partnerHref`.
//
// The box is drawn by app/components/StayNearbyBox.js inside app/components/EventWhere.js,
// which BOTH event templates render (/events/[city]/[slug] and
// /florida-events/[slug]). A new event row gets it with no per-event step.
// Locked by scripts/test-stay-nearby-box.mjs.
import { normalizedStayArea } from "./hotelRedirect.js";
import { nearestVrboMarket, vrboMarketOfferId, vrboMarketLabel } from "./vrboMarkets.js";
import { hotelsPagePoint } from "./hotelsNearPage.js";
import { siteTodayStr, utcCalendarDateKey } from "./siteTime.js";

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

function addDays(day, n) {
  const [y, m, d] = day.split("-").map(Number);
  // A fixed civil-calendar step (next night), not "today": the UTC roundtrip
  // lives in siteTime.utcCalendarDateKey.
  return utcCalendarDateKey(new Date(Date.UTC(y, m - 1, d + n)));
}

/**
 * The night to prefill: the event's first day, or today when a multi-day run
 * has already started; one night. null when the event has no usable date or
 * is over (the link then opens the area without dates, never a past night).
 */
export function stayNearbyDates({ start, end, today = siteTodayStr(), eligibleDates, selectedDate } = {}) {
  // Sorted organizer dates take precedence over the bounds of a seasonal run.
  // An exhausted list must never fall back to a closed night.
  if (Array.isArray(eligibleDates)) {
    const day = eligibleDates.includes(selectedDate) && selectedDate >= today
      ? selectedDate : eligibleDates.find(d => d >= today);
    start = end = day;
  }
  const s = String(start || "").slice(0, 10);
  const e = String(end || "").slice(0, 10);
  if (!ISO_DAY.test(s) || !ISO_DAY.test(today)) return null;
  const last = ISO_DAY.test(e) && e >= s ? e : s;
  if (last < today) return null;
  const checkin = s >= today ? s : today;
  return { checkin, checkout: addDays(checkin, 1) };
}

const SURFACE = /^[a-z0-9_]{3,40}$/;

/**
 * The box's href, or null when the event has no place we can name (then the
 * page shows no box rather than a link to nowhere).
 * @param {{ lat?: number, lng?: number, address?: string, start?: string,
 *   end?: string, today?: string, surface: string, content?: string,
 *   approximate?: boolean }} input
 */
export function stayNearbyLink(input = {}) {
  const surface = String(input.surface || "").trim();
  if (!SURFACE.test(surface)) return null;
  const dates = stayNearbyDates(input);
  // An approximate point (a season row pinned to its city) is not a venue:
  // search the written place instead of pretending to know the spot.
  const area = normalizedStayArea({
    lat: input.approximate ? null : input.lat,
    lng: input.approximate ? null : input.lng,
    address: input.address,
    checkin: dates && dates.checkin,
    checkout: dates && dates.checkout,
  });
  if (!area) return null;
  const q = new URLSearchParams({ mode: "area", surface });
  if (area.point) {
    q.set("lat", area.point.lat.toFixed(5));
    q.set("lng", area.point.lng.toFixed(5));
  }
  if (area.address) q.set("address", area.address);
  if (area.dates) {
    q.set("checkin", area.dates.checkin);
    q.set("checkout", area.dates.checkout);
  }
  const content = String(input.content || "").trim();
  if (/^[A-Za-z0-9_.:-]{1,120}$/.test(content)) q.set("content", content);
  const partnerHref = "/api/hotels/go?" + q.toString();
  // 2026-12-22 (owner tapped "See hotels nearby" and landed on a partner site
  // with no hotel chosen: "i want the place card on Wayfind with deep links"):
  // a hotel button opens OUR hotel cards (app/hotels-nearby), each one linking
  // to that exact hotel. The partner area search stays on that page as the last
  // option, and is the link itself only where we have no Florida map point.
  const spot = hotelsPagePoint(area.point, area.address);
  if (!spot) return { href: partnerHref, partnerHref, dates: area.dates };
  const page = new URLSearchParams({ lat: spot.lat.toFixed(4), lng: spot.lng.toFixed(4) });
  // A town point is not the venue: name the town, so card distances stay true.
  const near = String((area.point ? input.near || area.address : spot.label) || "").split(",")[0].trim().slice(0, 90);
  if (near) page.set("near", near);
  if (area.dates) {
    page.set("checkin", area.dates.checkin);
    page.set("checkout", area.dates.checkout);
  }
  page.set("from", surface);
  return { href: "/hotels-nearby?" + page.toString(), partnerHref, dates: area.dates };
}

// Only a visit date may come from the page URL. Location, attribution and
// eligible dates always come from the same event's server-rendered inputs.
export function selectedEventStayLink(input, location, today = siteTodayStr()) {
  if ((input?.surface !== "florida_event_stay" && input?.surface !== "florida_event_stay_top") ||
      !input.eligibleDates?.length ||
      !input.slug || location?.pathname !== "/florida-events/" + input.slug) return null;
  const dates = new URLSearchParams(location.search).getAll("date");
  return stayNearbyLink({ ...input, today, selectedDate: dates.length === 1 ? dates[0] : null });
}

const DAY_FMT = { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" };
export function stayNightLabel(dates) {
  if (!dates || !ISO_DAY.test(dates.checkin || "") || !ISO_DAY.test(dates.checkout || "")) return "";
  const f = (d) => new Date(d + "T00:00:00Z").toLocaleDateString("en-US", DAY_FMT);
  return `${f(dates.checkin)} to ${f(dates.checkout)}`;
}

// 2026-12-16 (owner: "let's add our VRBOs ... Go Wayfind is gonna very easily
// suggest all of the best things that are around that particular area, so
// they can just book it"). The whole-home option beside the hotel link: our
// own /api/commerce/go route (CJ tracking stays on the server, rule 4 in
// CLAUDE.md "Revenue-path rules") to the verified Vrbo market that covers the
// point. No covering market means no Vrbo button, never a guessed one.
/**
 * @param {{ lat?: number, lng?: number, city?: string, surface: string, content?: string, approximate?: boolean }} input
 * @returns {{ href: string, market: string } | null}
 */
export function vacationHomesLink(input = {}) {
  const surface = String(input.surface || "").trim();
  if (!SURFACE.test(surface)) return null;
  const near = input.approximate ? null : nearestVrboMarket(input.lat, input.lng);
  const offerId = near ? near.offerId : vrboMarketOfferId(input.city);
  if (!offerId) return null;
  const q = new URLSearchParams({ provider: "vrbo", offer: offerId, surface });
  const content = String(input.content || "").trim();
  if (/^[A-Za-z0-9_.:-]{1,120}$/.test(content)) q.set("content", content);
  // The same night as the hotel link beside it, so the tap opens priced homes
  // for that night instead of Vrbo's date picker (lib/cjPartners.vrboDatedSearchUrl).
  const d = input.dates;
  const dated = !!(d && ISO_DAY.test(d.checkin || "") && ISO_DAY.test(d.checkout || "") && d.checkout > d.checkin);
  if (dated) {
    q.set("checkin", d.checkin);
    q.set("checkout", d.checkout);
  }
  return { href: "/api/commerce/go?" + q.toString(), market: near ? near.label : vrboMarketLabel(offerId), dates: dated ? { checkin: d.checkin, checkout: d.checkout } : null };
}

/** Apply a picked night. An explicitly exhausted schedule clears the old night. */
export function homesHrefWithDates(href, dates) {
  if (!href || !href.startsWith("/api/commerce/go?")) return href;
  if (dates !== null && (!dates || !ISO_DAY.test(dates.checkin || "") || !ISO_DAY.test(dates.checkout || "") || !(dates.checkout > dates.checkin))) return href;
  try {
    const u = new URL(href, "https://gowayfind.invalid");
    if (u.pathname !== "/api/commerce/go" || u.searchParams.get("provider") !== "vrbo") return href;
    if (dates === null) {
      u.searchParams.delete("checkin");
      u.searchParams.delete("checkout");
      return u.pathname + u.search;
    }
    u.searchParams.set("checkin", dates.checkin);
    u.searchParams.set("checkout", dates.checkout);
    return u.pathname + u.search;
  } catch { return href; }
}

/**
 * Both stay options for one place: the Stay22 hotel area link and, where a
 * verified market covers it, Vrbo homes. Used by the event page box, the
 * compact strip under the ticket button, city pages and holiday pages.
 */
export function stayOptions(input = {}) {
  const hotels = stayNearbyLink(input);
  if (!hotels) return null;
  const homes = vacationHomesLink({ ...input, dates: hotels.dates, surface: String(input.homesSurface || input.surface || "") });
  return { hotels, homes };
}

/** The Vrbo/CJ sub-id for a hotel surface: "florida_event_stay" -> "florida_event_homes". */
export function homesSurfaceFor(surface) {
  const base = String(surface || "").trim().replace(/_stays?$/, "");
  const out = (base || "stay") + "_homes";
  return SURFACE.test(out) ? out : null;
}
