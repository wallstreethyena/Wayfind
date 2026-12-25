// lib/plannerLocalInventory.js — SERVER-ONLY local first-party inventory
// reader for Wayfind Planner (`app/api/planner/route.js`).
//
// Ensures `/api/planner` always has grounded, verified Wayfind places and
// seasonal events even when Supabase `wf_events` or `wf_inventory` is
// temporarily unreachable or unconfigured (e.g. offline CI / degraded mode),
// without ever inventing venues, dates, or prices.
//
// Never import this module from any `"use client"` component.

import { readFileSync } from "node:fs";
import path from "node:path";
import { CHRISTMAS_PUBLISHED_RESEARCH } from "./christmasResearch.js";
import { parseCityState } from "./trips.js";
import { toRegularOpeningHours } from "./ownedHours.js";

// Read from the working folder, never `new URL(..., import.meta.url)`: the bundler turns that into a web asset path,
// so on the live site this file never opened and Santa planned without Wayfind's own 500 places (found 2026-12-24).
// next.config.js ships the file with every route that reads it.
const ATLAS_FILE = "data/atlas/editorial-cards.json";

const KNOWN_FL_CITIES = [
  "North Redington Beach",
  "Warm Mineral Springs",
  "Lake Buena Vista",
  "Altamonte Springs",
  "Fort Lauderdale",
  "West Palm Beach",
  "Bradenton Beach",
  "University Park",
  "Waterside Place",
  "Lakewood Ranch",
  "St. Petersburg",
  "St Petersburg",
  "St. Pete Beach",
  "St Pete Beach",
  "St. Augustine",
  "Wesley Chapel",
  "Holmes Beach",
  "Longboat Key",
  "Jacksonville",
  "Coral Gables",
  "Winter Park",
  "Miami Beach",
  "Myakka City",
  "Celebration",
  "Siesta Key",
  "Fort Myers",
  "North Port",
  "Anna Maria",
  "Clearwater",
  "Mount Dora",
  "Kissimmee",
  "Bradenton",
  "Sarasota",
  "Key West",
  "Palmetto",
  "Ellenton",
  "Orlando",
  "Parrish",
  "Nokomis",
  "Sanford",
  "Dunedin",
  "Brandon",
  "Venice",
  "Naples",
  "Osprey",
  "Cortez",
  "Duette",
  "Tampa",
  "Miami",
  "Largo",
];

export function inferFloridaCityFromAddress(address = "") {
  const addr = String(address || "").trim();
  if (!addr) return null;
  const parsed = parseCityState({ address: addr });
  if (parsed && parsed.city) return parsed.city;

  for (const city of KNOWN_FL_CITIES) {
    const escaped = city.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const rx = new RegExp(`(?:^|[,\\s.])${escaped}(?=\\s*,\\s*(?:FL|Florida)\\b|\\s*$)`, "i");
    if (rx.test(addr)) return city;
  }

  const generic = /,\s*([A-Za-z .'-]{2,32})\s*,\s*(?:FL|Florida)\b/i.exec(addr);
  if (generic) return generic[1].trim();
  return null;
}

let cachedAtlasRows = null;

function loadAtlasPlaces() {
  if (cachedAtlasRows) return cachedAtlasRows;
  try {
    const raw = JSON.parse(readFileSync(path.join(process.cwd(), ATLAS_FILE), "utf8"));
    if (!Array.isArray(raw)) {
      cachedAtlasRows = [];
      return cachedAtlasRows;
    }
    cachedAtlasRows = raw
      .filter((row) => row && row.placeId && row.name)
      .map((row) => {
        const address = String(row.address || "").trim();
        const parsed = parseCityState({ address });
        const city = row.city || inferFloridaCityFromAddress(address);
        const cat = String(row.category || "Place");
        const oh = typeof row.hours === "string" && row.hours.trim()
          ? toRegularOpeningHours(row.hours)
          : (row.hours && typeof row.hours === "object" ? row.hours : null);
        return {
          id: String(row.placeId),
          placeId: String(row.placeId),
          name: String(row.name),
          address,
          city: city || null,
          state: parsed.state || "FL",
          category: cat === "food" ? "Restaurant" : cat,
          type: cat === "food" ? "Restaurant" : cat,
          tags: [cat, row.knownFor, row.foodMove ? "food" : null].filter(Boolean),
          editorialCard: { vibeCheck: row.vibeCheck, bestFor: row.bestFor, knownFor: row.knownFor, whyGo: row.whyGo },
          url: row.officialWebsite || null,
          phone: row.phone || null,
          why_go: row.whyGo || row.vibeCheck || null,
          weekdayDescriptions:
            oh && Array.isArray(oh.weekdayDescriptions) && oh.weekdayDescriptions.length
              ? oh.weekdayDescriptions
              : null,
          oh,
        };
      });
    return cachedAtlasRows;
  } catch (error) {
    // Still answer from the database, but say so: a silent empty list hid this for weeks.
    console.error("planner atlas places unavailable:", error?.message || error);
    cachedAtlasRows = [];
    return cachedAtlasRows;
  }
}

export function getPublishedChristmasResearchRows() {
  return Array.isArray(CHRISTMAS_PUBLISHED_RESEARCH) ? CHRISTMAS_PUBLISHED_RESEARCH : [];
}

let phonesById = null;

/**
 * The phone number Wayfind's own place notes hold, as { label: "(941) 351-8000", href: "tel:+19413518000" }, or null.
 * "Call first" is only useful with a number to call, and a number is never looked up or guessed.
 */
export function firstPartyCall(placeId) {
  if (!phonesById) phonesById = new Map(loadAtlasPlaces().filter((row) => row.phone).map((row) => [row.id, row.phone]));
  const digits = String(phonesById.get(String(placeId || "")) || "").replace(/\D/g, "").replace(/^1(?=\d{10}$)/, "");
  if (digits.length !== 10) return null;
  return { label: `(${digits.slice(0, 3)}) ${digits.slice(3, 6)}-${digits.slice(6)}`, href: `tel:+1${digits}` };
}

export function getFirstPartyAtlasPlaces() {
  return loadAtlasPlaces();
}
