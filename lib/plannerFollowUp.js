// lib/plannerFollowUp.js: a short follow up refines the ask it follows (reported 2027-01-01 on PR #3981: an indoor family
// activity ask in Orlando, then "Only free options", answered "Got it. Want food, something fun, tickets, or a full plan?").
//
// Root cause this file removes: every message was read alone. "Only free options" names no kind of place, so the readers
// called it talk, and only the model could look back at the thread. With the model down or over its cap the ask, the town
// and the children were all forgotten. Here a message made ONLY of refinements (price, setting, distance, company, time,
// town, "more") is joined to the ask it refines. Anything else is not a follow up and keeps its own path:
//   a new subject ("what about sushi") is a new ask, and a word nobody knows is left for the model to read.
// PURE: no network, no clock.
import { CRAVINGS, askedCraving, askedSubject, normalizeAskText, readAsk, splitRefused } from "./plannerAsk.js";
import { experienceFacetsForQuery } from "./experienceCatalog.js";
import { isCorrection } from "./plannerConversation.js";
import { parsePlannerCity, withoutTownNames } from "./plannerParse.js";
import { asksForMore } from "./plannerRecommend.js";
import { readSiteAsk } from "./siteFinds.js";
import { unreadWords } from "./plannerUnderstand.js";

// "gluten free" is a diet and "are you free Saturday" is a calendar: neither is a price.
const FREE = /(?<!\b(?:gluten|dairy|sugar|nut|peanut|lactose|soy|egg|meat|smoke|alcohol|cruelty|hands|crowd|toll|allergen)[\s-])\bfree\b(?!\s+(?:range|time|parking|refills?|wi-?fi))/i;
const CALENDAR_FREE = /\b(?:i|we|you|they|he|she)(?:\s+(?:am|are|is|were|will\s+be)|['’]?(?:m|re|ll\s+be))\s+(?:\w+\s+)?free\b|\b(?:are|is|am)\s+(?:you|we|they|i)\s+free\b/i;
const CHEAPER = /\b(?:cheap(?:er|est)?|inexpensive|affordable|budget|less\s+(?:expensive|pricey)|(?:too|so)\s+(?:expensive|pricey)|low(?:er)?[\s-](?:cost|price[ds]?))\b/i;
const NO_COST = /\b(?:no\s+(?:admission|entry|cover)(?:\s+(?:fee|charge))?|without\s+(?:paying|admission)|zero\s+cost|that\s+(?:don'?t|dont)\s+cost\s+(?:anything|money))\b/i;

// One row per kind of refinement. `say` is the plain words the readers downstream already know, and `drop` is what a newer
// choice of the same kind replaces in the earlier ask, so "outdoor instead" never leaves "indoor" behind.
const PRICE_DROP = /\b(?:free\s+(?=things|activit|family|kids|indoor|outdoor|events?|places|fun)|free\b|cheap(?:er|est)?|inexpensive|affordable|budget)/gi;
const SETTING_DROP = /\b(?:indoors?|inside|outdoors?|outside|open\s+air)\b/gi;
const DISTANCE_DROP = /\b(?:near(?:est|by)?\s*(?:me|here|us)?|close(?:r|st)?(?:\s+(?:by|to\s+(?:me|us|here)))?)\b/gi;
const REFINEMENTS = [
  { key: "price", test: (t) => (FREE.test(t) && !CALENDAR_FREE.test(t)) || NO_COST.test(t), strip: [new RegExp(FREE.source, "gi"), new RegExp(NO_COST.source, "gi")], say: "free things", drop: PRICE_DROP, id: "free" },
  { key: "price", test: (t) => CHEAPER.test(t), strip: [new RegExp(CHEAPER.source, "gi")], say: "cheap", drop: PRICE_DROP, id: "cheaper" },
  { key: "setting", test: (t) => /\b(?:indoors?|inside)\b/i.test(t), strip: [/\b(?:indoors?|inside)\b/gi], say: "indoors", drop: SETTING_DROP, id: "indoor" },
  { key: "setting", test: (t) => /\b(?:outdoors?|outside|open\s+air)\b/i.test(t), strip: [/\b(?:outdoors?|outside|open\s+air)\b/gi], say: "outdoors", drop: SETTING_DROP, id: "outdoor" },
  { key: "distance", test: (t) => /\b(?:closer|closest|nearer|nearest|(?:too|so)\s+far|not\s+(?:so|as|that)\s+far|nearby|near\s+(?:me|here|us)|close\s+by)\b/i.test(t),
    strip: [/\b(?:closer|closest|nearer|nearest|(?:too|so)\s+far|not\s+(?:so|as|that)\s+far|nearby|near\s+(?:me|here|us)|close\s+by)\b/gi], say: "closest", drop: DISTANCE_DROP, id: "closer" },
  { key: "company", test: (t) => experienceFacetsForQuery(t).includes("family"), strip: [/\b(?:kids?|child(?:ren)?|toddlers?|famil(?:y|ies))(?:[\s-]friendly)?\b/gi], say: "family friendly", drop: /\b(?:for\s+)?adults?(?:\s+only)?\b/gi, id: "family" },
  { key: "dog", test: (t) => experienceFacetsForQuery(t).includes("dog"), strip: [/\b(?:dogs?|pets?)(?:[\s-]friendly)?\b/gi, /\bbring\b/gi], say: "dog friendly", drop: null, id: "dog" },
  { key: "hours", test: (t) => /\b(?:open\s+(?:now|late|tonight)|still\s+open)\b/i.test(t), strip: [/\b(?:open\s+(?:now|late|tonight)|still\s+open)\b/gi], say: (t) => (/late/i.test(t) ? "open late" : /tonight/i.test(t) ? "open tonight" : "open now"), drop: /\b(?:open\s+(?:now|late|tonight)|still\s+open)\b/gi, id: "open" },
  { key: "more", test: (t) => asksForMore(t) || /^(?:(?:any|show|me|some|a\s+few)\s+)*(?:more|others?)(?:\s+please)?[.?!]*$/i.test(t.trim()), strip: [/\b(?:more|others?|else|different)\b/gi], say: "show me more", drop: null, id: "more" },
];
// Words a follow up is glued together with. They ask for nothing by themselves.
const FILLER = /\b(?:ones?|instead|rather|prefer(?:ably)?|though|actually|please|got|have|friendly|places?|spots?|options?)\b/gi;
const MAX_WORDS = 12;

/** The refinements in a message made only of refinements, or null when it says anything more. PURE. */
export function refinementsOf(text) {
  const t = normalizeAskText(text).trim();
  if (!t || t.split(/\s+/).length > MAX_WORDS || splitRefused(t).refused.length) return null;
  if (readAsk(t).kind === "plan" || askedCraving(t)) return null;
  const found = REFINEMENTS.filter((r) => r.test(t));
  const town = parsePlannerCity(t);
  if (!found.length && !town) return null;
  let rest = town ? withoutTownNames(t) : t;
  for (const r of found) for (const rx of r.strip) rest = rest.replace(rx, " ");
  rest = rest.replace(FILLER, " ");
  // Its own subject ("free museums", "sushi in Tampa") makes it a new ask. "Free things to do" alone is one too.
  if (askedSubject(rest)) return null;
  if (unreadWords(rest).length) return null;
  // A town with nothing else is a follow up only when it is put as one ("what about Tampa?"); alone it may be a location.
  if (!found.length && !/^(?:what|how)\s+about\b|^(?:and\s+)?in\b|\binstead\b/i.test(t)) return null;
  return { found, town: town ? town.neighborhood || town.name : null, text: t };
}

/** An earlier message that asked for places in words the readers know. PURE. */
function placesAsk(text) {
  const t = normalizeAskText(text);
  const facets = experienceFacetsForQuery(t);
  if (readAsk(t, { catalogIntent: facets.length > 0 }).kind !== "picks") return false;
  // A dish nobody here knows ("goulash restaurant") reads like a name too. It stays an ask, and its word is handed on.
  if (unreadWords(t).length) return true;
  if (readSiteAsk(t)?.named) return false;
  return Boolean(askedSubject(t) || askedCraving(t) || facets.length);
}

const tidy = (text) => text.replace(/\s+([,.?!])/g, "$1").replace(/(?:\b(?:in|near|around|at)\s*)+(?=[,.?!]|$)/gi, "").replace(/\s{2,}/g, " ").replace(/^[\s,]+|[\s,]+$/g, "");

function join(base, refinement) {
  let text = base;
  for (const r of refinement.found) if (r.drop) text = text.replace(r.drop, " ");
  if (refinement.town) text = withoutTownNames(text) || text;
  // A count, "only" and "more" of an earlier step never pile up.
  text = tidy(text.replace(/,?\s*show me more\b/gi, " "));
  const said = refinement.found.map((r) => (typeof r.say === "function" ? r.say(refinement.text) : r.say));
  return tidy([text, ...said, refinement.town ? `in ${refinement.town}` : null].filter(Boolean).join(", "));
}

/**
 * The full ask a short follow up stands for, or null when it is not one. PURE.
 * `history` is the thread before this message. The last ask for places is the base, with the refinements said since.
 * A plan, a named place, a table or a message with words nobody here knows ends that ask: what comes after it is not
 * joined to something older, because that would be a guess.
 */
export function readFollowUp(message, history = []) {
  const now = refinementsOf(message);
  if (!now) return null;
  let ask = null;
  for (const turn of history) {
    if (turn.role !== "user") continue;
    const step = ask && refinementsOf(turn.text);
    if (step) { ask = join(ask, step); continue; }
    if (placesAsk(turn.text)) { ask = tidy(normalizeAskText(turn.text)); continue; }
    // A correction or a thank you leaves the ask standing. Anything else of substance moved on from it.
    if (isCorrection(turn.text) || !unreadWords(turn.text).length && readAsk(turn.text).kind === "other") continue;
    ask = null;
  }
  if (!ask) return null;
  return { text: join(ask, now), refined: now.found.map((r) => r.id), town: now.town, unread: unreadWords(ask) };
}
