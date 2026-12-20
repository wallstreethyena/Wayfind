// lib/footerGuides.js: which guides the site footer links on every page.
//
// 2026-12-16 (SEO engine, Search Console URL Inspection): the Gasparilla 2027
// guide, published Nov 30, and the River of Lights Tampa guide, published
// Nov 22, were "URL is unknown to Google" although both sat in the sitemap and
// on /guides. The footer, the one link list on every page, always showed the
// first eight guides in registry order, all crawled months ago. A dated guide
// people are about to search for now leads that list while it is current, so
// every page Google visits points at it. The eight evergreen links stay.
//
// A lead leaves by itself the day after its own endsOn (lib/guideLifecycle.js).
// Keep this list short: two or three pages that matter now, never a link dump.
import { currentGuides } from "./guideLifecycle.js";

export const FOOTER_GUIDE_LEADS = Object.freeze([
  { slug: "tampa-gasparilla-parades-2027", label: "Gasparilla 2027 in Tampa: dates, route and parking" },
  { slug: "river-of-lights-tampa-2026", label: "River of Lights Tampa 2026" },
]);
export const FOOTER_GUIDE_COUNT = 8;

/** [{ slug, label }] for the footer: current leads first, then evergreen guides. */
export function footerGuides(guides, today) {
  const live = currentGuides(guides, today);
  const leads = FOOTER_GUIDE_LEADS.filter((g) => Object.hasOwn(live, g.slug));
  const taken = new Set(leads.map((g) => g.slug));
  const rest = Object.entries(live).filter(([slug]) => !taken.has(slug)).slice(0, FOOTER_GUIDE_COUNT)
    .map(([slug, g]) => ({ slug, label: g.title }));
  return [...leads, ...rest];
}
