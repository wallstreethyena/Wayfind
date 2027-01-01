#!/usr/bin/env node
// scripts/check-poster-seasons.mjs - the seasonal homepage posters (Fall,
// Halloween, Christmas) show and hide on their own every year. EXECUTED: it
// CALLS lib/posterSeasons.js, lib/dayparts.js orderFor and the exact track
// predicate DaypartRail uses (railOnPosterTrack) for 2026, 2027 and 2028
// (Thanksgiving: Nov 26 2026, Nov 25 2027, Nov 23 2028). The DaypartRail
// component itself cannot be rendered in plain node here (it is wired to
// browser-only data hooks), so the last section is a STATIC check that the
// component calls the shared predicate - said plainly, not claimed as a render.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { posterSeasonLive, posterSeasonWindow, railOnPosterTrack, POSTER_SEASONS, newYearsPosterYear, christmasHubLive, posterDropLive } from "../lib/posterSeasons.js";
import { DAYPARTS, DAYPART_IDS, orderFor, halloweenLeads, christmasLeads, newYearLeads } from "../lib/dayparts.js";
import { siteTodayStr } from "../lib/siteTime.js";
import { RAILS } from "../lib/rails.js";
import { activeSeasonalHubs } from "../lib/seasonalSearch.js";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : (fail++, console.log("  FAIL:", m)); };
const day = (d, n) => new Date(Date.parse(d + "T00:00:00Z") + n * 864e5).toISOString().slice(0, 10);
const ids = RAILS.map((r) => r.id);
const byId = new Map(RAILS.map((r) => [r.id, r]));
// What the track really shows: the ordered ids through the real predicate.
const track = (band, today) => orderFor(band, ids, today).filter((id) => railOnPosterTrack(byId.get(id), today));

const THANKS = { 2026: "2026-11-26", 2027: "2027-11-25", 2028: "2028-11-23" };
for (const y of [2026, 2027, 2028]) {
  const fall = posterSeasonWindow("augtober", y), hw = posterSeasonWindow("halloween", y), xm = posterSeasonWindow("christmas", y);
  const yearTurnsOnTime = newYearsPosterYear(new Date(`${y}-12-01T01:12:59Z`)) === null
    && newYearsPosterYear(new Date(`${y}-12-01T01:13:00Z`)) === y + 1
    && newYearsPosterYear(new Date(`${y + 1}-01-01T04:59:59Z`)) === y + 1
    && newYearsPosterYear(new Date(`${y + 1}-01-01T05:00:00Z`)) === null;
  ok(fall.start === `${y}-08-15` && fall.end === `${y}-11-10` && yearTurnsOnTime,
    `${y}: Fall runs Aug 15 to Nov 10 and New Year's runs Nov 30 8:13 p.m. to Jan 1 midnight Eastern`);
  const promotedFall = (date) => activeSeasonalHubs(undefined, date).some((hub) => hub.slug === "fall-in-florida");
  ok(promotedFall(`${y}-08-15`) && promotedFall(`${y}-11-10`) && !promotedFall(`${y}-11-11`) && !promotedFall(`${y}-08-14`), `${y}: Fall navigation follows the annual display dates`);
  ok(hw.start === `${y}-10-10` && hw.end === `${y}-10-31`, `${y}: halloween window Oct 10 .. Oct 31`);
  ok(xm.start === `${y}-10-13` && xm.end === `${y}-12-25`, `${y}: christmas window Oct 13 .. Dec 25 (got ${xm.end})`);
  for (const [id, w] of [["augtober", fall], ["halloween", hw], ["christmas", xm], ["newyear", posterSeasonWindow("newyear", y)]]) {
    ok(posterSeasonLive(id, w.start), `${y} ${id}: start day ${w.start} live`);
    ok(!posterSeasonLive(id, day(w.start, -1)), `${y} ${id}: day before start not live`);
    ok(posterSeasonLive(id, w.end), `${y} ${id}: end day ${w.end} live`);
    ok(!posterSeasonLive(id, day(w.end, 1)), `${y} ${id}: day after end not live`);
    // mid-season, and the far side of the year
    ok(posterSeasonLive(id, day(w.start, 3)), `${y} ${id}: three days in is live`);
  }
  ok(!posterSeasonLive("christmas", `${y + 1}-01-01`) && !posterSeasonLive("christmas", `${y + 1}-01-02`), `${y}: christmas gone Jan 1 and Jan 2`);
  ok(posterSeasonLive("christmas", `${y}-12-25`) && !posterSeasonLive("christmas", `${y}-06-15`), `${y}: christmas live Dec 25, not in June`);
  ok(!posterSeasonLive("christmas", `${y}-01-02`) && !posterSeasonLive("christmas", `${y}-01-01`), `${y}: the previous season's Jan 1 and Jan 2 are not live`);
  const before = siteTodayStr(new Date(`${y}-12-26T04:59:59Z`));
  const after = siteTodayStr(new Date(`${y}-12-26T05:00:00Z`));
  ok(christmasLeads(before) && newYearLeads(after) && !posterSeasonLive("christmas", after) && posterSeasonLive("newyear", after), `${y}: exact Eastern midnight switch`);
  ok(christmasHubLive(before) && !christmasHubLive(after) && !christmasHubLive(`${y+1}-01-01`), `${y}: the home page Christmas card leaves with the Christmas poster`);
  ok(posterDropLive("christmas", before) && !posterDropLive("christmas", after) && posterDropLive("today", after), `${y}: Christmas collection retires, ordinary selections survive`);
  ok(posterSeasonLive("breakfast", `${y}-03-03`) && posterSeasonLive("tonight", `${y}-07-04`), `${y}: non-seasonal rails are always live`);
  ok(!halloweenLeads(`${y}-10-24`) && halloweenLeads(`${y}-10-25`) && halloweenLeads(`${y}-10-31`) && !halloweenLeads(`${y}-11-01`), `${y}: halloweenLeads is active Oct 25..Oct 31 every year`);
  ok(!christmasLeads(`${y}-10-31`) && christmasLeads(`${y}-11-01`) && christmasLeads(`${y}-12-25`) && !christmasLeads(`${y}-12-26`) && !christmasLeads(`${y}-12-31`) && !christmasLeads(`${y + 1}-01-01`) && !christmasLeads(`${y + 1}-01-02`), `${y}: Christmas leads Nov 1 through Dec 25, inclusive`);
  for (const band of DAYPART_IDS) {
    // Execute the exact ordered and filtered track on every date, including
    // leap year, rather than checking only a helper or a few boundary dates.
    for (let d = `${y}-01-01`; d.startsWith(String(y)); d = day(d, 1)) {
      const t = track(band, d);
      const expected = d.slice(5) >= '11-01' && d.slice(5) <= '12-25';
      ok((t[0] === 'newyear') === (d.slice(5) >= '12-26' && d.slice(5) <= '12-31'), `${band} ${d}: NYE first exactly Dec26–31`);
      ok((t[0] === 'christmas') === expected, `${band} ${d}: Christmas first exactly Nov 1 through Dec 25 (got ${t[0]})`);
    }
    const t24 = track(band, `${y}-10-24`);
    const t25 = track(band, `${y}-10-25`);
    const t31 = track(band, `${y}-10-31`);
    ok(t24[0] === "augtober" && t24[1] === "halloween", `${y} ${band} Oct 24: Fall leads before Oct 25`);
    ok(t25[0] === "halloween" && t25[1] === "augtober", `${y} ${band} Oct 25: Halloween leads and Fall in Florida is right of Halloween`);
    ok(t31[0] === "halloween" && t31[1] === "augtober", `${y} ${band} Oct 31: Halloween still leads and Fall in Florida is right of Halloween`);
  }
}
ok(posterSeasonLive("augtober", "garbage") && posterSeasonLive("halloween", ""), "a malformed date fails open (never blanks the track)");
for (const invalid of [undefined, null, "", "garbage", "2026-1-01", "2026-11-1", "xxxx-11-01"]) ok(!christmasLeads(invalid) && !newYearLeads(invalid), `invalid date ${String(invalid)} never promotes Christmas`);
ok(Object.keys(POSTER_SEASONS).sort().join() === "augtober,christmas,halloween,newyear,season", "the window table covers Fall, Halloween, Christmas, New Year and Summer Picks");

// The specific calls from the request, through the real predicate
ok(!railOnPosterTrack(byId.get("augtober"), "2026-08-14") && railOnPosterTrack(byId.get("augtober"), "2026-08-15"), "Fall absent Aug 14, present Aug 15");
ok(byId.get("halloween").seasonalThrough === undefined, "lib/rails.js no longer hard-codes a halloween seasonalThrough");
ok(!railOnPosterTrack({ id: "x", seasonalThrough: "2026-10-31" }, "2026-11-01") && railOnPosterTrack({ id: "x", seasonalThrough: "2026-10-31" }, "2026-10-31"), "generic per-rail seasonalThrough still honoured");
ok(!railOnPosterTrack({ id: "x", posterHidden: true }, "2026-10-14") && !railOnPosterTrack({ id: "x", artStale: true }, "2026-10-14") && !railOnPosterTrack({ id: "x", retiredInto: "y" }, "2026-10-14"), "posterHidden / artStale / retiredInto still hide a poster");

for (const band of DAYPART_IDS) {
  const raw = orderFor(band, ids, "2026-10-14");
  ok(raw.indexOf("halloween") === raw.indexOf("augtober") + 1, `${band}: halloween directly after augtober in orderFor on Oct 14 2026 (got ${raw.slice(0, 4).join(", ")})`);
  ok(DAYPARTS[band].order.indexOf('halloween') === DAYPARTS[band].order.indexOf('augtober') + 1 && DAYPARTS[band].order.includes('halloween'), `${band}: the band's own list seats halloween directly after augtober`);
  const noDate = orderFor(band, ids);
  ok(noDate.indexOf("halloween") === noDate.indexOf("augtober") + 1, `${band}: and in the static (no date) order`);
  const t = track(band, "2026-10-14");
  ok(t[0] === "augtober" && t[1] === "halloween" && t.includes("christmas") && t.indexOf("christmas") > 1, `${band} Oct 14 2026: track starts Fall, Halloween, Christmas behind (got ${t.slice(0, 4).join(", ")})`);
  const nov = track(band, "2026-11-01");
  ok(!nov.includes("halloween") && nov.includes("augtober") && nov.includes("christmas"), `${band}: halloween absent Nov 1, fall and christmas present`);
  // Owner, 2026-11-05: TRENDING NOW is the second poster, right next to
  // Christmas; Fall stays visible immediately after it through Nov 10.
  ok(nov[0] === "christmas" && nov[1] === "augtober" && nov[2] === "trending", `${band} Nov 1: Christmas first, Fall second, Trending Now immediately right of Fall (got ${nov.slice(0, 4).join(", ")})`);
  const late = track(band, "2026-11-11");
  ok(late[0] === "christmas" && late[1] === "trending", `${band} Nov 11: Fall gone, Trending Now right next to Christmas (got ${late.slice(0, 3).join(", ")})`);
  ok(track(band, "2026-11-23")[0] === "christmas" && !track(band, "2026-11-23").includes("augtober"), `${band}: Fall retired now, Nov 23 2026`);
  for (const date of ["2026-11-11", "2026-11-23", "2027-01-01", "2027-08-14"]) ok(!track(band, date).includes("augtober"), `${band}: Fall remains retired on ${date}`);
  ok(track(band, "2027-08-15").includes("augtober"), `${band}: Fall returns Aug 15 2027`);
  ok(track(band, "2026-12-31")[0] === "newyear" && !track(band, "2026-12-31").includes("christmas"), `${band}: NYE first Dec 31, Christmas gone`);
  ok(!track(band, "2027-01-01").includes("christmas") && !track(band, "2027-01-01").includes("newyear"), `${band}: normal shelf Jan 1 2027`);
  ok(!track(band, "2027-01-02").includes("christmas") && !track(band, "2027-01-02").includes("halloween") && !track(band, "2027-01-02").includes("augtober"), `${band}: all three seasonal posters gone Jan 2 2027`);
  ok(track(band, "2027-07-15").filter((id) => POSTER_SEASONS[id]).join() === "season", `${band}: July carries only the Summer Picks seasonal poster`);
  ok(!track(band, "2026-11-03").includes("season") && !track(band, "2027-05-31").includes("season") && track(band, "2027-06-01").includes("season") && track(band, "2027-08-31").includes("season") && !track(band, "2027-09-01").includes("season"), `${band}: Summer Picks absent in November and May 31, present Jun 1 through Aug 31, absent Sep 1`);
  // A mutated band list cannot break the Halloween adjacency
}
ok((() => { const o = orderFor("morning", ["a", "halloween", "b", "augtober", "c"]); return o.indexOf("halloween") === o.indexOf("augtober") + 1; })(), "orderFor re-seats halloween next to augtober even if a band list is edited wrongly");
ok((() => { const o = orderFor("morning", ["a", "augtober", "b", "halloween", "c"], "2027-10-25"); return o.indexOf("augtober") === o.indexOf("halloween") + 1; })(), "orderFor seats halloween immediately ahead of augtober on Oct 25-31 even if a band list is edited wrongly");

// ── Static wiring (not a render; DaypartRail cannot load under plain node) ──
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:\\])\/\/.*$/gm, "$1");
const dr = strip(readFileSync(path.join(ROOT, "app/components/DaypartRail.js"), "utf8"));
ok(/import\s*\{\s*railOnPosterTrack\s*\}\s*from\s*"\.\.\/\.\.\/lib\/posterSeasons\.js"/.test(dr), "DaypartRail imports railOnPosterTrack");
ok((dr.match(/railOnPosterTrack\(r, siteDay\)/g) || []).length === 1, "the track filter calls railOnPosterTrack(r, siteDay) exactly once (siteDay = useSiteToday(), the midnight-aware Eastern date)");
ok(!/\.seasonalThrough/.test(dr), "DaypartRail no longer carries its own halloween-era seasonalThrough check");
const rl = strip(readFileSync(path.join(ROOT, "lib/rails.js"), "utf8"));
ok(!/seasonalThrough\s*:\s*"20\d\d-/.test(rl), "lib/rails.js carries no dated seasonalThrough literal");

console.log(`\ncheck-poster-seasons: ${fail ? "FAIL" : "OK"} - ${pass} assertions; windows computed for 2026/2027/2028 (Thanksgiving ${Object.values(THANKS).join(", ")}), annual Christmas-first Nov 1-Dec 25, NYE-first Dec 26-31 and October Halloween priority executed in 4 bands, predicate executed; DaypartRail wiring is static`);
process.exit(fail ? 1 : 0);
