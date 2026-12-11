// lib/guideInlineBookConfig.js — Tiny client-safe configuration and variant
// assignment for "guide-inline-book-v1", split out of lib/guideInlineBook.js so
// GuidePickDecision.js never statically imports lib/intentPartnerPicks.js into
// /guides/[slug]'s initial bundle. Re-exported unchanged from lib/guideInlineBook.js.
import { variantForId } from "./experiment.js";

export const GUIDE_INLINE_BOOK_KEY = "guide-inline-book-v1";
export const GUIDE_INLINE_BOOK_FEATURE_PROP = "$feature/" + GUIDE_INLINE_BOOK_KEY;
export const GUIDE_INLINE_BOOK_TREATMENT_PCT = 50;

// Minimum quality for the one offer we put next to a recommendation.
export const INLINE_OFFER_MIN_RATING = 4.5;
export const INLINE_OFFER_MIN_REVIEWS = 100;

export const GUIDE_INLINE_BOOK = Object.freeze({
  "things-to-do-orlando-not-theme-parks": Object.freeze({
    city: "Orlando",
    picks: Object.freeze({
      0: Object.freeze({
        bestFor: "a fast, genuinely wild hour on open marsh — not a staged park course",
        book: Object.freeze({ match: "airboat", heading: "Book an airboat ride near Orlando" }),
      }),
      1: Object.freeze({ bestFor: "a slow hour on the water, then lunch on Park Avenue — bring cash for the dock" }),
      2: Object.freeze({ bestFor: "confident paddlers with a free morning (launch window 8am–noon)" }),
    }),
  }),
});

export function inlineBookConfig(slug, pickIndex) {
  const guide = GUIDE_INLINE_BOOK[slug];
  if (!guide) return null;
  const pick = guide.picks[pickIndex];
  return pick ? { city: guide.city, ...pick } : null;
}

/** Pure: which arm this persistent id belongs to for this test. */
export function inlineBookVariant(id) {
  return id ? variantForId(id, GUIDE_INLINE_BOOK_KEY, GUIDE_INLINE_BOOK_TREATMENT_PCT) : null;
}
