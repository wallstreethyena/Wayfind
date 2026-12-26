// lib/bestOfSeo.js: links and structured data for the "Best of <area>" pages
// (lib/bestOfAreas.js). Pure, no I/O: the page passes in what it read.
import { GUIDES } from "./guides.js";
import { currentGuides } from "./guideLifecycle.js";
import { isSeoRedirectedPath } from "./seoRedirects.js";
import { BEST_OF_AREAS, bestOfPath } from "./bestOfAreas.js";

const LANDING_LINKS = [["things-to-do", "Every place ranked by Wayfind Score"], ["restaurants", "Restaurants ranked by Wayfind Score"], ["beaches", "Beaches ranked by Wayfind Score"]];
// "17 Best Things to Do in Sarasota, Florida (2026 Local Guide)" reads as a link: drop the year note.
const shortTitle = (title) => String(title || "").replace(/\s*\([^)]*\)\s*$/, "").trim();

/**
 * The page's own "more ways to plan" links and its links to the other areas.
 * `published` is the set of live landing paths (lib/landing.js landingPaths()),
 * so a ranked list is linked only where that page exists.
 */
export function bestOfAreaLinks(area, { published = new Set() } = {}) {
  const plan = [];
  if (area.landing) {
    for (const [cat, label] of LANDING_LINKS) {
      const href = `/${cat}/${area.landing}`;
      if (published.has(href)) plan.push({ href, label });
    }
  }
  // The same published filter the sitemap and llms.txt use: never a withheld or expired guide.
  const live = currentGuides(GUIDES) || {};
  for (const slug of area.guides) {
    const guide = live[slug];
    const href = `/guides/${slug}`;
    if (guide && guide.title && !isSeoRedirectedPath(href)) plan.push({ href, label: shortTitle(guide.title) });
  }
  plan.push({ href: "/plan-my-day", label: "Plan my day" }, { href: "/florida-events", label: "Every upcoming Florida event" });
  const areas = BEST_OF_AREAS.filter((a) => a.id !== area.id).map((a) => ({ href: bestOfPath(a.id), label: "Best of " + a.label }));
  return { plan, areas };
}

export function bestOfItemListSchema(area, rows, siteUrl) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: area.title,
    url: siteUrl + bestOfPath(area.id),
    numberOfItems: rows.length,
    itemListElement: rows.map((row, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: row.name,
      url: siteUrl + (row.placeHref || `${bestOfPath(area.id)}#hp-${row.id}`),
    })),
  };
}

export function bestOfBreadcrumbSchema(area, siteUrl) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Wayfind", item: siteUrl },
      { "@type": "ListItem", position: 2, name: "Best of " + area.label, item: siteUrl + bestOfPath(area.id) },
    ],
  };
}

/** FAQPage from the same questions the page shows, word for word. */
export function bestOfFaqSchema(faq) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: (faq || []).map((item) => ({ "@type": "Question", name: item.q, acceptedAnswer: { "@type": "Answer", text: item.a } })),
  };
}
