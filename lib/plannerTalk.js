// lib/plannerTalk.js: is this message a conversation, or a request for a plan?
//
// Live on gowayfind.com 2026-12-06: a visitor in Parrish typed "What can you do?" and the host answered with a
// Parrish dinner itinerary. The planner route sent every message that was not a table, a pick or the weather to
// the trip builder, and the builder only stopped to ask when it did not know the city. Since 2026-11-28 the site
// always knows the city, so nothing stopped it. Owner rule (2026-11-28): "an itinerary only when asked".
//
// PURE, no network. A turn is talk when the message asks for no plan and names no city and no time.
import { isPlannerIntent, parsePlannerCity, parsePlannerDates } from "./plannerParse.js";
import { readAsk, asksToEditPlan, normalizeAskText } from "./plannerAsk.js";
import { TRIP_WORDS } from "./santaIntent.js";

/** The visitor's own words ask for a plan, a trip or an itinerary. */
export function wantsPlan(text, { hasActiveTrip = false } = {}) {
  const t = String(text || "").trim();
  if (!t) return false;
  return TRIP_WORDS.test(t) || readAsk(normalizeAskText(t)).kind === "plan" || isPlannerIntent(t, { hasActiveTrip });
}

/**
 * @param {{ message: string, today: string, hasDraft?: boolean,
 *   hasActiveTrip?: boolean, edit?: unknown, routedKind?: string, askKind?: string, dateOnlyReply?: boolean }} turn
 * @returns {boolean} true when the host should answer in conversation and build nothing
 */
export function isTalkTurn({ message, today, hasDraft = false, hasActiveTrip = false, edit = null, routedKind = "none", askKind = "other", dateOnlyReply = false }) {
  const text = String(message || "").trim();
  if (!text) return false;
  if (hasDraft || edit) return false;
  if (routedKind !== "none" || askKind !== "other") return false;
  if (wantsPlan(text, { hasActiveTrip })) return false;
  if (hasActiveTrip && asksToEditPlan(text)) return false;

  // A city or a time is planning input ("Tampa", "tonight", "Dec 12 to 14", "What can we do tonight in Parrish?"):
  // those keep going to the builder exactly as before. Talk is a message with neither.
  if (dateOnlyReply || parsePlannerCity(text)) return false;
  if (/\b(?:tonight|today|tomorrow|this\s+(?:morning|afternoon|evening|weekend|week)|right\s+now)\b/i.test(text)) return false;
  const dates = parsePlannerDates(text, today);
  if (dates.explicit || dates.dayCount || (dates.days && dates.days.length)) return false;
  return true;
}
