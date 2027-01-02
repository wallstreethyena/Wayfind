// lib/openPlaceFacts.js — SERVER-ONLY. Basic facts for a place card that do not
// depend on a paid lookup.
//
// WHY (2026-12-31, owner: "why do places like this not have any information").
// A place's hours, phone, website and description used to come only from live
// Google lookups. The free monthly allowance lasts a few hours (December: 362
// lookups, all on the 1st; January: 249, gone by 2:14 AM), so for the rest of
// every month about 20,000 Florida cards opened with a name, a town and a score.
//
// TWO FILES, no network, no spend:
//   data/open-place-facts.json    street, city, zip, phone, website and the park
//     a place stands inside, for 18,700 Florida places. Overture Maps places
//     (CDLA-Permissive-2.0) matched by name and distance, plus OpenStreetMap park
//     outlines (ODbL). Rebuilt with scripts/open-place-facts/build.md.
//   data/place-descriptions.json  one or two written sentences per place, each
//     with the page it was read on.
//
// A field we do not hold is absent. Nothing here guesses.
import facts from "../data/open-place-facts.json" with { type: "json" };
import described from "../data/place-descriptions.json" with { type: "json" };

const has = (v) => typeof v === "string" && v.length > 0;

/** The open facts we hold for a place id, or null. */
export function openPlaceFactsFor(placeId) {
  const id = String(placeId || "");
  if (!id) return null;
  const row = Object.hasOwn(facts.places, id) ? facts.places[id] : null;
  const text = Object.hasOwn(described.places, id) ? described.places[id] : null;
  if (!row && !text) return null;
  const [street, city, zip, phone, website, park] = row || [];
  return {
    ...(text && has(text[0]) ? { about: text[0] } : {}),
    ...(has(street) ? { street } : {}),
    ...(has(city) ? { city, state: "FL" } : {}),
    ...(has(zip) ? { zip } : {}),
    ...(has(phone) ? { phone } : {}),
    ...(has(website) ? { website } : {}),
    ...(has(park) ? { park } : {}),
  };
}
