#!/usr/bin/env node
// scripts/test-listings-fix-2026-12-26-part2.mjs — second half of the Dec 26, 2026
// listings fix (Slack #ai-agent-handoffs open work board, Sat Dec 26 8 AM):
//   1. Grand Openings rechecked Dec 26: Chipotle Parrish (opened Dec 15) and
//      Mister O1 at Heritage Harbour (open by Dec 23, no opening day published,
//      so no day count is claimed) are under Just opened; Tralia's December
//      promise is now "Date to be announced"; the page's checked day moved.
//   2. New Year's Eve: the Drift-In oyster drop is listed, UTC links to its own
//      dated event page with the 7 to 9 p.m. window.
//   3. Every night its own button: an event matched to two or more exact
//      Ticketmaster performances gets one tracked button per remaining night.
// Hermetic: zero network, real shared modules executed.
import { readFileSync } from "node:fs";
import { GRAND_OPENINGS_DATA, GRAND_OPENINGS_VERIFIED } from "../lib/grandOpeningsData.js";
import { openingWhen, openSinceLine } from "../lib/grandOpenings.js";
import { NYE_ADDITIONAL_2026 } from "../lib/newYearsEvePicks2026.js";
import { eventTicketmasterExactNights } from "../lib/eventTicketmasterExact.js";

let pass = 0;
const fail = [];
const ok = (cond, msg) => { if (cond) pass += 1; else fail.push(msg); };
const TODAY = "2026-12-26";
const by = (slug) => GRAND_OPENINGS_DATA.find((e) => e.slug === slug);

// 1. Grand Openings
ok(GRAND_OPENINGS_VERIFIED >= TODAY, "the Grand Openings checked day is Dec 26 or later, not Dec 10");
const chip = by("chipotle-parrish");
ok(chip?.status === "open" && chip.openedOn === "2026-12-15" && chip.city === "Parrish", "Chipotle Parrish is open since Dec 15");
ok(chip?.photo === null && chip?.placeId === null, "Chipotle carries no borrowed photo or guessed place match");
const mister = by("mister-o1-heritage-harbour");
ok(mister?.status === "open" && mister.openedText === "by December 23, 2026", "Mister O1 Heritage Harbour is open, known open by Dec 23");
ok(openSinceLine(mister, TODAY) === "" && openingWhen(mister, TODAY).value === "by Dec 23", "no invented opening day or day count for Mister O1");
ok(by("tralia-rosemary-district")?.openingTarget === "Date to be announced", "Tralia no longer promises December");
for (const e of GRAND_OPENINGS_DATA.filter((x) => ["cold-stone-heritage-harbour", "sacred-pepper-tampa", "tralia-rosemary-district"].includes(x.slug))) {
  ok(e.verifiedOn === TODAY, `[${e.slug}] rechecked Dec 26`);
}

// 2. New Year's Eve
const oyster = NYE_ADDITIONAL_2026.find((r) => r.id === "drift-in-oyster-drop-2026");
ok(oyster && oyster.city === "Bradenton Beach" && oyster.midnightCountdown === true && oyster.rails.includes("drops"), "the Drift-In oyster drop is a midnight drop");
ok(oyster && !("price" in oyster), "no admission price is printed for the oyster drop");
const utc = NYE_ADDITIONAL_2026.find((r) => r.id === "utc-nye-2026");
ok(utc?.officialUrl === "https://utcsarasota.com/event/new-years-eve-at-utc-3/" && utc.endTime === "21:00" && /9 p\.m\. fireworks/.test(utc.hook), "UTC links to its dated page, 7 to 9 p.m. with 9 p.m. fireworks");

// 3. Every night its own button
const lesh = eventTicketmasterExactNights("grahame-lesh-and-friends-fort-lauderdale-2026", TODAY);
ok(lesh.length === 2 && lesh[0].label === "Wed Dec 30, 8 PM" && lesh[1].label === "Thu Dec 31, 9 PM", "Grahame Lesh offers both nights with their own times");
ok(lesh.every((n) => n.ticketHref.startsWith("/api/ticketmaster/go?")), "every night leaves through the tracked Ticketmaster route");
ok(/12-31-2026/.test(decodeURIComponent(lesh[1].ticketHref)), "the New Year's Eve button opens the Dec 31 performance");
ok(eventTicketmasterExactNights("grahame-lesh-and-friends-fort-lauderdale-2026", "2026-12-31").length === 0, "one night left keeps the single button");
ok(eventTicketmasterExactNights("boca-raton-bowl-2026", "2026-12-01").length === 0, "a one-night match keeps the single button");
const page = readFileSync(new URL("../app/florida-events/[slug]/page.js", import.meta.url), "utf8");
ok(/const ticketNights = [^;]*eventTicketmasterExactNights\(e\.event_id, siteTodayStr\(\)\)/.test(page) && /ticketNights\.map\(\(night\)/.test(page),
  "the event page draws one button per night from the shared helper");

if (fail.length) {
  for (const f of fail) console.error("✗ " + f);
  console.error(`test-listings-fix-2026-12-26-part2: ${fail.length} failed, ${pass} passed`);
  process.exit(1);
}
console.log(`✓ test-listings-fix-2026-12-26-part2: ${pass} checks (Grand Openings Dec 26 recheck, oyster drop, UTC, one button per night)`);
