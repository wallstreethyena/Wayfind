// lib/trendProofClient.js — how long an open page may keep calling something
// trending. Client safe, no React, no imports.
//
// The server checks every claim at the moment it answers. A page left open, or a
// phone taken out of a pocket two hours later, used to keep showing that old
// answer. Here every claim carries its own end (goodForMs, from
// lib/trendEvidence.js provenForMs) and is dropped when it passes.
//
// RULES
//   · Time is counted from when we ASKED, so a slow answer is never fresher
//     than it is. Two clocks are read and the later one wins: the device's own
//     clock can be set back, and the page's running clock can stop in sleep.
//   · No end, a broken clock or a failed answer means no claim.
//   · Past its end the page shows nothing as trending, and does not say
//     "nothing is trending" either: it no longer knows.
//   · Nothing is fetched on a timer. An expired page asks again only when the
//     visitor comes back to it (wake) or opens the panel again (a new session).
export const WAKE_GAP_MS = 60000;
const MAX_TIMER_MS = 2147483647;
const deviceClock = () => ({ at: Date.now(), tick: typeof performance === "undefined" ? NaN : performance.now() });

const CLOCK_NUDGE_MS = 2000; // devices correct themselves by a moment all the time
/** Milliseconds since `asked`, by whichever clock says more. A clock that reads
 * well before we asked has been changed, so the age is unknown. */
function ageOf(asked, clock) {
  const wall = clock.at - asked?.at, run = clock.tick - asked?.tick;
  if (!(wall >= -CLOCK_NUDGE_MS)) return Infinity;
  return Math.max(0, wall, run > 0 ? run : 0);
}

/** What may still be claimed out of one answer. */
export function liveProof(answer, clock = deviceClock()) {
  if (!answer || !answer.settled) return answer || null;
  const age = ageOf(answer.asked, clock);
  const good = answer.goodForMs > age;
  const items = good ? answer.items.filter((item) => item.goodForMs > age) : [];
  // `known` lets the page say "nothing nearby is trending". An item that ran out
  // on screen is not that finding, so only an untouched answer keeps it.
  return { ...answer, items, known: answer.known && good && items.length === answer.items.length };
}

/** An answer from the route in the shape above. Anything odd claims nothing. */
export function settledAnswer(url, asked, data) {
  const ok = data?.ok === true && Array.isArray(data.items);
  return { url, asked, settled: true, goodForMs: ok ? Number(data.goodForMs) : NaN, known: ok && data.complete === true, items: ok ? data.items.filter(Boolean) : [] };
}

/**
 * One panel, at one place, from opening to closing.
 * @param load     (url) => Promise<json>, with its own deadline
 * @param onChange (answer) => void, called with what may be claimed now
 */
export function createProofSession({ url, load, onChange, clock = deviceClock, setTimer = setTimeout, clearTimer = clearTimeout }) {
  let answer = { url, asked: clock(), settled: false, items: [], known: false };
  let timer = null, turn = 0, lastAsk = null, closed = false;

  const show = () => {
    clearTimer(timer);
    timer = null;
    const at = clock();
    const live = liveProof(answer, at);
    onChange(live);
    if (!live.settled) return;
    const left = Math.min(answer.goodForMs, ...live.items.map((item) => item.goodForMs)) - ageOf(answer.asked, at);
    if (left > 0) timer = setTimer(show, Math.min(Math.ceil(left), MAX_TIMER_MS));
  };
  const ask = () => {
    const mine = ++turn;
    const asked = lastAsk = clock();
    const settle = (data) => {
      if (closed || mine !== turn) return; // a closed panel, or a newer question
      answer = settledAnswer(url, asked, data);
      show();
    };
    Promise.resolve().then(() => load(url)).then(settle, () => settle(null));
  };

  show();
  ask();
  return {
    /** The visitor is looking at the page again. */
    wake() {
      if (closed || !answer.settled) return;
      show();
      const at = clock();
      if (!(answer.goodForMs > ageOf(answer.asked, at)) && ageOf(lastAsk, at) >= WAKE_GAP_MS) ask();
    },
    close() { closed = true; clearTimer(timer); timer = null; },
  };
}

// ── the event a proof is about ──────────────────────────────────────────────
/** Same day, hour and end. A rise was measured for one date. */
export const sameEventDates = (a, b) => ["date", "time", "endDate"].every((k) => (a?.[k] || "") === (b?.[k] || ""));

/** The feed's own row for a served event. Only a curated event has a slug, so a
 * ticketed show is found by its id: two missing slugs are not the same event. */
export const feedRowOf = (pool, served) => (pool || []).find((e) => (served.curatedSlug ? e.curatedSlug === served.curatedSlug : !e.curatedSlug && e.id === served.id));

/** The card row for a proven event. `served` was read from its own record a
 * moment ago; `feed` may have been loaded hours ago. The feed's card carries more (a
 * licensed photo with its credit, a partner's ticket link), so it is used whole while
 * both name the same dates and venue, with the checked name and line. Otherwise the record is. */
export const provenEventRow = (feed, served) => (feed && sameEventDates(feed, served) && (feed.venue || "") === (served.venue || "") ? { ...feed, name: served.name, hook: served.hook } : served);
