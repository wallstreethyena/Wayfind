// lib/plannerPickVoice.js: the host writes the recommendation reply, from real Wayfind facts only.
//
// Owner 2026-12-09, after talking to the live Santa: conversation was good, but a recommendation came back as
// "Here are 2 restaurants near Parrish that are open now. It's Wednesday 8:32 PM, 80° and partly cloudy." with a
// bare name and "Open now" on each card: no personality and no reason to pick a place. Owner 2026-12-11: "have the
// AI write the recommendation replies too, using only real Wayfind facts for each pick."
//
// How it stays honest. The picks themselves are still chosen by code (lib/plannerRecommend.js). The model only
// writes WORDS about them: one short reply above the cards and one "why" line per card. It is given a facts sheet
// built here from each pick's own Wayfind fields, and its answer is thrown away (the plain hand written reply is
// used) unless every check below passes:
//   - every number it wrote is on the facts sheet (scores, miles, times, temperature, how many picks);
//   - every proper name it wrote is on the facts sheet or in the visitor's own message (no invented places, dishes,
//     cuisines, chefs or neighborhoods);
//   - no claim Wayfind cannot back (a table is available, sold out, a discount, an award, "best in town");
//   - at least one card has a "why" (a card the model skipped keeps its plain line); each belongs to a real pick
//     id, is short, and has no dashes.
// PURE, no network. The route makes the one model call and passes the text in.
import { plannerPersona, stripDashes, normalizePlannerVoice } from "./plannerPersona.js";

export const PICK_WHY_MAX = 120;
export const PICK_REPLY_MAX = 300;

const clean = (v, max = 160) => String(v ?? "").replace(/\s+/g, " ").trim().slice(0, max);

/** The facts the model may use for one pick. Only fields Wayfind already holds for that place or event. */
export function pickFacts(pick) {
  const f = pick && pick.facts && typeof pick.facts === "object" ? pick.facts : {};
  const out = { id: String(pick.id), name: clean(pick.name, 90) };
  if (pick.type) out.kind = clean(pick.type, 40);
  if (pick.city) out.city = clean(pick.city, 40);
  if (pick.statusLabel) out.hours = clean(pick.statusLabel, 60);
  if (Number.isFinite(pick.distanceMi)) out.milesAway = pick.distanceMi;
  if (Number.isFinite(pick.score)) out.wayfindScoreOutOf10 = pick.score;
  if (f.price) out.price = clean(f.price, 30);
  if (f.free) out.free = true;
  if (Array.isArray(f.tags) && f.tags.length) out.tags = f.tags.map((t) => clean(t, 30)).filter(Boolean).slice(0, 8);
  if (pick.take) out.wayfindNote = clean(pick.take, 220);
  if (f.trending) out.trendingOnWayfind = true;
  // Whether this place's own name, type or tags carry the dish or cuisine they asked for (code decided, not the model).
  if (typeof f.matchesAsk === "string") out.matchesWhatTheyAskedFor = f.matchesAsk;
  if (f.closestKind) { out.closestKind = clean(f.closestKind, 40); out.matchesWhatTheyAskedFor = "only the wider kind; what they named is not listed here"; }
  else if (f.matchesAsk === false) out.matchesWhatTheyAskedFor = false;
  if (f.startTime) out.startTime = clean(f.startTime, 20);
  if (f.scheduleNote) out.schedule = clean(f.scheduleNote, 120);
  if (pick.group) out.partOfAsk = clean(pick.group, 80);
  return out;
}

/** The scene facts: where and when the visitor is. Weather only when it was really read. */
export function sceneFacts({ areaName = null, clock = null, weather = null, localHour = null, picks = [] } = {}) {
  const scene = {};
  if (areaName) scene.near = clean(areaName, 40);
  if (clock) scene.localTime = clean(clock, 40);
  if (weather && Number.isFinite(weather.tempF)) scene.temperatureF = Math.round(weather.tempF);
  if (weather && weather.words) scene.sky = clean(weather.words, 40);
  if (weather && weather.wet) scene.raining = true;
  // Late at night with nothing confirmed open: the host should say so instead of pretending it is dinner time.
  if (Number.isFinite(localHour) && (localHour >= 22.5 || localHour < 5.5)) {
    scene.lateNight = true;
    scene.picksConfirmedOpenNow = (picks || []).filter((p) => p && p.status === "open").length;
  }
  return scene;
}

/** The prompt for one recommendation reply. */
export function buildPickVoicePrompt(voice, { message, scene = {}, picks = [], bench = [], count = picks.length, history = [] }) {
  const v = normalizePlannerVoice(voice);
  const choosing = bench.length > 0;
  const system = [
    plannerPersona(v).rule,
    choosing
      ? `The visitor asked for a recommendation. Below is Wayfind's shortlist, best first by its own score, hours and distance. Read the whole thread, work out what they really need (who they are with, the occasion, the budget, the mood, what they already turned down), and choose the ${count} that fit THIS ask best. Keep Wayfind's order unless a later one clearly fits better, and never put a place with unlisted hours ahead of one that is open unless it is the only real match. You cannot add or rename a place. Return only your ${count} in \`picks\`, best first.`
      : "The visitor asked for a recommendation. Wayfind already chose the picks below; you cannot add, remove, rename or reorder them. Your job is the words.",
    "Write `reply`: 1 or 2 short sentences above the cards that answer what they asked, in your voice, like the funniest local friend they have. Open with a quick, dry joke or a playful jab about THEIR situation or mood (bored, hungry, date night, wrangling kids, up too late), never about a place. The humor needs no facts, so it is always allowed; the facts rule only limits what you say about places. Then one useful line that helps them choose between the picks. You may use the scene facts (time, weather) when they help. Do not list every pick by name in `reply`; the cards do that. Offer options, never an order.",
    "If the scene says lateNight and picksConfirmedOpenNow is 0, say plainly that kitchens are closed at this hour and that these are picks for when they open; do not talk as if they can go now.",
    choosing ? "Write `picks`: for each place you chose, its id and one `why` line of at most 16 words saying why it fits THIS ask, using only that place's own facts. Lead with the most useful fact (what kind of place it is, its Wayfind note, price when they asked about price, score, distance, hours). Make it sound like a friend's tip, not a database row: never just recite the type, miles and score. Do not repeat the name in `why`." : "Write `picks`: for EVERY pick id, one `why` line of at most 16 words saying why it fits THIS ask, using only that pick's own facts. Lead with the most useful fact (its Wayfind note, what kind of place it is, what they asked for that it matches, score, distance, hours). Make it sound like a friend's tip, not a database row: never just recite the type, miles and score. Do not repeat the name in `why`.",
    "FACTS ONLY. Every number, place name, dish, cuisine and detail you write must appear in the facts sheet. Never invent a dish, a price, a vibe, a view, a chef, a crowd, a wait or a deal. If a pick has thin facts, say less. If a pick has matchesWhatTheyAskedFor false, say honestly that it is not that, and what it is instead. If it names what they asked for, say so with confidence.",
    "Answer with what you DO have. If they asked about price and a pick has a `price`, say it ($ is the cheapest, $$$$ the most expensive); mention a missing price at most once. Never open with what is wrong or missing when the picks match what they asked for.",
    "Never say a table is available, never say sold out, discount, award, famous, or best in town. Hours are only what `hours` says.",
    "Read the history and never reuse an opening, joke or phrase you (role assistant) already used.",
    "No hyphens or dashes anywhere. Return ONLY JSON: {\"reply\": string, \"picks\": [{\"id\": string, \"why\": string}]}.",
  ].join("\n");
  const user = JSON.stringify({
    visitorSaid: clean(message, 400),
    scene,
    picks: [...picks, ...bench].map(pickFacts),
    history: (Array.isArray(history) ? history : []).slice(-6).map((turn) => ({ role: turn.role, text: clean(turn.text, 240) })),
  });
  return { system, user };
}

// Words that may be capitalized without being on the facts sheet: the host's own world and the calendar.
const FREE_WORDS = new Set([
  "santa", "wayfind", "christmas", "rudolph", "boo", "halloween", "florida", "gulf", "i", "ok", "pm", "am",
  "monday", "tuesday", "wednesday", "thursday", "friday", "saturday", "sunday",
  "january", "february", "march", "april", "may", "june", "july", "august", "september", "october", "november", "december",
  "open", "hours", "free", "tonight", "today",
]);
const BANNED = /\b(?:tables?\s+(?:is|are)?\s*(?:available|open|ready|waiting)|has\s+(?:a\s+)?tables?|reservations?\s+(?:is|are)\s+(?:open|available)|booked\s+(?:you|it)|sold\s+out|selling\s+out|discounts?|\d+\s*%\s*off|half\s+off|cheapest|guarantee[ds]?|award|voted|famous|world\s+class|best\s+in\s+(?:town|florida|the\s+\w+)|no\s+wait|never\s+a\s+wait|hidden\s+gem)\b/i;

const numbersIn = (text) => (String(text).match(/\d+(?:\.\d+)?/g) || []).map((n) => String(Number(n)));

/** Capitalized words that are not the first word of a sentence. */
function properWords(text) {
  const out = [];
  const sentences = String(text).split(/(?<=[.!?…])\s+|\n+/);
  for (const sentence of sentences) {
    const words = sentence.match(/[\p{L}][\p{L}'’&]*/gu) || [];
    words.forEach((word, i) => { if (i > 0 && /^\p{Lu}/u.test(word)) out.push(word); });
  }
  return out;
}

/**
 * Check the model's text against the facts sheet.
 * @returns {{ ok: true, reply: string, whys: Record<string,string> } | { ok: false, reason: string }}
 */
export function parsePickVoice(rawText, { message = "", scene = {}, picks: first = [], bench = [], said = [] } = {}) {
  let data = null;
  try {
    const text = String(rawText || "");
    const start = text.indexOf("{"), end = text.lastIndexOf("}");
    data = JSON.parse(start >= 0 && end > start ? text.slice(start, end + 1) : text);
  } catch { return { ok: false, reason: "not_json" }; }
  if (!data || typeof data !== "object" || typeof data.reply !== "string") return { ok: false, reason: "bad_shape" };

  const reply = stripDashes(data.reply.replace(/\s+/g, " ").trim().replace(/^["'`]+|["'`]+$/g, ""));
  if (reply.length < 12 || reply.length > PICK_REPLY_MAX || /[{}\[\]]/.test(reply)) return { ok: false, reason: "bad_reply" };
  if ((Array.isArray(said) ? said : []).includes(reply)) return { ok: false, reason: "repeated_reply" };

  // The model's own choice, in its order, out of the shortlist it was given. A slot it left empty keeps Wayfind's next pick,
  // so the visitor always gets the count they asked for and never a place that was not on the list.
  let picks = first;
  if (bench.length) {
    const pool = new Map([...first, ...bench].map((pick) => [String(pick.id), pick]));
    const chosen = [...new Set((Array.isArray(data.picks) ? data.picks : []).map((row) => String(row?.id)))].filter((id) => pool.has(id));
    for (const pick of first) if (!chosen.includes(String(pick.id))) chosen.push(String(pick.id));
    picks = chosen.slice(0, first.length).map((id) => pool.get(id));
  }

  const sheets = picks.map(pickFacts);
  const byId = new Map(sheets.map((sheet) => [sheet.id, sheet]));
  const whys = {};
  for (const row of Array.isArray(data.picks) ? data.picks : []) {
    if (!row || typeof row.why !== "string" || !byId.has(String(row.id))) continue;
    const why = stripDashes(row.why.replace(/\s+/g, " ").trim().replace(/^["'`]+|["'`]+$/g, ""));
    if (why.length < 8 || why.length > PICK_WHY_MAX || /[{}\[\]]/.test(why)) return { ok: false, reason: "bad_why" };
    whys[String(row.id)] = why;
  }

  // Grounding: numbers and proper names must come from the facts sheet (or the visitor's own words).
  const sceneText = JSON.stringify(scene);
  const allFacts = (sheetText) => `${sheetText} ${sceneText} ${message}`.toLowerCase();
  const check = (text, sheetText) => {
    if (BANNED.test(text)) return "unsupported_claim";
    const corpus = allFacts(sheetText);
    const allowedNumbers = new Set([...numbersIn(corpus), String(picks.length)]);
    for (const n of numbersIn(text)) if (!allowedNumbers.has(n)) return "number_not_in_facts";
    for (const word of properWords(text)) {
      const lower = word.toLowerCase();
      if (/^i['’](?:m|ll|d|ve)$/.test(lower)) continue; // I'm, I'll, I'd, I've
      const w = lower.replace(/['’]s$/, "");
      if (FREE_WORDS.has(w) || w.length < 2) continue;
      if (!corpus.includes(w)) return "name_not_in_facts";
    }
    return null;
  };
  const everything = JSON.stringify(sheets);
  const replyProblem = check(reply, everything);
  if (replyProblem) return { ok: false, reason: replyProblem };
  for (const [id, why] of Object.entries(whys)) {
    // A why line may only use its OWN pick's facts.
    const problem = check(why, JSON.stringify(byId.get(id)));
    if (problem) return { ok: false, reason: problem };
  }
  // Words for a recommendation mean lines for the cards. A reply alone (a chat shaped answer) is not that. A card
  // the model skipped keeps its own plain line (live 2026-12-12: two of six good answers were thrown away because
  // one card had no line).
  if (picks.length && !Object.keys(whys).length) return { ok: false, reason: "missing_why" };
  return { ok: true, reply, whys, picks };
}

/** Put the checked words on the picks. The card prints `fitReason`. `facts` never leaves the server. */
export function applyPickVoice(picks, whys = {}) {
  return (picks || []).map((pick) => {
    const { facts, ...rest } = pick;
    return whys[pick.id] ? { ...rest, fitReason: whys[pick.id] } : rest;
  });
}
