#!/usr/bin/env node
// scripts/test-event-ticketmaster-exact.mjs — locks lib/eventTicketmasterExact.js:
// games and shows whose ticket field pays nothing get the exact Ticketmaster
// event, through /api/ticketmaster/go, only until that performance has passed.
import { EVENT_TICKETMASTER_EXACT, eventTicketmasterExactUrl } from "../lib/eventTicketmasterExact.js";
import { eventDetailTicketAction } from "../lib/curatedEvents.js";

let failed = 0;
const ok = (c, m) => { if (c) console.log("  ok  " + m); else { failed++; console.error("FAIL  " + m); } };

for (const [id, nights] of Object.entries(EVENT_TICKETMASTER_EXACT)) {
  ok(Array.isArray(nights) && nights.length > 0, `${id}: has a matched performance`);
  for (const n of nights) {
    ok(/^\d{4}-\d{2}-\d{2}$/.test(n.date), `${id}: date ${n.date}`);
    ok(/^https:\/\/www\.ticketmaster\.com\/(?:[a-z0-9-]+\/)?event\/[A-Za-z0-9_-]+$/.test(n.url), `${id}: exact Ticketmaster event page, no query`);
    ok(!/parking|club-pass|vip-upgrade|standing-room|intermezzo|pit-pass|pit-party|green-room|lounge|fanfest/i.test(n.url), `${id}: the game or show, not an add-on listing`);
    // LESSONS 2026-12-12: a Z7r9j catalog id is a venue's own ticketing system listed on
    // Ticketmaster, not Ticketmaster selling the seat, so it earns nothing through Impact.
    ok(!/\/event\/Z7r9j/.test(n.url), `${id}: Ticketmaster sells it (not a Z7r9j catalog listing)`);
  }
}

const jag = "jacksonville-jaguars-vs-pittsburgh-steelers-2026";
ok(eventTicketmasterExactUrl(jag, "2026-12-12").includes("2200646A91FD4D8B"), "Jaguars game opens its own Ticketmaster event");
ok(eventTicketmasterExactUrl(jag, "2026-12-15") === null, "no link once the game has passed");
ok(eventTicketmasterExactUrl("wfc:" + jag, "2026-12-12") !== null, "wfc: ids resolve");
ok(eventTicketmasterExactUrl("not-a-row", "2026-12-12") === null, "unknown id gives nothing");
ok(eventTicketmasterExactUrl("__proto__", "2026-12-12") === null, "prototype keys give nothing");

const row = { event_id: jag, start_date: "2026-12-14", end_date: null, official_ticket_url: "https://www.jaguars.com/schedule/2026/", link_ok: true };
const a = eventDetailTicketAction(row, { today: "2026-12-12" });
ok(a && a.kind === "affiliate" && a.provider === "ticketmaster", "event page buy button is the Ticketmaster affiliate, not the team schedule page");
ok(a && /^\/api\/ticketmaster\/go\?/.test(a.href), "the button goes through /api/ticketmaster/go");
ok(a && !a.href.includes("jaguars.com"), "the team schedule page is no longer the button");
const sold = eventDetailTicketAction({ ...row, ticket_status: "sold_out" }, { today: "2026-12-12" });
ok(sold === null, "sold out still shows no buy button");

// 2026-12-12 second pass: the Christmas shows live in lib/christmasTicketmaster.js
// (read first by the event page and by the Christmas page card), so a show is
// never in both tables, and the event page still opens Ticketmaster.
const { CHRISTMAS_TICKETMASTER } = await import("../lib/christmasTicketmaster.js");
for (const id of Object.keys(EVENT_TICKETMASTER_EXACT)) ok(!CHRISTMAS_TICKETMASTER[id], `${id}: in one Ticketmaster table only`);
for (const [id, day, want] of [
  ["trans-siberian-orchestra-orlando-2026", "2026-12-12", "2200650DC5CE36DD"],
  ["trans-siberian-orchestra-jacksonville-2026", "2026-12-12", "2200651CB8B35463"],
  ["maroon-5-hollywood-2026", "2026-12-29", "0D006532A41B91DA"],
  // 2026-12-22 global pass
  ["jim-gaffigan-new-years-eve-orlando-2026", "2026-12-22", "22006490B377812E"],
  ["monster-jam-tampa-2027", "2026-12-22", "0D006503A65E57EA"],
  ["monster-jam-tampa-2027", "2027-02-14", "0D006503A66257F2"],
  ["ufc-337-orlando-2027", "2026-12-22", "22006587A8DD2698"],
  ["delray-beach-open-2027", "2027-02-17", "0D0064F7768223CC"],
  ["miami-open-2027", "2027-03-20", "0D00651AD3A8B44D"],
  ["slavas-snowshow-fort-lauderdale-2026", "2027-01-02", "0D00652F8D07480E"],
  // 2026-12-24 sweep
  ["cinderella-united-european-ballet-fort-lauderdale-2026", "2026-12-26", "0D006494EA25FBBA"],
  ["cirque-musica-holiday-wonderland-fort-lauderdale-2026", "2026-12-27", "0D0064E2C31186D7"],
  ["jen-kramer-magical-holiday-show-fort-lauderdale-2026", "2026-12-28", "0D0064D9B4F89933"],
  ["christmas-family-ball-fort-lauderdale-2026", "2026-12-29", "0D00654DCBF79DE4"],
  ["grahame-lesh-and-friends-fort-lauderdale-2026", "2026-12-31", "0D006506C0B0796D"],
  ["jim-gaffigan-everything-is-wonderful-estero-2026", "2026-12-30", "0D0064948D346648"],
  ["clash-at-daytona-2027", "2027-02-13", "220064EDB5074039"],
]) {
  const r = { event_id: id, start_date: day, end_date: null, official_ticket_url: "https://www.example-venue.com/tickets", link_ok: true };
  const t = eventDetailTicketAction(r, { today: day });
  ok(t && t.provider === "ticketmaster" && /^\/api\/ticketmaster\/go\?/.test(t.href) && t.href.includes(want), `${id}: event page opens its exact Ticketmaster event on ${day}`);
}
ok(eventTicketmasterExactUrl("maroon-5-hollywood-2026", "2026-12-30") === null, "Maroon 5: nothing once both nights have passed");

if (failed) { console.error(`\ntest-event-ticketmaster-exact: ${failed} failure(s)`); process.exit(1); }
console.log("\ntest-event-ticketmaster-exact: OK");
