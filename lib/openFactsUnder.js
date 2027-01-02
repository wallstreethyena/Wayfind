// lib/openFactsUnder.js — the one piece of lib/placeAbout.js the home page needs before a
// card opens. On its own so the park list and the kind words stay out of the home page's
// first load (scripts/check-bundle.mjs); they arrive with the card (sheets/Detail.js).

/**
 * Lay open facts under a place record. A value the record already holds always
 * wins; only the gaps are filled, and an event's venue line is never touched.
 */
export function withOpenFacts(place, facts) {
  if (!place || !facts || place._event) return place;
  const next = { ...place };
  const held = [place.address, place.formattedAddress, place.formatted_address].some((v) => typeof v === "string" && /\d/.test(v));
  if (!held && facts.street) {
    next.address = [facts.street, facts.city, [facts.state, facts.zip].filter(Boolean).join(" ")].filter(Boolean).join(", ");
  }
  if (!place.postalCity && !place.postal_city && !place.locality && facts.city) {
    next.locality = facts.city;
    if (!place.state && facts.state) next.state = facts.state;
  }
  if (!place.insidePark && facts.park) next.insidePark = facts.park;
  return next;
}
