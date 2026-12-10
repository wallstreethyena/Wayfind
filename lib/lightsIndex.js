// lib/lightsIndex.js: the Florida Holiday Lights Index (owner, 2026-12-04:
// "So why don't we do that?", approving a yearly Florida Holiday Lights Index
// built from Wayfind's own data, the kind of original numbers other sites
// cite, so gowayfind.com becomes THE Florida authority on holiday lights).
//
// Pure. Every number on /reports/florida-holiday-lights-index-2026 comes from
// this module, and every input is a listing Wayfind already publishes: the
// Christmas in Florida collection (lib/christmasBrowse.js
// christmasBrowseCached), the same cached list /christmas-in-florida and the
// Florida Holiday Events Report read. A light display is a listing in the
// collection's own "Light displays" or "Drive thru lights" type, so the Index,
// the report and the Christmas page can never disagree about what counts.
//
// Honesty rules (owner: "never invent dates, prices, sizes or counts; unknown
// stays unknown and is labeled"):
//   * Third party Viator tours are not displays and are never counted.
//   * The ranking is by season length, a fact the organizer published (first
//     to last announced date). It is never a quality claim, never paid, and
//     the page says that select night venues do not open every night.
//   * Free share is computed only over displays with a published price.
//   * Dollar amounts are not reported: Wayfind does not hold a verified,
//     comparable admission price for every ticketed display (per car versus
//     per person, age and night pricing), so the Index says so instead.
//   * A night count uses the browse's own one day filter (select nights,
//     weekday cadences, closed dates), never the season envelope alone.
//   * No year over year claim and no "new this year" claim: Wayfind has no
//     earlier season to compare against.
//   * Copy has no dashes (owner rule for public Wayfind copy).
import { CHRISTMAS_REGIONS, filterChristmasBrowse } from "./christmasBrowse.js";
import {
  HOLIDAY_REPORT_SEASON_END, addDays, dailyOpenCounts, reportDayLabel, reportListings, reportLongDate, reportRegion, reportShortDay,
} from "./holidayReport.js";
import { SITE_URL } from "./site.js";

export const LIGHTS_INDEX_PATH = "/reports/florida-holiday-lights-index-2026";
export const LIGHTS_INDEX_CSV_PATH = LIGHTS_INDEX_PATH + "/data.csv";
export const LIGHTS_INDEX_JSON_PATH = LIGHTS_INDEX_PATH + "/data.json";
export const LIGHTS_INDEX_PUBLISHED = "2026-12-04";
export const LIGHTS_INDEX_TITLE = "Florida Holiday Lights Index 2026";
export const LIGHTS_INDEX_SEASON_END = HOLIDAY_REPORT_SEASON_END;
export { reportDayLabel, reportLongDate, reportShortDay };

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

/** The Christmas collection types that make a listing a light display. */
export const LIGHTS_INDEX_CATEGORIES = Object.freeze(["lights", "drive-thru"]);

/**
 * Every light display in the collection: the union of the collection's own
 * "Light displays" and "Drive thru lights" filters, tours left out, each
 * listing once.
 */
export function lightsIndexListings(listings, today) {
  const all = reportListings(listings);
  const keep = new Set();
  for (const category of LIGHTS_INDEX_CATEGORIES) {
    for (const card of filterChristmasBrowse(all, { category }, today)) keep.add(card);
  }
  return all.filter((card) => keep.has(card));
}

const has = (card, cat) => Array.isArray(card.browse_categories) && card.browse_categories.includes(cat);

// How a display is seen. A display can have more than one format, so these do
// not add up to the total. Zoo is read from the venue or event name only.
export const LIGHTS_FORMATS = Object.freeze([
  { id: "drive-thru", label: "Drive thru", test: (c) => has(c, "drive-thru") },
  { id: "gardens", label: "Botanical gardens", test: (c) => has(c, "gardens") },
  { id: "zoo", label: "Zoos", test: (c) => /\bzoo\b/i.test([c.name, c.title, c.venue].join(" ")) },
  { id: "theme-park", label: "Theme parks", test: (c) => has(c, "theme-park") },
  { id: "water", label: "By boat", test: (c) => has(c, "cruise") || has(c, "boat-parade") },
  { id: "train", label: "Train or trolley", test: (c) => has(c, "train") },
]);
export function displayFormats(card) {
  return LIGHTS_FORMATS.filter((f) => f.test(card)).map((f) => f.id);
}
const FORMAT_LABEL = new Map(LIGHTS_FORMATS.map((f) => [f.id, f.label]));
export const formatLabel = (id) => FORMAT_LABEL.get(id) || id;

function dayDiff(a, b) {
  const [y1, m1, d1] = a.split("-").map(Number);
  const [y2, m2, d2] = b.split("-").map(Number);
  return Math.round((Date.UTC(y2, m2 - 1, d2) - Date.UTC(y1, m1 - 1, d1)) / 86400000);
}

/**
 * The season length a display published: calendar days from its first to its
 * last announced date, both counted. null when either end is unknown (an
 * undated season, or an opening with no announced closing date).
 */
export function seasonDays(card) {
  if (!card || card.season_undated || card.closing_unannounced) return null;
  const nights = Array.isArray(card.occurrence_dates) ? card.occurrence_dates.filter((d) => ISO_DAY.test(d)).sort() : [];
  const start = ISO_DAY.test(String(card.start_date || "")) ? card.start_date : nights[0];
  const end = ISO_DAY.test(String(card.end_date || "")) ? card.end_date : nights[nights.length - 1];
  if (!start || !end || end < start) return null;
  return dayDiff(start, end) + 1;
}

const priceText = (k) => (k === "free" ? "Free" : k === "paid" ? "Ticketed" : "Price not announced");

/** One ranked row. `rank` is shared on a tie (1, 1, 3). */
function indexRow(card) {
  return {
    id: card.id || card.event_id,
    name: card.title || card.name,
    city: String(card.city || "").replace(/\s*\([^)]*\)\s*$/, "").trim(),
    region: reportRegion(card.region),
    formats: displayFormats(card),
    price_kind: card.price_kind === "free" || card.price_kind === "paid" ? card.price_kind : "unannounced",
    price: priceText(card.price_kind),
    start_date: card.season_undated ? null : (card.start_date || null),
    end_date: card.season_undated || card.closing_unannounced ? null : (card.end_date || null),
    season_undated: card.season_undated === true,
    closing_unannounced: card.closing_unannounced === true,
    select_nights: card.select_nights === true,
    days: seasonDays(card),
    family: card.audience === "family",
    detailHref: card.detailHref || null,
  };
}

/** The ranked list: longest published season first, unknown lengths last (unranked). */
export function lightsIndexRanking(displays) {
  const rows = displays.map(indexRow);
  rows.sort((a, b) => (b.days ?? -1) - (a.days ?? -1) || a.name.localeCompare(b.name));
  let rank = 0;
  rows.forEach((row, i) => {
    if (row.days == null) { row.rank = null; return; }
    if (i === 0 || rows[i - 1].days !== row.days) rank = i + 1;
    row.rank = rank;
  });
  return rows;
}

const pct = (n, d) => (d > 0 ? Math.round((n / d) * 100) : null);
function countBy(items, keyOf) {
  const m = new Map();
  for (const it of items) {
    const k = keyOf(it);
    if (k) m.set(k, (m.get(k) || 0) + 1);
  }
  return m;
}
function median(values) {
  const v = values.filter((x) => Number.isFinite(x)).sort((a, b) => a - b);
  if (!v.length) return null;
  const mid = Math.floor(v.length / 2);
  return v.length % 2 ? v[mid] : Math.round((v[mid - 1] + v[mid]) / 2);
}
const cityKey = (c) => String(c || "").replace(/\s*\([^)]*\)\s*$/, "").trim().replace(/\s+/g, " ").replace(/^Saint\b/i, "St.").replace(/^St\b(?!\.)/i, "St.");

/** The whole Index model. `listings`: christmasBrowseCached().listings. */
export function lightsIndexModel(listings, { today } = {}) {
  if (!ISO_DAY.test(String(today || ""))) throw new Error("lightsIndexModel requires an Eastern calendar date");
  const displays = lightsIndexListings(listings, today);
  const total = displays.length;
  const free = displays.filter((c) => c.price_kind === "free").length;
  const paid = displays.filter((c) => c.price_kind === "paid").length;
  const unannounced = total - free - paid;
  const priced = free + paid;
  const family = displays.filter((c) => c.audience === "family").length;

  const regionCounts = countBy(displays, (c) => reportRegion(c.region));
  const regions = CHRISTMAS_REGIONS.map((name) => ({ name, count: regionCounts.get(name) || 0 }))
    .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  const cities = [...countBy(displays, (c) => cityKey(c.city)).entries()].map(([city, count]) => ({ city, count }))
    .sort((a, b) => b.count - a.count || a.city.localeCompare(b.city));

  const formats = LIGHTS_FORMATS.map((f) => ({ id: f.id, label: f.label, count: displays.filter(f.test).length }))
    .filter((f) => f.count > 0).sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));

  const ranking = lightsIndexRanking(displays);
  const dated = ranking.filter((r) => r.days != null);
  const starts = ranking.map((r) => r.start_date).filter(Boolean).sort();
  const ends = ranking.map((r) => r.end_date).filter(Boolean).sort();
  const latestClose = ends.length ? ends[ends.length - 1] : null;
  const intoJanuary = ranking.filter((r) => r.end_date && r.end_date >= "2027-01-01").length;
  const closeByChristmas = ranking.filter((r) => r.end_date && r.end_date <= "2026-12-25").length;
  const oneNight = dated.filter((r) => r.days === 1).length;
  const undated = ranking.filter((r) => r.season_undated).length;
  const closingUnannounced = ranking.filter((r) => r.closing_unannounced).length;

  const daily = dailyOpenCounts(displays, today);
  const busiest = daily.reduce((best, d) => (!best || d.count > best.count ? d : best), null);
  const busiestDays = busiest && busiest.count > 0 ? daily.filter((d) => d.count === busiest.count) : [];
  const openOn = (day) => (day >= today && day <= LIGHTS_INDEX_SEASON_END ? filterChristmasBrowse(displays, { date: day }, today).length : null);

  const freeRanked = ranking.filter((r) => r.price_kind === "free" && r.days != null);
  const model = {
    today, total, free, paid, unannounced, priced,
    freeShareOfPriced: pct(free, priced),
    family, familyShare: pct(family, total),
    regions, cities, topCities: cities.slice(0, 10), cityCount: cities.length,
    formats,
    ranking, rankedCount: dated.length,
    top: dated.slice(0, 10),
    freePicks: freeRanked.slice(0, 10),
    medianDays: median(dated.map((r) => r.days)),
    earliestOpen: starts[0] || null,
    latestClose,
    latestClosers: latestClose ? ranking.filter((r) => r.end_date === latestClose).map((r) => r.name) : [],
    intoJanuary, closeByChristmas, oneNight, undated, closingUnannounced,
    daily, busiestDays,
    christmasEve: openOn("2026-12-24"),
    christmasDay: openOn("2026-12-25"),
    newYearsEve: openOn("2026-12-31"),
    seasonEnd: LIGHTS_INDEX_SEASON_END,
  };
  model.findings = lightsIndexFindings(model);
  return model;
}

const plural = (n, one, many) => n + " " + (n === 1 ? one : many);
const listNames = (names) => (names.length <= 1 ? names.join("") : names.length === 2 ? names.join(" and ") : names.slice(0, -1).join(", ") + " and " + names[names.length - 1]);

/** The short, quotable lines at the top of the Index. Each one is computed. */
export function lightsIndexFindings(m) {
  const out = [];
  if (!m.total) return out;
  out.push({ id: "total", text: `Wayfind counts ${plural(m.total, "holiday light display", "holiday light displays")} open or still to open across Florida from ${reportShortDay(m.today)} through ${reportShortDay(m.seasonEnd)}, ${m.seasonEnd.slice(0, 4)}, in ${plural(m.cityCount, "city and town", "cities and towns")}.` });
  if (m.freeShareOfPriced != null && m.priced >= 10) {
    out.push({ id: "free", text: `${m.freeShareOfPriced}% of the light displays with a published price are free to see (${m.free} of ${m.priced}).` });
  }
  const leader = m.top[0];
  if (leader) {
    const tied = m.top.filter((r) => r.days === leader.days).map((r) => r.name);
    out.push({
      id: "longest",
      text: tied.length > 1
        ? `${listNames(tied.slice(0, 3))}${tied.length > 3 ? ` and ${tied.length - 3} more` : ""} have the longest published seasons, ${leader.days} days each from first to last date.`
        : `${leader.name} in ${leader.city} has the longest published season of any Florida light display, ${leader.days} days from ${reportShortDay(leader.start_date)} to ${reportShortDay(leader.end_date)}.`,
    });
  }
  if (m.medianDays != null && m.rankedCount >= 10) out.push({ id: "median", text: `The typical Florida light display runs ${m.medianDays} days from its first to its last date (the median of ${m.rankedCount} displays with both dates announced).` });
  const region = m.regions[0], city = m.topCities[0];
  if (region && region.count > 0 && city) out.push({ id: "where", text: `${region.name} has the most light displays of any Florida region (${region.count}), and ${city.city} leads all cities with ${city.count}.` });
  if (m.intoJanuary > 0) out.push({ id: "january", text: `${plural(m.intoJanuary, "display stays", "displays stay")} open into January 2027${m.closeByChristmas ? `, while ${m.closeByChristmas} close on or before Christmas Day` : ""}.` });
  if (m.christmasDay != null && m.christmasDay > 0) out.push({ id: "christmas-day", text: `${plural(m.christmasDay, "light display has", "light displays have")} a confirmed opening on Christmas Day${m.christmasEve ? `, and ${m.christmasEve} on Christmas Eve` : ""}.` });
  const drive = m.formats.find((f) => f.id === "drive-thru");
  if (drive) out.push({ id: "drive-thru", text: `${plural(drive.count, "display is a drive thru", "displays are drive thrus")} you can see without leaving the car.` });
  return out;
}

/** The Dataset download: aggregate counts plus the ranked list as shown on the page. */
export function lightsIndexCsv(m) {
  const esc = (v) => {
    const s = String(v ?? "");
    return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const rows = [["section", "label", "value", "detail", "as_of"]];
  const add = (section, label, value, detail = "") => rows.push([section, label, value, detail, m.today]);
  add("summary", "Light displays, " + m.today + " through " + m.seasonEnd, m.total);
  add("price", "Free", m.free);
  add("price", "Ticketed", m.paid);
  add("price", "Price not announced", m.unannounced);
  add("audience", "Family friendly", m.family);
  add("dates", "Open into January 2027", m.intoJanuary);
  add("dates", "Close on or before Dec 25", m.closeByChristmas);
  add("dates", "One date only", m.oneNight);
  add("dates", "Season confirmed, dates not announced", m.undated);
  add("dates", "Closing date not announced", m.closingUnannounced);
  if (m.medianDays != null) add("dates", "Median season length (days)", m.medianDays);
  for (const r of m.regions) add("region", r.name, r.count);
  for (const c of m.cities) add("city", c.city, c.count);
  for (const f of m.formats) add("format", f.label, f.count);
  for (const d of m.daily) add("open_on_night", d.day, d.count);
  for (const r of m.ranking) {
    add("index", r.name, r.days ?? "", [r.rank ? "rank " + r.rank : "unranked", r.city, r.price, r.start_date || "dates not announced", r.end_date || "closing not announced"].join(" | "));
  }
  return rows.map((r) => r.map(esc).join(",")).join("\n") + "\n";
}

/** Machine-readable JSON dataset: aggregate counts plus the ranked display list (no links/hooks). */
export function lightsIndexJson(m, { siteUrl = SITE_URL } = {}) {
  const base = String(siteUrl || SITE_URL).replace(/\/+$/, "");
  const canonicalUrl = base + LIGHTS_INDEX_PATH;
  const asOf = reportLongDate(m.today);
  return {
    report: LIGHTS_INDEX_TITLE,
    source: "Wayfind",
    publisher: "WAYFIND LLC",
    canonical_url: canonicalUrl,
    csv_url: base + LIGHTS_INDEX_CSV_PATH,
    json_url: base + LIGHTS_INDEX_JSON_PATH,
    press_url: base + "/press",
    license: base + "/terms",
    published: LIGHTS_INDEX_PUBLISHED,
    as_of: m.today,
    season_end: m.seasonEnd,
    spatial_coverage: "Florida, United States",
    citation: `Wayfind, "${LIGHTS_INDEX_TITLE}," gowayfind.com${LIGHTS_INDEX_PATH}, data as of ${asOf}.`,
    summary: {
      total: m.total,
      city_count: m.cityCount,
      free: m.free,
      ticketed: m.paid,
      price_not_announced: m.unannounced,
      free_share_of_priced_pct: m.freeShareOfPriced,
      family_friendly: m.family,
      family_share_pct: m.familyShare,
      median_days: m.medianDays,
      open_into_january: m.intoJanuary,
      close_by_christmas: m.closeByChristmas,
      busiest_nights: m.busiestDays,
    },
    findings: m.findings,
    regions: m.regions,
    top_cities: m.topCities,
    cities: m.cities,
    formats: m.formats,
    daily_open: m.daily,
    ranking: m.ranking.map((r) => ({
      rank: r.rank,
      name: r.name,
      city: r.city,
      region: r.region,
      formats: r.formats,
      price: r.price,
      start_date: r.start_date,
      end_date: r.end_date,
      days: r.days,
      select_nights: r.select_nights,
      family: r.family,
    })),
  };
}

/** Article + Dataset + ItemList structured data, matching what the page shows. */
export function lightsIndexSchema(m, { siteUrl, description }) {
  const url = siteUrl + LIGHTS_INDEX_PATH;
  const org = {
    "@type": "Organization",
    "@id": siteUrl + "/#organization",
    name: "WAYFIND LLC",
    alternateName: "Wayfind",
    url: siteUrl,
    logo: siteUrl + "/icon-512.png",
  };
  const image = siteUrl + "/api/og?t=" + encodeURIComponent(LIGHTS_INDEX_TITLE);
  const article = {
    "@type": "Article", "@id": url + "#article",
    headline: LIGHTS_INDEX_TITLE, description, url, mainEntityOfPage: url,
    inLanguage: "en-US",
    datePublished: LIGHTS_INDEX_PUBLISHED, dateModified: m.today,
    author: org, publisher: org, image: [image],
    about: [{ "@id": url + "#dataset" }, { "@id": url + "#index" }],
  };
  const dataset = {
    "@type": "Dataset", "@id": url + "#dataset",
    name: "Florida holiday light displays, 2026 season (Wayfind Lights Index)",
    description: "Counts of Florida holiday light displays listed on Wayfind from " + m.today + " through " + m.seasonEnd + ", by region, city, format, price status, season length and night. Built from Wayfind's verified event listings.",
    url, inLanguage: "en-US", creator: org, publisher: org, isAccessibleForFree: true,
    license: siteUrl + "/terms",
    usageInfo: siteUrl + "/press#citations",
    citation: `Wayfind, "${LIGHTS_INDEX_TITLE}," gowayfind.com${LIGHTS_INDEX_PATH}, data as of ${reportLongDate(m.today)}.`,
    datePublished: LIGHTS_INDEX_PUBLISHED,
    dateModified: m.today,
    temporalCoverage: m.today + "/" + m.seasonEnd,
    spatialCoverage: { "@type": "Place", name: "Florida, United States" },
    keywords: ["Florida Christmas lights", "Florida holiday light displays", "drive thru Christmas lights Florida", "free Christmas lights Florida", "Florida holiday lights index"],
    variableMeasured: ["Light displays", "Free displays", "Ticketed displays", "Displays by region", "Displays by city", "Displays by format", "Season length in days", "Displays open per night"],
    distribution: [
      { "@type": "DataDownload", encodingFormat: "text/csv", contentUrl: siteUrl + LIGHTS_INDEX_CSV_PATH },
      { "@type": "DataDownload", encodingFormat: "application/json", contentUrl: siteUrl + LIGHTS_INDEX_JSON_PATH },
      { "@type": "DataDownload", encodingFormat: "text/html", contentUrl: url },
    ],
  };
  const ranked = m.ranking.filter((r) => r.rank != null);
  const list = {
    "@type": "ItemList", "@id": url + "#index",
    name: "Florida holiday light displays ranked by season length, 2026",
    itemListOrder: "https://schema.org/ItemListOrderDescending",
    numberOfItems: ranked.length,
    itemListElement: ranked.map((r, i) => ({
      "@type": "ListItem", position: i + 1, name: r.name,
      ...(r.detailHref ? { url: siteUrl + r.detailHref } : {}),
    })),
  };
  const crumbs = {
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Wayfind", item: siteUrl },
      { "@type": "ListItem", position: 2, name: "Florida Data Reports", item: siteUrl + "/reports" },
      { "@type": "ListItem", position: 3, name: LIGHTS_INDEX_TITLE, item: url },
    ],
  };
  return { "@context": "https://schema.org", "@graph": [article, dataset, list, crumbs] };
}

export { addDays };
