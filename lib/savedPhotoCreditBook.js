// lib/savedPhotoCreditBook.js: client memory of saved photo credits, one
// answer per place per page. Cards that come on screen together share one
// request. A failed read is not an answer: the photo stays and the next card
// that needs the place asks again.
import { savedPhotoKey } from "./savedPhotoKey.js";

const BATCH = 24;
const book = new Map();    // placeId -> credits | Promise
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
      if (places) book.set(job.id, places[job.id] || {});
      else book.delete(job.id);
      job.resolve(places ? book.get(job.id) : null);
    }
  }
}

/** Credits already read for a place, else null. Never asks. */
export function peekSavedCredits(placeId) {
  const have = book.get(placeId);
  return have && typeof have.then !== "function" ? have : null;
}

/** Promise of one place's credits, or null when they could not be read. */
export function loadSavedCredits(placeId) {
  const have = book.get(placeId);
  if (have) return Promise.resolve(have);
  const job = new Promise((resolve) => {
    if (!queue.length) setTimeout(flush, 40);
    queue.push({ id: placeId, resolve });
  });
  book.set(placeId, job);
  return job;
}

/**
 * The credit of `src`: an object for a credited photo, null when the photo is
 * on file with no credit (show no photo), undefined when nothing is known.
 */
export function savedCreditFor(credits, src) {
  const c = credits && credits[savedPhotoKey(src)];
  if (c === 0) return null;
  return Array.isArray(c) ? { source: "licensed", name: c[0], uri: c[1], license: c[2] } : undefined;
}
