// Verify the holiday parade schedules, maps, legacy routes and visitor notices.
import { fileURLToPath } from "node:url";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import nextConfig from "../next.config.js";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { christmasBrowseListings } from "../lib/christmasBrowse.js";
import { browseTicketFields } from "../lib/christmasTickets.js";
import { christmasTopicCards, christmasTopicRows, christmasTopicMap } from "../lib/christmasTopicPages.js";
import { retiredChristmasEventTarget, christmasEventPageRow } from "../lib/christmasEventPage.js";
import { eventJsonLd } from "../lib/curatedEvents.js";

let pass = 0;
const fail = [];
const ok = (condition, message) => {
  if (condition) pass++;
  else fail.push(message);
};
const today = "2026-11-25";
const listings = christmasBrowseListings([], today);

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
  for (const [research, canonical, clock] of [[oldId, id, "12:00:00"], ["kissimmee-festival-of-lights-parade-2026", "kissimmee-festival-of-lights-parade-2026", "16:00:00"]]) {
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
  ok(markup?.url.endsWith("/" + paradeId) && markup.startDate === "2026-12-12T16:00:00-05:00" && markup.endDate === "2026-12-12T20:30:00-05:00" && markup.offers?.price === "0", "Kissimmee's December structured data agrees on hours and free admission");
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

// A dated database row still carried last year's edition in its description.
{
  const id = "sarasota-holiday-boat-parade-of-lights-2026";
  const row = {
    event_id: id, slug: id, event_name: "Sarasota Holiday Boat Parade of Lights",
    editorial_summary: "The 39th annual Holiday Boat Parade of Lights on Sarasota Bay.",
    city: "Sarasota", state: "FL", event_status: "scheduled",
    start_date: "2026-12-12", end_date: "2026-12-12",
    start_time: null, timezone: "America/New_York",
  };
  const detail = christmasEventPageRow(row, id);
  const schema = eventJsonLd(detail);
  ok(/40th/i.test(detail.editorial_summary) && !/39th/i.test(detail.editorial_summary) && schema?.description === detail.editorial_summary, "the Sarasota reader and search descriptions show the city’s 40th edition");
  ok(schema?.startDate === "2026-12-12T18:00:00-05:00" && schema.endDate === "2026-12-12", "the Sarasota Bay parade starts December 12 at 6 PM Eastern with no assumed end time");
}

if (fail.length) {
  console.error("test-holiday-parade-programs: FAIL");
  for (const message of fail) console.error("  - " + message);
  process.exit(1);
}
console.log(`test-holiday-parade-programs: OK - ${pass} assertions`);
