// Run from the project root with node scripts/test-event-title-context.mjs.
// No network, database, clock or provider dependencies.
import { pastByCity, periods, undatedChanges, archiveMonth } from "../lib/pastEventCalendar.js";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { eventTitleWithYear } from "../lib/eventTitle.js";
import { eventDocumentTitle } from "../lib/eventSeoTitle.js";
import { eventTitleContext } from "../lib/eventTitleContext.js";
import { fitSeoTitle } from "../lib/seoTitleFit.js";

function archive(e, word = "Ended") {
  const bare = eventTitleWithYear(e.event_name, e.year) + " (" + word + ")";
  const local = eventTitleContext(e, bare, word);
  return fitSeoTitle([local || bare + ": Next Dates & Nearby Events", local || bare]);
}
function live(e) {
  const title = eventDocumentTitle(e);
  const local = eventTitleContext(e, title);
  return local ? fitSeoTitle([local]) : title;
}

const market = { event_name: "Sunset Market at Midtown", year: 2026, city: "Tampa" };
const september = archive({ ...market, start_date: "2026-09-03" });
const october = archive({ ...market, start_date: "2026-10-01" });
assert.match(september, /2026: Tampa, Sep 3 \(Ended\)/);
assert.match(october, /2026: Tampa, Oct 1 \(Ended\)/);
assert.doesNotMatch(archive(market), /Tampa/, "do not distinguish two unknown nights");
assert.doesNotMatch(archive({ ...market, city: "" }), /undefined/);
for (const word of ["Cancelled", "Postponed"]) {
  assert.ok(archive(market, word).includes("(" + word + ")"));
  assert.doesNotMatch(archive(market, word), /Tampa|Ended/);
}

const concert = { event_name: "Candlelight: Christmas Classics", year: 2026, city: "Fort Myers", start_date: "2026-12-18" };
const church = archive({ ...concert, venue: "Saint Hilary's Episcopal Church" });
const center = archive({ ...concert, venue: "Gulf Coast Symphony Music & Arts Community Center" });
assert.match(church, /Fort Myers, Saint Hilary's Episcopal Church \(Ended\)/);
assert.match(center, /Fort Myers, Music & Arts Community Center \(Ended\)/);
assert.doesNotMatch(archive(concert), /Church|Center/);

const show = { event_name: "Candlelight: Valentine's Day Special", year: 2027, city: "St. Petersburg", start_date: "2027-02-12", start_time: "18:30:00" };
const stPete = live(show);
const sarasota = live({ ...show, city: "Sarasota" });
assert.match(stPete, /St. Petersburg, Feb 12, 6:30 PM/);
assert.match(sarasota, /Sarasota, Feb 12, 6:30 PM/);
for (const title of [stPete, sarasota, september, october, center, church]) {
  assert.ok(title.length <= 70, title);
  assert.equal((title.match(/202[67]/g) || []).length, 1);
}
for (const other of [
  { ...show, is_free: true }, { ...show, ticket_status: "sold_out" },
  { ...show, christmas_watchlist: true }, { ...show, year: 2028 },
  { event_name: "Next Generation Ballet's Nutcracker", city: "Tampa", year: 2026, start_date: "2026-12-18", end_date: "2026-12-22" },
]) assert.equal(live(other), eventDocumentTitle(other));
assert.equal(archive({ event_name: "Light Up Sistrunk", city: "Fort Lauderdale", year: 2026 }),
  fitSeoTitle(["Light Up Sistrunk 2026 (Ended): Next Dates & Nearby Events", "Light Up Sistrunk 2026 (Ended)"]));

for (const event_name of ["Sunshine Market at Midtown", "Sunday Market at Westshore Marina District"]) {
  const row = { ...market, event_name };
  const first = archive({ ...row, start_date: "2026-09-06" });
  const next = archive({ ...row, start_date: "2026-10-04" });
  assert.match(first, /Sep 6/);
  assert.match(next, /Oct 4/);
  assert.notEqual(first, next);
  assert.match(first, /Ended/);
  assert.doesNotMatch(archive({ ...row, start_date: "2026-09-06" }, "Cancelled"), /Ended/);
}

// January 1 crawl: six archive titles collided across 21 different outings.
// Reproduce each city's performance dates, including the all-caps ballet listing.
const archivedTitles = new Set();
for (const [event_name, city, days] of [
  ["Daniel B. Marshall Live", "Tampa", [14, 15, 22, 29]],
  ["Evan Taylor Jones Live", "Tampa", [16, 23, 30]],
  ["Joe Hite Live", "Tampa", [17, 20, 21, 24, 27, 28]],
  ["Ken Apperson Live", "Tampa", [19, 26, 31]],
  ["New Year's Eve at Dave & Buster's", "Gainesville", [31]],
  ["New Year's Eve at Dave & Buster's", "Jacksonville", [31]],
  ["New Year's Eve at Dave & Buster's", "Tampa", [31]],
  ["Nutcracker! Magical Christmas Ballet", "Jacksonville", [31]],
  ["NUTCRACKER! Magical Christmas Ballet", "St. Petersburg", [27]],
]) {
  for (const day of days) {
    const row = { event_name, city, year: 2026, start_date: "2026-12-" + day };
    const title = archive(row);
    assert.ok(title.includes(city + ", Dec " + day + " (Ended)"), title);
    assert.ok(title.startsWith(/nutcracker/i.test(event_name) ? "Nutcracker! Christmas Ballet" : event_name), title);
    assert.ok(title.length <= 70, title);
    assert.equal(title.match(/2026/g)?.length, 1);
    archivedTitles.add(title.toLowerCase());
  }
}
assert.equal(archivedTitles.size, 21);
const gig = { event_name: "Joe Hite Live", city: "Tampa", year: 2026, start_date: "2026-12-24" };
assert.equal(live(gig), eventDocumentTitle(gig));
assert.doesNotMatch(archive({ ...gig, year: 2027, start_date: "2027-12-24" }), /Tampa|2026/);
assert.doesNotMatch(archive({ ...gig, season_undated: true }), /Dec 24/);
assert.doesNotMatch(archive(gig, "Postponed"), /Ended|Dec 24/);

// The archive is a public lookup by the original month and city. A
// cancelled listing must never look like a past appearance by the artist.
const archiveRows = new Map();
for (const period of periods) {
  assert.match(archiveMonth(period), /2026$/);
  const groups = pastByCity(period);
  assert.ok(groups.length > 0);
  for (const [city, rows] of groups) {
    let previous = "";
    for (const row of rows) {
      assert.ok(row.name && row.city === city && city.trim());
      assert.match(row.slug, /^[a-z0-9-]+$/);
      assert.ok(row.start.startsWith(period + "-") && row.start >= previous);
      assert.equal(new Date(row.start).toISOString().slice(0, 10), row.start);
      assert.ok(!row.status || ["cancelled", "postponed"].includes(row.status));
      assert.ok(!archiveRows.has(row.slug), row.slug);
      archiveRows.set(row.slug, row);
      previous = row.start;
    }
  }
}
assert.equal(archiveRows.get("wild-n-out-live-miami-2026").status, "postponed");
assert.equal(archiveRows.get("forbici-tampa-live-music-2026-12-22-daniel-b-marshall").dateLabel, "Dec 22");
assert.ok(undatedChanges.every(row => !row.start && row.status === "cancelled" && !archiveRows.has(row.slug)));
assert.equal(archiveMonth("2027-12"), null);
assert.deepEqual(pastByCity("constructor"), []);
assert.deepEqual(pastByCity("undated"), []);

const page = readFileSync(new URL("../app/florida-events/[slug]/page.js", import.meta.url), "utf8");
assert.ok(page.includes("eventTitleContext(ended, baseName, word)"));
assert.ok(page.includes("eventTitleContext(e, ordinary)"));
assert.ok(page.includes('openGraph: { type: "article", title: shareTitle,'));
assert.ok(page.includes('twitter: { card: "summary_large_image", title: shareTitle,'));
console.log("event title context passed for cities, dates, venue ties, exceptions and share titles");
