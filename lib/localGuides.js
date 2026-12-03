import { LOCAL_GUIDE_INVENTORY } from "./localGuideInventory.js";
import { SITE_URL } from "./site.js";
import { utcCalendarDateKey } from "./siteTime.js";

const SLUG = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const hasText = (value) => typeof value === "string" && value.trim().length > 0;
const distinct = (values) => new Set(values).size === values.length;

function isSourceUrl(value) {
  try {
    const url = new URL(value);
    return url.protocol === "https:" && url.hostname.includes(".") && !url.username && !url.password;
  } catch {
    return false;
  }
}

function validReviewDate(value) {
  return datePattern.test(value) && Number.isFinite(Date.parse(value))
    && utcCalendarDateKey(value) === value;
}

function isVerifiedStop(stop) {
  return stop && hasText(stop.id) && SLUG.test(stop.id) && hasText(stop.name) && hasText(stop.detail)
    && /^\d+\s+\S/.test(stop.address) && /^\d{5}$/.test(stop.postalCode)
    && isSourceUrl(stop.source) && (!stop.addressSource || isSourceUrl(stop.addressSource));
}

export function buildLocalGuides(inventory) {
  const guides = new Map();
  const intents = new Set();
  const routes = new Set();
  for (const guide of inventory.guides) {
    if (guide.status === "draft") continue;
    if (guide.status !== "published") throw new Error(`Unknown local guide publication status: ${guide.status}`);
    const { city, neighborhood, activity } = guide;
    const neighborhoodName = inventory.neighborhoods[`${city}/${neighborhood}`];
    const cityRecord = Object.hasOwn(inventory.cities, city) ? inventory.cities[city] : null;
    const activityRecord = Object.hasOwn(inventory.activities, activity) ? inventory.activities[activity] : null;
    const key = `${city}/${neighborhood}/${activity}`;
    const valid = [city, neighborhood, activity].every((slug) => typeof slug === "string" && SLUG.test(slug))
      && hasText(neighborhoodName) && hasText(cityRecord?.name) && cityRecord.state === "FL"
      && hasText(activityRecord?.name) && hasText(activityRecord?.intent) && validReviewDate(guide.reviewedOn) && validReviewDate(guide.updatedOn) && guide.updatedOn <= guide.reviewedOn
      && hasText(guide.summary) && hasText(guide.planning)
      && hasText(guide.official?.name) && isSourceUrl(guide.official?.url)
      && Array.isArray(guide.stops) && guide.stops.length >= 2 && guide.stops.every(isVerifiedStop)
      && distinct(guide.stops.map(({ id }) => id))
      && distinct(guide.stops.map(({ address, postalCode }) => `${address.toLowerCase().trim()}|${postalCode}`));
    if (!valid) throw new Error(`Local guide ${key} is missing unique, source-reviewed local information`);
    if (guides.has(key)) throw new Error(`Duplicate local guide ${key}`);
    const areaKey = `${city}/${neighborhood}`;
    const intentKey = `${areaKey}/${activityRecord.intent.toLowerCase().trim().replace(/\s+/g, " ")}`;
    const routeKey = `${areaKey}/${guide.stops.map(({ address, postalCode }) => `${address.toLowerCase().trim()}|${postalCode}`).sort().join(";")}`;
    if (intents.has(intentKey)) throw new Error(`Duplicate search intent for local guide ${key}`);
    if (routes.has(routeKey)) throw new Error(`Duplicate stop set for local guide ${key}`);
    intents.add(intentKey);
    routes.add(routeKey);
    const path = `/guides/local/${key}`;
    guides.set(key, {
      ...guide,
      params: { city, neighborhood, activity },
      path,
      canonical: SITE_URL + path,
      cityName: cityRecord.name,
      state: cityRecord.state,
      neighborhoodName,
      title: `${activityRecord.name} in ${neighborhoodName}, ${cityRecord.name}`,
      intent: activityRecord.intent,
    });
  }
  return guides;
}

const catalog = buildLocalGuides(LOCAL_GUIDE_INVENTORY);
export const listLocalGuides = () => Array.from(catalog.values());
export const findLocalGuide = ({ city, neighborhood, activity }) => catalog.get(`${city}/${neighborhood}/${activity}`);

export function localGuideSitemapRows() {
  return listLocalGuides().map(({ canonical, updatedOn }) => ({ url: canonical, lastModified: new Date(updatedOn) }));
}

export function localGuideSchema(guide) {
  const area = {
    "@type": "Place",
    name: guide.neighborhoodName,
    containedInPlace: { "@type": "City", name: guide.cityName },
  };
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": guide.canonical,
        url: guide.canonical,
        name: guide.title,
        description: guide.summary,
        about: area,
        lastReviewed: guide.reviewedOn,
        breadcrumb: { "@id": `${guide.canonical}#breadcrumbs` },
        mainEntity: { "@id": `${guide.canonical}#stops` },
      },
      {
        "@type": "BreadcrumbList",
        "@id": `${guide.canonical}#breadcrumbs`,
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Florida guides", item: `${SITE_URL}/guides` },
          { "@type": "ListItem", position: 2, name: guide.title, item: guide.canonical },
        ],
      },
      {
        "@type": "ItemList",
        "@id": `${guide.canonical}#stops`,
        itemListOrder: "https://schema.org/ItemListOrderAscending",
        numberOfItems: guide.stops.length,
        itemListElement: guide.stops.map((stop, index) => ({
          "@type": "ListItem",
          position: index + 1,
          item: {
            "@type": "Place",
            "@id": `${guide.canonical}#${stop.id}`,
            name: stop.name,
            description: stop.detail,
            containedInPlace: area,
            address: {
              "@type": "PostalAddress",
              streetAddress: stop.address,
              addressLocality: guide.cityName,
              addressRegion: guide.state,
              postalCode: stop.postalCode,
              addressCountry: "US",
            },
          },
        })),
      },
    ],
  };
}
