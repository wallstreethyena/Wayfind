// Weekend overnight shows (2026-12-30, /florida/this-weekend and the weekly email): a
// New Year's Eve show that starts Thursday Dec 31 and ends after midnight was listed as a
// Friday Jan 1 pick (Orchestra Miami 8 PM, Sarasota Pineapple Drop 1 PM, Daytona Main Street
// 6 PM, Gainesville Downtown Countdown 8 PM). The stored end date is the after-midnight tail,
// never a second show day. Locks: a single overnight run belongs to the day it starts on
// every weekend surface (regional picks feed the page, the city pages and the email), while
// real Friday shows, Friday-to-Saturday overnights and same-day late shows stay put.
import { overnightRunStartDay, filterByWindow } from "../lib/eventsList.js";
import { regionalWeekendCandidates, weekendRegionByKey } from "../lib/regionalWeekend.js";
import { refreshCuratedDayFields } from "../lib/curatedEvents.js";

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

if (fail.length) { console.error("test-weekend-overnight-shows: FAIL"); for (const f of fail) console.error("  - " + f); process.exit(1); }
console.log(`test-weekend-overnight-shows: OK - ${pass} assertions; a New Year's Eve show that ends after midnight stays on Dec 31`);
