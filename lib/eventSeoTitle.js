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
//
// 2026-12-07 (Search Console, Nov 7 to Dec 4): three Dec 11 and 12 parades were
// found under the town's own words while their names said something else, so
// the title never matched the search and Google showed no date:
// "punta gorda christmas parade 2026" (218 searches at spot 6.5) landed on the
// Charlotte County Chamber Christmas Parade, "dunedin christmas parade 2026"
// (228) on "Holiday Parade and Old Fashioned Christmas", and "pompano (beach)
// boat parade 2026" (289) on the Greater Pompano Beach Chamber Holiday Boat
// Parade. A lead with no name is the searched words, then the row's own date,
// start time (one night only) and Free.
export const EVENT_SEARCH_LEADS = {
  "celebration-now-snowing-2026": { lead: "Celebration FL Christmas", name: "Now Snowing", keyword: "celebration fl christmas", volume: 1900 },
  "charlotte-county-chamber-christmas-parade-2026": { lead: "Punta Gorda Christmas Parade", keyword: "punta gorda christmas parade 2026", gsc: 218 },
  "dunedin-holiday-parade-old-fashioned-christmas-2026": { lead: "Dunedin Christmas Parade", keyword: "dunedin christmas parade 2026", gsc: 228 },
  "pompano-holiday-boat-parade-2026": { lead: "Pompano Beach Boat Parade", keyword: "pompano beach boat parade 2026", gsc: 289 },
  // 2026-12-09 (Search Console, Nov 28 to Dec 8): "punta gorda boat parade
  // 2026" reached the Dec 19 Punta Gorda Isles parade, whose official name is
  // so long the phone title showed no date (about 110 searches a month,
  // Ubersuggest). "wec christmas lights 2026" (174 impressions at spot 8.8, 0
  // clicks) reached WEC Winter Wonderland, whose title never said Christmas
  // lights. The lead names the row's own city, as every lead must.
  "the-saturday-night-before-christmas-eve-boat-parade-punta-gorda-isles-2026": { lead: "Punta Gorda Boat Parade", keyword: "punta gorda boat parade 2026", volume: 110, gsc: 57 },
  "wec-winter-wonderland-2026": { lead: "Ocala WEC Christmas Lights", name: "Winter Wonderland", keyword: "wec christmas lights 2026", volume: 170, gsc: 174 },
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

// 2026-12-07: ordinals ("52nd Annual", "(64th)", "(40th Annual)") ate a phone
// title's room and pushed the date off it, and nobody searches them: the
// searches are "brooksville christmas parade 2026", not "52nd annual". The
// search title drops them; the page heading keeps the official name.
const ORDINAL_LEAD = /^\s*\d{1,3}(?:st|nd|rd|th)\s+annual\s+/i;
const ORDINAL_PAREN = /\s*\(\s*\d{1,3}(?:st|nd|rd|th)(?:\s+annual)?\s*\)/gi;
export function eventSearchName(name) {
  const raw = String(name ?? "").replace(/\s+/g, " ").trim();
  const cleaned = raw.replace(ORDINAL_PAREN, "").replace(ORDINAL_LEAD, "").replace(/\s+/g, " ").trim();
  return cleaned || raw;
}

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
  const base = eventTitleWithYear(eventSearchName(e.event_name), e.year);
  if (e.christmas_watchlist) return [`${base}: Dates & What to Know`, base];
  if (ticketsUnavailable(e) && (e.ticket_status || e.event_status)) return [`${base}: Sold Out, Dates & Nearby Options`, `${base}: Sold Out`];
  const admission = admissionWord(e);
  const lead = eventSearchLead(e);
  const year = /^\d{4}$/.test(String(e.year || "")) ? String(e.year) : (ISO.exec(String(e.start_date || "")) || [])[1];
  if (lead && year && !lead.name) {
    const range = eventSeoDates(e);
    const time = range && !/ to /.test(range) ? eventSeoTime(e.start_time) : null;
    const dates = range && time ? `${range}, ${time}` : range;
    const head = `${lead.lead} ${year}`;
    return [withParts(head, [dates, admission]), withParts(head, [range, admission]), withParts(head, [admission])];
  }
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

// THE SEARCH SNIPPET (2026-12-07). "when is the pinellas park christmas
// parade" is a top search on these pages, so a one day event's description
// opens with the answer: "<name> <year> is Saturday, Dec 12 at 6 PM in
// Pinellas Park." The weekday is worked out from the row's own date; a run of
// dates, select nights, an unconfirmed (watchlist) or undated row gets null
// and keeps its old sentence. No time on the row, no time in the sentence.
const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];
export function eventOneDayWhen(e) {
  if (!e || e.christmas_watchlist || e.season_undated || e.select_nights) return null;
  if (/^(cancel|postpon|resched)/i.test(String(e.event_status || ""))) return null;
  const m = ISO.exec(String(e.start_date || ""));
  if (!m) return null;
  if (e.end_date && e.end_date !== e.start_date) return null;
  if (Array.isArray(e.occurrence_dates) && e.occurrence_dates.length > 1) return null;
  const day = shortDate(e.start_date);
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  if (!day || d.getUTCDate() !== Number(m[3])) return null;
  const time = eventSeoTime(e.start_time);
  return `${WEEKDAYS[d.getUTCDay()]}, ${day}${time ? " at " + time : ""}`;
}

// The one sentence that opens a one day event's description, or null.
export function eventOneDaySentence(e) {
  const when = eventOneDayWhen(e);
  if (!when) return null;
  const name = eventTitleWithYear(eventSearchName(e.event_name), e.year);
  const city = String(e.city || "").trim();
  const where = city && !name.toLowerCase().includes(city.toLowerCase()) ? ` in ${city}` : "";
  return `${name} is ${when}${where}.`;
}

// A description cut to what Google shows (about 155 characters) at a sentence
// end when one sits past the halfway mark, else at a word. Never mid word.
export function fitSnippet(text, max = 155) {
  const t = String(text ?? "").replace(/\s+/g, " ").trim();
  if (t.length <= max) return t;
  const head = t.slice(0, max + 1);
  const stop = Math.max(head.lastIndexOf(". "), head.lastIndexOf("! "), head.lastIndexOf("? "));
  if (stop >= Math.floor(max / 2)) return head.slice(0, stop + 1);
  const space = head.lastIndexOf(" ");
  return (space > 0 ? head.slice(0, space) : t.slice(0, max)).replace(/[\s,;:&(]+$/, "");
}
