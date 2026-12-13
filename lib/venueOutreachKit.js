// lib/venueOutreachKit.js — pure, browser-safe builders for venue "Featured on
// Wayfind" press/bio mentions, owner outreach email drafts (/badge/[id]), and
// zero-DB-write Florida event organizer submission drafts (/press#submit-event).
// Held for Gabe approval (STOP FOR GABE #2).
import { SITE_URL } from "./site.js";
import { placePath, placeSegment } from "./placePaths.js";
import { escapeXml } from "./topRatedBadge.js";

const PRESS_EMAIL = "hello@gowayfind.com";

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

/**
 * Editorial "Featured on Wayfind" text mention + ready-to-send venue owner
 * outreach kit for eligible Top Rated venues (/badge/[id]).
 */
export function buildVenueEditorialKit({ siteUrl = SITE_URL, id, name, city = "" } = {}) {
  const base = String(siteUrl || SITE_URL).replace(/\/+$/, "");
  const cleanVenue = cleanText(name || "this venue", 80);
  const cleanCity = cleanText(city || "", 40);
  const segment = placeSegment(id);
  const placeUrl = `${base}${placePath(id)}`;
  const badgePageUrl = `${base}/badge/${encodeURIComponent(segment)}`;
  const locPhrase = cleanCity ? `${cleanCity}, Florida` : "Florida";

  const htmlMention =
    `Featured on <a href="${escapeXml(placeUrl)}" target="_blank" rel="noopener">Wayfind&rsquo;s ${escapeXml(locPhrase)} guide for ${escapeXml(cleanVenue)}</a>.`;
  const plainMention =
    `Featured on Wayfind's ${locPhrase} guide: ${placeUrl}`;
  const outreachSubject = `${cleanVenue} earned a Top Rated on Wayfind listing`;
  const outreachBody = [
    `Hi ${cleanVenue} team,`,
    "",
    `Good news: ${cleanVenue} cleared Wayfind's merit based Top Rated bar on verified visitor reviews.`,
    "",
    `Your verified Wayfind page: ${placeUrl}`,
    `Your free Top Rated website badge and press mention kit: ${badgePageUrl}`,
    "",
    "There is zero cost, no sign up, and no JavaScript to install. Rankings on Wayfind are merit only and never for sale. If anything on your listing (hours, description, or website) needs an update, reply anytime and we will fix it promptly.",
    "",
    "Thank you,",
    "Wayfind Editorial Team",
    `${base}/press`,
  ].join("\n");

  const mailtoHref = `mailto:?subject=${encodeURIComponent(outreachSubject)}&body=${encodeURIComponent(outreachBody)}`;
  const gmailHref = `https://mail.google.com/mail/?view=cm&fs=1&su=${encodeURIComponent(outreachSubject)}&body=${encodeURIComponent(outreachBody)}`;

  return {
    placeUrl,
    badgePageUrl,
    htmlMention,
    plainMention,
    outreachSubject,
    outreachBody,
    mailtoHref,
    gmailHref,
  };
}

/**
 * Zero-DB-write formatted event submission payload for /press#submit-event
 * with Gmail Web, mailto:, plain-text copy, and optional calendar HTML link.
 */
export function buildEventSubmissionDraft({
  eventName = "",
  organizer = "",
  city = "",
  dates = "",
  admission = "Free",
  officialUrl = "",
  notes = "",
  siteUrl = SITE_URL,
} = {}) {
  const base = String(siteUrl || SITE_URL).replace(/\/+$/, "");
  const cleanEvent = cleanText(eventName, 100);
  const cleanOrg = cleanText(organizer, 80);
  const cleanCity = cleanText(city, 60);
  const cleanDates = cleanText(dates, 80);
  const cleanAdmission = cleanText(admission || "Free", 60);
  const cleanUrl = cleanText(officialUrl, 240);
  const cleanNotes = cleanText(notes, 320);

  const subject = cleanEvent
    ? `Florida event submission for Wayfind: ${cleanEvent}`
    : "Florida event listing or update for Wayfind";
  const body = [
    "Hi Wayfind team,",
    "",
    "Please add or update our Florida event on Wayfind (free listing):",
    "",
    `Event name: ${cleanEvent || "(add event name)"}`,
    `Organizer or organization: ${cleanOrg || "(add organizer)"}`,
    `City and venue address: ${cleanCity || "(add city and venue)"}`,
    `Date(s) and start time: ${cleanDates || "(add dates and start time)"}`,
    `Admission: ${cleanAdmission}`,
    `Official event page URL: ${cleanUrl || "(add official URL)"}`,
    `Viewing, route, or parking notes: ${cleanNotes || "(optional)"}`,
    "",
    "Thank you!",
  ].join("\n");

  const mailtoHref = `mailto:${PRESS_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  const gmailHref = `https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(PRESS_EMAIL)}&su=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
  const calendarUrl = `${base}/florida-events`;
  const calendarHtml = cleanEvent
    ? `<a href="${escapeXml(calendarUrl)}" target="_blank" rel="noopener">Find ${escapeXml(cleanEvent)} and verified Florida events on Wayfind</a>`
    : `<a href="${escapeXml(calendarUrl)}" target="_blank" rel="noopener">Explore verified Florida community events on Wayfind</a>`;

  return {
    subject,
    body,
    mailtoHref,
    gmailHref,
    calendarUrl,
    calendarHtml,
  };
}
