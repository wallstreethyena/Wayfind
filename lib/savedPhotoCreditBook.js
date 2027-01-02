// lib/savedPhotoCreditBook.js: the page's memory of saved photo credits, one
// answer per place. Filled by lib/savedPhotoCreditLoader.js.
import { savedPhotoKey } from "./savedPhotoKey.js";

const book = new Map();

/** Credits already read for a place, else null. Never asks. */
export const peekSavedCredits = (placeId) => book.get(placeId) || null;
export const rememberSavedCredits = (placeId, credits) => { book.set(placeId, credits); };

/**
 * The credit of `src`: an object for a credited photo, null when the photo is
 * on file with no credit (show no photo), undefined when nothing is known.
 */
export function savedCreditFor(credits, src) {
  const c = credits && credits[savedPhotoKey(src)];
  return c === 0 ? null : c ? { source: "licensed", name: c[0], uri: c[1], license: c[2] } : undefined;
}
