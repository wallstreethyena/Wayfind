// Match a grand opening to the inventory row whose photo the card may show.
//
// The Just opened rail can only ask /api/photo for a place id. Most opening
// entries ship with placeId null, so they never look at the photo vault and
// the chalkboard tile is drawn. This matcher fills that id when it is safe:
// the entry's own place id, or exactly one inventory row whose name agrees
// and whose town agrees. A chain, a second branch, or a different street of
// the same name is left unmatched. Wrong place is worse than the tile.
//
// Town centres on the opening entries are for "near you" ordering only. They
// are used here solely when the inventory row itself has no town, and only
// inside a short radius, so a same named business in the next county cannot
// pass. They are never stored as the business pin.
import { isKnownChain, NAME_STRICT, nameScore, prefixRelation, sameLocality } from "./applePlaceMatch.js";
import { isGooglePlaceId, ownedPlacePhotoSrc } from "./placePhoto.js";

export const OPENING_MATCH_NEAR_MILES = 12;

function milesBetween(a, b) {
  const lat1 = Number(a && a.lat), lng1 = Number(a && a.lng);
  const lat2 = Number(b && b.lat), lng2 = Number(b && b.lng);
  if (![lat1, lng1, lat2, lng2].every((n) => Number.isFinite(n))) return null;
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad, dLng = (lng2 - lng1) * rad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLng / 2) ** 2;
  return 3958.8 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
}

function rowId(row) {
  const id = String(row && (row.place_id || row.placeId) || "").trim();
  return isGooglePlaceId(id) ? id : "";
}

/**
 * { ok:true, placeId, how:"linked"|"name-town" } or { ok:false, reason }.
 * `rows` is the inventory read. An entry that already carries a Google place
 * id keeps it and does not consult the rows.
 */
export function matchOpeningPlace(entry, rows) {
  if (!entry || typeof entry !== "object") return { ok: false, reason: "no-entry" };
  const linked = String(entry.placeId || "").trim();
  if (isGooglePlaceId(linked)) return { ok: true, placeId: linked, how: "linked" };
  const city = String(entry.city || "").trim();
  const list = Array.isArray(rows) ? rows : [];
  const survivors = [];
  for (const row of list) {
    const id = rowId(row);
    if (!id || row.excluded === true) continue;
    if (row.status && row.status !== "OPERATIONAL") continue;
    const score = nameScore(entry.name, row && row.name);
    const prefix = prefixRelation(entry.name, row && row.name, city ? [city] : []);
    if (score < NAME_STRICT && prefix.kind !== "branch") continue;
    const towns = [row.locality, row.postal_city].filter((t) => typeof t === "string" && t.trim());
    const agrees = towns.some((t) => sameLocality(t, city));
    if (towns.length && !agrees) continue;
    if (!agrees) {
      if (isKnownChain(row.name) || isKnownChain(entry.name)) continue;
      const miles = milesBetween(entry, row);
      if (miles == null || miles > OPENING_MATCH_NEAR_MILES) continue;
    }
    if (!survivors.includes(id)) survivors.push(id);
  }
  if (survivors.length !== 1) return { ok: false, reason: survivors.length ? "ambiguous" : "no-match" };
  return { ok: true, placeId: survivors[0], how: "name-town" };
}

/** Place ids the rail may ask the existing photo route about. Linked ids pass through with no read. */
export async function resolveOpeningPlaces(entries, readRows) {
  const list = Array.isArray(entries) ? entries : [];
  const out = {};
  const need = [];
  for (const entry of list) {
    if (!entry || typeof entry.slug !== "string" || !entry.slug) continue;
    const linked = matchOpeningPlace(entry, []);
    if (linked.ok && linked.how === "linked") out[entry.slug] = linked.placeId;
    else need.push(entry);
  }
  if (!need.length) return out;
  let rows = [];
  try {
    rows = typeof readRows === "function" ? await readRows(need) : [];
  } catch {
    rows = [];
  }
  if (!Array.isArray(rows)) rows = [];
  for (const entry of need) {
    const match = matchOpeningPlace(entry, rows);
    if (match.ok) out[entry.slug] = match.placeId;
  }
  return out;
}

/**
 * Card photo URL for a resolved place id. nospend so a reader view never buys
 * a Google photo. queue=1 asks the photo route to record a miss on the
 * existing Picture Scrapper repair queue when nothing we already hold can be
 * shown. Empty when there is no place id.
 */
export function openingPhotoSrc(placeId) {
  const src = ownedPlacePhotoSrc(placeId, 640, true);
  return src ? src + "&queue=1" : "";
}
