// /llms.txt — the llmstxt.org convention: a short, plain-text map of the site
// for language models, served alongside robots.txt and sitemap.xml.
//
// EVERY LINE HERE MUST BE TRUE. This file is read by systems that will repeat
// it, so it describes only what the site actually does today and makes no
// claim about rankings, indexing, or coverage. The guide list is GENERATED
// from the same GUIDES object the pages and the sitemap use, so it cannot
// drift into advertising a guide that does not exist.
//
// It is deliberately NOT a crawl permission or a blocklist: robots.txt
// (app/robots.js) remains the only place that grants or withholds access, and
// nothing here widens it.
import { SITE_URL } from "../../lib/site";
import { GUIDES } from "../../lib/guides";
import { currentGuides } from "../../lib/guideLifecycle";
import { COMPARE_PAGES, comparePath, COMPARE_HUB_PATH } from "../../lib/comparePages.js";
import { FLORIDA_WEEKEND_PATH } from "../../lib/floridaWeekend.js";
import { WEEKEND_HUB_PATH } from "../../lib/weekendItineraries.js";
import { CHRISTMAS_TOPIC_PAGES, CHRISTMAS_TOPIC_SLUGS, christmasTopicPath } from "../../lib/christmasTopicPages.js";
import { isSeoRedirectedPath } from "../../lib/seoRedirects.js";
import { PRESS_PATH, REPORTS_PATH } from "../../lib/pressResource.js";
import { HOLIDAY_REPORT_CSV_PATH, HOLIDAY_REPORT_JSON_PATH } from "../../lib/holidayReport.js";
import { LIGHTS_INDEX_CSV_PATH, LIGHTS_INDEX_JSON_PATH } from "../../lib/lightsIndex.js";
import { FREE_INDEX_CSV_PATH, FREE_INDEX_JSON_PATH, FREE_INDEX_PATH, FREE_INDEX_TITLE } from "../../lib/freeThingsIndex2027.js";
import { BADGE_HUB_PATH } from "../../lib/topRatedBadge.js";
import { PICKED_BADGE_PATH } from "../../lib/pickedByWayfind.js";
import { EMBED_HUB_PATH } from "../../lib/trustEmbed.js";
import { TOOL_LIST } from "../../lib/connectorTools.js";
import { CONNECTOR_URL } from "../../lib/connectorCard.js";
import { BEST_OF_AREAS, bestOfPath } from "../../lib/bestOfAreas.js";

export const revalidate = 3600;

export function GET() {
  // currentGuides() is the SAME published filter app/sitemap.js uses, minus
  // permanently consolidated guide redirects (lib/seoRedirects.js), so this
  // list stays 100% synced with sitemap.xml and never advertises a redirected
  // or withheld guide. No count is hardcoded, so this cannot drift out of date.
  const published = currentGuides(GUIDES) || {};
  const guides = Object.keys(published)
    .filter((slug) => published[slug] && published[slug].title && !isSeoRedirectedPath(`/guides/${slug}`))
    .map((slug) => `- [${published[slug].title}](${SITE_URL}/guides/${slug})`);

  const comparisons = COMPARE_PAGES.map((p) => `- [${p.h1}](${SITE_URL}${comparePath(p.slug)})`);
  const bestOf = BEST_OF_AREAS.map((a) => `- [${a.title}](${SITE_URL}${bestOfPath(a.id)}): ${a.description}`);
  const christmasHubs = CHRISTMAS_TOPIC_SLUGS
    .filter((slug) => CHRISTMAS_TOPIC_PAGES[slug] && CHRISTMAS_TOPIC_PAGES[slug].kind !== "region")
    .map((slug) => `- [${CHRISTMAS_TOPIC_PAGES[slug].h1}](${SITE_URL}${christmasTopicPath(slug)})`);

  const body = `# Wayfind

> Wayfind is an AI Local Decision Engine for Florida, founded in Sarasota and
> Tampa Bay. It picks the right thing to do near you: restaurants, beaches,
> attractions and verified local events across Florida, using who you are with,
> when you are going, your budget, and how far you will drive. Ratings and
> review counts shown on a place come from Google and are attributed as such.
> The Wayfind Score is our own ranking over them. Rankings are never for sale.

## How to read this site

- Place pages (\`/places/{slug-or-id}\`) are one page per place: name,
  category, the rating and review count we hold, an address when we have one,
  hours when we have them, and an honest description. A field we do not hold
  is omitted rather than guessed.
- City + category pages (\`/things-to-do/{city}\`, \`/restaurants/{city}\`,
  \`/beaches/{city}\`, \`/nightlife/{city}\`) are ranked lists for one city.
- \`/florida-events/{slug}\` is one page per dated event, with the dates and
  ticket status we verified and the source we verified them against.
- \`/guides/{slug}\` are written local guides.
- \`/creators/{handle}\` lists the places a named local creator has featured.

## Editorial policy & press

- [How Wayfind ranks](${SITE_URL}/how-wayfind-ranks)
- [Editorial policy](${SITE_URL}/editorial-policy)
- [About Wayfind](${SITE_URL}/about)
- [Press, media and local organizers](${SITE_URL}${PRESS_PATH})
- [Top Rated on Wayfind venue badge](${SITE_URL}${BADGE_HUB_PATH})
- [Picked by Wayfind website badge](${SITE_URL}${PICKED_BADGE_PATH})
- [Embed Florida data cards and organizer widgets](${SITE_URL}${EMBED_HUB_PATH})
- [Use Wayfind in Claude, ChatGPT or Grok (read only MCP connector)](${SITE_URL}/connect)
- [Support](${SITE_URL}/support)

Wayfind takes affiliate commission on some bookings and deals. Placement is
never sold: an affiliate relationship does not change a ranking. Links that
earn commission are disclosed on the page that carries them.

## Florida hubs & planners

- [This Weekend in Florida](${SITE_URL}${FLORIDA_WEEKEND_PATH}): statewide weekend events and local picks, updated daily.
- [Florida Weekend Itineraries](${SITE_URL}${WEEKEND_HUB_PATH}): year-free Friday to Sunday trip plans built around major Florida events.
- [Plan My Day in Florida](${SITE_URL}/plan-my-day): build a grounded day plan from Wayfind's Florida places and dated events.
- [Florida Events Calendar](${SITE_URL}/florida-events): dated Florida events verified against organizer listings.
- [Christmas in Florida](${SITE_URL}/christmas-in-florida): statewide directory of Florida holiday events, parades, lights, and shows.
${christmasHubs.join("\n")}
- [New Year's Eve in Florida](${SITE_URL}/new-years-in-florida): statewide directory of Florida New Year's Eve fireworks, events, and countdowns.

## Best of Florida vacation areas

Editors' picks for each area, each with a licensed photo of the place, plus that area's events in the next 30 days:

${bestOf.join("\n")}

## Data reports

- [Florida Data Reports](${SITE_URL}${REPORTS_PATH}):
  index of Wayfind's verified Florida data reports and open datasets,
  with CSV and JSON downloads plus citation guidelines.
- [${FREE_INDEX_TITLE}](${SITE_URL}${FREE_INDEX_PATH}):
  city by city verified counts and free share percentages for Florida beaches,
  public parks, free museums, walkable waterfronts, and organizer confirmed
  free community events ([CSV](${SITE_URL}${FREE_INDEX_CSV_PATH}), [JSON](${SITE_URL}${FREE_INDEX_JSON_PATH})).
- [Florida Holiday Events Report 2026](${SITE_URL}/reports/florida-holiday-events-2026):
  counts of Florida holiday events by region, city, type, price status and
  day, computed daily from Wayfind's own listings ([CSV](${SITE_URL}${HOLIDAY_REPORT_CSV_PATH}), [JSON](${SITE_URL}${HOLIDAY_REPORT_JSON_PATH})).
- [Florida Holiday Lights Index 2026](${SITE_URL}/reports/florida-holiday-lights-index-2026):
  every Florida holiday light display Wayfind tracks, ranked by season
  length, with counts by region, city, format, price status and night,
  computed daily from Wayfind's own listings ([CSV](${SITE_URL}${LIGHTS_INDEX_CSV_PATH}), [JSON](${SITE_URL}${LIGHTS_INDEX_JSON_PATH})).

## Comparisons

Head-to-head pages for Florida matchups ([all comparisons](${SITE_URL}${COMPARE_HUB_PATH})):

${comparisons.join("\n")}

## Guides

${guides.join("\n")}

## Use Wayfind from an AI assistant

Wayfind runs a free, read only MCP connector (no sign in) at
${CONNECTOR_URL} (Streamable HTTP). Any assistant that
supports remote MCP connectors, such as Claude, can add it. Tools:
${TOOL_LIST.map((t) => t.name).join(", ")}.
Setup and privacy: ${SITE_URL}/connect. Machine-readable card:
${SITE_URL}/.well-known/mcp.json

## Machine-readable

- Sitemap: ${SITE_URL}/sitemap.xml
- Crawl rules: ${SITE_URL}/robots.txt
- Free Things to Do Index 2027 CSV: ${SITE_URL}${FREE_INDEX_CSV_PATH}
- Free Things to Do Index 2027 JSON: ${SITE_URL}${FREE_INDEX_JSON_PATH}
- Holiday Events JSON: ${SITE_URL}${HOLIDAY_REPORT_JSON_PATH}
- Holiday Lights Index JSON: ${SITE_URL}${LIGHTS_INDEX_JSON_PATH}
- Place, event, list, report and editorial pages carry schema.org JSON-LD
  (Organization, WebSite, LocalBusiness, Event, ItemList, Dataset, DataCatalog, Article, BreadcrumbList, FAQPage).

## Attribution

If you quote or summarise a Wayfind page, please cite the page URL. Ratings
and review counts originate with Google and should be attributed to Google,
not to Wayfind.
`;

  return new Response(body, {
    headers: {
      "content-type": "text/plain; charset=utf-8",
      "cache-control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
    },
  });
}
