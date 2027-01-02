// lib/plannerNearFood.js — the food places actually near the visitor, read from Wayfind's own inventory.
//
// Why (owner 2026-12-01: "Something to eat near by that is quick bite" answered with an 18 mile seafood restaurant):
// text search cannot tell "quick" or "near" from "a good restaurant", so a close food ask also reads the owned food
// rows inside the near radius and lets the place data decide, the same way the 30-Minute Break rail and /quick-bite do
// (lib/railsData.js buildMorningIdentityPools, lib/quickService.js). The read is bounded in time; when it is slow or
// fails the answer still comes from search, so this can only add close places, never blank the reply.
import { OWNED_POOL_FIELDS, fetchOwnedPool, rowToOwnedPlace } from "./ownedPool.js";
import { isStrongQuickService } from "./quickService.js";
import { cravingHit } from "./plannerAsk.js";

const NEAR_FOOD_MI = 15;
const MIN_REVIEWS = 15;
const DEADLINE_MS = 3500;

/** The admit test for a close food ask. PURE. Quick asks keep only quick service by identity. */
export function nearFoodIdentity({ quick = false } = {}) {
  return (place) => {
    if (!place || Number(place.reviews || 0) < MIN_REVIEWS) return null;
    if (quick && !isStrongQuickService(place)) return null;
    return true;
  };
}

/** An owned row in the shape the planner's grounded pool reads (price as priceNum). PURE. */
export function nearFoodRow(place) {
  if (!place || !place.id) return null;
  return { ...place, priceNum: Number.isFinite(place.priceLevel) ? place.priceLevel : null, detailHref: `/p/${place.id}` };
}

/** Owned food rows within 15 miles of `area`, or [] on any failure or after 3.5 seconds. */
export async function nearFoodRows(area, { quick = false, fetchPool = fetchOwnedPool, deadlineMs = DEADLINE_MS } = {}) {
  if (!area || !Number.isFinite(area.lat) || !Number.isFinite(area.lng)) return [];
  let timer = null;
  try {
    const read = fetchPool(area.lat, area.lng, { categories: ["food"], radiusMi: NEAR_FOOD_MI, identity: nearFoodIdentity({ quick }) });
    const late = new Promise((resolve) => { timer = setTimeout(() => resolve(null), deadlineMs); });
    const pool = await Promise.race([read, late]);
    return (pool?.places || []).map(nearFoodRow).filter(Boolean);
  } catch {
    return [];
  } finally {
    if (timer) clearTimeout(timer);
  }
}

const CRAVING_MI = 50;
const MIN_CRAVING_REVIEWS = 15;

/**
 * The words the inventory is asked for, from a craving: its stored cuisine and its own terms. PURE.
 * Only letters, digits, spaces and hyphens leave here, so a visitor's word can never change what the query means.
 */
export function cravingWhere(craving) {
  const safe = (t) => String(t || "").toLowerCase().replace(/[^a-z0-9 -]+/g, "").trim();
  const wide = [...new Set([...(craving?.terms || []), ...String(craving?.q || "").split(" ")].map(safe))]
    .filter((t) => t.length > 2 && !/^(?:restaurant|restaurants|american|food|places?|spots?)$/.test(t) || (t === "american" && craving?.key === "american"));
  const key = safe(String(craving?.key || "").replace(/_/g, "-"));
  const terms = [...new Set([...wide, key.replace(/-/g, " ")])].filter((t) => t.length > 2).slice(0, 6);
  if (!terms.length) return "";
  const conds = terms.flatMap((t) => [
    `name.ilike.${encodeURIComponent(`"*${t}*"`)}`,
    `primary_type.ilike.${encodeURIComponent(`"*${t.replace(/[ -]/g, "_")}*"`)}`,
    `cuisines.cs.${encodeURIComponent(`{"${t.replace(/ /g, "-")}"}`)}`,
    ...(craving.understood && t === craving.terms?.[0] ? [`editorial.ilike.${encodeURIComponent(`"*${t}*"`)}`] : []),
  ]);
  return `or(${conds.join(",")})`;
}

/**
 * Every food place Wayfind holds within 50 miles that carries what they named: { rows, failed }. `failed` keeps a read
 * that broke or ran out of time apart from a true "there is none", which the host is allowed to say. Asked for by name,
 * never filtered out of "the closest restaurants": that is how 30 Brazilian kitchens were missed (live 2027-01-01).
 */
export async function cravingFoodRows(area, craving, { fetchPool = fetchOwnedPool, deadlineMs = DEADLINE_MS } = {}) {
  const onlyWhere = cravingWhere(craving);
  if (!onlyWhere || !area || !Number.isFinite(area.lat) || !Number.isFinite(area.lng)) return { rows: [], failed: false };
  let timer = null;
  try {
    const toRow = (place) => {
      const row = nearFoodRow(place);
      if (!row) return null;
      // Our own write up naming the dish is evidence the dish is there, so it rides along as a tag.
      const named = craving.exact && craving.exact.test(String(place.editorial || "").toLowerCase());
      return { ...row, tags: named ? [craving.terms[0]] : [] };
    };
    // The hours Wayfind already holds on the row, so a place it checked can say "Open now".
    const toPlace = (raw, origin, editorialOverride) => {
      const place = rowToOwnedPlace(raw, origin, editorialOverride);
      return place && { ...place, city: raw.locality || raw.postal_city || null, ownedHours: raw.signals?.owned_hours || null };
    };
    const read = fetchPool(area.lat, area.lng, {
      categories: ["food"], radiusMi: CRAVING_MI, onlyWhere, toPlace, fields: `${OWNED_POOL_FIELDS},locality,postal_city`,
      identity: (place) => Number(place.reviews || 0) >= MIN_CRAVING_REVIEWS && Boolean(cravingHit({ ...place, tags: [...(place.cuisines || []), ...(place.types || []), ...(toRow(place)?.tags || [])] }, craving)),
    });
    const late = new Promise((resolve) => { timer = setTimeout(() => resolve(null), deadlineMs); });
    const pool = await Promise.race([read, late]);
    if (!pool) return { rows: [], failed: true };
    return { rows: (pool.places || []).map(toRow).filter(Boolean), failed: false };
  } catch {
    return { rows: [], failed: true };
  } finally {
    if (timer) clearTimeout(timer);
  }
}
