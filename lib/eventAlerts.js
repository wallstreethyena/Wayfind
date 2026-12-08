// lib/eventAlerts.js — "Get alerts" on event pages (owner, 2026-12-04: "Add
// alert buttons to popular events", then "that's gonna be the standard": every
// event page carries it). PURE: no network, no env, safe to import from a guard.
//
// THE PROMISE THE BUTTON MAKES, AND THIS FILE KEEPS:
//   * an email ONLY when something real changed about THIS event, read from
//     Wayfind's own event truth data (wf_events through the same page loader)
//     or, for a Ticketmaster page, from Ticketmaster's own live record:
//       tickets went on sale (or came back), dates were announced, the dates or
//       start time moved, it sold out, it was cancelled or postponed;
//   * never "prices dropped" and never "almost sold out": Wayfind has no
//     verified source for either, so neither kind exists in CHANGE_KINDS;
//   * a missing record, a failed read or missing partner inventory is never a
//     change (diffAlertSnapshots only compares two successful reads), and an
//     off sale Ticketmaster listing is never called sold out;
//   * one email per change set, at most one per event per MIN_GAP_HOURS (a
//     cancellation or postponement goes at once), at most MAX_PER_EMAIL_DAY
//     alert emails per address per day, and none in the quiet hours;
//   * every email carries a one click unsubscribe (RFC 8058 header + link) for
//     this event's alerts, the WAYFIND LLC postal address, and why it came.
//
// Copy rule (owner): plain words, no dashes in public copy, no prices.

import {
  EMAIL_PHOTOS, EMAIL_LIGHTS, NEWSLETTER_FROM, NEWSLETTER_LOGO, NEWSLETTER_POSTAL, NEWSLETTER_REPLY_TO,
  issueTheme, noDashes,
} from "./newsletter.js";
import { siteHourFloat } from "./nowContext.js";

export const ALERTS_FROM = NEWSLETTER_FROM; // "Wayfind <hello@gowayfind.com>"
export const ALERTS_REPLY_TO = NEWSLETTER_REPLY_TO;
export const ALERTS_SURFACE = "event_alert_email";

// The exact words next to the button, stored on every subscription row. Bump
// the version when the words change.
export const ALERT_CONSENT_VERSION = "2026-12-04";
export const FREE_EVENT_ALERT_CONSENT_VERSION = "2026-12-08-free";
export const FREE_EVENT_ALERT_CONSENT_TEXT = "Email me about verified changes to this event. I can stop anytime.";

export function eventAlertConsent(version) {
  return version === FREE_EVENT_ALERT_CONSENT_VERSION
    ? { text: FREE_EVENT_ALERT_CONSENT_TEXT, version: FREE_EVENT_ALERT_CONSENT_VERSION }
    : { text: ALERT_CONSENT_TEXT, version: ALERT_CONSENT_VERSION };
}
export const ALERT_CONSENT_TEXT = "Email me when tickets go on sale, the dates change, or this event sells out or is cancelled. Only real changes. I can stop anytime.";

// Sending policy (see header).
export const MIN_GAP_HOURS = 20;
export const MAX_PER_EMAIL_DAY = 3;
export const MAX_ACTIVE_PER_EMAIL = 25;
// One run that finds this many DIFFERENT events changed is not news, it is a
// bulk data rewrite (a migration, a bad import). The cron holds everything and
// says so instead of mailing on it.
export const BULK_CHANGE_HOLD = 25;
// Eastern clock hours when alerts may go out (8 AM up to 9 PM). An urgent
// change (cancelled, postponed) also waits for the morning: nobody needs it at 3 AM.
export const SEND_HOURS = Object.freeze({ from: 8, to: 21 });

export const CHANGE_KINDS = Object.freeze(["cancelled", "postponed", "sold_out", "on_sale", "dates_announced", "date_changed", "time_changed"]);
const URGENT = new Set(["cancelled", "postponed"]);
const PRIORITY = Object.fromEntries(CHANGE_KINDS.map((k, i) => [k, i]));

export const SNAPSHOT_STATUSES = Object.freeze(["open", "sold_out", "off_sale", "cancelled", "postponed"]);

// ── keys and inputs ─────────────────────────────────────────────────────────

const SLUG_RE = /^[a-z0-9][a-z0-9-]{1,118}$/;
const TM_RE = /^tm_[A-Za-z0-9_.:-]{1,116}$/;

/** "wfe:<slug>" for a Wayfind event page, "tm:<id>" for a Ticketmaster one. */
export function eventAlertKey({ slug = null, providerId = null } = {}) {
  if (slug && SLUG_RE.test(String(slug))) return "wfe:" + slug;
  if (providerId && TM_RE.test(String(providerId))) return "tm:" + providerId;
  return null;
}

export function parseEventAlertKey(key) {
  const s = String(key || "");
  if (s.startsWith("wfe:") && SLUG_RE.test(s.slice(4))) return { kind: "wfe", slug: s.slice(4) };
  if (s.startsWith("tm:") && TM_RE.test(s.slice(3))) return { kind: "tm", providerId: s.slice(3) };
  return null;
}

/** The page an alert links back to: a plain path on this site, else null. */
export function safeEventPath(raw) {
  const s = String(raw == null ? "" : raw).trim();
  if (!/^\/(florida-events|events)\/[A-Za-z0-9%._~:-]+(\/[A-Za-z0-9%._~:-]+)?$/.test(s) || s.length > 220) return null;
  return s;
}

export function isAlertToken(t) {
  return /^[a-f0-9]{64}$/.test(String(t || ""));
}

// ── snapshots ───────────────────────────────────────────────────────────────

const norm = (v) => String(v || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
const ymd = (v) => (/^\d{4}-\d{2}-\d{2}/.test(String(v || "")) ? String(v).slice(0, 10) : null);
const hhmm = (v) => {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(v || ""));
  if (!m || Number(m[1]) > 23 || Number(m[2]) > 59) return null;
  return `${m[1].padStart(2, "0")}:${m[2]}`;
};

export function clockText(t) {
  const v = hhmm(t);
  if (!v) return null;
  const h = Number(v.slice(0, 2));
  return `${h % 12 || 12}:${v.slice(3)} ${h < 12 ? "AM" : "PM"}`;
}

function monthDay(d) {
  const M = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
  const [y, m, day] = d.split("-").map(Number);
  return { y, text: `${M[m - 1]} ${day}` };
}

/** Plain date words for a range: "Dec 12", "Dec 12 to Dec 14, 2026". */
export function datesText(start, end) {
  const s = ymd(start);
  if (!s) return "";
  const e = ymd(end);
  const a = monthDay(s);
  if (!e || e === s) return `${a.text}, ${a.y}`;
  const b = monthDay(e);
  return a.y === b.y ? `${a.text} to ${b.text}, ${b.y}` : `${a.text}, ${a.y} to ${b.text}, ${b.y}`;
}

/**
 * The verifiable state of a Wayfind event row AS ITS PAGE SHOWS IT (the caller
 * passes the row already through the page's own loader and its two derived
 * answers, so the snapshot can never disagree with the page):
 *   noSale   lib/ticketAvailability.noSaleKind(row)
 *   ticket   lib/curatedEvents.eventDetailTicketAction(row) (null = no buy button)
 */
export function curatedSnapshot(row, { noSale = null, ticket = null } = {}) {
  if (!row) return null;
  const free = row.is_free === true || ["free", "not_required"].includes(norm(row.ticket_status));
  const status = noSale && SNAPSHOT_STATUSES.includes(noSale) ? noSale : "open";
  const dated = !row.season_undated && !row.christmas_watchlist && !!ymd(row.start_date);
  return {
    v: 1,
    status,
    // Omit the optional marker for older snapshots and provider events.
    ...(free ? { free: true } : {}),
    // "Tickets are on sale" is only ever said about a ticketed event that has a
    // real buy button on its page right now.
    buyable: status === "open" && !free && !!ticket,
    dated,
    start: dated ? ymd(row.start_date) : null,
    end: dated ? (ymd(row.end_date) || ymd(row.start_date)) : null,
    time: dated ? hhmm(row.start_time) : null,
  };
}

/**
 * The verifiable state of a Ticketmaster event from a LIVE by-id read (the
 * caller must not pass a cached fallback: a cache row has no status).
 * Ticketmaster's "offsale" is not "sold out" (it is also a sale that has not
 * opened), so it maps to off_sale and is never announced as sold out.
 */
export function ticketmasterSnapshot(e) {
  if (!e || !ymd(e.date)) return null;
  const code = norm(e.status);
  const status = code === "cancelled" || code === "canceled" ? "cancelled"
    : code === "postponed" ? "postponed"
      : code === "offsale" || code === "off_sale" ? "off_sale"
        : "open";
  return {
    v: 1,
    status,
    buyable: status === "open" && (code === "onsale" || code === "on_sale" || code === "rescheduled") && !!e.url,
    dated: true,
    start: ymd(e.date),
    end: ymd(e.date),
    time: hhmm(e.time),
  };
}

export function isSnapshot(s) {
  return !!(s && typeof s === "object" && s.v === 1 && SNAPSHOT_STATUSES.includes(s.status) && typeof s.buyable === "boolean" && typeof s.dated === "boolean");
}

/**
 * What changed between what this subscriber was last told (prev) and the page
 * now (cur). Both must be real snapshots from successful reads; anything else
 * is "no change". Returns the alertable changes, most important first.
 */
export function diffAlertSnapshots(prev, cur) {
  if (!isSnapshot(prev) || !isSnapshot(cur)) return [];
  if (cur.status === "cancelled") return prev.status === "cancelled" ? [] : [{ kind: "cancelled" }];
  if (cur.status === "postponed") return prev.status === "postponed" ? [] : [{ kind: "postponed" }];
  const out = [];
  if (cur.free !== true && cur.status === "sold_out" && prev.status !== "sold_out") out.push({ kind: "sold_out" });
  if (cur.free !== true && cur.buyable && !prev.buyable) out.push({ kind: "on_sale", back: prev.free !== true && prev.status === "sold_out" });
  if (cur.dated && !prev.dated) out.push({ kind: "dates_announced", to: datesText(cur.start, cur.end) });
  else if (cur.dated && prev.dated && (prev.start !== cur.start || prev.end !== cur.end)) {
    out.push({ kind: "date_changed", from: datesText(prev.start, prev.end), to: datesText(cur.start, cur.end) });
  } else if (cur.dated && prev.dated && prev.time && cur.time && prev.time !== cur.time) {
    out.push({ kind: "time_changed", from: clockText(prev.time), to: clockText(cur.time) });
  }
  return out.sort((a, b) => PRIORITY[a.kind] - PRIORITY[b.kind]);
}

export function isUrgent(changes) {
  return Array.isArray(changes) && changes.some((c) => URGENT.has(c.kind));
}

/** Eastern clock hour (DST aware) for the quiet hours rule. */
export function easternHour(now = new Date()) {
  return Math.floor(siteHourFloat(now));
}

export function inSendWindow(now = new Date()) {
  const h = easternHour(now);
  return h >= SEND_HOURS.from && h < SEND_HOURS.to;
}

/**
 * May this subscription be mailed about these changes now?
 *   lastAlertAt   this subscription's last alert (ISO) or null
 *   sentToday     alert emails this address received in the last 24 hours
 */
export function mayAlert({ changes, lastAlertAt = null, sentToday = 0, now = new Date() }) {
  if (!Array.isArray(changes) || !changes.length) return { ok: false, reason: "no_change" };
  if (sentToday >= MAX_PER_EMAIL_DAY) return { ok: false, reason: "daily_cap" };
  if (!isUrgent(changes) && lastAlertAt) {
    const since = (now.getTime() - new Date(lastAlertAt).getTime()) / 3600000;
    if (Number.isFinite(since) && since < MIN_GAP_HOURS) return { ok: false, reason: "too_soon" };
  }
  return { ok: true };
}

// ── copy ────────────────────────────────────────────────────────────────────

/** One plain sentence per change, and the headline for the most important. */
export function changeCopy(change, name) {
  const n = noDashes(name || "This event");
  switch (change && change.kind) {
    case "cancelled": return { head: "Cancelled", line: `The organizer has cancelled ${n}.` };
    case "postponed": return { head: "Postponed", line: `${n} has been postponed. New dates are not set yet.` };
    case "sold_out": return { head: "Sold out", line: `${n} is now listed as sold out.` };
    case "on_sale": return change.back
      ? { head: "Tickets are back on sale", line: `Tickets for ${n} are back on sale.` }
      : { head: "Tickets are on sale", line: `Tickets for ${n} are on sale now.` };
    case "dates_announced": return { head: "Dates are out", line: `${n} has dates: ${change.to}.` };
    case "date_changed": return { head: "New dates", line: `${n} has new dates: ${change.to}. It was ${change.from}.` };
    case "time_changed": return { head: "New start time", line: `${n} now starts at ${change.to}. It was ${change.from}.` };
    default: return null;
  }
}

function esc(s) {
  return String(s == null ? "" : s).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

function absolute(base, href) {
  const h = String(href || "");
  if (!h) return "";
  if (/^https:\/\//i.test(h)) return h;
  if (h.startsWith("/") && !h.startsWith("//")) return base + h;
  return "";
}

function withUtm(url, campaign, content) {
  if (!url || /\/api\/[a-z-]+\/go\?/.test(url)) return url;
  const sep = url.includes("?") ? "&" : "?";
  return `${url}${sep}utm_source=email&utm_medium=event_alert&utm_campaign=${encodeURIComponent(campaign)}${content ? "&utm_content=" + encodeURIComponent(content) : ""}`;
}

// A ticket link reaches an inbox only through our own attributed redirects
// (CLAUDE.md revenue rule 4); an organizer link stays on the event page.
export function isOurRedirect(href) {
  return typeof href === "string" && /^\/api\/[a-z-]+\/go\?/.test(href);
}

const FONT = "-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const W = 560;

// One frame for both emails: the weekly email's look (black bar, the owner's
// white logo from the brand vault, a real photo, bold type, one button).
function frame({ base, th, preheader, subject, photo, homeHref, body, footer }) {
  const img = (src, alt, h) => `<img src="${esc(absolute(base, src))}" width="${W}" height="${h}" alt="${esc(alt)}" style="display:block;border:0;outline:none;width:100%;max-width:${W}px;height:auto">`;
  const lights = th.lights ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${th.bar}" style="background:${th.bar}"><tr><td align="center" style="padding:0 20px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:${W}px"><tr><td style="padding:0 0 6px 0"><img src="${esc(base)}${EMAIL_LIGHTS.path}" width="${EMAIL_LIGHTS.width}" height="${EMAIL_LIGHTS.height}" alt="${esc(EMAIL_LIGHTS.alt)}" style="display:block;border:0;width:100%;max-width:${EMAIL_LIGHTS.width}px;height:auto"></td></tr></table></td></tr></table>` : "";
  const credit = photo && photo.credit
    ? `<div style="font-size:11px;line-height:1.4;color:${th.fine};padding:8px 0 0 0">Photo: ${/^https:\/\//.test(photo.creditHref || "") ? `<a href="${esc(photo.creditHref)}" style="color:inherit">${esc(noDashes(photo.credit))}</a>` : esc(noDashes(photo.credit))}</div>` : "";
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="dark"><meta name="supported-color-schemes" content="dark"><title>${esc(subject)}</title>
<style>a{color:inherit}@media (max-width:480px){.wf-h1{font-size:30px!important}}</style></head>
<body bgcolor="${th.page}" style="margin:0;padding:0;background:${th.page};font-family:${FONT};color:${th.title};-webkit-text-size-adjust:100%">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${th.page}">${esc(preheader)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${th.page}" style="background:${th.page}"><tr><td align="center" style="padding:0 0 40px 0">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" bgcolor="${th.bar}" style="background:${th.bar}"><tr><td align="center" style="padding:0 20px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:${W}px"><tr><td align="left" style="padding:20px 0 18px 0"><a href="${esc(homeHref)}"><img src="${esc(base)}${NEWSLETTER_LOGO.path}" width="${NEWSLETTER_LOGO.width}" height="${NEWSLETTER_LOGO.height}" alt="Wayfind" style="display:block;border:0;width:${NEWSLETTER_LOGO.width}px;height:auto;margin:0 0 0 -10px"></a></td></tr></table>
</td></tr></table>
${lights}
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:${W}px"><tr><td style="padding:0">${photo ? img(photo.src, photo.alt || "", 320) : ""}</td></tr></table>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:${W + 40}px"><tr><td style="padding:0 20px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${credit ? `<tr><td style="padding:0">${credit}</td></tr>` : ""}
<tr><td style="padding:26px 0 30px 0">${body}</td></tr>
<tr><td style="border-top:1px solid ${th.line};padding:22px 0 0 0;font-size:12px;line-height:1.7;color:${th.fine}">${footer}<br>${esc(NEWSLETTER_POSTAL)}</td></tr>
</table></td></tr></table>
</td></tr></table></body></html>`;
}

function btn(th, href, label, primary) {
  return `<a href="${esc(href)}" style="display:inline-block;${primary ? `background:${th.btn};color:${th.btnText};border:1px solid ${th.btn};` : `background:transparent;color:${th.title};border:1px solid ${th.ghost};`}font-family:${FONT};font-weight:700;font-size:16px;line-height:1;padding:16px 26px;border-radius:999px;text-decoration:none;margin:22px 8px 0 0">${esc(label)}</a>`;
}

function kicker(th, txt) {
  return `<div style="font-size:12px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:${th.accent}">${esc(txt)}</div>`;
}

/**
 * The alert email for one subscriber.
 *   event      { name, path, photo: {src, alt, credit, creditHref} | null, whenText }
 *   changes    diffAlertSnapshots(...) (non empty)
 *   ticket     { href, label } on our own redirect, or null
 *   today      YMD (picks the season's look, like the weekly email)
 * Returns { subject, preheader, html, text } or null when there is nothing to say.
 */
export function buildAlertEmail({ event, changes, ticket = null, today, siteUrl, unsubscribeUrl, campaign = "alert" }) {
  const lines = (Array.isArray(changes) ? changes : []).map((c) => changeCopy(c, event && event.name)).filter(Boolean);
  if (!event || !event.name || !lines.length || !safeEventPath(event.path)) return null;
  const base = String(siteUrl || "https://www.gowayfind.com").replace(/\/+$/, "");
  const th = issueTheme(today);
  const name = noDashes(event.name);
  const top = lines[0];
  const subject = noDashes(`${top.head}: ${name}`);
  const preheader = noDashes(lines.map((l) => l.line).join(" "));
  const pageHref = withUtm(base + event.path, campaign, "event");
  const homeHref = withUtm(base + "/", campaign, "home");
  const live = !changes.some((c) => c.kind === "cancelled" || c.kind === "postponed" || c.kind === "sold_out");
  const buy = live && ticket && isOurRedirect(ticket.href) ? absolute(base, ticket.href) : "";
  const soldOut = changes.some((c) => c.kind === "sold_out");
  const photo = event.photo && event.photo.src ? event.photo : (EMAIL_PHOTOS.hero[th.key] || null);

  const body = `${kicker(th, "Event alert")}
<h1 class="wf-h1" style="font-family:${FONT};font-size:34px;line-height:1.14;font-weight:800;letter-spacing:-.5px;margin:10px 0 0 0;color:${th.title}">${esc(top.head)}</h1>
<div style="font-size:19px;line-height:1.35;font-weight:700;color:${th.title};margin:10px 0 0 0">${esc(name)}</div>
${lines.map((l) => `<p style="font-size:17px;line-height:1.6;color:${th.body};margin:14px 0 0 0">${esc(noDashes(l.line))}</p>`).join("\n")}
${event.whenText && !changes.some((c) => c.kind === "date_changed" || c.kind === "dates_announced") ? `<div style="font-size:15px;font-weight:600;color:${th.muted};margin:12px 0 0 0">${esc(noDashes(event.whenText))}</div>` : ""}
<div>${buy ? btn(th, buy, noDashes(ticket.label || "Get tickets"), true) : ""}${btn(th, pageHref, soldOut ? "See what else is on" : "See the event", !buy)}</div>
${buy ? `<p style="font-size:12px;line-height:1.6;color:${th.fine};margin:16px 0 0 0">We may earn a commission when you book through partner links. It never changes our picks.</p>` : ""}`;

  const why = `You're getting this because you turned on alerts for ${esc(name)} on gowayfind.com. We only email when something real changes.`;
  const footer = `${why}<br><a href="${esc(unsubscribeUrl)}" style="color:${th.muted}">Stop alerts for this event</a>`;
  const html = frame({ base, th, preheader, subject, photo, homeHref, body, footer });

  const t = [top.head, name, ""];
  for (const l of lines) t.push(noDashes(l.line));
  if (event.whenText && !changes.some((c) => c.kind === "date_changed" || c.kind === "dates_announced")) t.push(noDashes(event.whenText));
  t.push("");
  if (buy) t.push(`${noDashes(ticket.label || "Get tickets")}: ${buy}`);
  t.push(`${soldOut ? "See what else is on" : "See the event"}: ${pageHref}`, "");
  t.push(`You're getting this because you turned on alerts for ${name} on gowayfind.com. We only email when something real changes.`);
  t.push(`Stop alerts for this event: ${unsubscribeUrl}`);
  t.push(NEWSLETTER_POSTAL);
  return { subject, preheader, html, text: t.join("\n") };
}

/** The one email a signup gets right away: what they turned on, and the way out. */
export function buildConfirmEmail({ event, today, siteUrl, unsubscribeUrl, statusLine = "", free = false }) {
  if (!event || !event.name || !safeEventPath(event.path)) return null;
  const base = String(siteUrl || "https://www.gowayfind.com").replace(/\/+$/, "");
  const th = issueTheme(today);
  const name = noDashes(event.name);
  const subject = noDashes(`Alerts are on: ${name}`);
  const preheader = free ? "We’ll email you only when this event changes." : "We'll email you only when tickets or dates change.";
  const pageHref = withUtm(base + event.path, "alert-confirm", "event");
  const homeHref = withUtm(base + "/", "alert-confirm", "home");
  const photo = event.photo && event.photo.src ? event.photo : (EMAIL_PHOTOS.hero[th.key] || null);
  const what = free
    ? "We’ll email you when dates are announced or change, the start time moves, or the event is postponed or cancelled."
    : "We'll email you if tickets go on sale, the dates or start time change, or it sells out or is cancelled. Nothing else, and never more than once a day.";
  const body = `${kicker(th, "Alerts are on")}
<h1 class="wf-h1" style="font-family:${FONT};font-size:34px;line-height:1.14;font-weight:800;letter-spacing:-.5px;margin:10px 0 0 0;color:${th.title}">${esc(name)}</h1>
${event.whenText ? `<div style="font-size:15px;font-weight:600;color:${th.muted};margin:12px 0 0 0">${esc(noDashes(event.whenText))}</div>` : ""}
<p style="font-size:17px;line-height:1.6;color:${th.body};margin:14px 0 0 0">${esc(what)}</p>
${statusLine ? `<p style="font-size:17px;line-height:1.6;color:${th.body};margin:10px 0 0 0">${esc(noDashes(statusLine))}</p>` : ""}
<div>${btn(th, pageHref, "See the event", true)}</div>`;
  const footer = `You're getting this because this address turned on alerts for ${esc(name)} on gowayfind.com. Not you, or changed your mind? <a href="${esc(unsubscribeUrl)}" style="color:${th.muted}">Stop alerts for this event</a>`;
  const html = frame({ base, th, preheader, subject, photo, homeHref, body, footer });
  const text = [
    "Alerts are on", name, event.whenText ? noDashes(event.whenText) : "", "", what, statusLine ? noDashes(statusLine) : "", "",
    `See the event: ${pageHref}`, "",
    `You're getting this because this address turned on alerts for ${name} on gowayfind.com.`,
    `Stop alerts for this event: ${unsubscribeUrl}`,
    NEWSLETTER_POSTAL,
  ].filter((l, i, a) => !(l === "" && a[i - 1] === "")).join("\n");
  return { subject, preheader, html, text };
}

/** What the button panel says, from the page's current snapshot. */
export function alertPitch(snapshot) {
  if (isSnapshot(snapshot) && snapshot.free === true) return {
    head: "Get event updates",
    sub: "We’ll email you when dates are announced or change, the start time moves, or the event is postponed or cancelled.",
  };
  if (!isSnapshot(snapshot)) return { head: "Get alerts for this event", sub: "Get an email if tickets go on sale, the dates change, or it sells out or is cancelled." };
  if (!snapshot.dated) return { head: "Know when the dates are out", sub: "We'll email you when the dates are announced, and if tickets go on sale or anything changes." };
  if (snapshot.status === "sold_out") return { head: "Hear if tickets come back", sub: "It's listed as sold out. We'll email you if tickets come back or the dates change." };
  if (snapshot.status === "off_sale" || !snapshot.buyable) return { head: "Know when tickets go on sale", sub: "We'll email you when tickets go on sale, and if the dates change or it's cancelled." };
  return { head: "Get alerts for this event", sub: "We'll email you if the dates or start time change, or it sells out or is cancelled." };
}
