// Landing /?q= and /?intent= searches. Owned search does not need a map
// center. A deep link must run even when GPS is denied and /api/geo refuses
// an out-of-Florida IP. The Christmas poster must not open over that search.
import { normalizeCoordinates } from "./deviceDistance.js";
import { DEFAULT_CENTER, centerAgreesWithLabel, isNamedCity, isSeedCenter } from "./locationHonesty.js";
import { experienceSearchParams } from "./searchShareUrl.js";

export function landingSearchFromSearch(search) {
  const raw = typeof search === "string" ? search.replace(/^\?/, "") : "";
  const sp = search instanceof URLSearchParams ? search : new URLSearchParams(raw);
  const go = String(sp.get("go") || "").trim();
  if (go) return null;
  const q = String(sp.get("q") || "").trim();
  const intent = String(sp.get("intent") || "").trim();
  const near = String(sp.get("near") || "").trim() || null;
  if (q) {
    const catalog = experienceSearchParams(sp);
    if (catalog.facets.length || catalog.similar) return { q, placeIntent: false, near, catalog };
    return { q, placeIntent: intent === "place", near };
  }
  if (intent && intent !== "place") return { q: intent, placeIntent: false, near };
  return null;
}

export function landingSkipsDefaultPoster(search) {
  return landingSearchFromSearch(search) != null;
}

export function validatedRecentLocations(records) {
  if (!Array.isArray(records)) return [];
  return records.flatMap((record) => {
    const center = normalizeCoordinates(record);
    return typeof record?.loc === "string" && isNamedCity(record.loc) && center && centerAgreesWithLabel(center, record.loc)
      ? [{ ...record, ...center }] : [];
  });
}

// What ipFallback should write. null means leave the current center alone.
// A validated recent search is preferred to IP location. Without either, the
// Parrish seed lets a deep link run without standing in for the visitor's city.
export function centerAfterGeoDecision({ ok, lat, lng, name, gotGPS, manual, current, recentLocation } = {}) {
  if (gotGPS || manual) return null;
  if (!isSeedCenter(current)) return null;
  if (recentLocation) {
    const { lat, lng, loc } = recentLocation;
    return { center: { lat, lng }, name: loc, device: false };
  }
  if (ok && Number.isFinite(Number(lat)) && Number.isFinite(Number(lng))) {
    return { center: { lat: Number(lat), lng: Number(lng) }, name: name ? String(name) : "", device: true };
  }
  if (!ok) {
    return { center: { lat: DEFAULT_CENTER.lat, lng: DEFAULT_CENTER.lng }, name: DEFAULT_CENTER.name, device: false };
  }
  return null;
}
