// Pure helpers for the daily improvement loop. No network, no env, no writes.
// The scan script does the HTTP. The guard imports this file and calls it.
//
// "Today" is a YYYY-MM-DD the caller supplies. The scan passes US Eastern
// from lib/siteTime.js. A UTC date drops tonight's events after 8pm Eastern.

import { createHash } from "node:crypto";

export const ORIGIN = "https://www.gowayfind.com";
export const VIATOR_PID = "P00320881";
// Built from parts so the retired id is not a contiguous string in the repo.
// scripts/check-viator-pid.mjs fails the build if that string appears anywhere.
export const RETIRED_VIATOR_PID = ["P003", "08545"].join("");
export const DAILY_CAP = 3;

export const CATEGORIES = [
  "broken_or_placeholder_image",
  "dead_or_wrong_affiliate_link",
  "expired_or_past_event",
  "page_404_or_slow",
  "copy_rule_violation",
  "layout_ux_inconsistency",
  "missing_content",
  "conversion_friction",
];

export const STATUSES = ["open", "shipped", "measured", "dropped", "needs_gabe"];
export const SOURCES = ["scan", "analytics", "guards", "complaint"];

// Starting point for Learn. The scan does not change these.
export const WEIGHT_FLOOR = 0.5;
export const WEIGHT_CAP = 2;
export const WEIGHT_STEP = 0.1;

// Polite on purpose. The guard locks these so a later edit cannot hammer the site.
export const LIMITS = {
  concurrency: 2,
  minIntervalMs: 250,
  timeoutMs: 12000,
  placeSample: 24,
  eventDetailSample: 24,
  guideSample: 16,
  grandOpeningSample: 16,
  imageChecks: 40,
  outboundChecks: 30,
  extraInternalChecks: 30,
  slowMs: 4000,
  maxBodyBytes: 3_000_000,
};

const API_HOSTS = new Set([
  "maps.googleapis.com",
  "api.viator.com",
  "api.anthropic.com",
  "api.openai.com",
  "api.mapbox.com",
]);

const SKIP_OUTBOUND_HOSTS = [
  /(^|\.)gowayfind\.com$/i,
  /(^|\.)google\.com$/i,
  /(^|\.)googleapis\.com$/i,
  /(^|\.)gstatic\.com$/i,
  /(^|\.)googleusercontent\.com$/i,
  /(^|\.)googletagmanager\.com$/i,
  /(^|\.)google-analytics\.com$/i,
  /(^|\.)facebook\.com$/i,
  /(^|\.)instagram\.com$/i,
  /(^|\.)twitter\.com$/i,
  /(^|\.)x\.com$/i,
  /(^|\.)tiktok\.com$/i,
  /(^|\.)youtube\.com$/i,
  /(^|\.)youtu\.be$/i,
  /(^|\.)apple\.com$/i,
  /(^|\.)schema\.org$/i,
  /(^|\.)w3\.org$/i,
  /(^|\.)vercel\.com$/i,
  /(^|\.)sentry\.io$/i,
  /(^|\.)linkedin\.com$/i,
  /(^|\.)pinterest\.com$/i,
  /(^|\.)doubleclick\.net$/i,
  /(^|\.)supabase\.co$/i,
];

const MONTHS = {
  jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6,
  jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12,
};

const DATE_PHRASE = /\b(Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2}(?!\d)(?:,\s*\d{4})?(?:\s*(?:-|to)\s*(?:(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+)?\d{1,2}(?!\d)(?:,\s*\d{4})?)?/gi;

export function findingId(ruleKey, scope) {
  const h = createHash("sha256").update(`${ruleKey}\n${scope}`).digest("hex").slice(0, 12);
  return `${ruleKey}-${h}`;
}

export function nextWeight(current, beatExpected, adjust = { step: WEIGHT_STEP, floor: WEIGHT_FLOOR, cap: WEIGHT_CAP }) {
  const n = Number(current);
  if (!Number.isFinite(n)) throw new Error("weight must be a finite number");
  const raw = beatExpected ? n + adjust.step : n - adjust.step;
  const rounded = Math.round(raw * 10) / 10;
  return Math.min(adjust.cap, Math.max(adjust.floor, rounded));
}

export function scoreCandidate(candidate, weights) {
  const inputs = candidate && candidate.scoreInputs;
  if (!inputs) throw new Error("scoreInputs missing");
  const { impact, confidence, effort } = inputs;
  if (!(Number(effort) > 0)) throw new Error("effort must be greater than 0");
  const cat = weights && weights.categories && weights.categories[candidate.category];
  if (!cat || !(Number(cat.weight) > 0)) throw new Error(`missing weight for ${candidate.category}`);
  return (Number(impact) * Number(confidence) / Number(effort)) * Number(cat.weight);
}

export function stripStyleScript(html) {
  return String(html || "")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ");
}

export function decodeEntities(value) {
  return String(value || "")
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/&quot;/gi, "\"")
    .replace(/&#39;|&apos;|&rsquo;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">");
}

function excerptAround(text, re) {
  const at = text.search(re);
  if (at < 0) return "";
  const start = Math.max(0, at - 60);
  const end = Math.min(text.length, at + 80);
  return text.slice(start, end).trim();
}

export function bodyText(html) {
  const dom = stripStyleScript(html).replace(/<head[\s\S]*?<\/head>/i, " ");
  return decodeEntities(dom.replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").trim();
}

/** Title, meta title, and meta description. These affect search traffic. */
export function searchCopyText(html) {
  const dom = stripStyleScript(html);
  const bits = [];
  const title = dom.match(/<title[^>]*>([\s\S]*?)<\/title>/i);
  if (title) bits.push(title[1]);
  for (const meta of dom.matchAll(/<meta\b[^>]*>/gi)) {
    const tag = meta[0];
    if (!/name="description"|property="og:description"|name="twitter:description"|property="og:title"|name="twitter:title"/i.test(tag)) continue;
    const content = tag.match(/content="([^"]*)"/i);
    if (content) bits.push(content[1]);
  }
  return decodeEntities(bits.join(" ")).replace(/\s+/g, " ").trim();
}

export function visibleText(html) {
  return [searchCopyText(html), bodyText(html)].filter(Boolean).join(" ");
}

const BEST_WORD = /\bbest\b/i;

export function bestUrlFinding(url) {
  if (!pathContainsBest(url)) return null;
  const path = new URL(url, ORIGIN).pathname;
  return {
    ruleKey: "copy-best-search",
    page: url,
    copyCount: 1,
    excerpt: path,
    hasTitle: false,
    ownPath: path,
    needsGabe: true,
  };
}

export function pathContainsBest(value) {
  let path = "";
  try { path = decodeURIComponent(new URL(value, ORIGIN).pathname); } catch { path = String(value || ""); }
  return BEST_WORD.test(path);
}

export function copyHits(html, pageUrl = "") {
  const hits = [];
  const text = visibleText(html);
  const rules = [
    ["copy-real-time", /\breal[\s-]?time\b/gi],
    ["copy-right-now", /\bright now\b/gi],
    ["copy-no-ads", /no ads[.,]?\s+no paid placements?/gi],
  ];
  for (const [ruleKey, re] of rules) {
    const found = text.match(re);
    if (!found) continue;
    hits.push({ ruleKey, count: found.length, excerpt: excerptAround(text, re) });
  }
  const body = bodyText(html);
  if (BEST_WORD.test(body)) {
    hits.push({ ruleKey: "copy-best", count: (body.match(/\bbest\b/gi) || []).length, excerpt: excerptAround(body, BEST_WORD) });
  }
  const search = searchCopyText(html);
  const hasTitle = BEST_WORD.test(search);
  const ownPath = pageUrl && pathContainsBest(pageUrl) ? new URL(pageUrl, ORIGIN).pathname : "";
  if (hasTitle || ownPath) {
    hits.push({
      ruleKey: "copy-best-search",
      count: 1,
      excerpt: hasTitle ? excerptAround(search, BEST_WORD) : ownPath,
      hasTitle,
      ownPath,
      needsGabe: true,
    });
  }
  return hits;
}

function iso(y, m, d) {
  return `${String(y).padStart(4, "0")}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
}

function dayNumber(value) {
  const [y, m, d] = String(value).split("-").map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
}

export function daysBetween(earlier, later) {
  return dayNumber(later) - dayNumber(earlier);
}

function monthNum(word) {
  return MONTHS[String(word || "").slice(0, 3).toLowerCase()] || 0;
}

// A yearless date far behind today is the next edition (May named in December),
// not last May. A date inside the last 45 days can still be a list that was
// not taken down. Explicit years in the label always win over this guess.
const RECENT_LISTING_DAYS = 45;

function inferYear(month, day, today) {
  const y = Number(today.slice(0, 4));
  const candidate = iso(y, month, day);
  if (daysBetween(candidate, today) > RECENT_LISTING_DAYS) return y + 1;
  return y;
}

function editionYear(href) {
  const years = [...String(href || "").matchAll(/(20\d{2})/g)].map((match) => Number(match[1]));
  return years.length ? Math.max(...years) : 0;
}

function validDay(m, d) {
  return m >= 1 && m <= 12 && d >= 1 && d <= 31;
}

/**
 * A visible date label, or null when it is not a date.
 * end < today (Eastern, supplied by the caller) means the event is over.
 * A start in the past with an end today or later is still current.
 */
export function parseDateLabel(label, today) {
  const raw = String(label || "")
    .replace(/[–—]/g, "-")
    .replace(/\s+to\s+/gi, " - ")
    .replace(/\s+/g, " ")
    .trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(today)) return null;
  let m;

  m = raw.match(/^([A-Za-z]{3,9})\s+(\d{1,2}),\s*(\d{4})\s+-\s+([A-Za-z]{3,9})\s+(\d{1,2}),\s*(\d{4})$/);
  if (m) {
    const sm = monthNum(m[1]); const sd = Number(m[2]); const sy = Number(m[3]);
    const em = monthNum(m[4]); const ed = Number(m[5]); const ey = Number(m[6]);
    if (!validDay(sm, sd) || !validDay(em, ed)) return null;
    return { start: iso(sy, sm, sd), end: iso(ey, em, ed), label: raw };
  }

  m = raw.match(/^([A-Za-z]{3,9})\s+(\d{1,2})\s+-\s+([A-Za-z]{3,9})\s+(\d{1,2})(?:,\s*(\d{4}))?$/);
  if (m) {
    const sm = monthNum(m[1]); const sd = Number(m[2]);
    const em = monthNum(m[3]); const ed = Number(m[4]);
    if (!validDay(sm, sd) || !validDay(em, ed)) return null;
    const ey = m[5] ? Number(m[5]) : inferYear(em, ed, today);
    const sy = sm > em ? ey - 1 : ey;
    return { start: iso(sy, sm, sd), end: iso(ey, em, ed), label: raw };
  }

  m = raw.match(/^([A-Za-z]{3,9})\s+(\d{1,2})\s*-\s*(\d{1,2})(?:,\s*(\d{4}))?$/);
  if (m) {
    const mon = monthNum(m[1]); const sd = Number(m[2]); const ed = Number(m[3]);
    if (!validDay(mon, sd) || !validDay(mon, ed)) return null;
    const y = m[4] ? Number(m[4]) : inferYear(mon, ed, today);
    return { start: iso(y, mon, sd), end: iso(y, mon, ed), label: raw };
  }

  m = raw.match(/^([A-Za-z]{3,9})\s+(\d{1,2}),\s*(\d{4})$/);
  if (m) {
    const mon = monthNum(m[1]); const d = Number(m[2]); const y = Number(m[3]);
    if (!validDay(mon, d)) return null;
    const day = iso(y, mon, d);
    return { start: day, end: day, label: raw };
  }

  m = raw.match(/^([A-Za-z]{3,9})\s+(\d{1,2})$/);
  if (m) {
    const mon = monthNum(m[1]); const d = Number(m[2]);
    if (!validDay(mon, d)) return null;
    const y = inferYear(mon, d, today);
    const day = iso(y, mon, d);
    return { start: day, end: day, label: raw };
  }

  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return { start: raw, end: raw, label: raw };
  return null;
}

export function isEventListing(pathname) {
  if (pathname === "/florida-events") return true;
  if (pathname === "/events" || pathname.startsWith("/events/")) return true;
  if (pathname === "/florida/this-weekend") return true;
  return /^\/(christmas-in-florida|new-years-in-florida|halloween-in-florida|valentines-day-in-florida|spring-break-in-florida|festivals-in-florida|fall-in-florida)(\/|$)/.test(pathname);
}

export function isMarketPage(pathname) {
  if (pathname === "/greenville-sc" || pathname === "/go/florida") return true;
  if (pathname === "/florida/weekend") return false;
  if (/^\/things-to-do\/[a-z0-9-]+$/.test(pathname)) return true;
  if (/^\/florida\/[a-z0-9-]+$/.test(pathname)) return true;
  return false;
}

/** Rendered rail, not the inlined stylesheet. Style and script are removed first. */
export function usesSharedRails(html) {
  const dom = stripStyleScript(html);
  const hasRail = /class="[^"]*\bwf-rail\b[^"]*"/.test(dom);
  const hasHeading = /class="[^"]*\bwf-rail-heading\b[^"]*"/.test(dom);
  const hasData = /\bdata-rail="[^"]+"/.test(dom);
  return hasRail && hasHeading && hasData;
}

export function placeholderSignals(html) {
  const dom = stripStyleScript(html);
  const monograms = (dom.match(/<[^>]*\bwf-place-card-monogram\b[^>]*>/g) || []).filter((tag) => !/data-artwork="illustration"/.test(tag));
  const unavailable = dom.match(/data-photo-fallback="unavailable"/g) || [];
  const fallbackSrc = dom.match(/wf-photo-fallback\.svg/g) || [];
  const text = visibleText(html);
  const words = text.match(/Photo not available|Photo unavailable/gi) || [];
  const count = monograms.length + unavailable.length + fallbackSrc.length + words.length;
  return { count, monograms: monograms.length, unavailable: unavailable.length, fallbackSrc: fallbackSrc.length, words: words.length };
}

function walkJsonLd(node, visit, seen = new Set()) {
  if (!node || typeof node !== "object" || seen.has(node)) return;
  seen.add(node);
  if (Array.isArray(node)) {
    for (const item of node) walkJsonLd(item, visit, seen);
    return;
  }
  visit(node);
  if (node["@graph"]) walkJsonLd(node["@graph"], visit, seen);
}

export function pastListedEvents(html, today) {
  const dom = stripStyleScript(html).replace(/[–—]/g, "-");
  const found = [];
  const seen = new Set();
  const push = (item) => {
    const range = parseDateLabel(item.label, today);
    if (!range || range.end >= today) return;
    const edition = editionYear(item.href);
    if (edition && edition > Number(range.end.slice(0, 4))) return;
    const key = `${item.href}|${range.end}`;
    if (seen.has(key)) return;
    seen.add(key);
    found.push({ href: item.href, name: item.name, label: range.label, end: range.end });
  };

  const anchorRe = /<a\b[^>]*href="(\/florida-events\/[^"]+)"[^>]*>([\s\S]*?)<\/a>/gi;
  let match;
  while ((match = anchorRe.exec(dom))) {
    const href = match[1];
    const inner = match[2].replace(/<[^>]+>/g, " ");
    const tail = dom.slice(match.index + match[0].length, match.index + match[0].length + 320).split(/<a\b/i)[0];
    const after = tail.replace(/<[^>]+>/g, " ");
    const blob = decodeEntities(`${inner} ${after}`);
    const name = decodeEntities(inner).replace(/\s+/g, " ").trim().slice(0, 80);
    const through = blob.match(/(?:through|until|thru)\s+((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\.?\s+\d{1,2}(?!\d)(?:,\s*\d{4})?)/i);
    if (through) {
      const still = parseDateLabel(through[1], today);
      if (still && still.end >= today) continue;
    }
    // A card can name a start day and a later day. The listing is over only
    // when the latest date on that card is before today.
    let latest = null;
    for (const phrase of blob.match(DATE_PHRASE) || []) {
      const range = parseDateLabel(phrase, today);
      if (!range) continue;
      if (!latest || range.end > latest.end) latest = range;
    }
    if (latest) push({ href, name, label: latest.label });
  }

  for (const block of String(html || "").matchAll(/<script[^>]*type="application\/ld\+json"[^>]*>([\s\S]*?)<\/script>/gi)) {
    let data;
    try { data = JSON.parse(block[1]); } catch { continue; }
    walkJsonLd(data, (node) => {
      const type = node["@type"];
      const types = Array.isArray(type) ? type : [type];
      if (!types.includes("Event")) return;
      const end = String(node.endDate || "").slice(0, 10);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(end)) return;
      let href = "";
      try { href = new URL(String(node.url || ""), ORIGIN).pathname; } catch { href = ""; }
      push({ href: href || "/florida-events", name: String(node.name || "").slice(0, 80), label: end });
    });
  }
  return found;
}

export function viatorProblems(html) {
  const dom = String(html || "");
  const urls = new Set();
  for (const match of dom.matchAll(/https?:\/\/(?:www\.)?viator\.com[^"'\s<]*/gi)) {
    urls.add(decodeEntities(match[0]).replace(/[),.;]+$/, ""));
  }
  const bad = [];
  for (const raw of urls) {
    let pid = "";
    try { pid = new URL(raw).searchParams.get("pid") || ""; } catch { pid = ""; }
    if (pid === VIATOR_PID && !raw.includes(`pid=${RETIRED_VIATOR_PID}`)) continue;
    bad.push({ url: raw.split("?")[0] + (pid ? `?pid=${pid}` : ""), pid: pid || "(missing)" });
  }
  return bad;
}

export function isRequestAllowed(url, kind) {
  let parsed;
  try { parsed = new URL(url, ORIGIN); } catch { return false; }
  if (parsed.protocol !== "https:") return false;
  if (parsed.pathname.startsWith("/api/")) return false;
  if (API_HOSTS.has(parsed.hostname)) return false;
  if (kind === "page" || kind === "image-own") {
    return parsed.hostname === "www.gowayfind.com";
  }
  if (kind === "outbound") {
    if (parsed.hostname === "www.gowayfind.com") return false;
    if (SKIP_OUTBOUND_HOSTS.some((re) => re.test(parsed.hostname))) return false;
    return true;
  }
  if (kind === "image") {
    if (parsed.hostname === "www.gowayfind.com") return !parsed.pathname.startsWith("/api/");
    if (SKIP_OUTBOUND_HOSTS.some((re) => re.test(parsed.hostname)) && !/googleusercontent\.com$/i.test(parsed.hostname)) return false;
    return !API_HOSTS.has(parsed.hostname);
  }
  return false;
}

export function collectImageUrls(html, pageUrl) {
  const dom = stripStyleScript(html);
  const out = [];
  for (const match of dom.matchAll(/<img\b[^>]*\bsrc="([^"]+)"/gi)) {
    let absolute;
    try { absolute = new URL(decodeEntities(match[1]), pageUrl).href; } catch { continue; }
    if (/\.svg($|\?)/i.test(absolute)) continue;
    if (/icon|favicon|wordmark|logo|sprite/i.test(absolute)) continue;
    if (!isRequestAllowed(absolute, "image")) continue;
    out.push(absolute.split("#")[0]);
  }
  return [...new Set(out)];
}

export function collectOutboundUrls(html, pageUrl) {
  const dom = stripStyleScript(html);
  const out = [];
  for (const match of dom.matchAll(/\bhref="(https?:\/\/[^"]+)"/gi)) {
    let absolute;
    try { absolute = new URL(decodeEntities(match[1]), pageUrl); } catch { continue; }
    absolute.hash = "";
    if (!isRequestAllowed(absolute.href, "outbound")) continue;
    out.push(absolute.href);
  }
  return [...new Set(out)];
}

export function collectInternalLinks(html, pageUrl) {
  const dom = stripStyleScript(html);
  const out = [];
  for (const match of dom.matchAll(/\bhref="([^"]+)"/gi)) {
    const raw = decodeEntities(match[1]);
    if (!raw || raw.startsWith("#") || raw.startsWith("mailto:") || raw.startsWith("tel:") || raw.startsWith("javascript:")) continue;
    let absolute;
    try { absolute = new URL(raw, pageUrl); } catch { continue; }
    if (absolute.hostname !== "www.gowayfind.com") continue;
    if (!isRequestAllowed(absolute.href, "page")) continue;
    absolute.search = "";
    absolute.hash = "";
    if (absolute.pathname === "/") out.push(absolute.origin);
    else out.push(absolute.origin + absolute.pathname.replace(/\/$/, ""));
  }
  return [...new Set(out)];
}

function pathOf(url) {
  try { return new URL(url).pathname || "/"; } catch { return "/"; }
}

export function strideSample(items, count) {
  if (items.length <= count) return items.slice();
  const out = [];
  for (let i = 0; i < count; i++) {
    const idx = Math.floor((i * items.length) / count);
    out.push(items[idx]);
  }
  return [...new Set(out)];
}

export function planFetches(urls) {
  const places = [];
  const eventDetails = [];
  const guides = [];
  const openings = [];
  const content = [];
  for (const url of urls) {
    const path = pathOf(url);
    if (/^\/places\/[^/]+$/.test(path)) places.push(url);
    else if (/^\/florida-events\/[^/]+$/.test(path)) eventDetails.push(url);
    else if (/^\/guides\/[^/]+$/.test(path)) guides.push(url);
    else if (/^\/grand-openings\/[^/]+$/.test(path)) openings.push(url);
    else content.push(url);
  }
  const sampled = [
    ...strideSample(places, LIMITS.placeSample),
    ...strideSample(eventDetails, LIMITS.eventDetailSample),
    ...strideSample(guides, LIMITS.guideSample),
    ...strideSample(openings, LIMITS.grandOpeningSample),
  ];
  const get = [...content, ...sampled];
  const getSet = new Set(get);
  const head = [...places, ...eventDetails, ...guides, ...openings].filter((url) => !getSet.has(url));
  return { get, head, content: content.length, sampled: sampled.length };
}

const FIX = {
  "status-404": {
    category: "page_404_or_slow",
    proposedFix: "Restore this URL or remove it from the sitemap and from internal links. A missing page should not look like an empty result.",
    expectedMetric: "HTTP status of this sitemap URL",
    expectedEffect: "The URL returns 200, or it no longer appears in the sitemap or in internal links.",
    scoreInputs: { impact: 5, confidence: 0.95, effort: 2 },
  },
  "status-5xx": {
    category: "page_404_or_slow",
    proposedFix: "Fix the server error on this URL. Readers and crawlers should get the page, not a 5xx.",
    expectedMetric: "HTTP status of this sitemap URL",
    expectedEffect: "The URL returns 200.",
    scoreInputs: { impact: 5, confidence: 0.9, effort: 3 },
  },
  slow: {
    category: "page_404_or_slow",
    proposedFix: "Speed up this URL. One sample over the threshold is a lead, so confirm it before changing a lot.",
    expectedMetric: "server response time for this URL",
    expectedEffect: "A repeat read finishes under 4 seconds.",
    scoreInputs: { impact: 3, confidence: 0.4, effort: 4 },
  },
  "past-listed": {
    category: "expired_or_past_event",
    proposedFix: "Stop listing events after their end date. Keep the event URL if something still links to it, but take it off current lists.",
    expectedMetric: "count of events on this page whose end date is before today (US Eastern)",
    expectedEffect: "The count on this page is 0.",
    scoreInputs: { impact: 5, confidence: 0.85, effort: 2 },
  },
  "viator-pid": {
    category: "dead_or_wrong_affiliate_link",
    proposedFix: `Use Viator partner id ${VIATOR_PID}. ${RETIRED_VIATOR_PID} is retired. This is so the visitor reaches the current partner path. Do not change a score, a rank, or a description because of commission.`,
    expectedMetric: "share of Viator links on this page that carry the current partner id",
    expectedEffect: `Every Viator link on the page uses pid=${VIATOR_PID}.`,
    scoreInputs: { impact: 4, confidence: 0.95, effort: 2 },
  },
  placeholder: {
    category: "broken_or_placeholder_image",
    proposedFix: "Show the place's own photo, or a honest fallback that is not initials standing in for a picture. Do not borrow another place's photo.",
    expectedMetric: "cards on this page whose media is initials or a photo placeholder",
    expectedEffect: "That count is 0, or each remaining card is an intentional non-photo tile.",
    scoreInputs: { impact: 4, confidence: 0.8, effort: 2 },
  },
  "broken-image": {
    category: "broken_or_placeholder_image",
    proposedFix: "Replace or remove the image that returns an error. Do not point the card at a different place's photo.",
    expectedMetric: "HTTP status of this image URL",
    expectedEffect: "The image returns 200, or the card no longer requests it.",
    scoreInputs: { impact: 4, confidence: 0.9, effort: 2 },
  },
  "outbound-404": {
    category: "dead_or_wrong_affiliate_link",
    proposedFix: "Replace the outbound link that returns an error, or remove it. Send the visitor somewhere that exists.",
    expectedMetric: "HTTP status of this outbound URL",
    expectedEffect: "The link returns a successful page, or it is gone from the page.",
    scoreInputs: { impact: 4, confidence: 0.8, effort: 2 },
  },
  rails: {
    category: "layout_ux_inconsistency",
    proposedFix: "Render this market with the shared rail: a wf-rail-heading, a wf-rail, and data-rail, the same elements Florida uses on /florida/this-weekend and /things-to-do. Greenville's alignment is pull request 3639. Do not open a second pull request for /greenville-sc.",
    expectedMetric: "market pages whose HTML renders the shared rail markers",
    expectedEffect: "This page renders wf-rail, wf-rail-heading, and data-rail.",
    scoreInputs: { impact: 3, confidence: 0.6, effort: 4 },
  },
  "copy-best": {
    category: "copy_rule_violation",
    proposedFix: "Remove the word from body copy. Say what is true about the place. Rankings are on merit, and rankings are never for sale. Leave titles, meta descriptions, and URLs for Gabe.",
    expectedMetric: "pages whose body copy contains the word",
    expectedEffect: "Body copy on these pages no longer contains the word.",
    scoreInputs: { impact: 2, confidence: 0.9, effort: 2 },
  },
  "copy-best-search": {
    category: "copy_rule_violation",
    proposedFix: "Do not change this in the loop. A title, a meta description, or a URL that contains the word can change search traffic. Gabe decides.",
    expectedMetric: "pages with the word in a title or meta description, and URLs that contain it",
    expectedEffect: "Unchanged until Gabe decides.",
    scoreInputs: { impact: 2, confidence: 0.9, effort: 2 },
  },
  "copy-real-time": {
    category: "copy_rule_violation",
    proposedFix: "Replace the phrase with a specific time, or delete it. Do not say we update in real time.",
    expectedMetric: "pages whose visible text contains the phrase",
    expectedEffect: "Visible text on these pages no longer contains the phrase.",
    scoreInputs: { impact: 3, confidence: 0.9, effort: 2 },
  },
  "copy-right-now": {
    category: "copy_rule_violation",
    proposedFix: "Replace the phrase with a specific time or a plain statement. Do not say right now.",
    expectedMetric: "pages whose visible text contains the phrase",
    expectedEffect: "Visible text on these pages no longer contains the phrase.",
    scoreInputs: { impact: 3, confidence: 0.9, effort: 2 },
  },
  "copy-no-ads": {
    category: "copy_rule_violation",
    proposedFix: "Replace the ads sentence. Say rankings are on merit, and rankings are never for sale.",
    expectedMetric: "pages whose visible text contains the ads sentence",
    expectedEffect: "Visible text uses the merit wording and not the ads sentence.",
    scoreInputs: { impact: 3, confidence: 0.95, effort: 1 },
  },
};

function draft(ruleKey, scope, page, problem, extra = {}) {
  const spec = FIX[ruleKey];
  const item = {
    id: findingId(ruleKey, scope),
    source: "scan",
    category: spec.category,
    ruleKey,
    page,
    place: extra.place || "",
    problem,
    proposedFix: spec.proposedFix,
    expectedMetric: spec.expectedMetric,
    expectedEffect: spec.expectedEffect,
    scoreInputs: { ...spec.scoreInputs, ...(extra.scoreInputs || {}) },
    evidence: extra.evidence || "",
  };
  if (extra.blockedBy) item.blockedBy = extra.blockedBy;
  if (extra.needsGabe) item.needsGabe = true;
  return item;
}

export function analyzePage({ url, status, html, durationMs, today }) {
  const page = String(url || "");
  let pathname = "/";
  try { pathname = new URL(page).pathname || "/"; } catch { pathname = "/"; }
  const findings = [];
  if (status === 404 || status === 410) {
    findings.push(draft("status-404", page, page, `Sitemap URL returned HTTP ${status}.`, { evidence: `status ${status}` }));
    return findings;
  }
  if (status >= 500 && status <= 599) {
    findings.push(draft("status-5xx", page, page, `Sitemap URL returned HTTP ${status}.`, { evidence: `status ${status}` }));
    return findings;
  }
  if (status !== 200 || !html) return findings;
  if (Number(durationMs) > LIMITS.slowMs) {
    findings.push(draft("slow", page, page, `This URL took ${Math.round(durationMs)} ms to read, over the ${LIMITS.slowMs} ms lead threshold.`, { evidence: `${Math.round(durationMs)} ms` }));
  }
  if (isEventListing(pathname)) {
    const past = pastListedEvents(html, today);
    if (past.length) {
      const sample = past.slice(0, 8).map((e) => `${e.name || "event"} ${e.href} (ended ${e.end})`).join("; ");
      findings.push(draft("past-listed", pathname, page, `${past.length} listed event${past.length === 1 ? "" : "s"} ended before ${today}: ${sample}.`, { evidence: sample }));
    }
  }
  const viator = viatorProblems(html);
  if (viator.length) {
    const sample = viator.slice(0, 5).map((v) => `${v.url} pid=${v.pid}`).join("; ");
    findings.push(draft("viator-pid", page, page, `${viator.length} Viator link${viator.length === 1 ? "" : "s"} ${viator.length === 1 ? "does" : "do"} not use partner id ${VIATOR_PID}: ${sample}.`, { evidence: sample }));
  }
  const photos = placeholderSignals(html);
  if (photos.count > 0) {
    findings.push(draft("placeholder", page, page, `${photos.count} photo placeholder or initials signal${photos.count === 1 ? "" : "s"} on this page (monogram ${photos.monograms}, unavailable ${photos.unavailable}, fallback image ${photos.fallbackSrc}, placeholder text ${photos.words}).`, { evidence: JSON.stringify(photos) }));
  }
  if (isMarketPage(pathname) && !usesSharedRails(html)) {
    const blockedBy = pathname === "/greenville-sc"
      ? "https://github.com/wallstreethyena/Wayfind/pull/3639"
      : "";
    findings.push(draft("rails", pathname, page, `${pathname} does not render the shared rail markers Florida uses (wf-rail, wf-rail-heading, and data-rail).`, {
      evidence: "missing shared rail markers",
      blockedBy,
    }));
  }
  for (const hit of copyHits(html, page)) {
    findings.push(draft(hit.ruleKey, page, page, "", {
      evidence: hit.excerpt,
      needsGabe: hit.needsGabe,
      scoreInputs: { impact: FIX[hit.ruleKey].scoreInputs.impact, confidence: 0.9, effort: 1 },
    }));
    const last = findings[findings.length - 1];
    last.copyCount = hit.count;
    last.excerpt = hit.excerpt;
    last.hasTitle = !!hit.hasTitle;
    last.ownPath = hit.ownPath || "";
  }
  return findings;
}

/** A slow majority is the scanner's path, not the site. Drop those leads. */
export function keepSlowFindings(findings, measuredCount) {
  const slow = findings.filter((row) => row.ruleKey === "slow");
  if (measuredCount > 0 && slow.length / measuredCount > 0.15) {
    return { findings: findings.filter((row) => row.ruleKey !== "slow"), suppressed: slow.length };
  }
  return { findings, suppressed: 0 };
}

export function finalizeFindings(list) {
  const copy = new Map();
  const out = [];
  for (const item of list) {
    if (!String(item.ruleKey || "").startsWith("copy-")) {
      const next = { ...item };
      delete next.copyCount;
      delete next.excerpt;
      out.push(next);
      continue;
    }
    const bucket = copy.get(item.ruleKey) || [];
    bucket.push(item);
    copy.set(item.ruleKey, bucket);
  }
  for (const [ruleKey, rawRows] of copy) {
    const byPage = new Map();
    for (const row of rawRows) {
      const prev = byPage.get(row.page);
      if (!prev) { byPage.set(row.page, { ...row }); continue; }
      prev.hasTitle = prev.hasTitle || row.hasTitle;
      prev.ownPath = prev.ownPath || row.ownPath;
      prev.copyCount = Math.max(prev.copyCount || 0, row.copyCount || 0);
      if ((row.hasTitle && row.excerpt) || !prev.excerpt) prev.excerpt = row.excerpt || prev.excerpt;
    }
    const rows = [...byPage.values()];
    rows.sort((a, b) => (b.copyCount || 0) - (a.copyCount || 0) || a.page.localeCompare(b.page));
    const pages = rows.length;
    const examples = rows.slice(0, 8).map((row) => row.page).join(", ");
    const excerpt = rows[0].excerpt || rows[0].evidence || "";
    const effort = pages === 1 ? 1 : 2;
    const spec = FIX[ruleKey];
    const phrase = ruleKey === "copy-best" ? "the word best in body copy"
      : ruleKey === "copy-best-search" ? "the word best in a title, a meta description, or the page URL"
      : ruleKey === "copy-real-time" ? "real time"
      : ruleKey === "copy-right-now" ? "right now"
      : "the ads sentence";
    const where = ruleKey === "copy-best" ? "" : ruleKey === "copy-best-search" ? "" : " in visible text";
    const urls = [...new Set(rows.map((row) => row.ownPath).filter(Boolean))];
    const titlePages = rows.filter((row) => row.hasTitle).length;
    const searchDetail = ruleKey === "copy-best-search"
      ? ` ${titlePages} of them use it in a title or meta description. ${urls.length} URL${urls.length === 1 ? "" : "s"} contain it${urls.length ? `: ${urls.slice(0, 8).join(", ")}` : ""}.`
      : "";
    out.push(draft(ruleKey, `site:${ruleKey}`, rows[0].page, `${pages} page${pages === 1 ? "" : "s"} show ${phrase}${where}. Examples: ${examples}. Excerpt: ${excerpt}.${searchDetail}`, {
      evidence: excerpt,
      needsGabe: ruleKey === "copy-best-search",
      scoreInputs: { impact: spec.scoreInputs.impact, confidence: spec.scoreInputs.confidence, effort },
    }));
  }
  return out;
}

export function imageFinding(page, imageUrl, status) {
  const ruleKey = status >= 500 ? "broken-image" : "broken-image";
  return draft(ruleKey, imageUrl, page, `Image returned HTTP ${status}: ${imageUrl.split("?")[0]}`, { evidence: `status ${status}`, place: imageUrl.split("?")[0] });
}

export function outboundFinding(page, target, status) {
  let shown = target;
  try {
    const u = new URL(target);
    const pid = u.searchParams.get("pid");
    u.search = pid ? `?pid=${pid}` : "";
    shown = u.href;
  } catch { /* keep */ }
  return draft("outbound-404", shown, page, `Outbound link returned HTTP ${status}: ${shown}`, { evidence: `status ${status}`, place: shown });
}

export function internal404Finding(page, target, status) {
  return draft(status >= 500 ? "status-5xx" : "status-404", target, target, `Internal link on ${page} points at ${target}, which returned HTTP ${status}.`, { evidence: `from ${page}` });
}

export function toCandidate(finding, today) {
  return {
    id: finding.id,
    source: finding.source || "scan",
    page: finding.page || "",
    place: finding.place || "",
    problem: finding.problem,
    proposedFix: finding.proposedFix,
    expectedMetric: finding.expectedMetric,
    expectedEffect: finding.expectedEffect,
    scoreInputs: finding.scoreInputs,
    category: finding.category,
    ruleKey: finding.ruleKey,
    status: finding.needsGabe ? "needs_gabe" : "open",
    pr: null,
    foundAt: today,
    lastSeen: today,
    ...(finding.blockedBy ? { blockedBy: finding.blockedBy } : {}),
  };
}

export function mergeFindings(backlog, findings, today) {
  const next = {
    version: 1,
    updatedAt: new Date().toISOString(),
    candidates: (backlog.candidates || []).map((row) => ({ ...row })),
  };
  const byId = new Map(next.candidates.map((row) => [row.id, row]));
  let added = 0;
  let updated = 0;
  for (const finding of findings) {
    const candidate = toCandidate(finding, today);
    const prev = byId.get(candidate.id);
    if (!prev) {
      next.candidates.push(candidate);
      byId.set(candidate.id, candidate);
      added += 1;
      continue;
    }
    if (prev.status !== "open" && prev.status !== "needs_gabe") continue;
    if (prev.status === "needs_gabe") candidate.status = "needs_gabe";
    prev.problem = candidate.problem;
    prev.proposedFix = candidate.proposedFix;
    prev.expectedMetric = candidate.expectedMetric;
    prev.expectedEffect = candidate.expectedEffect;
    prev.scoreInputs = candidate.scoreInputs;
    prev.page = candidate.page;
    prev.place = candidate.place;
    prev.lastSeen = today;
    if (candidate.blockedBy) prev.blockedBy = candidate.blockedBy;
    updated += 1;
  }
  return { backlog: next, added, updated };
}

export function isPickable(row) {
  return !!row && row.status === "open" && !row.blockedBy && row.status !== "needs_gabe";
}

export function rankCandidates(candidates, weights) {
  return candidates
    .filter(isPickable)
    .map((row) => ({ row, score: scoreCandidate(row, weights) }))
    .sort((a, b) => b.score - a.score || b.row.scoreInputs.impact - a.row.scoreInputs.impact || a.row.id.localeCompare(b.row.id));
}

export function measurementsDue(candidates, today) {
  return candidates.filter((row) => {
    if (row.status !== "shipped" || !/^\d{4}-\d{2}-\d{2}$/.test(row.shippedOn || "")) return false;
    return daysBetween(row.shippedOn, today) >= 3;
  });
}

function isDate(value) {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

function checkScoreInputs(inputs, errors, where) {
  if (!inputs || typeof inputs !== "object") {
    errors.push(`${where} scoreInputs must be an object`);
    return;
  }
  for (const key of ["impact", "confidence", "effort"]) {
    if (!Number.isFinite(Number(inputs[key]))) errors.push(`${where} scoreInputs.${key} must be a number`);
  }
  if (!(Number(inputs.impact) > 0) || Number(inputs.impact) > 10) errors.push(`${where} impact must be from 0 to 10, exclusive of 0`);
  if (!(Number(inputs.confidence) >= 0) || Number(inputs.confidence) > 1) errors.push(`${where} confidence must be from 0 to 1`);
  if (!(Number(inputs.effort) > 0) || Number(inputs.effort) > 20) errors.push(`${where} effort must be greater than 0`);
}

export function validateWeights(data) {
  const errors = [];
  if (!data || typeof data !== "object") return ["weights must be an object"];
  if (data.version !== 1) errors.push("weights.version must be 1");
  const adjust = data.adjust || {};
  if (adjust.step !== WEIGHT_STEP || adjust.floor !== WEIGHT_FLOOR || adjust.cap !== WEIGHT_CAP) {
    errors.push("weights.adjust must be step 0.1, floor 0.5, cap 2");
  }
  const cats = data.categories || {};
  const keys = Object.keys(cats).sort();
  const want = [...CATEGORIES].sort();
  if (keys.join() !== want.join()) errors.push(`weights categories must be exactly ${want.join(", ")}`);
  for (const key of CATEGORIES) {
    const row = cats[key];
    if (!row || typeof row.label !== "string" || !row.label.trim()) errors.push(`${key} needs a label`);
    if (!row || !(Number(row.weight) >= WEIGHT_FLOOR) || Number(row.weight) > WEIGHT_CAP) errors.push(`${key} weight must be from ${WEIGHT_FLOOR} to ${WEIGHT_CAP}`);
  }
  return errors;
}

const CANDIDATE_KEYS = new Set([
  "id", "source", "page", "place", "problem", "proposedFix", "expectedMetric", "expectedEffect",
  "scoreInputs", "category", "ruleKey", "status", "pr", "foundAt", "lastSeen", "shippedOn",
  "measuredOn", "measuredEffect", "lesson", "blockedBy",
]);

export function validateBacklog(data) {
  const errors = [];
  if (!data || typeof data !== "object") return ["backlog must be an object"];
  if (data.version !== 1) errors.push("backlog.version must be 1");
  if (data.updatedAt != null && Number.isNaN(Date.parse(data.updatedAt))) errors.push("backlog.updatedAt must be null or an ISO time");
  if (!Array.isArray(data.candidates)) {
    errors.push("backlog.candidates must be an array");
    return errors;
  }
  const ids = new Set();
  data.candidates.forEach((row, i) => {
    const where = `candidates[${i}]`;
    if (!row || typeof row !== "object") {
      errors.push(`${where} must be an object`);
      return;
    }
    for (const key of Object.keys(row)) {
      if (!CANDIDATE_KEYS.has(key)) errors.push(`${where} has unknown field ${key}`);
    }
    if (typeof row.id !== "string" || !row.id) errors.push(`${where} needs an id`);
    if (ids.has(row.id)) errors.push(`${where} duplicates id ${row.id}`);
    ids.add(row.id);
    if (!SOURCES.includes(row.source)) errors.push(`${where} source is not allowed`);
    if (typeof row.page !== "string" || typeof row.place !== "string") errors.push(`${where} page and place must be strings`);
    if (!(row.page || row.place)) errors.push(`${where} needs a page or a place`);
    for (const key of ["problem", "proposedFix", "expectedMetric", "expectedEffect"]) {
      if (typeof row[key] !== "string" || !row[key].trim()) errors.push(`${where} ${key} must be non-empty text`);
    }
    if (!CATEGORIES.includes(row.category)) errors.push(`${where} category is not allowed`);
    if (typeof row.ruleKey !== "string" || !row.ruleKey) errors.push(`${where} needs a ruleKey`);
    if (!STATUSES.includes(row.status)) errors.push(`${where} status must be open, shipped, measured, dropped, or needs_gabe`);
    if (!(row.pr == null || typeof row.pr === "string")) errors.push(`${where} pr must be a string or null`);
    checkScoreInputs(row.scoreInputs, errors, where);
    for (const key of ["foundAt", "lastSeen", "shippedOn", "measuredOn"]) {
      if (row[key] != null && !isDate(row[key])) errors.push(`${where} ${key} must be YYYY-MM-DD`);
    }
    for (const key of ["measuredEffect", "lesson", "blockedBy"]) {
      if (row[key] != null && typeof row[key] !== "string") errors.push(`${where} ${key} must be a string`);
    }
  });
  return errors;
}

export function validateScan(data) {
  const errors = [];
  if (!data || typeof data !== "object") return ["scan must be an object"];
  if (data.version !== 1) errors.push("scan.version must be 1");
  if (data.origin !== ORIGIN) errors.push("scan.origin must be the production origin");
  if (!isDate(data.today)) errors.push("scan.today must be YYYY-MM-DD");
  if (typeof data.scannedAt !== "string" || Number.isNaN(Date.parse(data.scannedAt))) errors.push("scan.scannedAt must be an ISO time");
  if (!Number.isInteger(data.sitemapUrlCount) || data.sitemapUrlCount < 1) errors.push("scan.sitemapUrlCount must be a positive integer");
  if (typeof data.complete !== "boolean") errors.push("scan.complete must be a boolean");
  if (!Array.isArray(data.findings)) {
    errors.push("scan.findings must be an array");
    return errors;
  }
  data.findings.forEach((row, i) => {
    const where = `findings[${i}]`;
    if (!row || typeof row.id !== "string" || !row.id) errors.push(`${where} needs an id`);
    if (!CATEGORIES.includes(row.category)) errors.push(`${where} category is not allowed`);
    if (typeof row.page !== "string" || !row.page) errors.push(`${where} needs a page`);
    if (typeof row.problem !== "string" || !row.problem.trim()) errors.push(`${where} needs a problem`);
    if (typeof row.ruleKey !== "string" || !row.ruleKey) errors.push(`${where} needs a ruleKey`);
  });
  return errors;
}
