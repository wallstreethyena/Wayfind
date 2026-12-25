// lib/plannerBookActions.js — the book buttons on an AI-made trip plan
// (owner, 2026-12-16: "make sure it's hooked to our affiliate IDs and
// everything. So when it does make a recommendation and provides a button,
// and then the person clicks on that button, we're getting credit for it.").
//
// ONE place turns a planned stop, or the trip as a whole, into a button. Both
// planners use it: the itinerary builder (/plan-my-day, lib/itineraryBuilderServer.js)
// and the chat planner (/api/planner, the OpenAI trip proposal).
//
// Rules, all enforced here and locked by scripts/test-planner-book-actions.mjs:
//   1. Every button is one of Wayfind's own tracked redirect routes
//      (/api/<partner>/go?...). Those routes stamp the partner id server side
//      and record the tap (PostHog commerce events, and wf_affiliate_clicks for
//      the networks that carry a click token). This file never builds a partner
//      URL itself.
//   2. A button exists only when the thing is really sold there: an event's own
//      ticket deal (lib/eventTicketDeals.js), the partner ticket button its card
//      already carries, or a place's ONE verified Viator product
//      (wf_place_products, the same "no verified product, no button" rule as
//      place cards). A restaurant or a free place gets no button.
//   3. The trip row: hotels for the trip's exact nights near its stops (Stay22
//      through /api/hotels/go area mode, the same link as "Stay nearby"), and an
//      airport rental car only where Wayfind has a live Rentcars airport offer.
//      Neither is shown for a single day plan.
//   4. The model never writes a button. It only picks stops from ids the server
//      sent; the buttons are attached afterwards from Wayfind's own data.
import { stayNearbyLink } from "./stayNearby.js";
import { commerceHref } from "./commerce.js";
import { eventTicketHref } from "./eventTicketDeals.js";
import { placeProductHref } from "./placeProductHref.js";
import { normalizedStayArea } from "./hotelRedirect.js";
import { partnerOfferById } from "./partnerOfferRegistry.js";
import { isAwinLive } from "./awin.js";
import { AIRPORTS } from "./airports.js";
import { addCalendarDays } from "./tripDays.js";
import { siteTodayStr } from "./siteTime.js";
import { TRACKED_GO_RX, isTrackedGoHref } from "./trackedGoHref.js";

export { TRACKED_GO_RX, isTrackedGoHref };


const SURFACE_RX = /^[a-z0-9_]{3,40}$/;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;


/** The same tracked href with its analytics surface set (the route reads `surface`). */
export function withPlannerSurface(href, surface) {
  if (!isTrackedGoHref(href) || !SURFACE_RX.test(String(surface || ""))) return isTrackedGoHref(href) ? href : null;
  const [path, query] = href.split("?");
  const q = new URLSearchParams(query);
  q.set("surface", surface);
  return path + "?" + q.toString();
}

function eventKeys(id) {
  const raw = String(id || "").trim();
  const bare = raw.replace(/^(?:event|wfc):/, "");
  return [...new Set([raw, bare].filter(Boolean))];
}

/**
 * The book button for one planned stop, or null. PURE.
 * @param {object} c  the grounded candidate (planner normalizer shape)
 * @param {{surface:string, products?:Record<string,{provider?:string,url?:string}>, today?:string}} ctx
 * @returns {{href:string, label:string, provider:string, kind:"tickets"|"book"}|null}
 */
export function stopBookAction(c, ctx = {}) {
  if (!c || typeof c !== "object") return null;
  const surface = SURFACE_RX.test(String(ctx.surface || "")) ? ctx.surface : "planner";
  if (c.itemType === "event") {
    for (const key of eventKeys(c.id)) {
      const href = eventTicketHref(key, { surface });
      if (isTrackedGoHref(href)) return { href, label: "Get tickets", provider: providerOf(href), kind: "tickets" };
    }
    const own = withPlannerSurface(c.ticketUrl, surface);
    if (own) {
      const label = String(c.ticketLabel || "Get tickets").replace(/\s*↗\s*$/, "").slice(0, 40) || "Get tickets";
      return { href: own, label, provider: providerOf(own), kind: "tickets" };
    }
    return null;
  }
  const product = ctx.products && ctx.products[String(c.id)];
  if (product) {
    const href = placeProductHref(product, { city: c.city || "", kind: "", surface, contentId: String(c.id) });
    if (isTrackedGoHref(href)) return { href, label: "Book it", provider: "viator", kind: "book" };
  }
  return null;
}

/** Which partner a tracked href goes to, for the button's small "on <partner>" line. */
export function providerOf(href) {
  const s = String(href || "");
  if (s.startsWith("/api/viator/go")) return "viator";
  if (s.startsWith("/api/ticketmaster/go")) return "ticketmaster";
  if (s.startsWith("/api/hotels/go")) return "stay22";
  if (s.startsWith("/api/stubhub/go")) return "stubhub";
  const m = s.match(/[?&]provider=([a-z0-9_]+)/);
  return m ? m[1] : "partner";
}

// Live Rentcars airport offers come from Wayfind's airport list (lib/airports.js,
// each airport's own `car` offer in lib/partnerOfferRegistry.js). A trip gets
// the airport nearest its stops when that airport is within reach; otherwise
// no car button.
export const PLANNER_CAR_AIRPORTS = Object.freeze(AIRPORTS
  .filter((a) => a && a.car && a.code && Number.isFinite(a.lat) && Number.isFinite(a.lng))
  .map((a) => Object.freeze({ offerId: a.car, code: a.code, lat: a.lat, lng: a.lng })));
const CAR_MAX_MILES = 60;

function milesBetween(a, b) {
  const R = 3958.8;
  const toR = (d) => (d * Math.PI) / 180;
  const dLat = toR(b.lat - a.lat);
  const dLng = toR(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a.lat)) * Math.cos(toR(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

function tripCenter(stops) {
  const pts = (stops || []).map((s) => ({ lat: Number(s && s.lat), lng: Number(s && s.lng) }))
    .filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng) && Math.abs(p.lat) <= 90 && Math.abs(p.lng) <= 180);
  if (!pts.length) return null;
  return {
    lat: pts.reduce((n, p) => n + p.lat, 0) / pts.length,
    lng: pts.reduce((n, p) => n + p.lng, 0) / pts.length,
  };
}

function slug(text) {
  return String(text || "").toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, "").slice(0, 40);
}

/**
 * The trip row: hotels for the trip's nights and an airport rental car. PURE.
 * @param {{city?:string, state?:string, dates:string[], stops:Array<{lat:number,lng:number}>}} trip
 * @param {{surface:string, today?:string}} ctx
 */
export function tripBookActions(trip, ctx = {}) {
  const out = { stay: null, car: null };
  const surface = SURFACE_RX.test(String(ctx.surface || "")) ? ctx.surface : "planner";
  const today = ISO_DAY.test(String(ctx.today || "")) ? ctx.today : siteTodayStr();
  const dates = [...new Set((trip && trip.dates || []).filter((d) => ISO_DAY.test(String(d))))].sort();
  if (dates.length < 2) return out; // a day plan needs no hotel or car
  const center = tripCenter(trip.stops);
  const city = String(trip.city || "").trim();
  const content = "plan_" + (slug(city) || "trip");

  const first = dates[0];
  const checkin = first >= today ? first : today;
  const checkout = addCalendarDays(dates[dates.length - 1], 1);
  const area = normalizedStayArea({
    lat: center ? center.lat : null,
    lng: center ? center.lng : null,
    address: city ? `${city}, ${String(trip.state || "FL")}` : null,
    checkin,
    checkout,
  });
  if (area) {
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
    q.set("content", content);
    const href = "/api/hotels/go?" + q.toString();
    if (isTrackedGoHref(href)) {
      // The button opens our own hotel cards for the trip (2026-12-22); `href`
      // stays the partner area search for places without a Florida point.
      const page = stayNearbyLink({ lat: area.point && area.point.lat, lng: area.point && area.point.lng, near: city, address: area.address, start: area.dates && area.dates.checkin, today, surface, content });
      const pageUrl = page && page.href.startsWith("/hotels-nearby?") ? new URLSearchParams(page.href.split("?")[1]) : null;
      if (pageUrl && area.dates) pageUrl.set("checkout", area.dates.checkout);
      out.stay = { href, pageHref: pageUrl ? "/hotels-nearby?" + pageUrl : null, label: "Find hotels", provider: "stay22", kind: "stay", nights: area.dates ? nightsBetween(area.dates.checkin, area.dates.checkout) : null, checkin: area.dates ? area.dates.checkin : null, checkout: area.dates ? area.dates.checkout : null };
    }
  }

  if (center && isAwinLive("rentcars")) {
    const near = PLANNER_CAR_AIRPORTS
      .filter((a) => partnerOfferById(a.offerId, "awin_rentcars"))
      .map((a) => ({ ...a, miles: milesBetween(center, a) }))
      .filter((a) => a.miles <= CAR_MAX_MILES)
      .sort((a, b) => a.miles - b.miles)[0];
    if (near) {
      const href = commerceHref({ provider: "awin_rentcars", offerId: near.offerId, surface, contentId: content });
      if (isTrackedGoHref(href)) out.car = { href, label: `Rent a car at ${near.code}`, provider: "awin_rentcars", kind: "car", airport: near.code };
    }
  }
  return out;
}

function nightsBetween(a, b) {
  const n = Math.round((Date.parse(b + "T00:00:00Z") - Date.parse(a + "T00:00:00Z")) / 86400000);
  return Number.isFinite(n) && n > 0 ? n : null;
}

const SAFE_PLACE_ID = /^[A-Za-z0-9_-]{6,128}$/;

/**
 * The ONE verified booking product per place (wf_place_products rn = 1), the
 * same read /api/place-products does for place cards. Fails soft to {} so a
 * plan never waits on it or breaks without it.
 */
export async function fetchPlaceProducts(ids, deps = {}) {
  const list = [...new Set((ids || []).map(String).filter((id) => SAFE_PLACE_ID.test(id)))].slice(0, 80);
  if (!list.length) return {};
  const env = deps.env || process.env;
  const raw = String(env.SUPABASE_URL || env.NEXT_PUBLIC_SUPABASE_URL || "").trim().replace(/^['"]+|['"]+$/g, "").replace(/\/+$/, "");
  const url = raw ? (/^https?:\/\//i.test(raw) ? raw.replace(/^http:\/\//i, "https://") : "https://" + raw) : "";
  const key = env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return {};
  const doFetch = deps.fetch || fetch;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), Number(deps.timeoutMs) > 0 ? Number(deps.timeoutMs) : 2500);
  try {
    const r = await doFetch(
      `${url}/rest/v1/wf_place_products?rn=eq.1&place_id=in.(${list.join(",")})&select=place_id,provider,product_url`,
      { headers: { apikey: key, Authorization: `Bearer ${key}` }, cache: "no-store", signal: controller.signal },
    );
    const rows = r && r.ok ? await r.json() : [];
    const out = {};
    for (const row of Array.isArray(rows) ? rows : []) {
      if (row && row.place_id && row.product_url) out[row.place_id] = { provider: row.provider || "viator", url: row.product_url };
    }
    return out;
  } catch {
    return {};
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Attach `book` to every stop of a plan (days[].stops[]) and `tripBook` to the
 * plan. Returns a new plan; the input is not changed.
 * @param {{days:Array<{date:string, stops:Array<object>}>, city?:string, state?:string}} plan
 * @param {(id:string)=>object|null} candidateFor  the grounded candidate for a stop id
 * @param {{surface:string, products?:object, today?:string}} ctx
 */
export function attachPlanBooking(plan, candidateFor, ctx = {}) {
  if (!plan || !Array.isArray(plan.days)) return plan;
  const allStops = [];
  const days = plan.days.map((day) => ({
    ...day,
    stops: (day.stops || []).map((stop) => {
      const c = (typeof candidateFor === "function" && candidateFor(String(stop.id))) || stop;
      allStops.push({ lat: c.lat ?? stop.lat, lng: c.lng ?? stop.lng });
      const book = stopBookAction(c, ctx);
      return book ? { ...stop, book } : { ...stop, book: null };
    }),
  }));
  const tripBook = tripBookActions({
    city: plan.city,
    state: plan.state,
    dates: plan.days.map((d) => d.date),
    stops: allStops,
  }, ctx);
  return { ...plan, days, tripBook };
}

/** Every AI-made button on a plan, for the guard and for analytics. PURE. */
export function planButtons(plan) {
  const out = [];
  for (const day of (plan && plan.days) || []) {
    for (const s of day.stops || []) if (s && s.book) out.push(s.book);
  }
  if (plan && plan.tripBook) {
    if (plan.tripBook.stay) out.push(plan.tripBook.stay);
    if (plan.tripBook.car) out.push(plan.tripBook.car);
  }
  return out;
}

/**
 * Marks every candidate with `bookable` (true when stopBookAction gives it a
 * real tracked button) so the planners can put earning stops first (owner
 * 2026-12-16). Reads verified products for up to 80 places, best first by
 * `rank`. Returns the products it read, for reuse when the plan is booked.
 * Sets the flag on the candidate objects themselves; never throws.
 */
export async function markBookableCandidates(candidates, ctx = {}, deps = {}) {
  const list = Array.isArray(candidates) ? candidates.filter((c) => c && typeof c === "object") : [];
  let products = {};
  try {
    const rank = typeof ctx.rank === "function" ? ctx.rank : () => 0;
    const placeIds = list.filter((c) => c.itemType !== "event")
      .sort((a, b) => rank(b) - rank(a))
      .map((c) => String(c.id))
      .slice(0, 80);
    products = (await (deps.fetchPlaceProducts || fetchPlaceProducts)(placeIds)) || {};
  } catch {
    products = {};
  }
  for (const c of list) {
    try { c.bookable = Boolean(stopBookAction(c, { surface: ctx.surface, products })); } catch { c.bookable = false; }
  }
  return products;
}
