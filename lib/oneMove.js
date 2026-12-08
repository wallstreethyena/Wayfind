// One Move: turn a few taps into one pick.
//
// This module does not rank and does not read or write the Wayfind Score.
// Places, events, and experiences stay in the order their existing sources
// already returned. Filters remove rows. They never reorder a source.
// A booking link is attached only by an existing resolver. No match means
// no link.

import { intentRadiusMi } from "./momentIntents.js";
import { eventTicketCta } from "./eventTicketDeals.js";
import { commerceHref } from "./commerce.js";
import { placeProductHref } from "./placeProductHref.js";
import { isNeverBookable } from "./affiliates.js";
import { placePath } from "./placePaths.js";

export const ONE_MOVE_COPY = Object.freeze({
  title: "One move",
  dek: "Tell us the mood. Get your one move.",
  mood: "How does it feel?",
  chill: "Chill",
  balanced: "Balanced",
  lively: "Lively",
  close: "Close by",
  middle: "A short ride",
  drive: "Worth the drive",
  with: "Who is with you?",
  solo: "Solo",
  date: "Date",
  friends: "Friends",
  family: "Family",
  when: "When?",
  now: "Now",
  tonight: "Tonight",
  weekend: "This weekend",
  budget: "Budget",
  free: "Free",
  dollar1: "$",
  dollar2: "$$",
  dollar3: "$$$",
  textLabel: "Anything else?",
  textPlaceholder: "Optional, like a quiet dinner",
  go: "Show my pick",
  why: "Why this",
  next: "Not this, next",
  change: "Change my answers",
  empty: "Nothing fits all of that right now",
  relaxBudget: "Any budget",
  relaxRadius: "Widen the area",
  list: "See the full list",
  off: "One move is turned off.",
  home: "Back to Wayfind",
  loading: "Finding one pick",
  checking: "Checking booking options",
  sample: "Preview sample. This is not a live pick.",
  noCta: "No booking partner for this one.",
  bookExperience: "Book this",
  bookPlace: "Book a tour",
  bookEvent: "Get tickets",
  details: "See details",
  disclosure: "We may earn a commission if you book. Rankings stay the same.",
  classic: "Use Surprise me instead",
  city: "Which city?",
  location: "Use my location",
  error: "We could not load picks just now.",
  tooFar: "Too far",
  notVibe: "Not my vibe",
  pricey: "Too pricey",
  been: "Been there",
  reason: "Why not?",
  open: "Open now",
  closeBtn: "Close",
  kindPlace: "Place",
  kindEvent: "Event",
  kindExperience: "Experience",
});

export const ONE_MOVE_CITIES = Object.freeze([
  Object.freeze({ name: "Sarasota", lat: 27.3364, lng: -82.5307 }),
  Object.freeze({ name: "Bradenton", lat: 27.4989, lng: -82.5748 }),
  Object.freeze({ name: "St. Petersburg", lat: 27.7676, lng: -82.6403 }),
  Object.freeze({ name: "Tampa", lat: 27.9506, lng: -82.4572 }),
]);

const LIST_PATH = Object.freeze({
  datenight: "/date-night",
  familyfun: "/family",
  friends: "/things-to-do",
  nightout: "/tonight",
  entertainment: "/things-to-do",
  cozyindoor: "/things-to-do",
  outdoors: "/things-to-do",
  eatnow: "/restaurants",
  brunch: "/restaurants",
});

const CITY_GROUPS = Object.freeze([
  Object.freeze(["sarasota", "bradenton", "siesta key", "longboat key", "lakewood ranch", "anna maria", "palmetto", "venice", "osprey", "nokomis", "parrish"]),
  Object.freeze(["tampa", "st petersburg", "saint petersburg", "st pete", "clearwater", "brandon", "largo", "pinellas park"]),
]);

const ADULT = /\b(bar|night\s?club|brewery|winery|casino|strip club|liquor)\b/i;
const FOOD = /\b(food|eat|dinner|lunch|hungry|restaurant|taco|pizza|sushi)\b/i;
const BRUNCH = /\b(brunch|breakfast)\b/i;

function pickEnum(value, allowed, fallback) {
  return allowed.includes(value) ? value : fallback;
}

export function addDays(iso, n) {
  const [y, m, d] = String(iso || "").split("-").map(Number);
  if (!y || !m || !d) return "";
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  const month = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const day = String(dt.getUTCDate()).padStart(2, "0");
  return dt.getUTCFullYear() + "-" + month + "-" + day;
}

export function weekday(iso) {
  const [y, m, d] = String(iso || "").split("-").map(Number);
  if (!y || !m || !d) return -1;
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
}

export function normCity(value) {
  return String(value || "").toLowerCase().replace(/\./g, "").split(",")[0].replace(/\s+/g, " ").trim();
}

function sameCity(a, b) {
  if (!a || !b) return false;
  return a === b || a.includes(b) || b.includes(a);
}

function cityGroup(name) {
  return CITY_GROUPS.find((group) => group.some((city) => sameCity(name, city))) || null;
}

export function cityNear(eventCity, visitorCity, distance) {
  const eventName = normCity(eventCity);
  const visitor = normCity(visitorCity);
  if (!eventName || !visitor) return false;
  if (sameCity(eventName, visitor)) return true;
  if (distance === "close") return false;
  const group = cityGroup(visitor);
  return !!(group && group.some((city) => sameCity(eventName, city)));
}

export function radiusMiFor(intent, distance) {
  const base = intentRadiusMi(intent);
  const scale = distance === "close" ? 0.5 : distance === "drive" ? 1.5 : 1;
  const scaled = Math.round(base * scale * 10) / 10;
  return Math.min(60, scaled);
}

export function intentFromVibe(input = {}) {
  const energy = pickEnum(input.energy, ["chill", "balanced", "lively"], "balanced");
  const distance = pickEnum(input.distance, ["close", "middle", "drive"], "middle");
  const company = pickEnum(input.company, ["solo", "date", "friends", "family"], "solo");
  const when = pickEnum(input.when, ["now", "tonight", "weekend"], "tonight");
  const budget = pickEnum(String(input.budget || ""), ["free", "1", "2", "3"], "2");
  const text = String(input.text || "").slice(0, 140);
  const hour = Number.isFinite(input.hour) ? input.hour : null;
  const clear = input.clear === true;
  let intent = "entertainment";
  if (company === "date") intent = "datenight";
  else if (company === "family") intent = "familyfun";
  else if (company === "friends") intent = "friends";
  else if (energy === "lively" && (when === "tonight" || (when === "now" && hour != null && hour >= 17))) intent = "nightout";
  else if (energy === "lively") intent = "entertainment";
  else if (energy === "chill") intent = clear ? "outdoors" : "cozyindoor";
  else if (when === "tonight") intent = "nightout";
  const food = company !== "family" && BRUNCH.test(text) ? "brunch" : (company !== "family" && FOOD.test(text) ? "eatnow" : null);
  if (food) intent = food;
  return {
    intent,
    radiusMi: radiusMiFor(intent, distance),
    energy,
    distance,
    company,
    when,
    budget,
    text,
    clear,
  };
}

export function searchSpec(intent) {
  switch (intent) {
    case "datenight": return { cat: "food", keyword: "dinner" };
    case "familyfun": return { cat: "attractions", keyword: "family" };
    case "friends": return { cat: "attractions", keyword: "" };
    case "nightout": return { cat: "nightlife", keyword: "" };
    case "cozyindoor": return { cat: "attractions", keyword: "museum" };
    case "outdoors": return { cat: "attractions", keyword: "park" };
    case "brunch": return { cat: "food", keyword: "breakfast" };
    case "eatnow": return { cat: "food", keyword: "" };
    default: return { cat: "attractions", keyword: "" };
  }
}

export function partnerIntent(vibe) {
  if (!vibe) return "best-of";
  if (vibe.when === "tonight" || vibe.intent === "nightout") return "tonight";
  if (vibe.budget === "free" || vibe.budget === "1") return "budget";
  if (vibe.intent === "familyfun") return "family";
  if (vibe.intent === "datenight") return "date-night";
  if (vibe.intent === "cozyindoor" || vibe.intent === "outdoors") return "hidden-gems";
  return "best-of";
}

export function listHref(intent, city) {
  const path = LIST_PATH[intent] || "/nearby";
  const name = normCity(city);
  if (!name) return path;
  const label = String(city || "").split(",")[0].trim();
  return path + "?city=" + encodeURIComponent(label);
}

function safePhoto(value) {
  const s = String(value || "").trim();
  if (!s || s.length > 500 || s.startsWith("//")) return "";
  if (s.startsWith("/")) return s;
  try {
    const url = new URL(s);
    if (url.protocol !== "https:") return "";
    if (url.pathname.includes("/tours/")) return "";
    return s;
  } catch (e) {
    return "";
  }
}

function priceLevelOf(raw) {
  if (Number.isInteger(raw?.priceNum)) return raw.priceNum;
  if (Number.isInteger(raw?.priceLevel)) return raw.priceLevel;
  if (raw?.price === "Free") return 0;
  if (typeof raw?.price === "string" && /^\$+$/.test(raw.price)) return raw.price.length;
  return null;
}

function normalizePlace(raw) {
  const sourceId = String(raw?.id || "").trim();
  const name = String(raw?.name || "").trim();
  if (!sourceId || !name) return null;
  const dist = Number(raw.distMi);
  return {
    kind: "place",
    id: "place:" + sourceId,
    sourceId,
    name: name.slice(0, 140),
    photo: safePhoto(raw.photo),
    distMi: Number.isFinite(dist) ? dist : null,
    openNow: raw.openNow === true ? true : raw.openNow === false ? false : null,
    priceLevel: priceLevelOf(raw),
    types: Array.isArray(raw.types) ? raw.types.map((t) => String(t)).slice(0, 12) : [],
    category: raw.category === "beach" ? "beach" : "",
    primaryType: typeof raw.primaryType === "string" ? raw.primaryType : (typeof raw.primary_type === "string" ? raw.primary_type : ""),
    city: normCity(raw.address),
    product: raw.product || null,
  };
}

function normalizeEvent(raw) {
  if (!raw || raw.guide || raw.hub) return null;
  const sourceId = String(raw.slug || raw.sourceId || "").trim();
  const name = String(raw.name || raw.short_title || raw.event_name || "").trim();
  if (!sourceId || !name) return null;
  const href = typeof raw.href === "string" && raw.href.startsWith("/florida-events/")
    ? raw.href
    : "/florida-events/" + encodeURIComponent(sourceId);
  return {
    kind: "event",
    id: "event:" + sourceId,
    sourceId,
    name: name.slice(0, 140),
    photo: safePhoto(raw.image || raw.hero_image),
    city: String(raw.city || ""),
    day: String(raw.day || "").slice(0, 10),
    href,
    free: raw.is_free === true || raw.free === true,
  };
}

function normalizeExperience(raw) {
  const code = String(raw?.code || raw?.offerId || "").trim();
  const name = String(raw?.title || raw?.name || "").trim();
  if (!/^[A-Za-z0-9]+$/.test(code) || !name) return null;
  const fromPrice = Number(raw.fromPrice);
  return {
    kind: "experience",
    id: "exp:" + code,
    sourceId: code,
    offerId: code,
    name: name.slice(0, 140),
    photo: safePhoto(raw.image),
    fromPrice: Number.isFinite(fromPrice) && fromPrice > 0 ? fromPrice : null,
    city: String(raw.city || ""),
    types: [],
  };
}

function familyOk(item, company) {
  if (company !== "family") return true;
  const blob = (item.name + " " + (item.types || []).join(" ")).toLowerCase();
  return !ADULT.test(blob);
}

function budgetOk(item, budget) {
  if (budget === "3") return true;
  if (item.kind === "experience") {
    if (budget === "free") return false;
    if (item.fromPrice == null) return budget === "2";
    if (budget === "1") return item.fromPrice <= 40;
    return item.fromPrice <= 120;
  }
  if (item.kind === "event") {
    if (item.free === true) return true;
    if (budget === "free" || budget === "1") return false;
    return true;
  }
  if (budget === "free") return item.priceLevel === 0;
  if (budget === "1") return item.priceLevel != null && item.priceLevel <= 1;
  return item.priceLevel == null || item.priceLevel <= 2;
}

function openOk(item, when) {
  if (item.kind !== "place") return true;
  if (when === "weekend") return true;
  if (when === "now") return item.openNow === true;
  return item.openNow !== false;
}

function radiusOk(item, radiusMi) {
  if (item.kind !== "place") return true;
  return Number.isFinite(item.distMi) && item.distMi <= radiusMi + 0.05;
}

function eventWhenOk(item, when, today) {
  if (item.kind !== "event") return true;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(item.day || "") || !/^\d{4}-\d{2}-\d{2}$/.test(today || "")) return false;
  if (when === "weekend") {
    const end = addDays(today, 7);
    const day = weekday(item.day);
    return item.day >= today && item.day <= end && (day === 0 || day === 6);
  }
  return item.day === today;
}

function eventCityOk(item, city, distance) {
  if (item.kind !== "event") return true;
  return cityNear(item.city, city, distance);
}

function keep(item, vibe, today, city) {
  if (!item) return false;
  return familyOk(item, vibe.company)
    && budgetOk(item, vibe.budget)
    && openOk(item, vibe.when)
    && radiusOk(item, vibe.radiusMi)
    && eventWhenOk(item, vibe.when, today)
    && eventCityOk(item, city, vibe.distance);
}

function interleave(events, experiences, places, when) {
  const eventFirst = when === "now" || when === "tonight";
  const lanes = eventFirst ? [events, experiences, places] : [experiences, places, events];
  const out = [];
  const n = Math.max(0, ...lanes.map((lane) => lane.length));
  for (let i = 0; i < n; i++) {
    for (const lane of lanes) if (lane[i]) out.push(lane[i]);
  }
  return out;
}

export function buildPool(sources, vibe, { today = "", city = "" } = {}) {
  const plan = vibe || intentFromVibe({});
  const places = (Array.isArray(sources?.places) ? sources.places : []).map(normalizePlace).filter((item) => keep(item, plan, today, city));
  const events = (Array.isArray(sources?.events) ? sources.events : []).map(normalizeEvent).filter((item) => keep(item, plan, today, city));
  const experiences = (Array.isArray(sources?.experiences) ? sources.experiences : []).map(normalizeExperience).filter((item) => keep(item, plan, today, city));
  return interleave(events, experiences, places, plan.when);
}

export function choosePick(ordered, rejectedIds = []) {
  const skip = new Set((rejectedIds || []).map(String));
  return (ordered || []).find((item) => item && item.id && !skip.has(String(item.id))) || null;
}

export function nextAfterReject(ordered, rejectedIds, rejectedId) {
  const nextRejected = (rejectedIds || []).map(String);
  if (rejectedId) nextRejected.push(String(rejectedId));
  return { rejectedIds: nextRejected, pick: choosePick(ordered, nextRejected) };
}

export function whyLine(pick, vibe) {
  if (!pick || !vibe) return "";
  const when = vibe.when === "now" ? "right now" : vibe.when === "weekend" ? "this weekend" : "tonight";
  const where = vibe.distance === "close" ? "close by" : vibe.distance === "drive" ? "a little farther out" : "a short ride away";
  const who = vibe.company === "date" ? "for two" : vibe.company === "friends" ? "for a group" : vibe.company === "family" ? "for a family" : "for you";
  let lead = "It fits";
  if (pick.kind === "event") lead = "It is happening";
  else if (pick.kind === "experience") lead = "You can book it";
  else if (pick.openNow === true) lead = "It is open";
  return lead + " " + when + ", " + where + ", " + who + ".";
}

export function cleanWhy(text) {
  let s = String(text || "")
    .replace(/[\u2012\u2013\u2014\u2015\u2212]/g, ", ")
    .replace(/\s+-\s+/g, ", ")
    .replace(/-/g, " ");
  s = s.replace(/\s+/g, " ").trim();
  if (!s || s.length < 8) return "";
  if (/\d+(?:\.\d+)?\s*\/\s*10/.test(s)) return "";
  if (/https?:|www\./i.test(s)) return "";
  return s.slice(0, 180);
}

export function milesLabel(distMi) {
  if (!Number.isFinite(distMi)) return "";
  const n = distMi < 10 ? Math.round(distMi * 10) / 10 : Math.round(distMi);
  return n + (n === 1 ? " mile away" : " miles away");
}

export function kindLabel(kind) {
  if (kind === "event") return ONE_MOVE_COPY.kindEvent;
  if (kind === "experience") return ONE_MOVE_COPY.kindExperience;
  return ONE_MOVE_COPY.kindPlace;
}

export function ctaForPick(pick) {
  if (!pick || !pick.kind) return null;
  if (pick.kind === "event") {
    const cta = eventTicketCta(pick.sourceId, { surface: "one_move" });
    if (!cta || typeof cta.href !== "string" || !cta.href.startsWith("/api/")) return null;
    return { href: cta.href, label: ONE_MOVE_COPY.bookEvent, partner: String(cta.provider || "") };
  }
  if (pick.kind === "experience") {
    const offerId = String(pick.offerId || "").trim();
    if (!/^[A-Za-z0-9]+$/.test(offerId)) return null;
    const href = commerceHref({
      provider: "viator",
      offerId,
      surface: "one_move",
      contentId: String(pick.sourceId || offerId),
    });
    if (!href || !href.startsWith("/api/commerce/go")) return null;
    return { href, label: ONE_MOVE_COPY.bookExperience, partner: "viator" };
  }
  if (pick.kind === "place") {
    if (isNeverBookable({
      name: pick.name,
      types: pick.types,
      category: pick.category,
      primaryType: pick.primaryType,
    })) return null;
    const href = placeProductHref(pick.product || null, {
      city: "",
      kind: "",
      surface: "one_move",
      contentId: pick.sourceId || pick.id,
    });
    if (!href || !href.startsWith("/api/")) return null;
    return { href, label: ONE_MOVE_COPY.bookPlace, partner: "viator" };
  }
  return null;
}

export function detailHref(pick) {
  if (!pick) return null;
  if (pick.kind === "place" && pick.sourceId && !String(pick.sourceId).startsWith("preview-")) return placePath(pick.sourceId);
  if (pick.kind === "event" && typeof pick.href === "string" && pick.href.startsWith("/florida-events/")) return pick.href;
  return null;
}

export function previewOrdered(today = "2026-12-04") {
  const vibe = intentFromVibe({
    energy: "balanced",
    distance: "middle",
    company: "date",
    when: "weekend",
    budget: "3",
  });
  let saturday = today;
  for (let i = 0; i <= 7; i++) {
    const day = addDays(today, i);
    const wd = weekday(day);
    if (wd === 6 || wd === 0) { saturday = day; break; }
  }
  return buildPool({
    experiences: [{ code: "108117P1", title: "Sarasota mangrove kayak tour", fromPrice: 89 }],
    places: [{ id: "preview-garden", name: "A quiet garden", distMi: 2, openNow: true, priceNum: 2, types: ["park"], address: "Sarasota, FL" }],
    events: [{ slug: "preview-market", name: "A local market", city: "Sarasota", day: saturday }],
  }, vibe, { today, city: "Sarasota" });
}
