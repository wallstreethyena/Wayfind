#!/usr/bin/env node
// scripts/test-listings-fix-2026-12-26.mjs — the Dec 26, 2026 listings fix
// (Slack #ai-agent-handoffs open work board, Sat Dec 26 8 AM):
//   1. Sailor Circus Holiday Show (circusarts.org): a research listing with
//      its own event page, Dec 26 to 29 only (no Dec 30 show), the organizer's
//      own ticket page, the arena's Wayfind place, and a sitemap row.
//   2. Wonderland Circus: the stored note stopped at Dec 24; the corrected note
//      carries the remaining shows through the Jan 2 finale.
//   3. Grahame Lesh & Friends: two nights at different times (Dec 30 8 PM,
//      Dec 31 9 PM), never one 8 PM start for both.
// Hermetic: zero network, real shared modules executed.
import { readFileSync } from "node:fs";
import { christmasLiveEventPageRow, christmasEndedResearchPageRow } from "../lib/christmasEventPage.js";
import { christmasResearchSitemapRows } from "../lib/christmasResearch.js";
import { withVerifiedEventCorrections } from "../lib/verifiedEventCorrections2026.js";
import { occurrenceDatesFor } from "../lib/eventOccurrences.js";

let pass = 0;
const fail = [];
const ok = (cond, msg) => { if (cond) pass += 1; else fail.push(msg); };

// 1. Sailor Circus
const SAILOR = "sailor-circus-holiday-show-sarasota-2026";
const live = christmasLiveEventPageRow(null, SAILOR, "2026-12-26");
ok(live && live.event_status === "scheduled", "Sailor Circus has a live page on opening day");
ok(live?.start_date === "2026-12-26" && live?.end_date === "2026-12-29", "Sailor Circus runs Dec 26 to 29");
ok(!/Dec(ember)? 30|\b30\b/.test(String(live?.schedule_note || "")), "no Dec 30 show is printed");
ok(/2 PM and 7 PM/.test(live?.schedule_note || "") && /1 PM and 5 PM/.test(live?.schedule_note || ""), "the note gives both show patterns");
ok(live?.official_ticket_url === "https://tickets.circusarts.org/events/cmu2swjql09pfgjqyubaaon6h", "the button is the organizer's own ticket page");
// No place ID: the "Sailor Circus" place's only photo is a 1950s Sarasota High School dog act,
// which the page would label as a venue photo of the arena. The clean no-photo design shows instead.
ok(live && !live.place_id && live.city === "Sarasota" && live.lat === 27.3232769, "the arena keeps its map point but borrows no place photo");
ok(live?.price_kind === "unannounced", "no price is printed that the organizer page does not show");
ok(christmasLiveEventPageRow(null, SAILOR, "2026-12-29"), "still live on the last day");
ok(!christmasLiveEventPageRow(null, SAILOR, "2026-12-30") && christmasEndedResearchPageRow(SAILOR, "2026-12-30")?.event_status === "completed",
  "Dec 30 the page turns into the ended page, never a 404 or a live show");
ok(christmasResearchSitemapRows("https://www.gowayfind.com", "2026-12-26").some((r) => r.url === "https://www.gowayfind.com/florida-events/" + SAILOR),
  "the new page is in the sitemap");

// 2. Wonderland Circus
const wonderStored = { slug: "wonderland-circus-sarasota-2026", start_date: "2026-11-21", end_date: "2027-01-02",
  schedule_note: "Select dates. This week: Thu Dec 17 at 2 PM; Fri and Sat Dec 18 and 19 at 7 PM; Sun Dec 20 at 1 and 5 PM; Dec 21 to 23 at 2 and 7 PM; Dec 24 at 2 PM." };
const wonder = withVerifiedEventCorrections(wonderStored);
ok(/Jan 2 at 2 PM and 7 PM/.test(wonder.schedule_note) && /Dec 31, at 2 PM/.test(wonder.schedule_note), "Wonderland lists the Dec 31 matinee and the Jan 2 finale");
ok(!/Dec 17|Dec 24/.test(wonder.schedule_note), "Wonderland no longer stops at the Dec 17 to 24 week");
ok(wonder.price_min === 20, "Wonderland starts at $20");
ok(withVerifiedEventCorrections({ ...wonderStored, start_date: "2027-11-20" }) .schedule_note === wonderStored.schedule_note, "a re-dated row is left alone");

// 3. Grahame Lesh
const lesh = withVerifiedEventCorrections({ slug: "grahame-lesh-and-friends-fort-lauderdale-2026", start_date: "2026-12-30", end_date: "2026-12-31", start_time: "20:00:00", select_nights: false });
ok(/Dec 30 at 8 PM/.test(lesh.schedule_note) && /Dec 31, at 9 PM/.test(lesh.schedule_note), "Grahame Lesh gives each night its own start time");
ok(/Dec 30 at 8 PM/.test(lesh.when_line) && /Dec 31 at 9 PM/.test(lesh.when_line), "Grahame Lesh's When line names both start times, never one 8 PM for both nights");
ok(/9 PM/.test(lesh.card_hook) && /8 PM/.test(lesh.card_hook), "Grahame Lesh's intro line names both shows");
{
  // The event page's When line reads when_line before it builds "dates · start_time".
  const page = readFileSync(new URL("../app/florida-events/[slug]/page.js", import.meta.url), "utf8").replace(/\/\/[^\n]*/g, "");
  ok(/const whenLine = e\.visitAnswer\?\.when \|\| e\.when_line \|\|/.test(page), "the /florida-events When line uses an organizer-checked when_line first");
}
ok(JSON.stringify(occurrenceDatesFor(lesh)) === JSON.stringify(["2026-12-30", "2026-12-31"]), "both nights are occurrences");

if (fail.length) {
  for (const f of fail) console.error("✗ " + f);
  console.error(`test-listings-fix-2026-12-26: ${fail.length} failed, ${pass} passed`);
  process.exit(1);
}
console.log(`✓ test-listings-fix-2026-12-26: ${pass} checks (Sailor Circus page, Wonderland finale, Grahame Lesh two nights)`);
