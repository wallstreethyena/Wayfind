// lib/fieldArticleLinks.js: the "Plan your visit" links of a Florida field
// article, each at its FINAL internal address. The article data
// (lib/floridaFieldArticles.js) holds raw /places/<Google place id> paths and
// guide slugs that may later be consolidated; resolving here, at render time,
// means a data row can never ship a link that 308s.
import { resolveInternalHref } from "./internalHref.js";

/** [[label, href], ...] in render order; internal hrefs resolved, repeats dropped. */
export function fieldArticlePlanLinks(article, officialAction, includeOfficial = false) {
  const plans = [
    ...(includeOfficial && officialAction ? [[officialAction.label, officialAction.href]] : []),
    ["Find the starting point on a map", article.directions],
    ...(Array.isArray(article.related) ? article.related : []),
  ];
  const seen = new Set();
  const out = [];
  for (const [label, href] of plans) {
    const final = resolveInternalHref(href);
    if (seen.has(final)) continue;
    seen.add(final);
    out.push([label, final]);
  }
  return out;
}
