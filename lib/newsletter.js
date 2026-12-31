// lib/newsletter.js — Wayfind's weekly things-to-do email (owner order
// 2026-11-27: "an email signup on the site plus a weekly email of things to
// do"). PURE: no network, no env, safe to import from a guard.
//
// THE PROMISE THE FORM MAKES, AND THIS FILE KEEPS:
//   * one email a week, Thursday, for the region the reader picked;
//   * the picks are real: this weekend's events from wf_events through the
//     same ranking the /events/<city>/this-weekend page uses
//     (lib/regionalWeekend.regionalWeekendPicks), and places from owned
//     inventory ranked by the Wayfind Score. Nothing is invented or padded:
//     a section with nothing real in it is left out;
//   * options, not orders: a few labelled picks per section, never "the best";
//   * every ticket link goes through our own /api/<provider>/go redirects (CLAUDE.md
//     revenue rule 4), so the click is attributed and the partner URL is
//     validated server side;
//   * every email carries a one-click unsubscribe (RFC 8058 header + link),
//     the WAYFIND LLC postal address, and why the reader is getting it.
//
// Copy rule (owner): plain words, no dashes in public copy, no prices.

import { cityWeekendRegionKey, eventInWeekendRegion, weekendRegionByKey, WEEKEND_REGION_KEYS } from "./regionalWeekend.js";

export const NEWSLETTER_FROM = "Wayfind <hello@gowayfind.com>";
export const NEWSLETTER_REPLY_TO = "hello@gowayfind.com";
export const NEWSLETTER_POSTAL = "WAYFIND LLC, 6547 Midnight Pass Rd, PMB 3021, Sarasota, FL 34242";
export const NEWSLETTER_SURFACE = "weekly_email";

// The exact words shown next to the button, stored on every subscriber row so
// we can always show what someone agreed to. Bump the version when the words
// change.
export const CONSENT_VERSION = "2026-11-27";
export const CONSENT_TEXT = "Send me Wayfind's free weekly email with things to do near me. I can unsubscribe anytime.";

export const NEWSLETTER_REGIONS = Object.freeze(
  WEEKEND_REGION_KEYS.map((key) => ({ key, name: weekendRegionByKey(key).name })),
);

// The area a signup form should preselect: the region an event sits in, or
// the region a city page belongs to. Null when we cannot tell (the form then
// asks the reader to pick).
export function regionForEvent(event) {
  if (!event) return null;
  for (const key of WEEKEND_REGION_KEYS) {
    try { if (eventInWeekendRegion(event, weekendRegionByKey(key))) return key; } catch (e) { /* malformed row */ }
  }
  return null;
}

// Area names guides use for a whole region (guide.region "Tampa Bay"), on top
// of the city slugs cityWeekendRegionKey knows.
const AREA_ALIASES = Object.freeze({ "tampa-bay": "tampa", "sarasota-bradenton": "sarasota", "bradenton-sarasota": "sarasota" });

export function regionForCity(citySlug) {
  const s = String(citySlug || "").toLowerCase();
  if (WEEKEND_REGION_KEYS.includes(s)) return s;
  if (Object.hasOwn(AREA_ALIASES, s)) return AREA_ALIASES[s];
  return cityWeekendRegionKey(s);
}

export function normalizeEmail(raw) {
  return String(raw == null ? "" : raw).trim().toLowerCase();
}

// Mirrors the table's CHECK constraint (supabase/migrations/20261127200000).
export function isValidEmail(email) {
  const e = String(email || "");
  return e.length >= 6 && e.length <= 254 && /^[^\s@<>,;]+@[^\s@<>,;]+\.[a-z]{2,}$/.test(e);
}

export function normalizeRegion(raw) {
  const k = String(raw == null ? "" : raw).trim().toLowerCase();
  return WEEKEND_REGION_KEYS.includes(k) ? k : null;
}

// A same-site path to return the reader to after the thank-you page. Anything
// that is not a plain absolute path on this site ("//evil.com", "https:",
// backslashes) collapses to "/".
export function safeReturnPath(raw) {
  const s = String(raw == null ? "" : raw).trim();
  if (!s.startsWith("/") || s.startsWith("//") || s.includes("\\") || /[\u0000-\u001f]/.test(s) || s.length > 200) return "/";
  return s;
}

export function isUnsubscribeToken(t) {
  return /^[a-f0-9]{64}$/.test(String(t || ""));
}

// ISO 8601 week, e.g. "2026-W48" (same math as the weekend-picks push).
export function isoWeek(d = new Date()) {
  const date = new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()));
  const day = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const week = Math.ceil((((date - yearStart) / 86400000) + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

// Public copy carries no dashes (owner rule). Source text from venues often
// does, so separators become commas and ranges become "to".
export function noDashes(s) {
  return String(s == null ? "" : s)
    .replace(/(\d)\s*[–—-]\s*(\d)/g, "$1 to $2")
    .replace(/\s+[–—-]+\s+/g, ", ")
    .replace(/[–—]/g, ", ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function absolute(base, href) {
  const h = String(href || "");
  if (!h) return "";
  if (/^https:\/\//i.test(h)) return h;
  if (h.startsWith("/") && !h.startsWith("//")) return base + h;
  return "";
}

function withUtm(url, campaign, content) {
  if (!url) return "";
  // Only our own pages get UTM tags; our /api/<provider>/go redirects keep their own
  // attribution (surface + content) and are never decorated.
  if (/\/api\/[a-z-]+\/go\?/.test(url)) return url;
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}utm_source=email&utm_medium=weekly_email&utm_campaign=${encodeURIComponent(campaign)}${content ? "&utm_content=" + encodeURIComponent(content) : ""}`;
}

// Ticket links ride only on our own attributed redirects (/api/commerce/go,
// /api/ticketmaster/go, ...); a raw partner URL never reaches an inbox.
function ourRedirect(ticket) {
  return !!(ticket && typeof ticket.href === "string" && /^\/api\/[a-z-]+\/go\?/.test(ticket.href));
}

function fmtDay(ymd) {
  const d = new Date(`${ymd}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", { weekday: "long", month: "short", day: "numeric", timeZone: "UTC" });
}

function fmtShortDay(ymd) {
  const d = new Date(`${ymd}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric", timeZone: "UTC" });
}

// The owner's logo, from the brand vault (id wayfind-logo-white): white
// wordmark, orange dot, orange pin, transparent. Used as the exact supplied
// file, never redrawn or recolored; it needs a dark background to read.
export const NEWSLETTER_LOGO = Object.freeze({
  path: "/brand/wayfind/logo/wayfind-logo-white-orange-transparent-a.png",
  width: 222,
  height: 74,
});

// Photos the email may carry that are not tied to one listing: licensed
// Unsplash photos (Unsplash licence, free for commercial use; the photographer
// is credited under each, as Unsplash asks), hotlinked from Unsplash's image
// host as its API guidelines require, at 2x the shown width. None of these is
// ever shown on an event or a place as if it pictured that venue.
const UNSPLASH = (id, w, h) => `https://images.unsplash.com/${id}?w=${w}&h=${h}&fit=crop&crop=entropy&q=72&fm=jpg&auto=format`;
// A string of twinkling Christmas lights under the logo: an animated GIF Wayfind
// drew itself (public/email/christmas-lights.gif, 1120x104 shown at 560x52,
// about 130 KB). Gmail and Apple Mail play it; a mail app that does not shows
// its first frame, lit.
export const EMAIL_LIGHTS = Object.freeze({ path: "/email/christmas-lights.gif", width: 560, height: 52, alt: "A string of twinkling Christmas lights" });

export const EMAIL_PHOTOS = Object.freeze({
  hero: Object.freeze({
    christmas: Object.freeze({ src: UNSPLASH("photo-1608047912959-620ac252bb3d", 1120, 640), alt: "Palm trees wrapped in red, green and white Christmas lights beside a lit Ferris wheel at night in Orlando", credit: "Mick Haupt on Unsplash", unsplash: "KJZKL3iyorA" }),
    // A named place pictures only its own region's issue (2026-12-30): Weedon
    // Island is St. Petersburg, so Miami or Pensacola readers never open on
    // it. Every other region leads with its own top place photo instead.
    wayfind: Object.freeze({ src: UNSPLASH("photo-1643398090340-b2bc623e51f1", 1120, 640), alt: "Mangroves around calm blue water at Weedon Island near St. Petersburg", credit: "Tampa Bay Estuary Program on Unsplash", unsplash: "p3dKBy6iYO0", regions: Object.freeze(["tampa"]) }),
  }),
});

// Christmas runs on the site from mid November through New Year's Eve; an
// issue whose weekend starts in that window wears the Christmas look (the
// site's deep red, gold and cream). Any other week gets Wayfind's own dark.
export function isChristmasIssue(ymd) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(ymd || ""));
  if (!m) return false;
  const md = Number(m[2]) * 100 + Number(m[3]);
  return md >= 1115 && md <= 1231;
}

export function issueTheme(ymd) {
  // Both looks share one calm, premium frame: near black, crisp white type,
  // real photos doing the work, one accent color. Christmas adds gold and a
  // string of twinkling lights under the logo (EMAIL_LIGHTS).
  if (isChristmasIssue(ymd)) {
    return {
      key: "christmas",
      page: "#0B0B0D", bar: "#000000", card: "#16161A", cardLine: "#26262C", line: "#232328",
      title: "#FFFFFF", body: "#D6D6DC", muted: "#A4A4AE", fine: "#7C7C86",
      accent: "#E9C46A", head: "#FFFFFF", link: "#E9C46A",
      btn: "#E9C46A", btnText: "#111111", ghost: "#4A4A52",
      lights: true,
      kicker: "Christmas in Florida",
      subjectPrefix: "",
      eventsHead: "Christmas this weekend",
      headline: (name) => `Your Christmas weekend in ${name}`,
      intro: (cities) => `Lights, parades and a few good plans for ${cities}. Pick what fits your weekend.`,
    };
  }
  return {
    key: "wayfind",
    page: "#0B0B0D", bar: "#000000", card: "#16161A", cardLine: "#26262C", line: "#232328",
    title: "#FFFFFF", body: "#D6D6DC", muted: "#A4A4AE", fine: "#7C7C86",
    accent: "#F97316", head: "#FFFFFF", link: "#FB923C",
    btn: "#F97316", btnText: "#FFFFFF", ghost: "#4A4A52",
    lights: false,
    kicker: "",
    subjectPrefix: "",
    eventsHead: "This weekend",
    headline: (name) => `Your weekend in ${name}`,
    intro: (cities) => `A few good options for ${cities}. Pick what fits your weekend.`,
  };
}

export const PLACE_SECTIONS = Object.freeze([
  { key: "eat", title: "Eat", cat: "food" },
  { key: "drink", title: "Drinks and nights out", cat: "nightlife" },
  { key: "explore", title: "Get out and explore", cat: "attractions" },
]);
export const PLACES_PER_SECTION = 3;
export const MAX_EVENT_PICKS = 5;

/**
 * Build one week's issue for one region. Every input is server-held data:
 *   region   weekendRegionByKey(key)
 *   window   { start, end } YMD of the weekend
 *   events   [{ label, name, day, where, cost, detailsHref, ticket: {href,label}|null }]
 *   places   { eat: [{ name, where, score, href }], drink: [...], explore: [...] }
 *   unsubscribeUrl, webUrl   absolute URLs (the preview uses placeholders)
 * Returns { subject, preheader, html, text } or null when there is nothing
 * real to send (no events AND no places), so the cron skips the region.
 */
/**
 * One clean credit line (2026-12-30 preview): no doubled "Photo:" / "Photo by",
 * no "Unknown author" filler, licence names in capitals, and a credit cut short
 * at "via Wikimedia Com" finished as "via Wikimedia Commons".
 */
export function tidyPhotoCredit(raw) {
  let s = noDashes(String(raw || "")).replace(/\s+/g, " ").trim();
  for (let i = 0; i < 3; i++) s = s.replace(/^(photo\s*:\s*|photo\s+by\s+|photograph\s+by\s+)/i, "");
  s = s.replace(/(unknown author\s*)+(or not provided)?\s*,?\s*/gi, "").replace(/^,\s*/, "");
  s = s.replace(/,?\s*via\s+W[a-z]*(\s+C[a-z]*)?$/i, (m) => /via Wikimedia Commons$/i.test(m) ? m : ", via Wikimedia Commons");
  s = s.replace(/\bcc\s+by((?:\s+(?:sa|nc|nd))*)/gi, (m) => m.toUpperCase());
  s = s.replace(/\bcc0\b/gi, "CC0");
  return s.replace(/^public domain/i, "Public domain").trim();
}

export function buildWeeklyIssue({ region, window, events = [], places = {}, siteUrl, unsubscribeUrl, webUrl, week }) {
  if (!region || !window) return null;
  const base = String(siteUrl || "https://www.gowayfind.com").replace(/\/+$/, "");
  const campaign = `weekly-${week || "preview"}-${region.key}`;
  // Owner 2026-11-28: every pick in the email has a real photo of its own.
  // A pick without one stays on the site (one click away), never a blank card.
  const hasPhoto = (x) => !!(x && x.photo && (x.photo.wide || x.photo.src));
  const evs = events.filter((e) => e && e.name && e.detailsHref && hasPhoto(e)).slice(0, MAX_EVENT_PICKS);
  // A place whose photo an event card already shows is that event's venue
  // (Fort Myers, Dec 30: Edison and Ford twice); the event card covers it.
  const eventPhotoSrcs = new Set(evs.map((e) => e.photo.wide || e.photo.src));
  const sections = PLACE_SECTIONS
    .map((s) => ({ ...s, items: (places[s.key] || []).filter((p) => p && p.name && p.href && hasPhoto(p) && !eventPhotoSrcs.has(p.photo.wide || p.photo.src)).slice(0, PLACES_PER_SECTION) }))
    .filter((s) => s.items.length);
  if (!evs.length && !sections.length) return null;

  const range = window.start === window.end ? fmtDay(window.start) : `${fmtShortDay(window.start)} to ${fmtShortDay(window.end)}`;
  const moreHref = withUtm(absolute(base, region.eventsHref || region.guide || "/florida-events"), campaign, "more");
  const hasRegionalLink = !!(region.eventsHref || region.guide);
  const moreLabel = hasRegionalLink ? "See everything on this weekend" : "Browse events across Florida";
  const homeHref = withUtm(base + "/", campaign, "home");
  const lead = evs[0] ? noDashes(evs[0].name) : sections[0].items[0].name;
  const th0 = issueTheme(window.start);
  const subject = `${th0.subjectPrefix}${evs.length
    ? `This weekend in ${region.name}: ${lead}${evs.length > 1 ? ` and ${evs.length - 1} more` : sections.length ? " and places worth the trip" : ""}`
    : `This week in ${region.name}: places worth the trip`}`;
  const preheader = `${range}. Your Wayfind picks for ${region.cities}.`;

  // ── text ──
  const t = [];
  t.push(th0.headline(region.name), range, "");
  if (evs.length) {
    t.push(th0.eventsHead.toUpperCase());
    for (const e of evs) {
      t.push(`${e.label ? e.label.toUpperCase() + ": " : ""}${noDashes(e.name)}`);
      const meta = [e.day ? fmtShortDay(e.day) : "", noDashes(e.where || "")].filter(Boolean).join(", ");
      if (meta) t.push(meta);
      if (e.cost && String(e.cost).trim().toLowerCase() !== String(e.label || "").trim().toLowerCase()) t.push(noDashes(e.cost));
      if (ourRedirect(e.ticket)) t.push(`${noDashes(e.ticket.label || "Get tickets")}: ${absolute(base, e.ticket.href)}`);
      t.push(`Details: ${withUtm(absolute(base, e.detailsHref), campaign, "event")}`, "");
    }
    t.push(`${moreLabel}: ${moreHref}`, "");
  }
  for (const s of sections) {
    t.push(s.title.toUpperCase());
    for (const p of s.items) {
      t.push(`${p.name}${p.score ? ` (Wayfind ${p.score})` : ""}${p.where ? ", " + p.where : ""}`);
      t.push(withUtm(absolute(base, p.href), campaign, s.key));
    }
    t.push("");
  }
  t.push(`See what's good near you right now: ${homeHref}`, "");
  t.push(`You're getting this because you signed up for Wayfind's weekly email for ${region.name} on gowayfind.com.`);
  t.push(`Unsubscribe in one click: ${unsubscribeUrl}`);
  if (webUrl) t.push(`View in your browser: ${webUrl}`);
  t.push(NEWSLETTER_POSTAL);
  const text = t.join("\n").replace(/\n{3,}/g, "\n\n");

  // ── html ── a photo led brand email: black header with the owner's white
  // logo (brand vault id wayfind-logo-white, the exact file), a full width
  // hero photo, a bold headline and one button, then photo cards. Every
  // photo is one Wayfind may send (EMAIL_PHOTOS, newsletterServer's
  // eventEmailPhoto / eventVenueEmailPhoto / placeEmailPhoto), 2x for sharp
  // phones. Nothing is shown in a card without its own photo: those picks
  // become a plain, numbered list instead.
  const th = issueTheme(window.start);
  const W = 560;
  const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
  const img = (src, alt, h, radius) => `<img src="${esc(absolute(base, src))}" width="${W}" height="${h}" alt="${esc(alt)}" style="display:block;border:0;outline:none;width:100%;max-width:${W}px;height:auto${radius ? `;border-radius:${radius}` : ""}">`;
  const credit = (photo, pad) => {
    const tidy = tidyPhotoCredit(photo.credit);
    if (!tidy) return "";
    const text = "Photo: " + esc(tidy);
    const linked = /^https:\/\//.test(photo.creditHref || "")
      ? `<a href="${esc(photo.creditHref)}" style="color:inherit">${text}</a>` : text;
    return `<div style="font-size:11px;line-height:1.4;color:${th.fine};padding:${pad || "8px 0 0 0"}">${linked}</div>`;
  };
  const btn = (href, label, primary, big) => `<a href="${esc(href)}" style="display:inline-block;${primary ? `background:${th.btn};color:${th.btnText};border:1px solid ${th.btn};` : `background:transparent;color:${th.title};border:1px solid ${th.ghost};`}font-family:${FONT};font-weight:700;font-size:${big ? 16 : 14}px;line-height:1;padding:${big ? "16px 26px" : "12px 18px"};border-radius:999px;text-decoration:none;margin:${big ? "22px" : "16px"} 8px 0 0">${esc(label)}</a>`;
  const label = (txt) => txt ? `<div style="font-size:12px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:${th.accent}">${esc(txt)}</div>` : "";
  const sameAsLabel = (e) => String(e.cost || "").trim().toLowerCase() === String(e.label || "").trim().toLowerCase();
  const card = (photo, href, inner) => `<tr><td style="padding:0 0 22px 0"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${th.card}" style="background:${th.card};border:1px solid ${th.cardLine};border-radius:18px">
<tr><td style="padding:0"><a href="${esc(href)}" style="display:block">${img(photo.src, photo.alt, 280, "18px 18px 0 0")}</a></td></tr>
<tr><td style="padding:20px 22px 22px 22px">${inner}${credit(photo, "14px 0 0 0")}</td></tr></table></td></tr>`;
  const eventCard = (e) => {
    const meta = [e.day ? fmtShortDay(e.day) : "", noDashes(e.where || "")].filter(Boolean).join(" · ");
    const details = withUtm(absolute(base, e.detailsHref), campaign, "event");
    const ticket = ourRedirect(e.ticket) ? absolute(base, e.ticket.href) : "";
    return card(e.photo, details, `${label(e.label)}
<a href="${esc(details)}" style="display:block;font-size:22px;line-height:1.25;font-weight:800;color:${th.title};text-decoration:none;margin-top:8px">${esc(noDashes(e.name))}</a>
${meta ? `<div style="font-size:15px;line-height:1.5;color:${th.muted};margin-top:6px">${esc(meta)}</div>` : ""}
${e.cost && !sameAsLabel(e) ? `<div style="font-size:15px;line-height:1.5;color:${th.muted}">${esc(noDashes(e.cost))}</div>` : ""}
<div>${ticket ? btn(ticket, noDashes(e.ticket.label || "Get tickets"), true) : ""}${btn(details, "See details", !ticket)}</div>`);
  };
  const placeCard = (p, key) => {
    const href = withUtm(absolute(base, p.href), campaign, key);
    return card({ src: p.photo.wide || p.photo.src, alt: p.photo.alt || p.name, credit: p.photo.credit }, href, `<a href="${esc(href)}" style="display:block;font-size:20px;line-height:1.25;font-weight:800;color:${th.title};text-decoration:none">${esc(p.name)}</a>
<div style="font-size:15px;line-height:1.5;color:${th.muted};margin-top:6px">${p.where ? esc(p.where) : ""}${p.score ? `${p.where ? " · " : ""}<span style="color:${th.accent};font-weight:700">Wayfind ${esc(p.score)}</span>` : ""}</div>
<div>${btn(href, "See the place", false)}</div>`);
  };
  const sectionHead = (txt) => `<div style="font-size:24px;line-height:1.2;font-weight:800;letter-spacing:-.2px;color:${th.head};margin:0 0 16px 0">${esc(txt)}</div>`;
  const spacer = (h) => `<tr><td style="height:${h}px;line-height:${h}px;font-size:1px">&nbsp;</td></tr>`;
  // The hero pictures this region: the season photo when it is not tied to a
  // place elsewhere, otherwise the region's own first explore (or first) place
  // photo, captioned and linked to that place and not repeated as a card.
  const seasonHero = EMAIL_PHOTOS.hero[th.key] || null;
  let hero = seasonHero && (!seasonHero.regions || seasonHero.regions.includes(region.key)) ? seasonHero : null;
  let heroHref = null;
  let cardSections = sections;
  if (!hero) {
    // Never a photo an event card already shows, and never at the cost of the
    // email's cards: at least two stay below the hero, or there is no hero.
    const eventSrcs = new Set(evs.map((e) => e.photo.wide || e.photo.src));
    const cardCount = evs.length + sections.reduce((n, s) => n + s.items.length, 0);
    const from = cardCount - 1 >= 2 ? [sections.find((s) => s.key === "explore"), ...sections].find((s) => s && s.items.some((x) => !eventSrcs.has(x.photo.wide || x.photo.src))) : null;
    const p = from && from.items.find((x) => !eventSrcs.has(x.photo.wide || x.photo.src));
    if (p) {
      hero = { src: p.photo.wide || p.photo.src, alt: p.photo.alt || p.name, credit: p.photo.credit, creditHref: p.photo.creditHref,
        caption: [p.name, p.where].filter(Boolean).map(noDashes).join(", ") };
      heroHref = withUtm(absolute(base, p.href), campaign, "hero");
      cardSections = sections.map((s) => s === from ? { ...s, items: s.items.filter((x) => x !== p) } : s).filter((s) => s.items.length);
    }
  }
  // Only picks with a real photo of their own are shown (owner 2026-11-28:
  // every place needs a picture). A section with none is left out.
  const sectionBlock = (s) => {
    const cards = s.items;
    return `<tr><td style="padding:0">${sectionHead(s.title)}</td></tr>
${cards.map((p) => placeCard(p, s.key)).join("\n")}
${spacer(30)}`;
  };
  const evCards = evs;
  const lightsRow = th.lights ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${th.bar}" style="background:${th.bar}"><tr><td align="center" style="padding:0 20px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:${W}px"><tr><td style="padding:0 0 6px 0"><img src="${esc(base)}${EMAIL_LIGHTS.path}" width="${EMAIL_LIGHTS.width}" height="${EMAIL_LIGHTS.height}" alt="${esc(EMAIL_LIGHTS.alt)}" style="display:block;border:0;width:100%;max-width:${EMAIL_LIGHTS.width}px;height:auto"></td></tr></table></td></tr></table>` : "";
  const firstHref = evs.length && !hasRegionalLink
    ? withUtm(absolute(base, evs[0].detailsHref), campaign, "event")
    : evs.length ? moreHref : homeHref;
  const firstLabel = evs.length && !hasRegionalLink ? "See the featured event"
    : evs.length ? "See this weekend's picks" : "See what's good near you";

  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark"><title>${esc(subject)}</title>
<style>a{color:inherit}@media (max-width:480px){.wf-h1{font-size:30px!important}}</style></head>
<body bgcolor="${th.page}" style="margin:0;padding:0;background:${th.page};font-family:${FONT};color:${th.title};-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${th.page}">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${th.page}" style="background:${th.page}"><tr><td align="center" style="padding:0 0 40px 0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${th.bar}" style="background:${th.bar}"><tr><td align="center" style="padding:0 20px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:${W}px"><tr><td align="left" style="padding:20px 0 18px 0"><a href="${esc(homeHref)}"><img src="${esc(base)}${NEWSLETTER_LOGO.path}" width="${NEWSLETTER_LOGO.width}" height="${NEWSLETTER_LOGO.height}" alt="Wayfind" style="display:block;border:0;width:${NEWSLETTER_LOGO.width}px;height:auto;margin:0 0 0 -10px"></a></td></tr></table>
</td></tr></table>
${lightsRow}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:${W}px"><tr><td style="padding:0">
${hero ? `<a href="${esc(heroHref || firstHref)}" style="display:block">${img(hero.src, hero.alt, heroHref ? 280 : 320)}</a>` : ""}
</td></tr></table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:${W + 40}px"><tr><td style="padding:0 20px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${hero ? `<tr><td style="padding:0">${hero.caption ? `<div style="font-size:13px;line-height:1.4;font-weight:700;color:${th.muted};padding:10px 0 0 0">${esc(hero.caption)}</div>` : ""}${credit(hero, hero.caption ? "2px 0 0 0" : undefined)}</td></tr>` : ""}
<tr><td style="padding:26px 0 0 0">
${th.kicker ? label(th.kicker) : ""}
<h1 class="wf-h1" style="font-family:${FONT};font-size:36px;line-height:1.12;font-weight:800;letter-spacing:-.6px;margin:10px 0 0 0;color:${th.title}">${esc(th.headline(region.name))}</h1>
<div style="font-size:15px;font-weight:600;color:${th.muted};margin:12px 0 0 0">${esc(range)}</div>
<p style="font-size:17px;line-height:1.6;color:${th.body};margin:14px 0 0 0">${esc(th.intro(region.cities))}</p>
${btn(firstHref, firstLabel, true, true)}
</td></tr>
${spacer(44)}
${evCards.length ? `<tr><td style="padding:0">${sectionHead(th.eventsHead)}</td></tr>
${evCards.map(eventCard).join("\n")}
<tr><td style="padding:2px 0 0 0"><a href="${esc(moreHref)}" style="font-size:16px;font-weight:700;color:${th.link};text-decoration:none">${moreLabel} &rsaquo;</a></td></tr>
${spacer(40)}` : ""}
${cardSections.map(sectionBlock).join("\n")}
<tr><td align="center" style="padding:6px 0 36px 0;border-top:1px solid ${th.line}">${btn(homeHref, "See what's good near you", true, true)}</td></tr>
<tr><td style="border-top:1px solid ${th.line};padding:22px 0 0 0;font-size:12px;line-height:1.7;color:${th.fine}">
You're getting this because you signed up for Wayfind's weekly email for ${esc(region.name)} on gowayfind.com.<br>
<a href="${esc(unsubscribeUrl)}" style="color:${th.muted}">Unsubscribe</a>${webUrl ? ` · <a href="${esc(webUrl)}" style="color:${th.muted}">View in your browser</a>` : ""}<br>
Some links are affiliate links. We may earn a commission if you book. It never changes our picks.<br>
${esc(NEWSLETTER_POSTAL)}
</td></tr>
</table></td></tr></table>
</td></tr></table></body></html>`;

  return { subject: noDashes(subject), preheader, html, text };
}

// "Weekend picks for Sarasota & Bradenton" when the page knows the area
// (2026-12-16, owner: a picks offer for the reader's own city), else the
// general line. Only names an area from NEWSLETTER_REGIONS, never a guess.
export function weekendPicksHeading(region, fallback = "Get next weekend's picks too") {
  const key = normalizeRegion(region);
  const area = key ? NEWSLETTER_REGIONS.find((r) => r.key === key) : null;
  return area ? `Weekend picks for ${area.name}` : fallback;
}
