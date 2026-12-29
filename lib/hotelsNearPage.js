// lib/hotelsNearPage.js — which map point the /hotels-nearby page opens on.
//
// Client-safe and pure. A stay link that has a real Florida point uses it. One
// that only has a written place ("Magic Kingdom, Orlando, FL") uses a named
// spot below, then the town. Anything else returns null and the link stays the
// partner area search: never a guessed point.
import { validStayOrigin } from "./stayOrigin.js";

const spot = (label, lat, lng) => Object.freeze({ label, lat, lng });
// Places people name that sit far from the middle of their town.
const SPOTS = Object.freeze({
  "magic kingdom": spot("Magic Kingdom", 28.4177, -81.5812),
  "disney springs": spot("Disney Springs", 28.3702, -81.5195),
  "walt disney world": spot("Walt Disney World", 28.3852, -81.5639),
  "universal orlando": spot("Universal Orlando", 28.4744, -81.4678),
  "seaworld orlando": spot("SeaWorld Orlando", 28.4114, -81.4617),
  "ybor city": spot("Ybor City", 27.9606, -82.4377),
  "tampa riverwalk": spot("Tampa Riverwalk", 27.9466, -82.4590),
});
const TOWNS = Object.freeze({
  orlando: spot("Orlando", 28.5384, -81.3789), kissimmee: spot("Kissimmee", 28.292, -81.4076),
  "winter park": spot("Winter Park", 28.6, -81.3392), "winter garden": spot("Winter Garden", 28.5653, -81.5862),
  "mount dora": spot("Mount Dora", 28.8025, -81.6445), tampa: spot("Tampa", 27.9506, -82.4572),
  "plant city": spot("Plant City", 28.0186, -82.1129), "apollo beach": spot("Apollo Beach", 27.7731, -82.4076),
  "dade city": spot("Dade City", 28.3647, -82.1959), "st. petersburg": spot("St. Petersburg", 27.7676, -82.6403),
  "clearwater beach": spot("Clearwater Beach", 27.9775, -82.8271), sarasota: spot("Sarasota", 27.3364, -82.5307),
  bradenton: spot("Bradenton", 27.4989, -82.5748), palmetto: spot("Palmetto", 27.5214, -82.5723),
  parrish: spot("Parrish", 27.5875, -82.4254), cortez: spot("Cortez", 27.4692, -82.6862),
  venice: spot("Venice", 27.0998, -82.4543), "fort myers": spot("Fort Myers", 26.6406, -81.8723),
  "sanibel island": spot("Sanibel Island", 26.4434, -82.1115), naples: spot("Naples", 26.142, -81.7948),
  miami: spot("Miami", 25.7617, -80.1918), "fort lauderdale": spot("Fort Lauderdale", 26.1224, -80.1373),
  "west palm beach": spot("West Palm Beach", 26.7153, -80.0534), "key west": spot("Key West", 24.5551, -81.78),
  jacksonville: spot("Jacksonville", 30.3322, -81.6557), "st. augustine": spot("St. Augustine", 29.8948, -81.3145),
  "daytona beach": spot("Daytona Beach", 29.2108, -81.0228), "cocoa beach": spot("Cocoa Beach", 28.32, -80.6076),
  titusville: spot("Titusville", 28.6122, -80.8076), "crystal river": spot("Crystal River", 28.9025, -82.5926),
  "weeki wachee": spot("Weeki Wachee", 28.5153, -82.5729), gainesville: spot("Gainesville", 29.6516, -82.3248),
  tallahassee: spot("Tallahassee", 30.4383, -84.2807), pensacola: spot("Pensacola", 30.4213, -87.2169),
  "panama city beach": spot("Panama City Beach", 30.1766, -85.8055), apalachicola: spot("Apalachicola", 29.7258, -84.9832),
});

// Towns a visitor can pick when /hotels-nearby opens with no map point.
// Each point is the same town centre hotelsPagePoint already uses.
export const HOTEL_TOWN_STARTS = Object.freeze([
  TOWNS.sarasota, TOWNS.bradenton, TOWNS.tampa, TOWNS["st. petersburg"],
  TOWNS.orlando, TOWNS.miami, TOWNS["fort lauderdale"], TOWNS.naples,
]);

/** @returns {{ lat: number, lng: number, label: string } | null} */
export function hotelsPagePoint(point, address) {
  if (point) return validStayOrigin(point.lat, point.lng) ? { lat: point.lat, lng: point.lng, label: "" } : null;
  const parts = String(address || "").toLowerCase().split(",").map((p) => p.trim()).filter(Boolean);
  const fl = parts.findIndex((p, i) => i > 0 && /^(?:fl|florida)(?:\s+\d{5}(?:-\d{4})?)?$/.test(p));
  if (fl < 1) return null; // no Florida in the written place: not ours to pin
  if (Object.hasOwn(SPOTS, parts[0])) return SPOTS[parts[0]];
  const town = parts[fl - 1];
  return Object.hasOwn(TOWNS, town) ? TOWNS[town] : null;
}
