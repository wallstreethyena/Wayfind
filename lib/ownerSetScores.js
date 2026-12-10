// lib/ownerSetScores.js — OWNER-SET SCORES (owner decision, 2026-12-09).
//
// The owner may fix the Wayfind Score of a place he personally vouches for,
// before provider ratings exist (a brand new opening). Asked "9.7" for The
// Breakfast Company's new Parrish location after being told the formula could
// not produce it.
//
// Three rules keep this honest:
//   1. An owner-set place IS an owner pick. Its id joins the owner's pick set
//      at the two places that set is built (lib/curatorPicksServer.js and
//      lib/memberSignals.js), so every surface that shows the number also
//      shows the Curator's pick mark that explains it.
//   2. The number is applied in ONE function, stampOwnerPick (lib/ownerBump.js),
//      and only while the place carries the pick. No pick, no set number.
//   3. This file is the only door. No database column, client input, partner
//      or payment can set a number. Adding a row here is an owner decision.
//
// Values are internal 0 to 100 (97 shows as 9.7). Locked by
// scripts/test-owner-set-score.mjs.
export const OWNER_SET_SCORES = Object.freeze({
  // The Breakfast Company, Parrish (9564 Buffalo Rd, Gateway Commons). Owner, 2026-12-09: "9.7".
  "ChIJX8MaUgAjw4gRebBz-eMHMOE": 97,
});

/** The owner-set internal score for a place id, or null. Garbage is null. */
export function ownerSetScore(id) {
  if (id == null) return null;
  const key = String(id);
  if (!Object.prototype.hasOwnProperty.call(OWNER_SET_SCORES, key)) return null;
  const n = OWNER_SET_SCORES[key];
  return typeof n === "number" && isFinite(n) && n > 0 && n <= 100 ? n : null;
}

/** Place ids that carry a valid owner-set score. */
export function ownerSetScoreIds() {
  return Object.keys(OWNER_SET_SCORES).filter((id) => ownerSetScore(id) != null);
}
