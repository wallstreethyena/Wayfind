// Shared by the server's owned search and the lazily loaded local typeahead.
// The guide owns the names, addresses and anchors, not scored native records.
import { greenvilleAreaSuggestion, isGreenvilleArea, isGreenvilleCenter, GREENVILLE_HREF } from "./greenvilleEntry.js";
import { GREENVILLE_PLACES } from "./greenvilleMarket.js";
import { normalizeSearchText } from "./searchText.js";

const aliases = {
  sobys: ["Soby's"],
  tandem: ["Tandem Crêperie"],
  falls: ["Falls Park"],
  art: ["GCMA", "Greenville Museum of Art"],
  children: ["Children's Museum of the Upstate", "TCMU"],
  hatcher: ["Hatcher Garden"],
  westin: ["Westin Poinsett"],
  bohemian: ["Grand Bohemian Lodge"],
};

// Whole names only. An explicit city overrides the device, but a shared name
// like Heritage Park must not divert a Florida search to South Carolina.
const local = new Map();
const qualified = new Map();
for (const pick of GREENVILLE_PLACES) {
  if (!pick.address) continue;
  const town = normalizeSearchText(pick.address.split(",").at(-1));
  for (const name of [pick.name, ...(aliases[pick.id] || [])]) {
    const text = normalizeSearchText(name);
    local.set(text, pick);
    if (/\bgreenville\b/.test(text) || text === "falls park on the reedy") {
      qualified.set(text, pick);
      qualified.set(text + " sc", pick);
      qualified.set(text + " south carolina", pick);
      if (text.startsWith("greenville ")) {
        qualified.set(text.replace(/^greenville /, "greenville sc "), pick);
        qualified.set(text.replace(/^greenville /, "greenville south carolina "), pick);
      }
    }
    for (const city of new Set(["greenville", town])) {
      for (const suffix of ["", " sc", " south carolina"]) {
        const area = city + suffix;
        qualified.set(area + " " + text, pick);
        qualified.set(text + " " + area, pick);
      }
    }
  }
}

const sections = new Map([
  ["things to do", "attractions"], ["attractions", "attractions"], ["restaurants", "food"],
  ["coffee", "food"], ["food", "food"], ["breakfast", "breakfast"], ["brunch", "breakfast"],
  ["hotels", "hotels"], ["nightlife", "nightlife"], ["shopping", "shopping"], ["family", "family"],
]);

function guideResult(query, id, name, address, line, href) {
  return {
    status: "ok", source: "owned-guide", query, places: [],
    results: [{ kind: "guide", title: name, secondary: address, href, lead: true }],
    cards: [{ kind: "guide", id: "guide:greenville-sc-" + id, name, address, line, href }],
  };
}

export function greenvilleSearchResponse({ query, lat, lng } = {}) {
  const raw = String(query || "").trim().slice(0, 160);
  const text = normalizeSearchText(raw);
  if (!text) return null;
  const scoped = text.replace(/\s+usa$/, "").replace(/\s+(?:in|near|around|at)\s+/g, " ");
  if (isGreenvilleArea(raw)) {
    return guideResult(raw, "city", "Explore Greenville, SC", "Greenville, SC",
      "Restaurants, parks, live music and family outings within 30 miles of downtown.", GREENVILLE_HREF);
  }
  const topic = scoped.replace(/^greenville(?: sc| south carolina)? /, "").replace(/ greenville(?: sc| south carolina)?$/, "");
  if (topic !== scoped && sections.has(topic)) {
    const section = sections.get(topic);
    return guideResult(raw, section, topic[0].toUpperCase() + topic.slice(1) + " in Greenville, SC",
      "Greenville, SC", "Explore Wayfind’s picks in and around Greenville.", GREENVILLE_HREF + "#" + section);
  }
  let pick = qualified.get(scoped);
  const point = (lat != null && lng != null && String(lat).trim() && String(lng).trim())
    ? { lat: Number(lat), lng: Number(lng) } : null;
  const inGreenville = isGreenvilleCenter(point);
  if (!pick && inGreenville) pick = local.get(text);
  if (pick) return placeResults(raw, [pick]);

  if (inGreenville && /^(breakfast|brunch)$/.test(text)) {
    // The coffee shop is a useful coffee stop, not a verified breakfast meal.
    return placeResults(raw, GREENVILLE_PLACES.filter(row =>
      row.address && row.categories.includes("breakfast") && row.id !== "methodical"
    ));
  }
  if (!inGreenville || text.length < 3 || greenvilleAreaSuggestion(raw)) return null;

  // Complete a partially typed word, not a short whole word such as “Falls”.
  // Exact aliases and names already won above. Never infer a different city.
  const matches = [...local].filter(([name]) => name.startsWith(text) &&
    name.length > text.length && name[text.length] !== " ").map(([, row]) => row);
  return placeResults(raw, [...new Set(matches)].slice(0, 8));
}

function placeResults(query, picks) {
  if (!picks.length) return null;
  const rows = picks.map(pick => guideResult(query, pick.id, pick.name, pick.address + ", SC",
    pick.description, GREENVILLE_HREF + "#" + pick.categories[0] + "-" + pick.id));
  return { status: "ok", source: "owned-guide", query, places: [],
    results: rows.flatMap(row => row.results), cards: rows.flatMap(row => row.cards) };
}

export function greenvilleSearchSuggestions(query, point) {
  if (isGreenvilleArea(query)) return [];
  return (greenvilleSearchResponse({ query, lat: point?.lat, lng: point?.lng })?.results || [])
    .map(({ kind, title, secondary, href }) => ({ kind, text: title, secondary, href }));
}
