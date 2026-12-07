// Verify dated seller inventory on the Christmas hub against its public ticket
// models, structured data and three rendered card layouts.
import assert from "node:assert/strict";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { JSDOM } from "jsdom";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { christmasBrowseListings } from "../lib/christmasBrowse.js";
import { attachBrowseTickets, browseTicketFields, christmasFeaturePick, christmasTicketsModel, christmasTicketsSchema, christmasTopPicks } from "../lib/christmasTickets.js";

const today = "2026-12-03";
const listings = christmasBrowseListings([], today);
const deals = new Map([[39, { id: 39, link_ok: true, active: true }]]);
const jollywood = {
  ...listings.find((card) => card.id === "jollywood-nights-2026"),
  official_ticket_url: "https://disneyworld.disney.go.com/events-tours/hollywood-studios/disney-jollywood-nights/",
  ticketed: true, image: "/event.jpg", detailHref: "/florida-events/jollywood-nights-2026",
};
const mickey = {
  ...listings.find((card) => card.id === "mvmcp-2026"),
  ticket_status: "sold_out", image: "/mickey.jpg", detailHref: "/florida-events/mickeys-very-merry-christmas-party-2026",
};
const expected = "December 5 is sold out at Undercover Tourist.";
const current = browseTicketFields(jollywood, today, deals);
assert.equal(current.price.text, expected);
assert.match(current.when, /next Dec 5.*7:30 PM to 12:30 AM/);
assert.equal(current.cta.label, "Check other dates");
const tracked = new URL(current.cta.href, "https://www.gowayfind.com");
assert.equal(tracked.searchParams.get("offer"), "39");
assert.equal(tracked.searchParams.get("provider"), "undercover_tourist");
assert.equal(tracked.searchParams.get("content"), jollywood.id);

for (const [visit, night] of [["2026-12-05", 5], ["2026-12-06", 7], ["2026-12-11", 12], ["2026-12-18", 19], ["2026-12-20", 21], ["2026-12-22", 23]]) {
  const fields = browseTicketFields(jollywood, visit, deals);
  assert.equal(fields.price.text, "December " + night + " is sold out at Undercover Tourist.");
  assert.equal(fields.cta.label, "Check other dates");
}
for (const visit of ["2026-11-27", "2026-12-13", "2026-12-24"]) {
  const fields = browseTicketFields(jollywood, visit, deals);
  assert.equal(fields.price.kind, "from");
  assert.equal(fields.cta.label, "Get Tickets");
  const unmarkedSchema = christmasTicketsSchema(christmasTicketsModel([jollywood], visit, { dealsById: deals })).itemListElement[0].item;
  assert.equal(unmarkedSchema.offers.price, fields.price.amount);
  assert.equal(unmarkedSchema.offers.availability, undefined);
}
const organizer = browseTicketFields(jollywood, today);
assert.equal(organizer.cta.kind, "organizer");
assert.equal(organizer.cta.href, jollywood.official_ticket_url);
assert.equal(organizer.price.text, expected);
const unmapped = browseTicketFields({ ...jollywood, id: "another-holiday-show" }, today, deals);
assert.equal(unmapped.price.kind, "from");
assert.equal(unmapped.cta.kind, "organizer");
const control = christmasTicketsModel([{ ...jollywood, id: "another-holiday-show" }], today);
assert.equal(christmasTicketsSchema(control).itemListElement[0].item.offers.availability, "https://schema.org/InStock");
const wholeParty = browseTicketFields(mickey, today, deals);
assert.match(wholeParty.price.text, /All 2026 party dates are sold out/);
assert.equal(wholeParty.cta, null);
assert.equal(browseTicketFields({ ...mickey, ticket_status: "on_sale" }, today, deals).price.kind, "from");

const model = christmasTicketsModel([jollywood, mickey], today, { dealsById: deals });
assert.equal(model.rows.length, 1);
const mainRow = model.rows[0];
const schema = christmasTicketsSchema(model).itemListElement[0].item;
assert.equal(schema.eventStatus, "https://schema.org/EventScheduled");
assert.equal(schema.offers, undefined);
assert.match(schema.description, /next Dec 5/);
assert.ok(schema.description.includes(expected));
assert.ok(!schema.description.includes("$169"));
// A pick whose next night is sold out at the seller stays an option but never
// leads: bookable partner picks (priced or not) come first (2026-12-06).
const unpriced = { ...mainRow, id: "another-ticket", city: "Tampa", price: { kind: "note", text: "Check ticket price" }, cta: { ...mainRow.cta, href: "/api/commerce/go?offer=another" } };
const priced = { ...mainRow, id: "priced-ticket", city: "St. Augustine", price: { kind: "from", amount: 43, text: "$43" }, cta: { ...mainRow.cta, href: "/api/commerce/go?offer=priced" } };
const ordered = christmasTopPicks({ rows: [mainRow, unpriced, priced] });
assert.deepEqual(ordered.map((r) => r.id), ["priced-ticket", "another-ticket", jollywood.id]);
// Still the first pick when nothing bookable is left to show ahead of it.
const picks = christmasTopPicks({ rows: [mainRow] });
assert.equal(picks[0].id, jollywood.id);
const feature = christmasFeaturePick([jollywood], jollywood.id, today, deals);
assert.equal(feature.price.text, expected);
assert.equal(feature.cta.label, "Check other dates");

const root = new URL("..", import.meta.url).pathname;
const load = (name) => loadComponent(new URL("../app/components/" + name + ".js", import.meta.url).pathname, root);
const { TopPicks } = await load("ChristmasTickets");
const { ChristmasBrowseCard } = await load("ChristmasBrowse");
const { default: Weekend } = await load("ChristmasWeekendRow");
const { cards } = attachBrowseTickets({ cards: [jollywood, mickey] }, [jollywood, mickey], today, deals);
const render = (component, props) => new JSDOM(renderToStaticMarkup(createElement(component, props))).window.document;
const weekendDoc = render(Weekend, { initial: { window: ["2026-12-04", "2026-12-06"], groups: [{ id: "theme-parks", label: "Theme parks", cards }] } });
const top = render(TopPicks, { picks }).querySelector('[data-rank="1"]');
const result = render(ChristmasBrowseCard, { card: cards[0], today }).querySelector("article");
const [weekendJollywood, weekendMickey] = weekendDoc.querySelectorAll(".xw-tile");
for (const placement of [top, result, weekendJollywood]) {
  assert.ok(placement.textContent.includes(expected));
  assert.ok(!placement.textContent.includes("$169"));
  const button = [...placement.querySelectorAll("a")].find((link) => link.textContent.trim() === "Check other dates");
  assert.ok(button?.getAttribute("href")?.includes("offer=39"));
  assert.match(button.getAttribute("rel"), /sponsored/);
}
assert.match(weekendJollywood.querySelector(".xw-buy").getAttribute("href"), /surface=christmas_weekend/);
assert.match(weekendMickey.textContent, /All 2026 party dates are sold out/);
assert.equal(weekendMickey.querySelector(".xw-buy"), null);
assert.ok(weekendMickey.querySelector('a[href="' + mickey.detailHref + '"]'));
const noButton = { ...cards[0], ticketRow: { ...current, cta: null } };
const fallbackTile = render(Weekend, { initial: { groups: [{ id: "theme-parks", label: "Theme parks", cards: [noButton] }] } }).querySelector(".xw-tile");
assert.ok(fallbackTile.textContent.includes(expected));
assert.equal(fallbackTile.querySelector(".xw-buy"), null);
console.log("test-jollywood-ticket-status: OK");
