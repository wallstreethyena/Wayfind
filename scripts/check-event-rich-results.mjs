#!/usr/bin/env node
// scripts/check-event-rich-results.mjs — CI regression guard for Google Event
// Rich Results schema completeness, visible-vs-JSON-LD parity, offers accuracy
// across free/paid/partner-deal/sold-out/unknown states, and organizer honesty
// (no nameless or generic organizers, no fabricated prices).
//
// Hermetic: no network, no Supabase, fixed reference date.
import path from "node:path";
import { fileURLToPath } from "node:url";
import { loadComponent } from "./lib/jsxLoad.mjs";
import {
  eventJsonLd,
  verifiedPaidNotePrice,
  validEventOrganizerName,
} from "../lib/curatedEvents.js";
import { CHRISTMAS_PUBLISHED_RESEARCH } from "../lib/christmasResearch.js";
import { christmasStaticPhotos } from "../lib/christmasPlacePhotos.js";
import { christmasPageRow, christmasEventPageRow } from "../lib/christmasEventPage.js";
import { buildEventFaq } from "../lib/eventFaq.js";
import { withVerifiedEventFacts } from "../lib/eventOverviewCopy.js";
import { jsonLdProblems } from "../lib/jsonLdCheck.js";
import { eventSchemaParityProblems } from "../lib/eventFreshness.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const TODAY = "2026-12-10";
const SITE = "https://www.gowayfind.com";

let pass = 0;
const fails = [];
const ok = (cond, msg) => { if (cond) pass += 1; else fails.push(msg); };

const base = (over = {}) => ({
  event_id: "sample-event-2026",
  slug: "sample-event-2026",
  event_name: "Sarasota Winter Concert",
  year: 2026,
  start_date: "2026-12-19",
  end_date: "2026-12-19",
  start_time: "19:00:00",
  end_time: "21:00:00",
  timezone: "America/New_York",
  venue: "Van Wezel Performing Arts Hall",
  address: "777 N Tamiami Trail, Sarasota, FL 34236",
  city: "Sarasota",
  state: "FL",
  lat: 27.3422,
  lng: -82.5453,
  card_hook: "Bayfront holiday orchestra performance.",
  event_status: "scheduled",
  source_tier: 1,
  verification_confidence: "high",
  link_ok: true,
  ...over,
});

// ── 1. Required & recommended Google Event Rich Result fields ───────────────
{
  const row = base({
    price_min: 35,
    is_free: false,
    official_ticket_url: "https://www.vanwezel.org/tickets/winter-concert",
    official_event_url: "https://www.vanwezel.org/events/winter-concert",
    organizer: "Van Wezel Performing Arts Hall",
  });
  const ld = eventJsonLd(row, { siteUrl: SITE, today: TODAY });
  ok(ld && ld["@context"] === "https://schema.org" && ld["@type"] === "Event", "paid event emits schema.org Event root");
  ok(ld.name === row.event_name && ld.startDate === "2026-12-19T19:00:00-05:00" && ld.endDate === "2026-12-19T21:00:00-05:00", "paid event carries exact name and offset-aware startDate/endDate");
  ok(ld.eventStatus === "https://schema.org/EventScheduled" && ld.eventAttendanceMode === "https://schema.org/OfflineEventAttendanceMode", "paid event emits EventScheduled + OfflineEventAttendanceMode");
  ok(ld.location?.["@type"] === "Place" && ld.location.name === row.venue && ld.location.address?.streetAddress === row.address && ld.location.address?.addressLocality === "Sarasota" && ld.location.address?.addressRegion === "FL" && ld.location.address?.addressCountry === "US", "paid event emits full Place + PostalAddress");
  ok(ld.offers?.["@type"] === "Offer" && ld.offers.price === "35" && ld.offers.priceCurrency === "USD" && ld.offers.availability === "https://schema.org/InStock" && ld.offers.url === row.official_ticket_url, "paid event emits compliant Offer matching price_min and ticket URL");
  ok(!("isAccessibleForFree" in ld), "paid event never sets isAccessibleForFree");
  ok(ld.organizer?.["@type"] === "Organization" && ld.organizer.name === "Van Wezel Performing Arts Hall" && ld.organizer.url === row.official_event_url, "paid event emits named Organization organizer with official URL");
  ok(jsonLdProblems(ld, "paid-full").length === 0, "paid event passes jsonLdProblems");
  ok(eventSchemaParityProblems(row, ld).length === 0, "paid event passes eventSchemaParityProblems");
}

// ── 2. Free admission variants (always price: "0", USD, isAccessibleForFree) ─
{
  const freeVariants = [
    ["is_free: true", base({ is_free: true, official_event_url: "https://example.org/parade" })],
    ["admission_offer: free_admission", base({ is_free: null, admission_offer: "free_admission", official_event_url: "https://example.org/fest" })],
    ["admission_offer: free_admission_paid_activities", base({ is_free: null, price_min: 0, admission_offer: "free_admission_paid_activities" })],
    ["price_kind: free", base({ is_free: null, price_kind: "free" })],
    ["visit_cost.free: true", base({ is_free: null, visit_cost: { currency: "USD", free: true, parking: 10 } })],
  ];
  for (const [label, row] of freeVariants) {
    const ld = eventJsonLd(row, { siteUrl: SITE, today: TODAY });
    ok(ld?.isAccessibleForFree === true && ld?.offers?.["@type"] === "Offer" && ld.offers.price === "0" && ld.offers.priceCurrency === "USD" && ld.offers.availability === "https://schema.org/InStock" && /^https:\/\//.test(ld.offers.url), `free variant (${label}) emits compliant $0 Offer + isAccessibleForFree`);
    ok(jsonLdProblems(ld, `free-${label}`).length === 0 && eventSchemaParityProblems(row, ld).length === 0, `free variant (${label}) passes validator + parity`);
  }

  // Sold-out free event (e.g. free RSVP at capacity) MUST emit SoldOut, never InStock.
  const freeSoldOut = base({ is_free: true, ticket_status: "sold_out" });
  const freeSoldOutLd = eventJsonLd(freeSoldOut, { siteUrl: SITE, today: TODAY });
  ok(freeSoldOutLd?.offers?.price === "0" && freeSoldOutLd.offers.availability === "https://schema.org/SoldOut", "sold-out free event emits price 0 with SoldOut availability (never InStock)");
  ok(eventSchemaParityProblems(freeSoldOut, freeSoldOutLd).length === 0, "sold-out free event passes parity");

  // Not-yet-on-sale free event omits InStock; lottery free event omits offers.
  const freeFuture = base({ is_free: true, ticket_status: "not_yet_on_sale" });
  const freeFutureLd = eventJsonLd(freeFuture, { siteUrl: SITE, today: TODAY });
  ok(freeFutureLd?.offers?.price === "0" && !("availability" in freeFutureLd.offers), "not_yet_on_sale free event omits InStock availability");
  const freeLottery = base({ is_free: true, ticket_status: "lottery" });
  const freeLotteryLd = eventJsonLd(freeLottery, { siteUrl: SITE, today: TODAY });
  ok(freeLotteryLd?.isAccessibleForFree === true && !("offers" in freeLotteryLd), "lottery free event omits active Offer");
}

// ── 3. Paid visit_cost, sold-out, off-sale, lottery, unknown & $0-tier guards ─
{
  // visit_cost.entry (e.g. European Holiday Market Palmetto: $10 at door, no price_min, no ticket URL)
  const vcRow = base({ is_free: false, visit_cost: { currency: "USD", entry: 10, fees_note: "At the door" }, official_event_url: "https://www.europeanholidaymarket.com/information/" });
  const vcLd = eventJsonLd(vcRow, { siteUrl: SITE, today: TODAY });
  ok(vcLd?.offers?.price === "10" && vcLd.offers.priceCurrency === "USD" && vcLd.offers.availability === "https://schema.org/InStock", "visit_cost.entry emits verified numeric Offer matching visible cost");
  ok(eventSchemaParityProblems(vcRow, vcLd).length === 0, "visit_cost.entry event passes parity");

  // Invalid visit_cost currency never fabricates an Offer
  const badCur = base({ is_free: false, visit_cost: { currency: "BAD!", entry: 15 } });
  ok(eventJsonLd(badCur, { siteUrl: SITE, today: TODAY })?.offers === undefined, "invalid visit_cost currency never fabricates an Offer");

  // Sold-out & off-sale & lottery paid events
  const soldOut = base({ is_free: false, price_min: 45, event_status: "sold_out", official_ticket_url: "https://example.org/tix" });
  const soldOutLd = eventJsonLd(soldOut, { siteUrl: SITE, today: TODAY });
  ok(soldOutLd?.offers?.price === "45" && soldOutLd.offers.availability === "https://schema.org/SoldOut", "sold-out paid event emits SoldOut availability");
  ok(eventSchemaParityProblems(soldOut, soldOutLd).length === 0, "sold-out paid event passes parity");

  const offSale = base({ is_free: false, price_min: 45, ticket_status: "off_sale", official_ticket_url: "https://example.org/tix" });
  const offSaleLd = eventJsonLd(offSale, { siteUrl: SITE, today: TODAY });
  ok(offSaleLd?.offers && !("availability" in offSaleLd.offers), "off_sale paid event omits InStock availability");
  ok(eventSchemaParityProblems(offSale, offSaleLd).length === 0, "off_sale paid event passes parity");

  const lottery = base({ is_free: false, price_min: 20, ticket_status: "lottery", official_ticket_url: "https://example.org/lottery" });
  ok(eventJsonLd(lottery, { siteUrl: SITE, today: TODAY })?.offers === undefined, "lottery paid event omits Offer");

  // Unknown / unannounced price and unclassified $0 tier MUST NOT fabricate price or offers
  const unknown = base({ is_free: null, price_min: null });
  const unknownLd = eventJsonLd(unknown, { siteUrl: SITE, today: TODAY });
  ok(unknownLd && unknownLd.offers === undefined && !("isAccessibleForFree" in unknownLd), "unknown-price event with no ticket channel emits no Offer and no isAccessibleForFree");

  const rawZeroNoTix = base({ is_free: null, price_min: 0 });
  ok(eventJsonLd(rawZeroNoTix, { siteUrl: SITE, today: TODAY })?.offers === undefined, "unclassified $0 floor with no ticket URL never becomes a free Offer");

  const condFree = base({ is_free: null, price_min: 0, admission_offer: "free_tier_conditions", official_ticket_url: "https://example.org/rsvp" });
  const condFreeLd = eventJsonLd(condFree, { siteUrl: SITE, today: TODAY });
  ok(condFreeLd?.offers?.url === "https://example.org/rsvp" && !("price" in condFreeLd.offers) && !("isAccessibleForFree" in condFreeLd), "conditional $0 tier keeps ticket URL without claiming price 0 or free");

  // Undated / missing start_date / non-displayable statuses return null
  ok(eventJsonLd(base({ season_undated: true }), { siteUrl: SITE, today: TODAY }) === null, "season_undated event emits no Event JSON-LD");
  ok(eventJsonLd(base({ start_date: null }), { siteUrl: SITE, today: TODAY }) === null, "start_date-less event emits no Event JSON-LD");
  for (const st of ["completed", "cancelled", "canceled", "postponed", "rescheduled", "paused", "unannounced"]) {
    ok(eventJsonLd(base({ event_status: st }), { siteUrl: SITE, today: TODAY }) === null, `eventJsonLd returns null for non-displayable status "${st}"`);
  }
}

// ── 4. Called-off & ended events (EndedEvent.js) ────────────────────────────
{
  const endedMod = await loadComponent(path.join(ROOT, "app/florida-events/[slug]/EndedEvent.js"), ROOT);
  const longFare = "Regular departures cost $135 per person, except for Saturday departures at $140. Holidays have separate fares. Check the railway schedule. Taxes and gratuity are extra.";
  ok(christmasPageRow({christmas_research_id: "fare", price_kind: "paid", price_note: longFare}).christmas_price_line === longFare, "holiday fare notes keep complete price conditions");
  const train = CHRISTMAS_PUBLISHED_RESEARCH.find(r => r.event_id === "seminolegulf-northpolenoir-fortmyers-2026");
  ok(train?.schedule_note?.includes("December 23") && !train.schedule_note.includes("Remaining") && train.price_note.includes("$135") && train.price_note.includes("$140"), "North Pole Noir lists the final regular departure separately from the specials");
  const brunch = CHRISTMAS_PUBLISHED_RESEARCH.find(r => r.event_id === "galuppis-christmas-character-brunch-2026");
  ok(brunch?.official_ticket_url?.endsWith("/frozen-christmas-brunch/") && brunch.schedule_note.includes("$50 deposit") && !brunch.price_note.includes("$50"), "brunch booking deposit stays out of admission and links to the correct event");
  const cruise = CHRISTMAS_PUBLISHED_RESEARCH.find(r => r.event_id === "florida-water-tours-nol-2026");
  const photos = christmasStaticPhotos("florida-water-tours-nol-2026");
  for (const file of ["ev_79d1ab4efc40f860.jpg", "ev_fbb49d0fb26044d5.jpg"]) {
    const photo = photos.find(p => p.src.endsWith(file));
    ok(photo?.credit === "Photo by Florida's Historic Coast official website" && photo.creditHref === "https://www.floridashistoriccoast.com/nights-lights/", file + " keeps the credit and points at the publisher's current guide");
  }
  ok(cruise?.official_event_url === "https://floridawatertour.com/cruises/nights-of-lights/" && cruise.price_note.includes("$39 to $49") && !cruise.price_note.includes("Regatta") && cruise.schedule_note.includes("21 and up"), "Florida Water Tours uses the standard cruise fares and sailing-specific ages");
  const sailing = withVerifiedEventFacts(christmasPageRow(cruise));
  const sailingFaq = JSON.stringify(buildEventFaq({ name: sailing.event_name, cost: sailing.christmas_price_line, audience: sailing.audience, audienceLabel: sailing.audience_label }));
  ok(sailing.audience !== "family" && sailingFaq.includes("$39 to $49") && !sailingFaq.includes("lists it as a family event"), "mixed-age sailings get a verified fare and no blanket family answer");
  const trainVisit = withVerifiedEventFacts(christmasPageRow(train));
  ok(trainVisit.visitAnswer?.reason.includes("5:45 p.m.") && !trainVisit.visitAnswer.reason.includes("Sunday"), "last regular train uses the Wednesday check-in time");
  {
    const [slug, amount, publicLabel] = ["the-wonderland-of-lights-2026", 26.90, "$26.90"];
    const show = christmasEventPageRow(base({slug, event_id: slug, price_min: 30, is_free: false, start_date: "2026-12-03", end_date: "2026-12-27", official_ticket_url: "https://example.org/tickets"}), slug);
    const schema = eventJsonLd(show, { siteUrl: SITE, today: TODAY });
    ok(Number(schema?.offers?.price) === amount && show?.christmas_price_line?.startsWith(publicLabel) && !/November only/.test(show.christmas_price_line), slug + " vehicle price matches current page and structured data");
  }
  const archive = base({slug: "mosi-santa-in-space-2026", event_status: "completed", official_event_url: "https://mosi.org/event/santa-in-space/"});
  const acres = { ...archive, slug: "plantation-baptist-christmas-lights-acres-2026", official_event_url: "https://www.plantationbaptist.org/events/244192142" };
  ok(endedMod.archiveWebsite(acres) === "https://www.plantationbaptist.org/#events" && endedMod.archiveWebsite({ ...acres, event_status: "postponed" }) === acres.official_event_url, "only the expired Christmas Lights in the Acres listing uses the future calendar");
  const miami = { ...archive, slug: "wild-n-out-live-miami-2026", event_status: "postponed", official_event_url: "https://www.kaseyacenter.com/events/detail/nick-cannon-presents-wild-n-out-live-1" };
  ok(endedMod.archiveWebsite(miami) === "https://www.kaseyacenter.com/events" && !endedMod.archiveWebsite({ ...miami, link_ok: false }), "the retired Miami postponement link uses the venue calendar subject to the link gate");
  for (const row of [acres, miami]) {
    const newer = "https://example.org/current-notice";
    ok(endedMod.archiveWebsite({ ...row, official_event_url: newer }) === newer, row.slug + " preserves a newly verified URL");
  }
  ok(endedMod.archiveWebsite(archive) === "https://mosi.org/events/" && endedMod.archiveWebsite({...archive,official_event_url:"https://mosi.org/calendar/"}) === "https://mosi.org/calendar/", "replace only the retired MOSI future-dates destination");
  const past = {...archive, slug: "achieva-clearwater-turkey-trot-2026", official_event_url: "https://www.myclearwater.com/Events-and-Meetings/Achieva-Clearwater-Turkey-Trot"};
  ok(!endedMod.archiveWebsite(past) && !endedMod.endedEventDescription(past).includes("organizer") && endedMod.archiveWebsite({...past,event_status:"postponed"}) === past.official_event_url, "retired archive buttons without verified replacements are hidden only for ended events");
  // A past booking link is never offered as "future dates" (reviewer, Dec 28):
  // Galuppi's Dec 6 Santa's Workshop Brunch booking page on the ended brunch
  // series, an Eventbrite one-off and a URL that names a past date.
  {
    const santa = "https://www.galuppis.com/kids-event/santas-workshop-brunch/";
    const brunch = base({ slug: "galuppis-christmas-character-brunch-2026", event_status: "completed", start_date: "2026-12-06", end_date: "2026-12-22", official_event_url: santa, official_ticket_url: santa });
    ok(endedMod.archiveWebsite(brunch) === null, "an ended event's booking link for a past session is not shown as future dates");
    ok(!endedMod.endedEventDescription(brunch).includes("organizer's site"), "the ended snippet does not promise future dates behind a past booking link");
    ok(endedMod.archiveWebsite({ ...brunch, official_event_url: null }) === null, "an ended event never falls back to its ticket link for future dates");
    ok(endedMod.archiveWebsite({ ...brunch, official_event_url: "https://www.galuppis.com/kids-events/" }) === "https://www.galuppis.com/kids-events/", "positive control: the organizer's own events page still shows");
    const meadows = base({ slug: "meadows-farmers-holiday-market-2026", event_status: "completed", start_date: "2026-12-06", end_date: "2026-12-06", official_event_url: "https://www.eventbrite.com/e/season-6-holiday-market-kick-off-with-santa-tickets-2002178125671" });
    ok(endedMod.archiveWebsite(meadows) === null, "a one-off Eventbrite listing is not future dates");
    const dated = base({ slug: "symphony-in-lights-2026", event_status: "completed", year: 2026, start_date: "2026-12-06", end_date: "2026-12-31", official_event_url: "https://www.example.org/event/symphony-in-lights-dec-6-dec-31/" });
    ok(endedMod.archiveWebsite(dated) === null, "a URL naming a date on or before the last day is not future dates");
    ok(endedMod.archiveWebsite({ ...dated, official_event_url: "https://www.example.org/event/2026-12-06/" }) === null && endedMod.archiveWebsite({ ...dated, official_event_url: "https://www.example.org/e/12-06-2026" }) === null, "numeric past dates in the path are caught too");
    ok(endedMod.archiveWebsite({ ...dated, official_event_url: "https://www.example.org/event/symphony-in-lights-2027-12-05/" }) === "https://www.example.org/event/symphony-in-lights-2027-12-05/", "a URL naming a later date stays");
    ok(endedMod.archiveWebsite({ ...brunch, event_status: "postponed" }) === santa, "called off events keep the organizer's update link");
    ok(endedMod.urlPathDates("https://x.org/a/december-6/", 2026).includes("2026-12-06") && endedMod.urlPathDates("https://x.org/march-2026/", 2026).length === 0 && endedMod.urlPathDates("https://x.org/decorations-5k/", 2026).length === 0, "path date reader: month-day reads, a bare month-year and look-alike words do not");
  }
  for (const [state, word] of [["cancelled","cancelled"], ["postponed","postponed"], ["rescheduled","rescheduled"], ["completed","ended"]]) {
    const d = endedMod.endedEventDescription(base({event_status: state, event_name: "Tallahassee Ballet Holiday Presentation of The Nutcracker in Concert With Live Orchestra", city: "Tallahassee"}));
    ok(d.includes(word) && d.endsWith(".") && d.length <= 155, state + " search snippet states its status and ends with a complete sentence");
  }
  ok(endedMod.calledOffEventJsonLd(base({ event_status: "completed" }), `${SITE}/florida-events/sample`) === null, "completed event emits zero Event JSON-LD from EndedEvent");
  for (const [st, wantStatus] of [
    ["cancelled", "https://schema.org/EventCancelled"],
    ["canceled", "https://schema.org/EventCancelled"],
    ["postponed", "https://schema.org/EventPostponed"],
    ["rescheduled", "https://schema.org/EventRescheduled"],
  ]) {
    const row = base({ event_status: st, is_free: true, price_min: 25, official_ticket_url: "https://example.org/tix" });
    const ld = endedMod.calledOffEventJsonLd(row, `${SITE}/florida-events/${row.slug}`);
    ok(ld?.eventStatus === wantStatus && ld.eventAttendanceMode === "https://schema.org/OfflineEventAttendanceMode" && !ld.offers && !ld.organizer, `calledOffEventJsonLd(${st}) emits ${wantStatus} with OfflineEventAttendanceMode and zero offers`);
    ok(jsonLdProblems(ld, `ended-${st}`).length === 0 && eventSchemaParityProblems(row, ld).length === 0, `calledOffEventJsonLd(${st}) passes validator + parity`);
  }
}

// ── 5. verifiedPaidNotePrice extractor (positive & negative controls) ───────
{
  const positiveNotes = [
    ["$169 to $199 per ticket, plus tax. Price varies by date.", "169"],
    ["$35, $45, $50", "35"],
    ["Adults $157.95, children 4 to 11 $65.95, 3 and under free", "65.95"],
    ["$10 adults 21+, $5 ages 12 to 20, free 11 and under", "5"],
    ["Regatta of Lights cruise $59 ages 13+, $49 ages 5 to 12", "49"],
    ["Nonmember adults pay 34 USD for general entry or 44 USD for early entry.", "34"],
    ["$26.90 per passenger vehicle, up to 8 people", "26.90"],
    ["$15, ages 3 and under free", "15"],
    ["from $28", "28"],
    ["$34.95 per person after 4 PM, plus service fees", "34.95"],
  ];
  for (const [note, want] of positiveNotes) {
    const got = verifiedPaidNotePrice({ price_kind: "paid", is_free: false, price_note: note });
    ok(got === want, `verifiedPaidNotePrice(${JSON.stringify(note)}) === ${want} (got ${got})`);
  }

  const negativeNotes = [
    "Paid admission. Buy tickets online in advance.",
    "$9.50 on Thursdays and Sundays, $12 on Fridays and Saturdays. Rates for December 21 to 23 are not yet listed.",
    "no tickets; $10 suggested donation per person over 12",
    "Walk through the tree free; skating, carousel and mini golf $6 each",
    "$5 per cup",
    "Choose and cut trees from $45",
    "Tasting menu items listed up to $5 each",
    "$5 wristband for all activities, food extra",
    "General admission about $42 to $56 adults by night tier",
    "Christmas Eve $245 per adult, $100 child (third party); Christmas Day varies",
    "Early bird general admission $10 until November 12. General admission $12 on November 13 to 15.",
    "unannounced",
  ];
  for (const note of negativeNotes) {
    const got = verifiedPaidNotePrice({ price_kind: "paid", is_free: false, price_note: note });
    ok(got === null, `verifiedPaidNotePrice rejects uncertain/non-admission note: ${JSON.stringify(note)} (got ${got})`);
  }
  ok(verifiedPaidNotePrice({ price_kind: "unannounced", is_free: null, price_note: "$25" }) === null, "verifiedPaidNotePrice ignores unannounced price_kind");
}

// ── 6. Organizer honesty & URL hygiene (no nameless/generic, no http/proxy) ─
{
  for (const good of ["SeaWorld Orlando", "Walt Disney World", "Robert's Christmas Wonderland", "City of Sarasota", "Appleton Museum of Art"]) {
    ok(validEventOrganizerName(good) === good, `validEventOrganizerName accepts real organizer "${good}"`);
  }
  for (const bad of ["", "  ", null, undefined, "Unknown", "unknown", "TBD", "TBA", "N/A", "none", "Various", "Organizer", "Event promoter (Eventbrite)", "Local organizers via Visit St. Augustine", "Indian Rocks Beach community organizers", "SantaCon Fort Myers (Eventbrite organizer)", "Wayfind"]) {
    ok(validEventOrganizerName(bad) === null, `validEventOrganizerName rejects nameless/generic organizer ${JSON.stringify(bad)}`);
  }

  const namelessLd = eventJsonLd(base({ organizer: null, official_event_url: "https://example.org/ev" }), { siteUrl: SITE, today: TODAY });
  ok(!("organizer" in namelessLd), "row with no organizer name emits NO organizer block");

  const genericOrgLd = eventJsonLd(base({ organizer: "Event promoter (Eventbrite)", official_event_url: "https://www.eventbrite.com/e/123" }), { siteUrl: SITE, today: TODAY });
  ok(!("organizer" in genericOrgLd), "row with generic Eventbrite promoter label emits NO organizer block");

  const aggUrlLd = eventJsonLd(base({ organizer: "DeLand Boat Club", official_event_url: "https://events1000.com/deland-parade" }), { siteUrl: SITE, today: TODAY });
  ok(aggUrlLd.organizer?.name === "DeLand Boat Club" && !("url" in aggUrlLd.organizer), "real organizer with aggregator official_event_url keeps name and withholds aggregator url");

  const httpRow = base({ is_free: true, official_event_url: "http://legacy.example.org/ev", hero_image: "http://legacy.example.org/img.jpg", organizer: "Legacy Club" });
  const httpLd = eventJsonLd(httpRow, { siteUrl: SITE, today: TODAY });
  ok(httpLd.offers.url === `${SITE}/florida-events/${httpRow.slug}` && httpLd.image.every((u) => u.startsWith("https://")) && !("url" in httpLd.organizer), "http-only URLs fall back cleanly to absolute https values");

  const badLink = base({ is_free: false, official_ticket_url: "https://hijacked.example.org/tix", official_event_url: "https://hijacked.example.org/", link_ok: false, organizer: "Real Org" });
  const badLinkLd = eventJsonLd(badLink, { siteUrl: SITE, today: TODAY });
  ok(badLinkLd.offers === undefined && badLinkLd.organizer?.name === "Real Org" && !("url" in badLinkLd.organizer), "link_ok=false suppresses hijacked ticket/organizer URLs");
}

// ── 7. Live-fixture sampled pages (Dec 10 audit regressions & honesty locks) ─
{
  // SeaWorld Orlando Christmas Celebration: included with park admission + UT deal 62 -> MUST emit Offer + SeaWorld organizer!
  const seaDb = base({
    event_id: "seaworld-orlando-christmas-2026",
    slug: "seaworld-orlando-christmas-celebration-2026",
    event_name: "SeaWorld Orlando Christmas Celebration",
    start_date: "2026-11-06",
    end_date: "2027-01-04",
    start_time: null,
    end_time: null,
    venue: "SeaWorld Orlando",
    address: null,
    city: "Orlando",
    lat: 28.41122,
    lng: -81.46226,
    is_free: false,
    price_min: null,
    official_ticket_url: null,
    official_event_url: "https://seaworld.com/orlando/events/christmas-celebration/",
  });
  const seaRow = christmasEventPageRow(seaDb, seaDb.slug);
  const seaLd = eventJsonLd(seaRow, { siteUrl: SITE, today: TODAY });
  ok(seaLd?.offers?.["@type"] === "Offer" && seaLd.offers.priceCurrency === "USD" && seaLd.offers.availability === "https://schema.org/InStock" && seaLd.offers.url === "https://seaworld.com/orlando/events/christmas-celebration/" && !("price" in seaLd.offers), "SeaWorld Orlando Christmas Celebration emits compliant Offer via partner deal without inventing a price");
  ok(seaLd?.organizer?.name === "SeaWorld Orlando" && seaLd.organizer.url === "https://seaworld.com/orlando/events/christmas-celebration/", "SeaWorld Orlando Christmas Celebration emits named SeaWorld Orlando organizer");
  ok(jsonLdProblems(seaLd, "seaworld").length === 0 && eventSchemaParityProblems(seaRow, seaLd).length === 0, "SeaWorld Orlando passes validator + parity");

  // Robert's Christmas Wonderland: research says "Admission not stated. It is a shop." -> visible Cost is "Price not announced",
  // so JSON-LD MUST NOT fabricate price: 0 or offers, while carrying verified organizer "Robert's Christmas Wonderland".
  const robDb = base({
    event_id: "roberts-christmas-wonderland-2026",
    slug: "roberts-christmas-wonderland-2026",
    event_name: "Robert's Christmas Wonderland",
    start_date: "2026-11-01",
    end_date: "2027-01-06",
    venue: "Robert's Christmas Wonderland",
    address: "2951 Gulf To Bay Boulevard, Clearwater, FL 33759",
    city: "Clearwater",
    lat: 27.9602781,
    lng: -82.7153215,
    is_free: null,
    price_min: null,
    official_ticket_url: null,
    official_event_url: "https://www.robertscw.com/",
  });
  const robRow = christmasEventPageRow(robDb, robDb.slug);
  const robLd = eventJsonLd(robRow, { siteUrl: SITE, today: TODAY });
  ok(robRow.price_kind === "unannounced" && robRow.christmas_price_line === "Price not announced" && robLd?.offers === undefined && !("isAccessibleForFree" in robLd), "Robert's Christmas Wonderland keeps schema-to-page parity (no fabricated price while Cost says Price not announced)");
  ok(robLd?.organizer?.name === "Robert's Christmas Wonderland" && robLd.organizer.url === "https://www.robertscw.com/", "Robert's Christmas Wonderland emits verified organizer");
  ok(jsonLdProblems(robLd, "roberts").length === 0 && eventSchemaParityProblems(robRow, robLd).length === 0, "Robert's Christmas Wonderland passes validator + parity");

  // A Dickens Christmas at the Appleton Museum: unverified admission -> visible Cost "Check admission" -> no fabricated Offer
  const dickensDb = base({
    event_id: "a-dickens-christmas-appleton-museum-2026",
    slug: "a-dickens-christmas-appleton-museum-2026",
    event_name: "A Dickens Christmas at the Appleton Museum",
    start_date: "2026-11-07",
    end_date: "2027-01-10",
    start_time: null,
    end_time: null,
    venue: "Appleton Museum of Art",
    address: "4333 E Silver Springs Blvd, Ocala, FL 34470",
    city: "Ocala",
    lat: 29.2063889,
    lng: -82.0769444,
    is_free: null,
    price_min: null,
    official_ticket_url: null,
    official_event_url: "https://www.appletonmuseum.org/exhibitions/a-dickens-christmas-2026/",
  });
  const dickensRow = christmasEventPageRow(dickensDb, dickensDb.slug);
  const dickensLd = eventJsonLd(dickensRow, { siteUrl: SITE, today: TODAY });
  ok(dickensLd && dickensLd.offers === undefined && !("organizer" in dickensLd), "Appleton Museum Dickens Christmas omits unverified Offer and nameless organizer");
  ok(jsonLdProblems(dickensLd, "appleton").length === 0 && eventSchemaParityProblems(dickensRow, dickensLd).length === 0, "Appleton Museum Dickens Christmas passes validator + parity");

  // Additional Dec 10 flagship lifts: Universal, LEGOLAND, EPCOT, Christmas Lane, Wekiva Island, Ballet Pensacola
  const DB_PAGE_ROWS = {
    "christmas-lane-plant-city-2026": {
      event_id: "christmas-lane-plant-city-2026", slug: "christmas-lane-plant-city-2026", event_name: "Christmas Lane", city: "Plant City", state: "FL",
      venue: "Florida Strawberry Festival Grounds (Charlie Grimes Family Ag Center)", start_date: "2026-11-27", end_date: "2026-12-24", start_time: "18:00:00",
      event_status: "scheduled", is_free: null, price_min: null, price_max: null, price_band: null, ticket_status: null, official_ticket_url: null,
      official_event_url: "https://christmaslane.com/", source_tier: 1, verification_confidence: "high", tags: [],
    },
    // December 25, 2026 duplicate sweep: these two research listings folded into
    // their wf_events pages. The stub is the live kept row read that day.
    "celebration-of-lights-concourse-2026": {
      event_id: "pasco-celebration-of-lights-shady-hills-2026", slug: "pasco-celebration-of-lights-shady-hills-2026", event_name: "Pasco Celebration of Lights", city: "Shady Hills", state: "FL",
      venue: "The Concourse", address: "11919 Alric Pottberg Road, Shady Hills, FL 34610", start_date: "2026-11-27", end_date: "2026-12-27", start_time: "17:00:00", end_time: "21:00:00",
      event_status: "scheduled", is_free: null, price_min: null, price_max: null, price_band: null, ticket_status: null, official_ticket_url: null,
      official_event_url: "https://www.pascocelebrationoflights.com/", source_tier: 1, verification_confidence: "high", tags: [], lat: 28.331544993313, lng: -82.562249584346,
    },
    "the-ben-winter-wonderland-2026": {
      event_id: "winter-wonderland-at-the-ben-west-palm-beach-2026", slug: "winter-wonderland-at-the-ben-west-palm-beach-2026", event_name: "Winter Wonderland Ice Rink at The Ben", city: "West Palm Beach", state: "FL",
      venue: "The Ben, Autograph Collection", address: "251 N Narcissus Ave, West Palm Beach, FL 33401", start_date: "2026-11-04", end_date: "2027-01-03", start_time: "10:00:00", end_time: "21:00:00",
      event_status: "scheduled", is_free: false, price_min: 15, price_max: 30, price_band: null, ticket_status: "on_sale", official_ticket_url: "https://www.thebenevents.com/event-details/winter-wonderland-at-the-ben-west-palm-2026",
      official_event_url: "https://www.thebenevents.com/event-details/winter-wonderland-at-the-ben-west-palm-2026", source_tier: 1, verification_confidence: "high", tags: [], lat: 26.71477, lng: -80.05069,
    },
    "ballet-pensacola-nutcracker-2026": {
      event_id: "ballet-pensacola-nutcracker-2026", slug: "ballet-pensacola-nutcracker-2026", event_name: "Ballet Pensacola's Nutcracker", city: "Pensacola", state: "FL",
      venue: "Pensacola Saenger Theatre", address: "118 S Palafox Pl, Pensacola, FL 32502", start_date: "2026-12-18", end_date: "2026-12-20", start_time: "19:00:00",
      event_status: "scheduled", is_free: false, price_min: null, price_max: null, price_band: null, ticket_status: null, official_ticket_url: null,
      official_event_url: "https://www.pensacolasaenger.com/events/ballet-pensacola-the-nutcracker/", source_tier: 1, verification_confidence: "high", tags: [],
    },
  };
  for (const [slug, expectPrice] of [
    ["christmas-lane-plant-city-2026", "10"],
    ["wekiva-island-winter-wonderland-2026", "5"],
    ["celebration-of-lights-concourse-2026", "25"],
    ["sunken-gardens-breakfast-with-santa-2026", "65"],
    ["the-ben-winter-wonderland-2026", "15"],
    ["ballet-pensacola-nutcracker-2026", null],
  ]) {
    // A research row claimed by its own wf_events id (Christmas Lane, SEO engine
    // 2026-12-11) renders through that database row merged with the research,
    // exactly as the live page does; the stub is the live row read that day
    // (price columns null, so the $10 can only come from the verified research).
    const dbRow = DB_PAGE_ROWS[slug] || null;
    const row = christmasEventPageRow(dbRow, dbRow?.slug || slug);
    const ld = row && eventJsonLd(row, { siteUrl: SITE, today: TODAY });
    ok(ld?.offers?.["@type"] === "Offer" && ld.offers.priceCurrency === "USD" && (expectPrice == null ? !("price" in ld.offers) : ld.offers.price === expectPrice), `${slug}: emits verified Offer (${expectPrice ? "$" + expectPrice : "no fabricated price"})`);
    ok(ld && jsonLdProblems(ld, slug).length === 0 && eventSchemaParityProblems(row, ld).length === 0, `${slug}: passes validator + parity`);
  }
}

// ── 8. Full corpus sweep across ALL dated CHRISTMAS_PUBLISHED_RESEARCH rows ─
{
  let dated = 0, withOffers = 0, freeOffers = 0, paidPrices = 0, withOrg = 0;
  const corpusProblems = [];
  for (const raw of CHRISTMAS_PUBLISHED_RESEARCH) {
    if (raw.season_undated || !raw.start_date) continue;
    dated += 1;
    const row = christmasPageRow(raw);
    const ld = eventJsonLd(row, { siteUrl: SITE, today: TODAY });
    if (!ld) { corpusProblems.push(`${raw.event_id}: returned null`); continue; }
    const jp = jsonLdProblems(ld, raw.event_id);
    if (jp.length) corpusProblems.push(...jp);
    const pp = eventSchemaParityProblems(row, ld);
    if (pp.length) corpusProblems.push(`${raw.event_id}: ${pp.join("; ")}`);
    if (ld.offers) {
      withOffers += 1;
      if (/\/api\/commerce\/go|\/api\/ticketmaster\/go/i.test(String(ld.offers.url || ""))) {
        corpusProblems.push(`${raw.event_id}: offers.url leaked affiliate redirect ${ld.offers.url}`);
      }
      if (ld.offers.price === "0") freeOffers += 1;
      else if (ld.offers.price != null) paidPrices += 1;
    }
    if (ld.organizer) {
      withOrg += 1;
      if (!validEventOrganizerName(ld.organizer.name)) {
        corpusProblems.push(`${raw.event_id}: invalid organizer ${JSON.stringify(ld.organizer)}`);
      }
    }
  }
  ok(dated >= 500, `corpus covers >= 500 dated Christmas research events (got ${dated})`);
  ok(corpusProblems.length === 0, `0 schema/parity/hygiene errors across all ${dated} dated events: ${corpusProblems.slice(0, 5).join(" | ")}`);
  ok(withOffers >= 355, `Event offers coverage floor holds (>= 355, got ${withOffers}/${dated})`);
  ok(freeOffers >= 170, `free Event offers coverage floor holds (>= 170, got ${freeOffers})`);
  ok(paidPrices >= 70, `paid numeric Event offers.price coverage floor holds (>= 70, got ${paidPrices})`);
  ok(withOrg >= 540, `verified named organizer coverage floor holds (>= 540, got ${withOrg}/${dated})`);
}

// ── 9. Negative parity controls (eventSchemaParityProblems MUST catch drift) ─
{
  const paid = base({ is_free: false, price_min: 30, official_ticket_url: "https://example.org/tix" });
  const paidLd = eventJsonLd(paid, { siteUrl: SITE, today: TODAY });
  const free = base({ is_free: true });
  const freeLd = eventJsonLd(free, { siteUrl: SITE, today: TODAY });

  ok(eventSchemaParityProblems(paid, { ...paidLd, organizer: { "@type": "Organization", url: "https://example.org" } }).length > 0, "negative control: parity catches nameless organizer");
  ok(eventSchemaParityProblems(paid, { ...paidLd, organizer: { "@type": "Organization", name: "Unknown" } }).length > 0, "negative control: parity catches generic Unknown organizer");
  ok(eventSchemaParityProblems(paid, { ...paidLd, isAccessibleForFree: true }).length > 0, "negative control: parity catches isAccessibleForFree on paid event");
  ok(eventSchemaParityProblems(free, { ...freeLd, offers: undefined }).length > 0, "negative control: parity catches missing Offer on free event");
  ok(eventSchemaParityProblems({ ...paid, ticket_status: "off_sale" }, { ...paidLd, offers: { ...paidLd.offers, availability: "https://schema.org/InStock" } }).length > 0, "negative control: parity catches InStock on off_sale event");
  ok(eventSchemaParityProblems(paid, { ...paidLd, image: ["https://www.gowayfind.com/api/photo?place=ChIJ123"] }).length > 0, "negative control: parity catches metered /api/photo image in Event JSON-LD");
  ok(eventSchemaParityProblems(paid, { ...paidLd, location: { ...paidLd.location, address: { ...paidLd.location.address, addressLocality: "Miami" } } }).length > 0, "negative control: parity catches mismatched location.address.addressLocality");
}

if (fails.length) {
  console.error("check-event-rich-results: FAIL");
  for (const f of fails) console.error("  - " + f);
  process.exit(1);
}
console.log(`check-event-rich-results: OK — ${pass} assertions (synthetic, live-fixture, and full Christmas research corpus verified; 0 nameless organizers, 0 fabricated prices)`);
