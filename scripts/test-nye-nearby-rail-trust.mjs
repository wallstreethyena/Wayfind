#!/usr/bin/env node
/**
 * New Year's Eve nearby-rail trust (2026-12-27).
 *
 * Locks, by calling the real builders:
 *   (a) Lights in Bloom is closed on Dec 31, 2026, so it is absent from that
 *       night's nearby rail, and still eligible on Dec 30 and Jan 1;
 *   (b) a daytime cafe is not shown as "Dinner before" on an evening Dec 31
 *       event, including a future date labeled "on Thu, Dec 31";
 *   (c) a place without verified evening hours is not labeled "Dinner before";
 *   (d) a real daytime event still shows daytime picks.
 */
import { eventClosedOnNight, occurrenceDatesFor } from "../lib/eventOccurrences.js";
import { relatedUpcomingEvents } from "../lib/eventRelatedPicks.js";
import { endedEventStillOn, EVENT_MORE_SURFACE } from "../lib/eventNearbyPicks.js";
import { SELBY_LIGHTS_IN_BLOOM_2026_DAYS } from "../lib/eventOccurrencesVerified202612.js";
import { eventTonightNearby, tonightEventPicks, tonightPlacePicks, tonightIsEvening } from "../lib/eventTonightNearby.js";
import { timeEventPairings } from "../lib/eventOutingTiming.js";
import { withVerifiedEventCorrections } from "../lib/verifiedEventCorrections2026.js";
import { NYE_ADDITIONAL_2026 } from "../lib/newYearsEvePicks2026.js";
import { NYE_RESEARCHED_2026 } from "../lib/newYearsEve.js";

let pass = 0;
const fail = [];
const ok = (c, m) => { if (c) pass++; else fail.push(m); };

const TODAY = "2026-12-27";
const SARASOTA = { lat: 27.3364, lng: -82.5307 };
const BRADENTON = { lat: 27.4989, lng: -82.5748 };
const off = (at, mi) => ({ lat: at.lat + mi / 69, lng: at.lng });
const photo = "https://images.example.org/event.jpg";
const place = (o) => ({
  wfScore: 88, distMi: 0.4, city: "Bradenton", photoRef: "places/" + o.id + "/photos/AbCdEf123",
  cat: "Restaurant", ...o, href: "/p/" + o.id + "?t=x",
});

ok(!SELBY_LIGHTS_IN_BLOOM_2026_DAYS.includes("2026-12-31"), "the verified Lights in Bloom day list already excludes Dec 31");
ok(SELBY_LIGHTS_IN_BLOOM_2026_DAYS.at(-1) === "2027-01-03", "Lights in Bloom's last night is Jan 3, as selby.org prints it (read Dec 31)");
// Dec 31, 2026 corrections. The zoo's lantern countdowns are off until the festival
// reopens Jan 2, and Sushi has retired from the shoe.
{
  const all = [...NYE_ADDITIONAL_2026, ...NYE_RESEARCHED_2026];
  ok(!all.some((e) => /central florida zoo/i.test(`${e.name} ${e.venue}`)), "no Central Florida Zoo countdown is listed for Dec 31");
  const shoe = all.find((e) => e.id === "key-west-red-shoe-2026");
  ok(shoe && /^Jada Pinkett Fox rides/.test(shoe.hook), "the Red Shoe card names this year's rider, Jada Pinkett Fox");
}
ok(SELBY_LIGHTS_IN_BLOOM_2026_DAYS.includes("2026-12-30") && SELBY_LIGHTS_IN_BLOOM_2026_DAYS.includes("2027-01-01"),
  "Lights in Bloom stays open on Dec 30 and Jan 1");

const lights = {
  event_id: "selby-lights-in-bloom-2026",
  slug: "selby-gardens-lights-in-bloom-2026",
  event_name: "Lights in Bloom",
  short_title: "Lights in Bloom",
  city: "Sarasota",
  category: "holiday",
  event_status: "scheduled",
  start_date: "2026-12-05",
  end_date: "2027-01-03",
  start_time: "17:30",
  hero_image: photo,
  schedule_note: "Lights in Bloom runs December 5 through January 3, except December 24, 25 and 31",
  ...off(SARASOTA, 1),
};
ok(!(occurrenceDatesFor(lights) || []).includes("2026-12-31"), "occurrenceDatesFor drops Lights in Bloom on Dec 31 even without a stored day list");

const nyeEvent = {
  city: "Sarasota", name: "Downtown Sarasota New Year's Eve Pineapple Drop",
  id: "pineapple", event_id: "downtown-sarasota-new-years-eve-pineapple-drop-2026",
  slug: "downtown-sarasota-new-years-eve-pineapple-drop-2026",
  start_date: "2026-12-31", end_date: "2027-01-01", start_time: "13:00", end_time: "01:00",
};
const eve31 = tonightEventPicks([lights], { event: nyeEvent, at: SARASOTA, night: "2026-12-31", today: TODAY });
ok(!eve31.some((p) => /Lights in Bloom/i.test(p.name)), "Lights in Bloom is excluded from the Dec 31 nearby rail");
const eve30 = tonightEventPicks([lights], {
  event: { ...nyeEvent, start_date: "2026-12-30", end_date: "2026-12-30", start_time: "18:00", end_time: "21:00" },
  at: SARASOTA, night: "2026-12-30", today: TODAY,
});
ok(eve30.some((p) => /Lights in Bloom/i.test(p.name)), "Lights in Bloom stays eligible on Dec 30");
const eveJan1 = tonightEventPicks([lights], {
  event: { ...nyeEvent, start_date: "2027-01-01", end_date: "2027-01-01", start_time: "18:00", end_time: "21:00" },
  at: SARASOTA, night: "2027-01-01", today: TODAY,
});
ok(eveJan1.some((p) => /Lights in Bloom/i.test(p.name)), "Lights in Bloom stays eligible on Jan 1");
ok(eventClosedOnNight(lights, "2026-12-31") && !eventClosedOnNight(lights, "2026-12-30") && !eventClosedOnNight(lights, "2027-01-01"),
  "verified day list marks Lights in Bloom closed on Dec 31 and open on Dec 30 and Jan 1");

const related31 = relatedUpcomingEvents([lights], { ...nyeEvent, lat: SARASOTA.lat, lng: SARASOTA.lng }, TODAY);
ok(!related31.some((p) => /Lights in Bloom/i.test(p.name)),
  "Lights in Bloom is excluded from Coming up near on a Dec 31 page");
const related30 = relatedUpcomingEvents([lights], {
  ...nyeEvent, start_date: "2026-12-30", end_date: "2026-12-30", lat: SARASOTA.lat, lng: SARASOTA.lng,
}, TODAY);
ok(related30.some((p) => /Lights in Bloom/i.test(p.name)),
  "Lights in Bloom stays eligible on a Dec 30 page");
const more31 = endedEventStillOn({
  listings: [], rows: [lights], event: { ...nyeEvent, start_date: "2026-12-31" },
  at: SARASOTA, today: TODAY, surface: EVENT_MORE_SURFACE, max: 8,
});
ok(!more31.some((p) => /Lights in Bloom/i.test(p.name)),
  "Lights in Bloom is excluded from More to do near here on a Dec 31 page");
const more30 = endedEventStillOn({
  listings: [], rows: [lights], event: { ...nyeEvent, start_date: "2026-12-30", end_date: "2026-12-30" },
  at: SARASOTA, today: TODAY, surface: EVENT_MORE_SURFACE, max: 8,
});
ok(more30.some((p) => /Lights in Bloom/i.test(p.name)),
  "Lights in Bloom stays on More to do near here on Dec 30");

const bradenton = {
  city: "Bradenton", name: "Bradenton Alive New Year's Eve Celebration",
  id: "bradenton-alive", event_id: "bradenton-alive-new-years-eve-celebration-2026",
  slug: "bradenton-alive-new-years-eve-celebration-2026",
  start_date: "2026-12-31", end_date: "2027-01-01", start_time: "20:00", end_time: "00:30",
};
ok(tonightIsEvening(bradenton), "Bradenton Alive at 8 p.m. is an evening event");

const SAGE = "ChIJl1FW_swXw4gRK7sqP64gV3s";
const DAY_CAFE = "ChIJH9758boB2YgRrs8O7f55ATA"; // Cafe Bastille: closes 4 p.m. Thu
const DINNER = "ChIJ09fxHtoXw4gRuzQ80PmhU1w"; // verified 7 a.m. to 10 p.m.
const sage = place({
  id: SAGE, name: "The Sage Biscuit Cafe - Downtown",
  outing: { timing: "before", slotKey: "dinner_before", slotLabel: "Dinner before" },
});
const cafe = place({
  id: DAY_CAFE, name: "Daytime Cafe", cat: "Cafe",
  outing: { timing: "before", slotKey: "dinner_before", slotLabel: "Dinner before" },
});
const supper = place({
  id: DINNER, name: "Supper Club",
  outing: { timing: "before", slotKey: "dinner_before", slotLabel: "Dinner before" },
});
const breakfast = place({
  id: "ChIJdayBreakfast0001", name: "Morning Bakery", cat: "Cafe",
  outing: { timing: "before", slotKey: "breakfast_before", slotLabel: "Breakfast before" },
});
const lunch = place({
  id: "ChIJdayLunch0000002", name: "Lunch Counter",
  outing: { timing: "before", slotKey: "lunch_before", slotLabel: "Lunch before" },
});

const timedNye = timeEventPairings(bradenton, [sage, cafe, supper]);
ok(timedNye.find((p) => p.id === SAGE)?.outing.slotLabel !== "Dinner before",
  "Sage Biscuit is not labeled Dinner before on the Dec 31 evening event");
ok(["Check holiday hours", "Nearby place"].includes(timedNye.find((p) => p.id === SAGE)?.outing.slotLabel),
  "a place without verified evening hours gets Check holiday hours or Nearby place");
ok(timedNye.find((p) => p.id === DAY_CAFE)?.outing.slotLabel !== "Dinner before",
  "a daytime cafe closing at 4 p.m. is not labeled Dinner before");
ok(timedNye.find((p) => p.id === DINNER)?.outing.slotLabel === "Check holiday hours",
  "Dec 31 dinner without confirmed holiday hours says Check holiday hours");

const eveningRail = eventTonightNearby({
  rows: [], pairings: timedNye, event: bradenton, at: BRADENTON, today: TODAY,
});
ok(eveningRail && eveningRail.heading === "More near here on Thu, Dec 31",
  "a future Dec 31 evening event still names that date");
ok(eveningRail && !eveningRail.picks.some((p) => /Dinner before/i.test(p.line || "")),
  "the Dec 31 evening rail never prints Dinner before without confirmed holiday dinner hours");
ok(eveningRail && !eveningRail.picks.some((p) => p.name === "Daytime Cafe"),
  "a daytime cafe is dropped from the evening Dec 31 rail");
ok(eveningRail && !eveningRail.picks.some((p) => /Sage Biscuit/i.test(p.name)),
  "Sage Biscuit is dropped from the evening Dec 31 rail");

const unknownDinner = timeEventPairings(
  { ...bradenton, start_date: "2026-12-19", end_date: "2026-12-19", start_time: "20:00", end_time: "22:00" },
  [place({ id: "unverified-dinner", name: "Unknown Hours Bistro", outing: { timing: "before", slotKey: "dinner_before", slotLabel: "Dinner before" } })],
);
ok(unknownDinner[0].outing.slotLabel === "Nearby place",
  "a place without verified evening hours is not labeled Dinner before");

const daytimeEvent = {
  city: "Bradenton", name: "Noon Year's Eve", id: "noon", event_id: "noon", slug: "noon",
  start_date: "2026-12-31", end_date: "2026-12-31", start_time: "10:00", end_time: "14:00",
};
ok(!tonightIsEvening(daytimeEvent), "a 10 a.m. to 2 p.m. event is not an evening plan");
const daytimeRail = eventTonightNearby({
  rows: [], pairings: [breakfast, lunch, cafe], event: daytimeEvent, at: BRADENTON, today: TODAY,
});
ok(daytimeRail && daytimeRail.picks.some((p) => p.name === "Morning Bakery") && daytimeRail.picks.some((p) => p.name === "Lunch Counter"),
  "a daytime event still shows real daytime picks");
const daytimeSage = eventTonightNearby({
  rows: [], pairings: [sage, breakfast], event: daytimeEvent, at: BRADENTON, today: TODAY,
});
ok(daytimeSage && daytimeSage.picks.some((p) => /Sage Biscuit/i.test(p.name)),
  "a daytime event still shows Sage Biscuit");
ok(tonightPlacePicks([breakfast, lunch], { need: 2, evening: false }).length === 2,
  "control: daytime place picks keep breakfast and lunch");

const bradentonFix = withVerifiedEventCorrections({
  slug: "bradenton-alive-new-years-eve-celebration-2026", start_date: "2026-12-31",
  start_time: "20:00", end_time: "00:30",
});
ok(bradentonFix.start_time === "20:00" && bradentonFix.end_time === "00:30",
  "Bradenton Alive keeps the organizer 8:00 p.m. to 12:30 a.m. times");
ok(/fireworks/i.test(bradentonFix.card_hook) && /garage closes/i.test(bradentonFix.parking_tip),
  "Bradenton Alive detail copy names planned fireworks and the garage closure");
ok(/Check admission/i.test(bradentonFix.schedule_note) && !/\bfree\b/i.test(bradentonFix.card_hook),
  "Bradenton Alive keeps Check admission and does not claim free entry");
ok(/8:30 p\.m\./.test(bradentonFix.parking_tip) && /no later New Year's Eve sailing is confirmed/i.test(bradentonFix.parking_tip),
  "Bradenton Alive names the 8:30 p.m. Bridge Street ferry and no later NYE ride");

const pineFix = withVerifiedEventCorrections({
  slug: "downtown-sarasota-new-years-eve-pineapple-drop-2026", start_date: "2026-12-31",
});
ok(pineFix.start_time === "13:00" && pineFix.end_time === "01:00",
  "Pineapple Drop detail times stay 1 p.m. to 1 a.m.");
ok(/Paid parking|paid parking/i.test(pineFix.parking_tip) && /time limits/i.test(pineFix.parking_tip) && /closures/i.test(pineFix.parking_tip),
  "Pineapple Drop notes the Dec 31 and Jan 1 parking fee waiver, posted limits and closures");

const pinePick = NYE_RESEARCHED_2026.find((r) => r.id === "sarasota-pineapple-drop-2026");
ok(pinePick?.time === "13:00" && /1 p\.m\./.test(pinePick.hook),
  "the regional Pineapple Drop card keeps the same 1 p.m. start as the detail page");
const gala = NYE_RESEARCHED_2026.find((r) => r.id === "selby-gardens-nye-gala-2026");
ok(gala?.soldOut === true && /sold out/i.test(gala.price) && /closed on New Year's Eve/i.test(gala.hook),
  "the private Selby gala stays sold out and separate from public Lights in Bloom");
const bradentonPick = NYE_ADDITIONAL_2026.find((r) => r.id === "bradenton-alive-nye-2026");
ok(bradentonPick && bradentonPick.time === "20:00" && bradentonPick.fireworks === true,
  "Bradenton Alive stays listed, still starts at 8 p.m., and now counts as fireworks");
const oyster = NYE_ADDITIONAL_2026.find((r) => r.id === "drift-in-oyster-drop-2026");
ok(oyster && /8:30 p\.m\./.test(oyster.hook), "the Bridge Street oyster drop names the 8:30 p.m. ferry");

if (fail.length) {
  console.error("test-nye-nearby-rail-trust: FAIL\n  - " + fail.join("\n  - "));
  process.exit(1);
}
console.log("test-nye-nearby-rail-trust: OK (" + pass + " checks)");
