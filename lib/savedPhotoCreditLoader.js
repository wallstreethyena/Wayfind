// lib/savedPhotoCreditLoader.js: reads saved photo credits into the page's
// memory (lib/savedPhotoCreditBook.js). Cards that come on screen together
// share one request. A failed read is not an answer: the photo stays and the
// next card that needs the place asks again.
import { peekSavedCredits, rememberSavedCredits } from "./savedPhotoCreditBook.js";

const BATCH = 24;
const asking = new Map();  // placeId -> Promise
let queue = [];

async function flush() {
  const jobs = queue;
  queue = [];
  for (let i = 0; i < jobs.length; i += BATCH) {
    const part = jobs.slice(i, i + BATCH);
    let places = null;
    try {
      const r = await fetch("/api/photo/credits?place=" + part.map((j) => encodeURIComponent(j.id)).sort().join(","));
      if (r.ok) places = (await r.json()).places;
    } catch { /* stays unknown */ }
    for (const job of part) {
      if (places) rememberSavedCredits(job.id, places[job.id] || {});
      asking.delete(job.id);
      job.resolve(peekSavedCredits(job.id));
    }
  }
}

/** Promise of one place's credits, or null when they could not be read. */
export function loadSavedCredits(placeId) {
  const have = peekSavedCredits(placeId);
  if (have) return Promise.resolve(have);
  if (!asking.has(placeId)) {
    asking.set(placeId, new Promise((resolve) => {
      if (!queue.length) setTimeout(flush, 40);
      queue.push({ id: placeId, resolve });
    }));
  }
  return asking.get(placeId);
}
