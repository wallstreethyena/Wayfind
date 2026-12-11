// AI help for setting up a Group Vote (owner ask 2026-12-11: "make sure LLM is
// involved in that process so that we are making recommendations and helping
// the user set up the group vote").
//
// Grounding law, same as Santa's shortlist (lib/groupPlanSanta.js):
//   * the model only CHOOSES among real Wayfind rows the server already read
//     (placeData.suggest: inventory places + matching Viator tours);
//   * every id it returns is checked against that list; anything else is dropped;
//   * the day must be a real future day (an event's own day always wins), the
//     time a plain clock time, the title short plain words;
//   * the one-line reasons may only use facts we handed it (kind, distance,
//     score, the matching cues), and are cleaned before anyone sees them.
// One Anthropic request per setup, through lib/paidAi.js (shared monthly
// request cap + billing circuit breaker). Any failure, slow answer or missing
// key returns the deterministic setup instantly, so the flow never waits on AI.
import { aiKey } from "./aiKey.js";
import { paidAnthropicRequest } from "./paidAi.js";
import { breakerOpen, tripBreaker, classifyProviderFailure } from "./providerHealth.js";
import { UNDERSTAND_MODEL } from "./searchUnderstand.js";
import { stripBoDashes } from "./boHauntChat.js";
import { siteTodayStr } from "./siteTime.js";

const DAY_MS = 86400000;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
export const AI_SETUP_TIMEOUT_MS = 6500;

const clean = (s, max) => stripBoDashes(String(s || "").replace(/[\u0000-\u001f]+/g, " ").replace(/[<>{}[\]`]/g, "").replace(/\s+/g, " ").trim()).slice(0, max).trim();

// Calendar arithmetic on a site-local day string (noon anchor, so no clock or
// time zone can move the date); "today" itself comes from lib/siteTime.
function addDays(day, n) {
  const d = new Date(Date.parse(day + "T12:00:00Z") + n * DAY_MS);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}
function weekday(day) { return new Date(Date.parse(day + "T12:00:00Z")).getUTCDay(); }

/** A good default hour for the kind of outing (24h "HH:MM"). */
export function defaultOutingTime(seed) {
  const k = [seed?.category, seed?.primaryType].map((v) => String(v || "").toLowerCase()).join(" ");
  if (/breakfast|brunch|cafe|coffee|bakery/.test(k)) return "10:00";
  if (/bar|night|pub|brewery|wine|cocktail|club/.test(k)) return "20:00";
  if (/restaurant|food|dining|grill|steak|sushi|pizza|seafood/.test(k)) return "19:00";
  if (seed?.kind === "experience") return "10:00";
  return "14:00";
}
/** The next Friday or Saturday that is at least 2 days out (plans need a little notice). */
export function defaultOutingDay(today) {
  for (let i = 2; i < 10; i++) { const d = addDays(today, i); const w = weekday(d); if (w === 5 || w === 6) return d; }
  return addDays(today, 3);
}
function shortName(name) {
  const n = clean(name, 60).replace(/^the\s+/i, "");
  return n.length > 26 ? n.split(/\s+/).slice(0, 3).join(" ") : n;
}

/** Instant setup with no AI: the strongest real alternatives, a sensible day and time. */
export function deterministicGroupSetup({ seed, places = [], experiences = [], eventDay = "", eventName = "", today = siteTodayStr() }) {
  const picks = [];
  for (const p of places || []) { if (p?.id && p.id !== seed?.id && picks.length < 2) picks.push(p.id); }
  const exp = (experiences || []).find((e) => e?.id && e.id !== seed?.id);
  if (exp && picks.length < 3) picks.push(exp.id);
  for (const p of places || []) { if (p?.id && p.id !== seed?.id && !picks.includes(p.id) && picks.length < 3) picks.push(p.id); }
  const day = DAY_RE.test(eventDay) && eventDay >= today ? eventDay : defaultOutingDay(today);
  const lead = clean(eventName, 40) || shortName(seed?.name) || "our next outing";
  return {
    pickIds: picks, why: {},
    title: clean(`${lead}: where are we going?`, 48),
    day, time: defaultOutingTime(seed),
    note: picks.length ? `${picks.length} similar spots near ${shortName(seed?.name) || "your pick"} so your group has a real choice.` : "",
    source: "fallback",
  };
}

/** Validate the model's JSON against the real candidate list. Null when unusable. */
export function parseGroupSetup(text, { seed, pool, eventDay = "", today = siteTodayStr() }) {
  const raw = String(text || "");
  const a = raw.indexOf("{"), b = raw.lastIndexOf("}");
  if (a < 0 || b <= a) return null;
  let json;
  try { json = JSON.parse(raw.slice(a, b + 1)); } catch { return null; }
  if (!json || typeof json !== "object" || Array.isArray(json)) return null;
  const allowed = new Map((pool || []).filter((x) => x?.id && x.id !== seed?.id).map((x) => [String(x.id), x]));
  const pickIds = [];
  for (const raw of Array.isArray(json.pickIds) ? json.pickIds : []) {
    const id = String(raw || "").trim();
    if (allowed.has(id) && !pickIds.includes(id) && pickIds.length < 3) pickIds.push(id);
  }
  if (!pickIds.length && allowed.size) return null;
  const why = {};
  const rawWhy = json.why && typeof json.why === "object" && !Array.isArray(json.why) ? json.why : {};
  for (const id of pickIds) { const line = clean(rawWhy[id], 70); if (line.length >= 4) why[id] = line; }
  const last = addDays(today, 45);
  let day = String(json.day || "").slice(0, 10);
  if (DAY_RE.test(eventDay) && eventDay >= today) day = eventDay; // the event's own day always wins
  else if (!DAY_RE.test(day) || day <= today || day > last) day = defaultOutingDay(today);
  const time = TIME_RE.test(String(json.time || "")) && String(json.time) >= "08:00" && String(json.time) <= "22:30" ? String(json.time) : defaultOutingTime(seed);
  const title = clean(json.title, 48);
  const note = clean(json.note, 140);
  if (title.length < 3) return null;
  return { pickIds, why, title, day, time, note, source: "ai" };
}

function line(item, tag) {
  const bits = [tag, item.id, item.kind || "place", clean(item.name, 60), clean(item.category || item.primaryType || "", 30), clean(item.city || "", 30)];
  if (Number.isFinite(item.distMi)) bits.push(`${item.distMi.toFixed(1)} mi from seed`);
  if (Number.isFinite(item.score)) bits.push(`score ${item.score > 10 ? (item.score / 10).toFixed(1) : item.score}`);
  if (Array.isArray(item.matchReasons) && item.matchReasons.length) bits.push("matches: " + item.matchReasons.slice(0, 3).map((r) => clean(r, 40)).join("; "));
  return bits.join(" | ");
}

/**
 * One grounded Anthropic call that picks 2 to 3 alternatives from real rows and
 * proposes a day, a time and a short vote title. Never throws.
 */
export async function aiGroupSetup({ seed, places = [], experiences = [], eventDay = "", eventName = "", today = siteTodayStr(), env = process.env, request = paidAnthropicRequest, timeoutMs = AI_SETUP_TIMEOUT_MS } = {}) {
  const fallback = () => deterministicGroupSetup({ seed, places, experiences, eventDay, eventName, today });
  const pool = [...(places || []).slice(0, 8), ...(experiences || []).slice(0, 3)];
  if (!seed?.id) return fallback();
  const key = env === process.env ? aiKey() : String(env.ANTHROPIC_API_KEY || env.LLM_API_KEY || "").trim();
  if (!key) return fallback();
  try { if (await breakerOpen("anthropic")) return fallback(); } catch { return fallback(); }

  const rows = [
    `TODAY | ${today} (${["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][weekday(today)]})`,
    eventDay ? `EVENT | ${clean(eventName, 70)} | on ${eventDay}` : null,
    line(seed, "SEED"),
    ...pool.map((c) => line(c, "CAND")),
  ].filter(Boolean).join("\n");
  const system = [
    "You help someone set up a Wayfind Group Vote: friends vote between a few real spots and a time.",
    "SEED is the spot they tapped; it is always option 1. Choose 2 or 3 CAND ids that make a genuinely good choice next to it (same kind of outing, close by, strong score). Include a tour (kind=experience) only when it truly fits.",
    "Use ONLY exact ids from CAND. Never invent places, prices, hours, ratings or facts. Each reason may only use the facts given on that row.",
    "Suggest one day (YYYY-MM-DD, after TODAY, within 3 weeks; when an EVENT row exists use its day) and one start time (HH:MM, 24h) that suits this kind of outing.",
    "Write a short, warm vote title (max 40 characters, plain words, no emoji, no dashes) friends will see at the top of the vote.",
    "Return JSON only: {\"pickIds\":[...],\"why\":{\"<id>\":\"max 10 words\"},\"day\":\"YYYY-MM-DD\",\"time\":\"HH:MM\",\"title\":\"...\",\"note\":\"1 short sentence, max 20 words, why this lineup works\"}",
  ].join(" ");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  let res;
  try {
    res = await Promise.race([
      request({
        method: "POST",
        headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
        body: JSON.stringify({ model: UNDERSTAND_MODEL, max_tokens: 320, system, messages: [{ role: "user", content: rows }] }),
        signal: controller.signal,
      }),
      new Promise((resolve) => setTimeout(() => resolve(null), timeoutMs + 200)),
    ]);
  } catch { res = null; } finally { clearTimeout(timer); }
  if (!res || !res.ok) {
    if (res && res.status) {
      let errText = "";
      try { errText = await res.text(); } catch { errText = ""; }
      const kind = classifyProviderFailure(res.status, errText);
      if (kind) { try { await tripBreaker("anthropic", kind, errText); } catch {} }
    }
    return fallback();
  }
  let data = {};
  try { data = await res.json(); } catch { return fallback(); }
  const text = (data.content || []).filter((x) => x && x.type === "text").map((x) => x.text).join("");
  return parseGroupSetup(text, { seed, pool, eventDay, today }) || fallback();
}
