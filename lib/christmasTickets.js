// lib/christmasTickets.js: SERVER ONLY. The featured ticket cards on
// /christmas-in-florida (app/components/ChristmasTickets.js), built from the
// SAME listings the statewide browse reads (christmasBrowseCached().listings),
// so a ticket card is never a second source of truth.
//
// What makes a listing a ticket card:
//   1. it is dated and upcoming or ongoing for `today` (siteTodayStr), and
//   2. it has a real way in: a partner ticket from the registry
//      (lib/eventTicketDeals.js, always our /api/*/go href exactly as the
//      registry builds it, never an affiliate URL built here) or the
//      organizer's own ticket page (eventOrganizerTicketUrl).
//
// Order is merit and data only: Wayfind headliner flag, a real photo, a stated
// price, an event page of our own, then the soonest date. The partner and any
// commission never enter the sort (locked by scripts/test-christmas-tickets.mjs).
// Photos are real or absent: the card's own photo, then free stored Google and
// vaulted venue photos. No stock, no generated art; a card with no photo paints
// the designed tile.
import { SITE_URL } from "./site.js";
import { RESALE_NOTE } from "./resaleNote.js";
import { christmasCopy, christmasPitch } from "./christmasCardCopy.js";
import { christmasEventTicket, CHRISTMAS_TICKET_DEAL_IDS } from "./christmasPool.js";
import { isServableDeal } from "./eventTicketDeals.js";
import { eventOrganizerTicketUrl, ticketsUnavailable } from "./curatedEvents.js";
import { isTicketmasterFamily, ticketmasterGoUrl, feverOutUrl, isFeverImpactLink, unwrapFeverImpactLink } from "./affiliates.js";
import { christmasTicketmasterAction, christmasTicketmasterOption, christmasTicketmasterNextDate, christmasTicketmasterUrl } from "./christmasTicketmaster.js";
import { christmasStubhubOption } from "./christmasStubhub.js";
import { christmasShowPinDate } from "./christmasBrowse.js";
import { siteTodayStr } from "./siteTime.js";
import { wayfindHostsChat } from "../app/components/companionCharacter.js";
import { honestUrgency } from "./honestUrgency.js";
import { secondaryEventTicketAction } from "./secondaryEventTickets.js";
import { eventPhotoCredit } from "./eventImageProvenance.js";
import { readStoredGooglePhoto } from "./googlePhotoStore.js";
import { readVaultedPlacePhotos, dedupeVaultEntries } from "./halloweenHauntPhotos.js";
import { CHRISTMAS_MAX_PHOTOS, christmasCardRail, christmasPlaceFor, readChristmasEventPhotos } from "./christmasPlacePhotos.js";
import { CHRISTMAS_INTENT_IMAGE_HOLDS } from "./fallEventImage.js";
import { reviewedVenuePhoto } from "./christmasVenuePhotoReviews.js";
import { supabaseLive } from "./supabase.js";
import { placePhotoServable, uncreditedPlacePhotoId, withoutUnservablePlacePhotos } from "./placePhotoServable.js";
import { christmasBackfillVenuePhotoSrc } from "./googlePhotoBackfill.js";
import { eventPlaceholder } from "./eventPlaceholder.js";
import { reminderFactsFor } from "./eventReminderFacts.js";
import { withRights, withCardRights } from "./photoRights.js";

export const CHRISTMAS_TICKETS_SURFACE = "christmas_tickets";
export const CHRISTMAS_TICKETS_MAX = 24;
export const CHRISTMAS_TICKETS_BUCKET_CAP = 5;
// Untagged cards keep the venue rail at 6. Tagged holiday photos use CHRISTMAS_MAX_PHOTOS.
export const CHRISTMAS_TICKETS_MAX_PHOTOS = 6;
// SEO engine 2026-11-23: the page is the top free Google landing page (about
// 640 visits a week); the headline now says "Christmas in Florida 2026", the
// words people search (1,300 a month) and the same words as the page title.
export const CHRISTMAS_TICKETS_TITLE = "Christmas in Florida 2026: Events, Lights and Things to Do";

export const CHRISTMAS_TICKET_FILTERS = Object.freeze([
  Object.freeze({ id: "all", label: "All" }),
  Object.freeze({ id: "lights", label: "Light shows" }),
  Object.freeze({ id: "parks", label: "Theme parks" }),
  Object.freeze({ id: "parades", label: "Parades and boats" }),
  Object.freeze({ id: "shows", label: "Shows and ballet" }),
  Object.freeze({ id: "family", label: "Family friendly" }),
  Object.freeze({ id: "free", label: "Free" }),
]);

const TICKET_MONTHS = ["", "Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const TICKET_WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const DATE_RX = /^\d{4}-\d{2}-\d{2}$/;

// No punctuation dash in anything a reader sees (owner rule). A hyphen inside
// a word stays a spelling.
export function plain(text) {
  if (text === null || text === undefined) return "";
  return christmasCopy(String(text))
    .replace(/\s+,/g, ",")
    .replace(/[–—]/g, " to ")
    .replace(/\s-\s/g, ", ")
    .replace(/\s{2,}/g, " ")
    .trim();
}

const parts = (d) => d.split("-").map(Number);
const mdOf = (d, todayYear) => {
  const [y, m, day] = parts(d);
  return TICKET_MONTHS[m] + " " + day + (todayYear && y !== todayYear ? ", " + y : "");
};
const dowOf = (d) => { const [y, m, day] = parts(d); return TICKET_WEEKDAYS[new Date(Date.UTC(y, m - 1, day)).getUTCDay()]; };

function clockOf(t) {
  const m = /^(\d{1,2}):(\d{2})/.exec(String(t || ""));
  if (!m) return "";
  const h = Number(m[1]);
  const min = m[2] === "00" ? "" : ":" + m[2];
  return (h % 12 || 12) + min + " " + (h >= 12 ? "PM" : "AM");
}

// "Nov 20 to Jan 3 · Select nights · 6 PM to 10 PM". Honest about the three
// shapes the data has: started (Now through), future (range or one day), and a
// run whose closing date is not announced.
export function ticketDatesText(card, today) {
  const todayYear = parts(today)[0];
  const start = DATE_RX.test(card.start_date || "") ? card.start_date : "";
  const end = DATE_RX.test(card.end_date || "") ? card.end_date : "";
  let range = "";
  if (start && start > today) {
    range = end && end !== start ? mdOf(start, todayYear) + " to " + mdOf(end, todayYear) : dowOf(start) + ", " + mdOf(start, todayYear);
  } else if (end) {
    range = "Now through " + mdOf(end, todayYear);
  } else if (start) {
    range = "Now, closing date not announced";
  }
  const nights = Array.isArray(card.occurrence_dates) ? card.occurrence_dates.filter((d) => d >= today) : [];
  const label = plain(card.schedule && card.schedule.label ? card.schedule.label : "");
  const lead = label.split(" to ")[0].split("·")[0].trim();
  const sched = /^(select nights|select dates|daily|weekends|nightly)$/i.test(lead) ? lead : "";
  const hours = card.start_time ? (clockOf(card.start_time) + (card.end_time ? " to " + clockOf(card.end_time) : "")) : "";
  const next = card.select_nights && nights.length && !(start && start > today && nights[0] === start) ? "next " + mdOf(nights[0], todayYear) : "";
  const program = card.show_program_schedule && card.schedule_note;
  return plain([range, sched, next, program || hours].filter(Boolean).join(" · "));
}

// Lowest stated admission figure, or null. Conservative on purpose: a note
// that says the price is unannounced, comes from a resale or third party
// listing, or is a past estimate yields no number, and add-on fees (booking,
// parking, ride wristbands) never become the "from" price.
const NO_PRICE_RX = /resale|third party|third-party|unannounced|not announced|not stated|not read|estimate|last year|prior|coming soon|not yet/i;
const ADDON_AFTER_RX = /^\s*(?:booking|service|parking|fee|ride|wristband|tax|processing)/i;
export function ticketPrice(card) {
  // 2026-11-19: a row the organizer marks sold out says so instead of a price.
  if (/^sold[\s_-]?out$/i.test(String(card.ticket_status || "")) || card.event_status === "sold_out") return { kind: "note", text: "Sold out", soldOut: true };
  if (card.price_kind === "free" || card.is_free === true) {
    const label = plain(card.price_label);
    return { kind: "free", text: /^free$/i.test(label) || !label ? "Free" : label };
  }
  const note = String(card.price_note || "");
  // A member child's rate is not a useful unqualified starting price.
  if (card.admission_summary && card.admission_tiers?.length) {
    return { kind: "note", text: card.admission_summary, tiered: true };
  }
  // Daytona's weekday-only minimum is not a price for a Saturday visit.
  // Keep the any-day fare and vehicle unit together in this listing's badge.
  if ([card.id, card.event_id, card.christmas_research_id].includes("magic-of-lights-daytona-2026")) {
    const anyDay = /(?:^|;\s*)\$(\d+\.\d{2}) online or \$\d+(?:\.\d{2})? at the gate for any day\b/i.exec(note);
    if (anyDay && !NO_PRICE_RX.test(note) && /one standard vehicle\b/i.test(note)) {
      return { kind: "from", amount: Number(anyDay[1]), text: "$" + anyDay[1], unit: "per vehicle (any day)" };
    }
    return { kind: "note", text: "See price on the ticket page" };
  }
  if (note && !NO_PRICE_RX.test(note)) {
    const head = note.split(/\bplus\b|\+/i)[0];
    const figures = [];
    for (const m of head.matchAll(/\$\s?(\d{1,4}(?:,\d{3})*(?:\.\d{1,2})?)(?![\d,])/g)) {
      if (ADDON_AFTER_RX.test(head.slice(m.index + m[0].length))) continue;
      const value = Number(m[1].replace(/,/g, ""));
      if (value > 0) figures.push({ value, text: "$" + m[1].replace(/\.00$/, "") });
    }
    if (figures.length) {
      figures.sort((a, b) => a.value - b.value);
      const unit = /\bper ((?:passenger )?(?:vehicle|car|person|row|ticket|guest|adult|couple))/i.exec(head);
      return { kind: "from", amount: figures[0].value, text: figures[0].text, unit: unit ? "per " + unit[1].toLowerCase() : "" };
    }
  }
  if (card.price_kind === "paid" || card.is_free === false) return { kind: "note", text: "See price on the ticket page" };
  return { kind: "note", text: "Price not announced" };
}

// https://www.undercovertourist.com/orlando/disney-jollywood-nights-ticket/
// Availability for offer 39, checked December 3, 2026. Unmarked dates are
// left to the seller, since inventory can change.
const JOLLYWOOD_UT_SOLD_OUT_NIGHTS = new Set([
  "2026-12-05", "2026-12-07", "2026-12-12", "2026-12-19", "2026-12-21", "2026-12-23",
]);
// This is the next *performance* even though this seller has no tickets for it.
function jollywoodSellerNotice(card, today) {
  if (card.id !== "jollywood-nights-2026" || !today || !Array.isArray(card.occurrence_dates)) return null;
  const nextNight = card.occurrence_dates.find((date) => date >= today);
  if (!JOLLYWOOD_UT_SOLD_OUT_NIGHTS.has(nextNight)) return null;
  return "December " + Number(nextNight.slice(8)) + " is sold out at Undercover Tourist.";
}

// Detail pages share the seller/date notice; an official schedule link does
// not imply Disney has inventory and is not counted as an outbound ticket click.
export function jollywoodDetailSellerDecision(event, action, today) {
  if (action?.kind !== "affiliate" || action.cta?.provider !== "undercover_tourist"
      || Number(action.cta?.offer_id) !== 39 || action.cta?.product !== "event-ticket") return null;
  const id = event?.christmas_research_id || event?.event_id;
  if (id !== "jollywood-nights-2026" && event?.slug !== "disney-jollywood-nights-2026") return null;
  const text = jollywoodSellerNotice({ id: "jollywood-nights-2026", occurrence_dates: event.occurrence_dates }, today);
  if (!text) return null;
  return {
    text,
    action: {
      kind: "official_info",
      href: "https://disneyworld.disney.go.com/events-tours/hollywood-studios/jollywood-nights/",
      label: "Check Disney’s official dates ↗",
      rel: "nofollow noopener",
    },
  };
}

function displayedTicketPrice(card, today) {
  const price = ticketPrice(card);
  // Disney confirms all 2026 party dates. Use the current ticket status as
  // the authority so this label cannot keep a reopened listing off sale.
  // https://disneyworld.disney.go.com/events-tours/magic-kingdom/mickeys-very-merry-christmas-party/
  if (card.id === "mvmcp-2026" && price.soldOut) return { ...price, text: "All 2026 party dates are sold out.", availabilityNotice: true };
  const notice = jollywoodSellerNotice(card, today);
  if (!notice || price.soldOut) return price;
  return { kind: "note", text: notice, availabilityNotice: true };
}

const CHIP_BY_RAIL = Object.freeze({
  lights: "Light show", "theme-parks": "Theme park", parades: "Parade", "boat-parades": "Boat parade",
  "shows-outings": "Show", parties: "Party", "towns-markets": "Market", "popup-bars": "Pop up bar", "seasonal-food": "Dining",
});
// The rail names the kind; categories only refine the two catch all rails
// (secondary categories such as "santa" are tagged on almost everything).
const REFINE = {
  "shows-outings": [["ballet", "Ballet"], ["theater", "Theater"], ["historic-home", "Home tour"], ["train", "Train"], ["cruise", "Cruise"], ["snow-ice", "Snow and ice"]],
  lights: [["drive-thru", "Drive thru lights"], ["gardens", "Garden lights"]],
};
function chipOf(card) {
  const cats = card.browse_categories || [];
  const hit = (REFINE[card.christmasRail] || []).find(([id]) => cats.includes(id));
  const base = hit ? hit[1] : CHIP_BY_RAIL[card.christmasRail] || "Christmas";
  return card.audience === "adults-only" ? base + ", adults only" : base;
}
const LIGHT_CATS = ["lights", "neighborhood-lights", "drive-thru", "gardens"];
const SHOW_CATS = ["concert", "ballet", "theater"];

function bucketOf(card) {
  if (card.christmasRail === "theme-parks") return "parks";
  if (card.christmasRail === "lights" || (card.browse_categories || []).some((c) => LIGHT_CATS.includes(c))) return "lights";
  if (card.christmasRail === "parades" || card.christmasRail === "boat-parades") return "parades";
  if (card.christmasRail === "shows-outings" || (card.browse_categories || []).some((c) => SHOW_CATS.includes(c))) return "shows";
  return card.christmasRail || "other";
}

export function ticketFilterIds(card) {
  const ids = new Set();
  const bucket = bucketOf(card);
  if (bucket === "lights") ids.add("lights");
  if (bucket === "parks") ids.add("parks");
  if (bucket === "parades") ids.add("parades");
  if (bucket === "shows") ids.add("shows");
  if (card.audience === "family") ids.add("family");
  if (card.price_kind === "free" || card.is_free === true) ids.add("free");
  return [...ids];
}

function stillOn(card, today) {
  if (card.season_undated === true) return false;
  const start = card.start_date;
  if (!DATE_RX.test(start || "")) return false;
  const nights = Array.isArray(card.occurrence_dates) ? card.occurrence_dates : [];
  if (nights.length) return nights.some((d) => d >= today);
  const end = DATE_RX.test(card.end_date || "") ? card.end_date : (card.closing_unannounced ? "9999-12-31" : start);
  return end >= today;
}

const hasRealPhoto = (card) => !!card.image && !/\/cards-v8\//.test(card.image);

// The way in. Partner ticket first (the registry owns the href and label
// inputs), else the organizer's own ticket page. null means not a ticket card.
export function ticketAction(card, dealsById = new Map(), today = siteTodayStr()) {
  const action = baseTicketAction(card, dealsById, today);
  if (!action) return action;
  const options = showTicketOptions(card, action, today);
  return options.length ? { ...action, options } : action;
}

// Extra ticket choices for a show pinned within a week of its next night: the
// exact Ticketmaster match and a reviewed StubHub page (only while StubHub is
// live). Never the provider the main button already names, never a guess.
// A research listing folded into a wf_events page (December 25, 2026 sweep)
// keeps the Ticketmaster night matched under its research id: the kept card
// carries that id as christmas_research_id (the Sarasota Nutcracker lost its
// partner button to the official page without this).
function ticketmasterCard(card, today) {
  const id = card && (card.id || card.event_id);
  const rid = card && card.christmas_research_id;
  if (!rid || rid === id || (id && christmasTicketmasterUrl(id, today)) || !christmasTicketmasterUrl(rid, today)) return card;
  return { ...card, id: rid };
}

export function showTicketOptions(card, action, today) {
  const pinned = christmasShowPinDate(card, today);
  if (!action || !pinned) return [];
  // A Ticketmaster option must open the same night the card shows (2026-11-13
  // review: a run with no listed nights must never point at a different night).
  const tmc = ticketmasterCard(card, today);
  const tmDate = christmasTicketmasterNextDate(tmc && (tmc.id || tmc.event_id), today);
  const out = [];
  for (const o of [christmasTicketmasterOption(tmc, today, CHRISTMAS_TICKETS_SURFACE), christmasStubhubOption(card, today, CHRISTMAS_TICKETS_SURFACE)]) {
    if (o && o.provider === "ticketmaster" && tmDate !== pinned) continue;
    if (o && o.provider !== action.provider && /^\/api\/[a-z0-9/_-]+\/go\?/i.test(o.href)) out.push(o);
  }
  return out;
}

function baseTicketAction(card, dealsById, today) {
  if (!card || card.is_free === true || ticketsUnavailable(card)) return null;
  const partner = christmasEventTicket(card.id, dealsById);
  if (partner && typeof partner.href === "string" && /^\/api\/[a-z0-9/_-]+\/go\?/i.test(partner.href)) {
    // CRO 2026-11-23 (owner): action-first buy button copy; partner company stays
    // clearly disclosed right below in `via` so visitors recognize the CTA as a buy action.
    const dateSpecificInventory = card.id === "jollywood-nights-2026" && partner.provider === "undercover_tourist"
      && partner.offer_id === 39 && partner.product === "event-ticket";
    const label = dateSpecificInventory && jollywoodSellerNotice(card, today)
      ? "Check other dates" : partner.product === "park-admission" ? "Get Park Tickets" : "Get Tickets";
    const via = (partner.product === "park-admission" ? "Admission tickets at " : "Event tickets at ") + partner.via;
    return { kind: "affiliate", href: partner.href, label, via, provider: partner.provider, product: partner.product,
      ...(dateSpecificInventory ? { dateSpecificInventory: true } : {}) };
  }
  // Owner 2026-11-10: a show also sold on Ticketmaster (exact production,
  // venue and date, lib/christmasTicketmaster.js) gets the Ticketmaster button.
  const tm = christmasTicketmasterAction(ticketmasterCard(card, today), today, CHRISTMAS_TICKETS_SURFACE);
  if (tm) {
    // A show with a reviewed TicketSmarter night keeps its official button and
    // that resale choice (secondaryTicketPrimaryMatches pairs them); every other
    // matched show gets Ticketmaster.
    const official = organizerTicketAction(card);
    if (official && secondaryEventTicketAction(card, { today, primaryAction: official })) return official;
    return tm;
  }
  return organizerTicketAction(card);
}

function organizerTicketAction(card) {
  const organizer = eventOrganizerTicketUrl(card);
  if (organizer && /^https:\/\//.test(organizer)) {
    if (isTicketmasterFamily(organizer)) {
      const href = ticketmasterGoUrl(organizer, { surface: CHRISTMAS_TICKETS_SURFACE, contentId: card.id, offerId: card.id });
      if (!href) return null;
      return { kind: "affiliate", href, label: "Get Tickets", via: "Tickets at Ticketmaster or Live Nation", provider: "ticketmaster", product: "event-ticket" };
    }
    let host = "";
    try { host = new URL(unwrapFeverImpactLink(organizer)).hostname.replace(/^www\./, ""); } catch { host = ""; }
    if (!host) return null;
    // A Fever ticket page leaves through Fever's Impact link (eventOrganizerTicketUrl,
    // owner 2026-12-18); host stays the real seller, feverup.com.
    const href = isFeverImpactLink(organizer) ? feverOutUrl(unwrapFeverImpactLink(organizer), CHRISTMAS_TICKETS_SURFACE) : organizer;
    return { kind: "organizer", href, label: "Official Tickets", via: "Official organizer tickets", provider: "organizer", host };
  }
  return null;
}

function primaryPhoto(card) {
  if (!hasRealPhoto(card)) return null;
  const credit = eventPhotoCredit(card, card.image);
  const venue = plain(card.venue || card.title || card.name);
  return withRights({
    src: card.image,
    alt: plain("Photo of " + venue),
    credit: credit ? (credit.label === "Google Maps" ? "Photo from Google Maps" : plain(credit.label)) : "",
    creditHref: credit && credit.href && /^https:\/\//.test(credit.href) ? credit.href : null,
    source: card.photoAttr ? "licensed" : "venue",
  });
}

// Merit sort key. Never reads the partner, the ticket or any price a partner
// sets: only editorial and data quality signals.
function merit(card) {
  const price = ticketPrice(card);
  return (card.exceptional ? 4 : 0) + (hasRealPhoto(card) ? 2 : 0) + (price.kind === "from" || price.tiered ? 1 : 0) + (card.detailHref ? 1 : 0);
}
const firstDay = (card, today) => {
  const nights = (card.occurrence_dates || []).filter((d) => d >= today);
  if (nights.length) return nights[0];
  return card.start_date > today ? card.start_date : today;
};
function byMerit(today) {
  return (a, b) => (b.merit - a.merit)
    || firstDay(a.card, today).localeCompare(firstDay(b.card, today))
    || String(a.card.title).localeCompare(String(b.card.title));
}

export function christmasTicketsModel(listings, today, { dealsById = new Map(), max = CHRISTMAS_TICKETS_MAX } = {}) {
  const candidates = [];
  for (const card of Array.isArray(listings) ? listings : []) {
    if (!card || card.kind === "place" || !card.id || !stillOn(card, today)) continue;
    const cta = ticketAction(card, dealsById, today);
    if (!cta) continue;
    candidates.push({ card, cta, merit: merit(card), bucket: bucketOf(card) });
  }
  candidates.sort(byMerit(today));
  const used = new Map();
  const picked = [];
  for (const c of candidates) {
    if (picked.length >= max) break;
    const n = used.get(c.bucket) || 0;
    if (n >= CHRISTMAS_TICKETS_BUCKET_CAP) continue;
    used.set(c.bucket, n + 1);
    picked.push(c);
  }
  picked.sort(byMerit(today));
  const rows = picked.map(({ card, cta }) => {
    const photo = primaryPhoto(card);
    const price = displayedTicketPrice(card, today);
    const filters = ticketFilterIds(card);
    return {
      id: card.id,
      slug: card.slug || null,
      placeId: card.place_id || null,
      name: plain(card.title || card.name),
      chip: chipOf(card),
      pitch: christmasPitch(card),
      city: plain(card.city),
      venue: plain(card.venue),
      when: ticketDatesText(card, today),
      // lib/honestUrgency.js: only from a confirmed last date; null otherwise.
      urgency: price.soldOut ? null : honestUrgency(card, today),
      startDate: card.start_date,
      endDate: card.end_date || null,
      price,
      priceNote: price.kind === "from" ? plain(card.price_note).slice(0, 160) : "",
      filters,
      photos: photo ? [photo] : [],
      placeholder: { icon: (card.placeholder && card.placeholder.icon) || "✨", label: plain((card.placeholder && card.placeholder.label) || chipOf(card)) },
      cta,
      options: (cta && cta.options) || [],
      secondaryCta: secondaryEventTicketAction(card, { surface: CHRISTMAS_TICKETS_SURFACE, today, primaryAction: cta }),
      eventHref: card.detailHref || null,
      ...reminderFields(card, cta, today),
    };
  });
  const present = new Set(rows.flatMap((r) => r.filters));
  const filters = CHRISTMAS_TICKET_FILTERS.filter((f) => f.id === "all" || (present.has(f.id) && rows.filter((r) => r.filters.includes(f.id)).length < rows.length));
  return {
    today,
    chrome: {
      title: CHRISTMAS_TICKETS_TITLE,
      lede: "Christmas events in Florida, all in one place: light shows, parades, Nutcracker ballets, theme park nights and local traditions. Online ticket picks near you come first.",
      honest: "Dates and prices come from the organizer. Unannounced details are clearly marked.",
      // Google Ads event ticket policy (aggregator that links resellers). Where
      // it shows is lib/resaleNote.js: footnote for everyone, top for ad visits.
      resale: RESALE_NOTE,
      ask: wayfindHostsChat(today) ? "Ask Wayfind" : "Ask Santa",
      eventPage: "Full event page",
      allHeading: "Every Christmas event in Florida",
    },
    filters,
    rows,
    hasAffiliate: rows.some((r) => r.cta.kind === "affiliate"),
  };
}

// Remind me on the one card (owner 2026-11-01): the facts come from the full
// listing on the server (lib/eventReminderFacts.js, the same module the rails
// and the event page use), so the card and the .ics agree. null for an
// undated season, a watchlist twin, a past or called off event, or a card with
// no /florida-events page. The Google Calendar link only ever carries our own
// /go route, never an organizer URL.
function reminderFields(card, cta, today) {
  let remind = null;
  try { remind = reminderFactsFor(card, { href: card.detailHref || null, today }); } catch { remind = null; }
  return { remind, remindTicketHref: cta && cta.kind === "affiliate" ? cta.href : null };
}

// ── The same ticket card for the statewide browse (owner 2026-11-01) ─────────
// One card look on the whole page: every browse event carries the SAME fields a
// top grid row has (chip, dates text, honest price, and the ticket way in) so
// ChristmasBrowse can hand it to the one TicketCard. Built here, on the
// server, from the full listing, because the organizer ticket URL, the price
// note and the partner registry never leave the server. The way in is exactly
// ticketAction (one of our go routes or the organizer page); a listing
// with no ticket gets cta null and the card falls back to its event page.
export function browseTicketFields(card, today, dealsById = new Map()) {
  const when = ticketDatesText(card, today)
    || (card.season_undated === true ? "2026 season confirmed, dates not announced yet" : plain(card.when));
  const cta = ticketAction(card, dealsById, today);
  return {
    chip: chipOf(card),
    when,
    price: displayedTicketPrice(card, today),
    cta,
    options: (cta && cta.options) || [],
    secondaryCta: secondaryEventTicketAction(card, { surface: CHRISTMAS_TICKETS_SURFACE, today, primaryAction: cta }),
    ...reminderFields(card, cta, today),
  };
}

// page: the object christmasBrowsePage returns. Returns a copy whose event
// cards carry `ticketRow` (places are mapped by the client, they have no
// ticket). Never mutates the cached page.
export function attachBrowseTickets(page, listings, today, dealsById = new Map()) {
  const byId = new Map((Array.isArray(listings) ? listings : []).map((c) => [c.id, c]));
  return {
    ...page,
    cards: (page.cards || []).map((card) => {
      const full = byId.get(card.id);
      if (!full || full.kind === "place") return card;
      // A Viator light tour carries its own server built ticket fields
      // (lib/christmasTours.js): chip, when, price, the /api/commerce/go button
      // and its Viator photo.
      if (full.kind === "tour") {
        const t = full.tourRow;
        return t ? { ...card, ticketRow: { chip: t.chip, when: t.when, price: t.price, cta: t.cta, photos: t.photos } } : card;
      }
      return { ...card, ticketRow: browseTicketFields(full, today, dealsById) };
    }),
  };
}

// The ticketed cards keep their photo galleries in the one list: the same
// readers the featured strip used (tagged Christmas photos, static galleries,
// free stored Google and vault photos) run for the page's ticketed events and
// the result rides on ticketRow.photos. A failed read leaves the card's own
// single photo, never an empty slot.
export async function withBrowseTicketPhotos(page, listings, today, dealsById = new Map(), deps = {}) {
  try {
    const byId = new Map((Array.isArray(listings) ? listings : []).map((c) => [c.id, c]));
    const events = (page.cards || []).filter((c) => c && c.kind !== "place" && c.kind !== "tour" && byId.get(c.id));
    if (!events.length) return { ...page, cards: (await Promise.all((page.cards || []).map(async (card) => withReviewedVenuePhoto(await withPlaceStoredPhotos(await dropUnservableCardPhotos(card, deps), deps), deps)))).map(withCardRights) };
    const ticketed = events.filter((c) => c.ticketRow && c.ticketRow.cta).map((c) => byId.get(c.id));
    const model = ticketed.length
      ? await withChristmasTicketPhotos(christmasTicketsModel(ticketed, today, { dealsById, max: ticketed.length + 1 }), deps)
      : { rows: [] };
    const photosById = new Map(model.rows.map((row) => [row.id, row.photos]));
    const readTagged = deps.readTagged || readChristmasEventPhotos;
    await Promise.all(events.filter((c) => !(photosById.get(c.id) && photosById.get(c.id).length > 1) && !(Array.isArray(c.photos) && c.photos.length > 1)).map(async (card) => {
      const full = byId.get(card.id);
      let photos = [];
      try {
        photos = christmasCardRail(await readTagged(full.id, full.place_id, { ...(deps.storeDeps || {}), label: full.venue || full.name || full.title, slug: full.slug })) || [];
      } catch { photos = []; }
      if (photos.length > 0) photosById.set(card.id, photos);
    }));
    const built = {
      ...page,
      cards: page.cards.map((card) => {
        const photos = photosById.get(card.id);
        if (!photos || !photos.length) return card;
        const cover = photos[0];
        const next = { ...card, photos };
        if (cover && cover.src && String(card.image || "").includes("legoland-christmas-bricktacular")) {
          next.image = cover.src;
          next.imageIsVenue = false;
          if (cover.credit) next.photoAttr = cover.credit.replace(/^Photo by /i, "");
          if (cover.creditHref) next.photoAttrHref = cover.creditHref;
        }
        if (card.ticketRow) next.ticketRow = { ...card.ticketRow, photos };
        return next;
      }),
    };
    return { ...built, cards: (await Promise.all(built.cards.map(async (card) => withReviewedVenuePhoto(await withPlaceStoredPhotos(await dropUnservableCardPhotos(card, deps), deps), deps)))).map(withCardRights) };
  } catch {
    return page;
  }
}

// ── Free stored photos (no Google call, no ledger grant) ─────────────────────
const VAULT_URL_RX = /^(?:https:\/\/[a-z0-9-]+\.supabase\.co\/storage\/v1\/object\/public\/place-photos|https:\/\/www\.gowayfind\.com\/place-photos\/batch-\d{4}-\d{2}[a-z]?)\/[A-Za-z0-9_-]+\/[A-Za-z0-9._-]+$/;
// Photos tied to another season, or not a picture of the place itself.
const SKIP_REF_RX = /halloween|haunt|spooky|scare|\b(?:menu|logo|map|selfie|selfies)\b/i;

export function christmasVaultPhoto(row, entry) {
  if (!entry || typeof entry !== "object" || entry.haunt_key) return null;
  const ref = String(entry.source_ref || entry.original_url || entry.image_url || "").replace(/[_.-]+/g, " ");
  if (SKIP_REF_RX.test(ref)) return null;
  const src = String(entry.url || entry.vault_url || "").trim();
  if (!VAULT_URL_RX.test(src)) return null;
  const raw = plain(entry.attribution_text || entry.credit || "");
  if (!raw) return null;
  return withRights({
    src,
    width: Number.isFinite(entry.width) && entry.width > 0 ? entry.width : 1280,
    height: Number.isFinite(entry.height) && entry.height > 0 ? entry.height : 853,
    alt: plain("Photo of " + (row.venue || row.name)),
    credit: /^photo\b/i.test(raw) ? raw : "Photo by " + raw,
    creditHref: /^https:\/\//.test(String(entry.attribution_url || "")) ? entry.attribution_url : null,
    source: "vault",
    ...(entry.license ? { license: entry.license } : {}),
  });
}

export function christmasGooglePhoto(row, stored) {
  if (!stored || stored.source !== "google" || !/^\/api\/photo\/stored\/[A-Za-z0-9_-]+\?v=[a-f0-9]{64}$/.test(stored.src || "")) return null;
  const c = stored.credit || {};
  const authors = Array.isArray(c.authors) ? c.authors : [];
  const author = plain((authors[0] && (authors[0].name || authors[0].displayName)) || c.name || "");
  if (!author) return null;
  const href = (authors[0] && authors[0].uri) || c.uri || c.mapsUri || null;
  return withRights({
    src: stored.src, width: stored.width, height: stored.height,
    alt: plain("Photo of " + (row.venue || row.name) + " from Google Maps"),
    credit: "Photo by " + author + " on Google Maps",
    creditHref: href && /^https:\/\//.test(href) ? href : null,
    source: "google",
  });
}


// A card photo that is an uncredited /api/photo?place= URL is only as good as
// what that route can serve for free. When it provably cannot (no owned inventory
// photo, no free permanent photo), drop it BEFORE it is rendered: the card then
// paints its designed tile and the browser never requests a URL known to 404.
//
// A page render passes no photo readers, so the check uses the build's Supabase
// when a service key is present. A guard that injects its own readers is proving
// composition, and its fixture place ids are not in inventory. Vercel prebuild
// has the service key and GitHub CI does not, so asking the store from that
// guard drops the fixture photo and fails an assertion that is not about that
// place. An explicit deps.servable still wins, which is how the dedicated
// unservable guard keeps proving a real miss is removed.
function servableDeps(deps) {
  if (deps && deps.servable) return deps.servable;
  if (deps && (typeof deps.readGoogle === "function" || typeof deps.readTagged === "function" || typeof deps.readVault === "function")) {
    return { noMemo: true, resolve: async () => ({ type: "redirect", location: "hermetic-keep" }), findFree: async () => null };
  }
  return {};
}

async function dropUnservableRowPhotos(row, deps = {}) {
  try {
    if (!row || !Array.isArray(row.photos) || !row.photos.some((p) => uncreditedPlacePhotoId(p && p.src))) return row;
    const photos = await withoutUnservablePlacePhotos(row.photos, servableDeps(deps));
    return photos.length === row.photos.length ? row : { ...row, photos };
  } catch {
    return row;
  }
}

// Same rule for a browse card: image, photo list and ticket photo list.
export async function dropUnservableCardPhotos(card, deps = {}) {
  try {
    if (!card) return card;
    const sd = servableDeps(deps);
    let next = card;
    const imageId = uncreditedPlacePhotoId(card.image);
    // Only the generated place-based cover can use backfill. A legacy
    // wfplacediscovery ref still needs a servable photo or a designed tile.
    const backfillKeep = imageId && card.image === christmasBackfillVenuePhotoSrc(imageId, deps.backfillEnv);
    if (imageId && !backfillKeep && !(await placePhotoServable(imageId, sd))) {
      next = { ...next, image: null, imageIsVenue: false, photoAttr: null, photoAttrHref: null,
        placeholder: next.placeholder || eventPlaceholder("community", { name: card.name, title: card.title, tags: card.tags, christmasRail: card.christmasRail }) };
    }
    if (Array.isArray(card.photos) && card.photos.some((p) => uncreditedPlacePhotoId(p && p.src))) {
      next = { ...next, photos: await withoutUnservablePlacePhotos(card.photos, sd) };
    }
    if (card.ticketRow && Array.isArray(card.ticketRow.photos) && card.ticketRow.photos.some((p) => uncreditedPlacePhotoId(p && p.src))) {
      next = { ...next, ticketRow: { ...card.ticketRow, photos: await withoutUnservablePlacePhotos(card.ticketRow.photos, sd) } };
    }
    return next;
  } catch {
    return card;
  }
}

const PHOTO_MEMO = new Map();
const PHOTO_TTL_MS = 10 * 60 * 1000;

// The venue's free stored photos: its stored Google photo (already paid for,
// credited, served from our own storage) and its vaulted photos. No Google
// call, no ledger grant. Memoized per place for ten minutes.
async function storedVenuePhotos(row, placeId, deps = {}, now = Date.now()) {
  if (!placeId) return [];
  const memo = deps.noMemo ? null : PHOTO_MEMO.get(placeId);
  if (memo && now - memo.at < PHOTO_TTL_MS) return memo.value;
  const readGoogle = deps.readGoogle || readStoredGooglePhoto;
  const readVault = deps.readVault || readVaultedPlacePhotos;
  let google = [], vault = [];
  try { google = [christmasGooglePhoto(row, await readGoogle(placeId, deps.storeDeps))].filter(Boolean); } catch { google = []; }
  try { vault = dedupeVaultEntries((await readVault(placeId, deps.storeDeps)) || []).map((v) => christmasVaultPhoto(row, v)).filter(Boolean); } catch { vault = []; }
  const value = [...google, ...vault];
  if (!deps.noMemo) PHOTO_MEMO.set(placeId, { at: now, value });
  return value;
}

// A browse PLACE card (a decorated bar, a hotel's holiday program) whose only
// photo was an /api/photo?place= URL the route cannot serve for free used to
// lose it and paint "Photo unavailable", even when that venue already had a
// stored, credited photo on file (live 2026-11-12: 14 of 15 such cards).
// The place card IS about the venue, so its own venue photo is the honest
// picture; event cards keep the stricter holiday intent rule above.
export async function withPlaceStoredPhotos(card, deps = {}) {
  try {
    if (!card || card.kind !== "place") return card;
    const hasPhoto = !!card.image || (Array.isArray(card.photos) && card.photos.some((p) => p && p.src));
    if (hasPhoto) return card;
    const photos = await storedVenuePhotos(card, card.place_id || card.id, deps, deps.now || Date.now());
    return photos.length ? { ...card, photos: photos.slice(0, CHRISTMAS_TICKETS_MAX_PHOTOS) } : card;
  } catch {
    return card;
  }
}

// A Christmas EVENT card with no photo at all may open on its venue's stored
// photo, but only the exact version a person reviewed and accepted in
// lib/christmasVenuePhotoReviews.js (no picture beats a wrong picture).
// Held events never borrow one. Cards that already show anything are untouched.
export async function withReviewedVenuePhoto(card, deps = {}) {
  try {
    if (!card || card.kind === "place" || card.kind === "tour") return card;
    if (CHRISTMAS_INTENT_IMAGE_HOLDS.has(card.id) || CHRISTMAS_INTENT_IMAGE_HOLDS.has(card.event_id)) return card;
    const has = (list) => Array.isArray(list) && list.some((p) => p && p.src);
    if (card.image || has(card.photos) || has(card.ticketRow && card.ticketRow.photos)) return card;
    const placeId = card.place_id || card.placeId;
    if (!placeId) return card;
    const photos = (await storedVenuePhotos(card, placeId, deps, deps.now || Date.now())).filter((p) => p.source === "google" && reviewedVenuePhoto(placeId, p.src));
    if (!photos.length) return card;
    const next = { ...card, photos: photos.slice(0, 1) };
    if (card.ticketRow) next.ticketRow = { ...card.ticketRow, photos: next.photos };
    return next;
  } catch {
    return card;
  }
}

export async function withChristmasTicketPhotos(model, deps = {}) {
  const now = deps.now || Date.now();
  const readTagged = deps.readTagged || readChristmasEventPhotos;
  const rows = await Promise.all(model.rows.map(async (row0) => {
    const row = await dropUnservableRowPhotos(row0, deps);
    // Event tagged Christmas photos win: they replace the year round venue
    // shots so the card opens on a holiday photo, cover first.
    let tagged = [];
    try { tagged = (await readTagged(row.id, row.placeId, { ...(deps.storeDeps || {}), label: row.venue || row.name, slug: row.slug })) || []; } catch { tagged = []; }
    if (tagged.length) return { ...row, placeId: christmasPlaceFor(row.id, row.placeId) || christmasPlaceFor(row.slug, null), photos: christmasCardRail(tagged) };
    // Year round vault shots never pad a holiday gallery. Untagged show cards
    // were inheriting repeated hall exteriors and concert photos of the wrong
    // artist (Dave Koz at Ruth Eckerd Hall, Nov 30 2026). A card that still has
    // its own photo keeps that photo only. If the place URL was dropped as
    // unservable, a single already stored Google photo may fill the empty slot.
    if (Array.isArray(row.photos) && row.photos.some((p) => p && p.src)) return row;
    try {
      const readGoogle = deps.readGoogle || readStoredGooglePhoto;
      const placeId = row.placeId || row.place_id;
      const stored = christmasGooglePhoto(row, await readGoogle(placeId, deps.storeDeps));
      if (stored) return { ...row, photos: [stored] };
    } catch {}
    return row;
  }));
  return { ...model, rows };
}

// wf_deals health for the Undercover Tourist entries (owned read, no paid
// call). A failed read gives an empty map: those buttons simply do not show,
// the same rule the rails route follows.
export async function fetchChristmasTicketDeals(options = {}) {
  return (await readChristmasTicketDeals({ attempts: 1, ...options })).deals;
}

// The same read, saying whether it worked. The cached /christmas-in-florida
// page must not store a page without its partner buttons because one read
// timed out, so it retries once and, if the read still fails, keeps serving
// the last good page instead (lib/christmasPageData.js).
export async function readChristmasTicketDeals({ client = supabaseLive, timeoutMs = 3000, attempts = 2 } = {}) {
  if (!CHRISTMAS_TICKET_DEAL_IDS.length) return { ok: true, deals: new Map() };
  if (!client) return { ok: false, deals: new Map() };
  for (let attempt = 0; attempt < Math.max(1, attempts); attempt += 1) {
    try {
      const result = await client.from("wf_deals").select("id,affiliate_url,active,link_ok,provider")
        .in("id", CHRISTMAS_TICKET_DEAL_IDS).abortSignal(AbortSignal.timeout(timeoutMs));
      if (result && !result.error && Array.isArray(result.data)) {
        return { ok: true, deals: new Map(result.data.filter((deal) => isServableDeal(deal)).map((deal) => [deal.id, deal])) };
      }
    } catch {}
  }
  return { ok: false, deals: new Map() };
}

// ── Structured data ──────────────────────────────────────────────────────────
export function christmasTicketsSchema(model) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: model.chrome.title,
    numberOfItems: model.rows.length,
    itemListElement: model.rows.map((row, index) => {
      const url = row.eventHref ? SITE_URL + row.eventHref : (row.cta.kind === "organizer" ? unwrapFeverImpactLink(row.cta.href) : SITE_URL + "/christmas-in-florida");
      const item = {
        "@type": "Event",
        name: row.name,
        description: plain(row.when + ". " + (row.price.kind === "from" ? "Tickets from " + row.price.text + "." : row.price.text.replace(/\.?$/, "."))),
        url,
        startDate: row.startDate,
        ...(row.endDate ? { endDate: row.endDate } : {}),
        eventStatus: "https://schema.org/EventScheduled",
        eventAttendanceMode: "https://schema.org/OfflineEventAttendanceMode",
        location: {
          "@type": "Place",
          name: row.venue || row.city,
          address: { "@type": "PostalAddress", addressLocality: row.city, addressRegion: "FL", addressCountry: "US" },
        },
      };
      const real = row.photos.find((p) => /^https:\/\//.test(p.src) || p.src.startsWith("/"));
      if (real) item.image = real.src.startsWith("/") ? SITE_URL + real.src : real.src;
      if (row.price.kind === "from") {
        item.offers = { "@type": "Offer", url, price: row.price.amount, priceCurrency: "USD" };
        if (!row.cta.dateSpecificInventory) item.offers.availability = "https://schema.org/InStock";
      } else if (row.price.kind === "free") {
        item.offers = { "@type": "Offer", url, price: 0, priceCurrency: "USD", availability: "https://schema.org/InStock" };
      }
      return { "@type": "ListItem", position: index + 1, item };
    }),
  };
}

// Top picks for social ad visitors (2026-11-12). A visit counts as social when
// the landing URL carries Meta's click id (fbclid) or a Facebook / Instagram /
// Meta utm_source. Google visitors keep the page as it is (they already tap
// tickets at about 15%); only the social first screen changes.
// Moved to lib/socialAdLanding.js (2026-11-12) so the cached page can decide in
// the browser; re-exported here so existing imports keep working.
export { isSocialAdLanding } from "./socialAdLanding.js";

// The one listing a Meta ad is about (lib/socialAdLanding.js
// SOCIAL_AD_FEATURES), as a photo pick in the same shape as a featured row, so
// the visitor who tapped that ad sees its subject first. Its way in is the
// ticket action when it has one, otherwise its Wayfind event page, otherwise
// the venue's own https site (a shop or a free display has no ticket). null without a real photo or a way in,
// so the slot is never an empty card.
export function christmasFeaturePick(listings, id, today, dealsById = new Map(), opts = {}) {
  const card = (Array.isArray(listings) ? listings : []).find((c) => c && c.id === id && c.kind !== "place");
  if (!card) return null;
  const photo = (opts && opts.photo && opts.photo.src) ? opts.photo : (opts && opts.tile ? null : primaryPhoto(card));
  if (!photo && !(opts && opts.tile)) return null;
  let cta = ticketAction(card, dealsById, today);
  // No ticket (a shop, a free display): its Wayfind event page first, with the
  // hours, directions, reminder and share, so the visitor keeps exploring.
  if (!cta && typeof card.detailHref === "string" && /^\/[a-z0-9/_-]+$/i.test(card.detailHref)) {
    cta = { kind: "internal", href: card.detailHref, label: "Hours and directions", via: "On Wayfind", provider: "wayfind" };
  }
  if (!cta) {
    const site = typeof card.url === "string" && /^https:\/\//.test(card.url) ? card.url : null;
    let host = "";
    try { host = site ? new URL(site).hostname.replace(/^www\./, "") : ""; } catch { host = ""; }
    if (!host) return null;
    cta = { kind: "organizer", href: feverOutUrl(site, CHRISTMAS_TICKETS_SURFACE), label: "Official site", via: host, provider: "organizer", host };
  }
  const value = card.when && typeof card.when === "object" ? card.when.value : card.when;
  const price = displayedTicketPrice(card, today);
  return {
    id: card.id,
    slug: card.slug || null,
    feature: true,
    ...(price.availabilityNotice ? { price } : {}),
    name: plain(card.title || card.name),
    city: plain(card.city),
    // The listing's own short schedule ("Daily") first: a shop's listing window
    // is not its closing date, so the end of the window is never shown here.
    when: plain(value || "") || ticketDatesText(card, today),
    photos: photo ? [photo] : [],
    placeholder: { icon: "✨", label: plain(chipOf(card)) },
    cta,
  };
}

// The featured card is the first thing an ad visitor sees, so it gets the same
// photo rule as every other pick (live 2026-11-13: Robert's card showed a dead
// /api/photo?place= tile, the route answered "no photo", under a "Photo from
// Google Maps" credit). A photo the route provably cannot serve is dropped
// before render; the venue's reviewed stored photo stands in when there is
// one; with neither, the card keeps its designed tile and no photo credit,
// because the visitor came for that place and the ad already showed it.
export async function christmasFeaturePickServable(listings, id, today, dealsById = new Map(), deps = {}) {
  try {
    const card0 = (Array.isArray(listings) ? listings : []).find((c) => c && c.id === id && c.kind !== "place");
    if (!card0) return null;
    const card = await dropUnservableCardPhotos(card0, deps);
    const direct = christmasFeaturePick([card], id, today, dealsById);
    if (direct) return direct;
    const venue = await withReviewedVenuePhoto({ ...card, image: null, photos: [], ticketRow: null }, deps);
    const photo = venue && Array.isArray(venue.photos) ? venue.photos.find((p) => p && p.src) : null;
    return photo ? christmasFeaturePick([card], id, today, dealsById, { photo }) : christmasFeaturePick([card], id, today, dealsById, { tile: true });
  } catch {
    return null;
  }
}

export const CHRISTMAS_TOP_PICKS_MAX = 3;

function topPickOfferKey(row) {
  const href = row && row.cta && typeof row.cta.href === "string" ? row.cta.href : "";
  if (!href.startsWith("/api/")) return null;
  try {
    const u = new URL(href, "https://www.gowayfind.com");
    const provider = u.searchParams.get("provider") || (row.cta && row.cta.provider) || u.pathname;
    const offer = u.searchParams.get("offer") || row.id || "";
    return `${provider}:${offer}`;
  } catch {
    return null;
  }
}

// Above-the-fold ticket picks (2026-11-23 CRO): paid and organic visitors see
// this row right under the title, so monetized partner tickets with a real
// photo lead ahead of unmonetized organizer links. Priced partner picks lead
// unpriced ones, identical offers are never repeated, and distinct cities take
// priority so the 3 cards span Florida. Falls back to remaining merit-ordered
// rows only when fewer than `max` partner picks have a real photo.
export function christmasTopPicks(model, max = CHRISTMAS_TOP_PICKS_MAX, { extraRows = [] } = {}) {
  const baseRows = model && Array.isArray(model.rows) ? model.rows : [];
  const moreRows = Array.isArray(extraRows) ? extraRows : [];
  const seenIds = new Set();
  const eligible = [];
  for (const r of [...baseRows, ...moreRows]) {
    if (!r || !r.id || seenIds.has(r.id)) continue;
    if (!r.cta || !r.cta.href || !Array.isArray(r.photos) || !r.photos[0] || !r.photos[0].src) continue;
    seenIds.add(r.id);
    eligible.push(r);
  }
  // A seller-specific notice (the next night is sold out at that seller, e.g.
  // Jollywood "December 7 is sold out at Undercover Tourist") replaces the
  // visible price. The pick stays in the row as an option, but it never leads:
  // the first cards are ones a visitor can book for their next date (live
  // 2026-12-06: Jollywood led with "Check other dates" while bookable tours sat
  // behind it).
  const hasRankedPrice = (r) => r.price && r.price.kind === "from";
  const nextNightUnavailable = (r) => !!(r.price && r.price.availabilityNotice);
  const affiliate = eligible.filter((r) => r.cta.kind === "affiliate");
  const pricedAffiliate = affiliate.filter((r) => !nextNightUnavailable(r) && hasRankedPrice(r));
  const unpricedAffiliate = affiliate.filter((r) => !nextNightUnavailable(r) && !hasRankedPrice(r));
  const noticeAffiliate = affiliate.filter(nextNightUnavailable);
  const fallback = eligible.filter((r) => r.cta.kind !== "affiliate");

  const picked = [];
  const usedIds = new Set();
  const usedOffers = new Set();
  const usedCities = new Set();
  const tryTake = (list, requireUniqueCity) => {
    for (const r of list) {
      if (picked.length >= max) break;
      if (usedIds.has(r.id)) continue;
      const offerKey = topPickOfferKey(r);
      if (offerKey && usedOffers.has(offerKey)) continue;
      const cityKey = String(r.city || "").trim().toLowerCase();
      if (requireUniqueCity && cityKey && usedCities.has(cityKey)) continue;
      picked.push(r);
      usedIds.add(r.id);
      if (offerKey) usedOffers.add(offerKey);
      if (cityKey) usedCities.add(cityKey);
    }
  };
  tryTake(pricedAffiliate, true);
  tryTake(unpricedAffiliate, true);
  tryTake(noticeAffiliate, true);
  tryTake(pricedAffiliate, false);
  tryTake(unpricedAffiliate, false);
  tryTake(noticeAffiliate, false);
  tryTake(fallback, false);
  return picked;
}
