// lib/dealsData.js — SERVER-side reader for the wf_deals coupon/deal feed, read
// through the service role (matching lib/experiencesServe.js). The /api/deals
// route calls serveDeals(); the client rail fetches that route (same shape as
// the sibling Viator rail → /api/experiences). Reading server-side sidesteps the
// P0 anon-RLS lockdown and keeps the query same-origin.
//
// wf_deals_ranked already applies the per-provider quality gate (>= min_quality_10)
// and orders best-first; the 3h link guardian (wf_verify_affiliate_links) has
// already dropped any dead link. So the rows are safe to render verbatim.
import { sbEnv } from "./serverCache.js";
import { commerceHref } from "./commerce.js";

export const SUBCAT_LABEL = {
  theme_parks: "Theme-park tickets",
  theme_park_hotels: "Theme-park hotels & packages",
  seasonal_events: "Seasonal events",
  car_rental: "Car rentals",
  movies: "Movie tickets",
  ski: "Ski & lift tickets",
};
const SUBCAT_ORDER = ["theme_parks", "theme_park_hotels", "seasonal_events", "car_rental", "movies", "ski"];

function shape(row, providers) {
  const pv = providers[row.provider] || {};
  return {
    id: row.id,
    provider: row.provider,
    providerLabel: pv.label || row.provider,
    title: row.title,
    subtitle: row.subtitle || "",
    subcategory: row.subcategory,
    image: row.image_url || null,
    photoRef: row.photo_ref || null, // Google photo ref (from base wf_deals) → /api/photo
    gradient: row.gradient || null,
    discount: row.discount_text || "",
    badge: row.badge || null,
    // OUR redirect path, never the partner URL. Emitting the CJ deep link here put
    // a live anrdoezrs.net href in crawlable DOM, and a crawler following it is a
    // billable CJ click — ~144/day against ~50 human visitors, 0% conversion.
    // The tracked link still exists; it now only leaves the SERVER, at click time.
    href: commerceHref({ provider: "undercover_tourist", offerId: row.id, surface: "deal_rail", contentId: row.id }),
    quality10: row.quality10 != null ? Number(row.quality10) : null,
    // v8.29.4 — THE VENUE'S OWN SCORE, when we have it (owner, 2026-08-20:
    // "these places still don't have the wayfind score"). A Viator card in
    // this rail carries rating/reviews and shows the Wayfind chip; the
    // Undercover Tourist cards next to it carried neither, so LEGOLAND and
    // Busch Gardens rendered with an empty metadata row — the two biggest
    // attractions in the state, looking less trustworthy than a kayak tour.
    // Stamped by mergeVenueScores() below from wf_inventory, via the deal's
    // own maps_to. Null when we cannot confirm the venue; never invented.
    rating: row.venue_rating != null ? Number(row.venue_rating) : null,
    reviews: row.venue_reviews != null ? Number(row.venue_reviews) : null,
    scope: dealScopeOf(row),
    // True straight-line miles ONLY when maps_to resolves to verified
    // attraction-level coordinates (never a city-center key like "orlando").
    distMi: row._coordVerified === true && Number.isFinite(row._distMi) ? row._distMi : null,
    coordVerified: row._coordVerified === true,
  };
}

// Pure: shape + group rows into subcategory rails in the fixed priority order.
// Exported so the guard can lock the grouping without any I/O.
export function buildRails(data, providers) {
  const groups = new Map();
  for (const row of Array.isArray(data) ? data : []) {
    const key = row.subcategory || "other";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(shape(row, providers || {}));
  }
  return [...groups.keys()]
    .sort((a, b) => (SUBCAT_ORDER.indexOf(a) + 1 || 99) - (SUBCAT_ORDER.indexOf(b) + 1 || 99))
    .map((subcategory) => ({ subcategory, label: SUBCAT_LABEL[subcategory] || subcategory, items: groups.get(subcategory) }));
}

async function providerMap(s, h) {
  const m = {};
  try {
    const r = await fetch(`${s.url}/rest/v1/wf_affiliate_providers?select=provider,display_name,disclosure`, { headers: h, cache: "no-store" });
    if (r.ok) for (const p of await r.json()) m[p.provider] = { label: p.display_name || p.provider, disclosure: p.disclosure || "" };
  } catch { /* chip falls back to the raw provider key */ }
  return m;
}

// Pull photo_ref from the base wf_deals table for the given ranked rows and
// stamp it onto each (the ranked view omits the column). Best-effort; on any
// error the rows keep whatever image_url/gradient they had.
async function mergePhotoRefs(s, h, rows) {
  const ids = rows.map((r) => r.id).filter((x) => x != null);
  if (!ids.length) return;
  try {
    const u = `${s.url}/rest/v1/wf_deals?id=in.(${ids.join(",")})&select=id,photo_ref`;
    const r = await fetch(u, { headers: h, cache: "no-store" });
    if (!r.ok) return;
    const byId = new Map();
    for (const row of await r.json()) if (row.photo_ref) byId.set(row.id, row.photo_ref);
    for (const row of rows) if (byId.has(row.id)) row.photo_ref = byId.get(row.id);
  } catch { /* keep existing images */ }
}

// v8.29.4 — a deal's venue score, resolved from the one place it can honestly
// come from: wf_inventory, the same table every place card on this site reads.
// wf_deals.maps_to already names the attraction ("busch gardens tampa bay");
// nothing else in the deal row does.
//
// THE MATCH IS CONSERVATIVE ON PURPOSE. ilike on the stem returns near-misses
// — "legoland florida" also surfaces LEGOLAND Discovery Center Arizona, and
// "busch gardens tampa bay" also surfaces its Howl-O-Scream event and a Red
// Roof Inn named after it. A row is only accepted when the venue name contains
// EVERY word of maps_to; an exact name match wins outright, otherwise the most-
// reviewed survivor does. No confirmed row → no score, and the card says
// "Bookable" instead of borrowing a number that is not about it.
async function mergeVenueScores(s, h, rows) {
  const stems = [...new Set(rows.map((r) => String(r.maps_to || "").trim().toLowerCase()).filter((v) => v.length >= 4))];
  if (!stems.length) return;
  const byStem = new Map();
  await Promise.all(stems.map(async (stem) => {
    try {
      const u = `${s.url}/rest/v1/wf_inventory?select=name,signals&status=eq.OPERATIONAL&name=ilike.${encodeURIComponent("%" + stem + "%")}&limit=8`;
      const r = await fetch(u, { headers: h, cache: "no-store" });
      if (!r.ok) return;
      const words = stem.split(/\s+/).filter(Boolean);
      let best = null;
      for (const row of await r.json()) {
        const name = String(row.name || "").toLowerCase();
        if (!words.every((w) => name.includes(w))) continue;
        const rating = Number(row.signals && row.signals.rating);
        const reviews = Number(row.signals && row.signals.reviews);
        if (!(rating > 0 && reviews >= 15)) continue;
        const exact = name === stem;
        if (!best || (exact && !best.exact) || (exact === best.exact && reviews > best.reviews)) best = { rating, reviews, exact };
      }
      if (best) byStem.set(stem, best);
    } catch { /* a deal with no confirmable venue simply keeps no score */ }
  }));
  for (const row of rows) {
    const hit = byStem.get(String(row.maps_to || "").trim().toLowerCase());
    if (hit) { row.venue_rating = hit.rating; row.venue_reviews = hit.reviews; }
  }
}

// Ranked deals for a category, grouped by subcategory. Returns
// { dark, rails: [{ subcategory, label, items:[deal…] }] }. Fail-soft (never throws).
// Where each deal's attraction actually IS, keyed by maps_to. Deals have no
// coords of their own, so this pins them geographically. A user far from all of
// these (e.g. Greenville SC → ~350mi from Orlando) must NOT be shown Orlando
// theme-park hotels/tickets — the rail geo-gates and hides when nothing's local.
export const DEAL_COORDS = {
  "walt disney world": { lat: 28.385, lng: -81.564 },
  "magic kingdom": { lat: 28.385, lng: -81.564 },
  "universal orlando": { lat: 28.475, lng: -81.466 },
  "seaworld orlando": { lat: 28.411, lng: -81.464 },
  "discovery cove": { lat: 28.393, lng: -81.465 },
  "gatorland": { lat: 28.353, lng: -81.400 },
  "kennedy space center": { lat: 28.573, lng: -80.649 },
  "legoland florida": { lat: 27.990, lng: -81.689 },
  "peppa pig": { lat: 27.998, lng: -81.690 },
  "busch gardens tampa bay": { lat: 28.037, lng: -82.419 },
  "orlando": { lat: 28.538, lng: -81.379 },
  "disneyland": { lat: 33.812, lng: -117.919 },
};
// Keys in DEAL_COORDS that represent a city center rather than one specific
// attraction. They may still gate regional eligibility (<= 60 mi), but must
// never claim a verified attraction distance badge.
export const CITY_CENTER_DEAL_KEYS = new Set(["orlando"]);
// v6.94 (owner: "we are offering expensive orlando trips that are not even
// nearby... this is the type of common sense i am asking [for]" — a Parrish
// user, ~91mi from Orlando, was shown Walt Disney World / Universal /
// Gatorland tickets under the header "Bookable highlights NEAR Parrish").
// 150mi technically excluded Anaheim/ski (the guard's own fixtures), so it
// was never "no gate" — it was just loose enough that a claim as strong as
// "NEAR {city}" (the literal copy in both IntentPartnerPick.js and home.js's
// unified rail) stopped being true a long time before 150mi did. Tightened
// to match the mi=60 radius the SAME rail's Viator query already uses
// (UnifiedBrowseCommerceRail, app/home.js) — one rail, one honest "near"
// radius, not two different ones depending on which provider answered.
const DEAL_RADIUS_MI = 60; // must match "near {city}" honestly — see UnifiedBrowseCommerceRail's mi=60 Viator search in app/home.js
function milesBetween(a, bLat, bLng) {
  const toR = (d) => (d * Math.PI) / 180, R = 3958.7554;
  const dLat = toR(bLat - a.lat), dLng = toR(bLng - a.lng);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toR(a.lat)) * Math.cos(toR(bLat)) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.asin(Math.sqrt(s));
}
/**
 * Is this deal tied to a place, or sold nationwide with no venue?
 *
 * FAIL-SAFE BY CONSTRUCTION: only the literal string 'national' earns the
 * everywhere treatment. Anything else — 'local', a typo, a column the view
 * forgot to select, a row written before the column existed — is treated as
 * LOCAL, and a local deal has to prove it is near you. The unsafe direction
 * requires an explicit, spelled-out claim.
 */
export function dealScopeOf(row) {
  return row && row.scope === "national" ? "national" : "local";
}

/**
 * Keep only deals a user at (lat,lng) could actually use.
 *
 *   national          → always kept. No venue, usable anywhere.
 *   local + coords    → kept only within DEAL_RADIUS_MI.
 *   local + NO coords → DROPPED.
 *
 * THE LAST LINE REVERSES WHAT THIS FUNCTION USED TO DO. It used to `return true`
 * for a deal whose maps_to had no DEAL_COORDS entry, reasoning that we "can't
 * prove it's far". But that lookup is an EXACT match on a free-text column, so
 * any new row, any typo, any renamed attraction silently loses its coordinates —
 * and the old rule promoted exactly those rows to "everywhere". A placeless ski
 * deal rendering in Florida was not an unlucky edge case; it was this branch
 * working as written.
 *
 * "Can't prove it's far" is the wrong test. The claim the rail makes is that a
 * deal is NEAR YOU, so the burden is to prove NEAR, and missing evidence must
 * fail closed. `scope` exists so a deal that is legitimately everywhere says so
 * explicitly, instead of arriving here as a null and being guessed at.
 *
 * NO USER LOCATION → NATIONAL ONLY. This used to return every row, which is the
 * same fail-open one level up: with no idea where the user is, every local deal
 * is an unproven proximity claim. National deals are true regardless, so they
 * are what remains.
 */
export function geoFilterDeals(rows, lat, lng) {
  const noGeo = !Number.isFinite(lat) || !Number.isFinite(lng);
  return (rows || []).filter((row) => {
    if (dealScopeOf(row) === "national") return true;
    if (noGeo) return false;
    const c = DEAL_COORDS[row.maps_to];
    if (!c) return false;
    return milesBetween(c, lat, lng) <= DEAL_RADIUS_MI;
  });
}

/**
 * National deals rank below every local one, always. Stable within each group,
 * so the ranked view's quality order survives inside the local block.
 *
 * Deliberately NOT a quality comparison: a national deal has no quality10 at all
 * (no place to score), so ordering the two together by score would put every
 * national deal first or last by accident of NULL handling rather than by intent.
 */
export function orderDealsByScope(rows) {
  const local = [], national = [];
  for (const row of Array.isArray(rows) ? rows : []) {
    (dealScopeOf(row) === "national" ? national : local).push(row);
  }
  return [...local, ...national];
}

export function dealCoordInfo(row, lat, lng) {
  if (!row || dealScopeOf(row) === "national") return { distMi: null, coordVerified: false };
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return { distMi: null, coordVerified: false };
  const key = row.maps_to;
  const c = DEAL_COORDS[key];
  if (!c || CITY_CENTER_DEAL_KEYS.has(key)) return { distMi: null, coordVerified: false };
  const distMi = milesBetween(c, lat, lng);
  return Number.isFinite(distMi) ? { distMi, coordVerified: true } : { distMi: null, coordVerified: false };
}

export function attachDealDistance(row, lat, lng) {
  const { distMi, coordVerified } = dealCoordInfo(row, lat, lng);
  return { ...row, _distMi: distMi, _coordVerified: coordVerified };
}

export async function serveDeals(category, lat, lng) {
  const s = sbEnv();
  if (!s) return { dark: true, rails: [] };
  const h = { apikey: s.key, Authorization: `Bearer ${s.key}` };
  const cat = String(category || "").replace(/[^a-z_]/gi, "");
  if (!cat) return { dark: false, rails: [] };
  try {
    const providers = await providerMap(s, h);
    const url = `${s.url}/rest/v1/wf_deals_ranked?category=eq.${cat}&order=quality10.desc.nullslast&select=*`;
    const r = await fetch(url, { headers: h, cache: "no-store" });
    if (!r.ok) return { dark: true, rails: [] };
    let data = await r.json();
    if (!Array.isArray(data)) return { dark: true, rails: [] };
    // GEO-GATE: never show a far-away region's deals (Orlando hotels in SC), and
    // never show an unplaceable local deal at all. Then locality outranks the
    // view's quality order: national inventory sits below every local deal.
    data = orderDealsByScope(geoFilterDeals(data, Number(lat), Number(lng)));
    data = data.map((row) => attachDealDistance(row, Number(lat), Number(lng)));
    // The ranked VIEW doesn't expose photo_ref (Google photo refs live on the
    // base wf_deals table). Fetch them for these ids and merge, so a card with no
    // image_url can still render its Google photo before falling back to gradient.
    await mergePhotoRefs(s, h, data);
    await mergeVenueScores(s, h, data);
    return { dark: false, rails: buildRails(data, providers) };
  } catch { return { dark: true, rails: [] }; }
}
