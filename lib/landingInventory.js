// lib/landingInventory.js — landing lists read OWNED inventory first.
//
// Home chips after #955 are library-first. Landings were not: rankedFor()
// called Google Places searchText during SSR/SSG. That is (1) spend the owner
// forbade, (2) why Siesta /things-to-do ranked watersports and "Public Beach
// Access 5" instead of Ringling/Selby, (3) why 1200+ static pages hung on
// Vercel preview until SIGTERM.
//
// Identity-before-rank. If inventory returns rows, rankedFor must not call
// searchText. During `next build` / SSG, Places is never called — missing
// inventory env renders the editorial shell with an empty list.
//
// Ranking is never for sale. No affiliate, payout, or partner field here.
// This module is server-only. Do not import it from app/home.js.

import { fetchDeadline, DB_DEADLINE_MS } from "./fetchDeadline.js";
import { isPlaceOwnedPhotoUrl, ownedSignalPhotos, photoRefOwnedByPlace } from "./placePhoto.js";
import { isNightlifeVenue, railFloorFor } from "./nightlifeRail.js";
import { withoutDeniedPhotos } from "./photoDenylist.js";

export const LANDING_INV_SPEC = {
  "things-to-do": { cat: "attractions", sub: "all" },
  restaurants: { cat: "food", sub: "all" },
  beaches: { cat: "beach", sub: "beaches" },
  nightlife: { cat: "nightlife", sub: "all" },
};

/** True only while `next build` is prerendering. ISR / runtime is false. */
export function isSsgBuild() {
  return process.env.NEXT_PHASE === "phase-production-build";
}

export function landingInvSpec(catSlug) {
  return LANDING_INV_SPEC[catSlug] || null;
}

/**
 * Places searchText / Place Details / photos are forbidden when inventory
 * already answered, or when we are prerendering. EXECUTE this — do not grep
 * rankedFor for the URL.
 */
export function placesCallsForbidden({ inventoryCount, build } = {}) {
  if (build === true || isSsgBuild()) return true;
  return Number(inventoryCount) > 0;
}

function landingName(p) {
  if (!p) return "";
  if (typeof p.name === "string") return p.name;
  if (p.displayName && typeof p.displayName.text === "string") return p.displayName.text;
  return "";
}

/** Google-shaped inventory row → the shape rankedFor already ranks. */
export function invPlaceToLanding(place) {
  if (!place) return null;
  // Reviewed wrong or stand in photos never reach a landing card (lib/photoDenylist.js).
  const p = withoutDeniedPhotos(place);
  const name = landingName(p);
  const id = p.id || p.place_id || null;
  if (!id || !name) return null;
  const lat = (p.location && p.location.latitude) != null ? p.location.latitude : p.lat;
  const lng = (p.location && p.location.longitude) != null ? p.location.longitude : p.lng;
  const rawRef = p.photoRef || p.photo_ref
    || (Array.isArray(p.photos) && p.photos[0] && (p.photos[0].name || p.photos[0].ref))
    || null;
  const photoRef = photoRefOwnedByPlace(rawRef, id) ? rawRef : null;
  const signals = (p.signals && typeof p.signals === "object") ? p.signals : {};
  const rawUrl = p.photo_url || p.photoUrl || signals.photo_url || signals.photoUrl || null;
  const photo_url = isPlaceOwnedPhotoUrl(rawUrl) ? String(rawUrl) : null;
  const photos = ownedSignalPhotos(p);
  const gallery = Array.isArray(p.photo_gallery) ? p.photo_gallery
    : (Array.isArray(signals.photo_gallery) ? signals.photo_gallery : null);
  return {
    id,
    name,
    rating: p.rating != null ? p.rating : null,
    reviews: p.userRatingCount != null ? p.userRatingCount : (p.reviews || 0),
    address: p.formattedAddress || p.address || "",
    types: Array.isArray(p.types) ? p.types : (p.google_types || []),
    status: p.businessStatus || p.status || null,
    lat,
    lng,
    priceLevel: p.priceLevel || null,
    // Owned library photo only. Never request Places photos to "enrich"
    // an inventory row. A neighbor's photo_ref / a Pexels URL is stripped.
    photoRef,
    photo_url,
    ...(photos.length ? { photos } : {}),
    ...(gallery && gallery.length ? { photo_gallery: gallery } : {}),
    primaryType: p.primaryType || p.primary_type || null,
    cuisines: Array.isArray(p.cuisines) ? p.cuisines.filter(Boolean) : [],
    category: p.category || null,
    // The record's own town (Census place / verified mailing city), read by
    // lib/landingTown.js so a city page lists its own town first.
    locality: typeof p.locality === "string" && p.locality.trim() ? p.locality.trim() : null,
    postalCity: (typeof p.postalCity === "string" && p.postalCity.trim()) ? p.postalCity.trim() : ((typeof p.postal_city === "string" && p.postal_city.trim()) ? p.postal_city.trim() : null),
    _wfInventory: true,
  };
}

/**
 * Category identity for a landing list. Beaches are sit-on-sand.
 * A watersports operator is not a beach. Things-to-do is attractions.
 */
export function landingIdentityOk(catSlug, p, identityFn) {
  if (!p || !identityFn) return false;
  const shaped = {
    name: landingName(p),
    types: p.types || p.google_types || [],
    primaryType: p.primaryType || p.primary_type || null,
    primary_type: p.primary_type || p.primaryType || null,
    category: p.category || null,
  };
  if (catSlug === "beaches") return !!identityFn("beach", "beaches", shaped);
  if (catSlug === "things-to-do") return !!identityFn("attractions", "all", shaped);
  if (catSlug === "restaurants") return !!identityFn("food", "all", shaped);
  if (catSlug === "nightlife") return !!identityFn("nightlife", "all", shaped);
  return false;
}

/**
 * Nightlife inventory uses the rail's venue identity and attention floor.
 * Keep this as eligibility only: landing.js still owns score selection,
 * governed-score stamping, and final ordering.
 */
export function nightlifeLandingEligible(rows) {
  const pool = Array.isArray(rows) ? rows.filter(Boolean) : [];
  const floor = railFloorFor(pool);
  return pool.filter((p) => {
    const reviews = p.reviews != null ? p.reviews : (p.userRatingCount || 0);
    const status = p.status || p.businessStatus || null;
    return !!p.rating
      && reviews >= floor
      && (!status || status === "OPERATIONAL")
      && isNightlifeVenue(p);
  });
}

/**
 * Fetch owned inventory for one landing city+category.
 * Returns [] when unconfigured, on error, or when the override supplies none.
 * opts.failLoud (evergreen landing pages): a CONFIGURED read that errors
 * throws instead of returning [] — those pages 404 below 8 places, and a
 * transient Supabase error must not look like an empty market (ISR keeps the
 * last good page when a regen throws). Unconfigured still returns [].
 * Never calls places.googleapis.
 */
export async function fetchLandingInventory(catSlug, city, opts) {
  if (opts && Array.isArray(opts.inventoryRows)) {
    return opts.inventoryRows.map(invPlaceToLanding).filter(Boolean);
  }
  const spec = landingInvSpec(catSlug);
  if (!spec || !city || !isFinite(city.lat) || !isFinite(city.lng)) return [];
  const serve = (opts && typeof opts.serveFromInventory === "function")
    ? opts.serveFromInventory
    : (await import("./inventoryServe.js")).serveFromInventory;
  const n = Math.max(24, Number(opts && opts.limit) || 80);
  // WO8 (2026-09-02) — threaded straight through to serveFromInventory, which
  // is the only place either option actually does anything. A caller that
  // does not set them (every landing page: rankedFor(catSlug, citySlug) with
  // no opts) gets byte-for-byte the prior behavior.
  const failLoud = !!(opts && opts.failLoud);
  if (failLoud && !(opts && typeof opts.serveFromInventory === "function")) {
    const { sbEnv } = await import("./serverCache.js");
    if (!sbEnv()) return []; // unconfigured (e.g. CI without keys): nothing to read, not a read failure
  }
  const serveOpts = {
    skipEditorial: !!(opts && opts.skipEditorial),
    readCache: opts && opts.readCache,
    // Match the landing route's own revalidate. Default inventory reads stay
    // no-store for live API callers; only this landing path opts into the
    // Next data cache so a repeat /restaurants/<city> read is not a fresh
    // exhaustive wf_inventory walk.
    fetchInit: { next: { revalidate: 86400 } },
    ...(failLoud ? { failLoud: true } : {}),
  };
  const tryAt = async (radiusM) => {
    try {
      const rows = await serve(spec.cat, city.lat, city.lng, radiusM, n, spec.sub, serveOpts);
      return Array.isArray(rows) ? rows.map(invPlaceToLanding).filter(Boolean) : [];
    } catch (e) {
      if (failLoud) throw e;
      return [];
    }
  };
  const tight = await tryAt(27359);
  if (tight.length >= 8) return tight;
  const wide = await tryAt(48280);
  if (!wide.length) return tight;
  const seen = new Set(tight.map((p) => p.id));
  return [...tight, ...wide.filter((p) => !seen.has(p.id))];
}

/**
 * Shared fetch wrapper for guide SSG lookups. A hang is not an exception —
 * fetchDeadline turns it into one the caller already catches.
 */
export function guideFetch(input, init, ms) {
  return fetchDeadline(input, init, ms == null ? DB_DEADLINE_MS : ms);
}
