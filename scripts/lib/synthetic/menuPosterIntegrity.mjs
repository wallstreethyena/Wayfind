// scripts/lib/synthetic/menuPosterIntegrity.mjs — pure contracts for the
// homepage poster menu synthetic.  Keep this free of browser/network code so
// the hermetic monitor guard can red-prove its decisions.
import { siteTodayStr } from "../../../lib/siteTime.js";
import { newYearsPosterYear, posterSeasonLive } from "../../../lib/posterSeasons.js";
import { snapRailCoord } from "./fixtures.mjs";
import { LIVE_POSTER_TYPE_CONFIG } from "../../../lib/liveEventPosterTypes.js";
import { PARTNER_COLLECTIONS } from "../../../lib/partnerCollections.js";
import { RAYS_POSTER, raysCampaignLive } from "../../../lib/raysWorldSeriesPoster.js";

// Some RAILS records never reach the homepage menu:
// `events` is retired into Night Out (`retiredInto`), `lunchcity` / `drive`
// were deliberately un-promoted by #1196 (`posterHidden: true`), and `chef`
// was hidden by the owner on 2026-09-10 (`posterHidden: true` — the record,
// the id, and Ron Duprat's seven picks all stay; only the tile comes off the
// track). `breakfast` is artStale as of 2026-12-28: the owner poster still
// reads BEST BREAKFAST PICKS, so that tile stays off the track until new art
// is pinned. The today poster stays on the track: its pixels say DO SOMETHING
// BETTER, not the old rail title.
// These are the approved tiles, with Halloween required only during
// its campaign. This explicit
// product contract catches both a disappeared tile and a quietly-added tile
// that has no monitored owner.
//
// WAS 18 UNTIL 2026-09-09, AND THAT COST A DAY.  #1196 was a Cindy
// creator-page PR.  Inside it, "Lunch in My City" and "Worth the Drive"
// "should no longer be promoted": both gained `posterHidden: true`,
// DaypartRail learned to honour the flag, and test-creator-pages gained
// assertions REQUIRING them to stay hidden.  This list was not touched.  So
// two guards asserted opposite things about the same two tiles, and the
// synthetic monitor failed on every scheduled run from 2026-09-08 18:25Z —
// masking a real continuation failure sitting in the same scenario.
//
// The list stays EXPLICIT on purpose: derived from RAILS it would happily
// lose an expectation the day someone hides a tile by accident, the failure it
// exists to catch.  What is new is that check-synthetic-monitor-hermetic.mjs
// now asserts this list equals DaypartRail's own visibility predicate over
// RAILS, so the product decision and the monitored contract cannot disagree
// silently again — changing one without the other fails the build.
export const EXPECTED_VISIBLE_POSTER_IDS = Object.freeze([
  "season", "today", "halloween", "trending", "eat", "beach", "family",
  "locals", "cindy", "tonight", "datenight", "break",
  "birthday", "blog", "augtober", "christmas", "newyear",
  // Grand Openings (owner 2026-12-10): on the track all year.
  "openings",
]);

// Optional synthetic tiles are product-owned too, but their presence depends
// on live context: sports appears only when a qualifying nearby event
// exists, sponsor tiles appear only inside an approved partner geo gate, and
// the Rays World Series poster (lib/raysWorldSeriesPoster.js, #1834) renders
// while its campaign is live and /api/rays-world-series reports incomplete.
// Derive ONLY this optional allowlist from the product registries so adding a
// new live-event type, partner collection, or campaign poster cannot make the
// monitor reject an intentionally-rendered tile. Static RAILS above stay
// explicit so a hidden core poster still red-proves immediately.
export const OPTIONAL_VISIBLE_POSTER_IDS = Object.freeze([
  ...Object.keys(LIVE_POSTER_TYPE_CONFIG).map((type) => `live-${type}`),
  ...PARTNER_COLLECTIONS.map((collection) => `sponsor-${collection.id}`),
  RAYS_POSTER.id,
]);

const asId = (value) => value == null ? "" : String(value);
const asName = (value) => String(value == null ? "" : value).trim();

/**
 * True when a captured /api/rails URL is the visitor-settled origin, not the
 * first-paint DEFAULT_CENTER seed. 2026-09-14: menu-poster-integrity captured
 * Parrish page-1 (Ryan's Coffee House at rank 3) then compared it to a
 * Sarasota DOM after granted GPS moved the rails — missingIds included
 * ChIJo_IdHf0lw4gRHDbQNKBRE84, totals flipped, hasMore never terminated.
 */
export function railsRequestMatchesOrigin(urlString, origin) {
  if (!origin || !Number.isFinite(Number(origin.lat)) || !Number.isFinite(Number(origin.lng))) return false;
  let url;
  try { url = new URL(String(urlString || ""), "https://www.gowayfind.com"); } catch { return false; }
  if (url.pathname !== "/api/rails" || url.searchParams.get("v") !== "2") return false;
  const lat = Number(url.searchParams.get("lat"));
  const lng = Number(url.searchParams.get("lng"));
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  if (Math.abs(lat - snapRailCoord(origin.lat)) > 0.011 || Math.abs(lng - snapRailCoord(origin.lng)) > 0.011) return false;
  const wantCity = String(origin.citySlug || origin.city || "").toLowerCase().split(",")[0].trim();
  const gotCity = String(url.searchParams.get("city") || "").toLowerCase().trim();
  if (wantCity && gotCity && gotCity !== wantCity) return false;
  return true;
}

/**
 * Compare the visible menu IDs with the monitored contract.
 *
 * Static RAILS are REQUIRED. Contextual live-event and sponsor tiles are
 * OPTIONAL but explicitly allowlisted from their product registries. Anything
 * else is still an unowned poster and fails exactly as before.
 */
export function posterMenuDiff(visibleIds, today, now = new Date()) {
  // Seasonal posters (Fall, Halloween, Christmas) are required inside their yearly
  // window and forbidden outside it. The windows are lib/posterSeasons.js, the same
  // table the homepage track filter reads (owner, 2026-10-14), so the monitor and the
  // product cannot disagree and no year-specific date lives here.
  const day = today || siteTodayStr(now);
  const newYearVisible = newYearsPosterYear(now) != null;
  const expected = EXPECTED_VISIBLE_POSTER_IDS.filter((id) => posterSeasonLive(id, day) && (id !== "newyear" || newYearVisible));
  const optional = OPTIONAL_VISIBLE_POSTER_IDS.filter((id) => id !== RAYS_POSTER.id || raysCampaignLive(day));
  const actual = Array.isArray(visibleIds) ? visibleIds.map(asId).filter(Boolean) : [];
  const actualSet = new Set(actual);
  const approvedSet = new Set([...expected, ...optional]);
  return {
    expected: [...expected],
    optional: [...optional],
    returned: actual,
    duplicateIds: actual.filter((id, index) => actual.indexOf(id) !== index),
    missingIds: expected.filter((id) => !actualSet.has(id)),
    optionalPresentIds: optional.filter((id) => actualSet.has(id)),
    extraIds: actual.filter((id) => !approvedSet.has(id)),
  };
}

/**
 * Read one v=2 /api/rails rail without pretending a compact first window is a
 * complete rail.  `total` and `hasMore` are required metadata: a missing field
 * is an error state, never permission to call a 12-card response "complete".
 */
export function railWindowFromCapturedPayload(payload, railId) {
  const data = payload && payload.covered === true && payload.data && typeof payload.data === "object"
    ? payload.data
    : null;
  const raw = data && data.places && Object.prototype.hasOwnProperty.call(data.places, railId)
    ? data.places[railId]
    : null;
  const ids = Array.isArray(raw) ? raw.map(asId).filter(Boolean) : [];
  const totalRaw = data && data.railTotals ? data.railTotals[railId] : undefined;
  const hasMoreRaw = data && data.railHasMore ? data.railHasMore[railId] : undefined;
  const page = data && data.railPage && data.railPage.railId === railId ? data.railPage : null;
  const offset = page && Number.isInteger(Number(page.offset)) && Number(page.offset) >= 0 ? Number(page.offset) : 0;
  const total = Number(totalRaw);
  const metadataPresent = Number.isInteger(total) && total >= 0 && typeof hasMoreRaw === "boolean";
  const metadataConsistent = metadataPresent
    && total >= offset + ids.length
    && hasMoreRaw === (offset + ids.length < total);
  const complete = metadataConsistent && offset === 0 && ids.length === total && hasMoreRaw === false;
  const trulyEmpty = complete && total === 0;
  return {
    railId,
    ids,
    offset,
    returnedCount: ids.length,
    expectedCount: metadataPresent ? total : null,
    hasMore: typeof hasMoreRaw === "boolean" ? hasMoreRaw : null,
    metadataPresent,
    metadataConsistent,
    complete,
    trulyEmpty,
    truncated: metadataPresent && offset + ids.length < total,
    placeIndex: data && data.placeIndex && typeof data.placeIndex === "object" ? data.placeIndex : {},
  };
}

/** Rehydrate the one captured v=2 window. Missing indexed rows are a contract failure. */
export function rowsForRailWindow(window) {
  const index = window && window.placeIndex && typeof window.placeIndex === "object" ? window.placeIndex : {};
  const rows = [];
  const missingRowIds = [];
  for (const id of window?.ids || []) {
    const row = index[id];
    if (!row || typeof row !== "object") missingRowIds.push(id);
    else rows.push(row);
  }
  return { rows, missingRowIds };
}

/**
 * Merge the browser-captured initial window and its real continuation pages.
 * This operates on response bodies already observed by Playwright; it never
 * issues a request itself. A repeat, a gap, or changing total is a failure,
 * rather than a reason to report a partly loaded rail as complete.
 */
export function mergeCapturedRailWindows(payloads, railId) {
  const windows = (Array.isArray(payloads) ? payloads : []).map((payload) => railWindowFromCapturedPayload(payload, railId));
  const expectedCounts = [...new Set(windows.map((window) => window.expectedCount).filter((n) => Number.isInteger(n)))];
  const expectedCount = expectedCounts.length === 1 ? expectedCounts[0] : null;
  const ids = [];
  const duplicateIds = [];
  const seen = new Set();
  const placeIndex = {};
  let metadataPresent = windows.length > 0;
  let metadataConsistent = windows.length > 0;
  for (const window of windows) {
    metadataPresent = metadataPresent && window.metadataPresent;
    metadataConsistent = metadataConsistent && window.metadataConsistent;
    Object.assign(placeIndex, window.placeIndex);
    for (const id of window.ids) {
      if (seen.has(id)) duplicateIds.push(id);
      else { seen.add(id); ids.push(id); }
    }
  }
  const missingRowIds = ids.filter((id) => !placeIndex[id] || typeof placeIndex[id] !== "object");
  const finalWindow = windows.at(-1) || null;
  const complete = metadataPresent
    && metadataConsistent
    && expectedCount !== null
    && expectedCounts.length === 1
    && duplicateIds.length === 0
    && missingRowIds.length === 0
    && ids.length === expectedCount
    && finalWindow?.hasMore === false;
  return {
    railId,
    windows,
    ids,
    returnedCount: ids.length,
    expectedCount,
    pageCount: windows.length,
    metadataPresent,
    metadataConsistent,
    totalChanged: expectedCounts.length > 1,
    duplicateIds,
    missingRowIds,
    placeIndex,
    complete,
    trulyEmpty: complete && expectedCount === 0,
    truncated: expectedCount !== null && ids.length < expectedCount,
    hasMore: finalWindow ? finalWindow.hasMore : null,
  };
}

/** Flatten a composer result (`[{ places }]`) into the rendered card contract. */
export function composedRows(rails) {
  return (Array.isArray(rails) ? rails : []).flatMap((rail) => Array.isArray(rail?.places) ? rail.places : []);
}

/** Backward-compatible name-only reconciliation for a legacy card DOM. */
export function reconcileRenderedCardNames(expectedRows, renderedNames) {
  return reconcileRenderedCards(expectedRows, (Array.isArray(renderedNames) ? renderedNames : []).map((name) => ({ name })));
}

/**
 * Reconcile rendered DOM cards with captured ids. Exact `data-place-id` is
 * authoritative. Name matching is retained only as an explicit failure-safe
 * fallback for an old DOM contract; duplicate names never get guessed into an
 * id.
 */
export function reconcileRenderedCards(expectedRows, renderedCards) {
  const rows = Array.isArray(expectedRows) ? expectedRows : [];
  const byName = new Map();
  for (const row of rows) {
    const name = asName(row?.name);
    const id = asId(row?.id);
    if (!name || !id) continue;
    const existing = byName.get(name) || [];
    existing.push(id);
    byName.set(name, existing);
  }
  const ambiguousNames = [...byName.entries()].filter(([, ids]) => new Set(ids).size !== 1).map(([name]) => name);
  const expectedIds = rows.map((row) => asId(row?.id)).filter(Boolean);
  const rendered = Array.isArray(renderedCards) ? renderedCards : [];
  const renderedIds = [];
  const unknownNames = [];
  const missingDomIds = [];
  for (const card of rendered) {
    const domId = asId(card?.id);
    const name = asName(card?.name);
    if (domId) { renderedIds.push(domId); continue; }
    missingDomIds.push(name || "(unnamed card)");
    const ids = byName.get(name);
    if (!ids || ids.length !== 1) unknownNames.push(name);
    else renderedIds.push(ids[0]);
  }
  const expectedSet = new Set(expectedIds);
  const renderedSet = new Set(renderedIds);
  return {
    expectedIds,
    renderedIds,
    renderedCount: rendered.length,
    ambiguousNames,
    missingDomIds,
    unknownNames,
    missingIds: expectedIds.filter((id) => !renderedSet.has(id)),
    extraIds: renderedIds.filter((id) => !expectedSet.has(id)),
    duplicateRenderedIds: renderedIds.filter((id, index) => renderedIds.indexOf(id) !== index),
  };
}

/** Pure UI-state contract used by the browser monitor's continuation wait. */
export function continuationUiSettled({ hasMore, buttonPresent, buttonDisabled, loadingLabel, visibleFailure }) {
  if (visibleFailure) return true;
  if (!hasMore) return true;
  return !!buttonPresent && !buttonDisabled && !loadingLabel;
}

/** True only when the final card surface carries exactly the expected IDs. */
export function exactRenderedIdSet(expectedIds, renderedIds) {
  const expected = Array.isArray(expectedIds) ? expectedIds.map(asId).filter(Boolean) : [];
  const rendered = Array.isArray(renderedIds) ? renderedIds.map(asId).filter(Boolean) : [];
  return rendered.length === expected.length
    && new Set(rendered).size === rendered.length
    && rendered.every((id) => expected.includes(id));
}

/**
 * Guide cards ride INSIDE place rails by owner rule (2026-10-08,
 * lib/railGuideSlot.js): the rail's third card, chosen because the guide covers
 * a place in the rail's own leading window (lib/guideDiscovery.js). They carry
 * `data-guide-id` (and `data-guide-matched-id`), never `data-place-id`.
 *
 * `cards` is every `.wf-place-card` in DOM order: `{ id, guideId, matchedId }`.
 * A card with neither id is still an unidentified card and still fails.
 * A guide is accepted only when it is the single guide, sits at the guide slot
 * (index 2, or last in a rail shorter than 2), and its matched place is one of
 * the rail's captured place ids (the product's own relevance evidence).
 */
export function partitionRailCards(cards, expectedPlaceIds) {
  const list = Array.isArray(cards) ? cards : [];
  const expected = new Set((Array.isArray(expectedPlaceIds) ? expectedPlaceIds : []).map(asId));
  const guides = [];
  const placeCards = [];
  const unidentified = [];
  // The guide slot is "third card of THE RAIL THE GUIDE RIDES IN" (lib/
  // railGuideSlot.js), not third of the poster. A composed poster (Eat,
  // Breakfast) is several rails, so `cards` (every card under the poster, DOM
  // order) is bucketed by each card's own `rail` (its nearest [data-rail]) and
  // the index is taken inside that bucket. Synthetic run 2026-10-14: Eat's guide
  // sat correctly third in its own later rail and was read as "index 8" because
  // the old check indexed the flattened list. A card with no `rail` shares one
  // anonymous bucket, which is the old single-rail behaviour.
  const railOf = (card) => String(card?.rail ?? "");
  const railLength = new Map();
  const railPosition = new Map();
  list.forEach((card) => railLength.set(railOf(card), (railLength.get(railOf(card)) || 0) + 1));
  list.forEach((card, index) => {
    const rail = railOf(card);
    const indexInRail = railPosition.get(rail) || 0;
    railPosition.set(rail, indexInRail + 1);
    const guideId = asId(card?.guideId);
    const id = asId(card?.id);
    if (guideId && !id) guides.push({ guideId, matchedId: asId(card?.matchedId), index, rail, indexInRail, railLength: railLength.get(rail) });
    else if (id) placeCards.push({ id, name: card?.name });
    else unidentified.push(asName(card?.name) || "(unnamed card)");
  });
  return {
    placeCards,
    guides,
    unidentified,
    guideCount: guides.length,
    guideMisplaced: guides.filter((g) => g.indexInRail !== Math.min(2, Math.max(0, g.railLength - 1))).map((g) => g.guideId),
    guideUnmatched: guides.filter((g) => !g.matchedId || !expected.has(g.matchedId)).map((g) => g.guideId),
  };
}
