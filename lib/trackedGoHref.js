// lib/trackedGoHref.js — the one test for "is this one of Wayfind's own tracked
// partner routes" (owner 2026-12-16). Tiny and dependency free so client
// components can import it without pulling the partner registries into the
// browser bundle. lib/plannerBookActions.js re-exports it.

/** Wayfind's own tracked partner routes. Nothing else may be an AI-made book button. */
export const TRACKED_GO_RX = /^\/api\/(?:commerce|viator|ticketmaster|hotels|stubhub)\/go\?[^\s"'<>]*$/;

/** True for an href an AI-made plan may hand to the page. */
export function isTrackedGoHref(href) {
  return typeof href === "string" && TRACKED_GO_RX.test(href);
}
