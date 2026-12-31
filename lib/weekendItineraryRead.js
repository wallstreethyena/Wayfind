// lib/weekendItineraryRead.js: SERVER-ONLY reads for /florida/weekend pages.
//
// Events: for each series an itinerary names, the next scheduled edition still
// running today (wf_events, event_series_id), then the full reviewed row
// through fetchCuratedEventBySlug, the same read /florida-events/<slug> uses,
// so the itinerary and the event page always show the same dates and the same
// ticket button. A failed read THROWS (CuratedEventsUnavailableError): ISR
// keeps the last good page instead of caching one with every event missing.
//
// Dinner: Wayfind's own place inventory around each dinner anchor (no metered
// Google call). Tours: wf_experiences rows re-read by product code; a product
// the nightly sweep marked dead, or one with no positive price, is dropped.
import { supabase } from "./supabase.js";
import { isSsgBuild } from "./landingInventory.js";
import {
  CuratedEventsUnavailableError, DISPLAYABLE_STATUS, eventDetailTicketAction, eventStillOn, fetchCuratedEventBySlug, ticketsUnavailable,
} from "./curatedEvents.js";
import { eventVenueImageSrc } from "./eventPageImage.js";
import { eventPhotos } from "./eventPhotos.js";
import { isUnservablePhotoSrc } from "./cardPhotoRequest.js";
import { christmasEventPageRow } from "./christmasEventPage.js";
import { loadEventDetailPhotos } from "./placeDetailGallery.js";
import { eventPhotoCredit } from "./eventImageProvenance.js";
import { serveFromInventory, distMeters } from "./inventoryServe.js";
import { wayfindScore } from "./wayfindScore.js";
import { isOperational } from "./businessStatus.js";
import { sourcedWhyById } from "./rankingWhy.js";
import { commerceHref } from "./commerce.js";
import { isDeniedViatorSku } from "./viatorDenylist.js";
import { viatorPhotoMeta } from "./viatorImageUrl.js";
import { WEEKEND_SURFACE, longDates, suggestedWeekend, weekendPhotoUsesLane } from "./weekendItineraries.js";

const SERIES_COLUMNS = "slug,event_series_id,start_date,end_date,event_status,ticket_status,state";

/** Next edition slug per series still running on `today`. Throws on a failed read. */
export async function readNextEditionSlugs(seriesIds, today, { db } = {}) {
  const ids = [...new Set((seriesIds || []).map(String).filter(Boolean))];
  if (!ids.length || isSsgBuild()) return new Map();
  const reader = db !== undefined ? db : supabase;
  if (!reader) throw new CuratedEventsUnavailableError("supabase-unavailable");
  const { data, error } = await reader.from("wf_events").select(SERIES_COLUMNS)
    .in("event_series_id", ids).in("event_status", [...DISPLAYABLE_STATUS])
    .or(`end_date.gte.${today},and(end_date.is.null,start_date.gte.${today})`)
    .order("start_date", { ascending: true }).limit(200)
    .abortSignal(AbortSignal.timeout(8000));
  if (error) throw new CuratedEventsUnavailableError("query-error", error);
  const out = new Map();
  for (const row of Array.isArray(data) ? data : []) {
    if (!row || !row.slug || out.has(row.event_series_id) || !eventStillOn(row)) continue;
    if (row.state && String(row.state).trim().toUpperCase() !== "FL") continue;
    out.set(row.event_series_id, row.slug);
  }
  return out;
}

/** Credit under the photo, never on it: the Google lane's own credit, else the venue. */
export function weekendPhotoCredit(row, image) {
  const c = eventPhotoCredit(row, image);
  if (c && c.label) return { label: String(c.label), href: c.href || null };
  const label = String(row && (row.venue || row.event_name) || "").trim();
  return label ? { label, href: null } : null;
}

/** The card model the page renders for one event row. */
export function weekendEventCard(row, { slug, today }) {
  if (!row || !row.slug || !eventStillOn(row)) return null;
  const image = eventVenueImageSrc(row) || "";
  const soldOut = String(row.ticket_status || "").toLowerCase() === "sold_out";
  const ticket = soldOut ? null : eventDetailTicketAction(row, { surface: WEEKEND_SURFACE, today });
  return {
    slug: row.slug,
    seriesId: row.event_series_id || null,
    name: row.short_title || row.event_name,
    fullName: row.event_name,
    href: `/florida-events/${encodeURIComponent(row.slug)}`,
    start: row.start_date,
    end: row.end_date || row.start_date,
    datesLong: longDates(row),
    venue: row.venue || "",
    city: row.city || "",
    hook: row.card_hook || "",
    image,
    credit: image && !weekendPhotoUsesLane(image) ? weekendPhotoCredit(row, image) : null,
    soldOut,
    free: row.is_free === true || String(row.ticket_status || "") === "free",
    priceFrom: Number(row.price_min) > 0 ? Number(row.price_min) : null,
    ticket: ticket && !ticketsUnavailable(row) ? { href: ticket.href, label: ticket.label, rel: ticket.rel || "sponsored nofollow noopener" } : null,
    tips: { parking_tip: row.parking_tip || "", insider_tip: row.insider_tip || "" },
    page: slug,
  };
}

/**
 * The event page's own photo ladder (app/florida-events/[slug]/page.js), so an
 * itinerary card never shows a blank box where the event page shows a photo:
 * the tagged detail gallery, then the event's photo set, then a servable
 * stored hero_image, then the venue's photo. Christmas rows are read through
 * christmasEventPageRow first, exactly as the event page reads them.
 */
export async function weekendEventPhoto(row, { loadDetail = loadEventDetailPhotos } = {}) {
  if (!row || !row.slug) return null;
  const e = christmasEventPageRow(row, row.slug) || row;
  const ok = (src) => !!src && !isUnservablePhotoSrc(src);
  let detail = [];
  try {
    detail = ((await loadDetail("/florida-events/" + row.slug, { name: e.event_name, placeId: e.place_id || "" })) || []).filter((p) => p && ok(p.src));
  } catch { detail = []; }
  if (detail[0]) {
    const label = String(detail[0].credit || "").replace(/^photos?\s*(?:by|from|:)\s*/i, "").trim();
    return { src: detail[0].src, credit: label ? { label, href: detail[0].creditHref || null } : null };
  }
  const shots = eventPhotos(e.event_id);
  if (shots && shots.hero && ok(shots.hero.src)) return { src: shots.hero.src, credit: null };
  if (ok(e.hero_image)) return { src: e.hero_image, credit: null };
  const venue = eventVenueImageSrc(e);
  return ok(venue) ? { src: venue, credit: null } : null;
}

/** Every event the itinerary names, keyed like the itinerary. */
export async function readWeekendEvents(it, today) {
  const slugs = await readNextEditionSlugs(Object.values(it.events), today);
  const entries = await Promise.all(Object.entries(it.events).map(async ([key, series]) => {
    const slug = slugs.get(series);
    if (!slug) return [key, null];
    const row = await fetchCuratedEventBySlug(slug);
    const card = row ? weekendEventCard(row, { slug: it.slug, today }) : null;
    if (card && !card.image) {
      const photo = await weekendEventPhoto(row);
      if (photo) { card.image = photo.src; card.credit = weekendPhotoUsesLane(photo.src) ? null : (photo.credit || weekendPhotoCredit(row, photo.src)); }
    }
    return [key, card];
  }));
  const events = {};
  for (const [k, v] of entries) if (v) events[k] = v;
  const rows = {};
  for (const [k, v] of Object.entries(events)) rows[k] = { start_date: v.start, end_date: v.end };
  return { events, weekend: suggestedWeekend(rows, it.anchor, today) };
}

// ---------- dinner ----------

const DINNER_SKIP_TYPES = new Set(["breakfast_restaurant", "brunch_restaurant", "dessert_restaurant", "acai_shop", "tea_house", "fast_food_restaurant", "meal_takeaway", "cafe", "coffee_shop", "bakery", "ice_cream_shop", "dessert_shop", "donut_shop", "juice_shop", "sandwich_shop", "food_court", "bar", "night_club", "liquor_store", "grocery_store", "supermarket", "convenience_store", "gas_station", "lodging", "hotel"]);
export const DINNER_MIN_RATING = 4.4;
export const DINNER_MIN_REVIEWS = 250;
export const DINNER_PICKS = 3;

/** Pure selection: real sit-down restaurants with a photo, best Wayfind Score first. */
export function selectDinnerPicks(places, anchor, max = DINNER_PICKS) {
  const radiusM = (Number(anchor && anchor.radiusMi) || 3) * 1609.344;
  const seen = new Set();
  const rows = [];
  for (const p of Array.isArray(places) ? places : []) {
    const id = String(p && p.id || "");
    const name = String(p && (p.displayName && p.displayName.text || p.name) || "").trim();
    const lat = Number(p && (p.location ? p.location.latitude : p.lat));
    const lng = Number(p && (p.location ? p.location.longitude : p.lng));
    if (!id || !name || seen.has(id) || !Number.isFinite(lat) || !Number.isFinite(lng)) continue;
    if (!isOperational(p)) continue;
    const types = (p.types || []).map((t) => String(t).toLowerCase());
    const primary = String(p.primaryType || "").toLowerCase();
    if (!types.includes("restaurant") && !primary.endsWith("restaurant")) continue;
    if (DINNER_SKIP_TYPES.has(primary)) continue;
    // Tagged as breakfast, coffee or dessert only (wf_inventory meal tags): not a dinner pick.
    const meals = Array.isArray(p.tags) ? p.tags.map((t) => String(t).toLowerCase()) : [];
    if (meals.length && !meals.includes("dinner") && meals.every((t) => t === "breakfast" || t === "quickbites" || t === "dessert")) continue;
    const rating = Number(p.rating) || 0;
    const reviews = Number(p.userRatingCount ?? p.reviews) || 0;
    if (rating < DINNER_MIN_RATING || reviews < DINNER_MIN_REVIEWS) continue;
    const hasPhoto = !!(p.photo_ref || p.photo_url || (Array.isArray(p.owned_photos) && p.owned_photos.length));
    if (!hasPhoto) continue;
    const dist = distMeters(anchor.lat, anchor.lng, lat, lng);
    if (!(dist <= radiusM)) continue;
    seen.add(id);
    rows.push({
      id, name, lat, lng, types: p.types || [], primaryType: p.primaryType || null,
      rating, reviews, wfScore: wayfindScore(rating, reviews),
      address: p.formattedAddress || "",
      ...(p.priceLevel != null ? { priceLevel: p.priceLevel } : {}),
      ...(p.photo_ref ? { photo_ref: p.photo_ref, photos: p.photos } : {}),
      ...(p.photo_url ? { photo_url: p.photo_url } : {}),
      ...(Array.isArray(p.owned_photos) ? { owned_photos: p.owned_photos } : {}),
      blurb: sourcedWhyById(id, name) || (p.editorialSummary && p.editorialSummary.text) || null,
      category: "food",
      distMi: dist / 1609.344,
      detailHref: `/p/${encodeURIComponent(id)}`,
    });
  }
  return rows
    .sort((a, b) => (b.wfScore ?? -1) - (a.wfScore ?? -1) || b.reviews - a.reviews || a.id.localeCompare(b.id))
    .slice(0, max);
}

// next/cache loads lazily so the pure selectors above stay importable by the
// plain-Node guard (scripts/test-weekend-itineraries.mjs).
let cachedInventory = null;
async function dinnerInventory(lat, lng, radiusM) {
  if (!cachedInventory) {
    const { unstable_cache } = await import("next/cache");
    cachedInventory = unstable_cache(
      async (a, b, r) => serveFromInventory("food", a, b, r, 80, "all", { primaryOnly: true, deadlineMs: 2500 }),
      ["weekend-dinner-inventory-v1"],
      { revalidate: 3600 },
    );
  }
  return cachedInventory(lat, lng, radiusM);
}

export async function readDinnerPicks(it) {
  const out = [];
  for (const anchor of it.dinner || []) {
    let places = [];
    try { places = await dinnerInventory(anchor.lat, anchor.lng, Math.round((anchor.radiusMi || 3) * 1609.344)); } catch { places = []; }
    const picks = selectDinnerPicks(places, anchor);
    if (picks.length) out.push({ label: anchor.label, places: picks });
  }
  return out;
}

// ---------- tours ----------

const TOUR_IMAGE_RX = /^https:\/\/media-cdn\.tripadvisor\.com\/media\/attractions-splice-spp-[0-9]+x[0-9]+\/[A-Za-z0-9/_.-]+\.jpg$/;

export function weekendTourCard(row, slug) {
  if (!row || !row.product_code || row.link_ok === false) return null;
  const code = String(row.product_code);
  if (isDeniedViatorSku(code)) return null;
  const price = Number(row.from_price);
  if (!(price > 0)) return null;
  const href = commerceHref({ provider: "viator", offerId: code, surface: WEEKEND_SURFACE, contentId: `wk-${slug}-${code}`, page: `wk-${slug}` });
  if (!href) return null;
  const image = TOUR_IMAGE_RX.test(String(row.image || "")) ? viatorPhotoMeta(row.image) : null;
  const minutes = Number(row.duration_min) || 0;
  return {
    code,
    title: String(row.title || "").trim().slice(0, 140),
    href,
    price: Math.round(price),
    rating: Number(row.rating) || null,
    reviews: Number(row.reviews) || 0,
    duration: minutes >= 60 ? `${Math.floor(minutes / 60)}h${minutes % 60 ? " " + (minutes % 60) + "m" : ""}` : minutes ? `${minutes}m` : "",
    image: image && image.src ? image.src : (image && image.url) || null,
  };
}

function anonEnv() {
  const url = String(process.env.NEXT_PUBLIC_SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const key = String(process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
  return /^https:\/\//.test(url) && key ? { url, key } : null;
}

export async function readWeekendTours(it, { fetchImpl = fetch } = {}) {
  const codes = (it.tours || []).map(String).filter((c) => /^[A-Za-z0-9]+$/.test(c));
  if (!codes.length || isSsgBuild()) return [];
  const env = anonEnv();
  if (!env) return [];
  const url = env.url + "/rest/v1/wf_experiences?select=product_code,title,from_price,rating,reviews,duration_min,image,link_ok"
    + "&provider=eq.viator&product_code=in.(" + encodeURIComponent(codes.map((c) => `"${c}"`).join(",")) + ")";
  try {
    const res = await fetchImpl(url, { headers: { apikey: env.key, Authorization: "Bearer " + env.key }, next: { revalidate: 3600 }, signal: AbortSignal.timeout(4000) });
    if (!res || !res.ok) return [];
    const rows = await res.json();
    const byCode = new Map((Array.isArray(rows) ? rows : []).map((r) => [String(r.product_code), r]));
    // Keep the editor's order (best first), not the database's.
    return codes.map((c) => weekendTourCard(byCode.get(c), it.slug)).filter(Boolean);
  } catch {
    return [];
  }
}
