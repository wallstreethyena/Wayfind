// lib/christmasEventPage.js: SERVER ONLY. The event page's Christmas layer.
//
// /florida-events/[slug] reads a wf_events row first (unchanged for every
// other event). For a Christmas listing the research data (lib/christmasResearch.js)
// is merged in at read time so the page shows the same verified dates, the
// same location corrections and the same honesty labels as the cards; a
// listing that exists only in the research data falls back to it, with the
// same page layout. No DB write.
import { madeiraParadeLookupSlug } from "./madeiraParadeIds.js";
import { fetchCuratedEventBySlug } from "./curatedEvents.js";
import { mergeChristmasResearch, christmasResearchEventBySlug, CHRISTMAS_SEASON_UNDATED_LINE, CHRISTMAS_RESEARCH_CANONICAL, researchPrice, CHRISTMAS_RESEARCH_ALIASES, CHRISTMAS_DB_RESEARCH_IDS, researchEvent } from "./christmasResearch.js";
import { christmasPriceLabel, christmasCopy } from "./christmasCardCopy.js";
import { siteTodayStr } from "./siteTime.js";
import { visitorScheduleNote } from "./visitorScheduleNote.js";

// Research fields -> the column names the page already reads.
const MONTH = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const dayLabel = (d) => MONTH[Number(d.slice(5, 7)) - 1] + " " + Number(d.slice(8, 10)) + ", " + d.slice(0, 4);
// The date line with no dash (owner rule): "Dec 5, 2026" or "Nov 13, 2026 to Jan 4, 2027".
export function christmasDateLine(row) {
  if (!row?.start_date) return null;
  const end = row.end_date && row.end_date !== row.start_date ? row.end_date : null;
  if (!end && row.closing_unannounced) return "Opens " + dayLabel(row.start_date) + ", closing date not announced";
  const range = end ? dayLabel(row.start_date) + " to " + dayLabel(end) : dayLabel(row.start_date);
  return row.select_nights ? "Select nights, " + range : range;
}

// The party ticket does not cover other parks or entry before the posted time.
const PARTY_ADMISSION_NOTES = {
  "jollywood-nights-2026": "Your party ticket allows entry to Hollywood Studios from 5:30 PM. Visits to other theme parks need separate admission.",
  "mvmcp-2026": "Your party ticket allows entry to Magic Kingdom from 4:00 PM. Visits to other theme parks need separate admission.",
};

// The day the facts on this page were last confirmed (owner "FIX IT", 2026-12-24).
// The page printed the research file's date (289 listings say 2026-10-13) even when
// the daily sweep had re-read the organizer that morning: King Fisher's cruise read
// "Last checked 2026-10-13" and was verified on Dec 24. The live row's newer check
// counts only when it confirmed the same dates, start time and price the page
// shows; a live row that disagrees never lends its date to facts it did not check.
export function christmasCheckedAt(page, db) {
  const research = page?.last_checked || null;
  const live = db?.last_verified_at || null;
  if (!research || !live) return research || live;
  if (String(live).slice(0, 10) <= String(research).slice(0, 10)) return research;
  const end = (r) => r.end_date || r.start_date || null;
  if ((page.start_date || null) !== (db.start_date || null) || end(page) !== end(db)) return research;
  if (page.start_time && db.start_time && String(page.start_time).slice(0, 5) !== String(db.start_time).slice(0, 5)) return research;
  const min = db.price_min == null || db.price_min === "" ? null : Number(db.price_min);
  if (page.price_kind === "free" && min > 0) return research;
  if (page.price_kind === "paid" && db.is_free === true) return research;
  if (page.price_kind === "paid" && min > 0) {
    const shown = (String(page.price_note || "").match(/\$\s?\d[\d,]*(?:\.\d+)?/g) || []).map((s) => Number(s.replace(/[$,\s]/g, "")));
    if (shown.length && !shown.includes(min)) return research;
  }
  return live;
}

export function christmasPageRow(row, db = null) {
  if (!row || !row.christmas_research_id) return row;
  // "(amount not read)" and "(Van Wezel page, date field stale)" are research notes too.
  const priceNote = visitorScheduleNote(row.price_note);
  const priceLine = row.christmas_research_id === "fantasy-lights-palm-coast-2026" && row.price_kind === "free"
    ? row.price_note : row.price_kind === "paid" && priceNote && !/unannounced|not stated/i.test(row.price_note)
    ? priceNote.slice(0, 140) : christmasPriceLabel(row);
  return {
    ...row,
    year: row.year || "2026",
    when_label: row.season_undated ? CHRISTMAS_SEASON_UNDATED_LINE : (christmasCopy(row.when_label) || christmasDateLine(row)),
    schedule_note: christmasCopy(row.season_undated ? [CHRISTMAS_SEASON_UNDATED_LINE + ".", row.schedule_note].filter(Boolean).join(" ") : row.schedule_note),
    card_hook: christmasCopy(row.card_hook), editorial_summary: christmasCopy(row.editorial_summary), why_go: christmasCopy(row.why_go),
    venue: christmasCopy(row.venue), insider_tip: christmasCopy(row.insider_tip), parking_tip: christmasCopy(row.parking_tip), pairing: christmasCopy(row.pairing),
    skip_if: christmasCopy(row.skip_if), fun_fact: christmasCopy(row.fun_fact), wayfind_verdict: christmasCopy(row.wayfind_verdict), duration_recommendation: christmasCopy(row.duration_recommendation), crowd_level: christmasCopy(row.crowd_level),
    christmas_price_line: christmasCopy(priceLine),
    christmas_park_admission_note: PARTY_ADMISSION_NOTES[row.christmas_research_id] || null,
    source_url: row.source_url || row.official_event_url || null,
    // The research check can update price or dates without rechecking ticket status.
    ticket_verified_at: row.ticket_verified_at === undefined ? row.last_verified_at || null : row.ticket_verified_at,
    last_verified_at: christmasCheckedAt(row, db) || row.last_verified_at || null,
  };
}

// A wf_events row whose research twin is on the watchlist (2026 not
// confirmed) or excluded: the page stays up (link health) but claims nothing
// the research could not confirm. No date, no time, no Event JSON-LD (the page
// emits it only with a start_date), no "free" the organizer did not state, and
// no punctuation dash in any line it shows. The sitemap leaves it out
// (isChristmasWatchlistTwin). Live fix 2026-10-14 (Fort Myers Beach boat parade).
export const CHRISTMAS_WATCHLIST_PAGE_LINE = "2026 not confirmed yet";
const PAGE_COPY_FIELDS = ["event_name", "short_title", "card_hook", "editorial_summary", "why_go", "venue", "insider_tip", "parking_tip", "pairing", "skip_if", "fun_fact", "wayfind_verdict", "duration_recommendation", "crowd_level", "what_to_bring"];
export function christmasWatchlistPageRow(db, researchId) {
  const research = CHRISTMAS_RESEARCH_CANONICAL.find((row) => row.id === researchId) || null;
  const price = researchPrice(research?.price);
  const copy = Object.fromEntries(PAGE_COPY_FIELDS.filter((k) => typeof db[k] === "string").map((k) => [k, christmasCopy(db[k])]));
  const missing = christmasCopy(research?.missing || "") || "2026 dates not posted on the official page";
  return {
    ...db,
    ...copy,
    christmas_research_id: researchId, christmas_state: research?.state || null, christmas_watchlist: true,
    christmas_rail: null, season_undated: false, closing_unannounced: false,
    start_date: null, end_date: null, start_time: null, end_time: null, occurrence_dates: undefined, select_nights: false,
    year: db.year || "2026",
    when_label: CHRISTMAS_WATCHLIST_PAGE_LINE,
    schedule_note: CHRISTMAS_WATCHLIST_PAGE_LINE + ". " + missing.replace(/\.?$/, "."),
    is_free: price.is_free, price_band: price.kind === "free" ? "free" : null,
    christmas_price_line: christmasCopy(price.label),
    source_url: db.source_url || research?.official_url || db.official_event_url || null,
    ticket_verified_at: db.last_verified_at || null,
    last_verified_at: research?.last_checked || db.last_verified_at || null,
  };
}

// The row the page renders, given the wf_events read: the merged Christmas row
// for a mapped wf_events row, the research listing for a research-only slug
// (when the read was a SUCCESSFUL miss), or the row unchanged. Synchronous, so
// the page keeps its one read and its "404 only after a successful miss" rule
// (scripts/check-curated-events-read.mjs).
const BRADENTON_LIGHTS_ID = "bradenton-holiday-lights-festival-2026";

function bradentonLightsStatusPage() {
  const row = CHRISTMAS_RESEARCH_CANONICAL.find((entry) => entry.id === BRADENTON_LIGHTS_ID && entry.state === "recurring_unconfirmed");
  if (!row) return null;
  const page = researchEvent(row);
  return christmasWatchlistPageRow({
    ...page,
    event_status: "unannounced",
    official_ticket_url: null,
    source_url: row.official_url,
  }, row.id);
}

export function christmasEventPageRow(db, slug) {
  if (db) {
    const merged = mergeChristmasResearch([db]).find((row) => row.event_id === db.event_id) || db;
    if (merged.christmas_excluded) {
      return (merged.christmas_research_id === BRADENTON_LIGHTS_ID && bradentonLightsStatusPage())
        || christmasWatchlistPageRow(db, merged.christmas_research_id);
    }
    return merged.christmas_research_id ? christmasPageRow(merged, db) : merged;
  }
  const research = christmasResearchEventBySlug(slug);
  return research ? christmasPageRow(research) : slug === BRADENTON_LIGHTS_ID ? bradentonLightsStatusPage() : null;
}

// THE ENDED RESEARCH PAGE (SEO engine, 2026-12-12). A finished wf_events row
// drops out of the normal read and gets the ended page (owner, 2026-11-25).
// A listing that exists only in the research data had no such end: its page
// kept saying "Your next good plan" with Event markup marked scheduled for
// days after the night itself (Christmas Lights in The Acres ended Dec 7 and
// still drew 700+ Search Console impressions a week as a live event; 158 such
// pages on Dec 12). The sitemap already drops these rows on their last day
// (christmasResearchSitemapRows); the page now agrees with it. Only the
// research-only path changes: a wf_events row is untouched, a watchlist page
// claims no date, and an undated or open-ended run (no closing date) never
// counts as ended. Facts come from the row; nothing is invented.
const CALLED_OFF_WORDS = new Set(["cancelled", "canceled", "postponed", "rescheduled"]);
// A parade listed beside a cancellation uses the sibling listing's own viewing
// point for its map link. A city-centre fallback is not a destination.
function stillOnWithSiblingMaps(items) {
  if (!Array.isArray(items)) return null;
  return items.map((item) => {
    if (!item || typeof item !== "object" || !item.map_slug) return item;
    const sibling = CHRISTMAS_RESEARCH_CANONICAL.find((entry) => entry.id === item.map_slug);
    const event = sibling ? researchEvent(sibling) : null;
    if (!event || event.approxLocation || event.lat == null || event.lng == null) return item;
    return { ...item, state: item.state || event.state || "FL", lat: item.lat ?? event.lat, lng: item.lng ?? event.lng };
  });
}
// Explicitly cancelled research-only events stay out of browse, while their
// original URL renders the same called-off layout used for the database.
function calledOffResearchPage(slug) {
  const row = CHRISTMAS_RESEARCH_CANONICAL.find((entry) =>
    entry.id === slug && entry.state === "excluded" && entry.cancellation_note);
  if (!row) return null;
  const page = { ...christmasPageRow(researchEvent(row)), event_status: "cancelled",
    cancellation_note: row.cancellation_note, official_ticket_url: null,
    status_until: row.status_until || null };
  if (!Array.isArray(page.still_on)) return page;
  return { ...page, still_on: stillOnWithSiblingMaps(page.still_on) };
}
export function christmasResearchEnded(row, today = siteTodayStr()) {
  if (!row || row.christmas_watchlist || row.season_undated || row.closing_unannounced) return false;
  const end = row.end_date || row.start_date;
  return Boolean(end) && String(end) < String(today);
}

// The event page's read: christmasEventPageRow, except that a research-only
// listing past its last day is a miss, so the page serves the ended page.
export function christmasLiveEventPageRow(db, slug, today = siteTodayStr()) {
  if (calledOffResearchPage(slug)) return null;
  const row = christmasEventPageRow(db, slug);
  if (db || !row) return row;
  return christmasResearchEnded(row, today) ? null : row;
}

// The ended page's row for a research-only listing past its last day, in the
// shape fetchEndedEventBySlug returns (event_status "completed"), or null.
export function christmasEndedResearchPageRow(slug, today = siteTodayStr()) {
  if (!slug) return null;
  const cancelled = calledOffResearchPage(slug);
  if (cancelled) return cancelled;
  const row = christmasEventPageRow(null, slug);
  if (!row || !christmasResearchEnded(row, today)) return null;
  const status = String(row.event_status || "").toLowerCase();
  return { ...row, event_status: CALLED_OFF_WORDS.has(status) ? status : "completed" };
}

// The same, reading wf_events itself. Throws on a failed read exactly like
// fetchCuratedEventBySlug (an outage must not 404 a live event).
export async function christmasAwareEventBySlug(slug, { fetchRow = fetchCuratedEventBySlug } = {}) {
  const canonical = madeiraParadeLookupSlug(slug);
  const row = christmasEventPageRow(await fetchRow(canonical), canonical);
  // Old calendar UIDs and subscriptions use the originally requested slug.
  return row && canonical !== slug ? { ...row, slug } : row;
}

// A research id that was merged into another listing (CHRISTMAS_RESEARCH_ALIASES,
// e.g. the duplicate Breakers decor row folded into breakers-holidays-2026 on
// 2026-11-03) or that the browse publishes under a different events id had its
// own /florida-events/<id> page while it stood alone. Once merged that URL is
// a successful miss, so instead of a 404 the page answers a permanent redirect
// to the listing it became, and only when that listing itself resolves (an
// alias whose target has no page stays an honest 404). Only ever consulted
// after the read MISSED: a slug that still has its own row renders as before.
// Owner, 2026-11-05.
export const CHRISTMAS_BROWSE_EVENT_IDS = Object.freeze({
  // browse research id -> the wf_events id whose page and gallery it uses
  "fernandina-holiday-home-tour-2026": "amelia-island-museum-of-history-holiday-home-tour-2026",
  "ocala-wec-winter-wonderland-2026": "wec-winter-wonderland-2026",
  "cocoa-village-holiday-bazaar-2026": "art-and-craft-holiday-bazaar-2026",
});
// research id -> the wf_events id that claimed it (CHRISTMAS_DB_RESEARCH_IDS,
// read backwards). A claimed research row stops rendering its own page, so its
// old /florida-events/<research id> URL redirects to the event that absorbed it
// (2026-11-12 duplicate sweep). First claim wins; a self claim is no move.
export const CHRISTMAS_CLAIMED_RESEARCH_TARGETS = Object.freeze(Object.entries(CHRISTMAS_DB_RESEARCH_IDS).reduce((out, [dbId, researchId]) => {
  const rid = CHRISTMAS_RESEARCH_ALIASES[researchId] || researchId;
  if (rid && rid !== dbId && !(rid in out)) out[rid] = dbId;
  return out;
}, {}));
export function retiredChristmasEventTarget(slug) {
  const id = String(slug || "");
  const suffixedResearchId = id.endsWith("-christmas") ? id.slice(0, -"-christmas".length) : "";
  // SEO engine 2026-12-15: a SELF claim (the wf_events slug is the research id,
  // CHRISTMAS_DB_RESEARCH_IDS[x] === x) is no move, so CHRISTMAS_CLAIMED_RESEARCH_TARGETS
  // skips it and an indexed "<x>-christmas" twin with no hand written alias
  // (venice-holiday-parade, siesta-key-holiday-parade) fell through to a soft 404.
  // The twin of a self claimed id always folds back to that one page.
  const selfClaimedBase = suffixedResearchId && CHRISTMAS_DB_RESEARCH_IDS[suffixedResearchId] === suffixedResearchId ? suffixedResearchId : null;
  let target = CHRISTMAS_RESEARCH_ALIASES[id] || CHRISTMAS_BROWSE_EVENT_IDS[id] || CHRISTMAS_CLAIMED_RESEARCH_TARGETS[id] || CHRISTMAS_CLAIMED_RESEARCH_TARGETS[suffixedResearchId] || selfClaimedBase || null;
  // A folded research id whose page is a wf_events row resolves here, in this
  // one answer, so the browser is sent to the live listing and not into a 404.
  const live = target && CHRISTMAS_CLAIMED_RESEARCH_TARGETS[target];
  if (live && live !== id) target = live;
  // Never a self redirect and never a hop whose landing is itself a redirect.
  if (!target || target === id || CHRISTMAS_RESEARCH_ALIASES[target] || CHRISTMAS_BROWSE_EVENT_IDS[target] || CHRISTMAS_CLAIMED_RESEARCH_TARGETS[target]) return null;
  return target;
}
