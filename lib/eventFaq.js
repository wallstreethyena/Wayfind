// lib/eventFaq.js: the FAQ every event page carries (owner standard,
// 2026-12-04: "make that the standard"). PURE and isomorphic.
//
// THE QUESTIONS are the ones people actually type about an event: Search
// Console queries on /florida-events pages, Google autocomplete and "People
// also ask" for each kind of event (what time does it start, where to watch,
// is it free, where to park, is it worth it, best night to go, is it good for
// kids, how long does it take). Research done 2026-12-04; the wording per kind
// is in QUESTION below.
//
// THE ANSWERS come only from verified data, never invented:
//   1. stored, researched items for one event (wf_event_faqs, lib/eventFaqRead.js),
//      each written from the organizer's or venue's official page and carrying
//      that page as its source;
//   2. the event's own verified fields, the same ones the facts box shows
//      (date and time, place, cost, parking tip, who it is for, entry rules,
//      time needed, crowds, the Wayfind verdict).
// A question whose answer is unknown is left out, never guessed. "Is it worth
// it" gets facts and options (the verdict plus who should skip it), not an
// order. A stored item wins over a generated one on the same topic.
//
// The page renders the list visibly (app/components/EventFaq.js) and emits
// FAQPage structured data built from exactly the same list (faqJsonLd), so the
// markup can never claim an answer the reader cannot see.

export const EVENT_FAQ_MAX = 8;
export const FAQ_TOPICS = Object.freeze([
  "when", "where", "watch_spot", "route", "cost", "tickets", "parking", "kids", "rules",
  "duration", "crowds", "best_time", "worth_it", "rain", "pets", "food", "status", "other",
]);
const TOPIC_SET = new Set(FAQ_TOPICS);

const str = (v) => (typeof v === "string" ? v.trim() : "");
const sentence = (v) => { const s = str(v); return !s ? "" : /[.!?]["')]?$/.test(s) ? s : s + "."; };
// Owner rule: no dashes in public Wayfind copy. A range dash reads "to", any
// other dash becomes a comma. Applied to every generated answer.
export const noDash = (v) => String(v)
  .replace(/(\d|AM|PM|am|pm)\s*[\u2013\u2014-]\s*(?=\$?\d)/g, "$1 to ")
  .replace(/\s*[\u2013\u2014]\s*/g, ", ");

/** What kind of event it is, for the question wording. */
export function eventFaqKind(e) {
  const text = [e?.event_name, e?.name, e?.category, e?.subcategory, ...(Array.isArray(e?.tags) ? e.tags : [])].map(str).join(" ").toLowerCase();
  if (/boat parade|lighted boat|parade of (?:lights|boats)|flotilla/.test(text)) return "boat_parade";
  if (/parade/.test(text)) return "parade";
  if (/tree lighting|lighting ceremony/.test(text)) return "tree_lighting";
  if (/light|lumin|glow|aglow/.test(text)) return "lights";
  if (/market|kringle|village|bazaar|craft fair/.test(text)) return "market";
  if (/nutcracker|concert|symphony|ballet|theat|show|musical|messiah/.test(text)) return "show";
  if (/festival|fest\b|fair\b/.test(text)) return "festival";
  return "event";
}

const QUESTION = {
  when: (n, k, multi) => multi ? `What dates and hours is ${n} open?` : (k === "boat_parade" || k === "parade") ? `What time does ${n} start?` : `When is ${n}?`,
  where: (n, k) => (k === "boat_parade" || k === "parade") ? `Where is ${n}?` : `Where is ${n} held?`,
  cost_free: (n) => `Is ${n} free?`,
  cost_paid: (n, k) => k === "show" ? `How much are tickets for ${n}?` : `How much does ${n} cost?`,
  parking: (n) => `Where do you park for ${n}?`,
  kids: (n) => `Is ${n} good for kids?`,
  rules: (n) => `Are there age limits or entry rules for ${n}?`,
  duration: (n) => `How long should you plan to spend at ${n}?`,
  crowds: (n) => `How crowded does ${n} get?`,
  best_time: (n, k) => (k === "lights" || k === "market") ? `What's the best night to go to ${n}?` : `What's the best time to get to ${n}?`,
  tip: (n) => `Any tips before you go to ${n}?`,
  worth_it: (n) => `Is ${n} worth it?`,
  tickets: (n) => `Where can you get tickets for ${n}?`,
  status: (n) => `Is ${n} still happening?`,
};

const TIMING = /\b(arrive|early|weeknight|weekday|before|after|sunset|dusk|crowd|line|wait|night|minutes|hour|time|opening|close)\b/i;

/**
 * Clean stored items (from wf_event_faqs). Anything malformed is dropped, not
 * repaired: a question must end with "?", an answer must be a real sentence,
 * the source must be an https page.
 */
export function cleanStoredFaq(items) {
  if (!Array.isArray(items)) return [];
  const out = [];
  for (const it of items) {
    if (!it || typeof it !== "object") continue;
    const q = str(it.q).replace(/\s+/g, " ");
    const a = str(it.a).replace(/\s+/g, " ");
    if (q.length < 8 || q.length > 160 || !q.endsWith("?")) continue;
    if (a.length < 12 || a.length > 700) continue;
    const topic = TOPIC_SET.has(it.topic) ? it.topic : "other";
    let source = null;
    try { const u = new URL(str(it.source_url)); if (u.protocol === "https:") source = u.toString(); } catch { source = null; }
    out.push({ q, a, topic, source, stored: true });
  }
  return out;
}

/**
 * The FAQ for one event page.
 *
 * @param {object} f  facts the page already shows, all optional:
 *   name, kind, multiDay, when, where, isFree, cost, parking, audience
 *   ("family" | "adults-only"), audienceLabel,
 *   rules (string[]), duration, crowds, insiderTip, verdict, skipIf,
 *   soldOut, ticketVia (e.g. "Ticketmaster"), status ("cancelled" | "postponed")
 * @param {object[]} stored  cleanStoredFaq() output
 */
export function buildEventFaq(f, stored = []) {
  const name = str(f?.name);
  if (!name) return [];
  const k = f.kind || "event";
  const items = [];
  const have = new Set();
  for (const s of stored) {
    // Preserve researched logistics. A newer verified schedule owns the time.
    if (s.topic === "when" && f.when && s.researchDay && f.verifiedDay > s.researchDay) continue;
    if (items.length >= EVENT_FAQ_MAX) break;
    items.push(s);
    if (s.topic !== "other") have.add(s.topic);
  }
  const add = (topic, q, a) => {
    if (items.length >= EVENT_FAQ_MAX || have.has(topic) || !a) return;
    items.push({ q, a: noDash(a), topic, source: null, stored: false });
    have.add(topic);
  };
  if (f.status) add("status", QUESTION.status(name), `No. The organizer lists ${name} as ${f.status}. Check the official listing before making plans.`);
  if (f.when) add("when", QUESTION.when(name, k, !!f.multiDay), sentence(`${name} is scheduled for ${str(f.when)}`).replace(/ · /g, ", "));
  if (f.where) add("where", QUESTION.where(name, k), sentence(`It takes place at ${str(f.where)}`));
  if (f.isFree === true) add("cost", QUESTION.cost_free(name), sentence(`Yes. ${str(f.cost) && !/^free$/i.test(str(f.cost)) ? str(f.cost) : "Entry is free"}`));
  else if (str(f.cost) && !/see the organi[sz]er|not (?:stated|announced)|check/i.test(f.cost)) add("cost", QUESTION.cost_paid(name, k), sentence(str(f.cost)));
  if (f.ticketVia && !f.soldOut && !f.status) add("tickets", QUESTION.tickets(name), `Use the ticket button on this page. It opens ${str(f.ticketVia)}'s official ticket page for this date.`);
  if (str(f.parking)) add("parking", QUESTION.parking(name), sentence(f.parking));
  // Only a stated audience answers "good for kids": the research default
  // ("All ages" when the organizer said nothing) is not an answer.
  if (f.audience === "family") add("kids", QUESTION.kids(name), "Yes. The organizer lists it as a family event.");
  else if (f.audience === "adults-only") add("kids", QUESTION.kids(name), sentence(`No. It is ${str(f.audienceLabel || "adults only").replace(/^./, (c) => c.toLowerCase())}`));
  if (Array.isArray(f.rules) && f.rules.length) add("rules", QUESTION.rules(name), sentence(f.rules.join(". ")));
  if (str(f.duration)) add("duration", QUESTION.duration(name), sentence(`Plan for ${str(f.duration).replace(/^plan (?:for )?/i, "")}`));
  if (str(f.insiderTip)) {
    if (TIMING.test(f.insiderTip)) add("best_time", QUESTION.best_time(name, k), sentence(f.insiderTip));
    else add("other", QUESTION.tip(name), sentence(f.insiderTip));
  }
  if (str(f.crowds)) add("crowds", QUESTION.crowds(name), sentence(f.crowds));
  if (str(f.verdict) && !f.soldOut && !f.status) {
    const skip = str(f.skipIf) ? ` Skip it if ${str(f.skipIf).replace(/^skip (?:it )?if\s+/i, "").replace(/^./, (c) => c.toLowerCase())}` : "";
    add("worth_it", QUESTION.worth_it(name), sentence(sentence(f.verdict) + skip));
  }
  return items;
}

/** FAQPage structured data for exactly the items shown, or null. */
export function faqJsonLd(items, pageUrl = null) {
  if (!Array.isArray(items) || items.length < 2) return null;
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    ...(pageUrl ? { url: pageUrl } : {}),
    mainEntity: items.map((it) => ({
      "@type": "Question",
      name: it.q,
      acceptedAnswer: { "@type": "Answer", text: it.a },
    })),
  };
}
