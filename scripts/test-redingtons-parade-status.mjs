#!/usr/bin/env node
// The Redingtons Holiday Boat Parade 2026 status page.
// The listing already existed as an excluded research row and a live
// /florida-events/redingtons-holiday-boat-parade-2026 page. This checks the
// update: canceled for weather, no new date, not the Indian Rocks parade,
// three still-on parades with towns and Apple Maps links, sitemap through
// December 19, and the URL still resolving after that. No photo slot.
import assert from "node:assert/strict";
import path from "node:path";
import { fileURLToPath } from "node:url";
import React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { CHRISTMAS_PUBLISHED_RESEARCH, CHRISTMAS_RESEARCH_ROWS, christmasResearchSitemapRows } from "../lib/christmasResearch.js";
import { christmasBrowseListings } from "../lib/christmasBrowse.js";
import { christmasEndedResearchPageRow, christmasLiveEventPageRow } from "../lib/christmasEventPage.js";
import { siteTodayStr } from "../lib/siteTime.js";
import { loadComponent } from "./lib/jsxLoad.mjs";

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const SLUG = "redingtons-holiday-boat-parade-2026";
const SITE = "https://www.gowayfind.com";
const NOTE = "Canceled Sunday, December 13, 2026 because of weather. No new date announced as of December 14, 2026.";
const DISTINCT = "This is not the Indian Rocks Beach Christmas Boat Parade.";
const HORAN = "7701 Boca Ciega Drive, St. Pete Beach, FL 33706";
let checks = 0;
const ok = (c, m) => { assert.ok(c, m); checks += 1; };

const row = CHRISTMAS_RESEARCH_ROWS.find((r) => r.id === SLUG);
ok(row && row.state === "excluded" && row.status_until === "2026-12-19", "the parade stays excluded, with a current window through December 19");
ok(row.cancellation_note === NOTE && row.last_checked === "2026-12-14", "the status line is the December 14 check, with no new date");
ok(!CHRISTMAS_PUBLISHED_RESEARCH.some((r) => r.event_id === SLUG || r.slug === SLUG), "it is not a published listing");
for (const day of ["2026-12-14", "2026-12-19", "2026-12-20"]) {
  ok(!christmasBrowseListings([], day).some((card) => card.id === SLUG), `${day}: not on the current browse`);
}
ok(christmasLiveEventPageRow(null, SLUG, "2026-12-14") === null, "December 14 does not render it as an upcoming event");

const page = christmasEndedResearchPageRow(SLUG, "2026-12-14");
const later = christmasEndedResearchPageRow(SLUG, "2026-12-20");
ok(page && later && page.event_status === "cancelled" && later.event_status === "cancelled", "the URL still resolves as canceled on December 14 and after December 19");
ok(page.cancellation_note === NOTE && page.distinct_note === DISTINCT, "the page says it was canceled for weather and is not the Indian Rocks parade");
ok(page.slug === SLUG && page.start_date === "2026-12-13" && !page.hero_image, "the original date stays, and the status page has no photo");

const byCity = Object.fromEntries((page.still_on || []).map((item) => [item.city, item]));
ok(Object.keys(byCity).join("|") === "St. Pete Beach|Treasure Island|Indian Rocks Beach", "three towns, in order");
ok(byCity["St. Pete Beach"].href === "https://stpetebeach.org/m/newsflash/home/detail/1605"
  && byCity["St. Pete Beach"].address === HORAN
  && byCity["St. Pete Beach"].when === "Friday, December 18, 2026 at 6 PM"
  && byCity["St. Pete Beach"].detail === "Viewing party at Horan Park from 6 PM to 9 PM.",
  "St. Pete Beach uses the city page, Horan Park's full address, and the posted party hours");
ok(!/free viewing party/i.test(JSON.stringify(byCity["St. Pete Beach"])), "the city page does not call the viewing party free, so the page does not either");
ok(byCity["Treasure Island"].href === "/florida-events/treasure-island-holiday-lighted-boat-parade-2026"
  && byCity["Treasure Island"].when === "Saturday, December 19, 2026 at 6 PM"
  && byCity["Treasure Island"].venue === "Boca Ciega Bay to John's Pass"
  && Number.isFinite(byCity["Treasure Island"].lat) && Number.isFinite(byCity["Treasure Island"].lng),
  "Treasure Island links to its Wayfind page and keeps that page's viewing point");
ok(byCity["Indian Rocks Beach"].href === "/florida-events/indian-rocks-beach-christmas-boat-parade-2026"
  && byCity["Indian Rocks Beach"].when === "Saturday, December 19, 2026 at 7 PM"
  && Number.isFinite(byCity["Indian Rocks Beach"].lat),
  "Indian Rocks Beach links to its own Wayfind page, at 7 PM");

const listed = (day) => christmasResearchSitemapRows(SITE, day).some((r) => r.url === SITE + "/florida-events/" + SLUG);
ok(listed("2026-12-14") && listed("2026-12-19") && !listed("2026-12-20"), "sitemap includes the status page through December 19 and drops it after, without deleting the page");

const endedMod = await loadComponent(path.join(ROOT, "app/florida-events/[slug]/EndedEvent.js"), ROOT);
ok(endedMod.stillOnHeading("2026-12-19", "2026-12-19") === "Boat parades still on this week"
  && endedMod.stillOnHeading("2026-12-20", "2026-12-19") === "Boat parades that week",
  "the still-on heading expires after December 19");
const html = renderToStaticMarkup(React.createElement(endedMod.default, { e: page, upcoming: [] }));
const visible = html.replace(/<script[\s\S]*?<\/script>/g, "");
ok(visible.includes(NOTE) && visible.includes(DISTINCT), "the rendered page shows the status line and the Indian Rocks distinction");
ok(visible.includes(HORAN) && visible.includes("Treasure Island") && visible.includes("Indian Rocks Beach") && visible.includes("St. Pete Beach"), "the rendered page names each town and the Horan Park address");
ok(visible.includes("https://maps.apple.com/?") && visible.includes("townofredingtonbeach.com") && visible.includes("townofredingtonshores.com"), "Apple Maps links and both town notices are on the page");
ok(visible.includes("/florida-events/indian-rocks-beach-christmas-boat-parade-2026") && visible.includes("/florida-events/treasure-island-holiday-lighted-boat-parade-2026"), "the two existing parade pages are the links");
ok(visible.includes("https://stpetebeach.org/m/newsflash/home/detail/1605"), "St. Pete Beach links to the city page because Wayfind has no event page for it");
ok(!/<img\b/i.test(visible) && !/placeholder/i.test(visible), "the canceled page pattern has no photo slot and no placeholder");
ok(!/[\u2013\u2014]/.test(visible) && !/\s-\s/.test(visible) && !/\d\s*-\s*\d/.test(visible), "visible copy has no dash punctuation");
ok(visible.includes(endedMod.stillOnHeading(siteTodayStr(), page.status_until)), "the heading matches today against the December 19 window");

console.log(`test-redingtons-parade-status: OK - ${checks} assertions`);
