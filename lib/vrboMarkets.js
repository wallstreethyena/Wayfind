// Client-safe market IDs only. Destinations and CJ tracking stay on the server.
// The first five Florida markets were verified on Vrbo on 2026-10-15.
const MARKETS = Object.freeze({
  orlando: "vrbo-orlando",
  tampa: "vrbo-tampa",
  sarasota: "vrbo-sarasota",
  "siesta key": "vrbo-siesta-key",
  miami: "vrbo-miami",
  // 2026-12-16 (owner, on a call: "Yeah, all of it. Yeah, 100%." to adding
  // Vrbo to more cities). Each market's Vrbo city page was read on 2026-12-16
  // (heading names the city, Florida breadcrumb, listings count shown) before
  // it was added; see lib/cjPartners.js CJ_PARTNER_OFFERS.
  "st. petersburg": "vrbo-st-petersburg",
  "st petersburg": "vrbo-st-petersburg",
  "saint petersburg": "vrbo-st-petersburg",
  "st. pete": "vrbo-st-petersburg",
  "st pete": "vrbo-st-petersburg",
  clearwater: "vrbo-clearwater-beach",
  "clearwater beach": "vrbo-clearwater-beach",
  "fort lauderdale": "vrbo-fort-lauderdale",
  "ft. lauderdale": "vrbo-fort-lauderdale",
  "ft lauderdale": "vrbo-fort-lauderdale",
  hollywood: "vrbo-hollywood",
  "miami beach": "vrbo-miami-beach",
  "boca raton": "vrbo-boca-raton",
  "west palm beach": "vrbo-west-palm-beach",
  naples: "vrbo-naples",
  "fort myers": "vrbo-fort-myers",
  "ft. myers": "vrbo-fort-myers",
  "ft myers": "vrbo-fort-myers",
  destin: "vrbo-destin",
  "panama city beach": "vrbo-panama-city-beach",
  "pensacola beach": "vrbo-pensacola-beach",
  kissimmee: "vrbo-kissimmee",
  "key west": "vrbo-key-west",
  "anna maria island": "vrbo-anna-maria-island",
  "longboat key": "vrbo-longboat-key",
  bradenton: "vrbo-bradenton",
  venice: "vrbo-venice",
  "daytona beach": "vrbo-daytona-beach",
  "st. augustine": "vrbo-st-augustine",
  "st augustine": "vrbo-st-augustine",
  "saint augustine": "vrbo-st-augustine",
  "cocoa beach": "vrbo-cocoa-beach",
  // 2026-12-22 (owner: "Is there an opportunity to add more?"): the covered
  // cities that still had no market, plus the big rental towns inside the
  // first batch's reach. Each page read on 2026-12-22 the same way.
  "jacksonville beach": "vrbo-jacksonville-beach",
  jacksonville: "vrbo-jacksonville-beach",
  lakeland: "vrbo-lakeland",
  ocala: "vrbo-ocala",
  gainesville: "vrbo-gainesville",
  tallahassee: "vrbo-tallahassee",
  "vero beach": "vrbo-vero-beach",
  "port st. lucie": "vrbo-port-st-lucie",
  "port st lucie": "vrbo-port-st-lucie",
  "port saint lucie": "vrbo-port-st-lucie",
  stuart: "vrbo-stuart",
  "cape coral": "vrbo-cape-coral",
  "the villages": "vrbo-the-villages",
  "spring hill": "vrbo-spring-hill",
  sebring: "vrbo-sebring",
  "charlotte county": "vrbo-charlotte-county",
  "port charlotte": "vrbo-charlotte-county",
  "punta gorda": "vrbo-charlotte-county",
  "st. pete beach": "vrbo-st-pete-beach",
  "st pete beach": "vrbo-st-pete-beach",
  "saint pete beach": "vrbo-st-pete-beach",
  "fort myers beach": "vrbo-fort-myers-beach",
  "ft. myers beach": "vrbo-fort-myers-beach",
  "ft myers beach": "vrbo-fort-myers-beach",
  davenport: "vrbo-davenport",
  "santa rosa beach": "vrbo-santa-rosa-beach",
});

export function vrboMarketOfferId(city) {
  const parts = String(city || "").trim().toLowerCase().split(",").map((p) => p.trim());
  // Reject an explicitly conflicting region rather than sending a visitor to
  // a same-name Florida city. A bare city uses the site's Florida market.
  if (parts.slice(1).some((p) => !/^(?:fl|florida|us|usa|united states)(?:\s+\d{5}(?:-\d{4})?)?$/.test(p))) return null;
  return Object.hasOwn(MARKETS, parts[0]) ? MARKETS[parts[0]] : null;
}

// 2026-12-16 (owner, "let's add our VRBOs"): the event and city "stay nearby"
// blocks offer whole homes beside hotels. Only the verified markets above are
// Vrbo destinations, so a page is matched to the NEAREST of them and only when
// its point is close enough that the market honestly covers it. Points are
// each market's town center. `max` is a tighter reach for an island or beach
// town, so a mainland point keeps its own city's market (Bradenton never
// becomes Anna Maria Island) and only points on or beside the island use it.
const MARKET_POINTS = Object.freeze([
  Object.freeze({ key: "orlando", label: "Orlando", lat: 28.5384, lng: -81.3789 }),
  Object.freeze({ key: "tampa", label: "Tampa", lat: 27.9506, lng: -82.4572 }),
  Object.freeze({ key: "sarasota", label: "Sarasota", lat: 27.3364, lng: -82.5307 }),
  Object.freeze({ key: "siesta key", label: "Siesta Key", lat: 27.2678, lng: -82.5459, max: 4 }),
  Object.freeze({ key: "miami", label: "Miami", lat: 25.7617, lng: -80.1918 }),
  Object.freeze({ key: "st. petersburg", label: "St. Petersburg", lat: 27.7676, lng: -82.6403 }),
  Object.freeze({ key: "clearwater beach", label: "Clearwater Beach", lat: 27.9775, lng: -82.8271, max: 12 }),
  Object.freeze({ key: "fort lauderdale", label: "Fort Lauderdale", lat: 26.1224, lng: -80.1373 }),
  Object.freeze({ key: "hollywood", label: "Hollywood", lat: 26.0112, lng: -80.1495, max: 8 }),
  Object.freeze({ key: "miami beach", label: "Miami Beach", lat: 25.7907, lng: -80.13, max: 5 }),
  Object.freeze({ key: "boca raton", label: "Boca Raton", lat: 26.3683, lng: -80.1289, max: 15 }),
  Object.freeze({ key: "west palm beach", label: "West Palm Beach", lat: 26.7153, lng: -80.0534 }),
  Object.freeze({ key: "naples", label: "Naples", lat: 26.142, lng: -81.7948 }),
  Object.freeze({ key: "fort myers", label: "Fort Myers", lat: 26.6406, lng: -81.8723 }),
  Object.freeze({ key: "destin", label: "Destin", lat: 30.3935, lng: -86.4958 }),
  Object.freeze({ key: "panama city beach", label: "Panama City Beach", lat: 30.1766, lng: -85.8055 }),
  Object.freeze({ key: "pensacola beach", label: "Pensacola Beach", lat: 30.3335, lng: -87.1428, max: 20 }),
  Object.freeze({ key: "kissimmee", label: "Kissimmee", lat: 28.292, lng: -81.4076, max: 20 }),
  Object.freeze({ key: "key west", label: "Key West", lat: 24.5551, lng: -81.78, max: 15 }),
  Object.freeze({ key: "anna maria island", label: "Anna Maria Island", lat: 27.5309, lng: -82.734, max: 5 }),
  Object.freeze({ key: "longboat key", label: "Longboat Key", lat: 27.4125, lng: -82.659, max: 4 }),
  Object.freeze({ key: "bradenton", label: "Bradenton", lat: 27.4989, lng: -82.5748, max: 15 }),
  Object.freeze({ key: "venice", label: "Venice", lat: 27.0998, lng: -82.4543, max: 15 }),
  Object.freeze({ key: "daytona beach", label: "Daytona Beach", lat: 29.2108, lng: -81.0228 }),
  Object.freeze({ key: "st. augustine", label: "St. Augustine", lat: 29.8948, lng: -81.3145 }),
  Object.freeze({ key: "cocoa beach", label: "Cocoa Beach", lat: 28.32, lng: -80.6076 }),
  Object.freeze({ key: "jacksonville beach", label: "Jacksonville Beach", lat: 30.2947, lng: -81.3931, max: 20 }),
  Object.freeze({ key: "lakeland", label: "Lakeland", lat: 28.0395, lng: -81.9498, max: 20 }),
  Object.freeze({ key: "ocala", label: "Ocala", lat: 29.1872, lng: -82.1401, max: 25 }),
  Object.freeze({ key: "gainesville", label: "Gainesville", lat: 29.6516, lng: -82.3248, max: 25 }),
  Object.freeze({ key: "tallahassee", label: "Tallahassee", lat: 30.4383, lng: -84.2807, max: 25 }),
  Object.freeze({ key: "vero beach", label: "Vero Beach", lat: 27.6386, lng: -80.3973, max: 15 }),
  Object.freeze({ key: "port st. lucie", label: "Port St. Lucie", lat: 27.273, lng: -80.3582, max: 10 }),
  Object.freeze({ key: "stuart", label: "Stuart", lat: 27.1975, lng: -80.2528, max: 10 }),
  Object.freeze({ key: "cape coral", label: "Cape Coral", lat: 26.5629, lng: -81.9495, max: 10 }),
  Object.freeze({ key: "the villages", label: "The Villages", lat: 28.9005, lng: -81.9873, max: 15 }),
  Object.freeze({ key: "spring hill", label: "Spring Hill", lat: 28.4769, lng: -82.5257, max: 20 }),
  Object.freeze({ key: "sebring", label: "Sebring", lat: 27.4956, lng: -81.4409, max: 25 }),
  Object.freeze({ key: "charlotte county", label: "Charlotte County", lat: 26.9762, lng: -82.0906, max: 15 }),
  Object.freeze({ key: "st. pete beach", label: "St. Pete Beach", lat: 27.7253, lng: -82.7412, max: 4 }),
  Object.freeze({ key: "fort myers beach", label: "Fort Myers Beach", lat: 26.452, lng: -81.9481, max: 5 }),
  Object.freeze({ key: "davenport", label: "Davenport", lat: 28.1614, lng: -81.6017, max: 10 }),
  Object.freeze({ key: "santa rosa beach", label: "Santa Rosa Beach", lat: 30.396, lng: -86.2288, max: 12 }),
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
 * VRBO_MARKET_RADIUS_MILES. An island or beach market with its own `max`
 * (Siesta Key 4 miles, Longboat Key 4, Anna Maria Island 5, Miami Beach 5)
 * wins only for points on or beside it; the mainland keeps its city market.
 * @returns {{ offerId: string, label: string, miles: number } | null}
 */
export function nearestVrboMarket(lat, lng, maxMiles = VRBO_MARKET_RADIUS_MILES) {
  const la = Number(lat), ln = Number(lng);
  if (!Number.isFinite(la) || !Number.isFinite(ln) || Math.abs(la) > 90 || Math.abs(ln) > 180 || (la === 0 && ln === 0)) return null;
  let best = null;
  for (const m of MARKET_POINTS) {
    const miles = milesBetween(la, ln, m.lat, m.lng);
    if (m.max && miles > m.max) continue;
    if (!best || miles < best.miles) best = { offerId: MARKETS[m.key], label: m.label, miles };
  }
  return best && best.miles <= maxMiles ? best : null;
}

/** The market label for a client-safe offer id ("vrbo-tampa" -> "Tampa"). */
export function vrboMarketLabel(offerId) {
  const hit = MARKET_POINTS.find((m) => MARKETS[m.key] === offerId);
  return hit ? hit.label : null;
}

/** Every market's client id and label, for guards and pages that list them. */
export const VRBO_MARKET_LIST = Object.freeze(MARKET_POINTS.map((m) => Object.freeze({ offerId: MARKETS[m.key], label: m.label })));
