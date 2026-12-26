import { ruledOutCity, enumerateDateSpan, parsePlannerCity, parsePlannerDates, parsePlannerPreferences, parsePlannerRequest } from "./plannerParse.js";
import { sanitizeHeldConstraints, splitRefused } from "./plannerAsk.js";
import { utcCalendarDateKey } from "./siteTime.js";
import { resolveReserveDate } from "./guestReserveIntent.js";

const INTERESTS = new Set(["christmas", "lights", "food", "breakfast", "brunch", "dinner", "bars", "indoors", "beach", "outdoors", "shows", "markets", "theme_parks"]);
const AVOID = new Set(["theme_parks", "crowds", "cross_city_driving"]);
const WORD_COUNTS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10 };
const COUNT = "(\\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten)";
const GROUP = new RegExp(`\\b(?:(?:party|group|family)\\s+of\\s+${COUNT}|${COUNT}\\s+(?:people|of us)|(?:there (?:are|will be)|we(?:['’]re| are)|it(?:['’]s| is))\\s+${COUNT}(?=\\s*(?:[.!?]|now\\b|total\\b|$)))\\b`, "i");
const KIDS = new RegExp(`\\b${COUNT}\\s+(?:kids?|children)\\b`, "i");
const ADULTS = new RegExp(`\\b${COUNT}\\s+adults?\\b`, "i");
const NAMED_DAY = /\b(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/i;
const DATE_CORRECTION = /^(?:actually|instead|let'?s do|make it|(?:move|change|switch) (?:it|the plan) to|can we do)[, ]+/i;
const DATE_VALUE = /^(?:(?:and|what about|how about) )?(?:on )?(?:today|tonight|tomorrow|(?:(?:this|next) )?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday|weekend)|\d{4}-\d{2}-\d{2})(?:\s+instead)?[.!? ]*$/i;
const MONTH_DATE = /^(?:on )?(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\.? \d{1,2}(?:st|nd|rd|th)?(?:,? 20\d{2})?(?: instead)?[.!? ]*$/i;
const SOCIAL = /\b(?:tell me (?:a|another)(?: christmas)? joke|make me laugh|another joke|one more joke)\b/i;

const oneOf = (value, strings) => strings.includes(value) ? value : null;
const boundedInt = (value, min, max) => Number.isInteger(value) && value >= min && value <= max ? value : null;
const enumList = (list, known) => Array.isArray(list) ? [...new Set(list.slice(0, 30).filter((value) => known.has(value)))] : [];
const countValue = (value) => boundedInt(WORD_COUNTS[value?.toLowerCase()] ?? Number(value), 1, 30);
const amount = (value) => typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 10_000 ? value : null;

function isoDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return null;
  const date = new Date(value + "T00:00:00Z");
  return Number.isFinite(date.getTime()) && utcCalendarDateKey(date) === value ? value : null;
}

function cityName(value) {
  if (typeof value !== "string" || value.length > 80) return null;
  return parsePlannerCity(value)?.name || null;
}

export function isPlannerOutingDateReply(message) {
  const text = String(message || "").trim().replace(DATE_CORRECTION, "");
  return DATE_VALUE.test(text) || MONTH_DATE.test(text);
}

export function isPlannerOutingDateCorrection(message) {
  const text = String(message || "").trim();
  return isPlannerOutingDateReply(text) && (DATE_CORRECTION.test(text) || /\binstead[.!? ]*$/i.test(text));
}

// This value carries only canonical planning facts. The transcript, identifiers,
// coordinates, contact details and arbitrary client keys never enter the outing.
export function sanitizePlannerOuting(input, today = null) {
  if (!input || typeof input !== "object" || Array.isArray(input)) return null;
  const city = cityName(input.city);
  const firstDate = isoDate(input.startDate);
  const lastDate = isoDate(input.endDate) || firstDate;
  const days = firstDate && firstDate <= lastDate && (!today || lastDate >= today)
    ? enumerateDateSpan(firstDate, lastDate).filter((day) => !today || day >= today)
    : [];
  const startDate = days[0] || null;
  const endDate = days.at(-1) || null;
  const dayCount = days.length || (!firstDate ? boundedInt(input.dayCount, 1, 10) : null);
  const dayPart = days.length === 1 && (!today || startDate === today) ? oneOf(input.dayPart, ["today", "tonight"]) : null;
  const budgetPerPerson = amount(input.budgetPerPerson);
  const prefs = input.preferences || {};
  const preferences = {
    adults: boundedInt(prefs.adults, 0, 30),
    kids: boundedInt(prefs.kids, 0, 30),
    partyType: oneOf(prefs.partyType, ["couple", "solo", "family", "adults"]),
    interests: enumList(prefs.interests, INTERESTS),
    budget: oneOf(prefs.budget, ["free", "cheap", "splurge"]),
    minimizeDriving: prefs.minimizeDriving === true,
    pace: oneOf(prefs.pace, ["relaxed", "balanced", "packed"]),
    avoid: enumList(prefs.avoid, AVOID),
  };
  const partySize = boundedInt(input.partySize, 1, 30);
  // The chat's allergies and ruled out kinds ride along, so they outlast the 12 messages the chat sends.
  const held = sanitizeHeldConstraints(input.held);
  const hasHeld = held.allergies.length > 0 || held.refused.length > 0;
  if (!city && !dayCount && partySize === null && budgetPerPerson === null && !hasHeld
    && !Object.values(preferences).some((value) => Array.isArray(value) ? value.length : value != null && value !== false)) return null;
  return { city, startDate, endDate, dayCount, dayPart, partySize, budgetPerPerson, preferences, ...(hasHeld ? { held } : {}) };
}

/** The outing without the chat's held list (null when nothing else is left), for code that reads the trip. PURE. */
export function outingWithoutHeld(outing) {
  if (!outing || typeof outing !== "object") return null;
  const { held: _held, ...rest } = outing;
  return sanitizePlannerOuting(rest);
}

/** The outing carrying the chat's held list; an empty list leaves nothing behind. PURE. */
export function withHeldConstraints(outing, held) {
  const base = outingWithoutHeld(outing);
  const clean = sanitizeHeldConstraints(held);
  if (!clean.allergies.length && !clean.refused.length) return base;
  return sanitizePlannerOuting({ ...(base || {}), held: clean });
}

function requestedDates(message, today, city) {
  const bareWeekend = isPlannerOutingDateReply(message) && /\bweekend\b/i.test(message) && !/\b(?:this|next) weekend\b/i.test(message);
  const requested = parsePlannerDates(bareWeekend ? "this weekend" : message, today);
  if (requested.startDate) return requested;
  const iso = isoDate(message.match(/\b\d{4}-\d{2}-\d{2}\b/)?.[0]);
  if (iso) return { startDate: iso, endDate: iso, dayCount: 1 };
  if (!requested.dayCount && !NAMED_DAY.test(message)) return null;
  const parsed = parsePlannerRequest(message, { todayYmd: today, contextCity: city || "Tampa" });
  if (requested.dayCount) return city ? parsed.dates : requested;
  return parsed.dates.dayCount === 1 && parsed.dates.startDate ? parsed.dates : null;
}

function applyTurn(previous, message, { today, contextCity, keepDates, keepCity, confirmedBudget }) {
  if (SOCIAL.test(message)) return previous;
  const statedCity = parsePlannerCity(message)?.name;
  // "I'm not in Parrish" drops a remembered Parrish; only another signal can name the city after that.
  const ruled = ruledOutCity(message);
  const held = previous?.city && previous.city !== ruled ? previous.city : null;
  const context = cityName(contextCity);
  const city = (keepCity && held) || statedCity || held || (context !== ruled ? context : null);
  const dates = keepDates ? null : requestedDates(message, today, city);
  const next = parsePlannerPreferences(message);
  const prior = previous?.preferences || {};
  const explicitAdults = countValue(message.match(ADULTS)?.[1]) ?? next.adults ?? (/\bno adults\b/i.test(message) ? 0 : null);
  const explicitKids = countValue(message.match(KIDS)?.[1]) ?? (/\b(?:no kids|no children|adults only|just me|solo|two of us)\b/i.test(message) ? 0 : null);
  const group = message.match(GROUP);
  const groupCount = countValue(group?.[1] || group?.[2] || group?.[3]);
  const adults = explicitAdults ?? (groupCount === null ? prior.adults : null);
  const kids = explicitKids ?? (groupCount === null ? prior.kids : null);
  const partyChanged = explicitAdults !== null || explicitKids !== null;
  const countComplete = adults != null && (kids != null || next.partyType !== "family");
  const members = countComplete ? adults + (kids || 0) : null;
  const partySize = groupCount ?? (partyChanged ? members : previous?.partySize);

  const noBudget = /\b(?:no (?:budget|price) limit|(?:budget|price) (?:doesn'?t matter|isn'?t a concern)|ignore (?:the|our|my) budget)\b/i.test(message);
  const perPerson = /\b(?:total|combined|for everyone|for the (?:group|table|party))\b/i.test(message) ? null
    : message.match(/(?:^|[^\d])\$\s*(\d{1,5}(?:\.\d{1,2})?)\s*(?:per (?:person|head|adult)|each|a person|pp)\b/i);
  const rangedBudget = /\d\s*(?:to|[–—-])\s*\$?\s*\d{1,5}(?:\.\d{1,2})?\s*(?:per (?:person|head|adult)|each|a person|pp)\b/i.test(message);
  const budgetPerPerson = noBudget ? null : amount(confirmedBudget)
    ?? amount(perPerson && !rangedBudget ? Number(perPerson[1]) : null) ?? previous?.budgetPerPerson;
  const avoid = [...new Set([...(prior.avoid || []), ...next.avoid])];
  const rejectIndoors = /\b(?:no longer|not|skip) (?:want (?:to be )?)?indoors?\b/i.test(message);
  const rejectOutdoors = /\b(?:no longer|not|skip) (?:want (?:to be )?)?outdoors?\b/i.test(message);
  const explicitIndoors = !rejectIndoors && /\b(?:indoors?|inside)\b/i.test(message);
  const explicitOutdoors = !rejectOutdoors && /\boutdoors?\b/i.test(message);
  // "Not the beach" takes a remembered beach off the list too.
  const refused = new Set(splitRefused(message).refused.flatMap((kind) => kind.key === "food" ? ["food", "breakfast", "brunch", "dinner"] : [kind.key]));
  const interests = [...new Set([...(prior.interests || []), ...next.interests])].filter((interest) => !avoid.includes(interest) && !refused.has(interest)
    && !(interest === "indoors" && (rejectIndoors || explicitOutdoors && !explicitIndoors))
    && !(interest === "outdoors" && (rejectOutdoors || explicitIndoors && !explicitOutdoors)));
  const relativeDay = message.match(/\b(?:tonight|today)\b/i)?.[0]?.toLowerCase();
  const needsDayCountDate = !dates && city && previous?.dayCount && !previous.startDate;
  const mappedDates = needsDayCountDate ? requestedDates(`${previous.dayCount} days`, today, city) : dates;
  return sanitizePlannerOuting({
    city,
    startDate: mappedDates ? mappedDates.startDate : previous?.startDate,
    endDate: mappedDates ? mappedDates.endDate : previous?.endDate,
    dayCount: mappedDates ? mappedDates.dayCount : previous?.dayCount,
    dayPart: mappedDates ? relativeDay : previous?.dayPart,
    partySize,
    budgetPerPerson,
    preferences: {
      adults,
      kids,
      partyType: next.partyType || (groupCount === null ? prior.partyType : null),
      interests,
      budget: noBudget ? null : next.budget || prior.budget,
      minimizeDriving: prior.minimizeDriving || next.minimizeDriving,
      pace: next.pace === "balanced" && !/\bbalanced\b/i.test(message) ? prior.pace : next.pace,
      avoid,
    },
  }, today);
}

const FRESH_PLAN = /\b(?:plan|make|build|create)\s+(?:me\s+|us\s+)?(?:(?:my|our|an?|the|another)\s+)?(?:(?:new|whole|full|perfect|fun|easy|day)\s+)*(?:day|trip|weekend|night|evening|date|itinerary|visit|vacation|(?:mon|tues|wednes|thurs|fri|satur|sun)day)\b/i;

/**
 * True when the visitor asks for another plan while one is open: a different town, or a day the open plan does not
 * hold. PURE. Live 2026-12-25: "plan my day on sunday in Venice" was read as an edit of a Saturday Sarasota draft.
 */
export function startsFreshPlan(message, draft, today) {
  const text = String(message || "");
  if (!draft || !FRESH_PLAN.test(text) || /\b(?:add|swap|replace|remove|to (?:my|the) (?:plan|itinerary))\b/i.test(text)) return false;
  const city = parsePlannerCity(text)?.name;
  const draftCity = cityName(draft.city);
  if (city && draftCity && city !== draftCity) return true;
  const day = requestedDates(text, today, city || draftCity)?.startDate;
  return Boolean(day && draft.startDate && (day < draft.startDate || day > (draft.endDate || draft.startDate)));
}

/** The outing for a plain ask made while a plan is open: the day in this message wins, the plan keeps its own. PURE. */
export function outingForAsk(outing, message, today) {
  const dates = requestedDates(message, today, outing?.city);
  if (!dates?.startDate) return outing;
  const dayPart = dates.startDate === today ? message.match(/\b(?:tonight|today)\b/i)?.[0]?.toLowerCase() || null : null;
  return { ...outing, startDate: dates.startDate, endDate: dates.endDate, dayCount: dates.dayCount, dayPart };
}

export function updatePlannerOuting(input, message, { today, contextCity = null, history = [], keepDates = false, keepCity = false, confirmedBudget = null } = {}) {
  let outing = sanitizePlannerOuting(input, today);
  if (!outing) {
    for (const turn of history.slice(-8)) {
      if (typeof turn !== "string" || !turn.trim()) continue;
      outing = applyTurn(outing, turn.slice(0, 600), {
        today,
        contextCity,
        keepDates: /\b(?:weather|forecast|rain(?:y|ing)?|temperature)\b/i.test(turn),
      });
    }
  }
  return applyTurn(outing, message, { today, contextCity, keepDates, keepCity, confirmedBudget });
}

export function applyPlannerOuting(parsed, outing) {
  if (!outing) return parsed;
  const { preferences } = outing;
  const dates = !parsed.edit && outing.startDate ? {
    ...parsed.dates,
    startDate: outing.startDate,
    endDate: outing.endDate,
    days: enumerateDateSpan(outing.startDate, outing.endDate),
    dayCount: outing.dayCount,
  } : parsed.dates;
  return {
    ...parsed,
    dates,
    clarificationQuestion: parsed.destination && dates.startDate ? null : parsed.clarificationQuestion,
    preferences: {
      ...parsed.preferences,
      adults: preferences.adults,
      kids: preferences.kids ?? 0,
      partyType: preferences.partyType,
      interests: preferences.interests,
      budget: preferences.budget,
      minimizeDriving: preferences.minimizeDriving,
      pace: preferences.pace || parsed.preferences.pace,
      avoid: preferences.avoid,
      partySize: outing.partySize,
      budgetPerPerson: outing.budgetPerPerson,
    },
  };
}

export function outingReservationPrefill(outing, details, message, today) {
  const dateInMessage = /\b(?:today|tonight|tomorrow|weekend|\d{4}-\d{2}-\d{2})\b/i.test(message)
    || NAMED_DAY.test(message) || Boolean(parsePlannerDates(message, today).startDate);
  const partyInMessage = GROUP.test(message) || ADULTS.test(message) || KIDS.test(message)
    || /\b(?:party of|for (?:\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve))\b/i.test(message);
  const singleDate = !dateInMessage && outing?.startDate === outing?.endDate ? outing?.startDate : null;
  return {
    date: details?.date || (singleDate ? resolveReserveDate(singleDate, today) : null),
    partySize: details?.partySize || (!partyInMessage ? boundedInt(outing?.partySize, 1, 12) : null),
  };
}

export function withOutingReservationPrefill(message, details, outing, today) {
  const prefill = outingReservationPrefill(outing, details, message, today);
  const date = !details?.date && prefill.date ? ` on ${prefill.date}` : "";
  const party = !details?.partySize && prefill.partySize ? ` for ${prefill.partySize}` : "";
  return message + date + party;
}
