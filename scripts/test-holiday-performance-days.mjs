// Holiday performance days (2026-12-23, /events/sarasota/this-weekend): a run envelope or a
// weekly pattern is never a Christmas Day performance. Asolo Rep's It's a Wonderful Life and
// WBTT's A Motown Christmas were listed on Friday Dec 25, which neither theatre plays, and
// Selby's Lights in Bloom headlined Christmas Day though its own page says it is closed.
// Locks: the organizer day lists win on every surface, a run's stated "except" dates are
// closed, the duplicate Motown listing is one show, and a sold out show says so.
import { scheduleClosures, nextOpenDay } from "../lib/scheduleNoteDays.js";
import { occurrenceDatesFor } from "../lib/eventOccurrences.js";
import { filterByWindow } from "../lib/eventsList.js";
import { refreshCuratedDayFields } from "../lib/curatedEvents.js";
import { regionalWeekendCandidates, weekendRegion } from "../lib/regionalWeekend.js";
import { mergeChristmasResearch, CHRISTMAS_PUBLISHED_RESEARCH } from "../lib/christmasResearch.js";

const fail = [];
let pass = 0;
const ok = (cond, msg) => { if (cond) pass++; else fail.push(msg); };
const dates = (note, start) => [...scheduleClosures(note, Number(start.slice(0, 4)), start).dates].sort().join();

/* ---- a run's own exceptions are closed days; other "except" clauses are not */
ok(dates("Lights in Bloom runs December 5 through January 2, except December 24, 25 and 31. Early entry starts at 5:30 p.m.", "2026-12-05") === "2026-12-24,2026-12-25,2026-12-31",
  "Selby: the dates a stated run excepts are closed");
ok(dates("Open every night Dec 5 to Jan 2, except Christmas Eve, Christmas Day and New Year’s Eve", "2026-12-05") === "2026-12-24,2026-12-25,2026-12-31",
  "holiday names after a run's except resolve to Dec 24, 25 and 31");
ok(dates("Nov 27 through Jan 3 except Jan 1", "2026-11-27") === "2027-01-01", "an excepted day after the new year belongs to the run's own season");
ok(dates("nightly Nov 29 to Jan 2 except Dec 24, 25, 31 and Jan 1 (31 nights). 6:00 PM to 9:00 PM ET", "2026-11-29") === "2026-12-24,2026-12-25,2026-12-31,2027-01-01",
  "a parenthetical after an except list is a hint, never a date");
ok(dates("Light shows run every half hour from 6:30 p.m. to 9:30 p.m. Eastern each night. Carriage rides run Thursday through Sunday from 6 to 10 p.m., except November 26 and December 25.", "2026-11-14") === "",
  "an except after a side activity's hours (UTC carriage rides) never closes the event itself");
ok(dates("September 26 – November 8: Wednesday–Friday 10am–1pm (closed Mon/Tue except Oct 12).", "2026-09-26") === "",
  "closed Mon/Tue except Oct 12 reopens a day; it closes no date");
ok(dates("Closed Christmas Eve and Christmas Day.", "2026-11-01") === "2026-12-24,2026-12-25", "closed Christmas Eve closes Dec 24, not only Christmas Day");
ok(nextOpenDay({ start_date: "2026-12-05", end_date: "2027-01-02", schedule_note: "Runs December 5 through January 2, except December 24, 25 and 31." }, "2026-12-25", "2026-12-27") === "2026-12-26",
  "an excepted Christmas Day moves the next open day to Dec 26");

/* ---- the organizer calendars reach every surface */
const research = (id) => CHRISTMAS_PUBLISHED_RESEARCH.find((r) => r.event_id === id);
const asolo = occurrenceDatesFor(research("asolo-wonderful-life-2026")) || [];
ok(!asolo.includes("2026-12-25") && asolo.includes("2026-12-26") && asolo.includes("2026-12-27") && !asolo.includes("2026-12-28"),
  `Asolo It's a Wonderful Life plays Dec 26 and 27, never Dec 25 or 28 (got ${asolo.join()})`);
const motownDb = {
  event_id: "a-motown-christmas-wbtt-sarasota-2026", slug: "a-motown-christmas-wbtt-sarasota-2026",
  event_name: "A Motown Christmas (Westcoast Black Theatre Troupe)", start_date: "2026-12-02", end_date: "2027-01-03",
  select_nights: true, event_status: "scheduled", ticket_status: null, city: "Sarasota", county: "Sarasota", state: "FL",
  schedule_note: "Run Dec 2, 2026 – Jan 3, 2027: 7:30 PM Tue–Sat, 2 PM matinees Sat–Sun (not every date is a performance; check the calendar).",
  lat: 27.3448, lng: -82.5385, last_verified_at: "2026-12-23T13:15:01Z",
};
const motownDays = occurrenceDatesFor(motownDb) || [];
ok(motownDays.join() === "2026-12-27,2026-12-29,2026-12-30,2027-01-02,2027-01-03", `A Motown Christmas has only WBTT's listed days (got ${motownDays.join()})`);

/* ---- one Motown show, marked sold out by the organizer */
const merged = mergeChristmasResearch([motownDb]);
const motowns = merged.filter((r) => /motown christmas/i.test(r.event_name || "") && String(r.city || "").toLowerCase() === "sarasota");
ok(motowns.length === 1 && motowns[0].event_id === "a-motown-christmas-wbtt-sarasota-2026", `the Sarasota Motown research row folds into the wf_events listing (got ${motowns.map((r) => r.event_id).join()})`);
ok(motowns[0]?.ticket_status === "sold_out", "WBTT's \"Sold Out\" reaches the merged listing");

/* ---- the Sarasota weekend list: Fri Dec 25 to Sun Dec 27, read on Wed Dec 23 */
const now = new Date("2026-12-23T17:00:00Z");
const feed = (id, extra) => refreshCuratedDayFields({ id: "wfc:" + id, curated: true, destKind: "internal", dest: "/florida-events/" + id, name: id, ...extra });
const list = filterByWindow([
  feed("asolo-wonderful-life-2026", { date: "2026-12-02", endDate: "2027-01-03", scheduleNote: "Run Dec 2 to Jan 3; individual show times at ticketing" }),
  feed("a-motown-christmas-wbtt-sarasota-2026", { date: "2026-12-02", endDate: "2027-01-03", selectNights: true, scheduleNote: motownDb.schedule_note, status: "sold_out" }),
  feed("selby-lights-in-bloom-2026", { date: "2026-12-05", endDate: "2027-01-02", scheduleNote: "December 5, 2026 through January 2, 2027. Early entry 5:30pm to 9pm; general entry 6:30pm to 9pm." }),
], "this-weekend", now);
const day = (id) => list.find((e) => e.id === "wfc:" + id);
ok(day("asolo-wonderful-life-2026")?.date === "2026-12-26", `Asolo lists Saturday Dec 26, not Christmas Day (got ${day("asolo-wonderful-life-2026")?.date})`);
ok(day("a-motown-christmas-wbtt-sarasota-2026")?.date === "2026-12-27" && day("a-motown-christmas-wbtt-sarasota-2026")?.windowAvailability === "sold_out",
  "Motown lists Sunday Dec 27, marked sold out");
ok(day("selby-lights-in-bloom-2026")?.date === "2026-12-26", `Lights in Bloom lists Dec 26, never the closed Christmas Day (got ${day("selby-lights-in-bloom-2026")?.date})`);
ok(!list.some((e) => e.date === "2026-12-25"), "none of these three is placed on Christmas Day");

/* ---- the weekend picks */
const sarasota = weekendRegion("sarasota", "this-weekend");
const selbyRow = { event_id: "selby-lights-in-bloom-2026", slug: "selby-gardens-lights-in-bloom-2026", event_name: "Lights in Bloom at Selby Gardens", event_status: "scheduled", ticket_status: "on_sale",
  start_date: "2026-12-05", end_date: "2027-01-02", schedule_note: "December 5, 2026 through January 2, 2027.", city: "Sarasota", county: "Sarasota", state: "FL", source_tier: 1, verification_confidence: "high", card_hook: "Lights." };
const picks = regionalWeekendCandidates([selbyRow, { ...motownDb, ticket_status: "sold_out", source_tier: 1, verification_confidence: "high", card_hook: "Show." }], sarasota, now);
ok(picks.find((p) => p.event.event_id === "selby-lights-in-bloom-2026")?.day === "2026-12-26", "the Lights in Bloom pick moves to Saturday Dec 26");
ok(!picks.some((p) => p.event.event_id === "a-motown-christmas-wbtt-sarasota-2026"), "a sold out show never headlines the weekend picks");

if (fail.length) { console.error("test-holiday-performance-days: FAIL"); for (const f of fail) console.error("  - " + f); process.exit(1); }
console.log(`test-holiday-performance-days: OK - ${pass} assertions; organizer day lists and stated exceptions keep Christmas Day honest`);
