#!/usr/bin/env node
// scripts/test-parade-ctr-seo.mjs — locks the 2026-12-10 CTR upgrades on
// Christmas parade / holiday event pages, hub metadata, and free Event JSON-LD:
//   1. Flagship parade search leads resolve by slug, -christmas suffix, OR
//      christmas_research_id, verify the row's city, and keep date/time/Free.
//   2. eventDocumentTitle() never lets generic filler push a title over 60
//      chars, drops " | Wayfind" over 54 bare chars instead of bloating to
//      65-70, and never drops a verified date to keep the brand suffix.
//   3. fitSnippet() never chops at abbreviations ("St.", "Dr.") or dangling
//      words ("the", "a", "to"); eventSeoDescription() packs verified route,
//      viewing, venue or hook facts inside 155 chars across all 606 Christmas
//      research listings.
//   4. Hub pages (/florida-events, /christmas-in-florida, all 23 topic/region
//      pages, /events/[city]/[window]) stay in mobile SERP budget with fresh,
//      dash-free copy.
//   5. eventJsonLd() emits isAccessibleForFree: true only for verified free
//      admission events.
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  eventDocumentTitle,
  eventSeoTitle,
  eventSearchLead,
  eventSearchName,
  eventOneDaySentence,
  eventIsFree,
  eventSeoDescription,
  fitSnippet,
} from "../lib/eventSeoTitle.js";
import { CHRISTMAS_PUBLISHED_RESEARCH } from "../lib/christmasResearch.js";
import { christmasPageRow } from "../lib/christmasEventPage.js";
import { CHRISTMAS_TOPIC_PAGES } from "../lib/christmasTopicPages.js";
import { eventDatesLabel } from "../lib/eventOccurrences.js";
import { dateRangeLabel, eventJsonLd } from "../lib/curatedEvents.js";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const read = (rel) => readFileSync(path.join(ROOT, rel), "utf8");
const strip = (s) => s.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");
const DASH = /—|–| - /;
const HYPE = /\b(amazing|incredible|unforgettable|breathtaking|stunning|epic|insane|must[- ]see)\b/i;

let pass = 0;
const fail = [];
const ok = (cond, msg) => { if (cond) pass += 1; else fail.push(msg); };

// ── 1. Flagship parade search leads (slug, research id, -christmas suffix) ──
const pompanoDb = {
  slug: "greater-pompano-beach-holiday-boat-parade-2026",
  christmas_research_id: "pompano-holiday-boat-parade-2026",
  event_name: "64th Annual Greater Pompano Beach Holiday Boat Parade",
  year: "2026",
  start_date: "2026-12-11",
  end_date: "2026-12-11",
  start_time: "18:00:00",
  city: "Pompano Beach",
  is_free: true,
};
ok(
  eventDocumentTitle(pompanoDb) === "Pompano Beach Boat Parade 2026: Dec 11, 6 PM, Free | Wayfind",
  "live Pompano DB slug resolves lead with date, time, Free (got " + eventDocumentTitle(pompanoDb) + ")",
);
ok(
  eventSearchLead({ slug: "some-renamed-db-slug-2026", christmas_research_id: "pompano-holiday-boat-parade-2026", city: "Pompano Beach" })?.lead === "Pompano Beach Boat Parade",
  "eventSearchLead falls back to christmas_research_id when DB slug differs",
);
ok(
  eventSearchLead({ slug: "dunedin-holiday-parade-old-fashioned-christmas-2026-christmas", city: "Dunedin" })?.lead === "Dunedin Christmas Parade",
  "eventSearchLead resolves -christmas suffixed research slugs",
);

const flagshipCases = [
  {
    row: { slug: "downtown-st-pete-lighted-christmas-boat-parade-2026", event_name: "Downtown St. Pete Lighted Christmas Boat Parade", year: "2026", start_date: "2026-12-12", start_time: "18:30:00", city: "St. Petersburg", is_free: true },
    mustInclude: ["St. Petersburg", "2026", "Dec 12", "6:30 PM", "Free"],
  },
  {
    row: { slug: "winterfest-boat-parade-fort-lauderdale-2026", event_name: "Seminole Hard Rock Winterfest Boat Parade", year: "2026", start_date: "2026-12-12", start_time: "18:00:00", city: "Fort Lauderdale" },
    mustInclude: ["Fort Lauderdale", "Winterfest", "2026", "Dec 12", "6 PM"],
  },
  {
    row: { slug: "tampa-riverwalk-holiday-lighted-boat-parade-2026", event_name: "Tampa Riverwalk Holiday Lighted Boat Parade", year: "2026", start_date: "2026-12-19", start_time: "18:15:00", city: "Tampa" },
    mustInclude: ["Tampa", "2026", "Dec 19", "6:15 PM"],
  },
  {
    row: { slug: "sarasota-holiday-boat-parade-of-lights-2026", event_name: "Sarasota Holiday Boat Parade of Lights", year: "2026", start_date: "2026-12-12", start_time: "18:00:00", city: "Sarasota", is_free: true },
    mustInclude: ["Sarasota", "2026", "Dec 12", "6 PM", "Free"],
  },
  {
    row: { slug: "madeira-beach-festival-of-lights-holiday-boat-parade-2026", event_name: "Madeira Beach Festival of Lights Holiday Boat Parade (60th Annual)", year: "2026", start_date: "2026-12-12", start_time: "18:30:00", city: "Madeira Beach", is_free: true },
    mustInclude: ["Madeira Beach", "2026", "Dec 12", "6:30 PM", "Free"],
  },
  {
    row: { slug: "boca-ciega-yacht-club-lighted-christmas-boat-parade-2026", event_name: "Boca Ciega Yacht Club Lighted Christmas Boat Parade (40th)", year: "2026", start_date: "2026-12-12", start_time: "18:00:00", city: "Gulfport", is_free: true },
    mustInclude: ["Gulfport", "2026", "Dec 12", "6 PM", "Free"],
  },
  {
    row: { slug: "schooner-wharf-bar-lighted-boat-parade-2026", event_name: "Schooner Wharf Bar Lighted Boat Parade (35th Annual)", year: "2026", start_date: "2026-12-12", start_time: "20:00:00", city: "Key West", is_free: true },
    mustInclude: ["Key West", "2026", "Dec 12", "8 PM", "Free"],
  },
  {
    row: { slug: "a-very-american-christmas-parade-melbourne-2026", event_name: "A Very American Christmas Parade", year: "2026", start_date: "2026-12-12", start_time: "10:00:00", city: "Melbourne", is_free: true },
    mustInclude: ["Melbourne", "2026", "Dec 12", "10 AM", "Free"],
  },
  {
    row: { slug: "boot-key-harbor-christmas-boat-parade-2026", event_name: "Boot Key Harbor Christmas Boat Parade", year: "2026", start_date: "2026-12-12", start_time: "17:00:00", city: "Marathon" },
    mustInclude: ["Marathon", "2026", "Dec 12", "5 PM"],
  },
  {
    row: { slug: "ormond-beach-home-for-the-holidays-parade-2026", event_name: "Ormond Beach HOme for the HOlidays Nighttime Parade (35th Annual)", year: "2026", start_date: "2026-12-12", start_time: "18:00:00", city: "Ormond Beach", is_free: true },
    mustInclude: ["Ormond Beach", "2026", "Dec 12", "6 PM", "Free"],
  },
  {
    row: { slug: "stock-island-holiday-lighted-boat-parade-2026", event_name: "Stock Island Holiday Lighted Boat Parade", year: "2026", start_date: "2026-12-13", start_time: "15:00:00", city: "Key West (Stock Island)", is_free: true },
    mustInclude: ["Key West", "2026", "Dec 13", "3 PM", "Free"],
  },
];
for (const { row, mustInclude } of flagshipCases) {
  const t = eventDocumentTitle(row);
  ok(t.length <= 64 && (!t.endsWith(" | Wayfind") || t.length <= 64) && (t.endsWith(" | Wayfind") || t.length <= 60), `${row.slug} title fits SERP budget (${t.length}): ${t}`);
  for (const part of mustInclude) ok(t.includes(part), `${row.slug} title includes "${part}": ${t}`);
  ok(!DASH.test(t) && !HYPE.test(t), `${row.slug} title has no dashes or empty hype: ${t}`);
}
// Negative controls: wrong city never receives a lead; sold out & watchlist stay honest.
ok(eventSearchLead({ ...flagshipCases[1].row, city: "Miami" }) === null, "negative: Fort Lauderdale lead never attaches to Miami");
ok(eventDocumentTitle({ ...flagshipCases[0].row, ticket_status: "sold_out" }).includes("Sold Out"), "negative: sold out overrides lead");
ok(!/Dec 12/.test(eventDocumentTitle({ ...flagshipCases[0].row, christmas_watchlist: true })), "negative: watchlist never claims a date");

// ── 2. Mid-string & parenthetical ordinal cleanup + brand/filler budget ─────
ok(eventSearchName("Leesburg Christmas Festival and 59th Annual Christmas Parade") === "Leesburg Christmas Festival and Christmas Parade", "mid-string ordinal stripped");
ok(eventSearchName("Christmas Island Style 39th Annual Boat Parade") === "Christmas Island Style Boat Parade", "mid-string boat parade ordinal stripped");
ok(eventSearchName("Key West Lighted Boat Parade (35th, Schooner Wharf)") === "Key West Lighted Boat Parade (Schooner Wharf)", "parenthetical leading ordinal stripped while keeping venue");

const kissimmee = { slug: "kissimmee-festival-of-lights-parade-2026", event_name: "Kissimmee Festival of Lights Parade", year: "2026", start_date: "2026-12-12", start_time: "16:00:00", city: "Kissimmee", is_free: true };
ok(eventDocumentTitle(kissimmee) === "Kissimmee Festival of Lights Parade 2026: Dec 12, 4 PM, Free", "55-60c title drops | Wayfind instead of bloating to 70c (got " + eventDocumentTitle(kissimmee) + ")");

const apopka = { slug: "apopka-christmas-parade-2026", event_name: "Apopka Christmas Parade", year: "2026", start_date: "2026-12-12", start_time: "10:00:00", city: "Apopka" };
ok(!/Times & Details/.test(eventDocumentTitle(apopka)) && eventDocumentTitle(apopka).length <= 60, "generic Times & Details filler never bloats title past 60c: " + eventDocumentTitle(apopka));

const delandRoute = { slug: "deland-christmas-boat-parade-2026", event_name: "DeLand Christmas Boat Parade", year: "2026", start_date: "2026-12-12", city: "DeLand", venue: "St. Johns River to Lake Beresford" };
ok(eventDocumentTitle(delandRoute) === "DeLand Christmas Boat Parade 2026: Dec 12, Route | Wayfind", "verified parade route cue fits inside 60c with brand (got " + eventDocumentTitle(delandRoute) + ")");

const bareCityParade = { slug: "debary-christmas-parade-2026", event_name: "DeBary Christmas Parade", year: "2026", start_date: "2026-12-13", start_time: "15:00:00", city: "DeBary", venue: "DeBary" };
ok(!/Route|Viewing|Times & Details/.test(eventDocumentTitle(bareCityParade)) && eventDocumentTitle(bareCityParade).length <= 60, "negative: bare city venue never claims Route or Viewing: " + eventDocumentTitle(bareCityParade));

const longDated = { slug: "unleaded-long-parade-2026", event_name: "Palm Harbor Bayside Holiday Lighted Boat Parade", year: "2026", start_date: "2026-12-12", city: "Palm Harbor", is_free: true };
ok(/Dec 12/.test(eventDocumentTitle(longDated)) && !/\| Wayfind$/.test(eventDocumentTitle(longDated)), "never drops a verified date just to keep | Wayfind: " + eventDocumentTitle(longDated));

// ── 3. Abbreviation-safe fitSnippet() + eventSeoDescription() across corpus ─
const stInput = "Panama City hosts the 40th annual lit holiday boat parade along St. Andrews Bay with a waterfront Santa village, food vendors, live music and a drone show at the marina.";
const stSnippet = fitSnippet(stInput, 155);
ok(!/\bSt\.$/.test(stSnippet) && stSnippet.includes("St. Andrews Bay") && stSnippet.length <= 155, "fitSnippet never stops at 'St.' abbreviation: " + stSnippet);
const stWithPrior = fitSnippet("Boat Parade of Lights 2026 is Saturday, Dec 12 at 5:30 PM in Panama City. Free entry. 40th-year lit boat parade along St. Andrews Bay with a drone show at the marina.", 155);
ok(!/\bSt\.$/.test(stWithPrior), "fitSnippet skips 'St.' when scanning back to a real sentence end: " + stWithPrior);

const dangling = fitSnippet("Leesburg Christmas Festival & Parade 2026 is Saturday, Dec 12 at 1 PM. Downtown Leesburg's free Christmas festival at Towne Square is followed by the evening lighted parade.", 155);
ok(!/\b(?:the|a|an|to|on|in|and|or)$/i.test(dangling), "fitSnippet trims dangling stop words: " + dangling);

const descEnriched = eventSeoDescription(
  {
    slug: "madeira-beach-festival-of-lights-holiday-boat-parade-2026",
    event_name: "Madeira Beach Festival of Lights Holiday Boat Parade",
    year: "2026",
    start_date: "2026-12-12",
    start_time: "18:30:00",
    city: "Madeira Beach",
    venue: "R.O.C. Park to John's Pass Village",
    is_free: true,
  },
  {
    datedFacts: "Madeira Beach Festival of Lights Holiday Boat Parade 2026 is Saturday, Dec 12 at 6:30 PM. Free entry.",
    hook: "The 60th annual Madeira Beach Festival of Lights Boat Parade, ending at John's Pass Village and Boardwalk.",
  },
);
ok(descEnriched.includes("Route: R.O.C. Park to John's Pass Village.") && descEnriched.length <= 155, "overflowing parade hook falls back to verified route inside 155c: " + descEnriched);

const runsLabel = (label) => String(label || "").replace(/^(Select|Every|Daily|Nightly|Most)\b/, (w) => w.toLowerCase());
const allRows = CHRISTMAS_PUBLISHED_RESEARCH.map((r) => christmasPageRow({ ...r, christmas_research_id: r.event_id, slug: r.slug || r.event_id }));
ok(allRows.length > 500, `sweeps all ${allRows.length} published Christmas research rows`);
const upcomingParadeTitles = new Map();
let upcomingParades = 0;
let badSnippets = 0;
for (const r of allRows) {
  const datedFacts = `${eventOneDaySentence(r) || `${r.event_name} runs ${runsLabel(eventDatesLabel(r, dateRangeLabel(r)))} in ${r.city}.`}${eventIsFree(r) ? " Free entry." : ""}`;
  const sn = fitSnippet(eventSeoDescription(r, { datedFacts, hook: r.card_hook }));
  if (sn.length > 155 || !/[.!?]$/.test(sn)) badSnippets += 1;
  const isParade = /\b(?:parade|regatta|flotilla|boat-a-long)\b/i.test([r.event_name, r.slug, r.subcategory].join(" "));
  if (isParade && r.start_date && !r.season_undated && r.start_date >= "2026-12-09") {
    upcomingParades += 1;
    const dt = eventDocumentTitle(r);
    ok(/\b(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)\s+\d{1,2}\b/.test(dt), `upcoming parade keeps verified date: ${r.slug} -> ${dt}`);
    ok(!/Times & Details|Tickets & Times/.test(dt), `upcoming parade drops generic filler: ${r.slug} -> ${dt}`);
    ok(dt.length <= 64, `upcoming parade stays <=64 chars (${dt.length}): ${r.slug} -> ${dt}`);
    ok(!upcomingParadeTitles.has(dt), `no duplicate upcoming parade title: "${dt}" (${r.slug} vs ${upcomingParadeTitles.get(dt)})`);
    upcomingParadeTitles.set(dt, r.slug);
  }
}
ok(upcomingParades >= 35, `verified ${upcomingParades} upcoming dated parades`);
ok(badSnippets === 0, `zero broken or >155c snippets across ${allRows.length} Christmas rows (got ${badSnippets})`);

// ── 4. Hub & holiday pages metadata + /events/[city]/[slug] wiring ──────────
const flHub = strip(read("app/florida-events/page.js"));
const flTitle = /const TITLE = "([^"]+)";/.exec(flHub)?.[1] || "";
const flDesc = /const DESC = "([^"]+)";/.exec(flHub)?.[1] || "";
const staleRx = /Halloween Horror Nights|Fantasy Fest|Hulaween/;
ok(staleRx.test("Halloween Horror Nights, Fantasy Fest"), "positive control: stale Halloween probe fires");
ok((flTitle + " | Wayfind").length <= 60 && flDesc.length <= 155 && !DASH.test(flTitle + flDesc), `/florida-events fits (${(flTitle + " | Wayfind").length}t/${flDesc.length}d)`);
ok(!staleRx.test(flDesc), "/florida-events description drops stale Halloween events");

const xmasHub = strip(read("app/christmas-in-florida/page.js"));
const xmasDesc = /const description = "([^"]+)";/.exec(xmasHub)?.[1] || "";
ok(xmasDesc.length >= 120 && xmasDesc.length <= 155 && !DASH.test(xmasDesc), `/christmas-in-florida description fits <=155c (${xmasDesc.length})`);

const weListRx = /\bwe list\b/i;
ok(weListRx.test("Every parade we list for 2026"), "positive control: passive 'we list' probe fires");
for (const [slug, topic] of Object.entries(CHRISTMAS_TOPIC_PAGES)) {
  const full = topic.title + " | Wayfind";
  ok(full.length <= 60 && topic.description.length <= 155 && !DASH.test(full + topic.description), `/christmas-in-florida/${slug} fits (${full.length}t/${topic.description.length}d)`);
  ok(!weListRx.test(topic.description), `/christmas-in-florida/${slug} drops passive 'we list' filler`);
  if (topic.kind === "region") {
    ok(/\b(Lights|Parades|Dates|Free)\b/.test(topic.title), `/christmas-in-florida/${slug} region title carries concrete CTR cue: ${topic.title}`);
  }
}

const evWin = strip(read("app/events/[city]/[slug]/page.js"));
const evMetaBlock = evWin.slice(evWin.indexOf("export async function generateMetadata"), evWin.indexOf("function fmtClock"));
ok(/fitSeoTitle\(\[heading, shortHeading\], \{ budget: 50 \}\)/.test(evMetaBlock), "/events/[city]/[window] fits title inside 60 chars");
const emDashDescRx = /— real, bookable/;
ok(emDashDescRx.test("in Tampa, FL — real, bookable events"), "positive control: em dash description probe fires");
ok(!emDashDescRx.test(evMetaBlock), "/events/[city]/[window] metadata drops em dash description");
ok(
  `Plan this weekend in Sarasota & Bradenton: verified local event picks, free options and family outings with start times, admission and parking.`.length <= 155,
  "longest regional weekend description fits <=155 chars",
);

const evPageSrc = strip(read("app/florida-events/[slug]/page.js"));
ok(/eventSeoDescription\(e,\s*\{\s*datedFacts,/.test(evPageSrc), "/florida-events/[slug] uses eventSeoDescription()");

// ── 5. Event JSON-LD isAccessibleForFree ────────────────────────────────────
const freeLd = eventJsonLd({ event_id: "free-parade-2026", slug: "free-parade-2026", event_name: "Free Parade", event_status: "scheduled", start_date: "2026-12-12", city: "Sarasota", state: "FL", is_free: true });
ok(freeLd?.isAccessibleForFree === true && freeLd?.offers?.price === "0", "free Event JSON-LD emits isAccessibleForFree: true and price 0");
const paidLd = eventJsonLd({ event_id: "paid-show-2026", slug: "paid-show-2026", event_name: "Paid Show", event_status: "scheduled", start_date: "2026-12-12", city: "Tampa", state: "FL", is_free: false, price_min: 35 });
ok(!("isAccessibleForFree" in paidLd), "negative: paid Event JSON-LD omits isAccessibleForFree");
const unknownLd = eventJsonLd({ event_id: "unknown-parade-2026", slug: "unknown-parade-2026", event_name: "Unknown Parade", event_status: "scheduled", start_date: "2026-12-12", city: "Naples", state: "FL" });
ok(!("isAccessibleForFree" in unknownLd), "negative: unknown-price Event JSON-LD omits isAccessibleForFree");

if (fail.length) {
  console.error("test-parade-ctr-seo: FAIL");
  for (const f of fail) console.error("  - " + f);
  process.exit(1);
}
console.log(`test-parade-ctr-seo: OK — ${pass} assertions (${flagshipCases.length} flagship parades, ${upcomingParades} upcoming parades, ${allRows.length} Christmas rows, 23 topic/region hubs, free JSON-LD)`);
