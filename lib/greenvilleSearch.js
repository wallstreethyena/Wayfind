// Search the permanent Greenville guide without inventing scored place records.
// The guide owns the names, addresses and section anchors. Holiday schedules
// change separately and must not become permanent venue matches here.
import { normalizeSearchText } from "./directSearch.js";
import { isGreenvilleArea, GREENVILLE_CENTER, GREENVILLE_HREF, GREENVILLE_RADIUS_MI } from "./greenvilleEntry.js";
import { GREENVILLE_PLACES } from "./greenvilleMarket.js";
import { distMeters } from "./inventoryServe.js";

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
  if (!pick && local.has(text)) {
    const distance = distMeters(Number(lat), Number(lng), GREENVILLE_CENTER.lat, GREENVILLE_CENTER.lng);
    if (Math.abs(Number(lat)) <= 90 && Math.abs(Number(lng)) <= 180 && distance <= GREENVILLE_RADIUS_MI * 1609.344) {
      pick = local.get(text);
    }
  }
  if (!pick) return null;
  const href = GREENVILLE_HREF + "#" + pick.categories[0] + "-" + pick.id;
  const address = pick.address + ", SC";
  return guideResult(raw, pick.id, pick.name, address, pick.description, href);
}
