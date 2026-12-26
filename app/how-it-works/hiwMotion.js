// app/how-it-works/hiwMotion.js: how fast /how-it-works is allowed to move.
//
// The scroll position picks a scene; it never drags the camera. Three rules,
// all pure so scripts/test-how-it-works.mjs can hold them:
//   1. settle(): the middle of every beat is a hold. Travel happens only
//      between beats.
//   2. smoothDamp(): the camera eases toward its scene with a top speed, so a
//      hard flick cannot whip it.
//   3. needsCut(): when the reader jumps more than one scene, the stage dips
//      to dark and comes back on the right scene instead of racing through the
//      ones between.

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

export const HOLD = 0.3; // share of a beat held still at each end
export const MAX_SPEED = 0.75; // beats per second
export const SMOOTH_TIME = 0.55; // seconds
export const CUT_GAP = 1.4; // beats
export const CUT_SECONDS = 0.36; // each way
export const FILM_DWELL_MS = 140; // a beat must stay current this long to open

export function settle(p) {
  const i = Math.floor(p);
  const t = clamp01((p - i - HOLD) / (1 - 2 * HOLD));
  return i + t * t * t * (t * (t * 6 - 15) + 10);
}

// Critically damped follow with a speed limit. `s` is { x, v }.
export function smoothDamp(s, target, dt, smoothTime = SMOOTH_TIME, maxSpeed = MAX_SPEED) {
  if (dt <= 0) return s.x;
  const omega = 2 / smoothTime;
  const e = omega * dt;
  const decay = 1 / (1 + e + 0.48 * e * e + 0.235 * e * e * e);
  const limit = maxSpeed * smoothTime;
  const change = Math.max(-limit, Math.min(limit, s.x - target));
  const goal = s.x - change;
  const temp = (s.v + omega * change) * dt;
  s.v = (s.v - omega * temp) * decay;
  let next = goal + (change + temp) * decay;
  if (target - s.x > 0 === next > target) {
    next = target;
    s.v = 0;
  }
  s.x = next;
  return s.x;
}

export function needsCut(shown, target) {
  return Math.abs(target - shown) > CUT_GAP;
}
