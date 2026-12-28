// lib/localTrendsMatch.js — turn a model's topics into Wayfind places.
//
// A search result can select only a shortlisted Wayfind place in the requested
// Florida city. Each selection needs an HTTPS citation on its own output line.
// Ranking does not read price, sponsor, affiliate, or commission fields.
//
// lib/searchRank.js trigramSimilarity is the same near-duplicate test the
// unified search uses. It is a name check here, not an order.

import { COVERED_CITIES, cityNameForms, normalizeCityText } from "./landingCities.js";
import { trigramSimilarity } from "./searchRank.js";
import { floridaAreaSlug } from "./localTrendsArea.js";
import { findPersonalData } from "./aiEngine.js";
import { safeUrl } from "./links.js";

const GENERIC = new Set([
  "beach", "beaches", "park", "parks", "bar", "bars", "cafe", "restaurant",
  "florida", "downtown", "market", "museum", "hotel", "food", "event", "events",
]);
const MAX_CANDIDATES = 30;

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

function candidateName(name) {
  if (typeof name !== "string" || /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}<>|]/u.test(name)) return "";
  const label = name.replace(/\s+/g, " ").trim();
  if (label.length > 120 || !/[\p{L}\p{N}]/u.test(label)) return "";
  if (/(?:https?:\/\/|www\.)/i.test(label) || findPersonalData(label)) return "";
  return label;
}

/** Pick exact-city owned places in input order. Duplicate labels across IDs are ambiguous. */
export function trendCandidates(places, area) {
  const slug = floridaAreaSlug(area);
  if (!slug) return [];
  const firstById = new Map();
  const ownerByLabel = new Map();
  for (const place of Array.isArray(places) ? places : []) {
    if (!usable(place) || !placeBelongsToArea(place, slug)) continue;
    const id = place.place_id;
    const name = candidateName(place.name);
    if (!name || id.length > 200 || id !== id.trim() || /\s/u.test(id)) continue;
    const label = normalizeCityText(name.normalize("NFKC").replace(/\s*&\s*/g, " and "));
    if (!ownerByLabel.has(label)) ownerByLabel.set(label, id);
    else if (ownerByLabel.get(label) !== id) ownerByLabel.set(label, null);
    if (!firstById.has(id)) firstById.set(id, { name, label });
  }
  const out = [];
  for (const [place_id, { name, label }] of firstById) {
    if (ownerByLabel.get(label) !== place_id) continue;
    out.push({ name, place_id });
    if (out.length >= MAX_CANDIDATES) break;
  }
  return out;
}

// A citation offset binds a line, not a venue. Look for a name in the
// provider's metadata, never the generated reason, query string or fragment.
// This is a conservative identity check, not verification of event dates.
const COMMON = new Set([...GENERIC, "the", "and", "for", "with", "from", "city", "center",
  "art", "arts", "hall", "theater", "theatre", "events", "garden", "gardens", "bay",
  "south", "north", "east", "west", "grill", "club", "live", "street", "main", "house"]);

function words(text) {
  return norm(text).normalize("NFKD").replace(/\p{M}/gu, "").match(/[\p{L}\p{N}]+/gu) || [];
}

function citationMatches({ url, title }, name, area) {
  const page = new URL(url);
  let path;
  try { path = decodeURIComponent(page.pathname); } catch { return false; }
  const host = page.hostname.split(".").slice(0, -1);
  const venue = words(name);
  if (!venue.length) return false;
  const headline = words(typeof title === "string" ? title : "");
  const route = words(path);
  const forms = cityNameForms(area).map(words);
  const city = new Set(forms.flat());
  // The full venue phrase can be meaningful even if each word is generic.
  if (venue.length > 1 && [headline, route].some(part => phraseHas(part.join(" "), venue.join(" ")))) return true;
  // Official hosts often join the brand and omit the location suffix.
  // Match whole labels only. A different branch can share the same prefix.
  for (const form of forms) {
    if (host.includes(form.join(""))) {
      const localName = venue.filter(w => !city.has(w) && w !== "at" && w !== "in");
      if (localName.length >= 2 && phraseHas(route.join(" "), localName.join(" "))) return true;
    }
  }
  const distinctive = word => word.length >= 4 && !COMMON.has(word) && !city.has(word);
  const evidence = new Set([...headline, ...route, ...host.flatMap(words)]);
  return venue.some((word, i) => distinctive(word) &&
    (evidence.has(word) || (i + 1 < venue.length && host.includes(word + venue[i + 1]))));
}

function citedLines(part) {
  // Annotation indexes refer to the original text, including indentation and newlines.
  const lines = Array.from(part.text.matchAll(/[^\r\n]+/g), (match) => ({
    text: match[0], start: match.index, end: match.index + match[0].length, sources: [],
  })).filter((line) => line.text.trim());
  for (const note of Array.isArray(part.annotations) ? part.annotations : []) {
    if (note?.type !== "url_citation") continue;
    const { start_index: start, end_index: end } = note;
    if (!Number.isInteger(start) || !Number.isInteger(end) || start < 0 || end <= start || end > part.text.length) continue;
    const matching = lines.filter((line) => start < line.end && end > line.start);
    if (matching.length !== 1) continue;
    const [line] = matching;
    const url = safeUrl(note.url);
    if (url?.startsWith("https://") && line.sources.length < 4 && !line.sources.some(s => s.url === url)) {
      line.sources.push({ url, title: note.title });
    }
  }
  return lines;
}

/** Read exact candidate selections from a completed Responses search and its inline citations. */
export function topicsFromSearchPayload(payload, candidates, area) {
  const slug = floridaAreaSlug(area);
  if (!slug || !Array.isArray(candidates)) return null;
  if (payload?.status !== "completed" || !Array.isArray(payload.output)) return null;
  // Reasoning models append a reasoning item and may open a page besides the
  // search. One completed search is the requirement. A later reasoning item
  // must not hide the message, and an open_page sibling must not erase it.
  const searches = payload.output.filter((item) => item?.type === "web_search_call" && item.status === "completed" && item.action?.type === "search");
  if (searches.length !== 1) return null;
  const message = [...payload.output].reverse().find((item) => item?.type === "message");
  if (message?.type !== "message" || message.role !== "assistant" || message.status !== "completed") return null;
  if (!Array.isArray(message.content) || message.content.some((part) => part?.type !== "output_text" || typeof part.text !== "string")) return null;
  const lines = message.content.flatMap(citedLines);
  if (lines.length === 1 && lines[0].text.trim() === "NONE") return [];
  const out = [];
  const seen = new Set();
  for (const { text, sources } of lines) {
    const match = text.trim().match(/^(?:-\s+)?([1-9]\d?)\s*\|\s*(\S.*)$/);
    if (!match || !sources.length) continue;
    const index = Number(match[1]) - 1;
    const candidate = index < MAX_CANDIDATES ? candidates[index] : null;
    if (!usable(candidate) || seen.has(candidate.place_id)) continue;
    const urls = sources.filter(source => citationMatches(source, candidate.name, slug)).map(source => source.url);
    if (!urls.length) continue;
    seen.add(candidate.place_id);
    out.push({ topic: candidate.name, place_id: candidate.place_id, sources: urls });
    if (out.length >= 6) break;
  }
  return out.length ? out : null;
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
    const exact = Object.hasOwn(topic, "place_id");
    for (const place of rows) {
      if (!usable(place) || seen.has(place.place_id)) continue;
      if (!placeBelongsToArea(place, area)) continue;
      if (exact ? place.place_id !== topic.place_id : !topicNamesPlace(topic.topic, place.name)) continue;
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
    inventory: `wf_inventory?select=place_id,name,locality,postal_city,status,excluded&status=eq.OPERATIONAL&excluded=not.is.true&or=(locality.eq.${name},postal_city.eq.${name})&order=signals->reviews.desc.nullslast,place_id.asc&limit=80`,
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
