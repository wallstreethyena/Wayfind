// lib/newYearsEvePlan.js: "My New Year's plan" share links
// (/new-years-in-florida?plan=id,id), the New Year's twin of lib/christmasPlan.js.
// PURE and server safe. The ids in a link are untrusted: they are shaped,
// deduped and capped by the Christmas parser, then checked against the real New
// Year's Eve listings, so an unknown id is dropped and nothing else ever reaches
// a query. The vote key has its own prefix, so a New Year's plan can never share
// a tally with a Christmas plan that happens to hold the same ids.
import { createHash } from "node:crypto";
import { parseChristmasPlanIds } from "./christmasPlan.js";

export const NYE_PLAN_MAX_ITEMS = 12;

/** The listings a plan may hold, in the link's order; unknown ids dropped. */
export function nyePlanItems(cards, ids) {
  const byId = new Map((Array.isArray(cards) ? cards : []).filter((c) => c && c.id != null).map((c) => [String(c.id), c]));
  return parseChristmasPlanIds(ids).slice(0, NYE_PLAN_MAX_ITEMS).map((id) => byId.get(id)).filter(Boolean);
}

/** A stable 16 hex key: the same set of items, in any order, gives the same key. */
export function nyePlanKey(ids) {
  const sorted = parseChristmasPlanIds(ids).slice().sort();
  return createHash("sha256").update("nye-plan:" + sorted.join("|")).digest("hex").slice(0, 16);
}
