"use client";

// lib/useLocalTrends.js — location-aware local trends, with no UI.
//
// Wired to the same location state PageInner already keeps (app/home.js):
//   signedIn  — supabase.auth session (user is non-null only after getSession)
//   manual     — manualRef, true after a city pick (goToSearchCity) and false
//                after "use my current location" (recenterToMe)
//   locName    — the city label, including a resolved near= city
//   near       — searchRecoveryNear, the guide near= label (lib/searchDeepLink.js)
//   center     — map center
//   deviceLoc  — the device's current point
//
// The hook asks /api/trends/local with the area slug only. It does not send
// coordinates or an account id. Location changes debounce
// (lib/localTrendsArea.js stepTrendFetch). Nothing in this file renders.
// The page stores the result on a ref and does not show it. A visible rail
// needs a separate founder approval. Flag off, capped, and errors stay empty.

import { useEffect, useRef, useState } from "react";
import {
  LOCAL_TRENDS_DEBOUNCE_MS,
  areaFromLocationState,
  flushTrendFetch,
  stepTrendFetch,
} from "./localTrendsArea.js";

const IDLE = Object.freeze({ area: null, places: [], reason: "idle", cached: false });

function pointOf(point) {
  if (!point || !Number.isFinite(Number(point.lat)) || !Number.isFinite(Number(point.lng))) return null;
  return { lat: Number(point.lat), lng: Number(point.lng) };
}

export function useLocalTrends(location) {
  const loc = location || {};
  const signedIn = !!loc.signedIn;
  const manual = loc.manual === true;
  const locName = typeof loc.locName === "string" ? loc.locName : "";
  const near = typeof loc.near === "string" ? loc.near : "";
  const deviceLoc = pointOf(loc.deviceLoc);
  const center = pointOf(loc.center);
  const area = signedIn ? areaFromLocationState({ signedIn, manual, locName, near, deviceLoc, center }).area : null;
  const authRef = useRef(loc.getAuthHeaders);
  authRef.current = loc.getAuthHeaders;
  const fetchRef = useRef(loc.fetchImpl);
  fetchRef.current = loc.fetchImpl;
  const trendRef = useRef({ settled: null, pending: null, due: null });
  const [state, setState] = useState(IDLE);

  useEffect(() => {
    const now = Date.now();
    const next = stepTrendFetch(
      trendRef.current,
      { signedIn, manual, locName, near, deviceLoc, center },
      now,
      LOCAL_TRENDS_DEBOUNCE_MS,
    );
    trendRef.current = { settled: next.settled, pending: next.pending, due: next.due };
    if (!next.area) {
      const reason = signedIn ? "no_area" : "signed_out";
      setState((prev) => (prev.area == null && prev.places.length === 0 && prev.reason === reason ? prev : { area: null, places: [], reason, cached: false }));
      return undefined;
    }
    let cancel = false;
    const run = async (slug) => {
      try {
        let headers = {};
        try {
          if (authRef.current) headers = (await authRef.current()) || {};
        } catch { headers = {}; }
        const token = headers.Authorization || headers.authorization;
        if (!token) {
          if (!cancel) setState({ area: slug, places: [], reason: "signed_out", cached: false });
          trendRef.current = { ...trendRef.current, settled: null };
          return;
        }
        const doFetch = fetchRef.current || fetch;
        const res = await doFetch("/api/trends/local?area=" + encodeURIComponent(slug), {
          headers: { accept: "application/json", authorization: token.startsWith("Bearer ") ? token : "Bearer " + token },
          cache: "no-store",
        });
        const json = await res.json().catch(() => null);
        if (cancel) return;
        const places = json && Array.isArray(json.places) ? json.places : [];
        setState({
          area: slug,
          places,
          reason: (json && json.reason) || (places.length ? "ok" : "empty"),
          cached: !!(json && json.cached),
        });
      } catch {
        if (!cancel) setState({ area: slug, places: [], reason: "error", cached: false });
      }
    };
    if (next.fire) run(next.fire);
    if (next.due == null || next.pending == null || next.pending === next.settled) {
      return () => { cancel = true; };
    }
    const pending = next.pending;
    const due = next.due;
    const timer = setTimeout(() => {
      const flushed = flushTrendFetch(trendRef.current, Date.now());
      trendRef.current = { settled: flushed.settled, pending: flushed.pending, due: flushed.due };
      if (flushed.fire) run(flushed.fire);
    }, Math.max(0, due - Date.now()));
    return () => { cancel = true; clearTimeout(timer); };
  }, [area, signedIn, manual, locName, near, deviceLoc && deviceLoc.lat, deviceLoc && deviceLoc.lng, center && center.lat, center && center.lng]);

  return state;
}
