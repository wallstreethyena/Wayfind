// lib/eventPageFlow.js: THE READING ORDER OF EVERY EVENT PAGE.
//
// Owner, 2026-12-23: "I think we're asking them to do things too soon ...
// change the standard for the flow of that page so that we're adding as much
// value as you can possibly provide." The page used to put Group Vote, Get
// alerts and the weekly email above the map and every nearby pick.
//
// GIVE first, ASK last:
//   1. the event: photos, title, tickets, facts, why go
//   2. planning tips
//   3. more to do near here, with tickets
//   4. the map: places nearby, stays
//   5. the FAQ
//   6. <EventNextSteps>: every ask, and nothing but asks
// The small Save / calendar / Share buttons under the facts stay where they
// are: they are tools for a reader who already decided, not a pitch.
//
// Applies to /florida-events/[slug], /events/[city]/[slug] and any future
// event template. Locked by scripts/test-event-page-flow.mjs.
export const EVENT_PAGE_ASKS = Object.freeze(["PlanWithFriends", "EventAlertSignup", "NewsletterSignup"]);
export const EVENT_PAGE_GIVES = Object.freeze(["EventDetailShell", "EventNearbyPicks", "EventWhere", "EventFaq"]);
