// lib/trustEmbed.js — Wave 3 Trust & Domain Authority pure builders.
//
// PURE & BROWSER-SAFE: zero fs, zero React, zero Next server APIs, zero network.
// Both server routes (/api/embed/stat-card, /embed, /badge/[id], /press) and
// lightweight client components import the exact same verified builders.
//
// Design rules locked by scripts/test-bm3-trust.mjs:
//   1. Every untrusted or dynamic string entering SVG or HTML is XML/HTML
//      escaped and stripped of XML-invalid control characters.
//   2. Self-contained SVGs only: no <script>, no external @import/url/href,
//      official Wayfind logo paths copied 1:1 from lib/topRatedBadge.js.
//   3. Zero fabricated statistics: if a city or event is missing/unverified,
//      stat cards fall back cleanly to verified statewide data or neutral
//      unverified copy without inventing numbers or claiming verification.
//   4. Clean public copy: no em-dashes, en-dashes, or " - " separators.
import { SITE_URL } from "./site.js";
import { ORG_ID, WEBSITE_ID } from "./brandEntity.js";
import { LOGO_INNER, LOGO_VIEWBOX, badgeTheme, escapeXml } from "./topRatedBadge.js";

export const EMBED_HUB_PATH = "/embed";
export const EMBED_HUB_TITLE = "Embed Florida Data Cards & Local Widgets | Wayfind";
export const EMBED_HUB_DESCRIPTION =
  "Free zero JavaScript Florida data cards, city ranking graphics, and verified event links for local journalists, tourism boards, chambers, and organizers.";
export const EMBED_STAT_CARD_API = "/api/embed/stat-card";
export const EMBED_SPEAKABLE_SELECTORS = Object.freeze(["h1", "#embed-intro", "#embed-policy"]);

export const FREE_INDEX_PUBLIC_PATH = "/reports/florida-free-things-to-do-index-2027";
export const FREE_INDEX_PUBLIC_CSV = "/reports/florida-free-things-to-do-index-2027/data.csv";
export const FREE_INDEX_PUBLIC_JSON = "/reports/florida-free-things-to-do-index-2027/data.json";
export const FREE_INDEX_PUBLIC_TITLE = "Florida Free Things to Do Index 2027";

export const STAT_CARD_W = 480;
export const STAT_CARD_H = 240;
export const EVENT_CARD_W = 480;
export const EVENT_CARD_H = 200;

const FONT = "Poppins, Inter, 'Helvetica Neue', Arial, sans-serif";

const CARD_THEMES = {
  dark: {
    bg: "#0B121B",
    panel: "#040810",
    border: "#26313B",
    accent: "#F97316",
    kicker: "#F6A36C",
    ink: "#FFFFFF",
    muted: "#9AA6B3",
    pillBg: "#132234",
    pillText: "#86EFAC",
    barTrack: "#1E293B",
  },
  light: {
    bg: "#FFFFFF",
    panel: "#F8FAFC",
    border: "#CBD5E1",
    accent: "#EA580C",
    kicker: "#C2410C",
    ink: "#0E1116",
    muted: "#475569",
    pillBg: "#DCFCE7",
    pillText: "#166534",
    barTrack: "#E2E8F0",
  },
};

function cleanText(value, maxLen = 120) {
  const cleaned = String(value == null ? "" : value)
    .replace(/[\u0000-\u001F\u007F]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const chars = Array.from(cleaned);
  if (chars.length <= maxLen) return cleaned;
  const cut = chars.slice(0, Math.max(1, maxLen - 1)).join("");
  const sp = cut.lastIndexOf(" ");
  return (sp >= Math.floor(maxLen * 0.5) ? cut.slice(0, sp) : cut).replace(/[\s,.;:&-]+$/, "") + "…";
}

export function slugifyCity(city) {
  return String(city == null ? "" : city)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function formatIsoLongDate(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(String(iso))) return null;
  const d = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
}

export function formatIsoShortDate(iso) {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(String(iso))) return null;
  const d = new Date(`${iso}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return null;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
}

/** Match a city row in the 2027 Free Things Index by slug or case-insensitive name. */
export function findFreeThingsCity(model, cityQuery) {
  if (!model || !Array.isArray(model.cities) || !cityQuery) return null;
  const needle = slugifyCity(cityQuery);
  if (!needle) return null;
  return (
    model.cities.find((c) => c && slugifyCity(c.city) === needle) ||
    model.cities.find((c) => c && slugifyCity(c.city).startsWith(needle)) ||
    null
  );
}

/** Small nested Wayfind wordmark using the official locked vector paths. */
function logoFragment({ x, y, height, ink }) {
  const vb = LOGO_VIEWBOX.split(/\s+/).map(Number);
  const w = Math.round((height * vb[2]) / vb[3]);
  return `<svg x="${x}" y="${y}" width="${w}" height="${height}" viewBox="${LOGO_VIEWBOX}">${LOGO_INNER.replace("__INK__", ink)}</svg>`;
}

/**
 * Self-contained 480x240 SVG data card for the Florida Free Things to Do Index
 * 2027. Renders either a verified Florida city ranking card or the statewide
 * summary card. Always emits valid XML with zero scripts or external loads.
 */
export function renderFreeThingsStatCardSvg({ model, cityQuery = "", theme = "dark" } = {}) {
  const t = badgeTheme(theme);
  const c = CARD_THEMES[t];
  const city = findFreeThingsCity(model, cityQuery);
  const asOfLabel = formatIsoShortDate(model?.asOf);
  const hasModel = Boolean(model && Number.isFinite(model.totalFree) && model.totalFree > 0);

  if (!hasModel) {
    const label = "Wayfind Florida Free Things to Do Index 2027";
    return [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${STAT_CARD_W}" height="${STAT_CARD_H}" viewBox="0 0 480 240" role="img" aria-label="${escapeXml(label)}">`,
      `<title>${escapeXml(label)}</title>`,
      `<rect x="1.5" y="1.5" width="477" height="237" rx="18" fill="${c.bg}" stroke="${c.border}" stroke-width="2"/>`,
      `<text x="24" y="42" font-family="${FONT}" font-weight="800" font-size="11" letter-spacing="2" fill="${c.kicker}">WAYFIND FLORIDA RESEARCH</text>`,
      `<text x="24" y="88" font-family="${FONT}" font-weight="800" font-size="22" fill="${c.ink}">Florida Free Things Index 2027</text>`,
      `<text x="24" y="122" font-family="${FONT}" font-weight="500" font-size="14" fill="${c.muted}">Verified statewide data refreshing at gowayfind.com/reports</text>`,
      logoFragment({ x: 24, y: 186, height: 24, ink: c.ink }),
      `</svg>`,
    ].join("");
  }

  if (city) {
    const cityTitle = cleanText(city.city, 26);
    const regionText = cleanText(city.region || "Florida", 26);
    const shareText = city.freeSharePct != null ? `${city.freeSharePct}%` : "N/A";
    const sharePct = Math.max(4, Math.min(100, Number(city.freeSharePct) || 0));
    const aria = `${cityTitle}, Florida: ranked #${city.rank} in Wayfind's 2027 Free Things Index with ${city.freeTotal} verified free experiences (${shareText} free share).`;
    const subParts = [
      `${city.freePlaceCount} free places`,
      `${city.freeEventCount} free events`,
      regionText,
    ];
    return [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${STAT_CARD_W}" height="${STAT_CARD_H}" viewBox="0 0 480 240" role="img" aria-label="${escapeXml(aria)}">`,
      `<title>${escapeXml(aria)}</title>`,
      `<rect x="1.5" y="1.5" width="477" height="237" rx="18" fill="${c.bg}" stroke="${c.border}" stroke-width="2"/>`,
      `<text x="24" y="34" font-family="${FONT}" font-weight="800" font-size="10.5" letter-spacing="1.8" fill="${c.kicker}">FLORIDA FREE THINGS INDEX 2027</text>`,
      `<rect x="382" y="16" width="74" height="26" rx="13" fill="${c.pillBg}"/>`,
      `<text x="419" y="33" text-anchor="middle" font-family="${FONT}" font-weight="800" font-size="12.5" fill="${c.pillText}">RANK #${city.rank}</text>`,
      `<text x="24" y="68" font-family="${FONT}" font-weight="800" font-size="25" fill="${c.ink}">${escapeXml(cityTitle)}, FL</text>`,
      `<text x="24" y="90" font-family="${FONT}" font-weight="600" font-size="12.5" fill="${c.muted}">${escapeXml(subParts.join(" · "))}</text>`,
      `<rect x="24" y="106" width="208" height="72" rx="12" fill="${c.panel}" stroke="${c.border}" stroke-width="1"/>`,
      `<text x="38" y="142" font-family="${FONT}" font-weight="800" font-size="30" fill="${c.ink}">${city.freeTotal}</text>`,
      `<text x="38" y="164" font-family="${FONT}" font-weight="600" font-size="11.5" fill="${c.muted}">Verified free things to do</text>`,
      `<rect x="248" y="106" width="208" height="72" rx="12" fill="${c.panel}" stroke="${c.border}" stroke-width="1"/>`,
      `<text x="262" y="140" font-family="${FONT}" font-weight="800" font-size="28" fill="${c.accent}">${escapeXml(shareText)}</text>`,
      `<text x="262" y="158" font-family="${FONT}" font-weight="600" font-size="11" fill="${c.muted}">Free share (${city.freeTotal} of ${city.pricedTotal} priced)</text>`,
      `<rect x="262" y="165" width="180" height="5" rx="2.5" fill="${c.barTrack}"/>`,
      `<rect x="262" y="165" width="${Math.round((180 * sharePct) / 100)}" height="5" rx="2.5" fill="${c.accent}"/>`,
      logoFragment({ x: 24, y: 196, height: 22, ink: c.ink }),
      `<text x="456" y="212" text-anchor="end" font-family="${FONT}" font-weight="600" font-size="11" fill="${c.muted}">${escapeXml(asOfLabel ? `Verified ${asOfLabel} · gowayfind.com` : "gowayfind.com/reports")}</text>`,
      `</svg>`,
    ].join("");
  }

  // Statewide verified 2027 snapshot
  const top3 = (model.topCities || []).slice(0, 3).map((x) => `${x.city} (${x.freeTotal})`).join(", ");
  const aria = `Wayfind Florida Free Things to Do Index 2027: ${model.totalFree} verified free experiences across ${model.cityCount} Florida cities (${model.statewideFreeSharePct}% free share).`;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${STAT_CARD_W}" height="${STAT_CARD_H}" viewBox="0 0 480 240" role="img" aria-label="${escapeXml(aria)}">`,
    `<title>${escapeXml(aria)}</title>`,
    `<rect x="1.5" y="1.5" width="477" height="237" rx="18" fill="${c.bg}" stroke="${c.border}" stroke-width="2"/>`,
    `<text x="24" y="34" font-family="${FONT}" font-weight="800" font-size="10.5" letter-spacing="1.8" fill="${c.kicker}">WAYFIND ORIGINAL FLORIDA DATA · 2027</text>`,
    `<text x="24" y="66" font-family="${FONT}" font-weight="800" font-size="22" fill="${c.ink}">Florida Free Things to Do Index</text>`,
    `<text x="24" y="88" font-family="${FONT}" font-weight="600" font-size="12" fill="${c.muted}">${escapeXml(top3 ? `Top cities: ${cleanText(top3, 52)}` : "Verified Florida beaches, parks, museums and events")}</text>`,
    `<rect x="24" y="104" width="136" height="74" rx="12" fill="${c.panel}" stroke="${c.border}" stroke-width="1"/>`,
    `<text x="36" y="140" font-family="${FONT}" font-weight="800" font-size="28" fill="${c.ink}">${model.totalFree}</text>`,
    `<text x="36" y="162" font-family="${FONT}" font-weight="600" font-size="11" fill="${c.muted}">Verified free spots</text>`,
    `<rect x="172" y="104" width="136" height="74" rx="12" fill="${c.panel}" stroke="${c.border}" stroke-width="1"/>`,
    `<text x="184" y="140" font-family="${FONT}" font-weight="800" font-size="28" fill="${c.accent}">${model.statewideFreeSharePct}%</text>`,
    `<text x="184" y="162" font-family="${FONT}" font-weight="600" font-size="11" fill="${c.muted}">Of priced are free</text>`,
    `<rect x="320" y="104" width="136" height="74" rx="12" fill="${c.panel}" stroke="${c.border}" stroke-width="1"/>`,
    `<text x="332" y="140" font-family="${FONT}" font-weight="800" font-size="28" fill="${c.ink}">${model.cityCount}</text>`,
    `<text x="332" y="162" font-family="${FONT}" font-weight="600" font-size="11" fill="${c.muted}">Florida cities</text>`,
    logoFragment({ x: 24, y: 196, height: 22, ink: c.ink }),
    `<text x="456" y="212" text-anchor="end" font-family="${FONT}" font-weight="600" font-size="11" fill="${c.muted}">${escapeXml(asOfLabel ? `Verified ${asOfLabel} · gowayfind.com` : "gowayfind.com/reports")}</text>`,
    `</svg>`,
  ].join("");
}

/**
 * Self-contained 480x200 SVG verification card for a verified Florida event.
 * If the event is unknown/unverified, renders a neutral unavailable card
 * without making any verification claim.
 */
export function renderOrganizerEventCardSvg({ event = null, theme = "dark" } = {}) {
  const t = badgeTheme(theme);
  const c = CARD_THEMES[t];
  const valid = Boolean(event && event.slug && event.name);
  if (!valid) {
    const label = "Wayfind Florida Events Calendar";
    return [
      `<svg xmlns="http://www.w3.org/2000/svg" width="${EVENT_CARD_W}" height="${EVENT_CARD_H}" viewBox="0 0 480 200" role="img" aria-label="${escapeXml(label)}">`,
      `<title>${escapeXml(label)}</title>`,
      `<rect x="1.5" y="1.5" width="477" height="197" rx="18" fill="${c.bg}" stroke="${c.border}" stroke-width="2"/>`,
      `<text x="24" y="42" font-family="${FONT}" font-weight="800" font-size="11" letter-spacing="1.8" fill="${c.kicker}">WAYFIND FLORIDA EVENTS</text>`,
      `<text x="24" y="88" font-family="${FONT}" font-weight="800" font-size="20" fill="${c.ink}">Event listing unavailable</text>`,
      `<text x="24" y="118" font-family="${FONT}" font-weight="500" font-size="13" fill="${c.muted}">Browse Florida events at gowayfind.com/florida-events</text>`,
      logoFragment({ x: 24, y: 152, height: 22, ink: c.ink }),
      `</svg>`,
    ].join("");
  }

  const title = cleanText(event.name, 34);
  const city = cleanText(event.city || "Florida", 28);
  const startLabel = formatIsoShortDate(event.start_date);
  const endLabel = formatIsoShortDate(event.end_date);
  const dateLine = startLabel
    ? endLabel && endLabel !== startLabel
      ? `${startLabel} to ${endLabel}`
      : startLabel
    : "Dates confirmed on Wayfind";
  const priceLabel = event.price_kind === "free" ? "FREE ADMISSION" : event.price_kind === "paid" ? "TICKETED EVENT" : "VERIFIED LISTING";
  const aria = `${title} in ${city}: verified Florida event listing on Wayfind (${dateLine}).`;

  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${EVENT_CARD_W}" height="${EVENT_CARD_H}" viewBox="0 0 480 200" role="img" aria-label="${escapeXml(aria)}">`,
    `<title>${escapeXml(aria)}</title>`,
    `<rect x="1.5" y="1.5" width="477" height="197" rx="18" fill="${c.bg}" stroke="${c.border}" stroke-width="2"/>`,
    `<text x="24" y="34" font-family="${FONT}" font-weight="800" font-size="10.5" letter-spacing="1.8" fill="${c.kicker}">VERIFIED FLORIDA EVENT LISTING</text>`,
    `<rect x="336" y="16" width="120" height="24" rx="12" fill="${c.pillBg}"/>`,
    `<text x="396" y="32" text-anchor="middle" font-family="${FONT}" font-weight="800" font-size="10" letter-spacing="0.6" fill="${c.pillText}">${escapeXml(priceLabel)}</text>`,
    `<text x="24" y="76" font-family="${FONT}" font-weight="800" font-size="22" fill="${c.ink}">${escapeXml(title)}</text>`,
    `<text x="24" y="106" font-family="${FONT}" font-weight="600" font-size="14" fill="${c.muted}">${escapeXml(`${city}, FL · ${dateLine}`)}</text>`,
    `<text x="24" y="130" font-family="${FONT}" font-weight="500" font-size="12" fill="${c.muted}">Confirmed dates, viewing notes, and local tips on Wayfind</text>`,
    logoFragment({ x: 24, y: 156, height: 22, ink: c.ink }),
    `<text x="456" y="172" text-anchor="end" font-family="${FONT}" font-weight="600" font-size="11" fill="${c.muted}">gowayfind.com/florida-events</text>`,
    `</svg>`,
  ].join("");
}

/**
 * Build one-click embed snippets (HTML <figure> data card, zero-image editorial
 * HTML citation, and AP-style plain text / Markdown quote) for the 2027 Free
 * Things Index statewide or for any single ranked Florida city.
 */
export function buildStatCardEmbedSnippets({ siteUrl = SITE_URL, model, cityQuery = "", theme = "dark" } = {}) {
  const base = String(siteUrl || SITE_URL).replace(/\/+$/, "");
  const t = badgeTheme(theme);
  const city = findFreeThingsCity(model, cityQuery);
  const reportUrl = `${base}${FREE_INDEX_PUBLIC_PATH}`;
  const asOfText = formatIsoLongDate(model?.asOf);
  const imgParams = new URLSearchParams({ dataset: "free-things-2027", theme: t });
  if (city) imgParams.set("city", slugifyCity(city.city));
  const imgSrc = `${base}${EMBED_STAT_CARD_API}?${imgParams.toString()}`;

  if (city) {
    const cityName = cleanText(city.city, 40);
    const cityHubUrl = city.hubHref ? `${base}${city.hubHref}` : null;
    const alt = `${cityName}, Florida ranked #${city.rank} in the Wayfind ${FREE_INDEX_PUBLIC_TITLE} with ${city.freeTotal} verified free things to do`;
    const shareClause = city.freeSharePct != null ? ` (${city.freeSharePct}% of priced listings free)` : "";
    const cityLinkPart = cityHubUrl
      ? ` Explore <a href="${escapeXml(cityHubUrl)}" target="_blank" rel="noopener">things to do in ${escapeXml(cityName)}</a>.`
      : "";
    const figureHtml = [
      `<figure style="margin:0;max-width:${STAT_CARD_W}px">`,
      `<a href="${escapeXml(reportUrl)}" target="_blank" rel="noopener">`,
      `<img src="${escapeXml(imgSrc)}" alt="${escapeXml(alt)}" width="${STAT_CARD_W}" height="${STAT_CARD_H}" style="border:0;max-width:100%;height:auto;display:block" loading="lazy">`,
      `</a>`,
      `<figcaption style="margin-top:8px;font-size:13px;line-height:1.45">Source: <a href="${escapeXml(reportUrl)}" target="_blank" rel="noopener">Wayfind ${escapeXml(FREE_INDEX_PUBLIC_TITLE)}</a>${asOfText ? ` (data verified ${escapeXml(asOfText)})` : ""}.${cityLinkPart}</figcaption>`,
      `</figure>`,
    ].join("");
    const editorialHtml =
      `${escapeXml(cityName)} ranks #${city.rank} in Florida with ${city.freeTotal} verified free things to do${escapeXml(shareClause)}, according to the ` +
      `<a href="${escapeXml(reportUrl)}" target="_blank" rel="noopener">Wayfind ${escapeXml(FREE_INDEX_PUBLIC_TITLE)}</a>` +
      `${asOfText ? ` (data verified ${escapeXml(asOfText)})` : ""}.${cityLinkPart}`;
    const plainText =
      `According to Wayfind's ${FREE_INDEX_PUBLIC_TITLE}, ${cityName} ranks #${city.rank} in Florida with ${city.freeTotal} verified free things to do${shareClause}${asOfText ? ` as of ${asOfText}` : ""}. Source: ${reportUrl}`;
    const markdown =
      `According to the [Wayfind ${FREE_INDEX_PUBLIC_TITLE}](${reportUrl}), ${cityName} ranks #${city.rank} in Florida with ${city.freeTotal} verified free things to do${shareClause}${asOfText ? ` (verified ${asOfText})` : ""}.`;

    return {
      scope: "city",
      city: cityName,
      rank: city.rank,
      imgSrc,
      reportUrl,
      cityHubUrl,
      figureHtml,
      editorialHtml,
      plainText,
      markdown,
    };
  }

  const totalFree = Number.isFinite(model?.totalFree) ? model.totalFree : null;
  const cityCount = Number.isFinite(model?.cityCount) ? model.cityCount : null;
  const freeShare = Number.isFinite(model?.statewideFreeSharePct) ? model.statewideFreeSharePct : null;
  const alt = totalFree
    ? `Wayfind ${FREE_INDEX_PUBLIC_TITLE}: ${totalFree} verified free things to do across ${cityCount} Florida cities`
    : `Wayfind ${FREE_INDEX_PUBLIC_TITLE}`;
  const figureHtml = [
    `<figure style="margin:0;max-width:${STAT_CARD_W}px">`,
    `<a href="${escapeXml(reportUrl)}" target="_blank" rel="noopener">`,
    `<img src="${escapeXml(imgSrc)}" alt="${escapeXml(alt)}" width="${STAT_CARD_W}" height="${STAT_CARD_H}" style="border:0;max-width:100%;height:auto;display:block" loading="lazy">`,
    `</a>`,
    `<figcaption style="margin-top:8px;font-size:13px;line-height:1.45">Source: <a href="${escapeXml(reportUrl)}" target="_blank" rel="noopener">Wayfind ${escapeXml(FREE_INDEX_PUBLIC_TITLE)}</a>${asOfText ? ` (data verified ${escapeXml(asOfText)})` : ""}.</figcaption>`,
    `</figure>`,
  ].join("");
  const leadSentence = totalFree && cityCount && freeShare != null
    ? `${freeShare}% of priced Florida attractions and community events are free (${totalFree} verified free experiences across ${cityCount} cities)`
    : `Wayfind publishes city by city counts of verified free beaches, parks, museums, and community events across Florida`;
  const editorialHtml =
    `${escapeXml(leadSentence)}, according to the ` +
    `<a href="${escapeXml(reportUrl)}" target="_blank" rel="noopener">Wayfind ${escapeXml(FREE_INDEX_PUBLIC_TITLE)}</a>` +
    `${asOfText ? ` (data verified ${escapeXml(asOfText)})` : ""}.`;
  const plainText =
    `According to Wayfind's ${FREE_INDEX_PUBLIC_TITLE}, ${leadSentence}${asOfText ? ` as of ${asOfText}` : ""}. Full data: ${reportUrl}`;
  const markdown =
    `According to the [Wayfind ${FREE_INDEX_PUBLIC_TITLE}](${reportUrl}), ${leadSentence}${asOfText ? ` (verified ${asOfText})` : ""}.`;

  return {
    scope: "statewide",
    city: null,
    rank: null,
    imgSrc,
    reportUrl,
    cityHubUrl: null,
    figureHtml,
    editorialHtml,
    plainText,
    markdown,
  };
}

/**
 * Build one-click resource link & SVG card embed snippets for a verified
 * Florida event organizer (parade, festival, lights display, or market).
 */
export function buildOrganizerEventEmbedSnippets({ siteUrl = SITE_URL, event, theme = "dark" } = {}) {
  const base = String(siteUrl || SITE_URL).replace(/\/+$/, "");
  const t = badgeTheme(theme);
  const slug = cleanText(event?.slug || "", 160);
  const name = cleanText(event?.name || "Florida Event", 80);
  const city = cleanText(event?.city || "Florida", 40);
  const rawHref = typeof event?.detailHref === "string" ? event.detailHref.trim() : "";
  const safeDetailPath = /^\/[a-z0-9/_-]+$/i.test(rawHref) && !rawHref.includes("..") ? rawHref : "";
  const eventUrl = safeDetailPath
    ? `${base}${safeDetailPath}`
    : slug
      ? `${base}/florida-events/${encodeURIComponent(slug)}`
      : `${base}/florida-events`;
  const imgSrc = slug
    ? `${base}${EMBED_STAT_CARD_API}?dataset=event&slug=${encodeURIComponent(slug)}&theme=${t}`
    : `${base}${EMBED_STAT_CARD_API}?dataset=event&theme=${t}`;
  const alt = `${name} in ${city}: verified Florida event details on Wayfind`;

  const figureHtml = [
    `<figure style="margin:0;max-width:${EVENT_CARD_W}px">`,
    `<a href="${escapeXml(eventUrl)}" target="_blank" rel="noopener">`,
    `<img src="${escapeXml(imgSrc)}" alt="${escapeXml(alt)}" width="${EVENT_CARD_W}" height="${EVENT_CARD_H}" style="border:0;max-width:100%;height:auto;display:block" loading="lazy">`,
    `</a>`,
    `<figcaption style="margin-top:8px;font-size:13px;line-height:1.45">View confirmed dates, times, and visitor notes for <a href="${escapeXml(eventUrl)}" target="_blank" rel="noopener">${escapeXml(name)} on Wayfind</a>.</figcaption>`,
    `</figure>`,
  ].join("");
  const htmlLink = `<a href="${escapeXml(eventUrl)}" target="_blank" rel="noopener">See confirmed dates, times, and visitor guide for ${escapeXml(name)} on Wayfind</a>`;
  const plainText = `Find confirmed dates, times, and local visitor notes for ${name} (${city}, FL) on Wayfind: ${eventUrl}`;

  return {
    slug,
    name,
    city,
    eventUrl,
    imgSrc,
    figureHtml,
    htmlLink,
    plainText,
  };
}

/** Valid JSON-LD graph for /embed (passes lib/jsonLdCheck.js). */
export function embedHubSchema({ siteUrl = SITE_URL, description = EMBED_HUB_DESCRIPTION, today = null } = {}) {
  const base = String(siteUrl || SITE_URL).replace(/\/+$/, "");
  const url = `${base}${EMBED_HUB_PATH}`;
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${url}#webpage`,
        url,
        name: EMBED_HUB_TITLE,
        description,
        inLanguage: "en-US",
        isPartOf: { "@id": WEBSITE_ID },
        about: { "@id": ORG_ID },
        publisher: { "@id": ORG_ID },
        speakable: {
          "@type": "SpeakableSpecification",
          cssSelector: [...EMBED_SPEAKABLE_SELECTORS],
        },
        ...(today ? { dateModified: today } : {}),
        mainEntity: {
          "@type": "ItemList",
          name: "Wayfind Embeddable Florida Data Cards and Organizer Widgets",
          numberOfItems: 3,
          itemListElement: [
            {
              "@type": "ListItem",
              position: 1,
              name: "Florida Free Things to Do Index 2027 City Stat Cards",
              url: `${base}${FREE_INDEX_PUBLIC_PATH}`,
            },
            {
              "@type": "ListItem",
              position: 2,
              name: "Verified Florida Event Organizer Resource Cards",
              url: `${base}/florida-events`,
            },
            {
              "@type": "ListItem",
              position: 3,
              name: "Top Rated on Wayfind Venue Website Badge",
              url: `${base}/badge`,
            },
          ],
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Home", item: `${base}/` },
          { "@type": "ListItem", position: 2, name: "Press and Local Organizers", item: `${base}/press` },
          { "@type": "ListItem", position: 3, name: "Embed Data Cards & Widgets", item: url },
        ],
      },
    ],
  };
}
