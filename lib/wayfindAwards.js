// lib/wayfindAwards.js — Wayfind's EARNED awards, one registry, keyed by place.
//
// Owner (2026-10-03): "add the badge to the place card for the breakfast
// places that won the 2026 breakfast award". The weekly "best of" ranking
// series (Best Breakfast Florida 2026 first, cafés next) names a #1 per city by
// Wayfind Score. A winner wears that credential on EVERY place card, on every
// surface, so this is the only file that says who won.
//
// WHY THIS IS NOT topPickAward. lib/topPickAward.js names a rail's live rank
// ("TOP FOOD PICK" + 1), which moves with location and time. This is a dated,
// published result: the place won it once, on a stated date, and keeps it. It
// therefore takes the award slot ahead of the rank chip (one credential per
// card, never two), and its label names the year so it can never read as a
// live merchandising claim. It is never for sale: entries come from the
// published ranking only.
//
// RULES FOR ADDING A WINNER
//   - Key by the exact Google place_id of the WINNING LOCATION. A chain wins at
//     one address, so its other locations must NOT wear the badge.
//   - `cities` are the cities the place won, in the order published.
//   - `area` overrides the label's city when the place is not physically in the
//     city it won (La Croisette is in St. Pete Beach and won the Anna Maria
//     Island search), so the card never puts a place in the wrong town; `near`
//     makes the long form read "#1 near Anna Maria Island", never "in".
//   - Labels stay short: the band ellipsizes inside a 390px card.
//
// ADDING NEXT YEAR'S AWARD (or a new category). Append a new entry with its own
// `id`, `year`, `name` (the award without the year, e.g. "Best Cafés") and
// winners. The badge art is shared (app/components/AwardBadge.js) and takes the
// year from here, so nothing is redrawn. A place may win again in a later year
// or another category; every award it holds shows on its place page rail
// (wayfindAwardsFor), newest first, and the card wears the newest one.

export const AWARDS = [
  {
    id: "best-breakfast-2026",
    title: "Best Breakfast 2026",
    year: 2026,
    name: "Best Breakfast",
    published: "2026-10-01",
    winners: [
      { placeId: "ChIJRUCXlqO32YgR2cVEptp7ZW8", name: "Bistro Café", cities: ["Miami"] },
      { placeId: "ChIJC4qBgvHHwogRpobL5gaayiQ", name: "Keke's Breakfast Cafe", cities: ["Tampa"] },
      { placeId: "ChIJU0z2P92B3YgR6OqHPOnhuX4", name: "Eggs Up Grill", cities: ["Orlando"] },
      {
        placeId: "ChIJvdrqPr85w4gRA6C9TTnUdnY",
        name: "Keke's Breakfast Cafe",
        cities: ["Sarasota", "Bradenton", "Lakewood Ranch", "Siesta Key", "Parrish"],
      },
      { placeId: "ChIJFfdjBlz9wogR6wSfGKbqL0k", name: "La Croisette", cities: ["Anna Maria Island"], area: "AMI area", near: true },
      { placeId: "ChIJ_azYMG5Dw4gRi_ACS_yl7Tw", name: "Max's Table", cities: ["Venice"] },
    ],
  },
  {
    // Owner (2026-10-20): "add the badge to the winners of the cafe same way we
    // did for the breakfast". Winners are the published Best Cafés 2026
    // carousel, one row per winning LOCATION:
    //   - Café Bastille wins at its Downtown Miami address only; its Miami
    //     Beach and Fort Lauderdale locations do not wear the badge.
    //   - Tealicious is in St. Petersburg, so it won "Tampa Bay", never Tampa.
    //   - Joy Coffee (Bradenton) won the Anna Maria Island slide once the two
    //     St. Pete Beach results across the bay were left out, and ATRIA Cafe
    //     sits in Lakewood Ranch: both read "near", never "in".
    id: "best-cafes-2026",
    title: "Best Cafés 2026",
    year: 2026,
    name: "Best Cafés",
    published: "2026-10-01", // the date printed on the carousel ("Wayfind scores, Oct 1")
    winners: [
      { placeId: "ChIJG2-9xp222YgRJ_Dqby74tmg", name: "Café Bastille Downtown Miami", cities: ["Miami"] },
      { placeId: "ChIJY_kA8nfjwogR1AhPPGA2k7o", name: "Tealicious Cafe", cities: ["Tampa Bay"] },
      { placeId: "ChIJIQE2BMF954gRRQ97-X89_G0", name: "Dolce and Bake Cafe/Bakery", cities: ["Orlando"] },
      {
        placeId: "ChIJEUEmzE1Bw4gRHHXe_oxJF7E",
        name: "Hashtag Café",
        cities: ["Sarasota", "Bradenton", "Lakewood Ranch", "Siesta Key", "Venice"],
      },
      { placeId: "ChIJ1U_vFp0Xw4gRGKl6mJGJ9UI", name: "Joy Coffee", cities: ["Anna Maria Island"], area: "AMI area", near: true },
      { placeId: "ChIJA-QkamE7w4gRfdzcxEHyPls", name: "ATRIA Cafe", cities: ["Parrish"], area: "Parrish area", near: true },
    ],
  },
  // ── Best Experiences 2026 (owner, 2026-11-13): "i want to give awards to the
  // best experiences of 2026 ... identify the best experience based on
  // categories and place the wayfind badge on it". One statewide #1 per Things
  // to do category, Florida places only, ranked by the Wayfind Score
  // (wayfindScore(rating, reviews): Bayesian average minus the review depth
  // deduction), ties broken by review count, owner curator bumps NOT applied
  // (an earned award is never for sale). A winner is a whole venue: never a
  // ride, show or exhibit inside a park, and never a multi-park resort
  // umbrella. Each category is its own award so the card label stays short
  // ("Best Zoo 2026 · Florida") and a place could win two categories.
  {
    id: "best-experiences-2026-theme-park",
    title: "Best Theme Park 2026",
    year: 2026,
    name: "Best Theme Park",
    published: "2026-11-13",
    series: "best-experiences-2026",
    winners: [{ placeId: "ChIJ9RHZGx6H3YgRnWVYIWsHNPM", name: "Gatorland", cities: ["Florida"] }],
  },
  {
    id: "best-experiences-2026-water-park",
    title: "Best Water Park 2026",
    year: 2026,
    name: "Best Water Park",
    published: "2026-11-13",
    series: "best-experiences-2026",
    winners: [{ placeId: "ChIJ-cylLpl_3YgRLc_XNEh9I2I", name: "Disney's Typhoon Lagoon Water Park", cities: ["Florida"] }],
  },
  {
    id: "best-experiences-2026-zoo",
    title: "Best Zoo 2026",
    year: 2026,
    name: "Best Zoo",
    published: "2026-11-13",
    series: "best-experiences-2026",
    winners: [{ placeId: "ChIJb3VDF7rW3ogRTKctGjuXzJM", name: "Animal EDventure Park & Safari", cities: ["Florida"] }],
  },
  {
    id: "best-experiences-2026-aquarium",
    title: "Best Aquarium 2026",
    year: 2026,
    name: "Best Aquarium",
    published: "2026-11-13",
    series: "best-experiences-2026",
    winners: [{ placeId: "ChIJbW0DuCra0IgRW-jZTHa3lqs", name: "Florida Keys Aquarium Encounters", cities: ["Florida"] }],
  },
  {
    id: "best-experiences-2026-museum",
    title: "Best Museum 2026",
    year: 2026,
    name: "Best Museum",
    published: "2026-11-13",
    series: "best-experiences-2026",
    winners: [{ placeId: "ChIJ0wVCGeHW54gRNAxvOilMJYY", name: "Don Garlits Museum of Drag Racing", cities: ["Florida"] }],
  },
  {
    id: "best-experiences-2026-boat-tour",
    title: "Best Boat Tour 2026",
    year: 2026,
    name: "Best Boat Tour",
    published: "2026-11-13",
    series: "best-experiences-2026",
    winners: [{ placeId: "ChIJoyuEA-3jwogR25UxMPCIDt0", name: "St. Pete Coastal Cruises", cities: ["Florida"] }],
  },
  {
    id: "best-experiences-2026-kayak-tour",
    title: "Best Kayak Tour 2026",
    year: 2026,
    name: "Best Kayak Tour",
    published: "2026-11-13",
    series: "best-experiences-2026",
    winners: [{ placeId: "ChIJk04qcKEdw4gRHykY4WhCYBI", name: "Get Up and Go Kayaking - Shell Key Preserve", cities: ["Florida"] }],
  },
  {
    id: "best-experiences-2026-escape-room",
    title: "Best Escape Room 2026",
    year: 2026,
    name: "Best Escape Room",
    published: "2026-11-13",
    series: "best-experiences-2026",
    winners: [{ placeId: "ChIJOeE5xFR-54gR0waxD2npG4M", name: "The Escape Game Orlando", cities: ["Florida"] }],
  },
  {
    id: "best-experiences-2026-live-show",
    title: "Best Live Show 2026",
    year: 2026,
    name: "Best Live Show",
    published: "2026-11-13",
    series: "best-experiences-2026",
    winners: [{ placeId: "ChIJRdxzRk1-54gRvzuwSgYoDV0", name: "The Outta Control Magic Dinner Show", cities: ["Florida"] }],
  },
  {
    id: "best-experiences-2026-garden",
    title: "Best Garden 2026",
    year: 2026,
    name: "Best Garden",
    published: "2026-11-13",
    series: "best-experiences-2026",
    winners: [{ placeId: "ChIJmToCpQ4J3YgRof6hhxcoTIM", name: "Bok Tower Gardens", cities: ["Florida"] }],
  },
  {
    id: "best-experiences-2026-state-park",
    title: "Best State Park 2026",
    year: 2026,
    name: "Best State Park",
    published: "2026-11-13",
    series: "best-experiences-2026",
    winners: [{ placeId: "ChIJyYEUav8P54gRatuv_zQzm20", name: "Blue Spring State Park", cities: ["Florida"] }],
  },
  {
    id: "best-experiences-2026-spa",
    title: "Best Spa 2026",
    year: 2026,
    name: "Best Spa",
    published: "2026-11-13",
    series: "best-experiences-2026",
    winners: [{ placeId: "ChIJR7zm99uH3YgRuoA9hVzLTos", name: "J Sterling's Wellness Spa - South Orlando", cities: ["Florida"] }],
  },
  // ── Best of 2026 food categories (owner, 2026-12-16, voice call): go-ahead
  // for five new city awards: Mexican, seafood, sushi, pizza, steakhouse.
  // One #1 per area, ranked by the Wayfind Score (wayfindScore(rating, reviews),
  // review depth deduction included, ties broken by review count, owner curator
  // bumps NOT applied: an earned award is never for sale). Eligibility is the
  // place's REAL kind, not a word in its name: Google primary type
  // mexican_restaurant / pizza_restaurant / sushi_restaurant / seafood_restaurant
  // / steak_house, or a generic primary type ("restaurant", "italian_restaurant",
  // "brazilian_restaurant") whose own name states the category. Hibachi "Japanese
  // steakhouses" are not steakhouses; fishing charters are not seafood. An area
  // needs 5+ eligible places with 100+ reviews, so a thin area crowns nobody.
  // Each winner was checked open, and checked to really be that kind of place,
  // before it was added. Two #1s were set aside on that check and the next
  // place took the area: Pulpo Kitchen (St. Pete, a Latin small plates lounge,
  // open status unconfirmed) and PigFish @ Calusa (Sarasota, a brewery kitchen
  // where half the menu is burgers). `near` + an "<area> area" label is used
  // whenever the winner's mailing city is not the area it won.
  {
    id: "best-mexican-2026",
    title: "Best Mexican 2026",
    year: 2026,
    name: "Best Mexican",
    published: "2026-12-16",
    series: "best-food-2026",
    winners: [
      { placeId: "ChIJ__-vzJG02YgR4eGGriaeqpQ", name: "Coyote Taquería", cities: ["Miami"], area: "Miami area", near: true },
      { placeId: "ChIJ0UoZeFBv54gRiK9-iP-sux8", name: "Las Carretas Mexican Restaurant", cities: ["Orlando"], area: "Orlando area", near: true },
      { placeId: "ChIJAdr0O1LPwogR9KoN_5fadWY", name: "Lorita's Fresh Mexican Food", cities: ["Tampa"] },
      { placeId: "ChIJqYKvxrhBw4gRBDlFQWO53-k", name: "Casa Masa The Landings", cities: ["Sarasota"] },
    ],
  },
  {
    id: "best-seafood-2026",
    title: "Best Seafood 2026",
    year: 2026,
    name: "Best Seafood",
    published: "2026-12-16",
    series: "best-food-2026",
    winners: [
      { placeId: "ChIJb_UaEui32YgRfOvIVJcITas", name: "Cajun Boil Seafood Restaurant Brickell", cities: ["Miami"] },
      { placeId: "ChIJwZ_GK-d-54gRLBNUdr8UIDo", name: "Bubba Gump Shrimp Co.", cities: ["Orlando"] },
      { placeId: "ChIJIUpfJ1TCwogRDsxgDUkhIJg", name: "Ocean Prime", cities: ["Tampa"] },
      { placeId: "ChIJUd5p47LlwogRYf9gHKLY6dk", name: "Mr. & Mrs. Crab Pinellas Park", cities: ["St. Pete"], area: "St. Pete area", near: true },
      { placeId: "ChIJ38CBz8Vqw4gRg0oFYUGBU_s", name: "Dry Dock Waterfront Grill", cities: ["Sarasota"], area: "Sarasota area", near: true },
      { placeId: "ChIJN3Cny9Y8w4gRolf8PlS1tuU", name: "Anna Maria Oyster Bar Ellenton", cities: ["Bradenton"], area: "Bradenton area", near: true },
      { placeId: "ChIJDVhzm-M4w4gRmOAJ0M9TCsk", name: "Lucky Pelican", cities: ["Lakewood Ranch"], area: "LWR area", near: true },
      { placeId: "ChIJ_dOgv38Rw4gRlg8RRjPMuV8", name: "Kiwi Style Fish and Chips", cities: ["Anna Maria Island"], area: "AMI" },
      { placeId: "ChIJvYtWPXtbw4gR4vWll6xKQCM", name: "Pop's Sunset Grill", cities: ["Venice"], area: "Venice area", near: true },
    ],
  },
  {
    id: "best-sushi-2026",
    title: "Best Sushi 2026",
    year: 2026,
    name: "Best Sushi",
    published: "2026-12-16",
    series: "best-food-2026",
    winners: [
      { placeId: "ChIJITZX6a-32YgRwvkiSFrCaS0", name: "Sushi KONG", cities: ["Miami"], area: "Miami area", near: true },
      { placeId: "ChIJ_XlVmaB_54gRwZxANo6sBMg", name: "Kingdom Sushi", cities: ["Orlando"] },
      { placeId: "ChIJXze1LS_FwogRIeQKUSTt268", name: "Ichiban Sushi & Ramen", cities: ["Tampa"] },
      { placeId: "ChIJBdC3TW5Aw4gR39BwqNXeHPw", name: "Utamaro Sushi Bar", cities: ["Sarasota"] },
      { placeId: "ChIJ2WijUFY9w4gRLTd_xFug8aA", name: "Tsukino Sushi Bar", cities: ["Bradenton"], area: "Bradenton area", near: true },
    ],
  },
  {
    id: "best-pizza-2026",
    title: "Best Pizza 2026",
    year: 2026,
    name: "Best Pizza",
    published: "2026-12-16",
    series: "best-food-2026",
    winners: [
      { placeId: "ChIJD0rxDIS22YgRU70GoAvaclk", name: "Mister O1 Brickell", cities: ["Miami"] },
      { placeId: "ChIJC5icqux854gRjqzpZPl8hK8", name: "Tartini Pizzeria & Spaghetteria", cities: ["Orlando"] },
      { placeId: "ChIJl5leyUHNwogRNzQ3M2EJvrM", name: "Noventa Millas Palm River", cities: ["Tampa"] },
      { placeId: "ChIJewYW5pzhwogRVwUNT6orFW8", name: "Joey Brooklyn's Famous Pizza Kitchen", cities: ["St. Pete"] },
      { placeId: "ChIJL-jWValBw4gR9qhN-gl-cH0", name: "RomanSQ", cities: ["Sarasota"] },
      { placeId: "ChIJpTUwg1s9w4gR7O_tdtNURsw", name: "Joey D's Chicago Style Eatery & Pizzeria", cities: ["Bradenton"], area: "Bradenton area", near: true },
      { placeId: "ChIJxW1W8ws5w4gRS_S3EKIs2kI", name: "Mister O1 UTC", cities: ["Lakewood Ranch"], area: "LWR area", near: true },
    ],
  },
  {
    id: "best-steakhouse-2026",
    title: "Best Steakhouse 2026",
    year: 2026,
    name: "Best Steakhouse",
    published: "2026-12-16",
    series: "best-food-2026",
    winners: [
      { placeId: "ChIJNccS3uW12YgRteOfnGQyHow", name: "Ole Ole Steak House", cities: ["Miami"], area: "Miami area", near: true },
      { placeId: "ChIJFxorSp5954gRdaLIaJfNabM", name: "Adega Gaucha Brazilian Steakhouse", cities: ["Orlando"] },
      { placeId: "ChIJ5XkDzRfDwogRnH0PSg_mFGk", name: "Terra Gaucha Brazilian Steakhouse Tampa", cities: ["Tampa"] },
      { placeId: "ChIJJ6Xp1mZHw4gRGctCXAPzpxM", name: "Rodizio Grill Sarasota", cities: ["Sarasota"] },
      { placeId: "ChIJy_kXMwA5w4gRrR3QiupGkCA", name: "Fleming's Prime Steakhouse UTC", cities: ["Lakewood Ranch"], area: "LWR area", near: true },
    ],
  },
];

// place_id -> every award it holds, newest first. A place may win in several
// years or categories, but only once per award.
const BY_ID = new Map();
for (const award of AWARDS) {
  if (!Number.isInteger(award.year) || !award.name) throw new Error("wayfindAwards: award needs year + name " + award.id);
  const seen = new Set();
  for (const w of award.winners) {
    if (seen.has(w.placeId)) throw new Error("wayfindAwards: duplicate winner " + w.placeId + " in " + award.id);
    seen.add(w.placeId);
    if (!BY_ID.has(w.placeId)) BY_ID.set(w.placeId, []);
    BY_ID.get(w.placeId).push({ award, winner: w });
  }
}
for (const list of BY_ID.values()) list.sort((a, b) => b.award.year - a.award.year || String(b.award.published).localeCompare(String(a.award.published)));

const idOf = (p) => {
  if (!p) return "";
  if (typeof p === "string") return p.trim();
  return String(p.place_id || p.placeId || p.id || "").trim();
};

/**
 * The award a place card should wear, or null.
 * @param {string|object} placeOrId  a place row ({ id | place_id | placeId }) or an id
 * @returns {{ id: string, label: string, icon: string, tone: "wayfind-award", rank: 1,
 *   curator: false, wayfindAward: true, cities: string[], title: string, year: number, name: string,
 *   published: string, area: string, detail: string, ariaLabel: string } | null}
 */
export function wayfindAwardFor(placeOrId) {
  const all = wayfindAwardsFor(placeOrId);
  return all.length ? all[0] : null;
}

/**
 * Every award a place holds, newest first (the place page "Awards &
 * recognition" rail). Empty array for a place that has won nothing.
 */
export function wayfindAwardsFor(placeOrId) {
  const hits = BY_ID.get(idOf(placeOrId));
  return hits ? hits.map(shape) : [];
}

function shape({ award, winner }) {
  const cities = winner.cities.slice();
  const where = winner.area || (cities.length === 1 ? cities[0] : cities.length + " cities");
  return {
    id: award.id,
    title: award.title,
    year: award.year,
    name: award.name,
    published: award.published,
    area: winner.area || cities[0],
    label: award.title + " · " + where,
    icon: "1",
    tone: "wayfind-award",
    rank: 1,
    curator: false,
    wayfindAward: true,
    cities,
    detail: (winner.near ? "#1 near " : "#1 in ") + cities.join(", "),
    ariaLabel: "Wayfind " + award.title + " winner, number one " + (winner.near ? "near " : "in ") + cities.join(", "),
  };
}

/** Every place_id holding an award (tests, sitemap, share surfaces). */
export function awardedPlaceIds() {
  return [...BY_ID.keys()];
}
