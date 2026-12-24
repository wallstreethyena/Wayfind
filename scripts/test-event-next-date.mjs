#!/usr/bin/env node
// scripts/test-event-next-date.mjs — the "when can I go" answer on event pages.
//
// 2026-12-24 (owner): on Christmas Eve /florida-events/busch-gardens-christmas-town-2026
// said "Next Mon, Jan 4" and prefilled hotels Jan 4 to 5 although Christmas Town
// ran every day Dec 10 to Jan 4. Root cause: lib/christmasResearch.parseSelectNights
// read "Dec 11 to Jan 4" as the two nights Dec 11 and Jan 4, and that third-party
// parse outranked the official calendar registered under the listing's slug. The
// ticket line also read the raw day list while the hotel box filtered closures.
// ZooTampa's "Today" on Dec 24 was a Dec 23 ISR copy (Dec 23 was open); the
// midnight cron now rolls event pages over (scripts/check-seasonal-surfaces.mjs).
//
// This test EXECUTES the real page pipeline (christmasLiveEventPageRow, the
// shared day list, the ticket line and the hotel schedule) on the live wf_events
// rows of the three listings, across Dec 22 to Jan 5 in US Eastern.
import { christmasLiveEventPageRow } from "../lib/christmasEventPage.js";
import { parseSelectNights, researchEvent, CHRISTMAS_RESEARCH_CANONICAL } from "../lib/christmasResearch.js";
import { eventStaySchedule, upcomingListedDays } from "../lib/eventStaySchedule.js";
import { ticketDecisionLine, ticketDateShort } from "../lib/ticketDecisionLine.js";
import { siteTodayStr } from "../lib/siteTime.js";
import { inFirstEasternHour } from "../lib/eventDayRevalidate.js";

let pass = 0;
const fails = [];
const ok = (cond, msg) => { if (cond) pass++; else fails.push(msg); };
const eq = (a, b, msg) => ok(JSON.stringify(a) === JSON.stringify(b), `${msg}: got ${JSON.stringify(a)}, want ${JSON.stringify(b)}`);

// Live wf_events rows (read 2026-12-24), only the fields the pipeline reads.
const ROWS = {
  busch: { event_id: "christmas-town-2026", slug: "busch-gardens-christmas-town-2026", event_name: "Busch Gardens Christmas Town", year: 2026, city: "Tampa",
    start_date: "2026-11-13", end_date: "2027-01-04", start_time: null, end_time: null, select_nights: true, timezone: "America/New_York",
    schedule_note: "Select nights November 13 - January 4, included with park admission.", category: "holiday", event_status: "scheduled", lat: 28.0371, lng: -82.4195 },
  zoo: { event_id: "zootampa-christmas-wild-2026", slug: "zootampa-christmas-in-the-wild-2026", event_name: "Christmas in the Wild at ZooTampa", year: 2026, city: "Tampa",
    start_date: "2026-11-27", end_date: "2026-12-30", start_time: "16:00:00", end_time: null, select_nights: true, timezone: "America/New_York",
    schedule_note: "Select nights only. November 27 is the members-only preview. Public event nights remain unconfirmed; check the organizer before planning a public visit.",
    category: "holiday", event_status: "scheduled", lat: 28.013, lng: -82.4696 },
  dover: { event_id: "tampa-bay-festival-of-lights-dover-2026", slug: "tampa-bay-festival-of-lights-dover-2026", event_name: "Tampa Bay's Festival of Lights & Santa's Carnival", year: 2026, city: "Dover",
    start_date: "2026-11-26", end_date: "2026-12-27", start_time: "18:00:00", end_time: null, select_nights: false, timezone: "America/New_York", price_min: 27, price_max: 32,
    schedule_note: "Nightly Nov 26, 2026 to Dec 27, 2026. Gates open at 6:00 PM ET. Drive through only is 6:00 PM to 9:00 PM.", category: "holiday", event_status: "scheduled", lat: 27.94, lng: -82.2 },
};
const page = Object.fromEntries(Object.entries(ROWS).map(([k, row]) => [k, christmasLiveEventPageRow(row, row.slug)]));
// What app/florida-events/[slug]/page.js renders for one Eastern day.
const render = (e, today) => {
  const days = upcomingListedDays(e, today);
  const stay = eventStaySchedule(e, today);
  const checkIn = stay.eligibleDates ? stay.eligibleDates[0] || null : stay.start || null;
  return { days, line: ticketDecisionLine(e, today, { days }), date: ticketDateShort(e, today, days), checkIn };
};

// ── 1. Busch Gardens: the official day list wins, and the cross-month run is read ──
{
  const occ = page.busch.occurrence_dates || [];
  for (const d of ["2026-11-19", "2026-12-03", "2026-12-10", "2026-12-24", "2026-12-25", "2026-12-31", "2027-01-01", "2027-01-04"]) ok(occ.includes(d), `Busch day list includes ${d} (official calendar)`);
  for (const d of ["2026-11-16", "2026-11-30", "2026-12-08"]) ok(!occ.includes(d), `Busch day list leaves out the open-park day ${d}`);
  eq(occ.length, 44, "Busch day list is the 44 official Christmas Town dates");
  const r = render(page.busch, "2026-12-24");
  eq(r.date, "Today", "active today: Busch on Dec 24 says Today, never Next Mon, Jan 4");
  eq(r.checkIn, "2026-12-24", "active today: Busch hotel check-in is Dec 24");
  eq(render(page.busch, "2026-12-23").date, "Today", "Busch Dec 23 says Today");
  eq(render(page.busch, "2027-01-04").line, "Last day", "end of run: Busch Jan 4 says Last day");
  eq(render(page.busch, "2027-01-05").date, null, "end of run: Busch Jan 5 has no next date");
  eq(render(page.busch, "2027-01-05").checkIn, null, "end of run: Busch Jan 5 prefills no hotel night");
  eq(render(page.busch, "2026-12-08").date, "Next Thu, Dec 10", "Busch Dec 8 (open park, no Christmas Town) points at Dec 10");
}

// ── 2. ZooTampa: Dec 24 and 25 are closed; it resumes Dec 26 ──
{
  const r = render(page.zoo, "2026-12-24");
  ok(!/Today/.test(r.line || ""), `blackout: ZooTampa on Dec 24 never says Today (got ${r.line})`);
  eq(r.date, "Next Sat, Dec 26", "blackout skip: ZooTampa on Dec 24 points at Sat, Dec 26");
  eq(r.checkIn, "2026-12-26", "blackout skip: ZooTampa hotel check-in is Dec 26");
  eq(render(page.zoo, "2026-12-25").date, "Next Sat, Dec 26", "blackout skip: ZooTampa on Dec 25 points at Dec 26");
  eq(render(page.zoo, "2026-12-26").date, "Today", "ZooTampa Dec 26 is open: Today");
  eq(render(page.zoo, "2026-12-23").date, "Today", "ZooTampa Dec 23 is open: Today");
  eq(render(page.zoo, "2026-12-31").date, null, "end of run: ZooTampa Dec 31 has no next date");
  ok(/9 PM on Dec 26 to 30/.test(page.zoo.schedule_note || ""), "ZooTampa schedule keeps the 9 PM close for Dec 26 to 30");
}

// ── 3. Festival of Lights (Dover): nightly to Dec 27, organizer's closing-week hours ──
{
  const note = page.dover.schedule_note || "";
  ok(page.dover.occurrence_dates == null, "Dover stays a nightly run (no select-night list)");
  ok(/Dec 25 and Dec 26 the drive through runs 6:00 PM to 10:00 PM and Santa's Village 6:00 PM to 11:00 PM/.test(note), "Dover note: Dec 26 drive through 6 to 10 PM, Santa's Village to 11 PM");
  ok(/through Dec 24 and returns to the North Pole on Dec 25/.test(note) && /no Santa visits Dec 25 to 27/.test(note), "Dover note: no Santa in the workshop after Dec 24");
  ok(!/\bbest\b/i.test(note) && !/[—–]/.test(note), "Dover note has no 'best' and no punctuation dash");
  eq(render(page.dover, "2026-12-26").checkIn, "2026-12-26", "Dover Sat, Dec 26 prefills that night");
  eq(render(page.dover, "2026-12-27").line, "From $27 · Last day", "end of run: Dover Dec 27 says Last day");
  eq(render(page.dover, "2026-12-28").checkIn, null, "end of run: Dover Dec 28 prefills nothing");
}

// ── 4. One answer: the ticket line's day is the hotel check-in day, every day ──
for (const [k, e] of Object.entries(page)) {
  if (!e.occurrence_dates) continue;
  for (let t = Date.UTC(2026, 11, 22); t <= Date.UTC(2027, 0, 5); t += 86400000) {
    const today = new Date(t).toISOString().slice(0, 10);
    const r = render(e, today);
    const named = r.date === "Today" ? today : r.days && r.days[0] || null;
    eq(named, r.checkIn, `${k} ${today}: the ticket line and the hotel box name the same day`);
  }
}

// ── 5. A blackout (structured closed_dates) removes a listed day from BOTH surfaces ──
{
  const e = { event_id: "probe-closure", slug: "probe-closure", start_date: "2026-12-20", end_date: "2026-12-28", select_nights: true,
    occurrence_dates: ["2026-12-20", "2026-12-24", "2026-12-25", "2026-12-26"], closed_dates: ["2026-12-24", "2026-12-25"] };
  const r = render(e, "2026-12-24");
  eq(r.date, "Sat, Dec 26", "blackout Dec 24 and 25 is skipped by the ticket line (one night left: the plain date)");
  eq(r.checkIn, "2026-12-26", "blackout Dec 24 and 25 is skipped by the hotel box");
  eq(ticketDateShort(e, "2026-12-24", []), null, "an empty remaining-day list prints no date");
  eq(ticketDateShort(e, "2026-12-24"), "Today", "control: without the shared list the raw row still reads Dec 24 (why pages pass days)");
}

// ── 6. The parser: cross-month runs, envelopes, undated rows ──
{
  const busch = parseSelectNights("Select dates Nov 13 to Jan 4 (Nov 13 to 15, Nov 20 to 29, Dec 4 to 6, Dec 11 to Jan 4)", "2026-11-13", "2027-01-04");
  ok(busch && busch.includes("2026-12-24") && busch.includes("2027-01-02") && busch.length === 41, `cross-month run "Dec 11 to Jan 4" is every day in it (got ${busch && busch.length})`);
  ok(busch && !busch.includes("2026-11-16") && !busch.includes("2026-12-08"), "the envelope Nov 13 to Jan 4 is not expanded");
  eq(parseSelectNights("Select nights Nov 20 to Jan 3 (exact nights on the ticket calendar)", "2026-11-20", "2027-01-03"), null, "a lone envelope names no nights (was the two fake nights Nov 20 and Jan 3)");
  eq(parseSelectNights("2025 ran select days Nov 28 to Dec 24", null, null), null, "an undated row never expands a run");
  eq(parseSelectNights("Select nights: Dec 18 to Jan 2, 5", "2026-12-01", "2027-01-10"), [
    "2026-12-18", "2026-12-19", "2026-12-20", "2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27",
    "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-05"], "a bare day after a cross-month run stays in the closing month");
  eq(parseSelectNights("Select nights: Dec 4 to 6, 11 to 13", "2026-12-01", "2026-12-31"), ["2026-12-04", "2026-12-05", "2026-12-06", "2026-12-11", "2026-12-12", "2026-12-13"], "same-month runs unchanged");
}

// ── 6b. Audit follow-ups (cold verifier, 2026-12-24) ──
{
  // A closure run is never open days.
  const ex = parseSelectNights("Select nights Dec 4 to Jan 3 except Dec 24 to Dec 31", "2026-12-01", "2027-01-10");
  ok(!ex || !ex.some((d) => d >= "2026-12-24" && d <= "2026-12-31"), `"except Dec 24 to Dec 31" never lists those days (got ${JSON.stringify(ex)})`);
  // Without both dates: two runs are real runs, a lone run is the envelope.
  eq(parseSelectNights("Select dates: Nov 20 to Nov 22, Nov 27 to Nov 29", "2026-11-20", null),
    ["2026-11-20", "2026-11-21", "2026-11-22", "2026-11-27", "2026-11-28", "2026-11-29"], "a start-only row keeps two listed runs");
  // The registry list feeds the day list, never the select-nights flag.
  const selby = CHRISTMAS_RESEARCH_CANONICAL.find((r) => r.id === "selby-lights-in-bloom-2026");
  if (selby) {
    const ev = researchEvent(selby);
    ok(Array.isArray(ev.occurrence_dates) && ev.occurrence_dates.length > 0, "Selby keeps its registry day list");
    ok(ev.select_nights === (selby.select_nights === true || /select (?:nights|dates|days|evenings)/i.test(String(selby.schedule || ""))), `Selby's select-nights flag comes from its prose, not the registry list (got ${ev.select_nights})`);
  } else ok(false, "selby-lights-in-bloom-2026 research row exists");
  // An open-ended day-list row is bounded by its list, not clamped to its first day.
  const open = { event_id: "probe-open", slug: "probe-open", start_date: "2026-11-20", end_date: null, select_nights: true,
    occurrence_dates: ["2026-11-20", "2026-11-22", "2026-11-25", "2026-11-29", "2026-12-05"] };
  eq(upcomingListedDays(open, "2026-11-23"), ["2026-11-25", "2026-11-29", "2026-12-05"], "an open-ended row keeps its later listed days");
  eq(ticketDateShort(open, "2026-11-25", upcomingListedDays(open, "2026-11-25")), "Today", "an open-ended row still says Today on a listed day after opening");
}

// ── 7. Eastern midnight: the day flips at 00:00 ET, and the cron acts in that hour ──
{
  eq(siteTodayStr(new Date("2026-12-24T04:59:59Z")), "2026-12-23", "23:59:59 EST is still Dec 23");
  eq(siteTodayStr(new Date("2026-12-24T05:00:00Z")), "2026-12-24", "00:00:00 EST is Dec 24");
  eq(render(page.zoo, siteTodayStr(new Date("2026-12-24T04:59:59Z"))).date, "Today", "ZooTampa one second before Eastern midnight: Today (Dec 23)");
  eq(render(page.zoo, siteTodayStr(new Date("2026-12-24T05:00:00Z"))).date, "Next Sat, Dec 26", "ZooTampa at Eastern midnight: Next Sat, Dec 26");
  eq(render(page.zoo, siteTodayStr(new Date("2026-12-24T03:00:00Z"))).date, "Today", "10 PM EST Dec 23 is UTC Dec 24 but still Eastern Dec 23");
  ok(inFirstEasternHour(new Date("2026-12-24T05:01:00Z")) && !inFirstEasternHour(new Date("2026-12-24T04:01:00Z")), "the 00:01 EST cron run rolls event pages, the 23:01 one does not");
  ok(inFirstEasternHour(new Date("2027-07-04T04:01:00Z")) && !inFirstEasternHour(new Date("2027-07-04T05:01:00Z")), "the 00:01 EDT cron run rolls event pages, the 01:01 one does not");
}

if (fails.length) {
  console.error(`test-event-next-date: ${fails.length} FAILED of ${pass + fails.length}`);
  for (const f of fails) console.error("  ✗ " + f);
  process.exit(1);
}
console.log(`test-event-next-date: OK - ${pass} assertions EXECUTED on the real page pipeline (3 live rows x Dec 22 to Jan 5 Eastern, parser, closures, midnight)`);
