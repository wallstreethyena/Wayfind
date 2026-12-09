#!/usr/bin/env node
// scripts/check-florida-events-directory.mjs
//
// THE DEFECT. /florida-events renders nine rails capped at eight cards each, so
// roughly 173 eligible /florida-events/[slug] pages were linked from nowhere but
// the sitemap. FloridaEventsDirectory lists every eligible event as a plain
// server-rendered link, grouped by month.
//
// HERMETIC: no network, no database. It CALLS groupEventsByMonth with a fixture
// (compiled from the real component through scripts/lib/jsxLoad.mjs), renders the
// real component to static HTML and asserts on that HTML, then checks structurally
// that the page renders the component with the hub's own eligible set and does
// not add a second read.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
let n = 0;
const ok = (label, fn) => {
  try { fn(); n++; }
  catch (e) { console.error(`check-florida-events-directory: FAIL - ${label}\n  ${e.message}`); process.exit(1); }
};
const strip = (src) => src.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/.*$/gm, "$1");

const mod = await loadComponent(join(ROOT, "app/components/FloridaEventsDirectory.js"), ROOT);
const { groupEventsByMonth, shortDateLabel } = mod;
const Directory = mod.default;

ok("component exports groupEventsByMonth, shortDateLabel and a default component", () => {
  assert.equal(typeof groupEventsByMonth, "function");
  assert.equal(typeof shortDateLabel, "function");
  assert.equal(typeof Directory, "function");
});

// ---- CALL the pure grouping with a fixture ---------------------------------
const TODAY = "2026-12-09";
const ev = (slug, name, city, start, end) => ({ slug, event_name: name, city, start_date: start, end_date: end });
const FIXTURE = [
  ev("feb-fair-2027", "February Fair", "Tampa", "2027-02-14", "2027-02-16"),
  ev("jan-late-2027", "January Late Fest", "Sarasota", "2027-01-20", "2027-01-20"),
  ev("jan-early-2027", "January Early Fest", "Miami", "2027-01-05", null),
  ev("past-over-2026", "Past Over Fest", "Orlando", "2026-11-01", "2026-12-01"),
  ev("past-start-only", "Past Start Only", "Orlando", "2026-12-08", null),
  ev("ongoing-glow-2026", "Season of Glow", "Naples", "2026-11-20", "2027-01-03"),
  ev("today-only-2026", "Today Only Fest", "Key West", "2026-12-09", "2026-12-09"),
  ev("", "No Slug Fest", "Miami", "2027-03-01", "2027-03-01"),
  ev("no-start-2027", "No Start Fest", "Miami", null, null),
];
const groups = groupEventsByMonth(FIXTURE, TODAY);

ok("past events are excluded (ended before today, including start-only rows)", () => {
  const slugs = groups.flatMap((g) => g.events.map((e) => e.slug));
  assert.ok(!slugs.includes("past-over-2026"), "event that ended 2026-12-01 must not be listed");
  assert.ok(!slugs.includes("past-start-only"), "single-day event on 2026-12-08 must not be listed");
});
ok("rows without a slug or a start date are skipped, not thrown on", () => {
  const slugs = groups.flatMap((g) => g.events.map((e) => e.slug));
  assert.ok(!slugs.includes("no-start-2027") && !slugs.includes(""));
  assert.equal(slugs.length, 5, "5 listable events expected, got " + slugs.length);
});
ok("an event ending today is still listed", () => {
  assert.ok(groups.flatMap((g) => g.events).some((e) => e.slug === "today-only-2026"));
});
ok("groups are months in order, labelled Month YYYY", () => {
  assert.deepEqual(groups.map((g) => g.key), ["2026-12", "2027-01", "2027-02"]);
  assert.deepEqual(groups.map((g) => g.label), ["December 2026", "January 2027", "February 2027"]);
});
ok("events under way are filed under the current month, started-first", () => {
  assert.deepEqual(groups[0].events.map((e) => e.slug), ["ongoing-glow-2026", "today-only-2026"]);
});
ok("within a month, events are sorted by start date", () => {
  assert.deepEqual(groups[1].events.map((e) => e.slug), ["jan-early-2027", "jan-late-2027"]);
});
ok("every item carries href /florida-events/{slug}, name, city and a short date", () => {
  for (const g of groups) for (const e of g.events) {
    assert.equal(e.href, "/florida-events/" + e.slug);
    assert.ok(e.name && e.city && e.when, "missing field on " + e.slug);
  }
  const feb = groups[2].events[0];
  assert.deepEqual([feb.name, feb.city, feb.when], ["February Fair", "Tampa", "Feb 14 to 16"]);
});
ok("short dates use words, never dash characters (same month, cross month, cross year)", () => {
  assert.equal(shortDateLabel(ev("a", "A", "B", "2027-01-30", "2027-02-02")), "Jan 30 to Feb 2");
  assert.equal(shortDateLabel(ev("a", "A", "B", "2026-12-20", "2027-01-03")), "Dec 20, 2026 to Jan 3, 2027");
  assert.equal(shortDateLabel(ev("a", "A", "B", "2027-01-05", null)), "Jan 5");
});
ok("empty or invalid input gives [] and never throws", () => {
  assert.deepEqual(groupEventsByMonth([], TODAY), []);
  assert.deepEqual(groupEventsByMonth(null, TODAY), []);
  assert.deepEqual(groupEventsByMonth(undefined, TODAY), []);
  assert.deepEqual(groupEventsByMonth([null, 5, {}], TODAY), []);
  assert.deepEqual(groupEventsByMonth(FIXTURE, "not-a-date"), []);
  assert.deepEqual(groupEventsByMonth(FIXTURE, undefined), []);
});

// ---- RENDER the real component ---------------------------------------------
const html = renderToStaticMarkup(React.createElement(Directory, { events: FIXTURE, today: TODAY }));
const text = html.replace(/<[^>]*>/g, " ").replace(/&amp;/g, "&");

ok("renders one <details> per month, only the first open, every link server-rendered", () => {
  assert.equal((html.match(/<details/g) || []).length, 3);
  assert.equal((html.match(/<details open/g) || []).length, 1);
  assert.ok(/^<section[^>]*><h2[^>]*>Every upcoming event<\/h2>/.test(html) || html.includes("Every upcoming event"));
  const hrefs = [...html.matchAll(/<a href="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(hrefs.length, 5);
  assert.ok(hrefs.every((h) => /^\/florida-events\/[a-z0-9-]+$/.test(h)), hrefs.join(","));
  assert.ok(html.indexOf('<details open=""') < html.indexOf("January 2027"), "first month is the open one");
});
ok("empty set renders nothing, and so does bad data", () => {
  assert.equal(renderToStaticMarkup(React.createElement(Directory, { events: [], today: TODAY })), "");
  assert.equal(renderToStaticMarkup(React.createElement(Directory, { events: null, today: TODAY })), "");
  assert.equal(renderToStaticMarkup(React.createElement(Directory, { events: FIXTURE, today: "garbage" })), "");
});
ok("visible copy has no dash characters, no 'best', no 'real time' or 'right now'", () => {
  assert.ok(text.length > 100, "rendered text suspiciously short");
  assert.ok(!/[-–—]/.test(text), "dash character in visible text: " + text.match(/.{0,20}[-–—].{0,20}/));
  assert.ok(!/\bbest\b|real[ -]time|right now/i.test(text), "banned phrase in visible copy");
});
ok("no price, score, sponsorship or ranking wording in the directory", () => {
  assert.ok(!/sponsor|score|rank|featured|promoted/i.test(strip(readFileSync(join(ROOT, "app/components/FloridaEventsDirectory.js"), "utf8"))));
});

// ---- the page uses it, with the hub's own eligible set, and adds no read ----
const page = strip(readFileSync(join(ROOT, "app/florida-events/page.js"), "utf8"));
ok("page.js renders <FloridaEventsDirectory> (JSX position, not a substring)", () => {
  assert.equal((page.match(/<FloridaEventsDirectory[\s/>]/g) || []).length, 1);
  assert.ok(/import\s+FloridaEventsDirectory\s+from\s+["']\.\.\/components\/FloridaEventsDirectory(?:\.js)?["']/.test(page));
});
ok("page passes the hub model's full eligible set and the ET site date", () => {
  const tag = (page.match(/<FloridaEventsDirectory[\s\S]*?\/>/) || [""])[0];
  assert.ok(/events=\{model\.eligible\}/.test(tag), "events must be model.eligible, got: " + tag);
  assert.ok(/today=\{siteTodayStr\(/.test(tag), "today must come from siteTodayStr");
  assert.ok(!/toISOString/.test(page), "page must not slice a UTC date");
});
ok("page makes exactly one list read (no extra DB round trip for the directory)", () => {
  assert.equal((page.match(/\bfetchHubEvents\(\)/g) || []).length, 1);
});
ok("directory is skipped on an SSG skip and sits after the rails", () => {
  assert.ok(/model\.skipped\s*\?\s*null\s*:\s*<FloridaEventsDirectory/.test(page));
  assert.ok(page.indexOf("model.rails.map") < page.indexOf("<FloridaEventsDirectory"));
});

console.log(`check-florida-events-directory: OK - ${n} assertions; groupEventsByMonth called on a ${FIXTURE.length}-row fixture (3 months, 5 listed, 4 dropped), real component rendered to static HTML, page.js structure checked (source text, weaker than a call)`);
