#!/usr/bin/env node
// scripts/test-new-years-parity.mjs — locks the Christmas page features carried
// onto /new-years-in-florida (owner 2026-12-01: "the new year page needs to look
// more like the christmas page in functionality"):
//   1. When to go tabs from each listing's start or confirmed midnight milestone
//   2. Remind me facts only for listings with their own /florida-events page
//   3. Nearest first order that uses only exact pins
//   4. My New Year's plan: share link, vote key, vote route, middleware guard
//   5. Wayfind help on the hub and in the seasonal dock
//   6. Plan my day, the weekly email signup, promo slot and field vitals on the page
import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";
import { JSDOM } from "jsdom";
import React from "react";
import { renderToStaticMarkup, renderToString } from "react-dom/server";
import sharp from "sharp";
import ts from "typescript";
import { loadComponent } from "./lib/jsxLoad.mjs";
import { launchRequiredChromium } from "./lib/synthetic/chromium.mjs";
import { NYE_DATE, nyeModel } from "../lib/newYearsEve.js";
import { nyeHolidayTicketRows } from "../lib/newYearsEveHoliday.js";
import { matchesNyeWhen, nyeDaypart, nyeDaypartCounts, withNyeRowExtras } from "../lib/newYearsEveExtras.js";
import { townPins } from "../lib/floridaTownPoints.js";
import { exactFloridaPin, nyeNearOrder } from "../lib/newYearsEveNear.js";
import { nyePlanItems, nyePlanKey } from "../lib/newYearsEvePlan.js";
import { nyeSarasotaPhoto } from "../lib/newYearsSarasotaPhotos.js";
import { christmasPlanKey } from "../lib/christmasPlan.js";
import { eventJsonLd, fetchCuratedEventBySlug, fetchCuratedEvents } from "../lib/curatedEvents.js";
import { buildReminderIcs, resolveReminder } from "../lib/eventReminder.js";
import { styleHtml } from "../lib/styleHtml.js";
import { ticketCardSlots } from "../lib/ticketCardSlots.js";
import { isNewYearsPath, newYearsPlannerDetail, santaDockOnPath, pickCharacter, santaSeasonOpen } from "../app/components/companionCharacter.js";
import { collectPlannerArrival, resolvePlannerOpen } from "../lib/plannerArrival.js";

const require = createRequire(import.meta.url);
const nativeSetImmediate = globalThis.setImmediate;
let pendingReactTicks = 0;
const reactIdleWaiters = [];
globalThis.setImmediate = (fn, ...args) => {
  pendingReactTicks += 1;
  return nativeSetImmediate(() => {
    try { fn(...args); }
    finally {
      pendingReactTicks -= 1;
      if (pendingReactTicks === 0 && reactIdleWaiters.length) {
        while (reactIdleWaiters.length) reactIdleWaiters.shift()();
      }
    }
  });
};
require("scheduler");
globalThis.setImmediate = nativeSetImmediate;
const flushReact = () => (pendingReactTicks === 0
  ? Promise.resolve()
  : new Promise((resolve) => { reactIdleWaiters.push(resolve); }));

let n = 0;
function ok(cond, msg) {
  n++;
  if (!cond) { console.error("test-new-years-parity: FAIL — " + msg); process.exit(1); }
}
const read = (rel) => readFileSync(new URL("../" + rel, import.meta.url), "utf8");

// 1. Part of the day.
ok(nyeDaypart("09:30") === "day" && nyeDaypart("12:00") === "day" && nyeDaypart("16:59") === "day", "morning and afternoon starts are daytime");
ok(nyeDaypart("17:00") === "evening" && nyeDaypart("20:59") === "evening", "5 PM to 9 PM is evening");
ok(nyeDaypart("21:00") === "late" && nyeDaypart("23:30") === "late" && nyeDaypart("00:00") === "late" && nyeDaypart("01:00") === "late", "a late start is a fact about entry time");
ok(nyeDaypart(null) === null && nyeDaypart("") === null && nyeDaypart("TBA") === null && nyeDaypart("25:00") === null, "an unknown or invalid time is never filed under a guessed part of the day");

// 2. Row extras, matched by id (never position).
const cards = [
  { id: "a", name: "Downtown Countdown", time: "16:30", date: "2026-12-31", city: "Fort Lauderdale", venue: "Downtown", detailHref: "/florida-events/downtown-countdown-fort-lauderdale-2026", slug: "downtown-countdown-fort-lauderdale-2026" },
  { id: "b", name: "Ticketed party", time: "21:00", city: "Tampa", venue: "Arena", detailHref: null },
  { id: "c", name: "No time yet", time: null, date: "2026-12-31", city: "Miami", detailHref: "/florida-events/no-time-yet-2026" },
  { id: "d", name: "Organizer page", time: "19:00", date: "2026-12-31", city: "Naples", detailHref: "https://example.org/nye" },
];
const rows = [{ id: "d" }, { id: "c" }, { id: "b" }, { id: "a" }, { id: "zz" }];
const out = withNyeRowExtras(rows, cards, { today: "2026-12-01" });
const by = Object.fromEntries(out.map((r) => [r.id, r]));
ok(by.a.time === "16:30" && by.a.daypart === "day" && by.b.daypart === "late" && by.d.daypart === "evening", "time and part of the day come from the matching listing");
ok(by.c.time === null && by.c.daypart === null && by.zz.time === null && by.zz.daypart === null, "a listing with no time, or no match, gets no part of the day");
ok(by.a.remind && by.a.remind.slug === "downtown-countdown-fort-lauderdale-2026" && by.a.remind.start_date === "2026-12-31" && by.a.remind.start_time === "16:30", "a listing with its own event page gets Remind me facts");
ok(!by.b.remind && !by.d.remind && !by.zz.remind, "ticket only and organizer only listings get no Remind me button");
const past = withNyeRowExtras(rows, cards, { today: "2027-01-02" });
ok(past.every((r) => !r.remind), "no reminder once the night has passed");
const counts = nyeDaypartCounts(out);
ok(counts.all === 5 && counts.day === 1 && counts.evening === 1 && counts.late === 0, "late starts without a confirmed midnight milestone don't count in the countdown tab");

const curatedPier = {
  event_id: "curated-st-pete-pier", slug: "nye-on-the-pier-st-petersburg-2026",
  event_name: "NYE on the Pier", event_status: "scheduled", start_date: NYE_DATE,
  end_date: "2027-01-01", start_time: "20:00:00", city: "St. Petersburg", state: "FL",
  venue: "Spa Beach Park", category: "holiday", subcategory: "nye", source_tier: 2,
  card_hook: "Fireworks at 9 p.m. and midnight.",
  is_free: true,
  official_event_url: "https://stpetepier.org/event/nye-on-the-pier-2/",
  verification_confidence: "high", link_ok: true, timezone: "America/New_York",
};
const tonight = "2026-12-01";
const modelOptions = { now: new Date("2026-12-01T17:00:00Z") };
const displayedRows = (curated) => {
  const model = nyeModel(curated, tonight, modelOptions);
  return withNyeRowExtras(nyeHolidayTicketRows(model), model.all, { today: tonight });
};
const fallbackRows = displayedRows([]);
const pier = fallbackRows.find((r) => r.id === "st-pete-pier-nye-2026");
const riverwalk = fallbackRows.find((r) => r.id === "tampa-riverwalk-nye-2026");
const party = fallbackRows.find((r) => r.id === "tm_vvG1VZ_fhrT2GZ");
const noon = fallbackRows.find((r) => r.id === "quantum-countdown-mosi-2026");
const mergedRows = displayedRows([curatedPier]);
const curated = mergedRows.find((r) => r.id === curatedPier.event_id);
const tampaBay = fallbackRows.filter((r) => r.regionId === "tampa-bay");
ok(pier?.time === "20:00" && /8pm/.test(pier.when) && matchesNyeWhen(pier, "evening") && matchesNyeWhen(pier, "late"),
  "the Pier still shows its 8 p.m. start and its main show qualifies for the shared midnight tab");
ok(riverwalk?.time === null && /Midnight fireworks/.test(riverwalk.when) && matchesNyeWhen(riverwalk, "late"),
  "Tampa's public fireworks qualify without copying the VIP start into the listing");
ok(party?.time === "21:00" && matchesNyeWhen(party, "") && !matchesNyeWhen(party, "late"),
  "Two Friends starts at 9 p.m. but has no organizer-confirmed midnight countdown");
ok(noon?.time === "10:00" && matchesNyeWhen(noon, "day") && !matchesNyeWhen(noon, "late"),
  "the MOSI noon countdown belongs to daytime only");
const familyRows = fallbackRows.filter((row) => row.family);
const waterside = familyRows.find((row) => row.id === "waterside-place-nye-2026");
const utc = familyRows.find((row) => row.id === "utc-nye-2026");
ok(waterside?.time === "19:00" && matchesNyeWhen(waterside, "evening") && matchesNyeWhen(waterside, "late")
  && /midnight drone show/.test(waterside.pitch),
  "Waterside appears in Family plus Midnight and keeps its 7 p.m. start and midnight drone show");
const sarasotaFamilyMidnight = familyRows.filter((row) => row.regionId === "sarasota-bradenton" && matchesNyeWhen(row, "late"));
const sarasotaFamilyMidnightPins = sarasotaFamilyMidnight.map(exactFloridaPin).filter(Boolean);
ok(sarasotaFamilyMidnight.filter((row) => row.id === "waterside-place-nye-2026").length === 1
  && sarasotaFamilyMidnightPins.filter((pin) => pin.id === "waterside-place-nye-2026").length === 1
  && exactFloridaPin(waterside)?.lat === 27.3649666 && exactFloridaPin(waterside)?.lng === -82.4174189,
  "Sarasota/Bradenton Family plus Midnight has one Waterside listing and one pin at the published venue coordinates");
ok(utc?.time === "19:00" && matchesNyeWhen(utc, "evening") && !matchesNyeWhen(utc, "late")
  && /9 p\.m\. fireworks countdown/.test(utc.pitch),
  "UTC stays in Family plus Evening with its 9 p.m. fireworks and stays out of Midnight");
ok(curated?.time === "20:00" && matchesNyeWhen(curated, "late")
  && curated.remind?.start_time === "20:00" && curated.remind?.start_date === NYE_DATE
  && !mergedRows.some((r) => r.id === pier.id),
  "the curated Pier inherits verified midnight evidence while using the original start and date for its reminder");
ok(nyeDaypartCounts(tampaBay).late === tampaBay.filter((r) => matchesNyeWhen(r, "late")).length
  && nyeDaypartCounts(tampaBay).late >= 2,
  "the scoped tab count is the number of matching rows");
ok(!matchesNyeWhen({ name: "Midnight Countdown", time: "00:00", daypart: "late" }, "late"),
  "a title or clock value alone cannot stand in for an explicitly confirmed midnight milestone");

const coastalListings = [
  ["sarasota-pineapple-drop-2026", "13:00", "day", "2026-12-31T13:00:00-05:00", "2027-01-01T01:00:00-05:00"],
  ["bradenton-alive-nye-2026", "20:00", "evening", "2026-12-31T20:00:00-05:00", "2027-01-01T00:30:00-05:00"],
  ["panama-city-beach-ball-drop-2026", "16:00", "day", "2026-12-31T16:00:00-06:00", "2027-01-01"],
  ["baytowne-countdown-2026", "18:00", "evening", "2026-12-31T18:00:00-06:00", "2027-01-01T01:00:00-06:00"],
];
const fallbackModel = nyeModel([], tonight, modelOptions);
for (const [id, time, daypart, start, end] of coastalListings) {
  const browseRow = fallbackRows.find((entry) => entry.id === id);
  const listing = fallbackModel.all.find((entry) => entry.id === id);
  ok(browseRow?.time === time && matchesNyeWhen(browseRow, daypart) && matchesNyeWhen(browseRow, "late"),
    id + " belongs in its start-time tab and the existing Midnight tab");
  ok(listing?.jsonLd.startDate === start && listing.jsonLd.endDate === end,
    id + " keeps its Dec 31 local start and the Jan 1 rollover in schema");
}
const baytowne = fallbackRows.find((r) => r.id === "baytowne-countdown-2026");
ok(baytowne?.price?.kind === "free" && baytowne.family && /8 p\.m\. and midnight Central/.test(baytowne.pitch)
  && /guests 20 and younger need a legal guardian/.test(baytowne.pitch),
  "Baytowne shows free entry, two fireworks times and the after-10 guardian rule while staying family eligible");
const bradenton = fallbackRows.find((r) => r.id === "bradenton-alive-nye-2026");
ok(bradenton?.pitch.includes("8 p.m. to 12:30 a.m. Eastern") && bradenton.pitch.includes("midnight ball drop at Third Avenue West and Old Main Street")
  && bradenton.pitch.includes("City Centre Parking Garage closes to drivers and pedestrians shortly before and during the fireworks")
  && /fireworks planned at midnight/i.test(bradenton.pitch) && /8:30 p\.m\./.test(bradenton.pitch),
  "Bradenton keeps the advertised hours and shows the city's ball drop location and firework access restriction");

const storedPcb = {
  ...curatedPier, event_id: "curated-pcb", slug: "new-years-eve-beach-ball-drop-2026",
  event_name: "New Year's Eve Beach Ball Drop", city: "Panama City Beach", venue: "Pier Park",
  end_time: "00:15:00", timezone: "America/Chicago",
  official_event_url: "https://www.visitpanamacitybeach.com/events/holiday-events/new-years-eve/",
};
const curatedReader = {
  from() { return this; }, select() { return this; }, in() { return this; }, order() { return this; },
  eq() { return this; }, abortSignal() { return this; }, retry() { return this; },
  async range() { return { data: [storedPcb, curatedPier], error: null }; },
  async maybeSingle() { return { data: storedPcb, error: null }; },
};
const reviewedList = await fetchCuratedEvents({ db: curatedReader, signal: null });
const reviewedPcb = await fetchCuratedEventBySlug(storedPcb.slug, { db: curatedReader });
const reviewedBrowse = displayedRows(reviewedList);
const pcb = reviewedBrowse.find((entry) => entry.id === storedPcb.event_id);
ok(pcb?.time === "16:00" && /4pm Central/.test(pcb.when) && matchesNyeWhen(pcb, "late")
  && !reviewedBrowse.some((entry) => entry.id === "panama-city-beach-ball-drop-2026"),
  "the curated PCB listing stays on its existing ID, shows 4 p.m. Central and takes the fallback's place in Midnight");
ok(reviewedPcb?.start_time === "16:00" && reviewedPcb.end_date === "2027-01-01"
  && eventJsonLd(reviewedPcb).endDate === "2027-01-01T00:15:00-06:00"
  && reviewedList.find((entry) => entry.event_id === curatedPier.event_id)?.start_time === "20:00:00",
  "the detail reader corrects PCB alone and preserves its after-midnight end and the other edition's start");
const nowMs = modelOptions.now.getTime();
const pcbAlarm = resolveReminder(pcb?.remind, NYE_DATE, "2h", { nowMs, today: tonight });
const pcbIcs = pcbAlarm.ok && buildReminderIcs({
  facts: pcb.remind, night: NYE_DATE, alarmMs: pcbAlarm.alarmMs,
  siteUrl: "https://www.gowayfind.com", uid: "a".repeat(64) + "@gowayfind.com", nowMs,
});
ok(pcb?.remind?.start_date === NYE_DATE && pcb.remind.start_time === "16:00"
  && pcb.remind.tz === "America/Chicago" && pcbIcs && pcbIcs.includes("DTSTART;TZID=America/Chicago:20261231T160000")
  && pcbIcs.includes("TRIGGER;VALUE=DATE-TIME:20261231T200000Z"),
  "PCB's reminder targets the corrected Dec 31 4 p.m. Central start");

// The ten reviewed Sarasota photos stay tied to event ids and carry visible source facts.
const sarasotaIds = [
  "sarasota-pineapple-drop-2026", "mccurdys-adam-yenser-nye-2026", "utc-nye-2026",
  "waterside-place-nye-2026", "selby-gardens-nye-gala-2026", "sharkys-beach-bash-2026",
  "bradenton-alive-nye-2026", "art-ovation-great-pineapple-luau-2026",
  "st-regis-longboat-key-midnight-2026", "westin-sarasota-nye-soiree-2026",
];
const photos = await Promise.all(sarasotaIds.map(async (id) => {
  const event = fallbackModel.all.find((card) => card.id === id);
  const photo = event && nyeSarasotaPhoto(event);
  ok(event?.region === "sarasota-bradenton" && photo?.src?.startsWith("/") && photo.alt && photo.caption
    && photo.credit && photo.creditHref?.startsWith("https://") && !photo.fullFrame,
    id + " matches a local photo with alt text, an explanatory caption and a linked on-photo credit");
  const file = fileURLToPath(new URL("../public" + photo.src, import.meta.url));
  const { width, height } = await sharp(file).metadata();
  ok(width === photo.width && height === photo.height, id + " photo has real, accurately recorded dimensions");
  return photo.src;
}));
ok(new Set(photos).size === sarasotaIds.length, "the reviewed Sarasota cards use distinct photos");
ok(nyeSarasotaPhoto({ id: "local-selby-record", editionPickId: "selby-gardens-nye-gala-2026" })?.license === "CC BY-SA 4.0"
  && nyeSarasotaPhoto({ id: "unrelated-countdown" }) === null,
  "a curated match keeps its licensed photo, and unrelated listings receive none");

// 3. Nearest first.
const near = [
  { id: "t1", regionId: "tampa-bay", lat: 27.95, lng: -82.46 },
  { id: "m1", regionId: "miami", lat: 25.77, lng: -80.19 },
  { id: "t0", regionId: "tampa-bay", lat: null, lng: null },
  { id: "o1", regionId: "orlando", lat: 28.54, lng: -81.38 },
  { id: "x1", regionId: "tampa-bay", lat: 40.7, lng: -74.0 },
];
const fromStPete = nyeNearOrder(near, { lat: "27.77", lng: "-82.64" }).map((r) => r.id);
ok(fromStPete[0] === "t1" && fromStPete.indexOf("t0") < fromStPete.indexOf("o1") && fromStPete.indexOf("o1") < fromStPete.indexOf("m1"), "the visitor's area comes first, pinned before unpinned, then the rest by distance");
ok(!exactFloridaPin(near[4]) && !exactFloridaPin(near[2]) && exactFloridaPin(near[0]), "only a listing's own Florida pin counts; no pin is guessed");
ok(nyeNearOrder(near, null) === near && nyeNearOrder(near, { lat: "x", lng: 1 }) === near, "without a location the order is unchanged");

// 4. Plan, votes, guard.
ok(nyePlanKey(["b", "a"]) === nyePlanKey("a,b") && /^[a-f0-9]{16}$/.test(nyePlanKey("a,b")), "the plan key is stable and order free");
ok(nyePlanKey("a,b") !== christmasPlanKey("a,b"), "a New Year's plan never shares a tally with a Christmas plan");
ok(nyePlanItems(cards, "c,nope,a,a,<x>").map((c) => c.id).join(",") === "c,a", "unknown, duplicate and malformed ids are dropped; order kept");
ok(nyePlanItems(cards, Array.from({ length: 30 }, (_, i) => "a" + i).join(",")).length === 0, "a plan of unknown ids holds nothing");
const route = read("app/api/new-years/plan-votes/route.js");
ok(/nyePageModel\(/.test(route) && /nyePlanItems\(/.test(route) && /nyePlanKey\(/.test(route) && /!ids\.includes\(item\)/.test(route), "the vote route checks the plan and the item against the real listings");
const mw = read("middleware.js");
ok(/"\/api\/new-years\/plan-votes"/.test(mw) && /path === "\/api\/new-years\/plan-votes" \? PLAN_VOTES_RL/.test(mw), "the vote route is same origin guarded with its own per IP limit");
const plan = read("app/components/NewYearsPlan.js");
ok(/\/new-years-in-florida\?plan=/.test(plan) && /useSavedContentIds\("event"\)/.test(plan) && /\/api\/new-years\/plan-votes/.test(plan) && /json\.available === true/.test(plan), "the plan uses the heart saves, shares a ?plan= link and shows votes only when available");

// 5. Host.
ok(isNewYearsPath("/new-years-in-florida") && isNewYearsPath("/new-years-in-florida/tampa-bay/") && !isNewYearsPath("/new-years-in-florida-x"), "the New Year's path test is exact");
ok(santaDockOnPath("/new-years-in-florida") && santaDockOnPath("/new-years-in-florida/orlando") && !santaDockOnPath("/guides/florida-new-years-eve-2026"), "the host is on the hub and its area pages, not on other guides");
ok(pickCharacter("/new-years-in-florida", "2026-12-31") === "santa" && santaSeasonOpen("2026-12-31") && santaSeasonOpen("2027-01-01"), "the holiday dock is available through Jan 1");
const ask = read("app/components/NewYearsHelp.js");
const helpRoot = fileURLToPath(new URL("../", import.meta.url));
const { default: NewYearsHelp } = await loadComponent(helpRoot + "app/components/NewYearsHelp.js", helpRoot);
const help = renderToStaticMarkup(React.createElement(NewYearsHelp, { className: "xm-ask" }));
ok(help.includes(">Let Wayfind help you plan</span>") && help.includes('aria-label="Let Wayfind help you plan"') && help.includes('aria-haspopup="dialog"') && help.includes("data-santa-ask"), "the hub offers Wayfind planning and hands off to the phone dock");
const hubSrc = read("app/new-years-in-florida/page.js");
ok(ask.includes("openWayfindPlanner(newYearsPlannerDetail(NEW_YEARS_PATH, siteTodayStr()))") && !ask.includes("wf:boo-open") && /helpAvailable = santaSeasonOpen\(model\.today\) && pickCharacter\(NYE_HUB_PATH, model\.today\) === "santa"/.test(hubSrc) && /\{helpAvailable \? <NewYearsHelp/.test(hubSrc), "the first tap opens the planner directly even before the seasonal dock mounts");
const companion = read("app/components/BooCompanion.js");
ok(companion.includes("newYearsPlannerDetail(pathRef.current, siteTodayStr())") && companion.includes("openWayfindPlanner(newYears)"), "the shared open handler routes New Year's help to the planner");
const { DockView, santaAction, santaMessage, santaQuips } = await loadComponent(helpRoot + "app/components/SantaDock.js", helpRoot);
for (const path of ["/new-years-in-florida", "/new-years-in-florida/tampa-bay/"]) {
  const action = santaAction(path);
  ok(action.kind === "link" && action.label === "See top New Year's picks" && action.href === "/new-years-in-florida#nye-ticket-heading", "top picks still links directly to the listings");
  const dock = JSDOM.fragment(renderToStaticMarkup(React.createElement(DockView, { action, msg: santaMessage(path, true) }))).querySelector("aside");
  ok(dock.querySelector(".wf-sd-chat").textContent === "Chat with Wayfind" && dock.textContent.includes("December 31") && !/Santa|nice list|Christmas|sleigh/i.test(dock.textContent + santaQuips(path)), "the phone dock uses Wayfind from the first visit");
  ok(!dock.querySelector(".wf-sd-chat :is(.wf-sd-av, img, svg)") && dock.querySelector(".wf-sd-cta .wf-sd-s").textContent === "Top picks", "Wayfind chat has no map pin or empty avatar tile beside Top picks");
  const today = "2026-12-12";
  const detail = newYearsPlannerDetail(path, today);
  const arrival = collectPlannerArrival({ detail, today });
  const opening = resolvePlannerOpen({ detail, arrival, voice: detail.voice });
  ok(detail.voice === "wayfind" && detail.startDate === NYE_DATE && opening.mode === "greet" && /Dec 31/.test(opening.messages[0].text) && !opening.submitPrompt, "Wayfind greets visitors with the event date and waits for input");
}
ok(newYearsPlannerDetail("/christmas-in-florida", "2026-12-12") === null && newYearsPlannerDetail("/new-years-in-florida", "2027-01-01").startDate === "2027-12-31", "Christmas keeps its host and the date follows the New Year's page into the next year");

// 6. Page and browse wiring.
const hub = read("app/new-years-in-florida/page.js");
for (const [rx, what] of [
  [/<NewYearsHelp[\s/>]/, "the Wayfind help button"],
  [/withNyeRowExtras\(/, "the row extras"],
  [/<NewsletterSignup source="new-years"/, "the weekly email signup"],
  [/<HolidayPromoSlot surface="new-years-in-florida"/, "the holiday promo slot"],
  [/href="\/plan-my-day"/, "the Plan my day link"],
  [/<FieldVitals\s*\/>/, "field vitals"],
]) ok(rx.test(hub), "the hub renders " + what);
const browse = read("app/components/NewYearsHolidayBrowse.js");
ok(/<NewYearsPlan rows=\{rows\}/.test(browse) && /aria-label="When to go"/.test(browse) && /useChristmasLocation\(/.test(browse) && /nyeNearOrder\(/.test(browse), "the browse shows the plan, the time tabs and nearest first");
ok(/const URL_KEYS = \["type", "area", "when", "sort"\]/.test(browse) && /next\.set\(key, values\[key\]\)/.test(browse)
  && !/next\.set\("lat"/.test(browse), "only the filter keys are rewritten in the address and the visitor's location never is");

// 7. The look of the Christmas page (owner 2026-12-02: "buttons are not lining
// up and the design still does not look like the christmas page").
const xmTickets = read("app/components/ChristmasTickets.js");
const holidayPage = read("app/components/HolidayPage.js"); // Halloween, Valentine's, Spring Break and Fall
for (const [name, source] of [["New Year's Eve", hub], ["Christmas", xmTickets], ["The shared holiday page", holidayPage]]) {
  ok(/import\s+StatewideHolidayHeader[,\s]/.test(source)
    && [...source.matchAll(/<StatewideHolidayHeader\b/g)].length === 1,
    name + " renders the same statewide header once");
}
ok(!/className=["'][^"']*\b(?:xm-topbar|wf-wordmark|xm-goto)\b/.test(hub),
  "the New Year's route never recreates the statewide header markup");
const nyeShell = hub + read("app/new-years-in-florida/theme.module.css") + read("app/new-years-in-florida/experience.module.css");
const headerClass = /\.(?:xm-topbar|xm-topin|wf-topbar(?:-row)?|wf-wordmark(?:-text)?|xm-goto)(?![\w-])/;
const headerSpacing = /(?:^|;)\s*(?:padding[\w-]*|margin[\w-]*|inset[\w-]*|top|transform|translate)\s*:/;
ok(![...nyeShell.matchAll(/([^{}]+)\{([^{}]*)\}/g)].some(([, selector, declarations]) => (
  headerClass.test(selector) && headerSpacing.test(declarations)
)), "the statewide component owns the header spacing across routes");
ok(/STATEWIDE_HOLIDAY_HEADER_CSS \+ RESALE_NOTE_CSS \+ HOLIDAY_TOP_PICKS_CSS/.test(hub) && /<StatewideHolidayIntro[\s>]/.test(hub), "the hub uses the shared statewide styles and compact opening");
ok(/<TopPicks picks=\{rows\} surface=\{NYE_SURFACE\} labelId="nye-ticket-heading"/.test(hub), "the top picks row is the Christmas row, measured as the New Year's page, at the id Santa links to");
ok(!/NewYearsLights|nye-lights|NYE_LIGHTS/.test(hub) && /className="nye-doodles"/.test(hub) && /notice=\{<p className="xm-resale" data-resale-note="">\{RESALE_NOTE\}<\/p>\}/.test(hub) && /<p className="xm-resale-foot" data-resale-footnote="">\{RESALE_NOTE\}<\/p>/.test(hub) && /<script dangerouslySetInnerHTML=\{\{ __html: GOOGLE_AD_SCRIPT \}\} \/>/.test(hub) && /RESALE_NOTE_CSS \+/.test(hub) && !/xm-resale-i|\[data-nye-hub\] \.xm-resale/.test(hub), "the hub has its fireworks doodles, the same plain resale note as Christmas (footnote for everyone, top for Google ad visits, no box), and no light string (owner: remove the lights at the top)");
ok(/<NewYearsFilter [^>]*types=\{FILTERS\}/.test(browse) && /role="toolbar"/.test(browse) && !/aria-label="Filter by type"/.test(browse) && !/<select/.test(browse), "type, order and area live in one Filters sheet, so the row above the cards is Filters, Map and the count");
const holidayCss = read("lib/holidayTopPicks.js");
ok(/\.xm-pick-buy\{/.test(holidayCss) && /\$\{HOLIDAY_TOP_PICKS_CSS\}#xm-tickets/.test(xmTickets) && !/\.xm-pick-buy\{/.test(xmTickets), "both pages read the top picks styles from one place");

{
  const browser = await launchRequiredChromium();
  const results = [];
  try {
    const root = fileURLToPath(new URL("../", import.meta.url));
    const entry = fileURLToPath(new URL("../app/components/StatewideHolidayHeader.js", import.meta.url));
    const { default: Header, STATEWIDE_HOLIDAY_HEADER_CSS: headerCss } = await loadComponent(entry, root);
    const decoration = React.createElement("div", { "data-decoration-probe": "", style: { height: 48 } });
    const headers = [undefined, decoration].map((decoration) => renderToStaticMarkup(React.createElement(Header, { decoration })));
    const page = await browser.newPage();
    for (const width of [320, 390, 768, 1512]) {
      await page.setViewportSize({ width, height: 844 });
      const measured = [];
      for (const html of headers) {
        // Generic Wayfind top-bar styles may appear after the holiday styles.
        await page.setContent(`<!doctype html><style>body{margin:0;font:16px Arial,sans-serif}
          ${headerCss}
          .wf-topbar{padding-top:0}
        </style>${html}`);
        measured.push(await page.evaluate(() => {
          const wordmark = document.querySelector('.xm-topbar a[aria-label="Wayfind home"] .wf-wordmark-text');
          const action = document.querySelector(".xm-topbar .xm-goto");
          const measure = (element) => {
            const { top, left, right, width, height } = element.getBoundingClientRect();
            return { top, left, right, width, height, centerY: top + height / 2 };
          };
          return {
            width: innerWidth,
            logo: wordmark && measure(wordmark),
            action: action && measure(action),
            decorationHeight: document.querySelector("[data-decoration-probe]")?.getBoundingClientRect().height || 0,
            homeLinks: [wordmark?.closest("a"), action].map((link) => link?.getAttribute("href")),
          };
        }));
      }
      results.push({ requestedWidth: width, measured });
    }
  } finally {
    await browser.close();
  }
  for (const { requestedWidth, measured: [plain, decorated] } of results) {
    const { width, logo, action, homeLinks } = plain;
    ok(width === requestedWidth && logo?.width > 0 && logo.height > 0 && action?.width > 0 && action.height > 0,
      `statewide logo and navigation render at ${requestedWidth}px`);
    ok(logo.top >= 52 && action.top >= 52 && Math.abs(logo.centerY - action.centerY) <= 1,
      `logo and action share a horizontal axis below a 52px minimum top inset at ${width}px (logo: ${logo.top}px, action: ${action.top}px)`);
    ok(plain.decorationHeight === 0 && decorated.decorationHeight === 48
      && width === decorated.width && logo.top === decorated.logo?.top && logo.left === decorated.logo?.left
      && action.top === decorated.action?.top && action.left === decorated.action?.left,
      `the statewide header keeps its position with and without decorations at ${width}px`);
    ok(logo.left >= 16 && logo.right <= action.left && action.right <= width - 16
      && homeLinks.every((href) => href === "/"),
      `the header links fit in their gutters and both lead home at ${width}px (logo: ${logo.left}–${logo.right}px, action: ${action.left}–${action.right}px, links: ${homeLinks.join(", ")})`);
  }
}

// 8. Black sky with real fireworks, champagne and the new year's number (owner
// 2026-12-02: "i need the background to be black and have fireworks ...
// champagne fireworks and give it new years vibe like 2027").
const backdrop = read("lib/newYearsBackdrop.js");
const fireworks = read("app/components/NewYearsFireworks.js");
const fireworksLayer = nyeShell.match(/\.nye-fireworks\)?\s*\{([^}]*)\}/)?.[1] || "";
ok(/<NewYearsFireworks\s*\/>/.test(hub) && /position:\s*absolute/.test(fireworksLayer) && /pointer-events:\s*none/.test(fireworksLayer),
  "the hub confines live fireworks to a decorative layer that lets taps through");
const showDuration = Number(fireworks.match(/\bSHOW_DURATION\s*=\s*(\d+(?:\.\d+)?)/)?.[1]);
ok(/\(prefers-reduced-motion:\s*reduce\)/.test(fireworks) && /visibilitychange/.test(fireworks)
  && /cancelAnimationFrame\(/.test(fireworks) && showDuration > 0 && showDuration <= 5,
  "the fireworks respect reduced motion, stop in a hidden tab and run for at most five seconds");
// Owner 2026-12-06: "I want the background black instead of blue". The sky is black and no navy is left anywhere
// in the New Year's theme (probe proven on the old navy values first).
{
  const navyRx = /#(?:0A1030|070B22|04061A|0F1740|16225A|141A3A|111C4A|080E2C)\b|rgba\((?:8,13,40|40,58,128|60,80,170)\b/i;
  ok(navyRx.test("background:#0A1030") && navyRx.test("rgba(8,13,40,.6)") && !navyRx.test("background:#000000;color:#E9C27A"), "control: the navy probe finds the old blues and passes black and gold");
  const themeFiles = ["lib/newYearsBackdrop.js", "app/new-years-in-florida/page.js", "app/new-years-in-florida/theme.module.css", "app/new-years-in-florida/experience.module.css", "app/components/NewYearsFilter.js", "app/components/NewYearsHolidayBrowse.module.css", "app/components/NewYearsPlan.module.css"];
  for (const rel of themeFiles) ok(!navyRx.test(read(rel)), "no navy left in " + rel);
  const sky = (await import("../lib/newYearsBackdrop.js")).NYE_BG_GRADIENT;
  ok(/linear-gradient\(180deg,#000000 0%,#000000 100%\)/.test(sky), "the New Year's sky is black: " + sky);
}
ok(/#000000/.test(backdrop) && /NYE_FIREWORKS_TILE_SVG/.test(backdrop) && /HAPPY<\/text>/.test(backdrop) && /aria-label="Happy New Year \$\{y\}"/.test(backdrop), "the sky is black with gold line fireworks, and the year emblem reads HAPPY NEW YEAR in its 0");
// After the night (lib/newYearsAfter.js) the emblem greets the year that just began.
ok(/nyeYearEmblemSvg\(after \? after\.newYear : year \+ 1\)/.test(hub), "the opening shows the coming year in season and the year just begun after the night, never last year's");
ok(/main\[data-nye-hub\] \.xm-card\{border:1\.5px solid #D9AE5F/.test(hub) && !/main\[data-nye-hub\] \.xm-card\{[^}]*flex-direction/.test(hub) && !/nye-rank|\.xm-photo::before/.test(hub) && /\.xm-actions>button\{border:1\.5px solid #D9AE5F/.test(hub), "cards keep the Christmas page's layout (photo on top, no rank badge; owner 2026-12-04, locked by check-holiday-page-standard) in deep navy with gold outlines");

// Hydrate server-rendered browse markup and exercise filter state and focus.
// The card content and location responses are local fixtures.
const sharedAddress = "https://www.gowayfind.com/new-years-in-florida?type=fireworks&area=tampa-bay&when=late&sort=time&utm_source=fixture&plan=fixture#nye-listings";
const { window } = new JSDOM('<div id="root"></div>', { url: sharedAddress, pretendToBeVisual: true });
const globals = { window, document: window.document, navigator: window.navigator, CustomEvent: window.CustomEvent };
const previousGlobals = Object.getOwnPropertyDescriptors(globalThis);
for (const [key, value] of Object.entries(globals)) Object.defineProperty(globalThis, key, { value, configurable: true });
const { hydrateRoot } = require("react-dom/client");
const { flushSync } = require("react-dom");
const container = window.document.querySelector("#root");
let root;
const writes = [];
const hydrationErrors = [];
const replace = window.history.replaceState.bind(window.history);
window.history.replaceState = (state, title, url) => {
  writes.push(new URL(url, window.location.href).href);
  replace(state, title, url);
};

function compileComponent(source, dependencies) {
  const { outputText } = ts.transpileModule(source, { compilerOptions: {
    jsx: ts.JsxEmit.React, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true,
  } });
  const module = { exports: {} };
  new Function("React", "require", "module", "exports", outputText)(React,
    (name) => Object.hasOwn(dependencies, name) ? dependencies[name] : require(name), module, module.exports);
  return module.exports.default;
}

const select = (selector) => window.document.querySelector(selector);
const click = (selector) => flushSync(() => select(selector).click());
const key = (name, options) => flushSync(() => window.document.activeElement.dispatchEvent(
  new window.KeyboardEvent("keydown", { key: name, bubbles: true, cancelable: true, ...options }),
));
try {
  const Filter = compileComponent(read("app/components/NewYearsFilter.js"), { "../../lib/styleHtml.js": { styleHtml } });
  const Browse = compileComponent(browse, {
    "next/dynamic": () => () => null,
    "./ChristmasTicketCard": { TicketCard: ({ row }) => React.createElement("h3", null, row.name) },
    "../../lib/ticketCardSlots.js": { ticketCardSlots },
    "./NewYearsFilter": Filter,
    "./NewYearsPlan": () => null,
    "./useChristmasLocation": () => null,
    "../../lib/newYearsEveExtras": { matchesNyeWhen, nyeDaypartCounts },
    "../../lib/newYearsEveNear": { exactFloridaPin, nyeNearOrder },
    "../../lib/floridaTownPoints": { townPins },
    "./NewYearsHolidayBrowse.module.css": {},
  });
  const view = React.createElement(Browse, {
    rows: fallbackRows, regions: [{ id: "tampa-bay", label: "Tampa Bay", count: tampaBay.length }],
  });
  container.innerHTML = renderToString(view);
  flushSync(() => {
    root = hydrateRoot(container, view, { onRecoverableError: (error) => hydrationErrors.push(error.message) });
  });
  ok(pendingReactTicks > 0, "hydration scheduled passive effects through the tracked scheduler");
  await flushReact();
  const lateTab = select('[data-daypart="late"]');
  const midnightFireworks = tampaBay.filter((row) => row.fireworks && matchesNyeWhen(row, "late"));
  ok(lateTab.getAttribute("aria-pressed") === "true" && lateTab.textContent.includes(`(${midnightFireworks.length})`)
    && window.document.querySelectorAll("#nye-listings-results h3").length === midnightFireworks.length,
  "a hydrated Tampa Bay fireworks link selects Midnight and renders its exact count");
  ok(hydrationErrors.length === 0 && writes.length === 0 && window.location.href === sharedAddress,
    "hydration keeps the complete shared address, including explicit start order before any location exists");

  click("#nye-filters-trigger");
  ok(select('[role="dialog"] .nye-menu-select')?.value === "tampa-bay" && select(".nye-menu-reset"), "the sheet reads the hydrated area and exposes Reset");
  let locate;
  let denyLocation;
  Object.defineProperty(window.navigator, "geolocation", { value: {
    getCurrentPosition(success, failure) { locate = success; denyLocation = failure; },
  } });
  const order = '[aria-label="Order"] .nye-menu-choice';
  click(order + ":first-child");
  flushSync(() => denyLocation());
  ok(window.location.href === sharedAddress && !select("[data-nye-near]"), "denied geolocation leaves an explicit start-time choice in place");
  click(order + ":first-child");
  click(order + ":last-child");
  flushSync(() => locate({ coords: { latitude: 27.94, longitude: -82.45 } }));
  ok(window.location.href === sharedAddress && !select("[data-nye-near]"), "a pending location result cannot override a newer start-time choice");
  click(".nye-menu-reset");
  ok(!select(".nye-menu-reset") && window.document.activeElement === select(".nye-menu-close"),
    "Reset clears the filters and moves focus to the close control inside the still-open sheet");
  const resetAddress = new URL(window.location.href);
  ok([...resetAddress.searchParams].flat().join(",") === "sort,time,utm_source,fixture,plan,fixture"
    && resetAddress.hash === "#nye-listings", "reset clears only the filters and keeps the selected order and unrelated URL data");
  key("Tab", { shiftKey: true });
  ok(window.document.activeElement === select(".nye-menu-done"), "Shift+Tab wraps from the first sheet control to the last after Reset");
  key("Tab");
  ok(window.document.activeElement === select(".nye-menu-close"), "Tab wraps from the last sheet control to the first after Reset");
  key("Escape");
  ok(!select('[role="dialog"]') && window.document.activeElement === select("#nye-filters-trigger"),
    "Escape dismisses the sheet and restores focus to Filters");
} finally {
  if (root) flushSync(() => root.unmount());
  window.close();
  for (const key of Object.keys(globals)) {
    if (previousGlobals[key]) Object.defineProperty(globalThis, key, previousGlobals[key]);
    else delete globalThis[key];
  }
}

console.log(`test-new-years-parity: OK (${n} assertions)`);
