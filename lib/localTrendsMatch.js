// lib/localTrendsMatch.js — turn a model's topics into Wayfind places.
//
// The model may name a topic and cite a page. It may not add a place. A topic
// is kept only when it cites an https URL the search actually returned, and
// only when that topic names a place that already belongs to the requested
// Florida city. A place in another city is dropped even when the name matches.
// Ranking does not read price, sponsor, affiliate, or commission fields.
//
// lib/searchRank.js trigramSimilarity is the same near-duplicate test the
// unified search uses. It is a name check here, not an order.

import { COVERED_CITIES, normalizeCityText } from "./landingCities.js";
import { trigramSimilarity } from "./searchRank.js";
import { floridaAreaSlug } from "./localTrendsArea.js";

const GENERIC = new Set([
  "beach", "beaches", "park", "parks", "bar", "bars", "cafe", "restaurant",
  "florida", "downtown", "market", "museum", "hotel", "food", "event", "events",
]);

function norm(value) {
  return normalizeCityText(value).replace(/&/g, " and ");
}

function phraseHas(hay, needle) {
  return ` ${hay} `.includes(` ${needle} `);
}

/** The place's own city is the requested area. A conflicting locality is refused. */
export function placeBelongsToArea(place, area) {
  const slug = floridaAreaSlug(area);
  if (!slug || !place || typeof place !== "object") return false;
  const cityName = norm(COVERED_CITIES[slug].name);
  if (place.city_slug) {
    if (floridaAreaSlug(place.city_slug) !== slug) return false;
  }
  const names = [place.locality, place.postal_city, place.city_name].map(norm).filter(Boolean);
  if (names.some((name) => name !== cityName)) return false;
  if (place.city_slug && floridaAreaSlug(place.city_slug) === slug) return true;
  return names.length > 0 && names.every((name) => name === cityName);
}

export function topicNamesPlace(topic, placeName) {
  const t = norm(topic);
  const n = norm(placeName);
  if (!t || !n || n.length < 4) return false;
  if (phraseHas(t, n)) return true;
  if (t.length >= 6 && !GENERIC.has(t) && phraseHas(n, t)) return true;
  if (t.length >= 6 && !GENERIC.has(t) && trigramSimilarity(t, n) >= 0.82) return true;
  return false;
}

function usable(place) {
  if (!place || typeof place.place_id !== "string" || !place.place_id.trim()) return false;
  if (typeof place.name !== "string" || !place.name.trim()) return false;
  if (place.excluded === true) return false;
  if (place.status && place.status !== "OPERATIONAL") return false;
  return true;
}

function cleanTopic(value) {
  const topic = String(value || "").replace(/\s+/g, " ").trim();
  if (topic.length < 3 || topic.length > 140) return "";
  if (/\d+\s+[a-z0-9.'-]+\s+(street|st|avenue|ave|road|rd|boulevard|blvd|drive|dr|lane|ln)\b/i.test(topic)) return "";
  if (/\$\s?\d|\brank(?:ed|ing)?\b|\b#\s?\d+\b/i.test(topic)) return "";
  return topic;
}

function citedSet(payload) {
  const msg = payload && Array.isArray(payload.choices) && payload.choices[0] && payload.choices[0].message;
  const notes = msg && Array.isArray(msg.annotations) ? msg.annotations : [];
  const urls = [];
  for (const note of notes) {
    const url = note && note.type === "url_citation" && note.url_citation && note.url_citation.url;
    if (typeof url === "string" && url.startsWith("https://") && !urls.includes(url)) urls.push(url);
  }
  return urls;
}

/**
 * Topics the search actually cited. A URL that is not in the completion's
 * citations is dropped. No citations means no topics. An incomplete or
 * malformed completion returns null so it cannot be cached as a no-match.
 */
export function topicsFromSearchPayload(payload) {
  const choice = Array.isArray(payload?.choices) && payload.choices[0];
  const msg = choice?.message;
  if (!msg || (choice.finish_reason && choice.finish_reason !== "stop")) return null;
  const text = typeof msg.content === "string" ? msg.content.trim() : "";
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  let obj;
  try { obj = JSON.parse(text.slice(start, end + 1)); } catch { return null; }
  if (!Array.isArray(obj?.topics)) return null;
  const cited = citedSet(payload);
  if (!cited.length) return [];
  const out = [];
  for (const row of obj.topics) {
    if (!row || typeof row !== "object") continue;
    const topic = cleanTopic(row.topic);
    if (!topic) continue;
    const raw = Array.isArray(row.sources) ? row.sources : (Array.isArray(row.source_urls) ? row.source_urls : []);
    const sources = [];
    for (const url of raw) {
      if (typeof url !== "string" || !cited.includes(url)) continue;
      if (!sources.includes(url)) sources.push(url);
      if (sources.length >= 4) break;
    }
    if (!sources.length) continue;
    out.push({ topic, sources });
  }
  return out.slice(0, 6);
}

function publicPlace(place, topic, sources, signal) {
  return {
    place_id: String(place.place_id).slice(0, 200),
    name: String(place.name).replace(/\s+/g, " ").trim().slice(0, 120),
    topic,
    sources,
    trending: true,
    signal,
  };
}

/**
 * Match topics to places in this area only. Order is the topic list's order.
 * Commercial fields on a place are not read and are not copied out.
 */
export function matchTopicsToPlaces(topics, places, area) {
  const out = [];
  const seen = new Set();
  const rows = Array.isArray(places) ? places : [];
  for (const topic of Array.isArray(topics) ? topics : []) {
    if (!topic || !topic.topic || !Array.isArray(topic.sources) || !topic.sources.length) continue;
    for (const place of rows) {
      if (!usable(place) || seen.has(place.place_id)) continue;
      if (!placeBelongsToArea(place, area)) continue;
      if (!topicNamesPlace(topic.topic, place.name)) continue;
      seen.add(place.place_id);
      out.push(publicPlace(place, topic.topic, topic.sources.slice(0, 4), "openai"));
      if (out.length >= 8) return out;
    }
  }
  return out;
}

/**
 * Cached X rows from the buzzing rail (PR #2934, table wf_grok_buzz, id
 * 'current', payload.items). This does not read that table and does not call
 * xAI. A later change can pass rows it already loaded. A row is kept only
 * when its place id is a Wayfind place in this area, the town is that area,
 * and it cites an https post.
 */
export function placesFromGrokBuzz(items, places, area) {
  const slug = floridaAreaSlug(area);
  if (!slug) return [];
  const town = norm(COVERED_CITIES[slug].name);
  const byId = new Map();
  for (const place of Array.isArray(places) ? places : []) {
    if (usable(place) && placeBelongsToArea(place, slug)) byId.set(place.place_id, place);
  }
  const out = [];
  const seen = new Set();
  for (const item of Array.isArray(items) ? items : []) {
    if (!item || typeof item !== "object") continue;
    const id = typeof item.placeId === "string" ? item.placeId : item.place_id;
    const place = byId.get(id);
    if (!place || seen.has(place.place_id)) continue;
    if (norm(item.town) !== town) continue;
    const raw = Array.isArray(item.citations) ? item.citations : (Array.isArray(item.posts) ? item.posts : []);
    const sources = [];
    for (const url of raw) {
      if (typeof url !== "string" || !url.startsWith("https://")) continue;
      if (!sources.includes(url)) sources.push(url);
      if (sources.length >= 4) break;
    }
    if (!sources.length) continue;
    seen.add(place.place_id);
    const topic = cleanTopic(item.note) || place.name;
    out.push(publicPlace(place, topic, sources, "grok_buzz_cache"));
    if (out.length >= 8) break;
  }
  return out;
}

/** Inventory and search-index reads for one area. No commercial columns. No visitor fields. */
export function areaPlaceReads(area) {
  const slug = floridaAreaSlug(area);
  if (!slug) return null;
  const name = encodeURIComponent(`"${COVERED_CITIES[slug].name}"`);
  const key = encodeURIComponent(slug);
  return {
    documents: `wf_search_documents?select=source_id,title,city_slug,city_name&kind=eq.place&city_slug=eq.${key}&limit=80`,
    inventory: `wf_inventory?select=place_id,name,locality,postal_city,status,excluded&status=eq.OPERATIONAL&excluded=not.is.true&or=(locality.eq.${name},postal_city.eq.${name})&limit=80`,
  };
}

export function rowToPlace(row) {
  if (!row || typeof row !== "object") return null;
  const place_id = row.place_id || row.source_id;
  const name = row.name || row.title;
  if (!place_id || !name) return null;
  return {
    place_id: String(place_id),
    name: String(name),
    city_slug: row.city_slug || null,
    locality: row.locality || null,
    postal_city: row.postal_city || null,
    city_name: row.city_name || null,
    status: row.status || null,
    excluded: row.excluded === true,
  };
}
