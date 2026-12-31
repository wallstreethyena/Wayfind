// Weekend overnight shows (2026-12-30, /florida/this-weekend and the weekly email): a
// New Year's Eve show that starts Thursday Dec 31 and ends after midnight was listed as a
// Friday Jan 1 pick (Orchestra Miami 8 PM, Sarasota Pineapple Drop 1 PM, Daytona Main Street
// 6 PM, Gainesville Downtown Countdown 8 PM). The stored end date is the after-midnight tail,
// never a second show day. Locks: a single overnight run belongs to the day it starts on
// every weekend surface (regional picks feed the page, the city pages and the email), while
// real Friday shows, Friday-to-Saturday overnights and same-day late shows stay put.
// 2026-12-31: the public connector still answered "what is on Jan 1" with Dec 31 parties, and
// every list built on isEligible (/florida-events, /florida-events/january) and the home strip
// would have kept last night's party up all New Year's Day. lib/overnightRun.js asks the same
// rule for them, and a night with a start time but no stored end time (Red Shoe Drop) counts.
import { overnightRunStartDay, filterByWindow } from "../lib/eventsList.js";
import { regionalWeekendCandidates, weekendRegionByKey } from "../lib/regionalWeekend.js";
import { floridaEventsHubPageModel, isEligible, refreshCuratedDayFields } from "../lib/curatedEvents.js";
import { overnightNightIsOver, overnightNightOf } from "../lib/overnightRun.js";
import { thisWeekOccurrence } from "../lib/thisWeekEvents.js";
import { runTool } from "../lib/connectorTools.js";

const fail = [];
let pass = 0;
const ok = (cond, msg) => { if (cond) pass++; else fail.push(msg); };

/* ---- the shared rule */
const run = (start, end, startTime, endTime, extra = {}) => overnightRunStartDay({ start, end, startTime, endTime, ...extra });
ok(run("2026-12-31", "2027-01-01", "20:00:00", "00:15:00") === "2026-12-31", "Dec 31 8 PM to 12:15 AM belongs to Dec 31");
ok(run("2026-12-31", "2027-01-01", "18:00", "00:00") === "2026-12-31", "a show ending exactly at midnight belongs to the day it starts");
ok(run("2027-01-01", "2027-01-02", "21:00", "01:00") === "2027-01-01", "a Friday to Saturday overnight belongs to Friday");
ok(run("2026-12-31", "2027-01-01", "10:00", "16:00") === null, "a two day daytime run is not an overnight (both days are real)");
ok(run("2026-12-31", "2026-12-31", "19:00", "23:59") === null, "a same day late show is not an overnight");
ok(run("2026-12-30", "2027-01-01", "20:00", "00:30") === null, "a run longer than one night keeps every day");
ok(run("2026-12-31", "2027-01-01", "20:00", "00:30", { selectNights: true }) === null, "select nights rows keep their own day list");
ok(run("2026-12-31", "2027-01-01", "20:00", "00:30", { dates: ["2026-12-31", "2027-01-01"] }) === null, "a verified two day list wins");
ok(run("2026-12-31", "2027-01-01", null, null, { name: "Tampa Riverwalk New Year's Eve Fireworks" }) === "2026-12-31", "a clockless New Year's Eve row is one Dec 31 night");
ok(run("2026-12-31", "2027-01-01", null, null, { name: "Harborwalk Village NYE" }) === "2026-12-31", "NYE in the name counts");
ok(run("2026-12-31", "2027-01-01", null, null, { name: "Winter Art Fair" }) === null, "a clockless Dec 31 to Jan 1 row without a New Year's Eve name keeps both days");
ok(run("2026-12-30", "2026-12-31", null, null, { name: "New Year's Eve Eve" }) === null, "the clockless rule only covers the Dec 31 to Jan 1 night");

ok(run("2026-12-31", "2027-01-01", "20:00", null, { name: "New Year's Eve Red Shoe Drop" }) === "2026-12-31", "a New Year's Eve row with a start time and no end time is one night");
ok(run("2026-12-31", "2027-01-01", "19:00", null, { name: "Rocking New Year 2027 at Sunset Walk" }) === "2026-12-31", "an evening New Year 2027 party with no end time is one night");
ok(run("2026-12-31", "2027-01-01", "10:00", null, { name: "New Year Market" }) === null, "a daytime New Year market keeps both days");
ok(run("2026-12-31", "2027-01-01", "19:30", null, { name: "Winter Jazz" }) === null, "an evening show without a New Year name keeps both days");
ok(run("2026-12-30", "2026-12-31", "20:00", null, { name: "NYE Warmup" }) === null, "the no end time rule only covers Dec 31 to Jan 1");

/* ---- the weekend picks, read Thursday Dec 31 at 7:30 AM ET (the weekly email run) and Wednesday night */
const base = { event_status: "scheduled", state: "FL", source_tier: 1, verification_confidence: "high", card_hook: "Party.", ticket_status: "on_sale" };
const row = (slug, city, county, start_date, end_date, start_time, end_time, extra = {}) =>
  ({ ...base, event_id: slug, slug, event_name: extra.event_name || slug, city, county, start_date, end_date, start_time, end_time, ...extra });
const rows = [
  row("orchestra-miami-new-years-eve-celebration-2026", "Miami Beach", "Miami-Dade", "2026-12-31", "2027-01-01", "20:00:00", "00:15:00"),
  row("downtown-countdown-gainesville-2026", "Gainesville", "Alachua", "2026-12-31", "2027-01-01", "20:00:00", "00:30:00"),
  row("new-years-eve-on-main-street-daytona-beach-2026", "Daytona Beach", "Volusia", "2026-12-31", "2027-01-01", "18:00:00", "02:00:00"),
  row("downtown-sarasota-new-years-eve-pineapple-drop-2026", "Sarasota", "Sarasota", "2026-12-31", "2027-01-01", "13:00", "01:00"),
  row("tampa-riverwalk-new-years-eve-fireworks-2026", "Tampa", "Hillsborough", "2026-12-31", "2027-01-01", null, null, { event_name: "Tampa Riverwalk New Year's Eve Fireworks" }),
  row("icon-park-new-years-eve-beach-ball-drop-orlando-2026", "Orlando", "Orange", "2026-12-31", "2026-12-31", "19:00:00", "23:59:00"),
  row("friday-day-fair-sarasota", "Sarasota", "Sarasota", "2027-01-01", "2027-01-01", "10:00", "16:00"),
  row("friday-late-show-sarasota", "Sarasota", "Sarasota", "2027-01-01", "2027-01-02", "21:00", "01:00"),
  row("panhandle-friday-overnight", "Miramar Beach", "Walton", "2027-01-01", "2027-01-02", "22:00", "01:00"),
];
for (const now of [new Date("2026-12-31T12:30:00Z"), new Date("2026-12-31T02:00:00Z")]) {
  const when = now.toISOString();
  const picks = (key) => regionalWeekendCandidates(rows, weekendRegionByKey(key), now).map((c) => `${c.event.slug}@${c.day}`);
  const all = ["miami", "gainesville", "daytona-beach", "sarasota", "tampa", "orlando", "destin"].flatMap((key) => weekendRegionByKey(key) ? picks(key) : []);
  for (const slug of ["orchestra-miami-new-years-eve-celebration-2026", "downtown-countdown-gainesville-2026", "new-years-eve-on-main-street-daytona-beach-2026",
    "downtown-sarasota-new-years-eve-pineapple-drop-2026", "tampa-riverwalk-new-years-eve-fireworks-2026", "icon-park-new-years-eve-beach-ball-drop-orlando-2026"]) {
    ok(!all.some((p) => p.startsWith(slug + "@")), `${when}: Dec 31 show ${slug} is never a Fri Jan 1 to Sun Jan 3 weekend pick (got ${all.join(", ")})`);
  }
  ok(all.includes("friday-day-fair-sarasota@2027-01-01"), `${when}: a real Friday daytime event stays on Friday`);
  ok(all.includes("friday-late-show-sarasota@2027-01-01"), `${when}: a Friday to Saturday overnight stays on Friday`);
  ok(!all.includes("friday-late-show-sarasota@2027-01-02"), `${when}: the Friday overnight is never also a Saturday pick`);
  if (weekendRegionByKey("destin")) ok(all.includes("panhandle-friday-overnight@2027-01-01"), `${when}: a Central time Friday overnight stays on Friday`);
}

/* ---- the window listings use the same rule (this weekend and Jan 1 tonight) */
const feed = (id, extra) => refreshCuratedDayFields({ id: "wfc:" + id, curated: true, destKind: "internal", dest: "/florida-events/" + id, name: id, ...extra });
const listed = [
  feed("tampa-riverwalk-new-years-eve-fireworks-2026", { name: "Tampa Riverwalk New Year's Eve Fireworks", date: "2026-12-31", endDate: "2027-01-01" }),
  feed("orchestra-miami-new-years-eve-celebration-2026", { date: "2026-12-31", endDate: "2027-01-01", time: "20:00", endTime: "00:15" }),
];
const weekend = filterByWindow(listed, "this-weekend", new Date("2026-12-31T12:30:00Z"));
ok(!weekend.length, `no Dec 31 overnight show is listed for the Jan 1 weekend (got ${weekend.map((e) => e.id + "@" + e.date).join(", ")})`);
const nye = filterByWindow(listed, "tonight", new Date("2026-12-31T20:00:00Z"));
ok(nye.length === 2, `both still list for New Year's Eve tonight (got ${nye.map((e) => e.id).join(", ")})`);

/* ---- Jan 1: last night's party is over everywhere, today's plunge and the long runs stay */
const dated = [
  row("key-west-red-shoe-drop-2026", "Key West", "Monroe", "2026-12-31", "2027-01-01", "20:00:00", null, { event_name: "New Year's Eve Red Shoe Drop" }),
  row("rocking-new-year-2027-at-sunset-walk-2026", "Kissimmee", "Osceola", "2026-12-31", "2027-01-01", "19:00:00", null, { event_name: "Rocking New Year 2027 at Sunset Walk" }),
  row("harborwalk-village-new-years-eve-destin-2026", "Destin", "Okaloosa", "2026-12-31", "2027-01-01", null, null, { event_name: "HarborWalk Village New Year's Eve" }),
  row("downtown-countdown-gainesville-2026", "Gainesville", "Alachua", "2026-12-31", "2027-01-01", "20:00:00", "00:30:00", { event_name: "Downtown Countdown" }),
  row("flora-bama-polar-bear-dip-perdido-key-2027", "Perdido Key", "Escambia", "2027-01-01", "2027-01-01", "12:00:00", null, { event_name: "Flora-Bama Polar Bear Dip" }),
  row("kissimmee-festival-of-lights-2026", "Kissimmee", "Osceola", "2026-11-28", "2027-01-06", null, null, { event_name: "Kissimmee Festival of Lights" }),
];
const parties = dated.slice(0, 4).map((e) => e.slug), others = dated.slice(4).map((e) => e.slug);
const slugs = (list) => list.map((e) => e.slug || e.event_id);
const nyeDay = new Date("2026-12-31T17:00:00Z"), running = new Date("2027-01-01T05:15:00Z"), morning = new Date("2027-01-01T14:00:00Z");
const upcoming = (now) => slugs(dated.filter((e) => isEligible(e, { now })));
ok(upcoming(nyeDay).length === dated.length, "Dec 31 at noon: every party is upcoming");
ok(parties.every((s) => upcoming(running).includes(s)), "12:15 AM: a party that is still running is not cut");
ok(parties.every((s) => !upcoming(morning).includes(s)), `Jan 1 at 9 AM: no party is upcoming (got ${upcoming(morning).join(", ")})`);
ok(others.every((s) => upcoming(morning).includes(s)), "Jan 1 at 9 AM: the plunge and the nightly lights stay");
ok(overnightNightOf(dated[5]) === null && !overnightNightIsOver(dated[5], morning), "a long run is never an overnight night");
const both = (extra) => ({ ...row("two-days", "Tampa", "Hillsborough", "2027-01-15", "2027-01-16", "20:00:00", "01:00:00"), ...extra });
for (const [what, e] of [
  ["two nights in January", both({})],
  ["two nights in January with a nightly note", both({ schedule_note: "Friday and Saturday, 8 PM to 1 AM nightly" })],
  ["a Friday evening to Saturday afternoon festival", both({ start_time: "17:00:00", end_time: "16:00:00" })],
]) {
  ok(overnightNightOf(e) === null && isEligible(e, { now: new Date("2027-01-16T15:00:00Z") }) && thisWeekOccurrence(e, "2027-01-16") === "2027-01-16", `${what} keeps its second day`);
}
ok(overnightNightOf({ ...dated[0], event_name: "New Year's Eve and New Year's Day Celebration" }) === null, "a row that names New Year's Day keeps Jan 1");
ok(overnightNightOf({ ...dated[0], visit_schedule: { date_hours: { "2026-12-31": [["20:00", "23:59"]], "2027-01-01": [["12:00", "18:00"]] } } }) === null, "a row with its own Jan 1 hours keeps Jan 1");
const hub = slugs(floridaEventsHubPageModel({ ok: true, rows: dated }, { now: morning, railKeys: [] }).eligible);
ok(parties.every((s) => !hub.includes(s)) && others.every((s) => hub.includes(s)), `/florida-events on Jan 1 drops the parties only (got ${hub.join(", ")})`);
ok(dated.slice(0, 4).every((e) => thisWeekOccurrence(e, "2026-12-31") === "2026-12-31" && thisWeekOccurrence(e, "2027-01-01") === null), "the home strip files a party under Dec 31, never under Jan 1");
const ask = async (args, now) => { const out = await runTool("find_events", { limit: 20, ...args }, { readEvents: async () => dated }, now); return (out.structuredContent || out).events || []; };
const jan1 = (await ask({ start_date: "2027-01-01" }, nyeDay)).map((e) => e.event_id);
ok(parties.every((s) => !jan1.includes(s)) && others.every((s) => jan1.includes(s)), `the connector asked about Jan 1 answers Jan 1 (got ${jan1.join(", ")})`);
const tonight = (await ask({ when: "today" }, nyeDay)).map((e) => e.event_id);
ok(parties.every((s) => tonight.includes(s)), `the connector asked about tonight still answers every party (got ${tonight.join(", ")})`);

// After midnight Eastern the night is still on until it closes, in the party's own time zone.
const at = async (now, args = { when: "today" }) => (await ask(args, new Date(now))).map((e) => e.event_id);
const strip = (e, now) => thisWeekOccurrence(e, "2027-01-01", { now: new Date(now) }) !== null;
const gainesville = dated[3], destin = { ...dated[2], start_time: "20:00:00", end_time: "00:30:00" };
ok(strip(gainesville, "2027-01-01T05:15:00Z") && !strip(gainesville, "2027-01-01T05:45:00Z"), "home strip, Eastern party closing 12:30 AM: up at 12:15, gone at 12:45");
ok(strip(destin, "2027-01-01T06:15:00Z") && !strip(destin, "2027-01-01T06:45:00Z"), "home strip, Central party closing 12:30 AM: up at 12:15 Central, gone at 12:45 Central");
ok(strip(dated[0], "2027-01-01T08:45:00Z") && !strip(dated[0], "2027-01-01T09:15:00Z"), "home strip, Eastern party with no stored end: gone after 4 AM Eastern");
ok(strip(dated[2], "2027-01-01T09:45:00Z") && !strip(dated[2], "2027-01-01T10:15:00Z"), "home strip, Central party with no stored end: gone after 4 AM Central");
const quarterPast = await at("2027-01-01T05:15:00Z"), quarterTo = await at("2027-01-01T05:45:00Z"), nine = await at("2027-01-01T14:00:00Z");
ok(parties.every((s) => quarterPast.includes(s)), `connector "today" at 12:15 AM keeps every running party (got ${quarterPast.join(", ")})`);
ok(!quarterTo.includes("downtown-countdown-gainesville-2026") && quarterTo.includes("harborwalk-village-new-years-eve-destin-2026"), "connector at 12:45 AM drops the 12:30 close and keeps the Destin countdown");
ok(parties.every((s) => !nine.includes(s)), "connector \"today\" at 9 AM Jan 1 has no party");
for (const args of [{ when: "this_weekend" }, { when: "tomorrow" }, { when: "next_7_days" }, { when: "next_30_days" }, {}]) {
  const got = await at("2027-01-01T05:15:00Z", args);
  ok(parties.every((s) => !got.includes(s)), `connector ${args.when || "with no dates"} at 12:15 AM Jan 1 never answers a Dec 31 party (got ${got.join(", ")})`);
}
const detail = async (now) => { const out = await runTool("get_event_details", { event_id: "downtown-countdown-gainesville-2026" }, { readEvents: async () => dated }, new Date(now)); return out.structuredContent || out; };
const live = await detail("2027-01-01T05:15:00Z");
ok(live.next_date === "2026-12-31" && /8pm/.test(live.hours_that_day || "") && !live.day_not_confirmed, `a running party's details keep its night and hours (got ${live.next_date}, ${live.hours_that_day})`);
const jan1Night = await at("2027-01-01T05:15:00Z", { start_date: "2027-01-01" });
ok(parties.every((s) => !jan1Night.includes(s)), "asked for the date Jan 1, even at 12:15 AM, the connector never answers a Dec 31 party");

if (fail.length) { console.error("test-weekend-overnight-shows: FAIL"); for (const f of fail) console.error("  - " + f); process.exit(1); }
console.log(`test-weekend-overnight-shows: OK - ${pass} assertions; a New Year's Eve show that ends after midnight stays on Dec 31`);
