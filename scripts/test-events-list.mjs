// v5.50 audit remediation, Phase 5 — event LIST window logic (prebuild).
// The date math for this-weekend/tonight/this-month must be correct and
// inclusive so a shared /events/[city]/this-weekend URL always shows the
// right window.
import { EVENT_WINDOWS, isEventWindow, windowRange, eventInWindow, filterByWindow, spreadAcrossDays } from "../lib/eventsList.js";
import { readFileSync } from "node:fs";
import { eventInWeekendRegion, regionalWeekendPicks, weekendRegion } from "../lib/regionalWeekend.js";
import { eventHoursOnDay } from "../lib/eventVisitFacts.js";
import { providerEventJsonLd } from "../lib/providerEventJsonLd.js";

let failures = 0;
const fail = (m) => { console.error("test-events-list: FAIL — " + m); failures++; };

// The regional shortlist rolls over in Eastern time, excludes past shows
// and requires a confirmed opening date for select-date events.
{
  const now = new Date("2026-11-29T02:00:00Z"); // Saturday 9 PM ET
  const tampa = weekendRegion("tampa", "this-weekend");
  const sarasota = weekendRegion("sarasota", "this-weekend");
  const show = {
    slug: "local-show", event_id: "local-show", state: "FL", county: "Pinellas County", city: "St. Petersburg",
    event_status: "scheduled", source_tier: 1, verification_confidence: "high", card_hook: "An evening concert.",
    start_date: "2026-11-28", end_date: "2026-11-29", start_time: "18:00", end_time: "20:00",
    timezone: "America/New_York", select_nights: true, occurrence_dates: ["2026-11-28", "2026-11-29"],
  };
  const sunday = regionalWeekendPicks([show], tampa, now);
  if (sunday.length !== 1 || sunday[0].day !== "2026-11-29") fail("Saturday's ended show should advance to its confirmed Sunday performance");
  if (regionalWeekendPicks([{ ...show, occurrence_dates: ["2026-11-28"] }], tampa, now).length) fail("an already ended show must leave the shortlist");
  if (regionalWeekendPicks([{ ...show, occurrence_dates: undefined, start_date: "2026-11-20" }], tampa, now).length) fail("an unconfirmed select weekend must not be inferred from its season range");
  if (regionalWeekendPicks([{ ...show, event_status: "sold_out" }], tampa, now).length) fail("sold-out listings must not headline a weekend shortlist");
  if (regionalWeekendPicks([show], sarasota, now).length) fail("Tampa Bay picks must not leak into the Sarasota–Bradenton shortlist");
  if (!eventInWeekendRegion({ stateCode: "FL", city: "Bradenton" }, sarasota)) fail("Bradenton feed listings are local to the Sarasota–Bradenton weekend");
  if (weekendRegion("tampa", "tonight") !== null) fail("the regional shortlist should only affect weekend pages");
  const specialHours = { ...show, visit_schedule: { date_hours: { "2026-11-29": [["14:00", "16:00"]] } } };
  if (eventHoursOnDay(specialHours, "2026-11-29") !== "2pm to 4pm") fail("show the selected day's verified hours before the default time");
}

// 1. Window slugs are recognized; a detail slug is not.
if (!isEventWindow("this-weekend")) fail("this-weekend should be a window");
if (!isEventWindow("tonight")) fail("tonight should be a window");
if (!isEventWindow("this-month")) fail("this-month should be a window");
if (isEventWindow("orlando-shakespeare-summer--tm_123")) fail("an event-detail slug must NOT be a window");
if (Object.keys(EVENT_WINDOWS).length !== 3) fail("expected exactly 3 windows");

// 2. tonight = today only (inclusive).
{
  const now = new Date("2026-07-15T16:00:00Z"); // Wed Jul 15 2026
  const r = windowRange("tonight", now);
  if (r.start !== "2026-07-15" || r.end !== "2026-07-15") fail(`tonight range wrong: ${JSON.stringify(r)}`);
  if (!eventInWindow({ date: "2026-07-15" }, "tonight", now)) fail("today's event should be tonight");
  if (eventInWindow({ date: "2026-07-16" }, "tonight", now)) fail("tomorrow must not be tonight");
}

// 3. this-weekend from a weekday = the upcoming Fri-Sun.
{
  const wed = new Date("2026-07-15T16:00:00Z"); // Wed Jul 15
  const r = windowRange("this-weekend", wed);
  if (r.start !== "2026-07-17" || r.end !== "2026-07-19") fail(`this-weekend (from Wed) should be Fri17-Sun19, got ${JSON.stringify(r)}`);
  if (!eventInWindow({ date: "2026-07-18" }, "this-weekend", wed)) fail("Sat should be in this-weekend");
  if (eventInWindow({ date: "2026-07-20" }, "this-weekend", wed)) fail("Mon must not be in this-weekend");
  if (eventInWindow({ date: "2026-07-16" }, "this-weekend", wed)) fail("Thu must not be in this-weekend");
}

// 4. this-weekend WHILE it's the weekend uses the current one (from today).
{
  const sat = new Date("2026-07-18T16:00:00Z"); // Sat Jul 18
  const r = windowRange("this-weekend", sat);
  if (r.start !== "2026-07-18" || r.end !== "2026-07-19") fail(`this-weekend (from Sat) should be Sat18-Sun19, got ${JSON.stringify(r)}`);
}

// 5. this-month = today .. +31d inclusive.
{
  const now = new Date("2026-07-15T16:00:00Z");
  const r = windowRange("this-month", now);
  if (r.start !== "2026-07-15") fail("this-month should start today");
  if (!eventInWindow({ date: "2026-08-10" }, "this-month", now)) fail("an event 26 days out should be in this-month");
  if (eventInWindow({ date: "2026-09-01" }, "this-month", now)) fail("48 days out must not be in this-month");
}

// 6. filterByWindow keeps only in-window, drops undated/malformed.
{
  const wed = new Date("2026-07-15T16:00:00Z");
  const evs = [{ date: "2026-07-18" }, { date: "2026-07-20" }, { date: "" }, { date: "not-a-date" }, {}];
  const kept = filterByWindow(evs, "this-weekend", wed);
  if (kept.length !== 1 || kept[0].date !== "2026-07-18") fail(`filterByWindow kept wrong set: ${JSON.stringify(kept)}`);
}

// A window listing supplies the occurrence to both the card and its JSON-LD.
{
  const now = new Date("2026-11-27T21:00:00Z");
  const series = { name: "Bridge Street", date: "2026-11-21", endDate: "2026-12-26", time: "14:00", endTime: "20:00",
    timezone: "America/New_York", dayRule: { k: "w", d: [6], x: [] }, dest: "/florida-events/bridge-street" };
  const [next] = filterByWindow([series], "this-weekend", now);
  if (next?.date !== "2026-11-28" || next.dest !== series.dest) fail("select Saturday's occurrence and preserve the event destination");
  if (next?.time || next?.endDate || next?.endTime) fail("never attach opening-day clocks or the season end to an unclocked occurrence");
  const dates = { ...series, occurrences: ["2026-11-29", "2026-11-27", "2026-11-28"],
    visitFacts: { visit_schedule: { excluded_dates: ["2026-11-27"], date_hours: { "2026-11-28": [["09:00", "11:00"], ["18:00", "20:00"]] } } } };
  const [second] = filterByWindow([dates], "this-weekend", new Date("2026-11-28T21:00:00Z"));
  if (second?.date !== "2026-11-28" || second?.time !== "18:00" || second?.endTime !== "20:00") fail("select the remaining verified session on the venue clock");
  const schema = providerEventJsonLd({ ...second, venue: "Bridge Street", city: "Bradenton Beach", state: "FL" }, { pageUrl: "https://www.gowayfind.com" + second.dest });
  if (schema?.startDate !== "2026-11-28T18:00:00-05:00" || schema.endDate !== "2026-11-28T20:00:00-05:00") fail("card and structured data identify one venue-local session");
  const [listed] = filterByWindow([{ ...series, status: "sold_out", ticketed: true, destKind: "internal" }], "this-weekend", now);
  if (listed?.windowAvailability !== "sold_out" || listed.ticketed || filterByWindow([{ ...series, status: "sold_out", destKind: "external" }], "this-weekend", now).length) fail("a sold-out listing cannot send visitors to an external checkout");
  const [closed] = filterByWindow([dates], "this-weekend", now);
  if (closed?.date !== "2026-11-28") fail("an explicit closure overrides a listed date");
  if (filterByWindow([{ ...series, dayRule: { k: "r", x: [] } }, { ...series, status: "cancelled" }], "this-weekend", now).length) fail("unknown recurring nights and cancelled events have no dated card");
  const overnight = { date: "2026-11-28", endDate: "2026-11-29", time: "22:00", endTime: "02:00" };
  const [late] = filterByWindow([overnight], "this-weekend", now);
  if (late?.endDate !== overnight.endDate || late?.endTime !== "02:00" || late.windowSeries) fail("preserve a single ticketed performance that crosses midnight");
  const once = { name: "One show", date: "2026-11-28", time: "19:30", dest: "/events/sarasota/one-show" };
  const [single] = filterByWindow([once], "this-weekend", now);
  if (single?.date !== once.date || single?.time !== once.time || single?.dest !== once.dest || series.date !== "2026-11-21") fail("one-off tickets and the source rows retain their dates");
}

// 7. spreadAcrossDays (2026-10-23): a date-ordered feed capped at 60 must not
// collapse "this-month" onto its first weekend. 31 days x 20 events each:
// every day appears, no day gets more than ceil(60/31)=2, order is by date,
// and within a day the feed's ranking is kept.
{
  const feed = [];
  for (let d = 0; d < 31; d++) {
    const day = new Date(Date.UTC(2026, 9, 23 + d)).toISOString().slice(0, 10);
    for (let k = 0; k < 20; k++) feed.push({ id: `${day}#${k}`, date: day, rank: k });
  }
  const out = spreadAcrossDays(feed, 60);
  const days = new Map(); out.forEach((e) => days.set(e.date, (days.get(e.date) || 0) + 1));
  if (out.length !== 60) fail(`spreadAcrossDays should keep 60, kept ${out.length}`);
  if (days.size !== 31) fail(`every one of 31 days should appear, got ${days.size}`);
  if (Math.max(...days.values()) > 2) fail("no day may hold more than 2 of 60 slots across 31 days");
  for (let i = 1; i < out.length; i++) {
    const a = out[i - 1], b = out[i];
    if (a.date > b.date) { fail("output must be in date order"); break; }
    if (a.date === b.date && a.rank > b.rank) { fail("within a day the feed ranking must be kept"); break; }
  }
  if (out[0].rank !== 0) fail("each day's top-ranked event must be its first pick");
  // Negative control: the old slice(0,60) really did collapse onto 3 days.
  const old = new Set(feed.slice(0, 60).map((e) => e.date));
  if (old.size !== 3) fail(`control: slice(0,60) should cover 3 days, covered ${old.size}`);
  // Under the cap nothing is dropped or reordered; bad cap yields [].
  const small = feed.slice(0, 10);
  if (JSON.stringify(spreadAcrossDays(small, 60)) !== JSON.stringify(small)) fail("under the cap the list must pass through unchanged");
  if (spreadAcrossDays(feed, 0).length !== 0 || spreadAcrossDays(null, 60).length !== 0) fail("cap 0 / null input must yield []");
}

// 8. The window page actually uses it (code, comments stripped) and no longer
// hard-slices the filtered feed.
{
  const src = readFileSync("app/events/[city]/[slug]/page.js", "utf8").replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:])\/\/.*$/gm, "$1");
  if (!/const\s+events\s*=\s*spreadAcrossDays\(\s*filterByWindow\(/.test(src)) fail("EventListPage must build events with spreadAcrossDays(filterByWindow(...), N)");
  if (/filterByWindow\([^)]*\)\s*\.slice\(/.test(src)) fail("EventListPage still slices the date-ordered feed directly");
}

// December 11 audit: never borrow a different day's time or price.
{
  const { weekendVisit, weekendPickFactLine } = await import("../lib/weekendVisit.js");
  const selby = { slug: "selby-gardens-lights-in-bloom-2026" };
  if (!weekendVisit(selby, "2026-12-12")?.price.includes("$34") ||
      weekendVisit(selby, "2026-12-24") || weekendVisit(selby, "2027-12-12")) fail("Selby general admission must respect season and closures");
  if (!/6:30pm.*\$34/.test(weekendPickFactLine(selby, "2026-12-19"))) fail("verified hours and price should appear together on the next weekend");
  if (weekendPickFactLine({}, "2026-12-19") !== "Hours not confirmed · Admission not confirmed") fail("unknown fields should be identified separately");
  if (/\$34/.test(weekendPickFactLine(selby, "2026-12-24"))) fail("known seasonal admission must not carry into a closure");
  const event = { dest: "/florida-events/sarasota-orchestra-happy-holley-days-2026" };
  if (weekendVisit(event, "2026-12-12")?.hours !== "7:30pm" ||
      weekendVisit(event, "2026-12-13")?.hours !== "4pm" ||
      weekendVisit(event, "2026-12-14")) fail("show starts belong to a single date");
  const { buildEventFaq } = await import("../lib/eventFaq.js");
  const items = buildEventFaq({ name: "Village", when: "Noon", verifiedDay: "2026-12-11" },
    [{ topic: "when", a: "Morning", researchDay: "2026-12-10" }]);
  if (!items.some(i => i.topic === "when" && i.a.includes("Noon")) || items.some(i => i.a === "Morning")) fail("stale FAQ overrides verified time");
}

if (failures) process.exit(1);
console.log("test-events-list: OK — window date math is correct and inclusive; detail slugs aren't mistaken for windows; capped lists spread across every day");
