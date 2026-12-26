#!/usr/bin/env node
// scripts/test-holiday-port-charlotte-wec-2026.mjs — regression test for the
// December 25, 2026 final-weekend truth pass on:
//   1. Port Charlotte (enchanted-holiday-experience-port-charlotte-2026):
//      single canonical identity, permanent redirect from -christmas twin,
//      zero duplicate card/sitemap entry, no expired $6/Dec 17/Kids Go Free
//      promo, accurate Dec 25-27 Circus/Trail of Lights/Santa's Village facts.
//   2. WEC Winter Wonderland (wec-winter-wonderland-2026):
//      Dec 26-27 special-event pricing ($14 advance / $16 day-of, tax & fees
//      included, prices may vary, ages 4 & under free), zero $8 floor, no
//      Dec 25 stay prefill or occurrence, excluded from Santa guide after
//      Dec 23 with no active Santa/Breakfast JSON-LD claim, lights preserved
//      for Dec 26-27 (and Dec 28-30 VR not conflated as lights).
//
// Hermetic: zero network, zero ambient env reads, real shared modules executed.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  CHRISTMAS_DB_RESEARCH_IDS,
  CHRISTMAS_RESEARCH_ALIASES,
  mergeChristmasResearch,
  isDbClaimedResearchId,
  christmasResearchEventBySlug,
  christmasResearchSitemapRows,
  unclaimedSameIdResearchSlugs,
} from "../lib/christmasResearch.js";
import {
  christmasLiveEventPageRow,
  retiredChristmasEventTarget,
} from "../lib/christmasEventPage.js";
import { christmasStaticPhotos } from "../lib/christmasPlacePhotos.js";
import {
  christmasBrowseListings,
  filterChristmasBrowse,
  parseChristmasBrowseQuery,
} from "../lib/christmasBrowse.js";
import { christmasTopicCards } from "../lib/christmasTopicPages.js";
import { ticketPrice, browseTicketFields } from "../lib/christmasTickets.js";
import { eventJsonLd } from "../lib/curatedEvents.js";
import { withVerifiedEventCorrections } from "../lib/verifiedEventCorrections2026.js";
import { withVerifiedEventFacts, eventOverviewCopy } from "../lib/eventOverviewCopy.js";
import { eventDocumentTitle, eventSeoDescription } from "../lib/eventSeoTitle.js";
import { buildEventFaq, eventFaqKind, faqJsonLd } from "../lib/eventFaq.js";
import { eventStaySchedule, upcomingListedDays } from "../lib/eventStaySchedule.js";
import { reviewedStayDates } from "../lib/eventStayCalendars.js";
import { ticketDecisionLine } from "../lib/ticketDecisionLine.js";
import { CHRISTMAS_DASH_RX } from "../lib/christmasCardCopy.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SITE = "https://www.gowayfind.com";
const DEC25 = "2026-12-25";

let pass = 0;
const fail = [];
const ok = (cond, msg) => {
  if (cond) pass += 1;
  else fail.push(msg);
};

// Exact shapes of the live production wf_events rows observed Dec 25, 2026.
const PC_SLUG = "enchanted-holiday-experience-port-charlotte-2026";
const PC_TWIN = PC_SLUG + "-christmas";
const PC_DB = {
  event_id: PC_SLUG,
  slug: PC_SLUG,
  event_name: "Enchanted Holiday Experience: Circus, Trail of Lights and Santa's Village",
  short_title: "Enchanted Holiday Experience: Circus, Trail of Lights and Santa's Village",
  year: 2026,
  start_date: "2026-12-04",
  end_date: "2026-12-27",
  start_time: "18:00:00",
  end_time: "21:00:00",
  timezone: "America/New_York",
  venue: "Charlotte County Fairgrounds",
  address: "2333 El Jobean Road, Port Charlotte, FL 33948",
  city: "Port Charlotte",
  county: "Charlotte",
  state: "FL",
  lat: 27.000822668524,
  lng: -82.18198662315,
  category: "holiday",
  event_status: "scheduled",
  source_tier: 1,
  verification_confidence: "high",
  is_free: false,
  price_min: 6,
  official_event_url: "https://enchantedholidayexperience.com/",
  official_ticket_url: "https://enchantedholidayexperience.com/",
  card_hook: "A drive-through Trail of Lights, a free-entry Santa's Village and a Big Top holiday circus fill the Charlotte County Fairgrounds.",
  editorial_summary: "A drive-through Trail of Lights, a free-entry Santa's Village and a Big Top holiday circus fill the Charlotte County Fairgrounds.",
  why_go: "This event is a good pick for families who want to enjoy a festive atmosphere.",
  link_ok: true,
  last_verified_at: "2026-12-25T10:00:00+00:00",
  tags: ["christmas"],
};

const WEC_SLUG = "wec-winter-wonderland-2026";
const WEC_DB = {
  event_id: WEC_SLUG,
  slug: WEC_SLUG,
  event_name: "WEC Winter Wonderland",
  short_title: "WEC Winter Wonderland",
  year: 2026,
  start_date: "2026-11-27",
  end_date: "2026-12-23",
  start_time: "15:00:00",
  end_time: "21:00:00",
  timezone: "America/New_York",
  select_nights: true,
  venue: "World Equestrian Center Ocala, Grand Plaza",
  address: "1750 NW 80th Ave, Ocala, FL 34482",
  city: "Ocala",
  county: "Marion",
  state: "FL",
  lat: 29.200237,
  lng: -82.255831,
  category: "holiday",
  event_status: "scheduled",
  source_tier: 1,
  verification_confidence: "high",
  is_free: false,
  price_min: 8,
  official_event_url: "https://worldequestriancenter.com/ocala-fl/events/winter-wonderland-2/",
  official_ticket_url: "https://worldequestriancenter.com/ocala-fl/events/winter-wonderland-2/",
  card_hook: "Over four million lights across the Grand Plaza, plus Santa and the Grinch; tickets from $8",
  editorial_summary: "More than four million lights across the World Equestrian Center's Grand Plaza, with Santa and the Grinch. Walk the lights, write a letter to Santa and get a keepsake photo; Breakfast with Santa runs Saturdays 9 to 11 AM.",
  why_go: "Huge scale at a low ticket price.",
  link_ok: true,
  last_verified_at: "2026-12-20T10:00:00+00:00",
  tags: ["christmas"],
};

// ── 1. PORT CHARLOTTE: single canonical page, twin redirect, no duplicates ──
{
  ok(CHRISTMAS_DB_RESEARCH_IDS[PC_SLUG] === PC_SLUG && isDbClaimedResearchId(PC_SLUG),
    "Port Charlotte claims its own research id in CHRISTMAS_DB_RESEARCH_IDS");
  ok(CHRISTMAS_RESEARCH_ALIASES[PC_TWIN] === PC_SLUG,
    "Port Charlotte -christmas twin is mapped in CHRISTMAS_RESEARCH_ALIASES");
  ok(retiredChristmasEventTarget(PC_TWIN) === PC_SLUG,
    `Port Charlotte twin permanently redirects to canonical (got ${retiredChristmasEventTarget(PC_TWIN)})`);
  ok(retiredChristmasEventTarget(PC_SLUG) === null,
    "Port Charlotte canonical never redirects to itself");
  ok(christmasResearchEventBySlug(PC_TWIN) === null && christmasResearchEventBySlug(PC_SLUG) === null,
    "Port Charlotte research fallback never serves a second page once claimed");
  ok(unclaimedSameIdResearchSlugs([PC_SLUG]).length === 0,
    "Port Charlotte is no longer flagged as an unclaimed same-id twin");

  const sitemapUrls = christmasResearchSitemapRows(SITE, DEC25, new Set([PC_SLUG])).map((r) => r.url);
  ok(!sitemapUrls.some((u) => u.includes(PC_SLUG)),
    "research sitemap emits zero duplicate or -christmas URL for Port Charlotte");

  const merged = mergeChristmasResearch([withVerifiedEventCorrections(PC_DB)]);
  const pcRows = merged.filter((r) => String(r.slug || "").includes(PC_SLUG) || String(r.event_id || "").includes(PC_SLUG));
  ok(pcRows.length === 1 && pcRows[0].slug === PC_SLUG,
    `Port Charlotte merges into exactly one listing (got ${pcRows.length})`);
  ok(christmasStaticPhotos(PC_SLUG).length >= 7,
    `Port Charlotte preserves its 7 official venue photos (got ${christmasStaticPhotos(PC_SLUG).length})`);
}

// ── 2. PORT CHARLOTTE: pricing, schedule, JSON-LD, FAQ, Santa date cutoff ──
{
  const pcPage = withVerifiedEventFacts(christmasLiveEventPageRow(withVerifiedEventCorrections(PC_DB), PC_SLUG, DEC25));
  const pcPrice = ticketPrice(pcPage);
  const pcLd = eventJsonLd(pcPage, { siteUrl: SITE, today: DEC25 });
  const pcFaq = buildEventFaq({
    name: pcPage.short_title || pcPage.event_name,
    kind: eventFaqKind(pcPage),
    multiDay: true,
    when: pcPage.when_label,
    scheduleNote: pcPage.schedule_note,
    where: `${pcPage.venue}, ${pcPage.address}`,
    isFree: pcPage.is_free === true,
    cost: pcPage.christmas_price_line,
    parking: pcPage.parking_tip,
    audience: pcPage.audience,
    insiderTip: pcPage.insider_tip,
  });
  const pcFaqLd = faqJsonLd(pcFaq, `${SITE}/florida-events/${PC_SLUG}`);
  const pcAllText = JSON.stringify({
    price: pcPage.christmas_price_line,
    note: pcPage.schedule_note,
    hook: pcPage.card_hook,
    why: pcPage.why_go,
    tip: pcPage.insider_tip,
    ld: pcLd,
    faq: pcFaqLd,
  });

  ok(!/\$6\b|\$10\b|Dec(?:ember)?\.?\s*17|opening night|Kids Go Free/i.test(pcAllText),
    "Port Charlotte removes expired $6/$10 opening-night Dec 17 and ended Kids Go Free promo from copy, FAQ and JSON-LD");
  ok(pcPrice.kind === "from" && pcPrice.amount === 12 && pcPrice.text === "$12" && pcPrice.unit === "",
    `Port Charlotte ticketPrice resolves From $12 without misattaching per car (got ${JSON.stringify(pcPrice)})`);
  ok(pcLd?.offers?.price === "12" && pcLd.offers.url === "https://enchantedholidayexperience.com/",
    `Port Charlotte Event JSON-LD emits verified $12 floor and official URL (got ${JSON.stringify(pcLd?.offers)})`);
  ok(pcLd?.location?.address?.streetAddress === PC_DB.address,
    "Port Charlotte Event JSON-LD keeps verified street address");
  ok(/Santa's Village free entry/i.test(pcPage.christmas_price_line) && /\$20 adult/.test(pcPage.christmas_price_line) && /\$12/.test(pcPage.christmas_price_line) && /\$35 VIP/.test(pcPage.christmas_price_line) && /Trail of Lights \$20\/car/.test(pcPage.christmas_price_line),
    `Port Charlotte cost line distinguishes Village, Circus and Trail of Lights without truncation (got ${pcPage.christmas_price_line})`);
  ok(/Fri Dec 25 6:30 PM/.test(pcPage.schedule_note) && /Sat Dec 26 3:30 PM/.test(pcPage.schedule_note) && /6:30 PM/.test(pcPage.schedule_note) && /Sun Dec 27 3:00 PM only/.test(pcPage.schedule_note),
    `Port Charlotte schedule states exact Dec 25/26/27 Circus showtimes (got ${pcPage.schedule_note})`);
  ok(/Trail of Lights.*6 to 9 PM/.test(pcPage.schedule_note) && /Santa's Village.*Fri Dec 25 6 to 9 PM.*Sat Dec 26 3:30 to 9 PM.*Sun Dec 27 3 to 9 PM/.test(pcPage.schedule_note),
    "Port Charlotte schedule states exact Trail of Lights and Dec 25-27 Santa's Village hours");
  ok(/Photos with Santa.*\$20 per family/i.test(pcPage.insider_tip) && /Dec 11 to 23 and Dec 25/.test(pcPage.insider_tip) && /6:30 to 8:30 PM/.test(pcPage.insider_tip),
    "Port Charlotte states exact Santa photo price, dates and hours");
  ok(!CHRISTMAS_DASH_RX.test(pcPage.christmas_price_line) && !CHRISTMAS_DASH_RX.test(pcPage.schedule_note),
    "Port Charlotte copy obeys zero-dash style");
  ok(pcFaqLd && pcFaqLd.mainEntity.some((q) => /6:30 PM/.test(q.acceptedAnswer.text) && /3:00 PM only/.test(q.acceptedAnswer.text)),
    "Port Charlotte FAQPage JSON-LD includes exact remaining Dec 25-27 showtimes and hours");

  const pcStay = eventStaySchedule(pcPage, DEC25);
  ok(JSON.stringify(pcStay.eligibleDates) === JSON.stringify(["2026-12-25", "2026-12-26", "2026-12-27"]),
    `Port Charlotte stay schedule lists Dec 25-27 (got ${JSON.stringify(pcStay)})`);
  const pcCal = reviewedStayDates(pcPage);
  ok(Array.isArray(pcCal) && !pcCal.includes("2026-12-24") && pcCal.includes("2026-12-25") && pcCal.includes("2026-12-27"),
    "Port Charlotte reviewed stay calendar omits closed Dec 24 and includes Dec 25-27");

  const listingsDec25 = christmasBrowseListings([withVerifiedEventCorrections(PC_DB)], DEC25);
  const listingsDec26 = christmasBrowseListings([withVerifiedEventCorrections(PC_DB)], "2026-12-26");
  ok(christmasTopicCards(listingsDec25, "santa", DEC25).some((c) => c.id === PC_SLUG),
    "Port Charlotte remains on /christmas-in-florida/santa on Dec 25 (Santa photos 6:30-8:30 PM)");
  ok(!christmasTopicCards(listingsDec26, "santa", "2026-12-26").some((c) => c.id === PC_SLUG),
    "Port Charlotte leaves /christmas-in-florida/santa on Dec 26 after Santa photos end");
  ok(christmasTopicCards(listingsDec26, "fort-myers-naples", "2026-12-26").some((c) => c.id === PC_SLUG),
    "Port Charlotte remains live on /christmas-in-florida/fort-myers-naples on Dec 26");
}

// ── 3. WEC WINTER WONDERLAND: Dec 26-27 $14/$16, no $8, no Dec 25, no Santa ──
{
  const wecFixedDb = withVerifiedEventCorrections(WEC_DB);
  const wecPage = withVerifiedEventFacts(christmasLiveEventPageRow(wecFixedDb, WEC_SLUG, DEC25));
  const wecPrice = ticketPrice(wecPage);
  const wecLd = eventJsonLd(wecPage, { siteUrl: SITE, today: DEC25 });
  const wecTitle = eventDocumentTitle(wecPage);
  const wecDesc = eventSeoDescription(wecPage);
  const wecOverview = eventOverviewCopy(wecPage, null);
  const wecDays = upcomingListedDays(wecPage, DEC25);
  const wecStay = eventStaySchedule(wecPage, DEC25);
  const wecDecision = ticketDecisionLine(wecPage, DEC25, {
    price: wecPrice.kind === "from" ? `From ${wecPrice.text}${wecPrice.unit ? " " + wecPrice.unit : ""}` : null,
    days: wecDays,
  });
  const wecFaq = buildEventFaq({
    name: wecPage.short_title || wecPage.event_name,
    kind: eventFaqKind(wecPage),
    multiDay: true,
    when: wecPage.visitAnswer?.when || wecPage.when_label,
    scheduleNote: wecPage.schedule_note,
    reviewed: wecPage.visitAnswer?.faq,
    where: `${wecPage.venue}, ${wecPage.address}`,
    isFree: wecPage.is_free === true,
    cost: wecPage.christmas_price_line,
    parking: wecPage.parking_tip,
  });
  const wecFaqLd = faqJsonLd(wecFaq, `${SITE}/florida-events/${WEC_SLUG}`);
  const wecAllText = JSON.stringify({
    title: wecTitle,
    desc: wecDesc,
    decision: wecDecision,
    price: wecPage.christmas_price_line,
    note: wecPage.schedule_note,
    overview: wecOverview,
    ld: wecLd,
    faq: wecFaqLd,
  });

  ok(Boolean(wecPage.visitAnswer) && wecPage.end_date === "2026-12-27",
    `WEC visitAnswer matches live end_date 2026-12-27 (got end_date=${wecPage.end_date}, visitAnswer=${Boolean(wecPage.visitAnswer)})`);
  ok(!/\$8\b|\$11\b|through Dec\.?\s*23|Breakfast with Santa|write a letter to Santa/i.test(wecAllText),
    `WEC removes $8/$11 floor, stale Dec 23 end, and active Breakfast/Santa claims everywhere`);
  ok(wecPrice.kind === "from" && wecPrice.amount === 14 && wecPrice.text === "$14",
    `WEC ticketPrice resolves From $14 (got ${JSON.stringify(wecPrice)})`);
  ok(wecLd?.offers?.price === "14" && wecLd.offers.url === WEC_DB.official_ticket_url,
    `WEC Event JSON-LD emits $14 offer overriding stale DB price_min=8 (got ${JSON.stringify(wecLd?.offers)})`);
  ok(String(wecLd?.endDate || "").startsWith("2026-12-27") && !/Santa and the Grinch|Breakfast with Santa/i.test(wecLd?.description || ""),
    `WEC Event JSON-LD ends Dec 27 and carries no active Santa/Breakfast pitch (got ${wecLd?.description})`);
  ok(/\$14/.test(wecTitle) && wecTitle.length <= 60, `WEC title carries $14 and fits <=60 chars (got ${wecTitle})`);
  ok(/\$14/.test(wecDesc) && /\$16/.test(wecDesc) && /Dec\.?\s*26/.test(wecDesc),
    `WEC meta description states Dec 26-27 $14/$16 pricing (got ${wecDesc})`);
  ok(/\$14 advance/.test(wecPage.christmas_price_line) && /\$16 day-of/.test(wecPage.christmas_price_line) && /tax and fees included/i.test(wecPage.christmas_price_line) && /ages 4 and under free/i.test(wecPage.christmas_price_line),
    `WEC cost line states $14 advance / $16 day-of, tax/fees included, ages 4 and under free (got ${wecPage.christmas_price_line})`);
  ok(/Santa visits ended Dec\.?\s*23/i.test(wecPage.schedule_note) && /Dec\.?\s*28 to 30/.test(wecPage.schedule_note),
    "WEC schedule states Santa ended Dec 23 and distinguishes Dec 28-30 VR from lights");
  ok(JSON.stringify(wecDays) === JSON.stringify(["2026-12-26", "2026-12-27"]),
    `WEC upcomingListedDays on Dec 25 is strictly Dec 26 & 27, never Dec 25 (got ${JSON.stringify(wecDays)})`);
  ok(JSON.stringify(wecStay.eligibleDates) === JSON.stringify(["2026-12-26", "2026-12-27"]),
    `WEC stay schedule on Dec 25 prefills Dec 26-27, never Dec 25 (got ${JSON.stringify(wecStay)})`);
  ok(wecDecision && /\$14/.test(wecDecision) && /Next Sat, Dec 26/.test(wecDecision) && !/Today|\$8/.test(wecDecision),
    `WEC decision line on Dec 25 points to Next Sat, Dec 26 at $14, never Today or $8 (got ${wecDecision})`);

  const wecCal = reviewedStayDates(wecPage);
  ok(Array.isArray(wecCal) && wecCal.includes("2026-12-26") && wecCal.includes("2026-12-27") && !wecCal.includes("2026-12-24") && !wecCal.includes("2026-12-25") && !wecCal.includes("2026-12-28"),
    "WEC reviewed stay calendar includes Dec 26-27 and excludes Dec 24, Dec 25 and Dec 28");
  ok(christmasStaticPhotos(WEC_SLUG).length >= 6,
    `WEC preserves real venue photos (got ${christmasStaticPhotos(WEC_SLUG).length})`);

  // Browse + Topic guides (both live DB row and offline research-only build mode).
  for (const [label, rows] of [["live-db", [wecFixedDb]], ["build-research", []]]) {
    const listings25 = christmasBrowseListings(rows, DEC25);
    const santa25 = christmasTopicCards(listings25, "santa", DEC25);
    const north25 = christmasTopicCards(listings25, "north-florida", DEC25);
    const lights25 = christmasTopicCards(listings25, "light-shows", DEC25);
    const filterSanta25 = filterChristmasBrowse(listings25, parseChristmasBrowseQuery({ category: "santa" }), DEC25);
    const isWec = (c) => c.id === WEC_SLUG || c.id === "ocala-wec-winter-wonderland-2026";

    ok(!santa25.some(isWec) && !filterSanta25.some(isWec),
      `${label}: WEC is excluded from /christmas-in-florida/santa and ?category=santa after Dec 23`);
    const wecCard = north25.find(isWec);
    ok(Boolean(wecCard) && lights25.some(isWec),
      `${label}: WEC stays live on /christmas-in-florida/north-florida and /light-shows for Dec 26-27`);
    const fields = wecCard ? browseTicketFields(wecCard, DEC25, new Map()) : null;
    ok(fields?.price?.kind === "from" && fields.price.amount === 14 && /next Dec 26/.test(fields.when || "") && !/\$8/.test(JSON.stringify(fields)),
      `${label}: WEC browse card shows From $14 and next Dec 26, never $8 (got ${JSON.stringify(fields?.price)} / ${fields?.when})`);
    ok(!filterChristmasBrowse(listings25, parseChristmasBrowseQuery({ date: DEC25 }), DEC25).some(isWec),
      `${label}: WEC is not listed under Dec 25 date filter (no Christmas Day occurrence)`);
    ok(filterChristmasBrowse(listings25, parseChristmasBrowseQuery({ date: "2026-12-26" }), DEC25).some(isWec),
      `${label}: WEC is listed under Dec 26 date filter`);
  }

  // Positive control: on Dec 23 (last Santa day), WEC WAS still on the Santa guide.
  const listings23 = christmasBrowseListings([wecFixedDb], "2026-12-23");
  ok(christmasTopicCards(listings23, "santa", "2026-12-23").some((c) => c.id === WEC_SLUG),
    "control: on Dec 23 (final Santa day), WEC is still listed on /christmas-in-florida/santa");
  // Negative control: on Dec 28, WEC lights have ended (Dec 28-30 VR is separate).
  const listings28 = christmasBrowseListings([wecFixedDb], "2026-12-28");
  ok(!listings28.some((c) => c.id === WEC_SLUG),
    "control: on Dec 28, WEC lights leave browse (Dec 28-30 VR is separate)");

  // Hub LIGHTS_LINKS keeps WEC through Dec 27, not Dec 23.
  const hubSrc = readFileSync(path.join(ROOT, "app/christmas-in-florida/page.js"), "utf8");
  ok(/wec-winter-wonderland-2026"[\s\S]{0,160}last:\s*"2026-12-27"/.test(hubSrc),
    "/christmas-in-florida LIGHTS_LINKS keeps WEC active through Dec 27");
}

if (fail.length) {
  console.error(`test-holiday-port-charlotte-wec-2026: FAIL (${fail.length} failure(s), ${pass} passed)`);
  for (const m of fail) console.error("  - " + m);
  process.exit(1);
}
console.log(`test-holiday-port-charlotte-wec-2026: OK — ${pass} assertions (Port Charlotte canonical fold & Dec 25-27 pricing/schedule, WEC Dec 26-27 $14/$16 & post-Dec-23 Santa exclusion)`);
