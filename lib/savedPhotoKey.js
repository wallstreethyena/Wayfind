// lib/savedPhotoKey.js: which place a SAVED photo file belongs to, and the
// short key its credit is stored under. Pure, shared by the server reader
// (lib/savedPhotoCredits.js) and the client book (lib/savedPhotoCreditBook.js).
//
// Every saved place photo carries its own place id as the folder right before
// the file name (measured 2027-01-01: all 20,215 saved files):
//   /place-photos/<batch>/<place_id>/<file>
//   https://<project>.supabase.co/storage/v1/object/public/place-photos/<place_id>/<file>
// so any card that can draw the file can also find whose credit to ask for.
import { normalizePhotoUrl } from "./photoDedupe.js";

const SAVED_RX = /^(?:\/|[a-z0-9]+\.supabase\.co\/storage\/v1\/(?:object|render\/image)\/(?:public|sign)\/)place-photos\/((?:[\w.-]+\/)?)([\w-]{15,80})\/([^/]+)$/i;

// The raw path keeps its letter case, because place ids are case sensitive.
function savedParts(src) {
  let s = typeof src === "string" ? src.trim() : "";
  if (!s) return null;
  try {
    let u = new URL(s, "https://www.gowayfind.com");
    if (u.pathname === "/_next/image" && u.searchParams.get("url")) u = new URL(u.searchParams.get("url"), "https://www.gowayfind.com");
    const host = u.hostname.toLowerCase().replace(/^www\./, "");
    s = host === "gowayfind.com" ? u.pathname : host + u.pathname;
    return SAVED_RX.exec(decodeURIComponent(s));
  } catch {
    return null;
  }
}

/** The place id a saved photo file belongs to, or "" when it is not one. */
export function savedPhotoPlaceId(src) {
  const m = savedParts(src);
  return m ? m[2] : "";
}

// A few owners gave permission for photos that still sit on their own website
// (17 places). Those files name no place, so the card says which place it is.
const INVENTORY_ID_RX = /^(?:wfadd_|[A-Z])[\w-]{14,}$/;

/** The place whose saved credits cover `src`, or "" when none can. */
export function creditPlaceFor(src, cardPlaceId = "") {
  const own = savedPhotoPlaceId(src);
  if (own) return own;
  return /^https:\/\//i.test(String(src || "")) && INVENTORY_ID_RX.test(String(cardPlaceId || "")) ? String(cardPlaceId) : "";
}

/** One key per picture inside its own place. */
export function savedPhotoKey(src) {
  const m = savedParts(src);
  return m ? (m[1] + m[3]).toLowerCase() : normalizePhotoUrl(src);
}
