// lib/eventSeoTitle.js: the Google title for an event page.
//
// 2026-11-20 SEO engine audit: event pages bring 3 of every 4 free search
// visitors (1,317 of about 1,700 sessions in 28 days), mostly for FREE local
// events (tree lightings, boat parades, Kris Kringle Village). Every title
// said "Dates, Tickets & What to Know", so a searcher looking for a free tree
// lighting saw "Tickets" and no date. The title now leads with what that
// searcher wants: the date, and "Free" when entry is free. Only facts the row
// carries: no date, no date in the title; unknown price, no price word; no
// start time on the row, no time in the title.
//
// 2026-12-04 (sitemap crawl): 791 event titles ran past 70 characters, so
// Google cut the date and city off on phones. eventSeoTitleCandidates() now
// lists the same title from richest to leanest, dropping pieces from the end
// in a fixed order ("Tickets & Times" / "Times & Details" first, then the
// city, then the start time, then the dates). "Free", "Free Entry" and
// "Sold Out" are facts a searcher acts on, so they are never dropped.
// eventDocumentTitle() picks the richest one that fits (lib/seoTitleFit.js).
// eventSeoTitle() is still the full title, used for the share cards.
import { eventTitleWithYear } from "./eventTitle.js";
import { ticketsUnavailable } from "./ticketAvailability.js";
import { fitSeoTitle } from "./seoTitleFit.js";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const ISO = /^(\d{4})-(\d{2})-(\d{2})$/;

function shortDate(iso) {
  const m = ISO.exec(String(iso || ""));
  if (!m) return null;
  const mo = Number(m[2]), d = Number(m[3]);
  return mo >= 1 && mo <= 12 && d >= 1 && d <= 31 ? `${MONTHS[mo - 1]} ${d}` : null;
}

export function eventSeoDates(e) {
  const a = shortDate(e && e.start_date), b = shortDate(e && e.end_date);
  if (!a) return null;
  if (!b || b === a) return a;
  return `${a} to ${b}`;
}

// "17:30:00" -> "5:30 PM", "18:00" -> "6 PM". Anything else -> null (never guessed).
export function eventSeoTime(t) {
  const m = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(String(t || "").trim());
  if (!m) return null;
  const h = Number(m[1]), min = Number(m[2]);
  if (h > 23 || min > 59) return null;
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}${min ? ":" + String(min).padStart(2, "0") : ""} ${h < 12 ? "AM" : "PM"}`;
}

export function eventIsFree(e) {
  if (!e) return false;
  return e.is_free === true || e.price_kind === "free" || e.admission_offer === "free_admission";
}

// SEARCH LEADS (SEO engine 2026-11-26). Some events are searched by the
// town's season words, not the event's own name: "celebration fl christmas"
// is about 1,900 US searches a month (Ubersuggest, low difficulty) while
// "now snowing celebration" is about 320. For those slugs the title leads with
// the searched words, then a short event name, then the row's own dates and
// Free. The lead must name the row's own city (checked below), so a lead can
// never put one town's words on another town's event. Watchlist and sold out
// rows keep their honest titles.
export const EVENT_SEARCH_LEADS = {
  "celebration-now-snowing-2026": { lead: "Celebration FL Christmas", name: "Now Snowing", keyword: "celebration fl christmas", volume: 1900 },
};

export function eventSearchLead(e) {
  const hit = e && EVENT_SEARCH_LEADS[e.slug];
  if (!hit) return null;
  const city = String(e.city || "").trim().toLowerCase();
  if (!city || !hit.lead.toLowerCase().includes(city)) return null;
  return hit;
}

// Reviewed search labels for individual listings whose full titles bury the date
// and location. The event heading and provider name stay on the listing.
const COMPACT_EVENT_TITLES = {
  "merry-motown-christmas-symphony-of-the-americas-fort-lauderdale-2026": { city: "fort lauderdale", name: "A Merry Motown Christmas" },
  "hot-sardines-holiday-stomp-fort-lauderdale-2026": { city: "fort lauderdale", name: "The Hot Sardines Holiday Stomp" },
  "delray-beach-100-foot-christmas-tree-lighting-holiday-village-2026": { city: "delray beach", name: "Delray Beach 100-Foot Christmas Tree" },
  "palm-beach-food-and-wine-festival-2026": { city: "west palm beach" },
};

// "<head>: a, b" from the parts that are present, or the head alone.
const withParts = (head, parts) => {
  const kept = parts.filter(Boolean);
  return kept.length ? `${head}: ${kept.join(", ")}` : head;
};

function admissionWord(e) {
  if (eventIsFree(e)) return "Free";
  if (e.admission_offer === "free_admission_paid_activities") return "Free Entry";
  return null;
}

// The event's search title from richest to leanest. The first entry is the
// full title (eventSeoTitle); each later one drops the next piece in the
// fixed order above. Every entry is built from the row's own facts.
export function eventSeoTitleCandidates(e) {
  if (!e) return [];
  const base = eventTitleWithYear(e.event_name, e.year);
  if (e.christmas_watchlist) return [`${base}: Dates & What to Know`, base];
  if (ticketsUnavailable(e) && (e.ticket_status || e.event_status)) return [`${base}: Sold Out, Dates & Nearby Options`, `${base}: Sold Out`];
  const admission = admissionWord(e);
  const lead = eventSearchLead(e);
  const year = /^\d{4}$/.test(String(e.year || "")) ? String(e.year) : (ISO.exec(String(e.start_date || "")) || [])[1];
  if (lead && year) {
    const range = eventSeoDates(e);
    const head = `${lead.lead} ${year}: ${lead.name}`;
    const withDates = range ? `${head}, ${range}` : head;
    const tail = admission ? `, ${admission}` : "";
    return [withDates + tail, head + tail];
  }
  // 2026-11-25 (owner, Search Console): a one night event (a parade, a tree
  // lighting) adds its start time, the next thing the searcher wants. A run of
  // several dates keeps the range only: one time would not fit every night.
  const range = eventSeoDates(e);
  const time = range && !/ to /.test(range) ? eventSeoTime(e.start_time) : null;
  const dates = range && time ? `${range}, ${time}` : range;
  const city = String(e.city || "").trim();
  const compact = COMPACT_EVENT_TITLES[e.slug];
  if (compact?.city === city.toLowerCase()) {
    const name = compact.name ? eventTitleWithYear(compact.name, e.year) : base;
    const location = name.toLowerCase().includes(compact.city) ? null : city;
    return [
      withParts(name, [dates, location, admission]),
      withParts(name, [dates, admission]),
      withParts(name, [range, admission]),
      withParts(name, [admission]),
    ];
  }
  const inCity = city && !base.toLowerCase().includes(city.toLowerCase()) ? ` in ${city}` : "";
  const when = dates ? `${dates}${inCity}` : (inCity ? inCity.trim().replace(/^in /, "") : "Dates");
  const paid = e.is_free === false || Number(e.price_min) > 0 || e.price_kind === "from" || e.price_kind === "paid";
  const full = admission ? `${base}: ${when}, ${admission}`
    : paid ? `${base}: ${when}, Tickets & Times` : `${base}: ${when}, Times & Details`;
  const whenNoSuffix = dates ? `${dates}${inCity}` : (inCity ? city : null);
  return [
    full,
    withParts(base, [whenNoSuffix, admission]),
    withParts(base, [dates, admission]),
    withParts(base, [range, admission]),
    withParts(base, [admission]),
  ];
}

export function eventSeoTitle(e) {
  return eventSeoTitleCandidates(e)[0] || "";
}

// The <title> for the event page: the richest candidate inside about 60
// characters plus " | Wayfind", or the name alone (no brand) when even the
// name is longer than that. Never a word cut in half.
export function eventDocumentTitle(e) {
  return fitSeoTitle(eventSeoTitleCandidates(e));
}
