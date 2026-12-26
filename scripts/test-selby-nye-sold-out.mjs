#!/usr/bin/env node
// Selby Gardens New Year's Eve Gala sold-out accuracy (2026-12-23).
// Organizer page: "The New Year's Eve Gala is SOLD OUT."
// Locks: no ticket CTA on the NYE model or holiday cards, the Christmas
// research row is sold out, the permanent event slug stays, Asolo has no
// Christmas Day performance.
import { nyeModel } from "../lib/newYearsEve.js";
import { nyeHolidayTicketRows } from "../lib/newYearsEveHoliday.js";
import { CHRISTMAS_PUBLISHED_RESEARCH } from "../lib/christmasResearch.js";
import { occurrenceDatesFor } from "../lib/eventOccurrences.js";
import { ticketsUnavailable, noSaleKind } from "../lib/ticketAvailability.js";
import { eventDetailTicketAction } from "../lib/curatedEvents.js";

const fail = [];
let pass = 0;
const ok = (cond, msg) => { if (cond) pass++; else fail.push(msg); };

const today = "2026-12-23";
const model = nyeModel([], today, { now: new Date("2026-12-23T17:00:00Z") });
const gala = model.all.find((c) => c.id === "selby-gardens-nye-gala-2026");
ok(!!gala, "the NYE model still lists the Selby gala");
ok(gala?.soldOut === true && gala?.price === "Sold out", "the NYE listing says Sold out");
ok(!gala?.ticket, "the NYE listing has no ticket button");
ok(gala?.officialHref === "https://selby.org/dsc/dsc-special-events/new-years-eve", "the organizer page stays linked");
ok(gala?.jsonLd?.offers?.availability === "https://schema.org/SoldOut", "NYE JSON-LD marks the offer SoldOut");

const holiday = nyeHolidayTicketRows(model).find((r) => r.id === "selby-gardens-nye-gala-2026");
ok(holiday && !holiday.cta && holiday.price?.soldOut === true, "the holiday card shows Sold out and no buy button");

const research = CHRISTMAS_PUBLISHED_RESEARCH.find((r) => r.event_id === "selby-nye-gala-2026");
ok(!!research && research.slug === "selby-nye-gala-2026", "the permanent /florida-events/selby-nye-gala-2026 slug stays");
ok(research?.ticket_status === "sold_out" && ticketsUnavailable(research) && noSaleKind(research) === "sold_out",
  "the Christmas research row is sold out");
ok(eventDetailTicketAction(research, { today }) == null, "the event page ticket action is gone");
ok(!research?.official_ticket_url, "the research row no longer carries the Blackbaud ticket URL");

const asolo = CHRISTMAS_PUBLISHED_RESEARCH.find((r) => r.event_id === "asolo-wonderful-life-2026");
const asoloDays = occurrenceDatesFor(asolo) || [];
ok(asoloDays.length > 0 && !asoloDays.includes("2026-12-25"), "Asolo It's a Wonderful Life has no Christmas Day performance");
ok(asoloDays.includes("2026-12-26") && asoloDays.includes("2026-12-24"), "Asolo keeps Dec 24 and Dec 26");
ok(/December 25/.test(asolo?.schedule_note || ""), "the Asolo schedule note names the Christmas Day closure");

if (fail.length) {
  console.error("test-selby-nye-sold-out: FAIL");
  for (const f of fail) console.error("  - " + f);
  process.exit(1);
}
console.log(`test-selby-nye-sold-out: OK - ${pass} assertions; Selby gala sold out, Asolo dark on Dec 25`);
