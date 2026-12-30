// Narrow the field BEFORE the review, photo and model cutoffs. A ballot is
// for competing outings, not an itinerary of other stops near the venue.
import { extractPlaceVibes, groupMiles } from "./groupPlanCandidates.js";

const activities = [
  ["Boat outing", /\b(?:cruises?|cruising|sailing|sailboats?|yachts?|yachtstarship|catamarans?|boat(?:s|ing)?|airboats?|schooner|dolphin watching|water taxi)\b/i],
  ["Paddling", /\b(?:kayaks?|kayaking|paddleboard\w*|canoe\w*)\b/i],
  ["Bowling", /\bbowling\b/i],
  ["Mini golf", /\b(?:mini(?:ature)? golf|putt putt)\b/i],
  ["Aquarium", /\baquariums?\b/i],
  ["Zoo", /\bzoos?\b/i],
  ["Museum", /\bmuseums?\b/i],
  ["Movie theater", /\b(?:movie theater|cinema|movies)\b/i],
  ["Live performance", /\b(?:performing arts|theatre|playhouse|concert hall)\b/i],
  ["Escape room", /\bescape rooms?\b/i],
  ["Ice skating", /\bice skating\b/i],
];
function activity(item, event = "") {
  const text = [item.name, item.primaryType || item.primary_type, ...(Array.isArray(item.tags) ? item.tags : [])].join(" ").replace(/[_-]/g," ");
  return activities.find(([,pattern]) => pattern.test(event))?.[0] ||
    activities.find(([,pattern]) => pattern.test(text))?.[0] || "";
}

export function cleanVotePreference(value) {
  if (typeof value !== "string") return "";
  return value.slice(0, 240).replace(/https?:\/\/\S+|\S+@\S+|\+?\d[\d ().-]{8,}\d/gi, " ")
    .replace(/[\u0000-\u001f<>|`]/g, " ").replace(/\s+/g, " ").trim().slice(0, 140);
}

function waterfront(item) {
  // "Tampa Bay" in a business name alone isn't evidence of water frontage.
  return /\b(?:waterfront|riverfront|bayfront|beachfront|lakefront|dockside|oceanfront)\b/i.test(
    [item.name, ...(Array.isArray(item.tags) ? item.tags : [])].join(" ").replace(/[_-]/g, " "));
}

export function voteFit(seed, { eventName = "", preference = "", excludeIds = [] } = {}) {
  const omitted = new Set(excludeIds);
  // Do not turn "no boats" into a requirement to find another cruise.
  const wants = preference.replace(/\b(?:no|not|without|avoid|skip)\b[^,.;]*/gi, " ");
  const dinner = /\b(?:dinner|dining|restaurants?|food|lunch|brunch|pizza|sushi|seafood)\b/i.test(wants);
  const requested = activity({}, wants);
  const avoid = activity({}, preference.match(/\b(?:no|not|without|avoid|skip)\s+([^,.;]+)/i)?.[1] || "");
  const original = activity(seed, eventName);
  const kind = requested || (dinner || original === avoid ? "" : original);
  const food = dinner && !requested;
  const close = /\bwithin (\d{1,2}(?:\.\d+)?) (?:mi|miles?)\b/i.exec(preference);
  const family = /\b(?:kids?|children|family)\b/i.test(wants);
  const water = /\bwaterfront\b/i.test(wants);
  const cheaper = /\b(?:lower price|cheaper|less expensive)\b/i.test(wants);
  const cuisine = wants.match(/\b(sushi|seafood|pizza|brunch)\b/i)?.[1];
  const category = food ? "food" : requested && requested !== original ? "attractions" : seed.category;
  function accepts(item) {
    if (omitted.has(item.id || item.place_id)) return false;
    if (kind && activity(item) !== kind) return false;
    if (!kind && avoid && activity(item) === avoid) return false;
    if (food && item.category !== "food") return false;
    if (cuisine && ![item.name, item.primaryType || item.primary_type, ...(item.cuisines || [])].join(" ").toLowerCase().includes(cuisine.toLowerCase())) return false;
    if (water && !waterfront(item)) return false;
    if (family && !extractPlaceVibes(item).has("family")) return false;
    if (close) {
      const distance = groupMiles(seed, item);
      if (distance == null || distance > Number(close[1])) return false;
    }
    if (cheaper) {
      const price = item.priceLevel ?? item.signals?.priceNum;
      const base = seed.priceLevel ?? seed.signals?.priceNum;
      if (!Number.isInteger(price) || !Number.isInteger(base) || price >= base) return false;
    }
    if (item.kind === "experience" && (seed.kind === "place" || seed.place_id)) {
      const city = seed.city || seed.postal_city || seed.locality;
      if (!city || !item.city || city.toLowerCase() !== item.city.toLowerCase()) return false;
    }
    return true;
  }
  return { accepts, category, kind, food };
}

// Explanations come from the selected row, never unrestricted model prose.
export function voteReason(item) {
  const type = (item.primaryType || "").replace(/_/g," ");
  const label = activity(item) || (item.kind === "experience" ? "Tour" : type || item.category || "Local pick");
  const facts = [label.charAt(0).toUpperCase() + label.slice(1)];
  if (waterfront(item)) facts.push("waterfront");
  if (item.tags?.includes("family")) facts.push("family friendly");
  if (Number.isFinite(item.durationMin)) facts.push(item.durationMin + " min");
  if (Number.isFinite(item.distMi)) facts.push(item.distMi.toFixed(1) + " mi away");
  else if (item.city) facts.push(item.city);
  return facts.join(" · ").slice(0, 76);
}
