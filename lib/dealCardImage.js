// lib/dealCardImage.js — which image a deal card paints.
//
// Lives here rather than inside the client component so a guard can import it
// and check every branch against the real filesystem. A component carrying JSX
// and "use client" cannot be imported by a node script, and image resolution
// that cannot be tested is exactly where a broken box hides.
//
// Owner rule (2026-12-24, photo audit): a card shows a real, rights-cleared
// photo of that exact place or event, or the clean no-photo design. Never a
// stock photo, a photo of another business, a generic category picture or the
// same picture on two different businesses.
//
// Until this change a deal card with no committed image of its own fell back to
// a category picture: a white-tablecloth dinner on a donut shop and a coffee
// bar, a concert crowd on a pub's happy hour, an AI carnival on a golf
// membership, an Unsplash axe on an axe-throwing venue. Each of those read as a
// photo of the merchant. Now such a card has NO image and renders the text-only
// layout (GuideDealCards, wf-gd-card--nophoto).
//
// Local paths only. A remote image can 404, change, or leak a referrer, and a
// card is a money surface.

// Generic art that shows no specific merchant. Some of it is still used
// elsewhere (the Clipp city-market art in the registry, category heroes), so it
// is refused HERE, on the guide deal card, rather than deleted.
export const GENERIC_DEAL_ART = Object.freeze(new Set([
  // former category fallbacks
  "/cards/date-night-dining-hero.jpg",
  "/cards/tonight-alfonso-scarpa-unsplash.jpg",
  "/cards/family-fun.jpg",
  "/cards/food-choices-adobestock-301125732.jpeg",
  // Clipp city-market stock scenes (one card standing for 36 merchants)
  "/cards/coupon-dining-group-restaurant.jpeg",
  "/cards/coupon-dining-outdoor-table.jpeg",
  "/cards/coupon-dining-cafe-solo.jpeg",
  "/cards/coupon-dining-pizza-couple.jpeg",
  "/cards/coupon-dining-dessert-couple.jpeg",
  // a food-market stall on the Orlando and Tampa Bay CityPASS theme-park cards
  "/cards/best-things-market-hero.jpg",
  // former "Illustrative photo" stand-ins on named merchants
  "/florida-photos/axe-annie-v.jpg",
  "/florida-photos/poke-you-le.jpg",
  "/florida-photos/tacos-quin-engle.jpg",
]));

export const isGenericDealArt = (src) => GENERIC_DEAL_ART.has(String(src || ""));

/**
 * The deal's own committed photo, or null.
 *
 * NULL IS A REAL ANSWER: the card renders its text-only layout. A category
 * picture is never substituted, because on a card that names one merchant any
 * picture reads as that merchant.
 */
export function cardImage(deal) {
  const src = deal && typeof deal.image === "string" ? deal.image : "";
  if (!src.startsWith("/") || src.startsWith("//") || src.includes("..")) return null;
  if (isGenericDealArt(src)) return null;
  return src;
}
