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
  { park: "volcano_bay", from: "2026-10-26", until: "2027-03-31", text: "The park is closed for maintenance. Universal plans to reopen it on or before April 1, 2027, but the date may change.",
    own: /^universal(?:['’]?s)?(?: orlando)? volcano bay$|^volcano bay$/i },
]);

const dayOf = (todayIso) => String(todayIso || "").slice(0, 10);
const running = (n, day) => day >= n.from && day <= n.until;

/** The line for a place standing inside `parkKey` while its closure runs, or null. */
export function noticeInsidePark(parkKey, todayIso) {
  const day = dayOf(todayIso);
  const hit = parkKey && day ? PARK_NOTICES.find((n) => n.park === parkKey && running(n, day)) : null;
  return hit ? hit.text : null;
}

/** The line for the park's OWN card while its closure runs, or null. An event is never a park. */
export function noticeForParkItself(place, todayIso) {
  const day = dayOf(todayIso);
  const name = String((place && (place.name || place.title)) || "").replace(/\s+/g, " ").trim();
  if (!day || !name || place._event) return null;
  const hit = PARK_NOTICES.find((n) => n.own && running(n, day) && n.own.test(name));
  return hit ? hit.text : null;
}

/** The ticket pick a card may SELL today: placePartnerPick(), or null while that park is shut. */
export function sellablePartnerPick(place, catalog, todayIso = siteTodayStr()) {
  return noticeForParkItself(place, todayIso) ? null : placePartnerPick(place, catalog);
}
