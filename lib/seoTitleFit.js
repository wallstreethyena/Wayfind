// lib/seoTitleFit.js: fit a search title into what Google shows on a phone.
//
// 2026-12-04 crawl of the sitemap (2,913 pages): 791 event pages and several
// seasonal hubs had a <title> over 70 characters, so Google cut the date and
// the city off on phones (about 60 characters show). A caller passes its
// title as a list of candidates, richest first, each one a whole title built
// from the row's own facts (so a word is never cut in half and nothing is
// invented). The first candidate that fits the budget wins and gets the
// " | Wayfind" brand. When even the leanest candidate (the name itself) is
// over the budget, the brand is dropped instead of cutting the name.
//
// Pure, import free: plain node guards import and call it
// (scripts/test-seo-title-fit.mjs). lib/placeCity.js keeps its own copy of
// the same three lines because that module must stay import free.
export const SEO_TITLE_BUDGET = 60;
export const SEO_TITLE_BRAND = " | Wayfind";

const clean = (s) => String(s ?? "").replace(/\s+/g, " ").trim();

// The richest candidate that fits, without the brand. Empty candidates are
// skipped; with no candidate that fits, the last (leanest) one is returned.
export function pickSeoTitle(candidates, budget = SEO_TITLE_BUDGET) {
  const list = (Array.isArray(candidates) ? candidates : [candidates]).map(clean).filter(Boolean);
  if (!list.length) return "";
  return list.find((c) => c.length <= budget) || list[list.length - 1];
}

// The full <title>: the richest candidate inside the budget plus " | Wayfind".
// When no candidate fits with the brand (even the leanest is long), the brand
// is dropped and its room goes to the title itself: the richest candidate
// inside budget + brand length, else the leanest one (never truncated).
export function fitSeoTitle(candidates, { budget = SEO_TITLE_BUDGET, brand = SEO_TITLE_BRAND } = {}) {
  const picked = pickSeoTitle(candidates, budget);
  if (!picked) return brand.replace(/^\s*\|\s*/, "");
  if (picked.length <= budget) return picked + brand;
  return pickSeoTitle(candidates, budget + brand.length);
}
