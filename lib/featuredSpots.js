// lib/featuredSpots.js — FEATURED SPOTS: a clearly labeled slot at the top of a
// city page that a business can hold. It is the "Featured" product offered to
// Wayfind award winners (owner, 2026-12-16: offer winners a free featured month,
// "label it featured clearly, and never let money touch the score").
//
// THREE RULES MAKE THIS SAFE:
//
//   1. OFF UNTIL ACCEPTED. Every entry starts with `acceptedOn: null` and
//      renders nowhere. A spot goes live only when the business has said yes in
//      writing and someone fills in `acceptedOn`, `startsOn` and `endsOn`. The
//      day after `endsOn` it hides itself. There is no global switch to forget.
//
//   2. OUTSIDE THE RANKING, ALWAYS. This file is never imported by the score or
//      by anything that orders places (lib/wayfindScore.js, lib/rankPlaces.js,
//      lib/landing.js). The featured block renders ABOVE the ranked list and
//      outside it, carries no score and no rank number, and the ranked list
//      under it is exactly what it would be without the block.
//      scripts/check-featured-spots.mjs fails the build if any of that changes.
//
//   3. THE LABEL IS PART OF THE CARD. `FEATURED_LABEL` is printed on every
//      featured block, with a line that says it is not part of the ranking.
//      An earned award shown on the block comes from lib/wayfindAwards.js only
//      (the award is never for sale; the slot is).
//
// HOW TO TURN ONE ON (after the business says yes):
//   set acceptedOn to the date of their yes, startsOn to the first day, and
//   endsOn to the last day (the free month is 30 days). Optionally add `line`:
//   one sentence in the business's OWN words, which they sent us.
//
// `pages` are the city pages the spot may appear on, as "<category>/<city>"
// (the /things-to-do and /restaurants routes). Each block names the business's
// own town, so a spot on a nearby city's page never pretends to be in it.

export const FEATURED_LABEL = "Featured";
export const FEATURED_NOTE = "Featured spot. Not part of the ranking.";
/** At most this many featured blocks on one page. */
export const FEATURED_MAX_PER_PAGE = 2;

export const FEATURED_SPOTS = [
  { id: "atria-cafe", placeId: "ChIJA-QkamE7w4gRfdzcxEHyPls", name: "ATRIA Cafe", town: "Lakewood Ranch", pages: ["restaurants/lakewood-ranch", "restaurants/parrish"], acceptedOn: null, startsOn: null, endsOn: null },
  { id: "hashtag-cafe", placeId: "ChIJEUEmzE1Bw4gRHHXe_oxJF7E", name: "Hashtag Café", town: "Sarasota", pages: ["restaurants/sarasota"], acceptedOn: null, startsOn: null, endsOn: null },
  { id: "gatorland", placeId: "ChIJ9RHZGx6H3YgRnWVYIWsHNPM", name: "Gatorland", town: "Orlando", pages: ["things-to-do/orlando"], acceptedOn: null, startsOn: null, endsOn: null },
  { id: "kekes-lakewood-ranch", placeId: "ChIJvdrqPr85w4gRA6C9TTnUdnY", name: "Keke's Breakfast Cafe", town: "Lakewood Ranch", pages: ["restaurants/lakewood-ranch", "restaurants/bradenton"], acceptedOn: null, startsOn: null, endsOn: null },
  { id: "kekes-tampa", placeId: "ChIJC4qBgvHHwogRpobL5gaayiQ", name: "Keke's Breakfast Cafe", town: "Tampa", pages: ["restaurants/tampa"], acceptedOn: null, startsOn: null, endsOn: null },
  { id: "bok-tower-gardens", placeId: "ChIJmToCpQ4J3YgRof6hhxcoTIM", name: "Bok Tower Gardens", town: "Lake Wales", pages: ["things-to-do/orlando"], acceptedOn: null, startsOn: null, endsOn: null },
  { id: "maxs-table", placeId: "ChIJ_azYMG5Dw4gRi_ACS_yl7Tw", name: "Max's Table", town: "Osprey", pages: ["restaurants/venice", "restaurants/sarasota"], acceptedOn: null, startsOn: null, endsOn: null },
  { id: "the-escape-game-orlando", placeId: "ChIJOeE5xFR-54gR0waxD2npG4M", name: "The Escape Game Orlando", town: "Orlando", pages: ["things-to-do/orlando"], acceptedOn: null, startsOn: null, endsOn: null },
  { id: "get-up-and-go-kayaking-shell-key", placeId: "ChIJk04qcKEdw4gRHykY4WhCYBI", name: "Get Up and Go Kayaking, Shell Key Preserve", town: "Tierra Verde", pages: ["things-to-do/tampa"], acceptedOn: null, startsOn: null, endsOn: null },
  { id: "cafe-bastille-downtown", placeId: "ChIJG2-9xp222YgRJ_Dqby74tmg", name: "Café Bastille Downtown Miami", town: "Miami", pages: ["restaurants/miami"], acceptedOn: null, startsOn: null, endsOn: null },
  { id: "animal-edventure", placeId: "ChIJb3VDF7rW3ogRTKctGjuXzJM", name: "Animal EDventure Park & Safari", town: "Boynton Beach", pages: ["things-to-do/miami"], acceptedOn: null, startsOn: null, endsOn: null },
];

const ISO = /^\d{4}-\d{2}-\d{2}$/;

/** True only for an accepted entry whose run includes `today` (yyyy-mm-dd). */
export function featuredIsLive(entry, today) {
  if (!entry || !ISO.test(String(today || ""))) return false;
  const { acceptedOn, startsOn, endsOn } = entry;
  if (!ISO.test(String(acceptedOn || "")) || !ISO.test(String(startsOn || "")) || !ISO.test(String(endsOn || ""))) return false;
  if (startsOn > endsOn || acceptedOn > startsOn) return false;
  return today >= startsOn && today <= endsOn;
}

/**
 * The featured spots to show on one city page today, oldest yes first, at most
 * FEATURED_MAX_PER_PAGE. Empty array when nothing is live (the normal case).
 */
export function featuredSpotsFor(catSlug, citySlug, today, list = FEATURED_SPOTS) {
  const page = String(catSlug || "") + "/" + String(citySlug || "");
  return list
    .filter((e) => Array.isArray(e.pages) && e.pages.includes(page) && featuredIsLive(e, today))
    .sort((a, b) => String(a.acceptedOn).localeCompare(String(b.acceptedOn)) || String(a.id).localeCompare(String(b.id)))
    .slice(0, FEATURED_MAX_PER_PAGE);
}

/** The link a featured block opens: the place's own Wayfind page, tagged so its visits can be counted. */
export function featuredHref(placePathFn, entry) {
  return placePathFn(entry.placeId) + "?src=featured&spot=" + encodeURIComponent(entry.id);
}
