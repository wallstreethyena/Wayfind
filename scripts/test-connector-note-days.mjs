#!/usr/bin/env node
// test-connector-note-days: lib/connectorNoteDays.js, EXECUTED on real saved schedules.
//
// The connector (POST /api/mcp) tells assistants whether Wayfind has confirmed an event runs on a
// day. 2026-12-26: it said "not confirmed" for days the event's own written schedule names
// (Wonderland Circus "Sat Dec 26 ... 2 PM and 7 PM", Holidays in Paradise "Saturdays only"). This
// locks both directions on notes copied from wf_events and lib/verifiedEventCorrections2026.js:
// a plainly named date or weekday is confirmed; a hedged note, a holiday read from a cadence, a day
// the note rules out, a season edge and a night that only spills past midnight never are.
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

if (fail.length) {
  console.error(`test-connector-note-days: ${fail.length} FAILED, ${pass} passed`);
  for (const f of fail) console.error("  ✗ " + f);
  process.exit(1);
}
console.log(`test-connector-note-days: all ${pass} checks passed`);
