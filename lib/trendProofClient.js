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
//     than it is.
//   · No end, a broken clock or a failed answer means no claim.
//   · Past its end the page shows nothing as trending, and does not say
//     "nothing is trending" either: it no longer knows.
//   · Nothing is fetched on a timer. An expired page asks again only when the
//     visitor comes back to it (wake) or opens the panel again (a new session).
export const WAKE_GAP_MS = 60000;
const MAX_TIMER_MS = 2147483647;

/** What may still be claimed at `nowMs` out of one answer. */
export function liveProof(answer, nowMs) {
  if (!answer) return null;
  const fresh = (until) => Number.isFinite(until) && nowMs >= answer.askedAt && nowMs < until;
  if (!answer.settled) return answer;
  const items = fresh(answer.until) ? answer.items.filter((item) => fresh(item.until)) : [];
  // `known` lets the page say "nothing nearby is trending". An item that ran out
  // on screen is not that finding, so only an untouched answer keeps it.
  const known = answer.known && fresh(answer.until) && items.length === answer.items.length;
  return { ...answer, items, known };
}

function readAnswer(url, askedAt, data) {
  const end = (ms) => (Number(ms) > 0 ? askedAt + Number(ms) : NaN);
  const ok = data?.ok === true && Array.isArray(data.items);
  return {
    url, askedAt, settled: true, until: ok ? end(data.goodForMs) : NaN, known: ok && data.complete === true,
    items: ok ? data.items.map((item) => ({ ...item, until: end(item?.goodForMs) })) : [],
  };
}

/**
 * One panel, at one place, from opening to closing.
 * @param load     (url) => Promise<json>, with its own deadline
 * @param onChange (answer) => void, called with what may be claimed now
 */
export function createProofSession({ url, load, onChange, now = Date.now, setTimer = setTimeout, clearTimer = clearTimeout }) {
  let answer = null, timer = null, asking = 0, askedAt = -Infinity, closed = false;

  const show = () => {
    clearTimer(timer);
    timer = null;
    const at = now();
    const live = liveProof(answer, at);
    onChange(live);
    const next = live.settled ? Math.min(answer.until, ...live.items.map((item) => item.until)) : NaN;
    if (Number.isFinite(next) && next > at) timer = setTimer(show, Math.min(next - at, MAX_TIMER_MS));
  };
  const ask = () => {
    const turn = ++asking;
    const started = askedAt = now();
    const settle = (data) => {
      if (closed || turn !== asking) return; // a later city, or a closed panel
      answer = readAnswer(url, started, data);
      show();
    };
    Promise.resolve().then(() => load(url)).then(settle, () => settle(null));
  };

  answer = { url, askedAt: now(), settled: false, items: [], known: false };
  show();
  ask();
  return {
    /** The visitor is looking at the page again. */
    wake() {
      if (closed || !answer.settled) return;
      show();
      const at = now();
      const over = !(at >= answer.askedAt && at < answer.until);
      if (over && Math.abs(at - askedAt) >= WAKE_GAP_MS) ask();
    },
    close() { closed = true; clearTimer(timer); timer = null; },
  };
}
