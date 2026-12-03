import { gateShut, spendAllow } from "./spendGate";
// lib/placeDetails.js — SERVER-ONLY. Fetches Google Place Details (New) by id for
// the durable /places/[id] pages, cache-first through the shared Supabase cache
// (key "pd1|{id}", fresh 14d, ToS-capped stale 30d, stale-serve on a 429/error).
//
// Callers MUST allowlist-check via lib/placeIndex.getSkeleton FIRST — this function
// assumes the id is a real, indexed place and will call Google on a cache miss.
import { cget, cset, DAY } from "./serverCache";
import { placeDiscoveryRef } from "./discoveryRef";

const FRESH_MS = 30 * DAY;      // v6.09: 30 days = the Google ToS max for cached place content (cost fix)
const STALE_MAX_MS = 30 * DAY;  // ToS: never serve place content older than 30 days
// v8.7 — `photos` joined the mask so registry-hydrated creator rows can render
// the place's own photo (never the creator's video thumbnail — the same
// never-re-host rule as everywhere else). Cache key unchanged: an older cached
// row simply lacks photoRef until its 30-day refresh, which degrades to the
// card's placeholder, not to an error.
// COST GUARD (2026-08-25): editorialSummary REMOVED from this mask. It is an
// "Enterprise + Atmosphere" field, and its presence billed EVERY Place Details
// call at Google's top SKU (~$25/1k vs ~$20/1k Enterprise) - $1,198 of the
// August 1-25 bill (48,923 calls). The description it fed is display-optional
// (placeData.js has a meta fallback) and owned inventory keeps stored editorial.
// Do NOT re-add atmosphere-tier fields (editorialSummary, reviews, serves*)
// to this mask without an explicit owner spend decision.
const FIELDS = "id,displayName,formattedAddress,location,rating,userRatingCount,priceLevel,regularOpeningHours,utcOffsetMinutes,types,businessStatus,googleMapsUri,photos";
export const PLACE_DETAILS_FIELDS = FIELDS;
export const PLACE_DETAILS_CACHE_MS = FRESH_MS;
const PRICE = { PRICE_LEVEL_INEXPENSIVE: "$", PRICE_LEVEL_MODERATE: "$$", PRICE_LEVEL_EXPENSIVE: "$$$", PRICE_LEVEL_VERY_EXPENSIVE: "$$$$" };

// OUR derived coarse category from Google's noisy types. category may be null.
export function catFromTypes(types) {
  const t = ((types || []).join(" ") || "").toLowerCase();
  if (/lodging|hotel|motel|resort|guest_house|bed_and_breakfast/.test(t)) return "Hotels";
  if (/restaurant|cafe|coffee|bakery|meal_|food|ice_cream|deli/.test(t)) return "Food";
  if (/night_club|\bbar\b|pub|brewery|liquor/.test(t)) return "Nightlife";
  if (/store|shopping|mall|market|shop|boutique/.test(t)) return "Shopping";
  if (/tourist|museum|park|art_gallery|amusement|aquarium|zoo|stadium|landmark|historical|beach|marina|natural_feature/.test(t)) return "Activities";
  return null;
}

// Normalize a Place Details (New) response into the page's content shape, or null
// if it lacks the minimum (id + name).
export function normalizeDetails(p) {
  if (!p || !p.id) return null;
  const name = typeof p.displayName === "string" ? p.displayName : (p.displayName && p.displayName.text) || null;
  if (!name) return null;
  const loc = p.location || {};
  return {
    id: p.id,
    name,
    address: p.formattedAddress || null,
    lat: typeof loc.latitude === "number" ? loc.latitude : null,
    lng: typeof loc.longitude === "number" ? loc.longitude : null,
    rating: typeof p.rating === "number" ? p.rating : null,
    reviews: typeof p.userRatingCount === "number" ? p.userRatingCount : 0,
    price: PRICE[p.priceLevel] || null,
    category: catFromTypes(p.types),
    hours: p.regularOpeningHours && Array.isArray(p.regularOpeningHours.weekdayDescriptions) ? p.regularOpeningHours.weekdayDescriptions : [],
    oh: p.regularOpeningHours && typeof p.regularOpeningHours === "object"
      ? {
          ...(Array.isArray(p.regularOpeningHours.periods) && p.regularOpeningHours.periods.length ? { periods: p.regularOpeningHours.periods } : {}),
          weekdayDescriptions: Array.isArray(p.regularOpeningHours.weekdayDescriptions) ? p.regularOpeningHours.weekdayDescriptions : [],
        }
      : null,
    utcOffset: typeof p.utcOffsetMinutes === "number" ? p.utcOffsetMinutes : null,
    description: (p.editorialSummary && p.editorialSummary.text) || null,
    mapsUri: p.googleMapsUri || null,
    types: Array.isArray(p.types) ? p.types : [],
    businessStatus: p.businessStatus || null,
    // COMPLIANCE (2026-10-08): Google forbids caching a photo name, so the
    // cached row never carries one. Only "Google reported >=1 photo" survives,
    // as the place-only pseudo-ref (/api/photo resolves it by place ID alone).
    // The key stays present (null when no photo) so the "photoRef" in v shape
    // check in getPlaceDetails/peekPlaceDetails keeps working.
    photoRef: Array.isArray(p.photos) && p.photos.length && p.id ? placeDiscoveryRef(p.id) : null,
  };
}

// Rows cached before 2026-10-08 still carry a real Google photo name. Never hand
// one to a caller: collapse it to the place-only pseudo-ref on every read.
function scrubRow(v) {
  if (v && typeof v.photoRef === "string" && !v.photoRef.endsWith("/photos/wfplacediscovery")) v.photoRef = v.id ? placeDiscoveryRef(v.id) : null;
  return v;
}

// Cache-only Place Details. NEVER calls Google. Used by loadPlace so an Atlas
// card can render from copy we already hold when the pd1| cache is cold.
export async function peekPlaceDetails(id) {
  if (!id) return null;
  const k = "pd1|" + id;
  const fresh = await cget(k);
  if (fresh && fresh.v && ("photoRef" in fresh.v)) return scrubRow(fresh.v);
  const st = await cget(k, { staleMs: STALE_MAX_MS });
  return scrubRow((st && st.v) || (fresh && fresh.v) || null);
}

// Cache-first Place Details. Returns the normalized object or null (never throws).
export async function getPlaceDetails(id) {
  return (await getPlaceDetailsDated(id)).details;
}

// Same read, plus WHEN Google actually returned this content (`fetchedAt`):
// a live fetch in this call is dated now (`live: true`); a cached copy is
// dated by its RECORDED write time (now - ageMs, only when the cache row has
// wrote_at; a legacy row's write time is only approximated, so it is undated:
// `fetchedAt: null`). A writer that dates owned content
// (app/api/cron/inventory-refresh via lib/inventoryRefreshPatch.js) uses
// fetchedAt verbatim, so a cached copy is never dated "now" and can never
// extend a Google timestamp (lib/coordProvenance.js). No extra provider call.
// opts.grant (owner-approved paid reads only, e.g. lib/placeNameIngest.js
// OWNER_PAID_RATINGS): replaces the details_enterprise site grant with another
// ledger grant. Same URL, field mask, cache key and fallbacks; a cache hit still
// returns before any grant is asked for.
export async function getPlaceDetailsDated(id, opts = {}) {
  const cached = (details, c = null) => ({
    details: details || null, live: false,
    fetchedAt: details && c && c.wroteKnown === true && Number.isFinite(c.ageMs) && c.ageMs >= 0 ? new Date(Date.now() - c.ageMs).toISOString() : null,
  });
  if (!id) return cached(null);
  const k = "pd1|" + id;
  const fresh = await cget(k);
  // v8.10 — SHAPE MIGRATION, not a key bump. Rows cached before `photos`
  // joined the field mask have no `photoRef` key at all, and the creator
  // cards they hydrate rendered a letter monogram instead of the place's own
  // photo (owner screenshot, Fortu). A key bump would invalidate EVERY cached
  // place sitewide at once (a Google cost spike); treating only the old shape
  // as a miss refetches each place once, on demand, and the fallthrough still
  // serves the stale row if Google is unavailable — photos degrade, never the
  // card.
  if (fresh && fresh.v && ("photoRef" in fresh.v)) return cached(scrubRow(fresh.v), fresh);
  const serveStale = async () => { const st = await cget(k, { staleMs: STALE_MAX_MS }); return cached(st ? scrubRow(st.v) : null, st); };
  // COST GUARD: gate shut -> serve any cached row (or the fresh-but-old-shape
  // row), never pay Google. Old-shape rows degrade to monogram art, not errors.
  // shut: never pay. free: pay only on a monthly details_enterprise ledger grant.
  const key = process.env.GOOGLE_MAPS_SERVER_KEY;
  if (!key) { const st = await serveStale(); return st.details ? st : cached(scrubRow(fresh && fresh.v), fresh); }
  const grant = typeof opts.grant === "function" ? opts.grant : () => spendAllow("details_enterprise");
  if (gateShut() || !(await grant())) { const st = await serveStale(); return st.details ? st : cached(scrubRow(fresh && fresh.v), fresh); }
  try {
    const r = await fetch(`https://places.googleapis.com/v1/places/${encodeURIComponent(id)}`, {
      headers: { "X-Goog-Api-Key": key, "X-Goog-FieldMask": FIELDS },
    });
    if (!r.ok) return await serveStale(); // 429/404/error -> last cached content, if any
    const raw = await r.json();
    const norm = normalizeDetails(raw);
    if (norm) { const fetchedAt = new Date().toISOString(); await cset(k, norm, FRESH_MS); return { details: norm, live: true, fetchedAt }; }
    return await serveStale();
  } catch { return await serveStale(); }
}
