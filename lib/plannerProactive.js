// lib/plannerProactive.js — Context-aware, non-spammy proactive offer selector
// for Wayfind Planner.
//
// Offers help in high-signal moments:
//   - On a place page / open detail: NO floating offer (owner 2026-12-07: "I don't
//     like the way this floats, we need a better option to introduce this"). The
//     place sheet carries its own "Build a day around this" card in the page
//     (app/components/sheets/Detail.js, `placeDayOffer` below), and no other
//     unsolicited offer may float over a place either.
//   - On a city page: "Tell me how long you're here. I'll build the trip."
//   - On Christmas (/christmas-in-florida): "Give me your dates. I'll build your Christmas plan."
//   - On an itinerary: "This trip can run tighter. I'll optimize it."
//   - With 3+ unassigned saves/stops: "I'll sort these into days and cut the driving."
//
// Voice (owner 2026-11-19): the host speaks with confidence. Offers are
// statements, never permission questions ("Want me to...?"). Locked by
// scripts/test-host-confident-voice.mjs.
//
// Anti-spam protections:
//   - Session cap: one unsolicited interruption per visit across every surface
//     (lib/interruptionBudget.js, owner rule 2026-11-25), so at most ONE offer
//   - Per-kind suppression once shown or dismissed in the session
//   - Never shown on reserved paths (/api, /go, /oauth, /embed, /share, /group-plans, /trips)

import { LANDING_CITIES, COVERED_CITIES } from "./landingCities.js";
import { canInterrupt, claimInterruption, MAX_INTERRUPTIONS_PER_SESSION } from "./interruptionBudget.js";

export const PROACTIVE_STORAGE_KEY = "wf_planner_proactive_v1";
export const MAX_PROACTIVE_OFFERS_PER_SESSION = MAX_INTERRUPTIONS_PER_SESSION;

const RESERVED_PREFIXES = ["/api", "/go", "/oauth", "/embed", "/share", "/group-plans", "/trips", "/partners"];

function cleanPath(pathname) {
  const s = String(pathname || "/").split(/[?#]/)[0].replace(/\/+$/, "");
  return s || "/";
}

function isReservedPath(pathname) {
  return RESERVED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(prefix + "/"));
}

export function extractCityFromPath(pathname) {
  const p = cleanPath(pathname);
  const parts = p.split("/").filter(Boolean);
  for (const seg of parts) {
    const slug = seg.toLowerCase();
    if (COVERED_CITIES[slug] || LANDING_CITIES[slug]) {
      const entry = COVERED_CITIES[slug] || LANDING_CITIES[slug];
      return { slug, name: entry.name, state: entry.state };
    }
  }
  return null;
}

export function readProactiveState(storage) {
  if (!storage || typeof storage.getItem !== "function") {
    return { count: 0, shown: {}, dismissedAll: false };
  }
  try {
    const parsed = JSON.parse(storage.getItem(PROACTIVE_STORAGE_KEY) || "null");
    if (!parsed || typeof parsed !== "object") return { count: 0, shown: {}, dismissedAll: false };
    return {
      count: Number(parsed.count) || 0,
      shown: parsed.shown && typeof parsed.shown === "object" ? parsed.shown : {},
      dismissedAll: parsed.dismissedAll === true,
    };
  } catch {
    return { count: 0, shown: {}, dismissedAll: false };
  }
}

export function recordProactiveShown(storage, kind) {
  if (!storage || typeof storage.setItem !== "function" || !kind) return;
  claimInterruption(storage, "planner_" + kind);
  const cur = readProactiveState(storage);
  const next = {
    count: cur.count + 1,
    shown: { ...cur.shown, [kind]: 1 },
    dismissedAll: cur.dismissedAll,
  };
  try {
    storage.setItem(PROACTIVE_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore storage quota errors
  }
}

export function dismissProactiveOffers(storage, kind = null) {
  if (!storage || typeof storage.setItem !== "function") return;
  const cur = readProactiveState(storage);
  // Explicit user dismissal suppresses further unsolicited nudges for this session
  const next = {
    count: cur.count,
    shown: kind ? { ...cur.shown, [kind]: 1 } : cur.shown,
    dismissedAll: true,
  };
  try {
    storage.setItem(PROACTIVE_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // ignore
  }
}

export function christmasPlanPrompt(city) {
  return city
    ? `Build a Christmas weekend itinerary in ${city} with the best lights and food.`
    : "I want to plan a Florida Christmas trip. Help me pick dates and build the itinerary.";
}

// The place sheet's own in-page planner card: same words the floating offer
// used, now a calm card the visitor scrolls to. Pure, so the sheet and the
// tests read one source.
export function placeDayOffer(place) {
  const placeName = place && place.name ? String(place.name) : "";
  const cityName = place && place.city ? String(place.city) : "";
  return {
    kind: "place",
    message: "This spot deserves a whole day. I'll build it.",
    ctaLabel: "Build a day around this",
    seedPrompt: placeName
      ? `Build a day around ${placeName}${cityName ? ` in ${cityName}` : ""} with great food nearby and minimal driving.`
      : "Build a full day around this spot with food nearby and minimal driving.",
    city: cityName || null,
  };
}

/**
 * Pure selector returning a contextual offer `{ kind, message, ctaLabel, seedPrompt, city }`
 * or `null` when suppressed or when no high-signal context applies.
 */
export function selectProactivePlannerOffer({
  pathname = "/",
  screen = "",
  activePlace = null,
  activeTrip = null,
  unassignedSaveCount = 0,
  storage = null,
} = {}) {
  const p = cleanPath(pathname);
  // Event detail pages give visitors their own planner button below the map.
  // The city in an event URL should never trigger a timed overlay there.
  if (isReservedPath(p) || /^\/events\/[^/]+\/[^/]+$/.test(p)) return null;
  const state = readProactiveState(storage);
  if (state.dismissedAll || state.count >= MAX_PROACTIVE_OFFERS_PER_SESSION) return null;
  // Another surface may already have used this visit's one interruption.
  // No usable sessionStorage fails CLOSED: without a record we cannot keep the cap.
  if (!canInterrupt(storage)) return null;

  // 1. Place context (/p/<id>, /places/<id>, or open detail sheet): nothing
  // floats over a place. The offer lives inside the place sheet (placeDayOffer).
  const isPlaceRoute = p.startsWith("/p/") || p.startsWith("/places/") || Boolean(activePlace && activePlace.name);
  if (isPlaceRoute) return null;

  // 2. Unassigned saves / undated trip stops (3+)
  if (Number(unassignedSaveCount) >= 3 && !state.shown.unassigned_saves) {
    const cityHint = activeTrip && activeTrip.city ? activeTrip.city : "";
    return {
      kind: "unassigned_saves",
      message: "I'll sort these into days and cut the driving.",
      ctaLabel: "Organize these into days",
      seedPrompt: cityHint
        ? `Organize my saved ${cityHint} stops into days and reduce the driving.`
        : "Organize my saved stops into logical days and reduce the driving.",
      city: cityHint || null,
    };
  }

  // 3. Open itinerary screen
  if ((p === "/itinerary" || screen === "itinerary") && activeTrip && Array.isArray(activeTrip.items) && activeTrip.items.length >= 2 && !state.shown.itinerary) {
    return {
      kind: "itinerary",
      message: "This trip can run tighter. I'll optimize it.",
      ctaLabel: "Optimize this trip",
      seedPrompt: `Optimize my ${activeTrip.title || activeTrip.city || "current"} trip to cut driving and balance each day.`,
      city: activeTrip.city || null,
      activeTripKey: activeTrip.key || null,
    };
  }

  // 4. Christmas hub (/christmas-in-florida)
  if ((p === "/christmas-in-florida" || p.startsWith("/christmas-in-florida/")) && !state.shown.christmas) {
    const subCity = extractCityFromPath(p);
    return {
      kind: "christmas",
      message: "Give me your dates. I'll build your Christmas plan.",
      ctaLabel: "Build Christmas plan",
      seedPrompt: christmasPlanPrompt(subCity?.name),
      city: subCity ? subCity.name : null,
    };
  }

  // 5. City browse pages (/things-to-do/orlando, /restaurants/sarasota, /florida/tampa, etc.)
  const city = extractCityFromPath(p);
  if (city && !state.shown.city) {
    return {
      kind: "city",
      message: "Tell me how long you're here. I'll build the trip.",
      ctaLabel: `Plan ${city.name}`,
      seedPrompt: `We are visiting ${city.name} for a weekend. Build a great day by day itinerary with minimal driving.`,
      city: city.name,
    };
  }

  return null;
}


// A visitor lands on a row of ticket picks whose buttons are the reason they
// came (live 2026-11-13 & 2026-11-23: on mobile the proactive Santa offer sat
// over the first card's button seconds after landing). Since #2734 shows the
// picks row to every visitor (Google, organic, and Meta), hold the unsolicited
// offer whenever the picks row is visible on screen, not only on Meta landings.
// 2026-11-26 (owner, mobile clutter): the hero's own Ask Santa button
// ([data-santa-ask]) holds it too, so a phone screen never shows two Santa
// calls to action at once. The loader also hides an offer already shown
// while either target scrolls back into view.
export const PROACTIVE_CLEAR_SELECTOR = "[data-top-picks],[data-santa-ask]";
function onScreen(el, vh) {
  if (!el || typeof el.getBoundingClientRect !== "function") return false;
  const r = el.getBoundingClientRect();
  if (!r || !(r.height > 0)) return false;
  return r.bottom > 0 && (!vh || r.top < vh);
}
export function proactiveWaitsForAdPicks(doc, viewportHeight) {
  try {
    if (!doc || !doc.documentElement || typeof doc.querySelector !== "function") return false;
    const vh = Number(viewportHeight) > 0 ? Number(viewportHeight) : 0;
    const els = typeof doc.querySelectorAll === "function"
      ? Array.from(doc.querySelectorAll(PROACTIVE_CLEAR_SELECTOR))
      : PROACTIVE_CLEAR_SELECTOR.split(",").map((sel) => doc.querySelector(sel));
    return els.some((el) => onScreen(el, vh));
  } catch {
    return false;
  }
}
