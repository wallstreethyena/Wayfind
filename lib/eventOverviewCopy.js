import { withEventVisitAnswer } from "./eventVisitAnswers.js";

// One job per section: identify the event, add specifics, then explain its fit.
// Never generate or invent details during render.
const STOP = new Set(("a an the and or at in on of for to from with is are its it they that this as be has have who which what you your can will where during all more also good pick great family families friendly festive atmosphere enjoy exploring while offer making accessible entry admission free local event weekend only come go going want looking experience").split(" "));

function terms(value) {
  const normalized = value.normalize("NFKD").replace(/\p{M}/gu, "").toLowerCase();
  return new Set((normalized.match(/[\p{L}\p{N}]+/gu) || []).map((w) =>
    w.endsWith("ies") && w.length > 5 ? w.slice(0, -3) + "y"
      : w.endsWith("s") && !w.endsWith("ss") && w.length > 4 ? w.slice(0, -1) : w
  ).filter((w) => !STOP.has(w)));
}

const clean = (value) => typeof value === "string" ? value.trim() : "";
const normalizedLine = (s) => s.toLowerCase().replace(/[\p{P}\p{Z}]/gu, "");
const difference = (terms, baseline) => [...terms].filter((word) => !baseline.has(word));

export function usesVerifiedEventFactsOnly(event) {
  return event?.slug === "water-street-holiday-promenade-2026";
}

export function withVerifiedEventFacts(event) {
  if (!usesVerifiedEventFactsOnly(event)) return withEventVisitAnswer(event);
  // The date, hours, address, price and organizer link already have their own fields.
  return { ...event, card_hook: null, editorial_summary: null, why_go: null, schedule_note: null };
}

function nearRepeat(candidate, prior) {
  if (normalizedLine(candidate) === normalizedLine(prior)) return true;
  const a = terms(candidate);
  const b = terms(prior);
  const newTerms = difference(a, b);
  const common = a.size - newTerms.length;
  // Preserve a new number or a substantially distinct fact. Favor omission of
  // wrapper text only when the same content terms already carry the meaning.
  return common >= 3 && common / Math.min(a.size, b.size) >= 0.72
    && newTerms.length <= 1 && !newTerms.some((word) => /\d/.test(word));
}

// Edition-specific reporting; facts from the organizer's 2026 visitor guide.
// https://www.localshops1.com/blog/shopapalooza-festival-2026-what-to-expect
// https://www.shopapaloozafestival.com/getting-here.html
const EDITION_OVERVIEWS = {
  "shopapalooza-festival-2026": {
    hook: "An outdoor holiday market with more than 350 vendors at Vinoy Park.",
    summary: "Shop for gifts, watch live painting or catch a band, and stop for food from local vendors.",
    reason: "Taking kids? Start at the free Sensory Studio kids zone at the south end of the park. Driving? Bayshore Drive is closed in front of Vinoy Park. Park at the paid SouthCore Garage for a free trolley about every 15 minutes until 6 p.m.",
  },
};

export function eventOverviewCopy(event, cachedReason) {
  const override = Object.hasOwn(EDITION_OVERVIEWS, event?.slug) ? EDITION_OVERVIEWS[event.slug] : null;
  if (override) return { ...override, aiReason: false };
  const hook = clean(event?.card_hook);
  const summary = clean(event?.editorial_summary);
  const shownSummary = summary && !nearRepeat(summary, hook) ? summary : "";
  const editorialReason = clean(event?.why_go);
  const reason = editorialReason || clean(cachedReason);
  const prior = [hook, shownSummary].filter(Boolean);
  const context = terms([...prior, clean(event?.event_name), clean(event?.venue), clean(event?.city), clean(event?.audience)].join(" "));
  const newTerms = difference(terms(reason), context);
  const shownReason = reason && !prior.some((line) => nearRepeat(reason, line))
    && (editorialReason || newTerms.length >= 2) ? reason : "";
  return { hook, summary: shownSummary, reason: shownReason, aiReason: Boolean(shownReason && !editorialReason) };
}

// Provider event pages receive a fallback, then a cached or enriched story.
// Keep organizer notes intact and apply the same repeat check on both renders.
export function providerEventStoryCopy(story, organizerNotes) {
  const notes = clean(organizerNotes);
  const prior = notes ? [notes, ...(notes.match(/[^.!?]+[.!?]+|[^.!?]+$/g) || []).map(clean)] : [];
  const visible = {};
  for (const key of ["whyGo", "bestFor", "expect"]) {
    const line = clean(story?.[key]);
    if (!line || prior.some((previous) => {
      if (!nearRepeat(line, previous)) return false;
      // An opposite or new logistical qualifier is not a rephrasing.
      const qualifiers = (text) => new Set(text.toLowerCase().match(/\b(?:no|not|only|free|paid|cash|accessible|sold out|cancelled|canceled|postponed|before|after|north|south|east|west)\b/g) || []);
      const a = qualifiers(line);
      const b = qualifiers(previous);
      return a.size === b.size && [...a].every((word) => b.has(word));
    })) continue;
    visible[key] = line;
    prior.push(line);
  }
  return visible;
}
