// lib/parkNotices.js — a park that is shut right now, with the dates it was
// announced for. Pure, client-safe, small: list cards read it on the home page.
//
// `until` is the last day the line shows; a notice never outlives its own dates.
// Read 2027-01-01: disneytouristblog.com, mickeyvisit.com (both water parks);
// universalorlando.com park hours and the Volcano Bay page (Volcano Bay: "temporarily
// closed for maintenance and has a planned reopening on or before April 1, 2027.
// Dates are subject to change"; still on both pages' latest copies, 2027-01-02).
//
// `own` names the park's OWN card. Only a closure read on the operator's own page
// carries it: that card then says the park is shut and stops selling tickets to it
// (2027-01-01: Volcano Bay's card still led with "Tickets at Klook").
import { placePartnerPick } from "./placePartnerPicks.js";
import { siteTodayStr } from "./siteTime.js";

export const PARK_NOTICES = Object.freeze([
  { park: "typhoon_lagoon", from: "2026-01-01", until: "2027-01-26", text: "The park is closed for refurbishment and is set to reopen January 27, 2027." },
  { park: "blizzard_beach", from: "2027-01-01", until: "2027-01-02", text: "The park is closed January 1 and 2, 2027 for cold weather." },
  { park: "blizzard_beach", from: "2027-01-27", until: "2027-05-31", text: "The park closed for refurbishment on January 27, 2027. Check the reopening date before you go." },
  { park: "volcano_bay", from: "2026-10-26", until: "2027-03-31", text: "The park is closed for maintenance and is set to reopen by April 1, 2027, but the date may change.",
    own: /^(universal(['’]?s)?( orlando)? )?volcano bay$/i },
]);

// One lookup for all three: this file ships in the home page's first load, which has
// about 1 KB to spare (scripts/check-bundle.mjs).
const noticeFor = (todayIso, matches) => {
  const day = String(todayIso || "").slice(0, 10);
  return PARK_NOTICES.find((n) => day >= n.from && day <= n.until && matches(n))?.text || null;
};

/** The line for a place standing inside `parkKey` while its closure runs, or null. */
export const noticeInsidePark = (parkKey, todayIso) => noticeFor(todayIso, (n) => n.park === parkKey);

/** The line for the park's OWN card while its closure runs, or null. An event is never a park. */
export const noticeForParkItself = (place, todayIso) =>
  place && !place._event ? noticeFor(todayIso, (n) => n.own?.test(String(place.name || place.title).trim())) : null;

/** The ticket pick a card may SELL today: placePartnerPick(), or null while that park is shut. */
export const sellablePartnerPick = (place, catalog, todayIso) =>
  noticeForParkItself(place, todayIso || siteTodayStr()) ? null : placePartnerPick(place, catalog);
