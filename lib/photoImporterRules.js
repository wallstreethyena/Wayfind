// Automatic attachment rules for name-matched photos.
// The rules themselves: docs/photo-importer-rules.md
// Openverse (Flickr included), Commons-direct, and the Commons Wikipedia
// lead image call assessAutomaticPhoto before a photo can be stored.
import { CONFLICTING_LOCATION_TOKENS, distinctivePlaceTokens, inferPlaceCity, splitPlacePrimaryName } from "./commonsPhotos.js";

export const PHOTO_IMPORTER_RULES_DOC = "docs/photo-importer-rules.md";
export const IMPORTER_GEO_KM = 2;
export const IMPORTER_MIN_WIDTH = 1000;
export const IMPORTER_DHASH_MAX = 6;

const COMMONS_CREDIT_RX = /^.+ — [^—]+, via Wikimedia Commons$/;
const LICENSE_HYPHEN_RX = /\b(?:cc[-\s]?by(?:-sa)?(?:[-\s][\d.]+)?|by-sa|cc0|pdm)\b/gi;
const EMAIL_RX = /[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}/i;
const FACE_RX = /\b(?:portrait|selfie|headshot|kids?|children|child|toddler|baby|babies)\b/i;
const MARK_RX = /\b(?:watermark|overlay|shutterstock|getty|istock|stock photo|adobe stock)\b/i;
const AI_RX = /\b(?:ai[- ]generated|midjourney|dall-?e|stable diffusion)\b/i;

const OTHER_CITY_PHRASES = [
  "tampa", "orlando", "miami", "jacksonville", "sarasota", "st petersburg", "saint petersburg",
  "clearwater", "gainesville", "tallahassee", "naples", "fort lauderdale", "ybor city",
  "brandon", "lakeland", "ocala", "pensacola", "destin", "key west", "bronx", "brooklyn",
  "manhattan", "chicago", "boston", "dallas", "houston", "atlanta", "seattle", "denver",
  "new york", "los angeles", "san francisco",
];

export function haversineKm(lat1, lng1, lat2, lng2) {
  const p = Math.PI / 180;
  const a = 0.5 - Math.cos((lat2 - lat1) * p) / 2
    + Math.cos(lat1 * p) * Math.cos(lat2 * p) * (1 - Math.cos((lng2 - lng1) * p)) / 2;
  return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(a)));
}

function finite(v) {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

export function normImporterText(s) {
  return String(s || "")
    .toLowerCase()
    .normalize("NFKD").replace(/[̀-ͯ]/g, "")
    .replace(/['’`]/g, "")
    .replace(/&/g, " and ")
    .replace(/[^a-z0-9]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function hasPhrase(hay, phrase) {
  if (!phrase) return false;
  return (" " + hay + " ").includes(" " + phrase + " ");
}

function cityVariants(city) {
  const c = normImporterText(city);
  if (!c) return [];
  const out = new Set([c]);
  if (/^st /.test(c)) out.add("saint " + c.slice(3));
  if (/^saint /.test(c)) out.add("st " + c.slice(6));
  if (c === "st petersburg" || c === "saint petersburg") out.add("st pete");
  return [...out];
}

function listText(value) {
  if (!value) return "";
  if (typeof value === "string") return value;
  if (Array.isArray(value)) {
    return value.map((item) => (item && item.name) || item || "").join(" ");
  }
  return "";
}

export function sourceCoords(source) {
  if (!source) return null;
  const lat = finite(source.lat ?? source.latitude ?? source.gpsLat);
  const lng = finite(source.lng ?? source.longitude ?? source.gpsLng ?? source.lon);
  if (lat == null || lng == null) return null;
  return { lat, lng };
}

function ownPhrases(place) {
  const city = inferPlaceCity(place) || (place && place.city) || "";
  const name = splitPlacePrimaryName((place && place.name) || "");
  return new Set([
    ...cityVariants(city),
    normImporterText(name),
    ...distinctivePlaceTokens(name),
    ...distinctivePlaceTokens(city),
  ].filter(Boolean));
}

function blobOf(source) {
  return normImporterText([
    source.title,
    source.description,
    listText(source.categories),
    listText(source.tags),
  ].join(" "));
}

export function foreignPlacePhrase(place, source) {
  const blob = blobOf(source || {});
  if (!blob) return null;
  const own = ownPhrases(place);
  const padded = " " + blob + " ";
  for (const phrase of OTHER_CITY_PHRASES) {
    if (own.has(phrase)) continue;
    if (hasPhrase(blob, phrase)) return phrase;
  }
  for (const token of blob.split(" ")) {
    if (CONFLICTING_LOCATION_TOKENS.has(token) && !own.has(token)) return token;
  }
  return padded ? null : null;
}

function commonsCategoryProves(place, source) {
  const kind = String((source && source.sourceKind) || "").toLowerCase();
  if (kind !== "commons" && kind !== "wikimedia") return false;
  const cats = normImporterText(listText(source.categories));
  if (!cats) return false;
  const city = inferPlaceCity(place) || (place && place.city) || "";
  const name = normImporterText(splitPlacePrimaryName((place && place.name) || ""));
  if (name && hasPhrase(cats, name)) return true;
  return cityVariants(city).some((c) => hasPhrase(cats, c));
}

export function hammingHex(a, b) {
  const left = String(a || "").trim().toLowerCase();
  const right = String(b || "").trim().toLowerCase();
  if (!/^[0-9a-f]{16}$/.test(left) || !/^[0-9a-f]{16}$/.test(right)) return null;
  let v = BigInt("0x" + left) ^ BigInt("0x" + right);
  let n = 0;
  while (v) { n += Number(v & 1n); v >>= 1n; }
  return n;
}

export function creditProblems(credit) {
  const text = String(credit || "").replace(/\s+/g, " ").trim();
  if (!text) return "importer_credit_missing";
  if (EMAIL_RX.test(text)) return "importer_credit_email";
  if (COMMONS_CREDIT_RX.test(text)) {
    const artist = text.split(" — ")[0];
    if (/[-–—]/.test(artist)) return "importer_credit_dash";
    return null;
  }
  const withoutLicense = text.replace(LICENSE_HYPHEN_RX, " ");
  if (/[-–—]/.test(withoutLicense)) return "importer_credit_dash";
  return null;
}

function qualityReason(source) {
  const text = [source.title, source.description, listText(source.categories), listText(source.tags)].join(" ");
  if (FACE_RX.test(text)) return "importer_faces_or_kids";
  if (MARK_RX.test(text)) return "importer_overlay_or_watermark";
  if (AI_RX.test(text)) return "importer_stock_or_ai";
  const width = finite(source.width);
  if (width == null) return "importer_width_unknown";
  if (width < IMPORTER_MIN_WIDTH) return "importer_too_narrow";
  return creditProblems(source.credit || source.attribution || source.attribution_text);
}

/**
 * Pure. { ok, reason }. reason is the log line when ok is false.
 * existingHashes: perceptual hashes already on the card.
 */
export function assessAutomaticPhoto(place, source, { existingHashes = [] } = {}) {
  const src = source || {};
  const title = normImporterText(src.title);
  const primary = normImporterText(splitPlacePrimaryName((place && place.name) || ""));
  const foreign = foreignPlacePhrase(place, src);
  if (foreign && primary && hasPhrase(title, primary)) {
    return { ok: false, reason: "importer_same_name_elsewhere" };
  }
  if (foreign) return { ok: false, reason: "importer_foreign_place" };

  const placeLat = finite(place && place.lat);
  const placeLng = finite(place && place.lng);
  const coords = sourceCoords(src);
  let located = false;
  if (placeLat != null && placeLng != null && coords) {
    const km = haversineKm(placeLat, placeLng, coords.lat, coords.lng);
    if (km > IMPORTER_GEO_KM) return { ok: false, reason: "importer_geo_too_far" };
    located = true;
  } else if (commonsCategoryProves(place, src)) {
    located = true;
  }
  if (!located) return { ok: false, reason: "importer_no_location_evidence" };

  const quality = qualityReason(src);
  if (quality) return { ok: false, reason: quality };

  const hash = String(src.dhash || src.phash || "").trim().toLowerCase();
  if (/^[0-9a-f]{16}$/.test(hash)) {
    for (const existing of existingHashes || []) {
      const dist = hammingHex(hash, existing);
      if (dist != null && dist <= IMPORTER_DHASH_MAX) return { ok: false, reason: "importer_near_duplicate" };
    }
  }
  return { ok: true, reason: null };
}
