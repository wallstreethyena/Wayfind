// lib/pressResource.js — pure builders for /press (Press, Media & Local
// Organizers) and /reports (Florida Data Reports hub).
//
// Pure: no React, no Next server APIs, no I/O, so node guards can import and
// test every builder directly. Every count comes strictly from Wayfind's own
// verified live report models (holidayReportData / lightsIndexData); missing
// or degraded upstream data returns null/empty stats rather than invented
// numbers (AGENTS.md §5). Public copy uses no dashes and no unbacked hype.
import { SITE_URL } from "./site.js";
import { ORG_ID, WEBSITE_ID } from "./brandEntity.js";
import {
  HOLIDAY_REPORT_CSV_PATH,
  HOLIDAY_REPORT_JSON_PATH,
  HOLIDAY_REPORT_PATH,
  HOLIDAY_REPORT_PUBLISHED,
  HOLIDAY_REPORT_SEASON_END,
  HOLIDAY_REPORT_TITLE,
  reportDayLabel,
  reportLongDate,
  reportShortDay,
} from "./holidayReport.js";
import {
  LIGHTS_INDEX_CSV_PATH,
  LIGHTS_INDEX_JSON_PATH,
  LIGHTS_INDEX_PATH,
  LIGHTS_INDEX_PUBLISHED,
  LIGHTS_INDEX_SEASON_END,
  LIGHTS_INDEX_TITLE,
} from "./lightsIndex.js";
import { BADGE_HUB_DESCRIPTION, BADGE_HUB_PATH, BADGE_HUB_TITLE } from "./topRatedBadge.js";

export const PRESS_PATH = "/press";
export const PRESS_SUBMIT_PATH = "/press#submit-event";
export const PRESS_MEDIA_DESK_PATH = "/press#media-desk";
export const REPORTS_PATH = "/reports";
export const PRESS_EMAIL = "hello@gowayfind.com";

export const PRESS_SPEAKABLE_SELECTORS = Object.freeze(["h1", "#fact-sheet", "#about-wayfind"]);
export const REPORTS_SPEAKABLE_SELECTORS = Object.freeze(["h1", "#published-reports", "#report-methodology"]);

/**
 * Pure verified methodology & last-updated transparency badges for /press and
 * /reports. When `asOf` is absent (degraded upstream), omits any fabricated
 * timestamp and labels the refresh cadence honestly (AGENTS.md §5).
 */
export function buildTransparencyBadges({ surface = "press", asOf = null } = {}) {
  const cleanAsOf = typeof asOf === "string" && asOf.trim() ? asOf.trim() : null;
  const dateBadge = cleanAsOf
    ? { id: "last-updated", label: "Last verified", value: cleanAsOf }
    : { id: "last-updated", label: "Refresh cadence", value: "Updated daily" };

  if (surface === "reports") {
    return [
      dateBadge,
      { id: "source-policy", label: "Data source", value: "Verified organizer listings only" },
      { id: "independence", label: "Editorial rule", value: "Rankings never for sale" },
      { id: "formats", label: "Open formats", value: "CSV, JSON, and HTML" },
    ];
  }
  return [
    dateBadge,
    { id: "editorial-review", label: "Verification", value: "Human reviewed by Wayfind team" },
    { id: "independence", label: "Editorial rule", value: "Rankings never for sale" },
    { id: "corrections", label: "Corrections", value: "Prompt updates via hello@gowayfind.com" },
  ];
}

export const PRESS_TITLE = "Press, Media & Local Organizers | Wayfind";
export const PRESS_DESCRIPTION =
  "Verified Florida event data, free event listing updates, ready to use citation links, and official Wayfind brand assets for reporters and local organizers.";

export const REPORTS_TITLE = "Florida Data Reports & Research | Wayfind";
export const REPORTS_DESCRIPTION =
  "Original Florida holiday event and light display data reports computed daily from Wayfind's verified listings, with free CSV downloads and citations.";

// Official Wayfind brand files from public/brand/wayfind/manifest.json
// (approved_for_production: true, core: true). Never redrawn or duplicated.
export const PRESS_BRAND_ASSETS = Object.freeze([
  Object.freeze({
    id: "wayfind-logo-white",
    label: "Primary Wordmark (White on Transparent)",
    path: "/brand/wayfind/logo/wayfind-logo-white-orange-transparent-a.png",
    format: "PNG",
    dimensions: "2172 x 724",
    background: "Dark backgrounds",
    notes: "White wordmark with orange dot and orange outline pin on a transparent background.",
  }),
  Object.freeze({
    id: "wayfind-logo-tagline-orange",
    label: "Wordmark with Tagline (Dark Background)",
    path: "/brand/wayfind/logo/wayfind-logo-tagline-on-black.jpg",
    format: "JPEG",
    dimensions: "1320 x 382",
    background: "Dark backgrounds",
    notes: "Full wordmark with orange outline pin and tagline on solid black.",
  }),
  Object.freeze({
    id: "wayfind-logo-tagline-black",
    label: "Wordmark with Tagline (Black on Transparent)",
    path: "/brand/wayfind/logo/wayfind-logo-tagline-black-transparent.png",
    format: "PNG",
    dimensions: "2170 x 725",
    background: "Light backgrounds",
    notes: "Black lettering with tagline on transparent background; verify pin contrast on pure white.",
  }),
  Object.freeze({
    id: "wayfind-mark-white",
    label: "Square Pin Mark (White on Black)",
    path: "/brand/wayfind/marks/wayfind-mark-white-on-black.png",
    format: "PNG",
    dimensions: "1254 x 1254",
    background: "Square avatars and icons",
    notes: "White outline pin mark centered on solid black.",
  }),
  Object.freeze({
    id: "wayfind-mark-gradient",
    label: "Square Pin Mark (Gradient on Black)",
    path: "/brand/wayfind/marks/wayfind-mark-gradient-on-black.png",
    format: "PNG",
    dimensions: "1254 x 1254",
    background: "Square avatars and icons",
    notes: "Gradient outline pin mark centered on solid black.",
  }),
]);

export const PRESS_FLORIDA_RESOURCES = Object.freeze([
  Object.freeze({
    href: "/christmas-in-florida",
    label: "Christmas in Florida 2026",
    detail: "Statewide holiday events, parades, lights, markets, and shows verified against organizer schedules.",
  }),
  Object.freeze({
    href: "/christmas-in-florida/boat-parades",
    label: "Florida Christmas Boat Parades",
    detail: "Waterfront boat parades across Florida with confirmed dates, launch times, and viewing spots.",
  }),
  Object.freeze({
    href: "/christmas-in-florida/parades",
    label: "Florida Christmas Parades",
    detail: "Street parades and lighted holiday parades across Florida cities and towns.",
  }),
  Object.freeze({
    href: "/new-years-in-florida",
    label: "New Year's Eve in Florida",
    detail: "Statewide New Year's Eve fireworks, waterfront countdowns, and family celebrations.",
  }),
  Object.freeze({
    href: "/florida-events",
    label: "Florida Events Calendar",
    detail: "Dated Florida festivals, concerts, markets, and community events verified from organizer listings.",
  }),
  Object.freeze({
    href: "/florida/this-weekend",
    label: "This Weekend in Florida",
    detail: "Statewide weekend events and local picks updated daily.",
  }),
]);

export function escapeHtml(value) {
  return String(value == null ? "" : value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function findTypeCount(holidayModel, typeId) {
  const types = Array.isArray(holidayModel?.types) ? holidayModel.types : [];
  const row = types.find((t) => t && t.id === typeId);
  return row && Number.isFinite(row.count) && row.count > 0 ? row.count : null;
}

/**
 * Pure verified Florida data snapshot derived strictly from live report models.
 * When a model is unavailable, its metrics are omitted rather than guessed or
 * replaced with zeroes.
 */
export function pressFactSheet(holidayModel, lightsModel, { today } = {}) {
  const hasHoliday = Boolean(holidayModel && Number.isFinite(holidayModel.total) && holidayModel.total > 0);
  const hasLights = Boolean(lightsModel && Number.isFinite(lightsModel.total) && lightsModel.total > 0);
  const asOf = today ? reportLongDate(today) : null;

  const paradesCount = hasHoliday ? findTypeCount(holidayModel, "parades") : null;
  const boatParadesCount = hasHoliday ? findTypeCount(holidayModel, "boat-parades") : null;
  const busiestDays = hasHoliday && Array.isArray(holidayModel.busiestDays) ? holidayModel.busiestDays : [];
  const busiestSummary = busiestDays.length
    ? busiestDays.length > 1
      ? `${busiestDays.map((d) => reportShortDay(d.day)).join(" and ")} (${busiestDays[0].count} listings each)`
      : `${reportDayLabel(busiestDays[0].day)} (${busiestDays[0].count} listings open)`
    : null;

  const freeShareOfPriced =
    hasHoliday && holidayModel.priced >= 10 && holidayModel.freeShareOfPriced != null
      ? holidayModel.freeShareOfPriced
      : null;

  const stats = [];
  if (hasHoliday) {
    stats.push({
      id: "holiday-events",
      value: String(holidayModel.total),
      label: `verified Florida holiday events through ${reportShortDay(holidayModel.seasonEnd)}`,
    });
    if (Number.isFinite(holidayModel.cityCount) && holidayModel.cityCount > 0) {
      stats.push({
        id: "florida-cities",
        value: String(holidayModel.cityCount),
        label: "Florida cities and towns with a verified holiday listing",
      });
    }
    if (boatParadesCount != null) {
      stats.push({
        id: "boat-parades",
        value: String(boatParadesCount),
        label: "verified Florida holiday boat parades still upcoming",
      });
    } else if (paradesCount != null) {
      stats.push({
        id: "parades",
        value: String(paradesCount),
        label: "verified Florida holiday parades still upcoming",
      });
    }
  }
  if (hasLights) {
    stats.push({
      id: "light-displays",
      value: String(lightsModel.total),
      label: `Florida holiday light displays ranked across ${lightsModel.cityCount} cities`,
    });
  } else if (freeShareOfPriced != null) {
    stats.push({
      id: "free-share",
      value: `${freeShareOfPriced}%`,
      label: "of priced Florida holiday events are free",
    });
  }

  const findings = [];
  if (hasHoliday && Array.isArray(holidayModel.findings)) {
    for (const f of holidayModel.findings.slice(0, 4)) {
      if (f && f.id && f.text) findings.push({ id: `holiday-${f.id}`, text: f.text });
    }
  }
  if (hasLights && Array.isArray(lightsModel.findings) && lightsModel.findings[0]?.text) {
    findings.push({ id: "lights-lead", text: lightsModel.findings[0].text });
  }

  const nye =
    hasHoliday && holidayModel.nye && Number.isFinite(holidayModel.nye.total) && holidayModel.nye.total > 0
      ? {
          total: holidayModel.nye.total,
          areas: holidayModel.nye.areas,
          free: holidayModel.nye.free,
        }
      : null;

  return {
    asOf,
    hasData: hasHoliday || hasLights,
    hasHoliday,
    hasLights,
    stats,
    findings,
    paradesCount,
    boatParadesCount,
    busiestSummary,
    freeShareOfPriced,
    nye,
    holiday: hasHoliday
      ? {
          total: holidayModel.total,
          cityCount: holidayModel.cityCount,
          free: holidayModel.free,
          paid: holidayModel.paid,
          unannounced: holidayModel.unannounced,
          seasonEnd: holidayModel.seasonEnd,
        }
      : null,
    lights: hasLights
      ? {
          total: lightsModel.total,
          cityCount: lightsModel.cityCount,
          free: lightsModel.free,
        }
      : null,
  };
}

/**
 * Prefilled mailto links for Florida organizers (free event submission or
 * correction) and journalists (data or press inquiry). Zero server write.
 */
export function buildOrganizerMailto(kind = "submit") {
  if (kind === "press") {
    const subject = "Press or Florida data inquiry (Wayfind)";
    const body = [
      "Hi Wayfind team,",
      "",
      "Outlet or publication:",
      "Story topic or deadline:",
      "Florida city or region of interest:",
      "Data or quote needed:",
      "",
      "Thank you!",
    ].join("\n");
    return `mailto:${PRESS_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  }

  const subject = "Florida event listing or update for Wayfind";
  const body = [
    "Hi Wayfind team,",
    "",
    "Please add or update our Florida event on Wayfind (free listing):",
    "",
    "Event name:",
    "Organizer or organization:",
    "City and venue address:",
    "Date(s) and start time:",
    "Admission (free or ticket price):",
    "Official event page URL:",
    "Viewing, route, or parking notes:",
    "",
    "Thank you!",
  ].join("\n");
  return `mailto:${PRESS_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}

/**
 * Ready to copy editorial citations and descriptive resource links for Florida
 * organizers, chambers of commerce, tourism boards, local blogs, and
 * journalists. All dynamic values are HTML escaped.
 */
export function buildCitationSnippets({ siteUrl = SITE_URL, today, holidayModel = null, lightsModel = null } = {}) {
  const base = String(siteUrl || SITE_URL).replace(/\/+$/, "");
  const asOf = today ? reportLongDate(today) : null;
  const holidayUrl = `${base}${HOLIDAY_REPORT_PATH}`;
  const lightsUrl = `${base}${LIGHTS_INDEX_PATH}`;
  const christmasUrl = `${base}/christmas-in-florida`;
  const boatParadesUrl = `${base}/christmas-in-florida/boat-parades`;

  const hasHoliday = Boolean(holidayModel && Number.isFinite(holidayModel.total) && holidayModel.total > 0);
  const hasLights = Boolean(lightsModel && Number.isFinite(lightsModel.total) && lightsModel.total > 0);

  const reportStatLine = hasHoliday
    ? `Wayfind tracks ${holidayModel.total} verified Florida holiday events across ${holidayModel.cityCount} cities${asOf ? ` as of ${asOf}` : ""}.`
    : `Wayfind, "${HOLIDAY_REPORT_TITLE}," gowayfind.com${HOLIDAY_REPORT_PATH}${asOf ? `, data as of ${asOf}` : ""}.`;

  const lightsStatLine = hasLights
    ? `Wayfind tracks ${lightsModel.total} Florida holiday light displays across ${lightsModel.cityCount} cities${asOf ? ` as of ${asOf}` : ""}.`
    : `Wayfind, "${LIGHTS_INDEX_TITLE}," gowayfind.com${LIGHTS_INDEX_PATH}${asOf ? `, data as of ${asOf}` : ""}.`;

  return [
    {
      id: "holiday-report-citation",
      audience: "Journalists & Editors",
      title: "Cite the Florida Holiday Events Report 2026",
      description: "Attribute seasonal event counts, free event share, or busiest day figures to the daily updated report.",
      plainText: `${reportStatLine} Source: ${holidayUrl}`,
      html: `Source: <a href="${escapeHtml(holidayUrl)}" target="_blank" rel="noopener">Wayfind ${escapeHtml(HOLIDAY_REPORT_TITLE)}</a>${asOf ? ` (data as of ${escapeHtml(asOf)})` : ""}.`,
    },
    {
      id: "lights-index-citation",
      audience: "Journalists & Local Guides",
      title: "Cite the Florida Holiday Lights Index 2026",
      description: "Link directly to the statewide light display dataset and downloadable CSV.",
      plainText: `${lightsStatLine} Source: ${lightsUrl}`,
      html: `Source: <a href="${escapeHtml(lightsUrl)}" target="_blank" rel="noopener">Wayfind ${escapeHtml(LIGHTS_INDEX_TITLE)}</a>${asOf ? ` (data as of ${escapeHtml(asOf)})` : ""}.`,
    },
    {
      id: "boat-parades-organizer",
      audience: "Parade & Waterfront Event Organizers",
      title: "Link to the Florida Christmas Boat Parades Schedule",
      description: "Add a visitor resource link on your parade page, marina notice, or community calendar.",
      plainText: `See confirmed dates, times, and viewing notes on the Wayfind Florida Christmas Boat Parades guide: ${boatParadesUrl}`,
      html: `<a href="${escapeHtml(boatParadesUrl)}" target="_blank" rel="noopener">Florida Christmas Boat Parades 2026 on Wayfind</a>`,
    },
    {
      id: "chamber-tourism-calendar",
      audience: "Chambers, DMOs & Community Calendars",
      title: "Link to the Statewide Christmas in Florida Calendar",
      description: "Point visitors and residents to verified Florida holiday parades, light displays, markets, and shows.",
      plainText: `Explore verified Florida holiday events, parades, and light displays on Wayfind: ${christmasUrl}`,
      html: `<a href="${escapeHtml(christmasUrl)}" target="_blank" rel="noopener">Christmas in Florida 2026 Events Calendar on Wayfind</a>`,
    },
  ];
}

/**
 * One-click "Cite this Florida dataset" card payload for individual report
 * pages (/reports/florida-holiday-events-2026 and /reports/florida-holiday-lights-index-2026).
 * Generates an AP-style plain-text citation, HTML link snippet, and direct CSV
 * and JSON paths. Pure, HTML-escaped, zero dashes, zero fabricated numbers.
 */
export function buildReportCitationCard(kind, model, { siteUrl = SITE_URL, today } = {}) {
  const base = String(siteUrl || SITE_URL).replace(/\/+$/, "");
  const isLights = kind === "lights";
  const path = isLights ? LIGHTS_INDEX_PATH : HOLIDAY_REPORT_PATH;
  const csvPath = isLights ? LIGHTS_INDEX_CSV_PATH : HOLIDAY_REPORT_CSV_PATH;
  const jsonPath = isLights ? LIGHTS_INDEX_JSON_PATH : HOLIDAY_REPORT_JSON_PATH;
  const reportTitle = isLights ? LIGHTS_INDEX_TITLE : HOLIDAY_REPORT_TITLE;
  const reportUrl = `${base}${path}`;
  const asOfDay = (model && model.today) || today || null;
  const asOf = asOfDay ? reportLongDate(asOfDay) : null;
  const hasCounts = Boolean(model && Number.isFinite(model.total) && model.total > 0 && Number.isFinite(model.cityCount) && model.cityCount > 0);

  let apLead;
  if (isLights) {
    apLead = hasCounts
      ? `According to Wayfind's ${reportTitle}, Florida has ${model.total} verified holiday light displays across ${model.cityCount} cities${asOf ? ` as of ${asOf}` : ""}.`
      : `Source: Wayfind, "${reportTitle}"${asOf ? ` (data as of ${asOf})` : ""}.`;
  } else {
    apLead = hasCounts
      ? `According to Wayfind's ${reportTitle}, Florida has ${model.total} verified holiday events across ${model.cityCount} cities${asOf ? ` as of ${asOf}` : ""}.`
      : `Source: Wayfind, "${reportTitle}"${asOf ? ` (data as of ${asOf})` : ""}.`;
  }

  return {
    id: isLights ? "lights-dataset-cite" : "holiday-dataset-cite",
    audience: "Cite this Florida dataset",
    title: `Copy an AP style citation or HTML link for ${reportTitle}`,
    description: "Every figure is computed daily from verified Florida organizer listings. Include the data date and link back to the report URL, or pull the live CSV or JSON dataset directly.",
    plainText: `${apLead} Full data: ${reportUrl}`,
    html: `Source: <a href="${escapeHtml(reportUrl)}" target="_blank" rel="noopener">Wayfind ${escapeHtml(reportTitle)}</a>${asOf ? ` (data as of ${escapeHtml(asOf)})` : ""}.`,
    csvPath,
    jsonPath,
    reportUrl,
  };
}

function datasetCatalogNodes(base) {
  return [
    {
      "@type": "Dataset",
      "@id": `${base}${HOLIDAY_REPORT_PATH}#dataset`,
      name: HOLIDAY_REPORT_TITLE,
      description: "Daily counts of verified Florida holiday events by region, city, category, price status, and date.",
      url: `${base}${HOLIDAY_REPORT_PATH}`,
      inLanguage: "en-US",
      datePublished: HOLIDAY_REPORT_PUBLISHED,
      isAccessibleForFree: true,
      license: `${base}/terms`,
      usageInfo: `${base}${PRESS_PATH}#citations`,
      temporalCoverage: `${HOLIDAY_REPORT_PUBLISHED}/${HOLIDAY_REPORT_SEASON_END}`,
      spatialCoverage: { "@type": "Place", name: "Florida, United States" },
      creator: { "@id": ORG_ID },
      publisher: { "@id": ORG_ID },
      distribution: [
        {
          "@type": "DataDownload",
          encodingFormat: "text/csv",
          contentUrl: `${base}${HOLIDAY_REPORT_CSV_PATH}`,
        },
        {
          "@type": "DataDownload",
          encodingFormat: "application/json",
          contentUrl: `${base}${HOLIDAY_REPORT_JSON_PATH}`,
        },
        {
          "@type": "DataDownload",
          encodingFormat: "text/html",
          contentUrl: `${base}${HOLIDAY_REPORT_PATH}`,
        },
      ],
    },
    {
      "@type": "Dataset",
      "@id": `${base}${LIGHTS_INDEX_PATH}#dataset`,
      name: LIGHTS_INDEX_TITLE,
      description: "Statewide index of Florida holiday light displays ranked by season length with format, region, city, and price counts.",
      url: `${base}${LIGHTS_INDEX_PATH}`,
      inLanguage: "en-US",
      datePublished: LIGHTS_INDEX_PUBLISHED,
      isAccessibleForFree: true,
      license: `${base}/terms`,
      usageInfo: `${base}${PRESS_PATH}#citations`,
      temporalCoverage: `${LIGHTS_INDEX_PUBLISHED}/${LIGHTS_INDEX_SEASON_END}`,
      spatialCoverage: { "@type": "Place", name: "Florida, United States" },
      creator: { "@id": ORG_ID },
      publisher: { "@id": ORG_ID },
      distribution: [
        {
          "@type": "DataDownload",
          encodingFormat: "text/csv",
          contentUrl: `${base}${LIGHTS_INDEX_CSV_PATH}`,
        },
        {
          "@type": "DataDownload",
          encodingFormat: "application/json",
          contentUrl: `${base}${LIGHTS_INDEX_JSON_PATH}`,
        },
        {
          "@type": "DataDownload",
          encodingFormat: "text/html",
          contentUrl: `${base}${LIGHTS_INDEX_PATH}`,
        },
      ],
    },
  ];
}

/** Valid JSON-LD graph for /badge (passes lib/jsonLdCheck.js). */
export function badgeHubSchema({ siteUrl = SITE_URL, description = BADGE_HUB_DESCRIPTION } = {}) {
  const base = String(siteUrl || SITE_URL).replace(/\/+$/, "");
  const url = `${base}${BADGE_HUB_PATH}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: BADGE_HUB_TITLE,
        description,
        inLanguage: "en-US",
        isPartOf: { "@id": WEBSITE_ID },
        about: { "@id": ORG_ID },
        publisher: { "@id": ORG_ID },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${base}/` },
          { "@type": "ListItem", position: 2, name: "Top Rated Venue Badge", item: url },
        ],
      },
    ],
  };
}

/** Valid JSON-LD graph for /press (passes lib/jsonLdCheck.js). */
export function pressPageSchema({ siteUrl = SITE_URL, today, description = PRESS_DESCRIPTION } = {}) {
  const base = String(siteUrl || SITE_URL).replace(/\/+$/, "");
  const url = `${base}${PRESS_PATH}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: PRESS_TITLE,
        description,
        inLanguage: "en-US",
        isPartOf: { "@id": WEBSITE_ID },
        about: { "@id": ORG_ID },
        publisher: { "@id": ORG_ID },
        speakable: {
          "@type": "SpeakableSpecification",
          cssSelector: [...PRESS_SPEAKABLE_SELECTORS],
        },
        ...(today ? { dateModified: today } : {}),
      },
      {
        "@type": "DataCatalog",
        "@id": `${base}${REPORTS_PATH}#catalog`,
        name: "Wayfind Florida Data Reports",
        url: `${base}${REPORTS_PATH}`,
        publisher: { "@id": ORG_ID },
        dataset: datasetCatalogNodes(base),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${base}/` },
          { "@type": "ListItem", position: 2, name: "Press and Local Organizers", item: url },
        ],
      },
    ],
  };
}

/** Valid JSON-LD graph for /reports (passes lib/jsonLdCheck.js). */
export function reportsIndexSchema({ siteUrl = SITE_URL, today, description = REPORTS_DESCRIPTION } = {}) {
  const base = String(siteUrl || SITE_URL).replace(/\/+$/, "");
  const url = `${base}${REPORTS_PATH}`;
  const items = [
    {
      "@type": "ListItem",
      position: 1,
      name: HOLIDAY_REPORT_TITLE,
      url: `${base}${HOLIDAY_REPORT_PATH}`,
    },
    {
      "@type": "ListItem",
      position: 2,
      name: LIGHTS_INDEX_TITLE,
      url: `${base}${LIGHTS_INDEX_PATH}`,
    },
  ];
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": `${url}#webpage`,
        url,
        name: REPORTS_TITLE,
        description,
        inLanguage: "en-US",
        isPartOf: { "@id": WEBSITE_ID },
        publisher: { "@id": ORG_ID },
        speakable: {
          "@type": "SpeakableSpecification",
          cssSelector: [...REPORTS_SPEAKABLE_SELECTORS],
        },
        ...(today ? { dateModified: today } : {}),
        mainEntity: {
          "@type": "ItemList",
          name: "Wayfind Florida Data Reports",
          numberOfItems: items.length,
          itemListElement: items,
        },
      },
      {
        "@type": "DataCatalog",
        "@id": `${url}#catalog`,
        name: "Wayfind Florida Data Reports",
        url,
        publisher: { "@id": ORG_ID },
        dataset: datasetCatalogNodes(base),
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${base}/` },
          { "@type": "ListItem", position: 2, name: "Florida Data Reports", item: url },
        ],
      },
    ],
  };
}
