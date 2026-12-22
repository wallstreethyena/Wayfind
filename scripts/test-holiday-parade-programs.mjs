// Verify the holiday parade schedules, maps, legacy routes and visitor notices.
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import nextConfig from "../next.config.js";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { christmasBrowseListings, filterChristmasBrowse, parseChristmasBrowseQuery } from "../lib/christmasBrowse.js";
import { browseTicketFields } from "../lib/christmasTickets.js";
import { christmasTopicCards, christmasTopicRows, christmasTopicMap } from "../lib/christmasTopicPages.js";
import { retiredChristmasEventTarget, christmasAwareEventBySlug, christmasEventPageRow } from "../lib/christmasEventPage.js";
import { handleCalendarRequest } from "../lib/eventCalendarRoute.js";
import { handleReminderRequest } from "../lib/eventReminderRoute.js";
import { christmasPlanItems } from "../lib/christmasPlan.js";
import { christmasStaticPhotos } from "../lib/christmasPlacePhotos.js";
import { eventCostSummary } from "../lib/eventVisitFacts.js";
import { eventJsonLd } from "../lib/curatedEvents.js";
import { appleDirectionsUrl, addressLine } from "../lib/placeWhere.js";
import { GULFPORT_ALIAS, GULFPORT_PARADE, gulfportListingRows, gulfportViewingPoint } from "../lib/gulfportParade.js";
import { eventMapPoint } from "../lib/eventLocation.js";

let pass = 0;
const fail = [];
const ok = (condition, message) => {
  if (condition) pass++;
  else fail.push(message);
};
const today = "2026-11-25";
const listings = christmasBrowseListings([], today);

const root = fileURLToPath(new URL("../", import.meta.url));
// The lodging lookup is independent of spectator directions.
const where = await loadComponent(root + "app/components/EventWhere.js", root, {
  sourceOverrides: new Map([[root + "app/components/EventStays.js", "export default function EventStays() { return null; }"]]),
});

function renderDirections(detail) {
  const html = renderToStaticMarkup(where.default({
    venue: detail.venue, address: addressLine(detail), drivingDestination: detail.driving_destination,
    directionsHref: appleDirectionsUrl(detail), lat: detail.lat, lng: detail.lng,
  }));
  return new JSDOM(html).window.document;
}

// The existing database edition had unannounced admission. The $5 is a
// separate donation for the chili vote and must never become a parade price.
{
  const id = "alafia-lighted-boat-parade-2026";
  const organizer = "https://www.alafiaboatparade.com/";
  const date = "2026-12-05";
  const row = {
    event_id: id, slug: id, event_name: "Alafia Lighted Boat Parade (42nd Annual)", source_url: organizer, official_event_url: organizer,
    city: "Riverview", state: "FL", venue: "Riverview Civic Center", address: "11020 Park Dr, Riverview, FL",
    lat: 27.8662698, lng: -82.3188605, year: 2026, category: "christmas", subcategory: "boat-parade",
    christmas_rail: "boat-parades", start_date: date, end_date: date, start_time: "16:00:00", end_time: "19:00:00",
    event_status: "scheduled", source_tier: 1, verification_confidence: "high", price_min: null, is_free: false,
  };
  const detail = christmasEventPageRow(row, id);
  const schema = eventJsonLd(detail);
  ok(/^free(?: admission)?$/i.test(detail.christmas_price_line || eventCostSummary(detail)) && schema.offers?.price === "0",
    "Alafia detail and Event markup give free spectator admission");
  ok(schema.startDate === date + "T16:00:00-05:00" && schema.endDate === date + "T19:00:00-05:00"
    && /first.*pass.*(?:around|about|approximately) 6/i.test(detail.schedule_note), "Alafia retains the 4–7 program and approximate first boat pass");
  ok(/First Baptist of Riverview.*8626 US Highway 301 South.*55 Rides shuttle/i.test(detail.parking_tip)
    && detail.address === row.address && schema.location.name === row.venue, "the shuttle address is distinct from the waterfront event venue");
  ok(/without registration|no registration/i.test(detail.card_hook) && /chili/i.test(detail.insider_tip)
    && /vot/i.test(detail.insider_tip) && /optional/i.test(detail.insider_tip) && /\$5/.test(detail.insider_tip), "spectators can watch without registration and choose the separate $5 chili vote");
  ok(detail.source_url === organizer && detail.official_event_url === organizer
    && [organizer, "https://hcfl.gov/events/alafia-lighted-boat-parade"].every(url => detail.parking_links.some(link => link.url === url)),
    "the original Rotary event source is preserved and both primary sources are linked");
  ok(/inside the Civic Center for photos with Santa/i.test(detail.schedule_note) && /food.*donation/i.test(detail.schedule_note),
    "the existing indoor Santa photos and donation-based food remain visible");
  const { ChristmasBrowseCard } = await loadComponent(root + "app/components/ChristmasBrowse.js", root);
  const browse = christmasBrowseListings([row], date);
  for (const topic of ["parades", "boat-parades"]) {
    const matching = christmasTopicCards(browse, topic, date).filter(card => card.id === id);
    const [card] = christmasTopicRows(matching, date, new Map(), browseTicketFields);
    ok(matching.length === 1 && card?.detailHref === "/florida-events/" + id, topic + " has exactly one Alafia listing linked to its existing detail");
    const doc = new JSDOM(renderToStaticMarkup(ChristmasBrowseCard({ card, today: date }))).window.document;
    ok(doc.querySelector(".xm-price")?.textContent === "Free", topic + " renders Free as the parade admission");
  }
}

// The database edition and the research edition describe one December parade.
// Keep old personal links working while presenting one public waterfront event.
{
  const canonical = "madeira-beach-festival-of-lights-holiday-boat-parade-2026";
  const legacy = "madeira-beach-festival-of-lights-boat-parade-2026";
  const href = "/florida-events/" + canonical;
  const night = "2026-12-12";
  const db = {
    event_id: canonical, slug: canonical, event_name: "Madeira Beach Festival of Lights Holiday Boat Parade (60th Annual)",
    start_date: night, end_date: night, start_time: "18:15:00", end_time: "21:00:00",
    event_status: "scheduled", category: "holiday", subcategory: "boat-parade", city: "Madeira Beach", state: "FL",
    source_tier: 2, verification_confidence: "high", venue: "ROC Park", address: "200 Rex Place, Madeira Beach, FL 33708",
    lat: 27.8048319, lng: -82.8000833, is_free: null,
  };
  const date = "2026-12-05";
  const detail = christmasEventPageRow(db, canonical);
  const schema = eventJsonLd(detail);
  ok(detail.slug === canonical && schema?.url.endsWith(href) && schema.offers?.price === "0", "the existing DB page has free parade admission");
  ok(schema.startDate === night + "T18:30:00-05:00" && schema.endDate === night + "T21:00:00-05:00",
    "the city lists the public parade from 6:30 to 9 Eastern");
  ok(retiredChristmasEventTarget(legacy) === canonical && !christmasEventPageRow(null, legacy),
    "the former research detail follows the existing permanent-redirect path");
  const timing = [detail.schedule_note, detail.insider_tip, detail.card_hook, detail.why_go].join(" ");
  ok(/skipper|captain|boater/i.test(timing) && /6:15/.test(timing) && /6:30/.test(timing)
    && /8:30/.test(timing) && /John[’']s Pass/i.test(timing), "the skipper window and approximate John’s Pass arrival stay distinct from the public start");
  ok(/Rex Place/i.test(detail.parking_tip) && /limited/i.test(detail.parking_tip) && /City Hall/i.test(detail.parking_tip)
    && /Archibald/i.test(detail.parking_tip) && /John[’']s Pass/i.test(detail.parking_tip) && /paid|pay.to.park|charge/i.test(detail.parking_tip),
    "the canonical page has the city’s parking options, with the two paid areas distinguished");
  const gallery = christmasStaticPhotos(detail.event_id);
  for (const filename of ["xm_29efca8868d88ab4.jpg", "ev_3913cff5cfc10052.jpg"]) {
    const photo = gallery.find(p => p.src.endsWith("/" + filename));
    ok(photo && /Richard Mc Neil.*CC BY 3\.0/.test(photo.credit) && photo.creditHref?.startsWith("https://commons.wikimedia.org/wiki/File:"),
      filename + " keeps its original attribution on the canonical edition");
  }
  const browse = christmasBrowseListings([db], date);
  for (const topic of ["parades", "boat-parades"]) {
    const cards = christmasTopicCards(browse, topic, date).filter(card => card.id === canonical || card.id === legacy);
    const [card] = christmasTopicRows(cards, date, new Map(), browseTicketFields);
    ok(cards.length === 1 && card?.detailHref === href && card.ticketRow.price.text === "Free", topic + " shows one free canonical Madeira parade");
  }
  const market = browse.find(row => row.id === "madeira-beach-merry-beach-market-2026");
  ok(market && market.detailHref !== href && !retiredChristmasEventTarget(market.id), "the Merry Beach Market keeps its separate edition and page");
  for (const day of ["2026-12-11", "2026-12-12"]) {
    const daily = filterChristmasBrowse(browse, parseChristmasBrowseQuery({ date: day }), date);
    const card = daily.find(item => item.id === market?.id);
    const schedule = card?.schedule?.title || "";
    ok(/Friday, December 11, 5 to 9 p\.m\./i.test(schedule) && /Saturday, December 12, 2 to 8 p\.m\./i.test(schedule)
      && !/boat parade.{0,30}6(?::00)?\s*p\.?m/i.test([schedule, card?.schedule_note, card?.hook, card?.take].join(" ")),
      day + " keeps both market sessions and the 2 p.m. Saturday opening without advertising a six o’clock parade");
  }
  const oldHref = "/florida-events/" + legacy;
  const oldCard = { id: legacy, kind: "event", detailHref: oldHref };
  const [olderSave] = christmasPlanItems([oldCard], [legacy]);
  ok(olderSave?.id === legacy && olderSave.detailHref === oldHref && retiredChristmasEventTarget(legacy) === canonical,
    "an old-only browse snapshot still opens its saved item through the public redirect");
  for (const saved of [legacy, canonical]) {
    const [item] = christmasPlanItems(browse, [saved]);
    ok(item?.id === saved && item.detailHref === href, "a saved " + saved + " still resolves under its own plan and vote key");
  }
  const { eventAlertState, pathMatchesKey } = await loadComponent(root + "lib/eventAlertsServer.js", root);
  const lookup = slug => christmasAwareEventBySlug(slug, { fetchRow: async id => id === canonical ? db : null });
  const options = { lookup, nowMs: Date.parse("2026-12-05T15:00:00Z"), siteUrl: "https://www.gowayfind.com" };
  // Existing subscriptions and calendar imports identify this outing by their original UID.
  const identities = [
    [legacy, "47a98923f96c843b920e746becebe7a08bd46e45f4c32086db882cb42a8866dc", "9c5fb09b0ac13c06a5d9d693d1a01dccedf2f2d55db2edbda65a234cb8ac6512"],
    [canonical, "75951a1dd1a8db84371466e1ae06168e551ecd894ed50b677df695d4ff251c54", "01adec4d32183d4e6e85c98ea5f79484f4f49522d23eb12b5f674c7b9d2534d5"],
  ];
  for (const [slug, reminderUid, calendarUid] of identities) {
    const second = slug === legacy ? canonical : legacy;
    const together = christmasPlanItems(browse, [slug, second]);
    ok(together.length === 1 && together[0].id === slug && together[0].detailHref === href, "both saved editions resolve once under the first plan key");
    const path = "/florida-events/" + slug;
    const state = await eventAlertState("wfe:" + slug, path, { loadRow: lookup, photos: false });
    ok(state.ok && state.path === path && pathMatchesKey("wfe:" + slug, path), "the existing alert key still resolves its own Madeira detail URL");
    for (const [route, handler, uid] of [["reminder", handleReminderRequest, reminderUid], ["calendar", handleCalendarRequest, calendarUid]]) {
      const url = new URL("/api/events/" + route, options.siteUrl);
      url.search = new URLSearchParams({ slug, night, remind: "eve" });
      const response = await handler(new Request(url), options);
      const ics = (await response.text()).replace(/\r?\n[ \t]/g, "");
      ok(response.status === 200 && ics.includes("UID:" + uid + "@gowayfind.com") && ics.includes(path)
        && ics.includes("DTSTART;TZID=America/New_York:20261212T183000"), route + " keeps the existing " + slug + " UID, URL and corrected clock");
    }
  }
}

// Safety Harbor's city calendar supplies both parade clocks and names the street without a numbered entrance.
{
  const id = "safety-harbor-holiday-parade-2026";
  const source = "https://www.cityofsafetyharbor.com/Calendar.aspx?EID=22352";
  const address = "Main Street, Safety Harbor, FL 34695";
  const detail = christmasEventPageRow(null, id);
  const schema = eventJsonLd(detail);
  ok(detail.slug === id && detail.official_event_url === source && detail.source_url === source, "Safety Harbor keeps the existing canonical listing and city calendar");
  ok(schema.startDate === "2026-12-05T10:00:00-05:00" && schema.endDate === "2026-12-05T11:30:00-05:00" && schema.offers.price === "0", "Safety Harbor publishes the free December 5 parade and city-confirmed Eastern times");
  ok(schema.location.address.streetAddress === address && schema.location.geo.latitude === 27.9907837 && schema.location.geo.longitude === -82.7081287 && !detail.driving_destination,
    "the parade keeps its original Main Street point without inventing a separate entrance");
  const directions = [...renderDirections(detail).querySelectorAll('a[href^="https://maps.apple.com/"]')];
  ok(directions.length === 3 && directions.every(a => new URL(a.href).searchParams.get("daddr") === address && new URL(a.href).searchParams.get("q") === "Main Street"), "address, map and preview all link to downtown Main Street");
  ok(detail.parking_links.some(link => link.label.includes("Downtown Parking Map") && link.url === "https://www.cityofsafetyharbor.com/DocumentCenter/View/5754/Safety-Harbor-Downtown-Parking-Map"), "Safety Harbor links the municipal parking PDF");
  const date = "2026-12-04";
  const cards = christmasTopicCards(christmasBrowseListings([], date), "parades", date).filter(card => card.id === id);
  const [listing] = christmasTopicRows(cards, date, new Map(), browseTicketFields);
  ok(cards.length === 1 && listing.detailHref === "/florida-events/" + id && listing.ticketRow.when === "Sat, Dec 5 · 10 AM to 11:30 AM" && listing.ticketRow.price.text === "Free", "the statewide parade card matches the canonical time window and cost");
  ok(/Santa closes the parade/.test(listing.hook) && !/unannounced|SHAMc/i.test(listing.schedule_note), "the card keeps Santa at the end and removes the outdated provisional clock");
}

// Gainesville's evening lights and kids' dance party must not supply parade clocks.
{
  const id = "a-very-gnv-holiday-parade-2026";
  const oldId = "gainesville-very-gnv-holiday-parade-2026";
  const source = "https://www.gainesvillefl.gov/Community-Pages/Community/Holiday-Parade";
  const db = {
    event_id: id, slug: id, event_name: "A Very GNV Holiday Parade and Holiday Lights Celebration",
    city: "Gainesville", state: "FL", year: "2026", category: "holiday", subcategory: "christmas-parade",
    start_date: "2026-12-05", end_date: "2026-12-05", start_time: "17:00:00", end_time: "20:00:00",
    venue: "University Avenue and City Hall Plaza", address: "200 E University Ave, Gainesville, FL 32601",
    source_tier: 1, verification_confidence: "high", event_status: "scheduled", card_hook: "Evening lights",
  };
  const date = "2026-12-01";
  const cards = christmasTopicCards(christmasBrowseListings([db], date), "parades", date).filter((c) => [id, oldId].includes(c.id));
  const listing = christmasTopicRows(cards, date, new Map(), browseTicketFields)[0];
  ok(cards.length === 1 && listing?.id === id && listing.name === "A Very GNV Holiday Parade" && listing.detailHref === "/florida-events/" + id, "one Gainesville parade listing links its canonical page");
  ok(listing?.ticketRow.when === "Sat, Dec 5 · 12 PM" && christmasTopicMap(cards, date).points.length === 1, "Gainesville shows a single noon parade card and map point");
  const detail = christmasEventPageRow(db, id);
  const schema = eventJsonLd(detail);
  ok(detail.event_name === listing?.name && detail.source_url === source && detail.official_event_url === source, "the Gainesville detail page uses the city's parade identity and primary source");
  ok(schema?.startDate === "2026-12-05T12:00:00-05:00" && schema.endDate === "2026-12-05" && schema.offers?.price === "0", "Gainesville structured data has a noon Eastern start and no evening parade ending");
  ok(/University Avenue from West Sixth Street to 620 E University Avenue/.test(detail.schedule_note)
    && /1:30 to 3 PM at Bo Diddley Plaza/.test(detail.schedule_note)
    && /5 to 8 PM at City Hall Plaza/.test(detail.schedule_note), "the full route, kids’ dance party and separate evening lights are identified");
  ok(retiredChristmasEventTarget(oldId) === id && christmasEventPageRow(null, oldId) === null, "the old Gainesville research URL redirects to the noon parade");
  const buildParades = christmasTopicCards(listings, "parades", today);
  for (const [research, canonical, clock] of [[oldId, id, "12:00:00"], ["kissimmee-festival-of-lights-parade-2026", "kissimmee-festival-of-lights-parade-2026", "19:30:00"]]) {
    const initial = buildParades.find((card) => card.id === research);
    ok(initial?.detailHref === "/florida-events/" + canonical && initial.start_time === clock, canonical + ": research-only build links to the verified public parade and shows the correct clock");
  }
}

// A former research ID collided with the live November lights row. Keep both
// public pages and prove that only the December program goes on the parade map.
{
  const paradeId = "kissimmee-festival-of-lights-parade-2026";
  const lightsId = "kissimmee-festival-of-lights-2026";
  const city = { city: "Kissimmee", state: "FL", year: "2026", event_status: "scheduled", source_tier: 1, verification_confidence: "high", timezone: "America/New_York" };
  const parade = { ...city, event_id: paradeId, slug: paradeId, event_name: "Kissimmee Festival of Lights Parade",
    start_date: "2026-12-12", venue: "Historic Downtown Kissimmee", address: "201 Lakeview Dr", end_time: "21:30:00" };
  const lights = { ...city, event_id: lightsId, slug: lightsId, event_name: "Kissimmee Festival of Lights & Tree Lighting",
    start_date: "2026-11-28", end_date: "2027-01-06", start_time: "18:30:00", is_free: true, tags: ["tree-lighting"], card_hook: "The tree lighting opens a season of nightly downtown lights.",
    schedule_note: "November 28 tree lighting. The downtown lights run nightly through January 6." };
  const inventory = christmasBrowseListings([lights, parade], today);
  const cards = christmasTopicCards(inventory, "parades", today).filter((card) => [paradeId, lightsId].includes(card.id));
  const rows = christmasTopicRows(cards, today, new Map(), browseTicketFields);
  ok(rows.length === 1 && rows[0].detailHref === "/florida-events/" + paradeId && rows[0].ticketRow.price?.text === "Free", "Kissimmee has one free December program in the statewide guide");
  ok(/Dec 12.*4 PM to 8:30 PM ET.*[Ff]estival.*4 to 7 PM.*[Pp]arade at 7:30 PM/.test(rows[0]?.ticketRow.when), "Kissimmee's parade card distinguishes the afternoon festival, parade start and end of the program");
  const lightingCard = inventory.find((card) => card.id === lightsId);
  ok(lightingCard?.christmasRail === "lights" && lightingCard.detailHref === "/florida-events/" + lightsId, "the separate Kissimmee lights page remains reachable in the lights directory");
  const lightingWhen = lightingCard && browseTicketFields(lightingCard, "2026-12-01").when;
  ok(lightingWhen?.includes("Jan 6") && /nightly from dusk/i.test(lightingWhen) && !/select|6:30/i.test(lightingWhen), "the lights list shows nightly displays without using the ceremony clock");
  const detail = christmasEventPageRow(parade, paradeId);
  const markup = eventJsonLd(detail);
  ok(detail.address === "101 Church Street, Kissimmee, FL 34741" && detail.place_id === null, "Kissimmee's meeting point is City Hall and does not inherit Lakefront Park");
  ok(["Broadway", "Sproule Street", "Church Street", "Stewart Avenue", "November 28"].every((word) => detail.insider_tip?.includes(word))
    && ["2 PM", "free", "SunRail", "Toho Square", "County Courthouse"].every((word) => detail.parking_tip?.includes(word)), "Kissimmee detail has the city route, free garages and closure time");
  ok(markup?.url.endsWith("/" + paradeId) && markup.startDate === "2026-12-12T19:30:00-05:00" && markup.endDate === "2026-12-12T20:30:00-05:00" && markup.offers?.price === "0", "Kissimmee's December structured data starts at the 7:30 PM parade (owner, 2026-12-11), ends with the program and is free");
  const lighting = christmasEventPageRow(lights, lightsId);
  const lightingMarkup = eventJsonLd(lighting);
  ok(/November 28.*6:30 to 9:30 PM ET.*7:45 PM/.test(lighting.insider_tip) && lighting.source_url.endsWith("/Tree-Lighting-Ceremony") && lightingMarkup?.url.endsWith("/" + lightsId) && lightingMarkup.startDate === "2026-11-28" && lightingMarkup.endDate === "2027-01-06", "Kissimmee's lights page keeps its November ceremony details and date-only season interval");
  ok(!retiredChristmasEventTarget(lightsId) && !retiredChristmasEventTarget(paradeId), "each Kissimmee URL remains its own canonical event");
}

// The Gulf-side fireworks cruise and the retired boat parade have no December 4
// program. Only the independently confirmed street parade is a recommendation.
{
  const cruise = "pensacola-beach-fireworks-cruise-2026";
  const canceled = "pensacola-beach-lighted-boat-parade-2026";
  const santa = "pensacola-beach-surfin-santa-parade-2026";
  const path = (slug) => "/florida-events/" + slug;
  const affected = new Set([cruise, canceled, santa]);
  const date = "2026-12-02";
  const hub = christmasBrowseListings([], date);
  const parades = christmasTopicCards(hub, "parades", date);
  for (const [name, cards] of [["Christmas hub", hub], ["parade collection", parades], ["parade map", christmasTopicMap(parades, date).points]]) {
    const local = cards.filter((card) => affected.has(card.id));
    ok(local.length === 1 && local[0].id === santa, name + " keeps one Surfin’ Santa and neither unsupported water event");
  }
  const santaSchema = eventJsonLd(christmasEventPageRow(null, santa));
  ok(santaSchema?.startDate === "2026-12-06T14:00:00-06:00" && santaSchema.offers?.price === "0", "Surfin’ Santa remains free at 2 PM Central on December 6");
  ok(christmasEventPageRow(null, cruise) === null && christmasEventPageRow(null, canceled) === null, "neither unsupported research row supplies an event or calendar reminder");

  const redirects = await nextConfig.redirects();
  const previous = redirects.filter((rule) => rule.source === path(canceled));
  ok(previous.length === 1 && previous[0].destination === "/christmas-in-florida/parades", "old parade bookmarks redirect to the statewide parade collection");
  ok(!redirects.some((rule) => rule.source === path(cruise)), "the cruise retains its own verification URL");

  const root = fileURLToPath(new URL("../", import.meta.url));
  const page = await loadComponent(root + "app" + path(cruise) + "/page.js", root);
  const doc = new JSDOM(renderToStaticMarkup(await page.default())).window.document;
  const warning = doc.querySelector("main").textContent;
  ok(new URL(page.metadata.alternates.canonical).pathname === path(cruise), "the cruise notice is self-canonical");
  ok(/November 27, 2026/i.test(warning) && /December 4/i.test(warning) && /no sailing|not confirmed|no confirmed/i.test(warning), "the notice distinguishes the operator date from the unconfirmed December listing");
  ok(/parade.{0,65}party.{0,40}2027/i.test(warning), "the notice explains when the boat parade and children's party return");
  ok(!/6:30\s*(?:p\.?m\.?|Central)|\$\d|\d+ Pensacola Beach (?:Blvd|Boulevard)/i.test(warning), "the unconfirmed listing gives no departure clock, ticket price or boarding address");
  const links = [...doc.querySelectorAll("a")];
  ok(links.some((a) => a.getAttribute("href") === "https://www.friskyboattours.com/frisky-mermaid-dolphin-cruise/fireworks-cruise/") && links.some((a) => a.getAttribute("href") === path(santa)), "the cruise notice links the operator schedule and the separate street parade");
  const structured = [...doc.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent).join("");
  ok(!/"@type"\s*:\s*"(?:Event|Offer)"/.test(structured) && !links.some((a) => /buy tickets|book now|book cruise/i.test(a.textContent) || /\/api\/(?:commerce|events\/reminder)/.test(a.href)), "the notice has no structured event, sale or calendar action");
}

// Preserve the Sarasota Bay event location while routing spectators to the City's park.
{
  const id = "sarasota-holiday-boat-parade-of-lights-2026";
  const row = {
    event_id: id, slug: id, event_name: "Sarasota Holiday Boat Parade of Lights",
    editorial_summary: "The 39th annual Holiday Boat Parade of Lights on Sarasota Bay.",
    city: "Sarasota", state: "FL", event_status: "scheduled", venue: "Sarasota Bay / Bayfront Park & Marina Jack",
    address: "2 Marina Plaza, Sarasota, FL 34236", lat: 27.33304611, lng: -82.54572917,
    start_date: "2026-12-12", end_date: "2026-12-12", start_time: null, timezone: "America/New_York",
  };
  const detail = christmasEventPageRow(row, id);
  const schema = eventJsonLd(detail);
  ok(/40th/i.test(detail.editorial_summary) && !/39th/i.test(detail.editorial_summary) && schema?.description === detail.editorial_summary, "the Sarasota reader and search descriptions show the city’s 40th edition");
  ok(schema?.startDate === "2026-12-12T18:00:00-05:00" && schema.endDate === "2026-12-12T21:00:00-05:00", "the Sarasota city program runs 6 to 9 PM Eastern on December 12");
  ok(/City of Sarasota.*6 to 9 p.m. Eastern/.test(detail.schedule_note) && /Visit Sarasota County.*6:30 to 8:30 p.m./.test(detail.schedule_note) && /Neither.*first-boat/.test(detail.schedule_note), "the two published windows do not promise a boat passage time");
  ok(detail.is_free && /shore.*free/i.test(detail.card_hook) && /if you would like to donate/.test(detail.insider_tip) && /dinner at Marina Jack, reserve a table in advance/.test(detail.insider_tip), "free public viewing, optional donation and reserved dining are distinct");
  ok(schema.location.name === "Sarasota Bay" && !schema.location.address.streetAddress && schema.location.geo.latitude === row.lat && schema.location.geo.longitude === row.lng, "the waterfront event keeps its own location without a restaurant street address");
  const park = "Bayfront Island Park";
  const address = "5 Bayfront Drive, Sarasota, FL 34236";
  const drive = new URL(appleDirectionsUrl(detail));
  ok(detail.viewing_label.includes(park + ", " + address) && drive.searchParams.get("q") === park && drive.searchParams.get("daddr") === address, "the header and Apple Maps link name the public shore address");
  ok(detail.driving_destination.lat === 27.3310489 && detail.driving_destination.lng === -82.5449753, "the route preview uses the City’s park point");
  const doc = renderDirections(detail);
  const links = [...doc.querySelectorAll('a[href^="https://maps.apple.com/"]')];
  ok(links.length === 3 && links.every(link => link.href === drive.href) && doc.querySelector("#event-route")?.getAttribute("aria-label") === "Driving route to " + park, "all three reader directions and the route planner use the same park");
  const manatee = christmasEventPageRow(null, "manatee-river-boat-parade-2026");
  ok(retiredChristmasEventTarget("sarasota-holiday-boat-parade-2026") === id && manatee && !manatee.driving_destination && manatee.city !== detail.city, "the Sarasota alias and the separate Manatee River parade retain their own identities");
}

// The route is the map marker. A separate land destination is the spectator's drive.
{
  const id = "palm-coast-holiday-boat-parade-2026";
  const researchId = "palm-coast-boat-parade-2026";
  const starlightId = "palm-coast-starlight-parade-2026";
  const boat = { event_id: id, slug: id, event_name: "Palm Coast Holiday Boat Parade", venue: "Intracoastal Waterway, Cochise Waterway/North Cut to Grand Haven Gazebo",
    city: "Palm Coast", state: "FL", county: "Flagler", start_date: "2026-12-05", end_date: "2026-12-05", lat: 29.557924, lng: -81.176661,
    start_time: "17:00:00", end_time: "20:00:00", event_status: "scheduled", source_tier: 1, verification_confidence: "high" };
  const detail = christmasEventPageRow(boat, id);
  const landing = new URL(appleDirectionsUrl(detail));
  const address = "150 Waterfront Park Road, Palm Coast, FL 32137";
  ok(landing.hostname === "maps.apple.com" && landing.searchParams.get("q") === "Waterfront Park" && landing.searchParams.get("daddr") === address && landing.searchParams.get("dirflg") === "d", "Palm Coast Apple driving link opens the named public viewing park");
  ok(detail.driving_destination.lat === 29.5589218 && detail.driving_destination.lng === -81.1758554, "the driving point is the official park map location");
  ok(detail.venue === boat.venue && eventMapPoint(detail).lat === boat.lat && eventMapPoint(detail).lng === boat.lng && !detail.place_id, "the parade keeps its own route and coordinates");
  const schema = eventJsonLd(detail);
  ok(schema.startDate === "2026-12-05T18:00:00-05:00" && schema.endDate === "2026-12-05" && schema.location.geo.latitude === boat.lat && schema.location.geo.longitude === boat.lng, "the event markup uses the departure clock and event geometry");
  ok(/depart.*Cochise Waterway.*North Cut.*6 PM Eastern/.test(detail.schedule_note) && /no passing time/.test(detail.schedule_note), "the 6 PM departure is distinct from passage at the viewing areas");
  ok(/Waterfront Park.*St. Joe Walkway Trailhead.*beneath the Hammock Dunes Bridge.*across from European Village/.test(detail.insider_tip) && !/ends.*8|shuttle/i.test(detail.schedule_note + detail.insider_tip), "both spectator sites are identified without an unverified finish or shuttle");
  ok(/added 100 parking spaces.*Allow time to find a space/.test(detail.parking_tip), "the parking tip explains the city expansion and advises allowing time on parade night");

  const dated = "2026-12-03";
  const liveCard = christmasTopicCards(christmasBrowseListings([boat], dated), "parades", dated).find((card) => card.id === id);
  const researchCard = christmasTopicCards(christmasBrowseListings([], dated), "parades", dated).find((card) => card.id === researchId);
  ok(liveCard?.lat === boat.lat && liveCard.lng === boat.lng && liveCard.start_time === "18:00:00", "the statewide DB-backed card retains the event pin and departure");
  ok(researchCard?.lat === 29.5579243 && researchCard.lng === -81.1766609 && researchCard.start_time === "18:00:00", "the research-only card retains its own original map point and departure");
  ok(retiredChristmasEventTarget(researchId) === id && !retiredChristmasEventTarget(starlightId), "the boat alias and distinct Starlight URL retain their destinations");
  const star = christmasEventPageRow({ ...boat, event_id: starlightId, slug: starlightId, event_name: "Palm Coast Starlight Parade", venue: "Central Park in Town Center", start_date: "2026-12-12", end_date: "2026-12-12", lat: 29.4852592, lng: -81.2079697, end_time: null }, starlightId);
  ok(!star.driving_destination && /Santa.*4 to 5 PM Eastern.*December 12.*Starlight Parade starts at 6 PM/.test(star.schedule_note) && !/Waterfront Park/.test(appleDirectionsUrl(star)), "Starlight retains its own destination and distinguishes Santa from its parade");
  ok(star.address?.startsWith("975 Central Ave.") && star.official_event_url?.endsWith("/2026-starlight-parade") && star.schedule_note?.includes("close at 5 PM") && /Flagler Palm Coast High School.*accessible spaces on Central Avenue/.test(star.parking_tip), "Starlight uses the city arrival facts without changing the separate boat parade");
  ok(star.pairing_event?.slug === "fantasy-lights-festival-palm-coast-2026" && !detail.pairing_event, "the Starlight pairing links the existing Town Center lights event");

  const doc = renderDirections(detail);
  ok(doc.querySelector('a[href="#event-route"]')?.textContent.includes("Plan your drive to Waterfront Park") && doc.querySelector("#event-route")?.getAttribute("aria-label") === "Driving route to Waterfront Park", "the primary control names the park and jumps to its driving planner");
  const mapLinks = [...doc.querySelectorAll('a[href^="https://maps.apple.com/"]')];
  ok(mapLinks.length === 3 && mapLinks.every((link) => link.href === landing.href) && mapLinks.some((link) => link.textContent.includes(address)), "phone address link, Apple button and planner fallback all use the same named address");
}


{
  const id = "panama-city-beach-christmas-parade-pier-park-2026";
  const researchId = "pcb-optimist-christmas-parade-2026";
  const source = "https://optimistpcb.org/christmas-parade/";
  const row = { event_id: id, slug: id, event_name: "Panama City Beach Christmas Parade at Pier Park", city: "Panama City Beach", state: "FL", county: "Bay", start_date: "2026-12-12", start_time: "17:00:00", venue: "Pier Park", source_url: source, official_event_url: source, event_status: "scheduled", source_tier: 1, verification_confidence: "high" };
  const detail = christmasEventPageRow(row, id);
  const dated = "2026-12-09";
  const cards = christmasTopicCards(christmasBrowseListings([row], dated), "parades", dated);
  const copies = cards.filter((card) => card.id === id || card.id === researchId);
  ok(copies.length === 1 && copies[0].id === id && retiredChristmasEventTarget(researchId) === id && !retiredChristmasEventTarget(id), "Pier Park research URL redirects only toward the original database permalink");
  ok(detail.slug === id && detail.start_time?.startsWith("17:00") && detail.end_time == null && detail.is_free !== true && detail.official_event_url === source, "Pier Park keeps the exact organizer and start without guessing an end time or free entry");
}

{
  const db = { event_id: GULFPORT_PARADE, slug: GULFPORT_PARADE, event_name: "Gulfport Boat Parade",
    state: "FL", city: "Gulfport", event_status: "scheduled", is_free: true, start_date: "2026-12-12",
    start_time: "18:00:00", source_tier: 1, verification_confidence: "high", category: "holiday",
    address: "Boca Ciega Yacht Club, Gulfport, FL", source_url: "https://sailbcyc.org/ChristmasBoatParade" };
  const alt = { ...db, event_id: GULFPORT_ALIAS, slug: GULFPORT_ALIAS, end_time: "20:30:00" };
  const [one, two] = gulfportListingRows([alt, db]);
  ok(one === db && !two, "only the reviewed pair folds on the event feed");
  ok(gulfportListingRows([alt])[0] === alt, "never lose the only available record");
  for (const change of [{start_time:"19:00:00"},{event_status:"cancelled"},{is_free:false},{city:"Tampa"},{official_ticket_url:"https://example.org"}]) {
    ok(gulfportListingRows([db,{...alt,...change}]).length === 2, "conflict blocks merging: " + JSON.stringify(change));
  }
  const day = "2026-12-11";
  const cards = christmasBrowseListings([db,alt],day).filter(c=>[db.slug,alt.slug].includes(c.id));
  ok(cards.length === 1 && cards[0].id === db.slug, "one Christmas card for Gulfport");
  const detail = christmasEventPageRow(gulfportViewingPoint(db),db.slug);
  ok(detail.address === "5500 Shore Blvd S" && detail.venue === "Gulfport Beach waterfront" &&
    detail.last_verified_at === day && detail.schedule_note.includes("Municipal Marina"), "Gulfport distinguishes launch from public viewing");
  ok(detail.is_free && !detail.official_ticket_url && detail.end_time === "20:30:00", "no paid parade or invented ticket");
  const legacy = await christmasAwareEventBySlug(alt.slug,{fetchRow: async slug=>slug===db.slug ? db : null});
  ok(legacy?.slug === alt.slug && legacy?.address === detail.address, "old calendars keep their IDs and get the new directions");
}

if (fail.length) {
  console.error("test-holiday-parade-programs: FAIL");
  for (const message of fail) console.error("  - " + message);
  process.exit(1);
}
console.log(`test-holiday-parade-programs: OK - ${pass} assertions`);
