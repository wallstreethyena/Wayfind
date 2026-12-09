// Pure group pick. Loved = 2, Meh = 1, Not for me = 0.
// Not for me is a soft veto: it adds nothing and it does not remove the place.
// The highest total wins. A tie keeps the earlier place in the ballot array.
// This module does not read a Wayfind rating, a rank, or a display number.
// The shared pick is computed. It is not stored as its own table.

import { bookingTargets, BOOKABLE_KINDS } from "./bookingResolve.js";

export const REACTION_VALUES = Object.freeze({ loved: 2, meh: 1, not_for_me: 0 });

export const GROUP_CONVERGE_COPY = Object.freeze({
  loved: "Loved it",
  meh: "Meh",
  notForMe: "Not for me",
  book: "Book for the group",
  picked: "The group picked",
  waitingGroup: "Waiting on your group",
  send: "Send my reactions",
  update: "Update my reactions",
  needReactions: "Tap a reaction on every spot first",
  needDay: "Tap at least one day first",
  days: "Tap every day that works",
  sharedSpot: "A shared spot",
  closed: "Voting has closed",
  returnLink: "Return to this link for the group pick.",
  yourName: "Your first name",
  nameFirst: "Enter your first name first",
});

const OWN = Object.prototype.hasOwnProperty;

export function isReaction(value) {
  return typeof value === "string" && OWN.call(REACTION_VALUES, value);
}

export function waitingOnText(remaining) {
  const n = Number(remaining);
  if (!Number.isInteger(n) || n <= 0) return "";
  return `Waiting on ${n} more`;
}

function deadlineReached(plan, now) {
  const nowMs = Date.parse(now);
  const deadlineMs = Date.parse(plan && plan.deadline);
  return Number.isFinite(nowMs) && Number.isFinite(deadlineMs) && nowMs >= deadlineMs;
}

function completeReactions(places, response) {
  if (!response || response.declined === true || !response.reactions || typeof response.reactions !== "object" || Array.isArray(response.reactions)) return false;
  if (!places.length) return false;
  for (const place of places) {
    if (!isReaction(response.reactions[place.id])) return false;
  }
  return true;
}

// Quorum: every eligible member before the deadline, or a strict majority
// (more than half) once the existing deadline has passed. A declined member
// is out of the count. An incomplete set of reactions is not a vote yet.
export function convergeGroupPlan(plan, options = {}) {
  const places = Array.isArray(plan && plan.places) ? plan.places : [];
  const invitees = Array.isArray(plan && plan.invitees) ? plan.invitees : [];
  const eligible = invitees.filter((slot) => !(slot && slot.response && slot.response.declined === true));
  const complete = eligible.filter((slot) => completeReactions(places, slot && slot.response));
  const needed = eligible.length === 0 ? 0 : (deadlineReached(plan, options.now) ? Math.floor(eligible.length / 2) + 1 : eligible.length);
  const settled = eligible.length > 0 && places.length > 0 && complete.length >= needed;
  let placeId = null;
  let placeName = null;
  if (settled) {
    let bestId = places[0].id;
    let bestWeight = -1;
    for (const place of places) {
      let total = 0;
      for (const slot of complete) total += REACTION_VALUES[slot.response.reactions[place.id]];
      if (total > bestWeight) {
        bestWeight = total;
        bestId = place.id;
      }
    }
    placeId = bestId;
    const winner = places.find((place) => place.id === placeId);
    placeName = winner && typeof winner.name === "string" && winner.name ? winner.name : null;
  }
  const remaining = settled || eligible.length === 0 ? 0 : Math.max(0, needed - complete.length);
  return {
    settled,
    placeId,
    placeName,
    statusText: settled ? "" : (eligible.length === 0 ? GROUP_CONVERGE_COPY.waitingGroup : waitingOnText(remaining)),
    headline: settled ? GROUP_CONVERGE_COPY.picked : "",
  };
}

// The existing respond command still needs one placeId. This picks the
// strongest reaction, earliest place on a tie. It is not the group result.
export function legacyPlaceId(places, reactions) {
  let bestId = null;
  let bestWeight = -1;
  for (const place of places || []) {
    const value = reactions && reactions[place.id];
    if (!isReaction(value)) continue;
    const weight = REACTION_VALUES[value];
    if (weight > bestWeight) {
      bestWeight = weight;
      bestId = place.id;
    }
  }
  return bestId;
}

export function orderedReactions(places, reactions) {
  const out = {};
  for (const place of places || []) {
    const value = reactions && reactions[place.id];
    if (isReaction(value)) out[place.id] = value;
  }
  return out;
}

function partnerForHref(href) {
  if (href.startsWith("/api/viator/")) return "viator";
  if (href.startsWith("/api/hotels/")) return "hotels";
  if (href.startsWith("/api/ticketmaster/")) return "ticketmaster";
  return "";
}

// A book link exists only when bookingTargets returns one of our go routes.
// No partner URL is built here.
export function groupBookOffer(place) {
  try {
    if (!place || place.unavailable || typeof place.name !== "string" || !place.name.trim()) return null;
    const types = Array.isArray(place.types) ? place.types : (Array.isArray(place.googleTypes) ? place.googleTypes : []);
    const detail = { ...place, types };
    delete detail.score;
    delete detail.governed_score;
    delete detail.wfScore;
    const kind = [place.primaryType, place.category].map((value) => String(value || "")).find((value) => BOOKABLE_KINDS.includes(value)) || "";
    const targets = bookingTargets(detail, kind, null, place.city || "", { surface: "group_converge" });
    const href = targets && typeof targets.tu === "string" ? targets.tu : "";
    if (!href.startsWith("/api/")) return null;
    const partner = partnerForHref(href);
    if (!partner) return null;
    return { href, partner };
  } catch (e) {
    return null;
  }
}
