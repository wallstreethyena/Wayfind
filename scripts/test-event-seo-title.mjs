// Event page search titles lead with the date and "Free" when entry is free
// (SEO engine 2026-11-20). Facts from the row only: no date, no date; unknown
// price, no price word; sold out says so; the page uses the shared function.
import { readFileSync } from "node:fs";
import { eventSeoTitle, eventSeoDates, eventIsFree, eventSeoTime, eventSearchLead } from "../lib/eventSeoTitle.js";

let pass = 0; const fail = [];
const ok = (c, m) => { if (c) pass++; else fail.push(m); };

const free = { event_name: "Coral Gables Christmas Tree Lighting and Holiday Park", year: "2026", start_date: "2026-12-04", end_date: "2026-12-04", city: "Coral Gables", is_free: true };
ok(eventSeoTitle(free) === "Coral Gables Christmas Tree Lighting and Holiday Park 2026: Dec 4, Free", "free one day event: date and Free, city not repeated (got " + eventSeoTitle(free) + ")");
ok(eventSeoTitle({ event_name: "Kris Kringle Village", year: "2026", start_date: "2026-11-28", end_date: "2026-12-20", city: "Bonita Springs", is_free: true }) === "Kris Kringle Village 2026: Nov 28 to Dec 20 in Bonita Springs, Free", "free run: range and city");
ok(/: Sold Out, Dates & Nearby Options$/.test(eventSeoTitle({ event_name: "Mickey's Very Merry Christmas Party", year: "2026", start_date: "2026-11-08", ticket_status: "sold_out" })), "sold out says so, never Tickets");
ok(/, Tickets & Times$/.test(eventSeoTitle({ event_name: "Grilled Cheese Festival", start_date: "2026-11-21", city: "North Port", price_min: 15, is_free: false })), "a paid event says Tickets");
const unknown = eventSeoTitle({ event_name: "DeLand Christmas Boat Parade", year: "2026", start_date: "2026-12-06", city: "DeLand" });
ok(unknown === "DeLand Christmas Boat Parade 2026: Dec 6, Times & Details", "unknown price: no price word, exact title (got " + unknown + ")");
ok(!/\d/.test(eventSeoTitle({ event_name: "No Date Fair", city: "Ocala", is_free: true }).replace("No Date Fair", "")), "no date on the row: no date in the title");
ok(eventSeoTitle({ event_name: "W", christmas_watchlist: true }) === "W: Dates & What to Know", "a watchlist twin never claims dates");
ok(/Free Entry$/.test(eventSeoTitle({ event_name: "Park Fest", start_date: "2026-12-01", admission_offer: "free_admission_paid_activities" })), "free entry with paid extras says Free Entry");
// 2026-11-25: a one night event adds its start time; a multi night run never does; no time on the row, no time.
const parade = eventSeoTitle({ event_name: "Ocala Christmas Parade", year: "2026", start_date: "2026-12-12", end_date: "2026-12-12", start_time: "17:30:00", city: "Ocala", is_free: true });
ok(parade === "Ocala Christmas Parade 2026: Dec 12, 5:30 PM, Free", "one night: date, start time, Free (got " + parade + ")");
ok(!/PM|AM/.test(eventSeoTitle({ event_name: "Zoo Lights", year: "2026", start_date: "2026-11-20", end_date: "2027-01-03", start_time: "18:00:00", price_min: 30 })), "a run of dates gets no single time");
ok(eventSeoTime("18:00:00") === "6 PM" && eventSeoTime("00:15") === "12:15 AM" && eventSeoTime("12:00:00") === "12 PM", "clock labels");
ok(eventSeoTime("25:00") === null && eventSeoTime("") === null && eventSeoTime("7pm") === null, "a malformed time is dropped, never guessed");
ok(eventSeoDates({ start_date: "2026-13-01" }) === null && eventSeoDates({}) === null, "a malformed date is dropped, never guessed");
ok(eventIsFree({ price_kind: "free" }) && !eventIsFree({ is_free: false }) && !eventIsFree(null), "free detection");
ok(!/—|–| - /.test([free, { event_name: "A", start_date: "2026-01-02", end_date: "2026-01-05", price_min: 3 }].map(eventSeoTitle).join(" ")), "no dashes in titles");

// 2026-11-26 search leads: the searched town words lead, dates and Free still come from the row.
const snow = { slug: "celebration-now-snowing-2026", event_name: "Now Snowing Nightly in Celebration", year: "2026", start_date: "2026-11-28", end_date: "2026-12-31", city: "Celebration", is_free: true };
ok(eventSeoTitle(snow) === "Celebration FL Christmas 2026: Now Snowing, Nov 28 to Dec 31, Free", "search lead title (got " + eventSeoTitle(snow) + ")");
ok(eventSeoTitle({ ...snow, is_free: undefined }) === "Celebration FL Christmas 2026: Now Snowing, Nov 28 to Dec 31", "unknown price: no Free word under a lead");
ok(!/Nov|Dec/.test(eventSeoTitle({ ...snow, start_date: null, end_date: null })), "no dates on the row: no dates under a lead");
ok(eventSearchLead({ ...snow, city: "Kissimmee" }) === null && !/^Celebration FL/.test(eventSeoTitle({ ...snow, city: "Kissimmee" })), "a lead never lands on a row in another city");
ok(eventSeoTitle({ ...snow, christmas_watchlist: true }) === "Now Snowing Nightly in Celebration 2026: Dates & What to Know", "a watchlist row keeps its honest title under a lead");
ok(/Sold Out/.test(eventSeoTitle({ ...snow, ticket_status: "sold_out" })), "sold out wins over a lead");
ok(eventSearchLead({ ...snow, slug: "other-2026" }) === null, "only listed slugs get a lead");

const motown = {
  slug: "merry-motown-christmas-symphony-of-the-americas-fort-lauderdale-2026",
  event_name: "A Merry Motown Christmas: Dionne Warwick, Deborah Cox, Jordin Sparks & Myles Frost (Symphony of the Americas)",
  year: "2026", start_date: "2026-12-05", start_time: "19:30:00", city: "Fort Lauderdale",
};
const sardines = {
  slug: "hot-sardines-holiday-stomp-fort-lauderdale-2026",
  event_name: "Gold Coast Jazz: The Hot Sardines Holiday Stomp",
  year: "2026", start_date: "2026-12-02", start_time: "19:45:00", city: "Fort Lauderdale",
};
const delray = {
  slug: "delray-beach-100-foot-christmas-tree-lighting-holiday-village-2026",
  event_name: "Delray Beach 100-Foot Christmas Tree Lighting & Holiday Village",
  year: "2026", start_date: "2026-12-01", end_date: "2027-01-01", city: "Delray Beach", is_free: false,
};
const festival = {
  slug: "palm-beach-food-and-wine-festival-2026",
  event_name: "Palm Beach Food & Wine Festival",
  year: "2026", start_date: "2026-12-10", end_date: "2026-12-13", city: "West Palm Beach", is_free: false,
};
ok(eventSeoTitle(motown) === "A Merry Motown Christmas 2026: Dec 5, 7:30 PM, Fort Lauderdale", "compact Motown title keeps the show, date, time and city");
ok(eventSeoTitle(sardines) === "The Hot Sardines Holiday Stomp 2026: Dec 2, 7:45 PM, Fort Lauderdale", "compact Hot Sardines title identifies the band and show");
ok(eventSeoTitle(delray) === "Delray Beach 100-Foot Christmas Tree 2026: Dec 1 to Jan 1", "compact Delray title keeps the season dates without implying tickets are required");
ok(eventSeoTitle(festival) === "Palm Beach Food & Wine Festival 2026: Dec 10 to Dec 13, West Palm Beach", "compact festival title keeps the official name, range and city");
ok(eventSeoTitle({ ...motown, city: "Miami" }).startsWith(motown.event_name), "a compact label only applies to its verified city");
ok(eventSeoTitle({ ...motown, ticket_status: "sold_out" }).includes("Sold Out"), "a compact label never hides the sold-out status");
ok(eventSeoTitle({ ...motown, start_date: null, is_free: true }) === "A Merry Motown Christmas 2026: Fort Lauderdale, Free", "compact label keeps verified free admission and skips the time without a date");
ok(eventSeoTitle({ ...delray, admission_offer: "free_admission_paid_activities" }).endsWith(", Free Entry"), "compact labels distinguish free entry from separately paid activities");

const page = readFileSync(new URL("../app/florida-events/[slug]/page.js", import.meta.url), "utf8");
ok(/const title = eventSeoTitle\(e\);/.test(page) && !/Dates, Tickets & What to Know/.test(page), "the event page uses the shared title (static)");
ok(/eventIsFree\(e\) \? " Free entry\." : ""/.test(page), "the description says Free entry only when the row is free (static)");

if (fail.length) { console.error("test-event-seo-title: FAIL"); for (const f of fail) console.error("  - " + f); process.exit(1); }
console.log(`test-event-seo-title: OK - ${pass} assertions (date first, Free only when free, sold out honest, no invented facts)`);
