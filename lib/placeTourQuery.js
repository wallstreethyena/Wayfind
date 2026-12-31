// lib/placeTourQuery.js — PURE builder for a place detail sheet's Viator query
// and region scope. Always prefers the place's own city/address over the
// visitor's stored home city so viewing a Boca Raton / Orlando venue from
// Parrish never sends "Parrish" or Parrish's metro in /api/viator/tours.
import { cityValue, isStateOrCountry, structuredAddressCity } from "./placeCity.js";

const UNIT_OR_BOX_RX = /^(?:suite|ste\.?|apt\.?|apartment|unit|bldg\.?|building|floor|flr\.?|rm\.?|room|p\.?\s*o\.?\s*box|box|lot|#)\b/i;
const COUNTRY_RX = /^(?:usa|us|u\.s\.|u\.s\.a\.|united states(?: of america)?|america)$/i;

function milesBetweenCoords(aLat, aLng, bLat, bLng) {
  if (!Number.isFinite(aLat) || !Number.isFinite(aLng) || !Number.isFinite(bLat) || !Number.isFinite(bLng)) return null;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(bLat - aLat);
  const dLng = toRad(bLng - aLng);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(aLat)) * Math.cos(toRad(bLat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 3958.8 * Math.asin(Math.min(1, Math.sqrt(s)));
}

function cleanCityToken(v) {
  const c = cityValue(v);
  if (!c || UNIT_OR_BOX_RX.test(c)) return "";
  return c;
}

function isStateSlot(seg) {
  const s = String(seg || "").trim();
  if (!s) return false;
  const strippedZip = s.replace(/\s+\d{5}(?:-\d{4})?$/, "").trim();
  if (!strippedZip) return false;
  return /^[A-Z]{2}$/.test(strippedZip) || (isStateOrCountry(strippedZip) && !COUNTRY_RX.test(strippedZip));
}

export function cityFromAddress(address) {
  if (typeof address !== "string") return "";
  const rawParts = address.split(",").map((x) => x.trim()).filter(Boolean);
  if (!rawParts.length) return "";
  const parts = [...rawParts];
  while (parts.length > 0 && COUNTRY_RX.test(parts[parts.length - 1])) parts.pop();
  if (!parts.length) return "";

  const structured = structuredAddressCity(parts.join(", "));
  if (structured) return cleanCityToken(structured);

  // If a state slot exists after index 0 (e.g., "Main St, FL") and
  // structuredAddressCity rejected its predecessor, stop here rather than
  // falling back to a street/unit/state token.
  if (parts.some((seg, i) => i > 0 && isStateSlot(seg))) return "";

  // State-less addresses ("Pier 60, Clearwater", "123 Main St, Delray Beach",
  // "PO Box 12, Ste 4, Delray Beach"): accept the trailing segment only when
  // it validates as a city (rejecting streets, units/suites, PO boxes, ZIPs).
  return cleanCityToken(parts[parts.length - 1]);
}

export function buildPlaceTourQuery(detail, { locName = "", center = null, resolveMetro = null, cultureTitles = null, maxFallbackMi = 40 } = {}) {
  const name = String(detail?.name || "").trim();
  const ownCity =
    cleanCityToken(detail?.postalCity) ||
    cleanCityToken(detail?.postal_city) ||
    cleanCityToken(detail?.locality) ||
    cleanCityToken(detail?.city) ||
    cityFromAddress(detail?.address) ||
    "";
  let placeCity = ownCity;
  let usedVisitorCity = false;

  if (!placeCity && locName) {
    const dist = milesBetweenCoords(center?.lat, center?.lng, detail?.lat, detail?.lng);
    // Never fall back to the visitor's city when coordinates are unknown
    // (dist === null) or outside maxFallbackMi: fail safe instead of leaking
    // a distant visitor's home city/metro (e.g., "Parrish,Sarasota").
    if (dist !== null && dist <= maxFallbackMi) {
      placeCity = cleanCityToken(String(locName).split(",")[0].trim());
      usedVisitorCity = Boolean(placeCity);
    }
  }

  let metroTitle = "";
  if (typeof resolveMetro === "function") {
    try {
      // Pass only ownCity (never the full street address) so street names like
      // "500 Orlando Blvd, Sarasota" can never poison resolveMetro().
      const metroSource = ownCity || (usedVisitorCity ? locName : "");
      const metro = metroSource ? resolveMetro(metroSource) : null;
      if (metro && cultureTitles && cultureTitles[metro]) metroTitle = cultureTitles[metro];
    } catch { /* ignore */ }
  }

  const region = [...new Set([placeCity, metroTitle].filter(Boolean))].join(",");
  return {
    placeCity,
    q: name + (placeCity ? " " + placeCity : ""),
    region,
  };
}
