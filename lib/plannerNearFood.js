// lib/plannerNearFood.js — the food places actually near the visitor, read from Wayfind's own inventory.
//
// Why (owner 2026-12-01: "Something to eat near by that is quick bite" answered with an 18 mile seafood restaurant):
// text search cannot tell "quick" or "near" from "a good restaurant", so a close food ask also reads the owned food
// rows inside the near radius and lets the place data decide, the same way the 30-Minute Break rail and /quick-bite do
// (lib/railsData.js buildMorningIdentityPools, lib/quickService.js). The read is bounded in time; when it is slow or
// fails the answer still comes from search, so this can only add close places, never blank the reply.
import { fetchOwnedPool } from "./ownedPool.js";
import { isStrongQuickService } from "./quickService.js";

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
