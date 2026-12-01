// lib/searchShareUrl.js — the shareable search URL, and its app handoff.
//
// Search itself lives in the app shell: app/home.js already restores a
// search from /?q=<text> (plus the guide companions intent=place and
// near=<City, FL>) and runs it through submitSearch once the center is
// known. /search?q=... is the public, shareable spelling of that same
// state — a thin bridge route (app/search/page.js) that hands off to the
// /?q= form, exactly the way /events hands off to /?go=events. There is
// The bridge forwards the query, near market, and optional place intent,
// catalog facets, or public similarity seed. A facet-only link with no
// market uses the reader's center. Shared URLs carry no coordinates.
//
// Length caps mirror the consumers: /api/search slices q at 160 and
// home.js slices the guide near= at 160, so the bridge never forwards
// more than the search would accept anyway.

import { experienceFacet } from "./experienceCatalog.js";

export const SEARCH_QUERY_MAX = 160;
export const SEARCH_NEAR_MAX = 160;
export const SEARCH_INTENT_MAX = 160;

function clean(value, max) {
  return String(value == null ? "" : value).trim().slice(0, max);
}

function first(searchParams, key) {
  if (!searchParams) return "";
  if (typeof searchParams.get === "function") {
    try { return searchParams.get(key) || ""; } catch (e) { return ""; }
  }
  const v = searchParams[key];
  return Array.isArray(v) ? v[0] || "" : v || "";
}

export function experienceSearchParams(searchParams) {
  const input = typeof searchParams?.getAll === "function"
    ? searchParams.getAll("facet")
    : Array.isArray(searchParams?.facet) ? searchParams.facet : [searchParams?.facet];
  const facets = [...new Set(input.slice(0, 8).map((value) => experienceFacet(value)?.id).filter(Boolean))];
  const rawId = String(first(searchParams, "similar")).trim();
  const similar = /^[a-z0-9][a-z0-9:_-]{0,159}$/i.test(rawId) ? rawId : "";
  return { facets, similar };
}

/**
 * The supported search state in a URL, normalized. Empty fields are
 * absent, never empty strings, so callers can test presence directly.
 */
export function searchShareState(searchParams) {
  const q = clean(first(searchParams, "q"), SEARCH_QUERY_MAX);
  const intent = clean(first(searchParams, "intent"), SEARCH_INTENT_MAX);
  const near = clean(first(searchParams, "near"), SEARCH_NEAR_MAX);
  const state = {};
  if (q) state.q = q;
  if (intent) state.intent = intent;
  // near= only steers a search the URL actually runs (home.js reads it
  // solely as the companion of q/intent), so it never travels alone.
  if (near && (q || intent)) state.near = near;
  if (q) {
    const { facets, similar } = experienceSearchParams(searchParams);
    if (facets.length) state.facets = facets;
    if (similar) state.similar = similar;
  }
  return state;
}

/** The shareable URL itself: /search?q=... — what a reader copies. */
export function searchSharePath(searchParams) {
  const state = searchShareState(searchParams);
  const sp = new URLSearchParams();
  if (state.q) sp.set("q", state.q);
  if (state.intent) sp.set("intent", state.intent);
  if (state.near) sp.set("near", state.near);
  for (const facet of state.facets || []) sp.append("facet", facet);
  if (state.similar) sp.set("similar", state.similar);
  const qs = sp.toString();
  return "/search" + (qs ? "?" + qs : "");
}

/**
 * Where the bridge lands: the /?q= form app/home.js already consumes.
 * A /search with no query is just the homepage — no empty search runs.
 */
export function searchAppTarget(searchParams) {
  const state = searchShareState(searchParams);
  const sp = new URLSearchParams();
  if (state.q) sp.set("q", state.q);
  if (state.intent) sp.set("intent", state.intent);
  if (state.near) sp.set("near", state.near);
  for (const facet of state.facets || []) sp.append("facet", facet);
  if (state.similar) sp.set("similar", state.similar);
  const qs = sp.toString();
  return "/" + (qs ? "?" + qs : "");
}
