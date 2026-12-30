#!/usr/bin/env node
/**
 * test-schedule-note-negations - lib/scheduleNoteDays.js, executed by CALL.
 *
 * 2026-12-26: the January listings showed Wonderland Circus "Jan 1" as a show day while
 * its own page said "No show Jan 1", and "closed Dec 23-25" kept Dec 24 open. The shared
 * schedule reader only knew the word "closed", read a date range in a closure as its two
 * end days, and dated a January closure on a November run in the wrong year.
 *
 * Locks, on real notes (wf_events and the research layer, read 2026-12-26):
 *   1. EXCLUSIONS: "No show Jan 1", "no performances Dec 24-26", "not open Jan 11-15" and
 *      "no performance on December 25 or December 28" close those days.
 *   2. RANGES: a range inside a closure or exception is every day it spans, across months.
 *   3. OVERRIDES: an explicit date list still wins, minus the excluded days; a run's own
 *      "except" range closes every day in it.
 *   4. YEARS: a closure dated before the run's first day belongs to the run's next year.
 *   5. UNAFFECTED: no-admission-fee prose, road closures that reopen, a closure followed by
 *      "then nightly", clock time ranges and plain notes keep their old reading.
 *   6. JANUARY PAGE: /florida-events/january shows the first January day the note allows
 *      (Wonderland Circus Jan 2), with nightly, select-nights and verified-list controls.
 */
import { scheduleRule, scheduleClosures, scheduleExplicitDays, scheduleWeekdays, nextOpenDay, compactDayRule, compactRuleAllows } from "../lib/scheduleNoteDays.js";
import { januaryModel } from "../lib/floridaMonthEvents.js";
import { withVerifiedEventCorrections } from "../lib/verifiedEventCorrections2026.js";

let pass = 0; const fail = [];
const ok = (c, m) => { if (c) pass++; else fail.push(m); };
const open = (row, day) => nextOpenDay(row, day, day) === day;
const closed = (note, year, start) => [...scheduleClosures(note, year, start).dates].sort().join(",");
const allows = (row, day) => compactRuleAllows(compactDayRule(row), day, row.start_date);

/* ---- 1. exclusions ---- */
const wonderland = { start_date: "2026-11-21", end_date: "2027-01-02", schedule_note: "Remaining shows: Sat Dec 26, Mon Dec 28, Tue Dec 29 and Wed Dec 30 at 2 PM and 7 PM; Sun Dec 27 at 1 PM and 5 PM; New Year's Eve, Thu Dec 31, at 2 PM; final shows Sat Jan 2 at 2 PM and 7 PM. No show Jan 1. Tickets start at $20 before tax." };
const wr = scheduleRule(wonderland);
ok(wr.kind === "list", `Wonderland: still an explicit list (got ${wr.kind})`);
ok(!wr.days.includes("2027-01-01"), `Wonderland: Jan 1 is not a show day (got ${wr.days})`);
ok(wr.days.join() === "2026-12-26,2026-12-27,2026-12-28,2026-12-29,2026-12-30,2026-12-31,2027-01-02", `Wonderland: the seven listed show days stay (got ${wr.days})`);
ok(!open(wonderland, "2027-01-01") && open(wonderland, "2026-12-31") && open(wonderland, "2027-01-02"), "Wonderland: nextOpenDay skips Jan 1, keeps Dec 31 and Jan 2");
ok(!allows(wonderland, "2027-01-01") && allows(wonderland, "2027-01-02"), "Wonderland: the client day rule agrees (Jan 1 off, Jan 2 on)");
ok(nextOpenDay(wonderland, "2027-01-01", "2027-01-03") === "2027-01-02", "Wonderland: from Jan 1 the next show is Jan 2");

const motown = { start_date: "2026-12-02", end_date: "2027-01-03", select_nights: true, schedule_note: "Run Dec 2, 2026 – Jan 3, 2027: 7:30 PM Tue–Sat, 2 PM matinees Sat–Sun (not every date is a performance; check the calendar). Tickets $60 adults, $25 students/active military per Visit Sarasota. End time not printed. No performances Dec 24-26 per WBTT calendar; every remaining listed show (Dec 27, 29, 30, Jan 2, 3) marked Sold Out as of Dec 23." };
ok(closed(motown.schedule_note, 2026, motown.start_date) === "2026-12-24,2026-12-25,2026-12-26", `Motown Christmas: "No performances Dec 24-26" closes all three (got ${closed(motown.schedule_note, 2026, motown.start_date)})`);
ok(!open(motown, "2026-12-26") && open(motown, "2026-12-27"), "Motown Christmas: Sat Dec 26 off, Sun Dec 27 on");

const asolo = { start_date: "2026-12-02", end_date: "2027-01-03", schedule_note: "Run Dec 2, 2026 to Jan 3, 2027. Asolo Rep lists no performance on December 25 or December 28." };
ok(closed(asolo.schedule_note, 2026, asolo.start_date) === "2026-12-25,2026-12-28", `Asolo: "no performance on December 25 or December 28" (got ${closed(asolo.schedule_note, 2026, asolo.start_date)})`);
ok(!open(asolo, "2026-12-28") && open(asolo, "2026-12-27"), "Asolo: Dec 28 off, Dec 27 on");

const fair = { start_date: "2027-01-09", end_date: "2027-01-17", select_nights: true, schedule_note: "Weekends only: Jan 9-10 and Jan 16-17, 2027, 10 AM-6 PM. Not open Jan 11-15. Ticket prices not printed on the homepage." };
for (const d of ["2027-01-11", "2027-01-12", "2027-01-13", "2027-01-14", "2027-01-15"]) ok(!open(fair, d), `Renaissance fair: "Not open Jan 11-15" closes ${d}`);
ok(open(fair, "2027-01-10") && open(fair, "2027-01-16"), "Renaissance fair: its weekend days stay open");
ok(closed("No shows on Christmas Day.", 2026, "2026-12-01") === "2026-12-25", "a negated holiday closes that holiday");

/* ---- 2. ranges inside closures ---- */
const plant = { start_date: "2026-11-27", end_date: "2026-12-31", schedule_note: "Closed Dec 23-25. Hours 10 AM-5 PM Sun-Thu; 10 AM-8 PM Fri-Sat. Admission: adults $20, seniors (65+) $18, youth (4-18) $14, infants (0-3) free." };
ok(closed(plant.schedule_note, 2026, plant.start_date) === "2026-12-23,2026-12-24,2026-12-25", `Henry B. Plant: "Closed Dec 23-25" includes the middle day (got ${closed(plant.schedule_note, 2026, plant.start_date)})`);
ok(!open(plant, "2026-12-24") && !allows(plant, "2026-12-24") && open(plant, "2026-12-26"), "Henry B. Plant: Dec 24 off on both readers, Dec 26 on");
ok(closed("Nightly. Closed Dec 31 - Jan 2.", 2026, "2026-12-01") === "2026-12-31,2027-01-01,2027-01-02", "a closure range across the new year closes every day in it");
ok(closed("Nightly. Closed December 23 through 25, 2026.", 2026, "2026-12-01") === "2026-12-23,2026-12-24,2026-12-25", "a spelled-out range with a year");
ok(closed("Nightly. Closed Dec 24 and 25.", 2026, "2026-12-01") === "2026-12-24,2026-12-25", "a plain list in a closure is unchanged");
ok(closed("Closed March 29-30 and April 5-6. Daily hours not printed on the page read.", 2027, "2027-03-18") === "2027-03-29,2027-03-30,2027-04-05,2027-04-06", "two short ranges in one closure (Youth Fair)");
ok(closed("Open daily. Closed Nov 1 - Jan 31.", 2026, "2026-10-01") === "", "a closure range longer than about two months is not expanded (it reads as an envelope, as before)");

/* ---- 3. overrides ---- */
ok(scheduleExplicitDays("Shows Dec 26, 27, 28, 30 and Jan 1 2027. No show Jan 1.", 2026)?.join() === "2026-12-26,2026-12-27,2026-12-28,2026-12-30,2027-01-01", "the raw list reader still sees the listed Jan 1; the rule removes it");
const listRow = { start_date: "2026-12-26", end_date: "2027-01-01", schedule_note: "Shows Dec 26, 27, 28, 30 and Jan 1 2027. No show Jan 1." };
ok(!scheduleRule(listRow).days.includes("2027-01-01"), "an excluded day is removed from an explicit list");
const runExcept = { start_date: "2026-12-05", end_date: "2027-01-02", schedule_note: "December 5 through January 2, except December 24-26 and January 1." };
ok(closed(runExcept.schedule_note, 2026, runExcept.start_date) === "2026-12-24,2026-12-25,2026-12-26,2027-01-01", `a run's own "except" range closes every day in it (got ${closed(runExcept.schedule_note, 2026, runExcept.start_date)})`);

/* ---- 4. years ---- */
ok(closed("Selected nights November 21 to January 9. Opening night starts 5:30 PM; later closing times vary. Closed Thanksgiving and January 4 to 7.", 2026, "2026-11-21") === "2026-11-26,2027-01-04,2027-01-05,2027-01-06,2027-01-07", "Wunder Glow: January 4 to 7 is in 2027, all four days");
ok(closed("Daily 10 AM to 5 PM. Closed Jan 1.", 2026, "2026-11-01") === "2027-01-01", "a January closure on a November run is next year's Jan 1");
ok(closed("Daily 10 AM to 5 PM. Closed Jan 1.", 2027, "2027-01-01") === "2027-01-01", "a January closure on a January run stays in that year");

/* ---- 5. unaffected ---- */
ok(closed("Open Saturdays and Sundays; no admission fee Saturdays.", 2026, "2026-11-01") === "" && scheduleWeekdays("Open Saturdays and Sundays; no admission fee Saturdays.") && [...scheduleWeekdays("Open Saturdays and Sundays; no admission fee Saturdays.")].sort().join("") === "06", "no-admission-fee prose closes nothing and the cadence stays Sat and Sun");
ok(closed("Single date Sat Dec 5; Cape Coral Parkway closed Coronado to Del Prado from 4 AM, reopens by 2 AM Dec 6", 2026, "2026-12-05") === "", "a road closure that reopens closes no event day");
ok(closed("Open Thursday to Sunday from November 27 to December 13, closed December 14 to 16, then nightly December 17 to 24.", 2026, "2026-11-27") === "2026-12-14,2026-12-15,2026-12-16", "Christmas Lane: the closure stops at 'then nightly'");
ok(closed("Nightly 6-10 PM; closed Dec 24 5-9 PM private event.", 2026, "2026-12-01") === "2026-12-24", "a clock time range after a closed date is not a date range");
ok(closed("Nightly; no show times listed yet.", 2026, "2026-12-01") === "", "'no show times listed' closes nothing");
ok(compactDayRule({ start_date: "2026-11-27", end_date: "2027-01-03", schedule_note: "Select nights, Nov 27 to Jan 3, 5:30 to 9:30 PM. Closed Christmas Day." }).k === "r", "a select-nights note stays restricted");
ok(compactDayRule({ start_date: "2026-11-01", end_date: "2026-12-31", schedule_note: "Open daily 10am to 5pm." }) === null, "a plain daily note still needs no rule");
const nightly = { start_date: "2026-12-20", end_date: "2026-12-30", schedule_note: "Nightly Dec 20-30 at 6:50 PM except Christmas Day (visitor complex closed Dec 25)." };
ok(!open(nightly, "2026-12-25") && open(nightly, "2026-12-24"), "Kennedy drone show: unchanged, Christmas Day off, Dec 24 on");

/* ---- 6. the January page (/florida-events/january) reads the same rule ----
 * It used to read only verified day lists and the start/end envelope, so an ongoing run
 * showed "Jan 1 / open" even when its own note said "No show Jan 1" (live Dec 26, 8:22 PM ET). */
const janCard = (row) => {
  const r = { event_id: row.slug, slug: row.slug, event_name: row.slug, city: "Sarasota", county: "Sarasota", state: "FL", event_status: "scheduled", source_tier: 1, verification_confidence: "high", card_hook: "x", ...row };
  const c = januaryModel([r], "2026-12-26", { now: new Date("2026-12-27T04:00:00Z") }).events[0];
  return c ? `${c.badge.top} / ${c.badge.bottom}` : "no card";
};
const wonderlandLive = withVerifiedEventCorrections({ event_id: "wonderland-circus-sarasota-2026", slug: "wonderland-circus-sarasota-2026", event_name: "Wonderland Circus", city: "Sarasota", county: "Sarasota", state: "FL", start_date: "2026-11-21", end_date: "2027-01-02", event_status: "scheduled", source_tier: 1, verification_confidence: "high", card_hook: "x" });
ok(/No show Jan 1/.test(wonderlandLive.schedule_note || ""), "fixture: the live Wonderland correction still says 'No show Jan 1'");
ok(janCard(wonderlandLive) === "Jan 2 / 2027", `January page: Wonderland shows Jan 2, not "Jan 1 / open" (got ${janCard(wonderlandLive)})`);
ok(janCard({ slug: "roberts-christmas-wonderland-2026", start_date: "2026-11-01", end_date: "2027-01-06", schedule_note: "Open year round. Daily 10:00 AM to 5:30 PM. Closed New Year's Day, Easter, Mother's Day, July 4th, Thanksgiving and Christmas Day." }) === "Jan 2 / to Jan 6", "January page: a run closed New Year's Day shows Jan 2 to Jan 6");
ok(janCard({ slug: "gumbo-limbo-aglow-boca-raton-2026", start_date: "2026-12-19", end_date: "2027-01-02", select_nights: true, schedule_note: "Saturdays only: Dec 19 (Aglow Gala), Dec 26 (Pajama Party), Jan 2 (Luna New Year), 6-8 PM." }) === "Jan 2 / 2027", "January page: a Saturdays-only run shows its Jan 2 night");
ok(janCard({ slug: "st-augustine-nights-of-lights-2026", start_date: "2026-11-21", end_date: "2027-01-18", schedule_note: "Nightly from Saturday, November 21, 2026 through Monday, January 18, 2027." }) === "Jan 1 / open", "January page control: a nightly run keeps Jan 1 / open");
ok(janCard({ slug: "wunder-glow-dade-city-2026", start_date: "2026-11-21", end_date: "2027-01-09", select_nights: true, schedule_note: "Selected nights November 21 to January 9. Opening night starts 5:30 PM; later closing times vary. Closed Thanksgiving and January 4 to 7." }) === "Jan 1 / open", "January page control: a select-nights run that states no days is unchanged");
ok(janCard({ slug: "christmas-at-dinosaur-world-2026", start_date: "2026-11-27", end_date: "2027-01-03", select_nights: true, schedule_note: "Extended hours until 8:30 PM: Nov 27, 28, 29; Dec 4, 5, 6, 11, 12, 13, 18, 19, 20, 21, 22, 23, 24, 26, 27; Jan 1, 2, 3. Closed Christmas Day." }) === "Jan 1 / open", "January page control: a list that includes Jan 1 keeps Jan 1 / open");
ok(janCard({ slug: "disney-jollywood-nights-2026", start_date: "2026-11-07", end_date: "2027-01-05", select_nights: true, schedule_note: "15 select nights only, not a continuous run: Nov 7, 14, 16, 21, 23, 28 and Dec 5, 7, 12, 14, 19, 21, 23 2026, plus Jan 3 and Jan 5 2027." }) === "Jan 3 / to Jan 5", "January page control: a verified occurrence list still wins");

if (fail.length) { console.error(`test-schedule-note-negations: FAIL - ${fail.length} of ${pass + fail.length}\n  - ` + fail.join("\n  - ")); process.exit(1); }
console.log(`test-schedule-note-negations: OK - ${pass} assertions; negated days, closure ranges, list overrides, closure years and unaffected controls read by CALL on real schedule notes`);
