// lib/christmasWeekend.js: the "This weekend" row on /christmas-in-florida.
// PURE (no network, no clock): the caller passes the listings and the Eastern
// date (lib/siteTime.siteTodayStr). Options, never a single pick: up to 10
// cards in each category that has something this weekend. Family friendly is
// an audience filter, not a row. Every other pill can be its own row.
//
// The window is the existing "weekend" date filter (christmasDateWindow): the
// coming Friday to Sunday, or today to Sunday when today is already Friday,
// Saturday or Sunday. Listings are filtered with the same date rules as the
// list (explicit nights, day rules, undated season listings never qualify),
// ranked by rating and proximity (20 mile rings when a location is known).
// A partner ticket never changes that order. One place card per brand is kept.
// A card with no real photo is skipped, and the next ranked card fills its spot.
import {
  CHRISTMAS_BROWSE_PILLS, christmasDateWindow, filterChristmasBrowse, sortChristmasBrowse,
  collapseBrowseBrands, christmasBrowseCardJson, ratingRank,
} from "./christmasBrowse.js";
import { christmasDistanceGroup } from "./christmasCardCopy.js";
import {
  CHRISTMAS_WEEKEND_LOCAL_MAX_MI, CHRISTMAS_WEEKEND_DAY_TRIP_MAX_MI,
  weekendCardPhoto, weekendDistanceScope,
} from "./christmasWeekendTile.js";

export const CHRISTMAS_WEEKEND_PER_GROUP = 10;
export const CHRISTMAS_WEEKEND_MAX_GROUPS = CHRISTMAS_BROWSE_PILLS.filter((pill) => !pill.audience).length;
export { CHRISTMAS_WEEKEND_LOCAL_MAX_MI, CHRISTMAS_WEEKEND_DAY_TRIP_MAX_MI, weekendDistanceScope };

export function christmasWeekendWindow(today) {
  return christmasDateWindow("weekend", today);
}

function serializeWeekendCard(card, located) {
  const json = christmasBrowseCardJson(card);
  if (!located) return json;
  return {
    ...json,
    distanceScope: card.distanceScope || weekendDistanceScope(card.distMi),
    distanceGroup: card.distanceGroup !== undefined ? card.distanceGroup : christmasDistanceGroup(card.distMi),
  };
}

function buildGroups(buckets, used, located) {
  const groups = [];
  for (const g of buckets) {
    if (groups.length >= CHRISTMAS_WEEKEND_MAX_GROUPS) break;
    const cards = [];
    for (const card of g.ranked) {
      if (cards.length >= CHRISTMAS_WEEKEND_PER_GROUP) break;
      if (used.has(card.id) || !weekendCardPhoto(card)) continue;
      cards.push(card);
    }
    if (!cards.length) continue;
    cards.forEach((c) => used.add(c.id));
    const serialized = cards.map((c) => serializeWeekendCard(c, located));
    const groupScope = !located
      ? "statewide"
      : serialized.some((c) => c.distanceScope === "local")
        ? "local"
        : serialized.some((c) => c.distanceScope === "day-trip")
          ? "day-trip"
          : "statewide";
    groups.push({
      id: g.id,
      label: g.label,
      ...(located ? { distanceScope: groupScope, hasDayTrip: serialized.some((c) => c.distanceScope === "day-trip") } : {}),
      cards: serialized,
    });
  }
  return groups;
}

// groups: [{ id, label, distanceScope?, cards: [slim browse card, up to 10 with a real photo] }].
// When located, `groups` keeps only local (<= 90 mi) and explicitly labeled day trips (90 to 150 mi),
// while > 150 mi trips are returned separately in `statewideGroups` so 163 to 188+ mi trips never
// appear under "This weekend near you". A listing shows in one group only across both lists.
export function christmasWeekendGroups(listings, today, { lat = null, lng = null } = {}) {
  const window = christmasWeekendWindow(today);
  const located = Number.isFinite(lat) && Number.isFinite(lng);
  const base = { when: "weekend", lat: located ? lat : null, lng: located ? lng : null };
  const nearBuilt = [];
  const statewideBuilt = [];
  CHRISTMAS_BROWSE_PILLS.forEach((pill, order) => {
    if (pill.audience) return; // "Family friendly" is an audience, not a category
    const found = filterChristmasBrowse(listings || [], { ...base, category: pill.id }, today);
    const ranked = collapseBrowseBrands(
      sortChristmasBrowse(found, { ...base, rank: "rated" }, today).filter((card) => weekendCardPhoto(card)),
      located,
    );
    if (!ranked.length) return;
    if (!located) {
      nearBuilt.push({ id: pill.id, label: pill.label, order, ranked });
      return;
    }
    const annotated = ranked.map((card) => ({
      ...card,
      distanceScope: weekendDistanceScope(card.distMi),
      distanceGroup: christmasDistanceGroup(card.distMi),
    }));
    const near = annotated.filter((c) => c.distanceScope === "local" || c.distanceScope === "day-trip");
    const overflow = annotated.filter((c) => c.distanceScope === "statewide");
    if (near.length) nearBuilt.push({ id: pill.id, label: pill.label, order, hasLocal: near[0].distanceScope === "local", ranked: near });
    if (overflow.length) statewideBuilt.push({ id: pill.id, label: pill.label, order, ranked: overflow });
  });
  // When located, groups with local (<= 90 mi) leads come ahead of day-trip-only groups;
  // within each tier (or statewide), best rated lead card comes first (ties: menu order).
  nearBuilt.sort((a, b) => {
    if (located && Boolean(a.hasLocal) !== Boolean(b.hasLocal)) return a.hasLocal ? -1 : 1;
    return ratingRank(b.ranked[0]) - ratingRank(a.ranked[0]) || a.order - b.order;
  });
  statewideBuilt.sort((a, b) => ratingRank(b.ranked[0]) - ratingRank(a.ranked[0]) || a.order - b.order);
  const used = new Set();
  const groups = buildGroups(nearBuilt, used, located);
  const statewideGroups = located ? buildGroups(statewideBuilt, used, true) : [];
  const scope = !located
    ? "statewide"
    : groups.some((g) => g.distanceScope === "local")
      ? "local"
      : groups.length
        ? "day-trip"
        : "statewide";
  return { window, located, scope, groups, statewideGroups };
}
