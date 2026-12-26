// scripts/test-nye-after-season.mjs: the New Year's Eve pages after the night
// (lib/newYearsAfter.js). Owner rule 2026-12-16: a page people find for an
// event that has ended is never a dead end. Before this, at midnight on Jan 1
// the model flipped to the next year, the hub went empty and every area and
// topic page answered 404.
//
// Locks: the window (Nov 15 to Dec 31 is the season, Jan 1 to Nov 14 is after);
// the copy states the passed night and the next date in plain words (no
// dashes); every New Year's area has a point for its nearby options; the
// Valentine's picks keep only partner rows with a real photo and carry this
// page's click surface; the area and topic routes never 404 after the night;
// the hub hides the live season's listings, filters, Group Vote and Dec 31
// booking box after the night and shows the Valentine's next block instead.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { NYE_REGIONS, nyeModel } from "../lib/newYearsEve.js";
import {
  NYE_AFTER_NEARBY_SURFACE, NYE_AFTER_PICKS_SURFACE, NYE_AREA_CENTERS, nyeAfterIntro, nyeAfterNearbyIntro,
  nyeAfterValentineDay, nyeAfterValentinePicks, nyeAfterView, nyeAreaCenter,
} from "../lib/newYearsAfter.js";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { loadComponent } from "./lib/jsxLoad.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
let n = 0;
const fail = (m) => { console.error("test-nye-after-season: FAIL — " + m); process.exit(1); };
const ok = (c, m) => { n++; if (!c) fail(m); };
// Code only: comments and string contents never satisfy a source check.
const code = (rel) => readFileSync(path.join(ROOT, rel), "utf8")
  .replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:"'`])\/\/[^\n]*/g, "$1");

// 1 — the window.
ok(nyeAfterView("2026-11-15") === null && nyeAfterView("2026-12-26") === null && nyeAfterView("2026-12-31") === null, "Nov 15 through Dec 31 is the season");
const jan1 = nyeAfterView("2027-01-01");
ok(jan1 && jan1.passedYear === 2026 && jan1.newYear === 2027 && jan1.newYearsDay === true, "Jan 1, 2027 is after the 2026 night");
ok(jan1.nextDate === "2027-12-31" && jan1.nextLabel === "Friday, Dec 31, 2027", "next night label, got " + (jan1 && jan1.nextLabel));
const jan2 = nyeAfterView("2027-01-02");
ok(jan2 && jan2.newYearsDay === false && jan2.passedYear === 2026, "Jan 2 is after, not New Year's Day");
ok(nyeAfterView("2027-11-14") !== null && nyeAfterView("2027-11-15") === null, "after runs through Nov 14");
ok(nyeAfterView("") === null && nyeAfterView("01/01/2027") === null && nyeAfterView(null) === null, "a bad date is never after");

// 2 — the copy: plain words, the passed night, the next date, no dashes.
const hubLine = nyeAfterIntro(jan1, "Florida");
ok(/New Year's Eve 2026 in Florida has passed/.test(hubLine) && /Friday, Dec 31, 2027/.test(hubLine) && /^Happy New Year! /.test(hubLine), "hub line: " + hubLine);
ok(!/^Happy/.test(nyeAfterIntro(jan2, "Tampa Bay")) && /in Tampa Bay has passed/.test(nyeAfterIntro(jan2, "Tampa Bay")), "area line names the area and greets only on Jan 1");
ok(nyeAfterIntro(null) === "", "no view, no line");
for (const line of [hubLine, nyeAfterIntro(jan2, "Orlando"), nyeAfterNearbyIntro("Orlando"), nyeAfterNearbyIntro("")]) {
  ok(!/[—–]|\s-\s/.test(line), "no dashes in copy: " + line);
}
ok(nyeAfterValentineDay(jan1) === "Sunday, Feb 14", "Valentine's 2027 is a Sunday, got " + nyeAfterValentineDay(jan1));
ok(nyeAfterValentineDay(nyeAfterView("2028-01-05")) === "Monday, Feb 14", "Valentine's 2028 is a Monday");

// 3 — every New Year's area has a point; the surfaces are their own.
for (const region of NYE_REGIONS) {
  const at = nyeAreaCenter(region.id);
  ok(at && Number.isFinite(at.lat) && Number.isFinite(at.lng) && at.lat > 24 && at.lat < 31.1 && at.lng > -87.7 && at.lng < -79.9, "area has a Florida point: " + region.id);
}
ok(Object.keys(NYE_AREA_CENTERS).length === NYE_REGIONS.length, "one point per area, no strays");
ok(nyeAreaCenter("atlantis") === null && nyeAreaCenter("") === null, "unknown area has no point");
ok(NYE_AFTER_PICKS_SURFACE !== NYE_AFTER_NEARBY_SURFACE && /^[a-z_]+$/.test(NYE_AFTER_PICKS_SURFACE + NYE_AFTER_NEARBY_SURFACE), "surfaces are distinct and use _ only");

// 4 — Valentine's picks: partner rows with a real photo, re-tagged surface.
const good = { id: "v1", photos: [{ src: "/x.jpg" }], cta: { kind: "affiliate", href: "/api/commerce/go?provider=viator&offer=1&surface=valentines_hub&click_id=abc" } };
const tagged = nyeAfterValentinePicks([
  good,
  { id: "v2", photos: [], cta: good.cta },
  { id: "v3", photos: [{ src: "/y.jpg" }], cta: { kind: "organizer", href: "https://example.com" } },
  { id: "v4", photos: [{ src: "/z.jpg" }], cta: { kind: "affiliate", href: "https://evil.example/go" } },
  null,
]);
ok(tagged.length === 1 && tagged[0].id === "v1", "only the partner row with a photo and our /go route stays");
ok(/surface=nye_after_valentines/.test(tagged[0].cta.href) && !/click_id/.test(tagged[0].cta.href) && /offer=1/.test(tagged[0].cta.href), "surface re-tagged, offer kept: " + tagged[0].cta.href);
ok(good.cta.href.includes("valentines_hub"), "the source row is not mutated");
ok(nyeAfterValentinePicks(Array.from({ length: 12 }, (_, i) => ({ ...good, id: "r" + i })), { max: 8 }).length === 8 && nyeAfterValentinePicks(null).length === 0, "max and null input");

// 5 — the reason this exists: on Jan 1 the live model has no listings, so the
// routes must not fall back to their thin-page 404.
const m = nyeModel([], "2027-01-01");
ok(m.all.length === 0 && !m.regions.some((r) => r.hasPage), "Jan 1 model is empty (the after view must carry the page)");

// 6 — the routes: no 404 after the night, for areas and topics.
const route = code("app/new-years-in-florida/[region]/page.js");
ok(/import\s*\{\s*nyeAfterView\s*\}\s*from\s*"\.\.\/\.\.\/\.\.\/lib\/newYearsAfter\.js"/.test(route), "route imports nyeAfterView");
ok(/if\s*\(\s*!view\s*\|\|\s*\(\s*!view\.hasPage\s*&&\s*!nyeAfterView\(model\.today\)\s*\)\s*\)\s*notFound\(\)/.test(route), "an area 404s only in season");
ok(/if\s*\(\s*!model\.degraded\s*&&\s*!nyeAfterView\(model\.today\)\s*&&\s*nyeTopicCards\(topic,\s*model\)\.length\s*<\s*NYE_MIN_TOPIC_EVENTS\s*\)\s*notFound\(\)/.test(route), "a topic 404s only in season");
ok((route.match(/notFound\(\)/g) || []).length === 3, "exactly three 404 paths (unknown area, thin area in season, thin topic in season)");

// 7 — the hub: after the night it leads with what is next.
const hub = code("app/new-years-in-florida/page.js");
ok(/const after = nyeAfterView\(model\.today\)/.test(hub), "hub computes the after view from the model's day");
ok(/const picks = after \? afterPicks : livePicks/.test(hub), "top picks are Valentine's picks after the night");
ok(/loadNyeAfterValentinePicks\(\)/.test(hub) && /loadNyeAfterNearby\(\{ regionId: area\.view\.id, today: model\.today \}\)/.test(hub), "hub loads both after reads");
ok(/summary=\{after \? nyeAfterIntro\(after, area \? area\.view\.label : "Florida"\)/.test(hub), "opening line says the night has passed");
ok(/const faq = after \? \[\]/.test(hub), "no season FAQ or FAQ markup after the night");
ok(/filtersId=\{after \? null : "nye-filters-trigger"\}/.test(hub), "no Filters button pointing at a list that is gone");
ok(/\{after && area \? <NewYearsAfterNearby picks=\{afterNearby\} place=\{area\.view\.label\} \/> : null\}/.test(hub), "area pages show what is still on nearby");
ok(!/<EventNearbyPicks[\s/>]/.test(hub), "no resized shared ticket cards on the holiday page (holiday page standard)");
const liveStart = hub.indexOf("{after ? null : <>");
const liveEnd = hub.indexOf("</>}", liveStart);
ok(liveStart > 0 && liveEnd > liveStart, "the live season block is wrapped");
const live = hub.slice(liveStart, liveEnd);
for (const piece of ["<PlanWithFriends", "<NewYearsHolidayBrowse", "<NewYearsBookNight"]) {
  ok(live.includes(piece) && hub.split(piece).length === (piece === "<NewYearsBookNight" ? 3 : 2), piece + " renders only inside the live season block");
}
const nextAt = hub.indexOf('data-nye-after=""');
ok(nextAt > 0 && nextAt < liveStart && /href="\/valentines-day-in-florida" data-nye-after-link="valentines"/.test(hub), "the Valentine's next block sits above where the listings were");

// 8 — the nearby list renders: one aligned button per row, partner first, never a blank row.
const { default: Nearby } = await loadComponent(path.join(ROOT, "app/components/NewYearsAfterNearby.js"), ROOT);
const html = renderToStaticMarkup(React.createElement(Nearby, { place: "Tampa Bay", picks: [
  { id: "a", name: "Gasparilla Children's Parade", when: "Sat, Jan 23", city: "Tampa · 2 mi", eventHref: "/florida-events/a", cta: { kind: "affiliate", href: "/api/ticketmaster/go?url=x&surface=nye_after_still_on" } },
  { id: "b", name: "Lights in the Gardens", when: "Through Jan 3", city: "Largo · 20 mi", price: { kind: "free", text: "Free" }, eventHref: "/florida-events/b", cta: { kind: "organizer", href: "https://example.org/tickets" } },
  { id: "c", name: "Farmers market", when: "Sundays", city: "Tampa", eventHref: "/florida-events/c", cta: null },
  { id: "d", name: "No way to go", when: "Jan 9", city: "Tampa", eventHref: null, cta: { kind: "affiliate", href: "https://evil.example/go" } },
] }));
ok(/Still happening near Tampa Bay/.test(html) && (html.match(/data-nye-after-pick=/g) || []).length === 3, "three rows: the one with no safe link is dropped");
ok(/href="\/api\/ticketmaster\/go\?url=x&amp;surface=nye_after_still_on"[^>]*rel="sponsored nofollow"[^>]*>Get tickets</.test(html), "partner row: our /go route, sponsored, Get tickets");
ok(/href="https:\/\/example\.org\/tickets"[^>]*>Official tickets</.test(html) && /Largo · 20 mi · Free/.test(html), "organizer row: official tickets, Free shown");
ok(/href="\/florida-events\/c"[^>]*>See the event</.test(html), "no ticket link: its Wayfind event page");
ok((html.match(/grid-template-columns:minmax\(0,1fr\) 128px/g) || []).length === 3, "every row reserves the same button column");
ok(renderToStaticMarkup(React.createElement(Nearby, { place: "Orlando", picks: [] })) === "", "no rows, nothing drawn");

console.log(`test-nye-after-season: OK — ${n} checks (window, copy, ${NYE_REGIONS.length} area points, picks filter, routes, hub, nearby list)`);
