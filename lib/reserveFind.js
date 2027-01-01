// lib/reserveFind.js - "find me another table": up to 3 OPERATIONAL restaurants from owned inventory.
// Deterministic. Nothing here is a model guess and nothing invents availability:
//   - an instant partner is offered for a given day/time/party when wf_reserve_slots returned a start
//     time within 60 minutes (real times come back as `times`). Recommendation mode can also show a request-only partner;
//   - an OpenTable pick never carries times or any claim of openings: it is a handoff.
import { wayfindScore } from "./wayfindScore.js";
import { formatScore, toDisplayScore } from "./score.js";
import { priceLevelOf } from "./price.js";
import { partnerVisible, normSlot, cleanDate, cleanTime, cleanPartySize, formatReserveTime, zonedToUtcMs } from "./reserve.js";
import { assertOpenTableApiOff } from "./reservePath.js";
import { evaluateOwnedHoursStatus, floridaTimezoneForCoords, resolveOwnedHoursSnapshot } from "./ownedHours.js";
import { heldKinds, isRefusedPlace, sanitizeHeldConstraints } from "./plannerAsk.js";
import { listedAllergenKind, withMenuNotes } from "./placeMenuNotes.js";

export const FIND_MAX_PICKS = 3;
export const FIND_SLOT_WINDOW_MINUTES = 60;
export const FIND_RADIUS_MILES = 25; // matches the repository bounding box
export const FIND_WIDE_RADIUS_MILES = 60;
const BOOKABLE = new Set(["wayfind", "opentable"]);
const mins = (t) => Number(t.slice(0, 2)) * 60 + Number(t.slice(3, 5));
const lc = (v, re) => (typeof v === "string" && re.test(v.trim().toLowerCase()) ? v.trim().toLowerCase() : null);

// Places in the food category that do not seat you at a table (owner 2026-12-09: "Find a table" offered Crumbl, a
// cookie shop). A place with a real booking route is never dropped by this; it only keeps counters out of the picks.
export const COUNTER_TYPES = new Set([
  "bakery", "dessert_shop", "dessert_restaurant", "ice_cream_shop", "donut_shop", "candy_store", "confectionery", "chocolate_shop",
  "coffee_shop", "cafe", "tea_house", "juice_shop", "bagel_shop", "food_store", "grocery_store", "supermarket", "convenience_store",
  "meal_takeaway", "meal_delivery", "fast_food_restaurant", "food_court", "market", "liquor_store",
]);
/** True unless the place is a known counter or shop. An unknown type stays: nothing is dropped on a guess. PURE. */
export function seatsAtTable(row) {
  const type = row && typeof row.primary_type === "string" ? row.primary_type.trim().toLowerCase() : "";
  return !COUNTER_TYPES.has(type);
}

export function rowScore(row) {
  const s = row && row.signals && typeof row.signals === "object" ? row.signals : {};
  return toDisplayScore(wayfindScore(typeof s.rating === "number" ? s.rating : null, typeof s.reviews === "number" ? s.reviews : 0));
}
const miles = (a, b) => {
  if (![a.lat, a.lng, b.lat, b.lng].every(Number.isFinite)) return Infinity;
  const r = (x) => (x * Math.PI) / 180, dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 3958.8 * 2 * Math.asin(Math.sqrt(h));
};

/** Normalize the request. Anything invalid is dropped, not guessed. */
export function cleanFindRequest(body, today) {
  const b = body && typeof body === "object" ? body : {};
  const num = (v, lo, hi) => (typeof v === "number" && Number.isFinite(v) && v >= lo && v <= hi ? v : null);
  const query = typeof b.query === "string" ? b.query.replace(/\s+/g, " ").trim().slice(0, 60) : "";
  return {
    query: /^[\p{L}\p{N} '&.-]{2,60}$/u.test(query) ? query : null,
    cuisine: lc(b.cuisine, /^[a-z][a-z -]{1,30}$/),
    placeId: typeof b.placeId === "string" && /^[A-Za-z0-9_-]{5,200}$/.test(b.placeId) ? b.placeId : null,
    date: today ? cleanDate(b.date, today) : null,
    time: cleanTime(b.time),
    party: cleanPartySize(b.party, 20),
    lat: num(b.lat, -90, 90), lng: num(b.lng, -180, 180),
    metro: lc(b.metro, /^[a-z0-9-]{2,40}$/),
    wide: b.wide === true, // the visitor tapped "look wider": 60 miles instead of 25, still around their point
    recommend: b.recommend === true,
    // What the visitor ruled out in the chat, and the allergies that rule out a kind (a shellfish allergy: no seafood
    // house). Only known kinds and allergens pass; the table list never offers a place the chat already refused.
    avoid: heldKinds({ allergies: Array.isArray(b.avoidAllergies) ? b.avoidAllergies : [], refused: Array.isArray(b.avoid) ? b.avoid : [] }),
    allergies: sanitizeHeldConstraints({ allergies: b.avoidAllergies }).allergies,
  };
}

function recommendationReasons({ closestTime, listedOpenTime, distance, cuisine, score }) {
  const reasons = [];
  if (closestTime) reasons.push(`${formatReserveTime(closestTime)} was available when checked`);
  if (listedOpenTime) reasons.push(`Listed open at ${formatReserveTime(listedOpenTime)}`);
  if (cuisine) reasons.push("Matches your cuisine preference");
  if (Number.isFinite(distance)) {
    reasons.push(distance < 1 ? "Within 1 mile of the search point" : `About ${Math.round(distance)} mi from the search point`);
  }
  if (score != null) reasons.push(`${formatScore(score)}/10 Wayfind score`);
  return reasons;
}

function hoursAtRequestedTime(row, date, time, nowMs) {
  const timeZone = floridaTimezoneForCoords(row.lat, row.lng);
  const snapshot = resolveOwnedHoursSnapshot(row.place_id, { existingOwnedHours: row.signals?.owned_hours, lat: row.lat, lng: row.lng, nowMs });
  if (!snapshot) return null;
  const status = evaluateOwnedHoursStatus({ ...snapshot, timezone: timeZone, utcOffsetMinutes: null }, zonedToUtcMs(date, time, timeZone));
  return status.freshness === "fresh" && !status.specialHoursUncertainty ? status.open : null;
}

/**
 * repository needs: getInventoryPlace, searchRestaurants, listVisiblePartners, listPlatformLinks, slots.
 * Returns {ok:true, picks:[{placeId,name,locality,cuisines,score,path,times?}]} with reasons in recommendation mode.
 */
export async function findTables({ repository, env = {}, request, nowMs = Date.now() }) {
  assertOpenTableApiOff(env);
  const r = { ...request };
  let { cuisine, metro } = r;
  let exclude = null;
  if (r.placeId) {
    const seed = await repository.getInventoryPlace(r.placeId);
    if (!seed) return { ok: true, picks: [] };
    exclude = seed.place_id;
    cuisine = cuisine || (Array.isArray(seed.cuisines) && seed.cuisines.length ? lc(seed.cuisines[0], /^[a-z][a-z -]{1,30}$/) : null);
    metro = metro || (typeof seed.metro === "string" ? lc(seed.metro, /^[a-z0-9-]{2,40}$/) : null);
    // "Similar places nearby" means near the restaurant itself when no point was sent.
    if (!(Number.isFinite(r.lat) && Number.isFinite(r.lng)) && Number.isFinite(seed.lat) && Number.isFinite(seed.lng)) { r.lat = seed.lat; r.lng = seed.lng; }
    // Similar means the same cuisine in the same metro. No cuisine on file: nothing honest to match.
    if (!cuisine) return { ok: true, picks: [] };
  }
  // No area, no "nearby" (owner 2026-11-14): a browse with no metro and no coordinates used to search the whole
  // state and return Miami Beach to someone in Tampa. A named restaurant (query) may still be looked up anywhere.
  const hasPoint = Number.isFinite(r.lat) && Number.isFinite(r.lng);
  if (!metro && !hasPoint && !r.query) return { ok: true, picks: [], needsArea: true };
  const radius = r.wide ? FIND_WIDE_RADIUS_MILES : FIND_RADIUS_MILES;
  const near = { metro, lat: r.lat, lng: r.lng, radiusMiles: radius, ...(r.recommend ? { limit: 120, includeEditorial: true } : {}) };
  const queryAsCuisine = !cuisine && r.query ? lc(r.query, /^[a-z][a-z -]{1,30}$/) : null;
  const filters = cuisine ? [{ cuisine }] : [
    ...(queryAsCuisine ? [{ cuisine: queryAsCuisine }] : []),
    ...(r.query ? [{ nameLike: r.query }] : []),
  ];
  if (!filters.length) filters.push({});
  const stages = env.VERCEL_ENV === "production" ? ["live"] : ["live", "demo"];
  const [inventoryGroups, bookingCatalog] = await Promise.all([
    Promise.all(filters.map((filter) => repository.searchRestaurants({ ...near, ...filter }))),
    r.recommend ? Promise.all([repository.listVisiblePartners(stages), repository.listActivePlatformPlaceIds()]) : null,
  ]);
  let knownPartners = null;
  let knownLinks = null;
  if (bookingCatalog) {
    const [partners, linkedIds] = bookingCatalog;
    knownPartners = (partners || []).filter((partner) => partnerVisible(partner, env));
    knownLinks = new Set(linkedIds);
    const bookingIds = [...new Set([...knownPartners.map((partner) => partner.place_id), ...knownLinks])]
      .filter((id) => typeof id === "string" && /^[A-Za-z0-9_-]{5,200}$/.test(id));
    // The general inventory browse is capped. Search the verified booking catalog explicitly
    // so rare handoffs can't disappear just because their place IDs sort after that cap.
    const searches = [];
    for (let i = 0; i < bookingIds.length; i += 100) {
      const placeIds = bookingIds.slice(i, i + 100);
      for (const filter of filters) searches.push(repository.searchRestaurants({ ...near, ...filter, placeIds }));
    }
    inventoryGroups.push(...await Promise.all(searches));
  }
  const seen = new Map();
  for (const rows of inventoryGroups) for (const row of rows || []) if (row && row.place_id && row.place_id !== exclude && row.status === "OPERATIONAL" && !seen.has(row.place_id)) seen.set(row.place_id, row);
  const origin = { lat: r.lat, lng: r.lng };
  // Enforced here, not just in the label: with a point, nothing farther than the search radius is ever a pick.
  if (hasPoint) for (const [id, row] of [...seen]) if (!(miles(origin, row) <= radius)) seen.delete(id); // no coords: unverifiable, dropped
  const rows = [...seen.values()];
  if (!rows.length) return { ok: true, picks: [] };

  if (!r.recommend) {
    const [partners, links] = await Promise.all([
      repository.listVisiblePartners(stages),
      repository.listPlatformLinks(rows.map((x) => x.place_id).slice(0, 200)),
    ]);
    knownPartners = (partners || []).filter((partner) => partnerVisible(partner, env));
    knownLinks = new Set((links || []).filter((link) => link && link.active !== false && /^[0-9]{1,9}$/.test(String(link.external_id ?? ""))).map((link) => link.place_id));
  }
  const partnerById = new Map(knownPartners.map((partner) => [partner.place_id, partner]));

  const wantsSlot = Boolean(r.date && r.time && r.party);
  const wantedMinutes = wantsSlot ? mins(r.time) : null;
  const requestedCuisine = cuisine || queryAsCuisine;
  const listedAllergen = r.allergies?.length ? await listedAllergenKind(r.allergies) : null;
  const avoid = await withMenuNotes(r.avoid);
  const cands = [];
  for (const row of rows) {
    const partner = partnerById.get(row.place_id);
    const hasLink = knownLinks.has(row.place_id);
    const cuisines = Array.isArray(row.cuisines) ? row.cuisines : [];
    const cuisineMatch = requestedCuisine && cuisines.some((value) => typeof value === "string" && value.toLowerCase() === requestedCuisine);
    if (avoid.length && isRefusedPlace({ id: row.place_id, name: row.name, primaryType: row.primary_type || null, category: cuisines.join(" "), tags: cuisines, take: row.editorial, isFood: true }, avoid)) continue;
    // Our menu notes name the allergen: the next restaurant takes the spot (owner rule 2026-12-26).
    if (listedAllergen?.lists({ id: row.place_id, name: row.name, primaryType: row.primary_type, tags: cuisines, take: row.editorial, isFood: true })) continue;
    const base = { placeId: row.place_id, name: row.name, locality: row.locality || null, cuisines, score: rowScore(row), _d: miles(origin, row), _lat: row.lat, _lng: row.lng, _cuisine: cuisineMatch ? requestedCuisine : null };
    // "Find a table" never offers a cookie shop or a coffee counter, unless it really has a booking route.
    if (r.recommend && !partner && !hasLink && !seatsAtTable(row)) continue;
    if (r.recommend) {
      // A place with no booking route is checked against its listed hours too, so the fallback picks below are
      // never somewhere listed closed at the time asked for.
      const hasExternalHours = partner ? partner.booking_mode === "request" : true;
      if (r.date && r.time && hasExternalHours) {
        const listedOpen = hoursAtRequestedTime(row, r.date, r.time, nowMs);
        if (listedOpen === false) continue;
        if (listedOpen === true) base._listedOpenTime = r.time;
      }
      const editorial = typeof row.editorial === "string" ? row.editorial.trim().replace(/\s+/g, " ") : "";
      const firstSentence = editorial.match(/^[\s\S]+?[.!?](?=\s+[A-Z]|$)/)?.[0] || editorial;
      base.detail = firstSentence.length <= 180 ? firstSentence || null : null;
      base.priceLevel = priceLevelOf(row.signals?.priceNum);
    }
    if (partner) {
      if (wantsSlot) {
        if (r.party > partner.max_party) continue;
        if (r.recommend && partner.booking_mode === "request") {
          cands.push({ ...base, path: "wayfind", _requestOnly: true });
          continue;
        }
        let open;
        try { open = await repository.slots(row.place_id, r.date, r.party); } catch { continue; } // can not verify: not offered
        const times = [...new Set((open || []).map(normSlot).filter(Boolean))].filter((t) => Math.abs(mins(t) - wantedMinutes) <= FIND_SLOT_WINDOW_MINUTES).sort();
        if (!times.length) continue;
        const closestTime = times.reduce((a, b) => Math.abs(mins(b) - wantedMinutes) < Math.abs(mins(a) - wantedMinutes) ? b : a);
        cands.push({ ...base, path: "wayfind", times, _closestTime: closestTime, _slotGap: Math.abs(mins(closestTime) - wantedMinutes) });
      } else cands.push({ ...base, path: "wayfind", _requestOnly: partner.booking_mode === "request" });
    } else if (hasLink) cands.push({ ...base, path: "opentable" });
    else cands.push({ ...base, path: "none" });
  }
  const unknownSlotGap = FIND_SLOT_WINDOW_MINUTES + 1;
  cands.sort((a, b) => (r.recommend ? (a._slotGap ?? unknownSlotGap) - (b._slotGap ?? unknownSlotGap) : 0)
    || Number(BOOKABLE.has(b.path)) - Number(BOOKABLE.has(a.path))
    || (r.recommend ? Number(Boolean(b._listedOpenTime)) - Number(Boolean(a._listedOpenTime)) : 0)
    || (r.recommend ? Number(Boolean(b._cuisine)) - Number(Boolean(a._cuisine)) : 0)
    || (b.score ?? -1) - (a.score ?? -1) || a._d - b._d || (a.placeId < b.placeId ? -1 : 1));
  const bookable = r.recommend ? cands.filter((pick) => BOOKABLE.has(pick.path)) : [];
  // Never a dead end (owner 2026-12-09: "Italian in Sarasota tonight around 7 for two" answered "no online booking
  // options" while Wayfind lists Italian restaurants there; "it should not fail"). Bookable places still come
  // first and alone when there are any. When none can be booked online, the best matching restaurants are shown
  // with what they can honestly do (path "none": their phone and website), and `online: false` says so.
  // A booking list never offers a place it can not book (owner 2026-12-10: "I can't book Ford's Garage... here are
  // a few similar places", and every one of the three said "No online booking" and answered the same way when
  // tapped: "why would you even offer to book the table if you don't have the ability"). Outside recommendation
  // mode ("similar places" under a restaurant we can not book, the table list in chat) only bookable places come
  // back, and none at all is an honest answer. Recommendation mode keeps its labelled contact fallback above.
  const results = r.recommend ? (bookable.length ? bookable : cands) : cands.filter((pick) => BOOKABLE.has(pick.path));
  const picks = results.slice(0, FIND_MAX_PICKS).map(({ _d, _lat, _lng, _cuisine, _closestTime, _listedOpenTime, _slotGap, _requestOnly, ...pick }) => {
    if (!r.recommend) return pick;
    return {
      ...pick,
      requestOnly: _requestOnly === true,
      // For the chat's photo deck and map: where it is, how far, and the hours or time evidence on its own line.
      lat: Number.isFinite(_lat) ? _lat : null,
      lng: Number.isFinite(_lng) ? _lng : null,
      distanceMi: Number.isFinite(_d) ? Math.round(_d * 10) / 10 : null,
      status: _closestTime ? "open" : _listedOpenTime ? "open" : "unknown",
      statusLabel: _closestTime ? `${formatReserveTime(_closestTime)} was available when checked`
        : _listedOpenTime ? `Listed open at ${formatReserveTime(_listedOpenTime)}` : null,
      reasons: recommendationReasons({ closestTime: _closestTime, listedOpenTime: _listedOpenTime, distance: _d, cuisine: _cuisine, score: pick.score }),
    };
  });
  return r.recommend ? { ok: true, picks, online: picks.some((pick) => BOOKABLE.has(pick.path)) } : { ok: true, picks };
}
