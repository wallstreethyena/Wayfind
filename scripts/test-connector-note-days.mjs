#!/usr/bin/env node
// test-connector-note-days: lib/connectorNoteDays.js, EXECUTED on real saved schedules.
//
// The connector (POST /api/mcp) tells assistants whether Wayfind has confirmed an event runs on a
// day. 2026-12-26: it said "not confirmed" for days the event's own written schedule names
// (Wonderland Circus "Sat Dec 26 ... 2 PM and 7 PM", Holidays in Paradise "Saturdays only"). This
// locks both directions on notes copied from wf_events and lib/verifiedEventCorrections2026.js:
// a plainly named date or weekday is confirmed; a hedged note, a holiday read from a cadence, a day
// the note rules out, a season edge and a night that only spills past midnight never are.
import { dayConfirmed, firstDayInWindow } from "../lib/connectorTools.js";
import { noteConfirmsDay, noteRulesOutDay, writtenDates, isMajorHoliday } from "../lib/connectorNoteDays.js";

let pass = 0;
const fail = [];
const ok = (condition, message) => { if (condition) pass++; else fail.push(message); };
const yes = (row, day, why) => ok(noteConfirmsDay(row, day) === true, `confirmed: ${why} (${day})`);
const no = (row, day, why) => ok(noteConfirmsDay(row, day) === false, `not confirmed: ${why} (${day})`);

const wonderland = { start_date: "2026-11-21", end_date: "2027-01-02", select_nights: true, schedule_note: "Select dates through Sat Jan 2. Remaining shows: Sat Dec 26, Mon Dec 28, Tue Dec 29 and Wed Dec 30 at 2 PM and 7 PM; Sun Dec 27 at 1 PM and 5 PM; New Year's Eve, Thu Dec 31, at 2 PM; final shows Sat Jan 2 at 2 PM and 7 PM. No show Jan 1. Tickets start at $20 before tax. Map pin is approximate (University Town Center)." };
yes(wonderland, "2026-12-26", "a listed show day, weekday matching");
yes(wonderland, "2026-12-31", "a listed day after a holiday name");
yes(wonderland, "2027-01-02", "a listed day in the next year");
no(wonderland, "2027-01-01", "\"No show Jan 1\"");
no(wonderland, "2026-12-25", "a day the list leaves out");

const bridgeStreet = { start_date: "2026-11-21", end_date: "2026-12-26", select_nights: true, schedule_note: "Saturdays only, Nov 21 – Dec 26, 2–8 PM. Opening Saturday includes the Bridge Street Christmas tree lighting (per AMI Chamber). Free admission not stated on organizer page, so left null." };
yes(bridgeStreet, "2026-12-26", "\"Saturdays only\" on a Saturday");
yes(bridgeStreet, "2026-12-19", "\"Saturdays only\" on an earlier Saturday");
no(bridgeStreet, "2026-12-24", "\"Saturdays only\" on a Thursday");

const utc = { start_date: "2026-11-14", end_date: "2027-01-03", schedule_note: "Season Nov 14 2026 to Jan 3 2027. Light shows nightly 6:30 PM to 9:30 PM. Outdoor ice rink presented by Tampa Bay Lightning." };
yes(utc, "2026-12-26", "\"nightly\"");
no(utc, "2026-12-25", "a nightly cadence on Christmas Day");
no(utc, "2027-01-01", "a nightly cadence on New Year's Day");
no(utc, "2027-01-04", "after the run");

// The 2026-12-23 rule this must never undo (scripts/test-claude-connector.mjs).
const tueToSat = { start_date: "2026-12-02", end_date: "2027-01-03", select_nights: true, schedule_note: "7:30 PM Tue to Sat; not every date is a performance." };
for (const day of ["2026-12-25", "2026-12-26", "2026-12-29"]) no(tueToSat, day, "a hedged Tue to Sat run");

no({ start_date: "2026-11-01", end_date: "2027-02-07", schedule_note: "Resort calendar lists Nov 1, 2026 to Feb 7, 2027. Daily hours and prices not confirmed; check before you go." }, "2026-12-28", "\"Daily hours ... not confirmed\" is not a daily run");
no({ start_date: "2026-11-21", end_date: "2027-01-18", schedule_note: "Season advertised November 21 to January 18. Daily operating hours are not published in the official event listing; check with the venue before visiting." }, "2026-12-28", "\"Daily operating hours\" describes hours");
no({ start_date: "2026-11-27", end_date: "2027-01-18", schedule_note: "Monday to Thursday 4 to 9 PM; Friday 4 to 10 PM; Saturday 10 AM to 10 PM; Sunday 10 AM to 8 PM. Check holiday exceptions and available sessions." }, "2026-12-28", "a cadence that says to check holiday exceptions");
for (const note of ["Runs past midnight into Jan 1 (ends 1 AM).", "8:00 PM Dec 31 to 12:30 AM Jan 1. Free and open to the public.", "Doors 5 PM, ends 1 AM Jan 1."]) {
  no({ start_date: "2026-12-31", end_date: "2027-01-01", schedule_note: note }, "2027-01-01", `a New Year's Eve night that spills past midnight: "${note}"`);
}
const marcello = { start_date: "2026-12-26", end_date: "2027-01-02", schedule_note: "Three nights: Spanish performance Sat Dec 26; English performances Sun Dec 27 and Sat Jan 2. Doors 7 PM. Venue page prints weekdays without a year; Saturday Dec 26 matches 2026." };
yes(marcello, "2026-12-27", "a listed night");
no(marcello, "2026-12-29", "\"prints weekdays\" between listed nights");
const stroll = { start_date: "2026-11-27", end_date: "2026-12-31", schedule_note: "Closed Dec 23-25. Hours 10 AM-5 PM Sun-Thu; 10 AM-8 PM Fri-Sat." };
yes(stroll, "2026-12-26", "a stated weekly cadence");
no(stroll, "2026-12-24", "inside a closed range");
const drone = { start_date: "2026-12-20", end_date: "2026-12-30", schedule_note: "Nightly Dec 20-30 at 6:50 PM except Christmas Day (visitor complex closed Dec 25). Included with admission." };
yes(drone, "2026-12-27", "a run whose exception comes after it");
no(drone, "2026-12-25", "the excepted day");
no({ start_date: "2026-12-30", end_date: "2026-12-30", schedule_note: "Bags are lit by 6 PM on Christmas Eve. Inclement-weather date is Dec 30." }, "2026-12-30", "a rain date");
no({ start_date: "2026-12-26", end_date: "2027-01-03", schedule_note: "Dec 26 to Jan 3." }, "2026-12-28", "a bare season envelope");
no({ start_date: "2026-12-01", end_date: "2026-12-31", schedule_note: "Fri Dec 26 at 7 PM." }, "2026-12-26", "a date written with the wrong weekday");
no({ start_date: "2026-12-01", end_date: "2026-12-31", schedule_note: "" }, "2026-12-26", "no note at all");
yes({ start_date: "2026-11-27", end_date: "2027-01-03", schedule_note: "Extended hours: Dec 4, 5, 6, 26, 27; Jan 1, 2, 3. Closed Christmas Day." }, "2027-01-01", "New Year's Day written out by the organizer");

ok(isMajorHoliday("2026-11-26") && isMajorHoliday("2026-12-25") && isMajorHoliday("2027-01-01") && !isMajorHoliday("2026-11-19") && !isMajorHoliday("2026-12-24"), "holidays: Thanksgiving, Christmas Day and New Year's Day only");
ok(writtenDates("No show Jan 1.").ruledOut.some((x) => x.md === "01-01") && writtenDates("Nov 21 – Dec 26").named.length === 0, "the reader rules out and skips season edges (positive controls)");

// 2026-12-30: a day the note closes is left out of find_events entirely (McKee Jungle Lights,
// "Closed Dec 24, 25, 31 and Jan 1", was listed for Dec 31 and Jan 1 as "not confirmed").
const mckee = { start_date: "2026-11-29", end_date: "2027-01-02", schedule_note: "31 nights Nov 29 2026-Jan 2 2027, 6-9 PM (last entry 8:30). Closed Dec 24, 25, 31 and Jan 1. Regular nights through Dec 16; premium nights Dec 17-Jan 2 add Santa (12/16-12/23) or holiday characters and a model train. Advance online tickets encouraged." };
ok(["2026-12-24", "2026-12-25", "2026-12-31", "2027-01-01"].every((d) => noteRulesOutDay(mckee, d)), "ruled out: every night a run's note says is closed, Jan 1 in the run's next year");
ok(!["2026-12-23", "2026-12-30", "2027-01-02"].some((d) => noteRulesOutDay(mckee, d)), "not ruled out: the open nights around them");
ok(noteRulesOutDay(wonderland, "2027-01-01") && !noteRulesOutDay(wonderland, "2026-12-31"), "ruled out: \"No show Jan 1\", never the New Year's Eve show beside it");
ok(!noteRulesOutDay({ start_date: "2026-11-14", end_date: "2027-01-03", schedule_note: "Light shows nightly 6:30 PM to 9:30 PM. Closes at 8 PM Dec 24." }, "2026-12-24") && !noteRulesOutDay({ start_date: "2026-12-01", schedule_note: "" }, "2026-12-01"), "not ruled out: an early closing, or no note at all");

// 2026-12-31: "Nightly from Nov 21, 2026 through Jan 18, 2027" was answered as not confirmed for
// Jan 1. A run written as every night between two dates that span New Year's Day is on that night.
const ny = "2027-01-01";
const run = (schedule_note, more = {}) => ({ start_date: "2026-11-21", end_date: "2027-01-18", schedule_note, ...more });
for (const [row, why] of [
  [run("Nightly from Saturday, November 21, 2026 through Monday, January 18, 2027. Free to walk. Opening night Light-Up! begins at 4pm with the lighting ceremony at 6:30pm in the Plaza."), "St. Augustine Nights of Lights"],
  [run("Nightly, November 27, 2026 through January 3, 2027, 5:30pm to 9:30pm. Free with a suggested $10 donation for ages 13 and up; under 12 free.", { start_date: "2026-11-27", end_date: "2027-01-03" }), "Holiday Lights in the Gardens"],
  [run("Nightly 6-9 PM, Dec 6, 2026 to Jan 8, 2027.", { start_date: "2026-12-06", end_date: "2027-01-08" }), "Fort Pierce, hours before the dates"],
  [run("Nightly Nov 21 to Jan 2, 6 PM to 10 PM", { end_date: "2027-01-02" }), "Holiday Fantasy of Lights, no years written"],
  [run("Nightly, Thanksgiving evening through New Year's Day", { start_date: "2026-11-26", end_date: ny }), "Dorothy B. Oven Park, holidays by name"],
  [run("Open nightly 5:30 p.m. to 9 p.m., Nov. 27 - Jan. 3."), "dotted months and hours"],
  [run("Nov 27 to Jan 3, every night at dusk."), "the dates first"],
  [run("Nightly Nov 27 to Jan 3. Closed December 24, 25 and 31."), "a run whose closed nights leave Jan 1 out"],
]) yes(row, ny, why);
for (const [row, why] of [
  [run("Nightly Nov 29, 2026 to Jan 2, 2027. Closed Dec 24, 25, 31 and Jan 1."), "a nightly run closed on Jan 1"],
  [run("Nightly Nov 29 to Jan 2 except Dec 25 and Jan 1."), "a nightly run excepting Jan 1"],
  [run("Nightly Nov 29 to Jan 2, except New Year's Day."), "excepting New Year's Day by name"],
  [run("Nightly Nov 29 to Jan 2. Closed on holidays."), "closed on holidays"],
  [run("Nightly Nov 29 to Dec 30."), "a nightly run that ends before Jan 1"],
  [run("Nightly on select nights, Nov 21 to Jan 3."), "select nights"],
  [run("Nightly Nov 21 to Jan 3; dates vary."), "a hedge after the run"],
  [run("Nightly Nov 21 to Jan 3.", { select_nights: true }), "a row marked select nights"],
  [run("November 21, 2026 through January 3, 2027. Timed entry from 5:30pm."), "Dazzling Nights: dates, but no \"nightly\""],
  [run("November 25, 2026 through January 1, 2027. Five weeks of free holiday arts."), "Deck the Chairs: dates, but no \"nightly\""],
  [run("Nightly. Central time."), "\"nightly\" with no dates"],
  [run("Daily Nov 1, 2026 to Jan 31, 2027, 10 AM to 5 PM."), "\"daily\", as museums write"],
  [run("Hours: Sun-Thu 5:30-9:30 PM, Fri-Sat 5:30-10:30 PM."), "a weekly cadence"],
  [run("Nightly 8 PM Dec 31 to 1 AM Jan 1.", { start_date: "2026-12-31", end_date: ny }), "a New Year's Eve night"],
]) no(row, ny, why);
no(run("Nightly Nov 21, 2026 to Jan 18, 2027."), "2026-12-25", "a nightly run on Christmas Day");
no(run("Nightly Nov 21, 2026 to Jan 18, 2027."), "2026-11-26", "a nightly run on Thanksgiving");
no(run("Nightly Nov 29 to Jan 2. Closed December 24, 25 and 31."), "2026-12-31", "a nightly run on one of its closed nights");
yes(run("Nightly Nov 29 to Jan 2. Closed December 24, 25 and 31."), "2026-12-30", "the open night before it");
// Review, 2026-12-31: a dotted month hid the closure after it, on every closed night, not only Jan 1.
const dotted = run("Nightly Nov. 27 to Jan. 3. Closed Dec. 24, 25, 31 and Jan. 1.", { start_date: "2026-11-27", end_date: "2027-01-03" });
for (const d of ["2026-12-24", "2026-12-25", "2026-12-31", ny]) { no(dotted, d, "a closure written \"Dec. 24, 25, 31 and Jan. 1\""); ok(noteRulesOutDay(dotted, d), `ruled out: a dotted closure (${d})`); }
yes(dotted, "2026-12-30", "the open night beside them");
// Anything else in the note that could end, narrow or interrupt the run leaves Jan 1 unconfirmed.
for (const tail of [
  ". Closed Jan. 1.", " except Dec. 25 and Jan. 1.", " (except Jan 1).", " (excluding holidays).", " except Fridays.", ". Closed Fridays.", ", Sun-Thu.",
  ". Closed on weekdays.", ". Jan 1: closed.", ". New Year's Day: closed.", ". Christmas Day and New Year's Day are closed.", " except Christmas Day and New Year.",
  ". Closed New Year's Eve and Day.", ". Closed 12/25 and 1/1.", ". Lights off on New Year's Day.", ". No lights Jan 1st.", ". Will not take place on December 24, 25 & January 1.",
  "; Jan 1 is a private event.", ". Sold out Jan 1.", ". Cancelled.", ". The rest of the season is canceled.", ". Closed for the season.", ". Closed until Jan 2.",
  // Second review: shorthand closures, ended runs and hedges a list of bad words had missed.
  ". Closed December 24, 25, 31 and 1.", ". Closed Dec 31, 1.", ". Closed Dec 30 to 2.", ". Closed Dec 31-1.", ", except Dec 24, 25, 31 and 1.", " (closed Dec 24, 25, 31 and 1).",
  ". Final show Dec 30.", ". Last show Dec 30.", ". Now through Dec 30.", ". Runs through Dec 30.", ". Concludes December 30.", ". Shut down Dec 28.", ". Season over.",
  ". Discontinued.", ". Paused after a fire.", ". Alternate nights.", ". Blackouts apply.", ". Performances M-Th.", ", 24 shows.", ". See website for dates.",
  ". Call ahead to confirm.", ". Unconfirmed.", " excl. NYD.", ". Closed Dec 24, 25, 31. Also Jan 1.", ". Gates shut Jan 1.",
  ". Closed Dec 24, 25 & 31; Jan 1.", ". Ticketed gala on January 1.", ". Excl. Jan 1.",
  ". Weather permitting.", ". The final night is Dec 30.", ". 24 nights in all.",
]) no(run(`Nightly Nov 27 to Jan 3${tail}`), ny, `Nightly Nov 27 to Jan 3${tail}`);
for (const tail of [".", ", 6 PM to 10 PM.", ". Closed Dec 24, 25 and 31.", " except Christmas Eve and Christmas Day.", " (closed Dec 24 and 25).", ". Closed Nov 30, Dec 7 and Dec 24-25.", ". $31 per car. Free parking."]) {
  yes(run(`Nightly Nov 27 to Jan 3${tail}`), ny, `Nightly Nov 27 to Jan 3${tail}`);
}
for (const part of ["nightly through Dec 30", "nightly Dec 15 to 30", "nightly in December", "nightly until Christmas", "every night but Jan 1"]) no(run(`Nov 27 to Jan 3, ${part}.`), ny, `Nov 27 to Jan 3, ${part}`);

// Two runs whose stored note gives a season but not its nights: the organizer's own calendar
// (lib/eventOccurrencesVerified202612.js) answers, whatever the row's select_nights flag says.
for (const select_nights of [true, false]) {
  const naples = { slug: "naples-botanical-garden-night-lights-2026", start_date: "2026-11-27", end_date: "2027-01-03", select_nights, schedule_note: "November 27, 2026 through January 3, 2027. Closed December 24, 25 and 31." };
  const dazzling = { slug: "dazzling-nights-leu-gardens-2026", start_date: "2026-11-20", end_date: "2027-01-03", select_nights, schedule_note: "November 20, 2026 through January 3, 2027. Timed entry from 5:30pm in 15-minute slots." };
  for (const d of ["2026-12-30", ny, "2027-01-02", "2027-01-03"]) ok(dayConfirmed(naples, d) && dayConfirmed(dazzling, d), `an open night of both runs (${d}, select_nights ${select_nights})`);
  ok(dayConfirmed(dazzling, "2026-12-31"), "Dazzling Nights is open on New Year's Eve");
  for (const d of ["2026-12-24", "2026-12-25", "2026-12-31"]) ok(!dayConfirmed(naples, d) && firstDayInWindow(naples, { start: d, end: d }) === null, `Naples Night Lights is left out on ${d}`);
  for (const d of ["2026-12-07", "2026-12-13", "2027-01-04"]) ok(!dayConfirmed(dazzling, d) && firstDayInWindow(dazzling, { start: d, end: d }) === null, `Dazzling Nights is left out on ${d}`);
}
// Control: a run with neither a nightly schedule nor a calendar still says so.
ok(!dayConfirmed({ slug: "some-other-run-2026", start_date: "2026-11-25", end_date: ny, schedule_note: "November 25, 2026 through January 1, 2027. Five weeks of free holiday arts." }, ny), "a season envelope alone is still not confirmed");

if (fail.length) {
  console.error(`test-connector-note-days: ${fail.length} FAILED, ${pass} passed`);
  for (const f of fail) console.error("  ✗ " + f);
  process.exit(1);
}
console.log(`test-connector-note-days: all ${pass} checks passed`);
