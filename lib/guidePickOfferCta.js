// lib/guidePickOfferCta.js — Client-safe button label constant split out of
// lib/guidePickOffers.js so GuidePickOffer.js never pulls the server offer
// catalog, guideCta, coupons, or clippOffers into the /guides/[slug] bundle.
export const PICK_OFFER_CTA = "Check dates and price";
