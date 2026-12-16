// Client-safe market IDs only. Destinations and CJ tracking stay on the server.
// These exact Florida markets were verified on Vrbo on 2026-10-15.
const MARKETS = Object.freeze({
  orlando: "vrbo-orlando",
  tampa: "vrbo-tampa",
  sarasota: "vrbo-sarasota",
  "siesta key": "vrbo-siesta-key",
  miami: "vrbo-miami",
});

export function vrboMarketOfferId(city) {
  const parts = String(city || "").trim().toLowerCase().split(",").map((p) => p.trim());
  // Reject an explicitly conflicting region rather than sending a visitor to
  // a same-name Florida city. A bare city uses the site's Florida market.
  if (parts.slice(1).some((p) => !/^(?:fl|florida|us|usa|united states)(?:\s+\d{5}(?:-\d{4})?)?$/.test(p))) return null;
  return Object.hasOwn(MARKETS, parts[0]) ? MARKETS[parts[0]] : null;
}

// 2026-12-16 (owner, "let's add our VRBOs"): the event and city "stay nearby"
// blocks offer whole homes beside hotels. Only the five markets above are
// verified Vrbo destinations, so a page is matched to the NEAREST of them and
// only when its point is close enough that the market honestly covers it.
// Points are each market's town center.
const MARKET_POINTS = Object.freeze([
  Object.freeze({ key: "orlando", label: "Orlando", lat: 28.5384, lng: -81.3789 }),
  Object.freeze({ key: "tampa", label: "Tampa", lat: 27.9506, lng: -82.4572 }),
  Object.freeze({ key: "sarasota", label: "Sarasota", lat: 27.3364, lng: -82.5307 }),
  Object.freeze({ key: "siesta key", label: "Siesta Key", lat: 27.2678, lng: -82.5459 }),
  Object.freeze({ key: "miami", label: "Miami", lat: 25.7617, lng: -80.1918 }),
]);
export const VRBO_MARKET_RADIUS_MILES = 30;

function milesBetween(aLat, aLng, bLat, bLng) {
  const R = 3958.8;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/**
 * The verified Vrbo market that covers a point, or null when none is within
 * VRBO_MARKET_RADIUS_MILES. Siesta Key wins only for points on the key itself
 * (within 4 miles); the rest of the area uses the wider Sarasota market.
 * @returns {{ offerId: string, label: string, miles: number } | null}
 */
export function nearestVrboMarket(lat, lng, maxMiles = VRBO_MARKET_RADIUS_MILES) {
  const la = Number(lat), ln = Number(lng);
  if (!Number.isFinite(la) || !Number.isFinite(ln) || Math.abs(la) > 90 || Math.abs(ln) > 180 || (la === 0 && ln === 0)) return null;
  let best = null;
  for (const m of MARKET_POINTS) {
    const miles = milesBetween(la, ln, m.lat, m.lng);
    if (m.key === "siesta key" && miles > 4) continue;
    if (!best || miles < best.miles) best = { offerId: MARKETS[m.key], label: m.label, miles };
  }
  return best && best.miles <= maxMiles ? best : null;
}

/** The market label for a client-safe offer id ("vrbo-tampa" -> "Tampa"). */
export function vrboMarketLabel(offerId) {
  const hit = MARKET_POINTS.find((m) => MARKETS[m.key] === offerId);
  return hit ? hit.label : null;
}
