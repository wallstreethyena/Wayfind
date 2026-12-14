import { isOperational } from "./businessStatus.js";
import { isNotPublicPlace } from "./notPublicPlaces.js";

// The sole maps-only resort lists 246 Ortiz Blvd, Sarasota. Property
// verification instead resolved 322 Ortiz Blvd, North Port with no exact
// match. Hold that destination until verified, without marking it closed.
const UNVERIFIED_DESTINATION = "wfh-community-miracle-resort-27052";

// A cached or re-anchored row may be in either inventory or detail shape.
// Check both signals independently so a stale OPERATIONAL cannot override
// an explicit closure. Missing hours or status alone never prove closure.
export function eligibleEventPlaces(rows) {
  if (!Array.isArray(rows)) return [];
  const blocked = new Set();
  const key = p => String(p.googlePlaceId || p.id || "").trim();
  for (const p of rows) {
    if (!p?.id) continue;
    if (key(p) === UNVERIFIED_DESTINATION || p.excluded === true || !isOperational(p.status) || !isOperational(p.businessStatus)
        || isNotPublicPlace(p.id) || isNotPublicPlace(key(p))) blocked.add(key(p));
  }
  // An owned hotel can use a wfh- ID while targeting the same underlying
  // property. A different location with the same name remains eligible.
  return rows.filter(p => p?.id && !blocked.has(key(p)));
}
