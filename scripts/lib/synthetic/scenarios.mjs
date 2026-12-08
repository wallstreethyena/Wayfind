// scripts/lib/synthetic/scenarios.mjs — THE SCENARIO DEFINITIONS, as data.
//
// Adding a flow to synthetic monitoring is adding an entry to SCENARIOS below,
// never new plumbing in the runner. scripts/run-synthetic-monitor.mjs is the
// only thing that ever executes these against a real base URL; this file is
// imported by BOTH the runner and scripts/check-synthetic-monitor-hermetic.mjs
// (the guard), so it must stay side-effect-free at import time — no network,
// no browser launch, no process.env read for a verdict. Every `run(ctx)` below
// only touches the network when the RUNNER calls it, never at import.
//
// THE ctx CONTRACT each scenario's run(ctx) receives (constructed by the
// runner; see scripts/run-synthetic-monitor.mjs for the real implementation):
//   ctx.baseUrl          - e.g. "https://www.gowayfind.com"
//   ctx.ok(name, cond, expected, actual) -> boolean
//       Records one assertion. `expected`/`actual` must never carry a raw
//       credential, PID, or query string — pass shapes/booleans/counts/text
//       snippets only. This is enforced structurally by the hermetic guard
//       reading each scenario's SOURCE for the string "search" (see below).
//   ctx.note(text)        - non-assertion context, always recorded
//   ctx.openPage({viewport, origin}) -> Promise<Page> (Playwright), console/network
//       failures auto-captured onto the evidence bundle by the runner.
//       `origin` overrides the default Sarasota GPS pin (lat/lng/citySlug).
//   ctx.fetchJson(pathOrUrl, opts) -> Promise<{status, ok, url, json, text}>
//       Node fetch relative to baseUrl. Network failures (status>=400, or a
//       thrown network error) are auto-recorded onto the evidence bundle.
//       opts.redirect: "follow" (default) | "manual".
//
// A scenario throwing is caught by the runner and recorded as one failing
// assertion named "scenario did not throw" — it does not abort the run.
import { STABLE_PLACE_ID, SARASOTA, ORLANDO, PARRISH, RYANS_COFFEE_HOUSE } from "./fixtures.mjs";
import {
  EXPECTED_VISIBLE_POSTER_IDS,
  posterMenuDiff,
  railWindowFromCapturedPayload,
  rowsForRailWindow,
  mergeCapturedRailWindows,
  composedRows,
  reconcileRenderedCards,
  partitionRailCards,
  exactRenderedIdSet,
  railsRequestMatchesOrigin,
} from "./menuPosterIntegrity.mjs";
import { splitBreakfastRails } from "../../../lib/breakfastRails.js";
import { composeWorthEatingRails } from "../../../lib/worthEatingRails.js";
import { FALL_CARD_IDS, fallSkinLive } from "../../../lib/fallSkin.js";
import { siteTodayStr } from "../../../lib/siteTime.js";
import { floridaVenueVerdict } from "../../../lib/floridaVenue.js";

/**
 * HOW LONG THE HOMEPAGE MAY TAKE TO SHOW ITS FIRST REAL PLACE CARD.
 *
 * Not a guess. Measured against production on 2026-09-06: the poster grid
 * (.wf8-tile) paints at ~1s and the .wf-place-card rails at 2.4-2.9s, because
 * the cards wait on /api/rails. A cold rail cache cell answers in 4-6s. The
 * client's own give-up points sit above that: DaypartRail budgets 10s and
 * /api/rails carries maxDuration 12.
 *
 * 8s therefore sits above every healthy value we have measured and below the
 * point where the app itself stops waiting — so a failure here means the page
 * genuinely did not deliver a card, never that the monitor looked too early.
 */
export const HOMEPAGE_CARD_BUDGET_MS = 8000;

/**
 * Is this google.com/maps anchor a NAVIGATION link (a defect on an Apple Maps
 * page) rather than a Google photo attribution? Google requires its credit
 * ("Google Maps") beside every Google photo. The event page shows such photos
 * on its nearby place cards (.wf-place-card-media), each credited through
 * PhotoCreditLink, and on the hero ([data-event-hero-credit]). Both are credits.
 * 2026-11-14/15: the probe only knew the hero and so failed 3 runs in a row on
 * 8 card credits while the page was correct. Anything else (a "Directions"
 * link, a card-media link that is not the credit) still counts.
 */
export function isGoogleNavigationLink({ inHeroCredit = false, inCardMedia = false, text = "" } = {}) {
  if (inHeroCredit) return false;
  const visible = String(text).replace(/\(opens in a new tab\)/i, "").trim();
  if (inCardMedia && /^Google Maps$/i.test(visible)) return false;
  return true;
}

/** Bounded wait for a visible card's media to settle (see place-card-controls). */
export const CARD_MEDIA_WAIT_MS = 8000;
/** Bounded wait for the four card buttons to finish layout at 390px (see mobile-390). */
export const CARD_CONTROL_WAIT_MS = 8000;
export const CARD_CONTROL_KEYS = Object.freeze(["save", "like", "dislike", "share"]);

/**
 * How many of the four card buttons have a real box. A content-visibility
 * skip reports width 0 and height 0 for every button at once. That is not
 * the same as the buttons being absent from the page.
 */
export function visibleControlCount(sizes) {
  return CARD_CONTROL_KEYS.filter((k) => {
    const box = sizes && sizes[k];
    return !!box && box.width > 0 && box.height > 0;
  }).length;
}
export const CARD_MEDIA_TERMINAL = Object.freeze(new Set(["image", "monogram", "unavailable"]));

/**
 * Classify a card's media snapshot. "loading" (placeholder still up) and "none"
 * (no media element at all) are the two non-terminal states; only "loading"
 * after the bounded wait is a stuck loader, and both fail the scenario.
 * @param {{imageLoaded?:boolean, monogram?:boolean, unavailable?:boolean, loading?:boolean}} snap
 */
export function classifyCardMedia(snap) {
  const s = snap || {};
  if (s.imageLoaded) return "image";
  if (s.monogram) return "monogram";
  if (s.unavailable) return "unavailable";
  if (s.loading) return "loading";
  return "none";
}

export const REQUIRED_FLOWS = Object.freeze([
  "homepage",
  "rails-render-cards",
  "place-card-controls",
  "today",
  "night-out",
  "fall",
  "events",
  "event-apple-maps",
  "save-share-actions",
  "itinerary-actions",
  "book-links",
  "location-behavior",
  "mobile-390",
  "menu-poster-integrity",
  "surface-parity-cafes",
  "florida-only-events",
]);

/**
 * A response body looks like a soft-404 — CLAUDE.md's exact WeGoTrip lesson:
 * "HTTP 200 ... the body was a soft-404 (`<title>404 Error</title>`, 'there
 * is no such page')". A status-code check alone misses this; this looks at
 * the CALL'S BODY. Pure, hermetically testable with both a positive control
 * (this literal fixture) and a negative one (an ordinary page).
 * @param {string} bodyText
 */
export function looksLikeSoft404(bodyText) {
  const t = String(bodyText == null ? "" : bodyText).toLowerCase();
  return (
    /<title>[^<]*404[^<]*<\/title>/.test(t) ||
    /\bpage not found\b/.test(t) ||
    /\bno such page\b/.test(t) ||
    /\b404 error\b/.test(t) ||
    /\bthere is no such page\b/.test(t)
  );
}

/** True when a place/event JSON row has the minimum shape a real card needs. */
export function looksLikeRealPlaceRow(row) {
  if (!row || typeof row !== "object") return false;
  const id = row.id != null ? String(row.id) : "";
  const name = row.name != null ? String(row.name).trim() : "";
  const lat = Number(row.lat);
  const lng = Number(row.lng);
  return id.length > 0 && name.length > 0 && Number.isFinite(lat) && Number.isFinite(lng);
}

/** Extract the first non-empty rail's item array from a windowRailAnswer()-shaped envelope. */
export function firstNonEmptyRailItems(body) {
  const rails = body && Array.isArray(body.rails) ? body.rails : [];
  for (const rail of rails) {
    const items = Array.isArray(rail.places) ? rail.places : (Array.isArray(rail.cards) ? rail.cards : null);
    if (items && items.length > 0) return { rail, items };
  }
  return null;
}

/** THE SAME same-origin proof scripts/surface-parity-audit.mjs's browser
 * level uses (toFixed(4) exact match, the real client's own precision —
 * app/home.js's inv=1 fetch sends `center.lat.toFixed(4)`) — for the
 * /api/places/search?inv=1 endpoint, which lib/synthetic/menuPosterIntegrity
 * .js's railsRequestMatchesOrigin does not cover (that one is /api/rails
 * only). Pure; no network. */
export function invRequestMatchesOrigin(urlString, origin, cat, sub) {
  if (!origin || !Number.isFinite(Number(origin.lat)) || !Number.isFinite(Number(origin.lng))) return false;
  let url;
  try { url = new URL(String(urlString || ""), "https://www.gowayfind.com"); } catch { return false; }
  if (url.pathname !== "/api/places/search" || url.searchParams.get("inv") !== "1") return false;
  if (cat && url.searchParams.get("cat") !== cat) return false;
  const gotSub = url.searchParams.get("sub") || "all";
  if (sub && gotSub !== sub) return false;
  const lat = Number(url.searchParams.get("lat"));
  const lng = Number(url.searchParams.get("lng"));
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return false;
  return Number(lat.toFixed(4)) === Number(Number(origin.lat).toFixed(4)) && Number(lng.toFixed(4)) === Number(Number(origin.lng).toFixed(4));
}

// /api/viator/go?q=... WITHOUT &product= or &intent=search is the one shape
// that reaches resolveProduct() -> providerSpendAllow("viator") + a real
// Partner API call (app/api/viator/go/route.js). The "book-links" scenario
// below fires every 30 minutes from CI, forever, so picking that shape up
// would spend the metered Viator ledger on a schedule, not a click — exactly
// the leak an audit flagged 2026-09-23 (WayfindSyntheticMonitor hitting a
// spend-capable link would be up to ~1,440 calls/month against a 1,000/month
// cap). No page actually renders this shape today (lib/affiliates.
// experienceGoUrl always appends &intent=search; the only bare ?product=
// links are the no-spend exact-product passthrough), but this scenario must
// not go looking for it even if one appears later — the route ALSO refuses
// to spend for this UA as a backstop (isSyntheticMonitor in
// app/api/viator/go/route.js), so this filter is belt-and-braces, not the
// only thing standing between the monitor and the ledger.
export function isSpendRiskyViatorGo(href) {
  if (!/^\/api\/viator\/go\?/.test(String(href || ""))) return false;
  let qs;
  try { qs = new URLSearchParams(String(href).split("?")[1] || ""); } catch { return true; }
  if (qs.get("product")) return false;
  if (qs.get("intent") === "search") return false;
  return !!qs.get("q");
}

/** Prefer hrefs that are not spend-risky; fall back to the full list only when every candidate is risky. */
export function pickBookLinkCandidates(hrefs, note) {
  const all = Array.isArray(hrefs) ? hrefs : [];
  const safe = all.filter((h) => !isSpendRiskyViatorGo(h));
  if (safe.length < all.length && typeof note === "function") {
    note(`book-links: skipped ${all.length - safe.length} spend-risky /api/viator/go?q= link(s) without &product=/&intent=search`);
  }
  return safe.length ? safe : all;
}

// book-links used to sample the home page's /api/*/go links once, 1.5s after
// domcontentloaded. Live probe 2026-10-15 (6 loads of www.gowayfind.com): zero
// CTAs and zero .wf-place-card until the rails mount, first CTA at 2.6-4.8s
// (one load also saw a mid-hydration navigation error). A slow load therefore
// sampled an empty surface, then the 1s-wait events fallback was equally early,
// and the scenario reported "no Book CTA found" (seen 2026-10-14 and 10-15 in
// --all runs, never alone). Wait, bounded, for the CTAs to mount. A page with
// truly zero CTAs still returns [] after the full bound, so the scenario still
// fails there.
export const BOOK_CTA_WAIT_MS = 12000;
export const BOOK_CTA_FALLBACK_WAIT_MS = 8000;
export const BOOK_CTA_POLL_MS = 250;

/**
 * Poll `page` until at least one go-route link is in the DOM or maxMs elapses.
 * `now` / `sleep` are injectable so the guard can run it on a virtual clock.
 * @param {{evaluate: Function, waitForTimeout?: Function}} page
 * @param {string} patternSource RegExp source for the go-route href
 * @param {{maxMs?:number, pollMs?:number, now?:()=>number, sleep?:(ms:number)=>Promise<any>}} [opts]
 * @returns {Promise<string[]>} hrefs ([] when none mounted within maxMs)
 */
export async function waitForBookCtaHrefs(page, patternSource, opts = {}) {
  const maxMs = opts.maxMs ?? BOOK_CTA_WAIT_MS;
  const pollMs = opts.pollMs ?? BOOK_CTA_POLL_MS;
  const now = opts.now || Date.now;
  const sleep = opts.sleep || ((ms) => page.waitForTimeout(ms));
  const t0 = now();
  let hrefs = [];
  for (;;) {
    hrefs = await page.evaluate((src) => {
      const rx = new RegExp(src);
      return [...document.querySelectorAll("a[href]")].map((a) => a.getAttribute("href")).filter((h) => h && rx.test(h));
    }, patternSource).catch(() => []);
    if (hrefs.length || now() - t0 >= maxMs) return hrefs;
    await sleep(pollMs);
  }
}

/**
 * The first cards a visitor sees are NOT final: the page first paints for its
 * default centre (Parrish: the "theme-parks-flagship" rail) and re-renders the
 * same slots ~0.2-1.5s later once geolocation lands (Sarasota: the Viator
 * tours rail). A tap inside that window saves the card that is about to be
 * replaced, so the visible Save never flips (live 2026-10-14, save-share-actions:
 * "got {ariaPressed:false, text:'Save'}") - and, because that save went through
 * the place-card path, the one-time signup offer (app/home.js
 * offerAccountAfterSave) then opened over the next click. Neither is a product
 * regression; the monitor tapped before the page settled.
 *
 * Pure: `samples` is [{t, key}] (key = the first cards' identities). True when
 * the key has not changed for at least `quietMs` up to the last sample.
 * @param {Array<{t:number,key:string}>} samples
 * @param {number} quietMs
 */
export function cardWindowIsStable(samples, quietMs) {
  if (!Array.isArray(samples) || samples.length < 2) return false;
  const last = samples[samples.length - 1];
  if (!last || !last.key) return false;
  let since = last.t;
  for (let i = samples.length - 2; i >= 0 && samples[i].key === last.key; i--) since = samples[i].t;
  return last.t - since >= quietMs;
}

export const CARD_WINDOW_QUIET_MS = 1200;
export const CARD_WINDOW_MAX_WAIT_MS = 8000;
// app/home.js offerAccountAfterSave opens the sign-in sheet 1200ms after the
// FIRST anonymous place-card save on a device. 1600ms = that timer + margin.
export const SIGNUP_OFFER_SETTLE_MS = 1600;

/** Wait (bounded) until the first three cards stop changing identity. */
async function waitForStableCardWindow(page) {
  const t0 = Date.now();
  const samples = [];
  while (Date.now() - t0 < CARD_WINDOW_MAX_WAIT_MS) {
    const key = await page.evaluate(() =>
      [...document.querySelectorAll(".wf-place-card")].slice(0, 3)
        .map((c) => (c.querySelector(".wf-place-card-save") || c).getAttribute("aria-label") || "").join("|")
    ).catch(() => "");
    samples.push({ t: Date.now(), key });
    if (cardWindowIsStable(samples, CARD_WINDOW_QUIET_MS)) return true;
    await page.waitForTimeout(100);
  }
  return false;
}

/** Close the one-time signup offer if it is open. Returns whether it was. */
async function closeSignupOffer(page) {
  const email = page.locator("#wf-auth-email");
  if (!(await email.count()) || !(await email.first().isVisible().catch(() => false))) return false;
  await page.getByRole("dialog").getByRole("button", { name: "Close" }).first().click({ timeout: 3000 }).catch(() => page.keyboard.press("Escape"));
  await page.waitForTimeout(400);
  return true;
}

async function toggledAfterClick(locator) {
  const read = () => locator.evaluate((el) => ({
    ariaPressed: el.getAttribute("aria-pressed"),
    cls: el.className,
    text: el.textContent,
  }));
  const before = await read();
  await locator.click();
  await locator.page().waitForTimeout(350);
  const after = await read();
  const changed = before.ariaPressed !== after.ariaPressed || before.cls !== after.cls || before.text !== after.text;
  return { changed, before, after };
}

// The Breakfast and Actually Worth Eating posters are special: each receives
// the shared compact /api/rails response, then composes it into several
// visible rails.  This observer keeps the browser response as the source of
// truth — it makes no second data request and therefore cannot compare a card
// to a different cache generation.
async function dismissBlockingChrome(page) {
  const giveaway = page.getByRole("dialog", { name: "Wayfind giveaway" });
  if (await giveaway.count()) {
    await giveaway.getByRole("button", { name: "Close" }).click().catch(() => {});
  }
}

async function verifyComposedPoster({ ctx, page, payload, posterId, dataRailId, railPrefix, compose, componentSelectors, origin = null, requiredIds = [] }) {
  const initialWindow = railWindowFromCapturedPayload(payload, dataRailId);
  ctx.ok(`${posterId}: paging metadata is present on the captured /api/rails response`, initialWindow.metadataPresent, "total + hasMore", {
    total: initialWindow.expectedCount, hasMore: initialWindow.hasMore,
  });
  ctx.ok(`${posterId}: initial paging metadata is internally consistent`, initialWindow.metadataConsistent, "consistent", {
    returned: initialWindow.returnedCount, total: initialWindow.expectedCount, hasMore: initialWindow.hasMore,
  });

  await dismissBlockingChrome(page);
  const tile = page.locator(`.wf8-tile[data-id="${posterId}"] .wf8-tlink`).first();
  ctx.ok(`${posterId}: its poster remains an interactive tile`, await tile.count() === 1, "one tile link/button", await tile.count());
  if (await tile.count()) await tile.click();

  // The lazy composer has either mounted its named sections, produced a real
  // card rail, or reached an explicit error.  Waiting on one of those states
  // prevents a fast, empty pre-hydration snapshot from becoming a false green.
  const terminal = await page.waitForFunction(({ prefix, selectors }) => {
    const root = document.querySelector(".wf8-menusec");
    if (!root) return false;
    const text = root.innerText || "";
    const hasCards = root.querySelectorAll(`[data-rail^="${prefix}"] .wf-place-card`).length > 0;
    const hasComponent = selectors.some((selector) => !!root.querySelector(selector));
    const error = /couldn['’]t reach|try again|still ranking|more places didn['’]t load/i.test(text);
    return hasCards || hasComponent || error;
  }, { prefix: railPrefix, selectors: componentSelectors }, { timeout: 18000 }).then(() => true, () => false);
  ctx.ok(`${posterId}: its post-click card surface settled (cards, a complete empty, or a visible failure)`, terminal, "settled within 18s", terminal ? "settled" : "not settled");

  // Use the ACTUAL continuation affordance a reader sees.  The continuation
  // response is captured from that click in this same browser/context; no
  // direct fetch is made and no provider call is added.  A healthy >12 rail
  // must therefore reach its full metadata total rather than fail merely for
  // being deliberately compact on first paint.
  const capturedPayloads = [payload];
  let nextWindow = initialWindow;
  let continuationSteps = 0;
  while (nextWindow.hasMore === true && continuationSteps < 20) {
    const more = page.getByRole("button", { name: "Show more ranked places" }).first();
    const hasMoreButton = await more.count() === 1;
    ctx.ok(`${posterId}: a real continuation control is available while paging metadata says more`, hasMoreButton, "Show more ranked places button", hasMoreButton ? "present" : "absent");
    if (!hasMoreButton) break;
    const expectedOffset = nextWindow.returnedCount;
    await dismissBlockingChrome(page);
    const continuationResponse = page.waitForResponse((response) => {
      try {
        const url = new URL(response.url());
        return url.pathname === "/api/rails"
          && url.searchParams.get("v") === "2"
          && url.searchParams.get("rail") === dataRailId
          && Number(url.searchParams.get("offset")) === expectedOffset
          && (!origin || railsRequestMatchesOrigin(response.url(), origin));
      } catch { return false; }
    }, { timeout: 18000 }).catch(() => null);
    // Arm this BEFORE the click. A normal button immediately after
    // response.json() can still be the pre-merge button; observing the loading
    // transition stops the next loop from clicking it twice against stale UI.
    const loadingSeen = page.waitForFunction(() => {
      const root = document.querySelector(".wf8-menusec");
      const text = root?.innerText || "";
      const button = [...(root?.querySelectorAll("button") || [])]
        .find((candidate) => /show more ranked places|loading more places/i.test(candidate.textContent || ""));
      return /couldn['’]t reach|try again|more places didn['’]t load/i.test(text)
        || !!button && (button.disabled || /loading more places/i.test(button.textContent || ""));
    }, undefined, { timeout: 5000 }).then(() => true, () => false);
    await more.click();
    const response = await continuationResponse;
    ctx.ok(`${posterId}: clicking continuation produced its matching browser network response`, !!response, `rail=${dataRailId}, offset=${expectedOffset}`, response ? response.status() : "not captured");
    if (!response) break;
    const nextPayload = await response.json().catch(() => null);
    ctx.ok(`${posterId}: continuation response is a healthy covered rail payload`, response.status() === 200 && !!nextPayload && nextPayload.covered === true && !!nextPayload.data && nextPayload.failed !== true, "200 covered data payload", {
      status: response.status(), covered: nextPayload?.covered, failed: nextPayload?.failed,
    });
    if (!nextPayload || response.status() !== 200 || nextPayload.covered !== true || !nextPayload.data || nextPayload.failed === true) break;
    capturedPayloads.push(nextPayload);
    // The route's offset is the number of rows already delivered.  Reading it
    // back from the merged capture catches a response that repeats page one.
    const merged = mergeCapturedRailWindows(capturedPayloads, dataRailId);
    nextWindow = { ...railWindowFromCapturedPayload(nextPayload, dataRailId), returnedCount: merged.returnedCount };
    const didShowLoading = await loadingSeen;
    ctx.note(`menu-poster-integrity ${posterId}: continuation ${continuationSteps + 1} loading lifecycle observed=${didShowLoading}`);
    // Response bodies are not rendered cards.  After every captured page wait
    // for the merged source's current exact card set before another click can
    // be considered safe.  This is usually the decisive state change (and is
    // necessarily so for the card-13 regression); if a page adds only rows a
    // composer correctly rejects, the button-state wait below remains the
    // observable continuation contract.
    const partialExpectedIds = composedRows(compose(rowsForRailWindow(merged).rows)).map((row) => String(row?.id || "")).filter(Boolean);
    const mergedRenderApplied = await page.waitForFunction(({ prefix, expectedIds }) => {
      const root = document.querySelector(".wf8-menusec");
      const text = root?.innerText || "";
      if (/couldn['’]t reach|try again|more places didn['’]t load/i.test(text)) return true;
      const ids = [...(root?.querySelectorAll(`[data-rail^="${prefix}"] .wf-place-card`) || [])]
        .map((card) => card.getAttribute("data-place-id") || "")
        .filter(Boolean);
      return ids.length === expectedIds.length && new Set(ids).size === ids.length && ids.every((id) => expectedIds.includes(id));
    }, { prefix: railPrefix, expectedIds: partialExpectedIds }, { timeout: 12000 }).then(() => true, () => false);
    ctx.ok(`${posterId}: the captured continuation was applied to the current merged DOM card set`, mergedRenderApplied, "merged data-place-id set or visible failure", mergedRenderApplied);
    if (nextWindow.hasMore === true) {
      const nextControlSettled = await page.waitForFunction(() => {
        const root = document.querySelector(".wf8-menusec");
        const text = root?.innerText || "";
        if (/couldn['’]t reach|try again|more places didn['’]t load/i.test(text)) return true;
        const button = [...(root?.querySelectorAll("button") || [])]
          .find((candidate) => /show more ranked places|loading more places/i.test(candidate.textContent || ""));
        return !!button && !button.disabled && !/loading more places/i.test(button.textContent || "");
      }, undefined, { timeout: 12000 }).then(() => true, () => false);
      ctx.ok(`${posterId}: continuation control settled back to an enabled next-page state`, nextControlSettled, "enabled Show more ranked places or visible failure", nextControlSettled);
    }
    continuationSteps++;
  }
  ctx.ok(`${posterId}: paging reached a terminal response before the monitor safety cap`, nextWindow.hasMore !== true, "hasMore=false", {
    hasMore: nextWindow.hasMore, continuationSteps,
  });
  const mergedWindow = mergeCapturedRailWindows(capturedPayloads, dataRailId);
  ctx.ok(`${posterId}: all captured paging metadata agrees on one total`, !mergedWindow.totalChanged, "one stable total", mergedWindow.totalChanged ? "changed total" : mergedWindow.expectedCount);
  ctx.ok(`${posterId}: browser-captured pages are complete, never truncated`, mergedWindow.complete, "all ids through total, final hasMore=false", {
    returned: mergedWindow.returnedCount, total: mergedWindow.expectedCount, hasMore: mergedWindow.hasMore,
    pages: mergedWindow.pageCount, duplicateIds: mergedWindow.duplicateIds, missingRowIds: mergedWindow.missingRowIds,
  });
  const source = rowsForRailWindow(mergedWindow);
  ctx.ok(`${posterId}: every returned place id resolves in the merged same-browser placeIndex`, source.missingRowIds.length === 0, "0 missing indexed rows", source.missingRowIds);
  const expectedRows = composedRows(compose(source.rows));
  const expectedIds = expectedRows.map((row) => String(row?.id || "")).filter(Boolean);
  for (const id of requiredIds) {
    ctx.ok(`${posterId}: required place ${id} is in the composed source for this origin`, expectedIds.includes(id), id, expectedIds.includes(id) ? "present" : "missing");
  }
  // Do not inspect a just-received response and call it rendered.  The React
  // merge happens asynchronously after response.json(); wait until the final
  // exact DOM identity set is present, or until a reader-visible error says why
  // it could not happen. This is the card-13 proof for a >12 rail.
  const finalRenderSettled = await page.waitForFunction(({ prefix, expectedIds }) => {
    const root = document.querySelector(".wf8-menusec");
    const text = root?.innerText || "";
    if (/couldn['’]t reach|try again|more places didn['’]t load/i.test(text)) return true;
    const ids = [...(root?.querySelectorAll(`[data-rail^="${prefix}"] .wf-place-card`) || [])]
      .map((card) => card.getAttribute("data-place-id") || "")
      .filter(Boolean);
    return ids.length === expectedIds.length
      && new Set(ids).size === ids.length
      && ids.every((id) => expectedIds.includes(id));
  }, { prefix: railPrefix, expectedIds }, { timeout: 15000 }).then(() => true, () => false);
  ctx.ok(`${posterId}: final DOM card ids settled to the fully merged source (including card 13 when present)`, finalRenderSettled, "exact final data-place-id set or visible failure", finalRenderSettled);

  const surface = await page.evaluate(({ prefix }) => {
    const root = document.querySelector(".wf8-menusec");
    if (!root) return { cards: [], busy: false, error: true, text: "missing menu" };
    const cards = [...root.querySelectorAll(`[data-rail^="${prefix}"] .wf-place-card`)];
    const renderedCards = cards.map((card) => ({
      id: card.getAttribute("data-place-id") || "",
      guideId: card.getAttribute("data-guide-id") || "",
      matchedId: card.getAttribute("data-guide-matched-id") || "",
      rail: card.closest("[data-rail]")?.getAttribute("data-rail") || "",
      name: (card.querySelector(".wf-place-card-name")?.textContent || "").trim(),
    }));
    const text = root.innerText || "";
    return {
      cards: renderedCards,
      busy: !!root.querySelector('[aria-busy="true"]'),
      error: /couldn['’]t reach|try again|more places didn['’]t load/i.test(text),
      text: text.slice(0, 220),
    };
  }, { prefix: railPrefix });
  ctx.ok(`${posterId}: no loading state remains after the source settled`, !surface.busy, false, surface.busy);
  ctx.ok(`${posterId}: no ranking/load error is presented as cards`, !surface.error, false, surface.error ? surface.text : "none");

  // Guide cards are an owned product insert (lib/railGuideSlot.js), identified
  // by data-guide-id. Split them off first; anything with NEITHER id still
  // reaches the data-place-id checks below and fails.
  const partition = partitionRailCards(surface.cards, expectedRows.map((row) => String(row?.id || "")).filter(Boolean));
  ctx.ok(`${posterId}: at most one guide card, at the rail's guide slot, matched to a place in this rail`, partition.guideCount <= 1 && partition.guideMisplaced.length === 0 && partition.guideUnmatched.length === 0, "0-1 data-guide-id card at index 2 whose matched place is in the captured rail", { guides: partition.guides });
  const reconciliation = reconcileRenderedCards(expectedRows, surface.cards.filter((card) => !(card.guideId && !card.id)));
  ctx.ok(`${posterId}: every rendered card exposes an exact data-place-id`, reconciliation.missingDomIds.length === 0, "0 cards without data-place-id", reconciliation.missingDomIds);
  ctx.ok(`${posterId}: every rendered card maps to a captured place id`, reconciliation.unknownNames.length === 0, "0 unknown fallback card names", reconciliation.unknownNames);
  ctx.ok(`${posterId}: rendered cards exactly match the captured response's composed ids`, reconciliation.missingIds.length === 0 && reconciliation.extraIds.length === 0 && reconciliation.duplicateRenderedIds.length === 0, "no missing, extra, or duplicate ids", {
    missingIds: reconciliation.missingIds,
    extraIds: reconciliation.extraIds,
    duplicateIds: reconciliation.duplicateRenderedIds,
  });
  ctx.ok(`${posterId}: an empty card surface is accepted only for a truly complete empty source`, expectedRows.length > 0 || mergedWindow.trulyEmpty, "cards, or total=0 + hasMore=false", {
    expectedCards: expectedRows.length,
    total: mergedWindow.expectedCount,
    hasMore: mergedWindow.hasMore,
  });

  // Notes are persisted into failure evidence.  They are deliberately ids and
  // counts only: enough to diagnose a missing/extra card without a raw URL,
  // place payload, query string, or any provider credential.
  ctx.note(`menu-poster-integrity ${posterId}: expected(total)=${mergedWindow.expectedCount ?? "missing"}; returned(merged)=${mergedWindow.returnedCount}; composedExpected=${expectedRows.length}; rendered=${reconciliation.renderedCount}; pages=${mergedWindow.pageCount}; missingIds=${JSON.stringify(reconciliation.missingIds)}; extraIds=${JSON.stringify(reconciliation.extraIds)}`);
}

export const SCENARIOS = [
  // ── 1. homepage ──────────────────────────────────────────────────────────
  {
    id: "homepage",
    flow: "homepage",
    name: "Homepage renders a populated card surface",
    description: "GET / renders real place cards, not an empty shell and not a soft-404 body.",
    async run(ctx) {
      const page = await ctx.openPage({ viewport: { width: 1280, height: 900 } });
      const url = ctx.baseUrl + "/";
      const startedAt = Date.now();
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
      ctx.setUrl(url);

      let visible = false;
      try {
        await page.locator(".wf-place-card, .wf8-tile").first().waitFor({ state: "visible", timeout: 20000 });
        visible = true;
      } catch {}
      ctx.ok("a place card or tile becomes visible within 20s", visible, "visible", visible ? "visible" : "not visible");

      // ── WAIT FOR THE CARD, DO NOT SLEEP AND HOPE (2026-09-06) ───────────
      // A fixed sleep used to stand here, followed by the card count, and it
      // made this check a coin flip on a page that was working.
      //
      // MEASURED against production, 2026-09-06. The poster grid (.wf8-tile)
      // paints at ~0.9s. The .wf-place-card rails paint at 0.84-1.4s when the
      // reader's rail cache cell is WARM, and at ~2.7s when it is cold, since
      // the cards wait on /api/rails and a cold cell costs that route 4-6s to
      // rebuild. The visibility wait above is satisfied by whichever surface
      // comes FIRST — the tile — so the count happened at roughly tile + 1.2s,
      // which is 2.4-2.9s: exactly where a cold-cell load puts the cards. On a
      // cold cell the stopwatch and the page finished together.
      //
      // Three loads in the same minute, counted at that old checkpoint:
      // 30 cards at 2411ms, 0 cards at 2497ms (they appeared 256ms later),
      // 30 cards at 2861ms. The 17:15Z scheduled run reported "0 place cards"
      // and a re-run of the identical commit passed with nothing changed.
      //
      // A monitor that fails half the time on a healthy page is worse than no
      // monitor, because it teaches the reader to ignore it. So we wait on the
      // card surface itself against a stated budget and record how long it
      // took. A failure now means one true thing: the homepage did not put a
      // card in front of a reader inside HOMEPAGE_CARD_BUDGET_MS.
      let cardsAt = null;
      try {
        const left = Math.max(500, HOMEPAGE_CARD_BUDGET_MS - (Date.now() - startedAt));
        await page.locator(".wf-place-card").first().waitFor({ state: "visible", timeout: left });
        cardsAt = Date.now() - startedAt;
      } catch {}
      ctx.note(
        cardsAt === null
          ? `first .wf-place-card: not visible within ${HOMEPAGE_CARD_BUDGET_MS}ms`
          : `first .wf-place-card visible at ${cardsAt}ms`,
      );

      const bodyText = await page.locator("body").innerText().catch(() => "");
      ctx.ok("the page has real body content, not an empty shell", bodyText.length > 400, "> 400 chars", bodyText.length);

      const title = await page.title().catch(() => "");
      const soft = looksLikeSoft404(bodyText) || looksLikeSoft404(`<title>${title}</title>`);
      ctx.ok("the homepage body is not a soft-404", !soft, false, soft);

      const cardCount = await page.locator(".wf-place-card").count().catch(() => 0);
      ctx.ok(
        `at least one real .wf-place-card rendered within ${Math.round(HOMEPAGE_CARD_BUDGET_MS / 1000)}s`,
        cardCount > 0,
        `> 0 within ${HOMEPAGE_CARD_BUDGET_MS}ms`,
        cardCount > 0
          ? `${cardCount} card(s), first visible at ${cardsAt}ms`
          : `0 cards after ${Date.now() - startedAt}ms`,
      );
    },
  },

  // ── 2. rails render with cards ───────────────────────────────────────────
  {
    id: "rails-render-cards",
    flow: "rails-render-cards",
    name: "Rails render with cards in them",
    description: "The homepage ships multiple card-bearing bands — [data-rail] horizontal rails AND the .wf8 poster/tile grid, Wayfind's two real rail systems — and none of the ones that rendered are empty.",
    async run(ctx) {
      const page = await ctx.openPage({ viewport: { width: 1280, height: 900 } });
      const url = ctx.baseUrl + "/";
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
      ctx.setUrl(url);
      await page.locator(".wf-place-card, .wf8-tile").first().waitFor({ state: "visible", timeout: 20000 }).catch(() => {});
      // Rails hydrate/paginate, and the poster grid can lazy-render further
      // down — give the shell time and nudge a scroll, matching what a real
      // reader's scroll would trigger.
      await page.waitForTimeout(1500);
      await page.mouse.wheel(0, 1800).catch(() => {});
      await page.waitForTimeout(1500);

      const bandInfo = await page.evaluate(() => {
        // System 1: the classic horizontal rail, [data-rail] + .wf-rail-card children.
        const rails = [...document.querySelectorAll("[data-rail]")].map((r) => ({
          kind: "rail",
          id: r.getAttribute("data-rail"),
          cards: r.querySelectorAll(".wf-rail-card, .wf-place-card, .wf8-tile").length,
        }));
        // System 2: the v8 poster/tile grid (.wf8-railsec / .wf8-railwrap wrapping .wf8-tile),
        // measured directly rather than assumed — see scripts/check-rail-card-fits-its-content.mjs
        // for the sibling "wf8-pcrail" system this shares a card contract with.
        const posterSections = [...document.querySelectorAll(".wf8-railsec, .wf8-railwrap")];
        const posters = posterSections.map((s, i) => ({
          kind: "poster",
          id: "wf8-poster-" + i,
          cards: s.querySelectorAll(".wf8-tile, .wf-place-card").length,
        }));
        return [...rails, ...posters];
      });
      ctx.ok("at least 2 distinct card-bearing bands rendered (a rail and/or the poster grid)", bandInfo.length >= 2, ">= 2", bandInfo.length);
      const empties = bandInfo.filter((r) => r.cards === 0);
      ctx.ok(
        "no rendered band is empty (the 2026-08-29 'events rail that rendered for nobody' shape)",
        empties.length === 0,
        "0 empty bands",
        `${empties.length} empty of ${bandInfo.length}: ${empties.map((r) => r.id).slice(0, 5).join(", ")}`
      );
      const totalCards = bandInfo.reduce((s, r) => s + r.cards, 0);
      ctx.ok("the bands carry a substantial number of cards in total", totalCards >= 10, ">= 10", totalCards);
    },
  },

  // ── 2b. poster menu + composed-card integrity ──────────────────────────
  {
    id: "menu-poster-integrity",
    flow: "menu-poster-integrity",
    name: "Homepage posters and their meal-card answers are intact",
    description: "The live menu exposes every required static poster plus only approved contextual live-event/sponsor posters, and Breakfast plus Actually Worth Eating render the exact cards from the same captured /api/rails response with truthful paging metadata.",
    async run(ctx) {
      // Parrish is the first-paint seed (DEFAULT_CENTER) AND the metro Gabe
      // reported from. Granting Sarasota GPS while capturing the first
      // /api/rails produced a Parrish expected set vs a Sarasota DOM —
      // Ryan's Coffee House (rank 3 on Parrish breakfast) landed in
      // missingIds on run 34835432197. Capture only rails for THIS origin.
      const origin = PARRISH;
      const page = await ctx.openPage({ viewport: { width: 1280, height: 900 }, origin });
      // Register before navigation: a production cache hit can answer before
      // a post-goto listener is attached, and a monitor that misses its own
      // evidence source must fail rather than infer a result from the DOM.
      const railsResponse = page.waitForResponse((response) => {
        try {
          return railsRequestMatchesOrigin(response.url(), origin);
        } catch { return false; }
      }, { timeout: 20000 }).catch(() => null);

      const url = ctx.baseUrl + "/";
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
      ctx.setUrl(url);
      await page.locator(".wf8-tile").first().waitFor({ state: "visible", timeout: 20000 }).catch(() => {});

      const visibleIds = await page.evaluate(() => [...document.querySelectorAll(".wf8-tile")]
        .filter((tile) => {
          const style = getComputedStyle(tile);
          return style.display !== "none" && style.visibility !== "hidden";
        })
        .map((tile) => tile.getAttribute("data-id")));
      const posters = posterMenuDiff(visibleIds);
      ctx.ok("the homepage renders every required poster and no unapproved poster id", posters.missingIds.length === 0 && posters.extraIds.length === 0 && posters.duplicateIds.length === 0, {
        required: posters.expected,
        optional: posters.optional,
      }, {
        returned: posters.returned,
        optionalPresentIds: posters.optionalPresentIds,
        missingIds: posters.missingIds,
        extraIds: posters.extraIds,
        duplicateIds: posters.duplicateIds,
      });
      const tileShapes = await page.locator(".wf8-tile").evaluateAll((tiles) => tiles
        .filter((tile) => {
          const style = getComputedStyle(tile);
          return style.display !== "none" && style.visibility !== "hidden";
        })
        .map((tile) => ({
          id: tile.getAttribute("data-id"),
          links: tile.querySelectorAll(".wf8-tlink").length,
          images: tile.querySelectorAll("img.wf8-tim").length,
        })));
      ctx.ok("every visible poster is an interactive tile with its own poster image", tileShapes.length === visibleIds.length && tileShapes.every((tile) => tile.links === 1 && tile.images === 1), `${visibleIds.length} visible interactive tiles each with one image`, tileShapes);
      ctx.note(`menu-poster-integrity menu: required=${EXPECTED_VISIBLE_POSTER_IDS.length}; optionalPresent=${JSON.stringify(posters.optionalPresentIds)}; returned=${posters.returned.length}; rendered=${visibleIds.length}; missingIds=${JSON.stringify(posters.missingIds)}; extraIds=${JSON.stringify(posters.extraIds)}`);

      const response = await railsResponse;
      ctx.ok("the browser captured the homepage's own compact /api/rails response", !!response, "captured v=2 response", response ? response.status() : "not captured");
      if (!response) return;
      const payload = await response.json().catch(() => null);
      ctx.ok("the captured /api/rails response succeeded", response.status() === 200 && !!payload && payload.covered === true && !!payload.data && payload.failed !== true, "200 covered data payload", {
        status: response.status(), covered: payload?.covered, failed: payload?.failed,
      });
      if (!payload || response.status() !== 200 || payload.covered !== true || !payload.data || payload.failed === true) return;

      await verifyComposedPoster({
        ctx, page, payload,
        posterId: "breakfast", dataRailId: "breakfast", railPrefix: "breakfast-",
        compose: splitBreakfastRails,
        componentSelectors: ['section[aria-label="Best Breakfast"]', 'section[aria-label="Best Cafés"]'],
        origin,
        requiredIds: [RYANS_COFFEE_HOUSE.placeId],
      });
      await verifyComposedPoster({
        ctx, page, payload,
        posterId: "eat", dataRailId: "eat", railPrefix: "worth-eating-",
        compose: composeWorthEatingRails,
        componentSelectors: ['section[aria-label="American & Contemporary"]', 'section[aria-label="Mexican & Latin American"]', 'section[aria-label="Italian & Pizza"]'],
        origin,
      });
    },
  },

  // ── 2c. Parrish Food > Cafés — the surface-parity sentinel ───────────────
  // WS2 2026-09-23 follow-up: the live counterpart of scripts/surface-
  // parity-audit.mjs's browser-level Parrish fixture, which found production
  // serving Ryan's Coffee House (rank 3, well inside the eligible set) in
  // its inv=1 API response while the DOM never rendered a card for it and
  // window.__wfMapPins never carried a pin for it. Grants the REAL
  // DEFAULT_CENTER origin (PARRISH, not Sarasota — see menu-poster-integrity
  // above for why that distinction matters), clicks the exact chip path a
  // real visitor uses, captures the inv=1 response WITH a same-origin proof
  // (never trusts a stale/unrelated response), and checks Ryan's presence
  // at all three layers: API, rendered DOM, and the map hook.
  {
    id: "surface-parity-parrish-cafes",
    flow: "surface-parity-cafes",
    name: "Parrish Food > Cafés: API/DOM carry Ryan's Coffee House; the map pins it or states why not",
    description: "Granting the real Parrish DEFAULT_CENTER origin and clicking Food > Cafés, the captured inv=1 response and the rendered card list carry Ryan's Coffee House; after opening the map, window.__wfMapPins carries its pin when its coordinate is permitted (lib/coordProvenance.js), otherwise window.__wfMapList accounts it as no-permitted-coordinate and the map shows the unpinned note. Every list card has exactly one map status.",
    async run(ctx) {
      const origin = PARRISH;
      const page = await ctx.openPage({ viewport: { width: 390, height: 844 }, origin });

      const url = ctx.baseUrl + "/";
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
      ctx.setUrl(url);
      await page.waitForTimeout(1500); // let first-paint geolocation settle before tapping the chip

      // Exactly the click sequence scripts/surface-parity-audit.mjs's browser
      // level uses (confirmed live 2026-09-23 DOM dump): the home page's
      // `.wf-navtabs` "Browse categories" group, category then sub-chip.
      // 2026-10-25: `.wf-navtab` on the home page is an `<a href="/.../restaurants">`,
      // not a `<button>`. Querying `getByRole("button", { name: "Food" })` waited the
      // full 15s timeout before falling back to `.wf-navtab`. Select the exact visible
      // "Food" control uniquely inside "Browse categories", and register the response
      // wait immediately before clicking the "Cafés" sub-chip that triggers the
      // `cat=food&inv=1&sub=cafes` inventory request.
      const catBtn = page.getByRole("group", { name: "Browse categories" }).locator(".wf-navtab, .wf-cattile").filter({ hasText: /^Food$/ }).first();
      const subBtn = page.locator(".wf-subchip, .wf-navsub", { hasText: "Cafés" }).first();
      // The Food tab is server-rendered, so on a slow runner it can be tapped
      // before React hydrates and that tap opens nothing (it underlines the tab
      // and stops; seen ~1 run in 3 on 2026-09-29 with no product change — a
      // second tap after hydration opens it every time). A reader whose first
      // tap did nothing taps again, so do the same: up to 3 taps, moving on only
      // when the sub-chip row is actually there. Never re-tap once it is open
      // (a second tap on an open category would close it).
      let opened = false;
      for (let attempt = 0; attempt < 3 && !opened; attempt++) {
        await catBtn.click({ timeout: 15000 });
        opened = await subBtn.waitFor({ state: "visible", timeout: 6000 }).then(() => true, () => false);
      }
      await page.waitForTimeout(1200); // let the category-open fetch land before the sub-chip click, or the wrong response can be captured
      const invResponsePromise = page.waitForResponse((response) => {
        try { return invRequestMatchesOrigin(response.url(), origin, "food", "cafes"); }
        catch { return false; }
      }, { timeout: 20000 }).catch(() => null);
      await subBtn.click({ timeout: 15000 });

      const invResponse = await invResponsePromise;
      ctx.ok("captured the Food > Cafés inv=1 response at the granted Parrish origin (same-origin proof)", !!invResponse, "a matching inv=1 response", invResponse ? { status: invResponse.status() } : "not captured / origin mismatch");
      if (!invResponse) return;
      const payload = await invResponse.json().catch(() => null);
      const apiIds = new Set((payload && Array.isArray(payload.places) ? payload.places : []).map((p) => p && (p.id || p.place_id)).filter(Boolean));
      ctx.ok("the API response carries Ryan's Coffee House", apiIds.has(RYANS_COFFEE_HOUSE.placeId), true, apiIds.has(RYANS_COFFEE_HOUSE.placeId));
      ctx.note(`surface-parity-parrish-cafes: API returned ${apiIds.size} places, hasMore=${payload ? payload.hasMore : "n/a"}`);
      // The list rows carry the map verdict only from the versioned schema on
      // (lib/coordProvenance.js INV_LIST_SCHEMA); a payload without it is an
      // old cached response the client should never have requested.
      ctx.ok("the inv=1 response is the versioned schema that carries map verdicts", !!payload && typeof payload.schema === "string" && payload.schema.length > 0, "a schema string", payload ? payload.schema : null);

      await page.waitForTimeout(2000); // give React time to commit the response into rendered cards
      const renderedIds = await page.evaluate(() => Array.from(document.querySelectorAll("[data-wf-position-key]"))
        .map((el) => el.getAttribute("data-wf-position-key"))
        .filter(Boolean)
        .map((k) => k.replace(/^place-/, "")));
      ctx.ok("a card for Ryan's Coffee House is rendered in the DOM", renderedIds.includes(RYANS_COFFEE_HOUSE.placeId), true, renderedIds.includes(RYANS_COFFEE_HOUSE.placeId));

      // Open the map (top .wf-dests "Destinations" row's "Map" link — the
      // bottom nav only renders while screen==="map", app/home.js v8.3) and
      // read the diagnostic hook.
      let mapHookPresent = false, mapIds = [], mapList = null, mapNote = { count: 0, text: "" };
      try {
        await page.getByRole("link", { name: "Map" }).first().click({ timeout: 10000 });
        // WAIT FOR THE HOOK, DON'T SLEEP FOR IT (2026-09-29). The hook is set by
        // MapView.redraw() only after MapLibre reports its style loaded, which
        // needs the map chunk, the OpenFreeMap style/sprite/tiles and a software-
        // GL render on this runner. Measured on production at 390px: 4.7 s, 5.1 s,
        // 5.3 s and once 22 s after the tap, all with the pins correct (93 for
        // Cafés). The old fixed 2.5 s sleep therefore failed nearly every scheduled
        // run since #1495 introduced it (only 2 of ~30 runs passed, by luck) while
        // the product was fine. Poll for the hook up to the map's own 26 s failure
        // watchdog (MapView armWatchdog); a map that never draws pins still fails
        // here, and the Ryan's membership assertion below is unchanged.
        await page.waitForFunction(
          () => typeof window.__wfMapPins !== "undefined" && window.__wfMapPins !== null,
          undefined,
          { timeout: 30000 },
        ).catch(() => null);
        // The list accounting is computed once the area read settles; wait for
        // it to leave "area-not-ready" (bounded by the same 30 s budget).
        await page.waitForFunction(
          () => window.__wfMapList && window.__wfMapList.counts && window.__wfMapList.counts["area-not-ready"] === 0,
          undefined,
          { timeout: 30000 },
        ).catch(() => null);
        const mapState = await page.evaluate(() => ({
          present: typeof window.__wfMapPins !== "undefined" && window.__wfMapPins !== null,
          ids: (window.__wfMapPins && Array.isArray(window.__wfMapPins.ids)) ? window.__wfMapPins.ids : [],
          list: window.__wfMapList || null,
          noteCount: Number(window.__wfMapList?.counts?.["no-permitted-coordinate"] || 0),
          noteText: String(window.__wfMapList?.unpinnedNote || "").trim(),
          domUnpinnedPresent: !!document.querySelector("[data-wf-map-unpinned]"),
        }));
        mapHookPresent = mapState.present;
        mapIds = mapState.ids;
        mapList = mapState.list;
        mapNote = { count: mapState.noteCount, text: mapState.noteText, domUnpinnedPresent: mapState.domUnpinnedPresent };
      } catch (e) { ctx.note(`surface-parity-parrish-cafes: map capture failed — ${e && e.message ? e.message.split("\n")[0] : e}`); }
      // SOURCE-AWARE PARITY (2026-10-14, updated 2026-11-12). The map may draw a
      // coordinate only inside its source's permitted window (lib/coordProvenance.js:
      // Google Places lat/lng 30 days, Maps Service Specific Terms §14.3). A list
      // place without one is not a silent miss: it must be accounted in
      // window.__wfMapList as "no-permitted-coordinate" for telemetry while NEVER
      // surfacing internal unpinned-place counts on the customer-facing map.
      const ryansPinned = mapIds.includes(RYANS_COFFEE_HOUSE.placeId);
      const ryansRow = mapList && Array.isArray(mapList.unmapped) ? mapList.unmapped.find((r) => r && r.id === RYANS_COFFEE_HOUSE.placeId) : null;
      const ryansStatus = ryansPinned ? "pinned" : (ryansRow ? ryansRow.status : "unaccounted");
      ctx.ok("window.__wfMapPins is present (the map drew its frame)", mapHookPresent, true, mapHookPresent);
      ctx.ok("Ryan's Coffee House is pinned, or accounted as no-permitted-coordinate in window.__wfMapList telemetry",
        ryansPinned || (ryansStatus === "no-permitted-coordinate" && mapNote.count >= 1 && /pinned/.test(mapNote.text)),
        "pinned | no-permitted-coordinate in telemetry", { ryansStatus, noteCount: mapNote.count });
      const listIds = mapList && Array.isArray(mapList.listIds) ? mapList.listIds : [];
      const counts = mapList && mapList.counts ? mapList.counts : {};
      const countSum = Object.values(counts).reduce((a, b) => a + (Number(b) || 0), 0);
      const unaccounted = renderedIds.filter((id) => apiIds.has(id) && !listIds.includes(id));
      ctx.ok("every rendered list card has exactly one map status (list/map parity accounting)",
        !!mapList && countSum === listIds.length && unaccounted.length === 0,
        "all rendered cards accounted", { listIds: listIds.length, countSum, unaccounted: unaccounted.slice(0, 5) });
      ctx.ok("customer-facing map DOM never exposes internal unpinned-place disclosures",
        !mapNote.domUnpinnedPresent && (counts["no-permitted-coordinate"] || 0) === mapNote.count,
        counts["no-permitted-coordinate"] || 0, mapNote.count);
      ctx.note(`surface-parity-parrish-cafes: list ${listIds.length}, pins ${mapIds.length}, statuses ${JSON.stringify(counts)}; Ryan's: ${ryansStatus}`);

      // Fall-card class: only asserted when it actually applies. Ryan's is
      // NOT in FALL_CARD_IDS (lib/fallSkin.js), so this is always a no-op
      // note today, not a false assertion — the moment a future sweep adds
      // Ryan's to that list, this scenario starts checking it automatically
      // without needing to be told, because it reads the real set rather
      // than a hardcoded assumption.
      const fallApplies = FALL_CARD_IDS.has(RYANS_COFFEE_HOUSE.placeId) && fallSkinLive(siteTodayStr());
      if (fallApplies) {
        const hasFallClass = await page.evaluate((id) => {
          const el = document.querySelector(`[data-wf-position-key="place-${id}"], [data-wf-position-key="${id}"]`);
          return !!el && el.className.includes("wf-fall-card");
        }, RYANS_COFFEE_HOUSE.placeId);
        ctx.ok("Ryan's card carries the fall skin class (in-season, on FALL_CARD_IDS)", hasFallClass, true, hasFallClass);
      } else {
        ctx.note("surface-parity-parrish-cafes: fall-card class not applicable (Ryan's Coffee House is not on lib/fallSkin.js's FALL_CARD_IDS, or the season is not live) — skipped, not asserted");
      }
    },
  },

  // ── 3. place cards: image, title, score, four controls ──────────────────
  {
    id: "place-card-controls",
    flow: "place-card-controls",
    name: "A place card has an image, a title, a score, and all four controls",
    description: "The first real place card carries media, a name, a Wayfind Score badge (on at least one of the first cards), and exactly the four controls save/like/dislike/share.",
    async run(ctx) {
      const page = await ctx.openPage({ viewport: { width: 1280, height: 900 } });
      const url = ctx.baseUrl + "/";
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
      ctx.setUrl(url);
      const first = page.locator(".wf-place-card").first();
      await first.waitFor({ state: "visible", timeout: 20000 });

      // ── THE MEDIA CHECK WAITS FOR A TERMINAL STATE (2026-10-14) ──────────
      // app/components/CardPhoto.js loads a credited photo only when the image
      // ENTERS THE VIEWPORT (IntersectionObserver, by design: no off-screen
      // photo spend). The first .wf-place-card on the homepage is the first card
      // of the first rail, which sits BELOW the fold (top 953px of a 900px
      // desktop viewport, 844px of 844px on a 390x844 phone), so it correctly
      // shows the "Loading photo" placeholder until it scrolls into view. MEASURED
      // on production: scrolled into view, the photo request starts at once and
      // the <img> is in the DOM ~0.1-0.5s later (cold browser context). That is
      // not a UX bug; the old check just read the DOM before any reader could have
      // seen the card. So: scroll the card in (what a reader does), then wait a
      // bounded 8s for image / monogram / explicit "Photo unavailable". A card
      // that is STILL "Loading photo" after that is a stuck loader and still fails.
      await first.scrollIntoViewIfNeeded().catch(() => {});
      let mediaState = "none";
      const mediaDeadline = Date.now() + CARD_MEDIA_WAIT_MS;
      for (;;) {
        mediaState = classifyCardMedia(await first.evaluate((el) => {
          const media = el.querySelector(".wf-place-card-media");
          return {
            imageLoaded: [...(media ? media.querySelectorAll("img") : [])].some((img) => img.complete && img.naturalWidth > 0),
            monogram: !!el.querySelector(".wf-place-card-monogram"),
            unavailable: !!(media && media.querySelector('[aria-label^="Photo unavailable"]')),
            loading: !!(media && media.querySelector('[aria-label="Loading photo"], [data-card-photo-request]')),
          };
        }));
        if (mediaState !== "loading" && mediaState !== "none") break;
        if (Date.now() >= mediaDeadline) break;
        await page.waitForTimeout(150);
      }

      const shape = await first.evaluate((el) => ({
        titleText: (el.querySelector(".wf-place-card-name") || {}).textContent || "",
        controls: ["save", "like", "dislike", "share"].filter((k) => el.querySelector(".wf-place-card-" + k)).length,
      }));
      ctx.ok(`the card reaches a terminal media state (image, monogram, or "Photo unavailable") within ${CARD_MEDIA_WAIT_MS / 1000}s of scrolling into view, not stuck on "Loading photo"`, CARD_MEDIA_TERMINAL.has(mediaState), [...CARD_MEDIA_TERMINAL].join("|"), mediaState);
      ctx.ok("the card has a non-empty title", shape.titleText.trim().length > 0, "> 0 chars", shape.titleText.trim().length);
      ctx.ok("the card renders exactly the 4 controls (save/like/dislike/share)", shape.controls === 4, 4, shape.controls);

      // The Score badge: a null base score legitimately renders no badge at
      // all (CLAUDE.md — never coerce null to 0), so this checks the first
      // several cards for AT LEAST one real score badge rather than demanding
      // one on card #1 specifically.
      const scoreCount = await page.locator(".wf-place-card").evaluateAll(
        (els) => els.slice(0, 8).filter((el) => el.querySelector(".wf-place-card-score")).length
      );
      ctx.ok("at least one of the first 8 cards shows a Wayfind Score badge", scoreCount > 0, "> 0", scoreCount);
    },
  },

  // ── 4/5/6. Today / Night Out / Fall — API contract, body not status ────
  {
    id: "today",
    flow: "today",
    name: "Today discovery API returns real, located rails",
    description: "GET /api/today-discovery for Sarasota returns a rails[] envelope with real place rows, not just a 200.",
    async run(ctx) {
      const path = `/api/today-discovery?lat=${SARASOTA.lat}&lng=${SARASOTA.lng}&city=${encodeURIComponent(SARASOTA.city)}`;
      const res = await ctx.fetchJson(path);
      ctx.ok("today-discovery responded 200", res.status === 200, 200, res.status);
      const rails = res.json && Array.isArray(res.json.rails) ? res.json.rails : null;
      ctx.ok("the response body is a rails[] envelope (not a soft-404/HTML body)", Array.isArray(rails), "array", rails === null ? typeof res.json : rails.length);
      const found = rails ? firstNonEmptyRailItems(res.json) : null;
      ctx.ok("at least one rail carries real items", !!found, "a non-empty rail", found ? `${found.rail.railId || found.rail.id || "?"}: ${found.items.length} items` : "none");
      if (found) {
        const good = found.items.slice(0, 5).filter(looksLikeRealPlaceRow).length;
        ctx.ok("the sampled items have id/name/lat/lng (real rows, not placeholders)", good === Math.min(5, found.items.length), Math.min(5, found.items.length), good);
      }
    },
  },
  {
    id: "night-out",
    flow: "night-out",
    name: "Night Out API returns real, located rails",
    description: "GET /api/night-out for Sarasota returns a rails[] envelope with real place rows.",
    async run(ctx) {
      const path = `/api/night-out?lat=${SARASOTA.lat}&lng=${SARASOTA.lng}`;
      const res = await ctx.fetchJson(path);
      ctx.ok("night-out responded 200", res.status === 200, 200, res.status);
      const rails = res.json && Array.isArray(res.json.rails) ? res.json.rails : null;
      ctx.ok("the response body is a rails[] envelope", Array.isArray(rails), "array", rails === null ? typeof res.json : rails.length);
      const found = rails ? firstNonEmptyRailItems(res.json) : null;
      ctx.ok("at least one rail carries real items", !!found, "a non-empty rail", found ? `${found.rail.railId || found.rail.id || "?"}: ${found.items.length} items` : "none");
      if (found) {
        const good = found.items.slice(0, 5).filter(looksLikeRealPlaceRow).length;
        ctx.ok("the sampled items have id/name/lat/lng", good === Math.min(5, found.items.length), Math.min(5, found.items.length), good);
      }
    },
  },
  {
    id: "fall",
    flow: "fall",
    name: "Fall (AUGTOBER) API returns real, located rails",
    description: "GET /api/events/fall for Sarasota returns a rails[] envelope with real event/place rows.",
    async run(ctx) {
      const path = `/api/events/fall?lat=${SARASOTA.lat}&lng=${SARASOTA.lng}`;
      const res = await ctx.fetchJson(path);
      ctx.ok("events/fall responded 200", res.status === 200, 200, res.status);
      const rails = res.json && Array.isArray(res.json.rails) ? res.json.rails : null;
      ctx.ok("the response body is a rails[] envelope", Array.isArray(rails), "array", rails === null ? typeof res.json : rails.length);
      const found = rails ? firstNonEmptyRailItems(res.json) : null;
      ctx.ok("at least one rail carries real items", !!found, "a non-empty rail", found ? `${found.rail.railId || found.rail.id || "?"}: ${found.items.length} items` : "none");
    },
  },

  // ── 7. events ─────────────────────────────────────────────────────────
  {
    id: "events",
    flow: "events",
    name: "Events listing renders real cards for a real city",
    description: "/events/sarasota/this-weekend server-renders a real event list, not an empty or thin page.",
    async run(ctx) {
      const page = await ctx.openPage({ viewport: { width: 1280, height: 900 } });
      const url = ctx.baseUrl + "/events/sarasota/this-weekend";
      const res = await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
      ctx.setUrl(url);
      ctx.ok("the events listing responded 200", !!res && res.status() === 200, 200, res ? res.status() : null);
      const bodyText = await page.locator("body").innerText().catch(() => "");
      ctx.ok("the listing is not a soft-404", !looksLikeSoft404(bodyText), false, looksLikeSoft404(bodyText));
      const railCardCount = await page.locator(".wf-rail-card, .wf-place-card").count().catch(() => 0);
      ctx.ok("the listing rendered at least one real event/place card", railCardCount > 0, "> 0", railCardCount);
      ctx.ok("the listing has substantial body content", bodyText.length > 300, "> 300 chars", bodyText.length);
    },
  },

  // ── 7a. only Florida venues leave the events feed ────────────────────
  {
    id: "florida-only-events",
    flow: "florida-only-events",
    name: "Every /api/events result for a Florida centre is a Florida venue",
    description: "2026-10-14: the live poster rail showed Columbus Crew at ScottsMiracle-Gro Field in Columbus, OHIO (the visitor's IP-geo centre was an Ohio datacenter). lib/floridaVenue.js now decides by venue. This calls /api/events for Sarasota, Orlando and Parrish and asserts every returned event passes the rule, and calls it with an Ohio centre and asserts zero out-of-state events come back. Asserted on the response BODY, not the status.",
    async run(ctx) {
      for (const c of [SARASOTA, ORLANDO, PARRISH]) {
        const res = await ctx.fetchJson(`/api/events?lat=${c.lat}&lng=${c.lng}&radius=25&city=${encodeURIComponent(c.city)}`);
        ctx.ok(`${c.city} events responded 200`, res.status === 200, 200, res.status);
        const events = res.json && Array.isArray(res.json.events) ? res.json.events : null;
        ctx.ok(`${c.city} events body carries an events array`, !!events, "an array", events ? events.length : null);
        if (!events) continue;
        const out = events.filter((e) => !floridaVenueVerdict(e).ok);
        ctx.ok(`every ${c.city} event is a Florida venue`, out.length === 0, "0 out-of-state", out.length ? out.slice(0, 3).map((e) => `${e.name} @ ${e.venue || e.city}`).join("; ") : 0);
      }
      const ohio = await ctx.fetchJson(`/api/events?lat=39.9612&lng=-82.9988&radius=25&city=${encodeURIComponent("Columbus, OH")}`);
      const oev = ohio.json && Array.isArray(ohio.json.events) ? ohio.json.events : [];
      const bad = oev.filter((e) => !floridaVenueVerdict(e).ok);
      ctx.ok("an Ohio centre returns no out-of-state events", ohio.status === 200 && bad.length === 0, "200 and 0 out-of-state", `${ohio.status} / ${bad.length}`);
    },
  },

  // ── 7b. the event map is Apple, and it has a clock ───────────────────
  {
    id: "event-apple-maps",
    flow: "event-apple-maps",
    name: "Apple Maps renders on a real event page and its token is not dying",
    description: "/api/health/apple-maps must report a configured, unexpired MapKit token with real runway (or no expiry at all), AND a real /florida-events page with venue coordinates must paint an actual Apple MapKit map (.mk-map-view) — not the 'map preview is unavailable' fallback. 2026-09-08: #1144 shipped on a 7-day portal token nothing could see expiring; this is the alarm that fires a fortnight early and on the day, on a clock.",
    async run(ctx) {
      // 1. the token's own clock, from the server that ships it
      const health = await ctx.fetchJson("/api/health/apple-maps");
      const h = health.json || {};
      ctx.ok("the Apple Maps health endpoint answered", health.status === 200 || health.status === 503, "200|503", health.status);
      ctx.ok("a MapKit token is configured on production", h.configured === true, true, h.configured);
      ctx.ok("the token is not expired", h.expired === false, false, h.expired);
      ctx.ok("the token is not inside its warning window (install a non-expiring, domain-restricted token)", h.ok === true && h.warning !== true, "ok, no warning", `ok=${h.ok} warning=${h.warning} reason=${h.reason || ""} daysLeft=${h.daysLeft} expiresAt=${h.expiresAt || "none"}`);
      ctx.note(`token: format=${h.format} nonExpiring=${h.nonExpiring} originRestricted=${h.originRestricted} expiresAt=${h.expiresAt || "none"} daysLeft=${h.daysLeft}`);

      // 2. a real reader's map: a curated Florida event with coordinates
      const page = await ctx.openPage({ viewport: { width: 1280, height: 900 } });
      const listUrl = ctx.baseUrl + "/florida-events";
      await page.goto(listUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
      ctx.setUrl(listUrl);
      const hrefs = await page.evaluate(() => [...new Set([...document.querySelectorAll('a[href^="/florida-events/"]')].map((a) => a.getAttribute("href")).filter((h) => /^\/florida-events\/[^/?#]+$/.test(h)))]);
      ctx.ok("the Florida events listing links to real event pages", hrefs.length > 0, "> 0", hrefs.length);

      // Not every event stores coordinates (an address-only row renders the
      // Where card with no map, by design). Walk the listing until one page
      // mounts the map host, then judge THAT page.
      let mapped = null;
      for (const href of hrefs.slice(0, 8)) {
        const url = ctx.baseUrl + href;
        await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
        const hosts = await page.locator('[aria-label="Venue map loads as you scroll"], .wfev').count().catch(() => 0);
        if (hosts > 0) { mapped = url; break; }
      }
      ctx.ok("at least one of the first eight event pages carries a venue map (coordinates on record)", !!mapped, "a mapped event", mapped || "none in the first 8");
      if (!mapped) return;
      ctx.setUrl(mapped);

      // The map is lazy: scroll its host into view, then wait for MapKit's
      // own root element, which only exists once Apple accepted the token.
      await page.locator('[aria-label="Venue map loads as you scroll"], .wfev').first().scrollIntoViewIfNeeded().catch(() => {});
      let painted = false;
      try { await page.locator(".wfev .mk-map-view").first().waitFor({ state: "attached", timeout: 25000 }); painted = true; } catch {}
      ctx.ok("Apple MapKit painted a real map inside the event's map frame (.mk-map-view attached)", painted, true, painted);
      const fallbackVisible = await page.locator(".wfev-fb").count().catch(() => 0);
      ctx.ok("the reader is not looking at the 'map preview is unavailable' fallback", fallbackVisible === 0, 0, fallbackVisible);
      const appleLink = await page.locator('a[href^="https://maps.apple.com/?daddr="]').count().catch(() => 0);
      ctx.ok("the page's outbound navigation link opens Apple Maps directions", appleLink > 0, "> 0", appleLink);
      // The Google photo credit (author + "Google Maps", required beside a Google photo) lives in [data-event-hero-credit]; it is not navigation.
      const googleAnchors = await page.evaluate(() => [...document.querySelectorAll('a[href*="google.com/maps"]')].map((a) => ({
        inHeroCredit: !!a.closest("[data-event-hero-credit]"),
        inCardMedia: !!a.closest(".wf-place-card-media"),
        text: a.textContent || "",
      }))).catch(() => []);
      const googleLink = googleAnchors.filter(isGoogleNavigationLink).length;
      ctx.ok("no Google Maps navigation link remains on the event page (Google photo credits on the hero and place cards are the only allowed ones)", googleLink === 0, 0, googleLink);
    },
  },

  // ── 8. save and share actions ────────────────────────────────────────
  {
    id: "save-share-actions",
    flow: "save-share-actions",
    name: "Save, Like, Dislike and Share each register in place",
    description: "Tapping each control on a real card toggles its visible state (aria-pressed/class/text) without navigating away — the 2026-08-20 'Like navigated instead of liking' shape.",
    async run(ctx) {
      const page = await ctx.openPage({ viewport: { width: 390, height: 844 } });
      const url = ctx.baseUrl + "/";
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
      ctx.setUrl(url);
      const cards = page.locator(".wf-place-card");
      await cards.first().waitFor({ state: "visible", timeout: 20000 });
      const settled = await waitForStableCardWindow(page);
      ctx.ok("the first cards stopped changing before the first tap (first-paint centre -> geolocated rail swap done)", settled, `same first 3 cards for ${CARD_WINDOW_QUIET_MS}ms`, settled ? "stable" : "still changing after " + CARD_WINDOW_MAX_WAIT_MS + "ms");
      const count = await cards.count();
      ctx.ok("at least 3 cards are available to exercise controls on", count >= 3, ">= 3", count);
      if (count < 1) return;

      const before = page.url();

      const saveBtn = cards.nth(0).locator(".wf-place-card-save").first();
      if (await saveBtn.count()) {
        const r = await toggledAfterClick(saveBtn);
        ctx.ok("Save toggles its visible state on tap", r.changed, "state changed", JSON.stringify(r.after));
        // Owner contract: a signed-out Save is never blocked - it saves on this
        // device, and the FIRST one may then offer a free account (a sheet that
        // opens ~1.2s later). Let that offer land, prove the save survived it,
        // and dismiss it so the Like/Dislike taps below hit the cards.
        await page.waitForTimeout(SIGNUP_OFFER_SETTLE_MS);
        const offered = await closeSignupOffer(page);
        const afterOffer = await saveBtn.evaluate((el) => el.getAttribute("aria-pressed")).catch(() => null);
        ctx.ok("the save survived the signup offer (offered=" + offered + ")", afterOffer === "true", "aria-pressed true", String(afterOffer));
      } else {
        ctx.ok("Save control is present on card 1", false, "present", "absent");
      }

      const likeIdx = count >= 2 ? 1 : 0;
      const likeBtn = cards.nth(likeIdx).locator(".wf-place-card-like").first();
      if (await likeBtn.count()) {
        const r = await toggledAfterClick(likeBtn);
        ctx.ok("Like toggles aria-pressed on tap", r.before.ariaPressed !== r.after.ariaPressed, "aria-pressed flips", `${r.before.ariaPressed} -> ${r.after.ariaPressed}`);
      } else {
        ctx.ok("Like control is present", false, "present", "absent");
      }

      const disIdx = count >= 3 ? 2 : likeIdx;
      const disBtn = cards.nth(disIdx).locator(".wf-place-card-dislike").first();
      if (await disBtn.count()) {
        const r = await toggledAfterClick(disBtn);
        ctx.ok("Dislike toggles aria-pressed on tap", r.before.ariaPressed !== r.after.ariaPressed, "aria-pressed flips", `${r.before.ariaPressed} -> ${r.after.ariaPressed}`);
      } else {
        ctx.ok("Dislike control is present", false, "present", "absent");
      }

      ctx.ok("no control navigated the page away", page.url() === before, before, page.url());

      // Share: grant clipboard so the fallback path (no native sheet in
      // headless Chromium) is observable, then look for EITHER a clipboard
      // write or a visible "copied" acknowledgement — whichever the app
      // actually used, per lib/shareOut.js's documented fallback order.
      try {
        await page.context().grantPermissions(["clipboard-read", "clipboard-write"], { origin: ctx.baseUrl });
      } catch {}
      const shareBtn = cards.nth(0).locator(".wf-place-card-share").first();
      if (await shareBtn.count()) {
        await shareBtn.click();
        await page.waitForTimeout(600);
        let clip = "";
        try { clip = await page.evaluate(() => navigator.clipboard.readText()); } catch {}
        const toastVisible = await page.getByText(/copied|share/i).first().isVisible().catch(() => false);
        ctx.ok(
          "Share produced an observable result (clipboard write or a visible toast)",
          /^https?:\/\//.test(clip) || toastVisible,
          "clipboard URL or toast",
          `clipboard=${/^https?:\/\//.test(clip)} toast=${toastVisible}`
        );
      } else {
        ctx.ok("Share control is present", false, "present", "absent");
      }
    },
  },

  // ── 9. itinerary actions ─────────────────────────────────────────────
  {
    id: "itinerary-actions",
    flow: "itinerary-actions",
    name: "Add to itinerary registers in place on a real event",
    description: "From /events/sarasota/this-weekend, open a real internal event detail and tap '+ Add to itinerary'; it must flip to '✓ In itinerary' without navigating away. Falls back to verifying the signed-out /itinerary gate renders correctly if no internal event link is live today.",
    async run(ctx) {
      const page = await ctx.openPage({ viewport: { width: 390, height: 844 } });
      const listUrl = ctx.baseUrl + "/events/sarasota/this-weekend";
      await page.goto(listUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
      ctx.setUrl(listUrl);
      await page.waitForTimeout(1200);

      const internalHref = await page.evaluate(() => {
        const as = [...document.querySelectorAll('a[href*="/events/"]')];
        const hit = as.find((a) => {
          const href = a.getAttribute("href") || "";
          return /^\/events\/[^/]+\/[^/]+--/.test(href);
        });
        return hit ? hit.getAttribute("href") : null;
      });

      if (internalHref) {
        const detailUrl = ctx.baseUrl + internalHref;
        await page.goto(detailUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
        ctx.setUrl(detailUrl);
        const btn = page.locator('button:has-text("itinerary")').first();
        let present = false;
        try { await btn.waitFor({ state: "visible", timeout: 10000 }); present = true; } catch {}
        ctx.ok("an 'Add to itinerary' control is present on the event detail", present, "present", present ? "present" : "absent");
        if (present) {
          const before = page.url();
          const beforeState = await btn.getAttribute("aria-pressed").catch(() => null);
          await btn.click();
          await page.waitForTimeout(400);
          const afterState = await btn.getAttribute("aria-pressed").catch(() => null);
          const afterText = (await btn.textContent().catch(() => "")) || "";
          ctx.ok(
            "tapping it registers in place (aria-pressed flips or it reads 'In itinerary')",
            beforeState !== afterState || /in itinerary/i.test(afterText),
            "state changed",
            `${beforeState} -> ${afterState}, text="${afterText.trim()}"`
          );
          ctx.ok("adding to itinerary did not navigate away", page.url() === before, before, page.url());
        }
      } else {
        ctx.note("no internal /events/<city>/<slug> link was live in this-weekend's listing — falling back to the signed-out /itinerary gate");
        const gateUrl = ctx.baseUrl + "/itinerary";
        await page.goto(gateUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
        ctx.setUrl(gateUrl);
        const bodyText = await page.locator("body").innerText().catch(() => "");
        ctx.ok("the signed-out itinerary gate renders real copy", /itinerary/i.test(bodyText) && bodyText.length > 80, true, bodyText.slice(0, 120));
        const openLink = page.locator('a[href*="go=itinerary"]').first();
        ctx.ok("the gate offers a working way back into the app", await openLink.count() > 0, "> 0", await openLink.count());
      }
    },
  },

  // ── 10. Book links ───────────────────────────────────────────────────
  {
    id: "book-links",
    flow: "book-links",
    name: "Book CTAs resolve to an attributed partner destination",
    description: "A real /api/{viator,commerce,ticketmaster}/go link found on the site resolves (redirect: manual) to an ALLOWED partner host, not our own fail-closed fallback. Never logs the destination URL or its query string — hostname and booleans only.",
    async run(ctx) {
      const page = await ctx.openPage({ viewport: { width: 1280, height: 900 } });
      const homeUrl = ctx.baseUrl + "/";
      await page.goto(homeUrl, { waitUntil: "domcontentloaded", timeout: 30000 });
      ctx.setUrl(homeUrl);

      const GO_PATTERN = /^\/api\/(viator|commerce|ticketmaster)\/go\?/;

      // CTAs mount after the rails (first seen 2.6-4.8s in): wait for them,
      // bounded, instead of sampling once at a fixed 1.5s.
      let hrefs = await waitForBookCtaHrefs(page, GO_PATTERN.source, { maxMs: BOOK_CTA_WAIT_MS });
      hrefs = pickBookLinkCandidates(hrefs, ctx.note);

      if (!hrefs.length) {
        // Fall back to a page that always carries ticketed CTAs.
        const evUrl = ctx.baseUrl + "/events/sarasota/this-weekend";
        await page.goto(evUrl, { waitUntil: "domcontentloaded", timeout: 30000 }).catch(() => {});
        hrefs = await waitForBookCtaHrefs(page, GO_PATTERN.source, { maxMs: BOOK_CTA_FALLBACK_WAIT_MS });
        hrefs = pickBookLinkCandidates(hrefs, ctx.note);
      }

      ctx.ok("a Book/ticket CTA link was found on a real surface", hrefs.length > 0, "> 0", hrefs.length);
      if (!hrefs.length) return;

      const href = hrefs[0];
      const provider = (href.match(/^\/api\/(\w+)\/go/) || [, "?"])[1];
      const res = await ctx.fetchJson(href, { redirect: "manual" });
      ctx.ok("the go-route responded with a redirect (3xx)", res.status >= 300 && res.status < 400, "3xx", res.status);

      const location = res.headers && (res.headers.location || res.headers.Location);
      const dest = ctx.describeDestination(location);
      ctx.ok(
        `the ${provider} redirect resolved to an ATTRIBUTED partner host (never our own fallback)`,
        dest.isAttributedPartner && !dest.isOwnFallback,
        "isAttributedPartner=true, isOwnFallback=false",
        `isAttributedPartner=${dest.isAttributedPartner} isOwnFallback=${dest.isOwnFallback} hostname=${dest.hostname}`
      );
      ctx.ok("the redirect carried tracking (a query string or a CJ raw-path deep link), proving it is not a bare homepage link", dest.carriesTracking, true, `hasQueryParams=${dest.hasQueryParams} carriesTracking=${dest.carriesTracking}`);
    },
  },

  // ── 11. location behavior ────────────────────────────────────────────
  {
    id: "location-behavior",
    flow: "location-behavior",
    name: "Results actually depend on location",
    description: "The same rail endpoint returns DIFFERENT real place ids for two metros ~230mi apart (Sarasota vs Orlando) — proving lat/lng genuinely drives selection rather than a hardcoded pool.",
    async run(ctx) {
      const a = await ctx.fetchJson(`/api/today-discovery?lat=${SARASOTA.lat}&lng=${SARASOTA.lng}&city=${encodeURIComponent(SARASOTA.city)}`);
      const b = await ctx.fetchJson(`/api/today-discovery?lat=${ORLANDO.lat}&lng=${ORLANDO.lng}&city=${encodeURIComponent(ORLANDO.city)}`);
      ctx.ok("Sarasota query responded 200", a.status === 200, 200, a.status);
      ctx.ok("Orlando query responded 200", b.status === 200, 200, b.status);
      const foundA = a.json ? firstNonEmptyRailItems(a.json) : null;
      const foundB = b.json ? firstNonEmptyRailItems(b.json) : null;
      ctx.ok("Sarasota returned real items", !!foundA, "a non-empty rail", foundA ? foundA.items.length : 0);
      ctx.ok("Orlando returned real items", !!foundB, "a non-empty rail", foundB ? foundB.items.length : 0);
      if (foundA && foundB) {
        const idsA = new Set(foundA.items.map((p) => p.id));
        const idsB = new Set(foundB.items.map((p) => p.id));
        const overlap = [...idsA].filter((id) => idsB.has(id)).length;
        ctx.ok(
          "the two metros return substantially DIFFERENT place ids (location changes the result)",
          overlap < Math.min(idsA.size, idsB.size),
          "overlap < min(setA, setB)",
          `overlap=${overlap} of ${idsA.size}/${idsB.size}`
        );
      }
    },
  },

  // ── 12. mobile rendering at a true 390x844 viewport ──────────────────
  {
    id: "mobile-390",
    flow: "mobile-390",
    name: "The homepage renders correctly at a REAL 390x844 viewport",
    description: "Renders into a true 390x844 Chromium viewport (not resize_window), reads innerWidth back out and asserts it, and checks for horizontal overflow and unclipped controls — the CLAUDE.md 'mobile verification' standard.",
    async run(ctx) {
      const page = await ctx.openPage({ viewport: { width: 390, height: 844 } });
      const url = ctx.baseUrl + "/";
      await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });
      ctx.setUrl(url);
      // A tile can paint before a full .wf-place-card does (they are two
      // different rail systems on the same page) — wait for the SPECIFIC
      // selector this scenario measures, not either-or, so the read below
      // never races a card that has not mounted yet.
      const card = page.locator(".wf-place-card").first();
      await card.waitFor({ state: "visible", timeout: 20000 }).catch(() => {});
      // Rail cards use content-visibility:auto plus a fixed intrinsic size.
      // On a 390x844 phone the first card is at or below the fold, so the
      // card box is already "visible" while the browser has not laid out the
      // save, like, dislike and share buttons. A single read then reports 0
      // buttons. Scroll the card in (what a reader does) and wait, bounded,
      // for the four boxes. A card that still has none after that is a real
      // failure.
      await card.scrollIntoViewIfNeeded().catch(() => {});
      await page.waitForFunction((keys) => {
        const el = document.querySelector(".wf-place-card");
        if (!el) return false;
        return keys.every((k) => {
          const btn = el.querySelector(".wf-place-card-" + k);
          if (!btn) return false;
          const r = btn.getBoundingClientRect();
          return r.width > 0 && r.height > 0;
        });
      }, CARD_CONTROL_KEYS, { timeout: CARD_CONTROL_WAIT_MS }).catch(() => {});

      const got = await page.evaluate((keys) => {
        const el = document.querySelector(".wf-place-card");
        const rect = el ? el.getBoundingClientRect() : null;
        const sizes = {};
        for (const k of keys) {
          const btn = el && el.querySelector(".wf-place-card-" + k);
          if (!btn) { sizes[k] = null; continue; }
          const r = btn.getBoundingClientRect();
          sizes[k] = { width: r.width, height: r.height };
        }
        return {
          innerWidth: window.innerWidth,
          innerHeight: window.innerHeight,
          scrollWidth: document.documentElement.scrollWidth,
          cardWidth: rect ? +rect.width.toFixed(1) : null,
          sizes,
        };
      }, CARD_CONTROL_KEYS);
      const controls = visibleControlCount(got.sizes);
      // THE ASSERTION, NOT THE ASSUMPTION: read the width back and check it.
      ctx.ok("the iframe/page actually measured 390px wide (not a silent resize no-op)", got.innerWidth === 390, 390, got.innerWidth);
      ctx.ok("no horizontal overflow at 390px", got.scrollWidth <= 392, "<= 392px", got.scrollWidth);
      ctx.ok("the first card fits within the 390px viewport", got.cardWidth != null && got.cardWidth <= 390, "<= 390px", got.cardWidth);
      ctx.ok("all 4 controls are visible (non-zero size) at 390px, none clipped off-card", controls === 4, 4, controls);
    },
  },
];

// Fail loudly at import time if the data itself is malformed — this is
// hermetic (no network) and doubles as documentation of the contract every
// entry must satisfy.
for (const s of SCENARIOS) {
  if (!s || typeof s !== "object") throw new Error("scenarios.mjs: a SCENARIOS entry is not an object");
  if (!s.id || typeof s.id !== "string") throw new Error("scenarios.mjs: every scenario needs a string id");
  if (!REQUIRED_FLOWS.includes(s.flow)) throw new Error(`scenarios.mjs: ${s.id} has flow "${s.flow}", not one of REQUIRED_FLOWS`);
  if (typeof s.run !== "function") throw new Error(`scenarios.mjs: ${s.id}.run must be a function`);
  if (!s.name || !s.description) throw new Error(`scenarios.mjs: ${s.id} needs a name and description`);
}
