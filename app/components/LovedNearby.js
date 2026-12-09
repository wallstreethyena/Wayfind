"use client";

import { useEffect, useRef, useState } from "react";
import { safeLocalStorage, safeSessionStorage } from "../../lib/safeStorage.js";
import { styleHtml } from "../../lib/styleHtml.js";
import { track } from "../../lib/track.js";
import {
  LOVED_NEARBY_COPY,
  LOVED_NEARBY_DISMISS_KEY,
  LOVED_NEARBY_SHOWN_KEY,
  gatherLovedNearby,
  lovedNearbyEventProps,
  readBrowserLovedStorage,
  readLovedSession,
  readMemoryLayerEnabled,
  visitorOrigin,
} from "../../lib/lovedNearby.js";

const LOVED_NEARBY_CSS = ".wf-loved-nearby{display:flex;align-items:stretch;gap:8px;width:100%;max-width:100%;box-sizing:border-box;margin:0 0 12px;background:#141A22;border:1px solid #354153;border-radius:14px;overflow:hidden}.wf-loved-nearby-open{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;justify-content:center;gap:2px;padding:12px;text-decoration:none}.wf-loved-nearby-line{font-size:13px;line-height:1.35;color:#FDBA74}.wf-loved-nearby-name{font-size:16px;font-weight:700;line-height:1.3;color:#F8FAFC;overflow-wrap:anywhere}.wf-loved-nearby-dismiss{flex:0 0 auto;align-self:center;min-width:44px;min-height:44px;margin:8px;padding:0 12px;border-radius:10px;border:1px solid #354153;background:#1C2430;color:#E2E8F0;font:600 13px/1 system-ui,sans-serif;cursor:pointer}.wf-loved-nearby-open:focus-visible,.wf-loved-nearby-dismiss:focus-visible{outline:2px solid #F97316;outline-offset:2px}";

async function fetchOwnOutcomes() {
  try {
    const { supabase } = await import("../../lib/supabase.js");
    if (!supabase || typeof supabase.auth?.getSession !== "function") return [];
    const { data } = await supabase.auth.getSession();
    const token = data && data.session && data.session.access_token;
    if (!token) return [];
    const res = await fetch("/api/memory/loved", {
      headers: { Authorization: "Bearer " + token },
      cache: "no-store",
    });
    if (!res.ok) return [];
    const body = await res.json();
    const places = body && Array.isArray(body.places) ? body.places : [];
    return places.map((row) => ({
      id: row && row.id,
      ts: row && row.ts,
      source: "outcome",
    }));
  } catch (e) {
    return [];
  }
}

export default function LovedNearby({ center, catalog, signedIn }) {
  const [place, setPlace] = useState(null);
  const serverRef = useRef({ promise: null });
  const shownRef = useRef("");

  useEffect(() => {
    let dead = false;
    const enabled = readMemoryLayerEnabled({
      posthog: typeof window !== "undefined" ? window.posthog : null,
      search: typeof window !== "undefined" ? window.location.search : "",
      hostname: typeof window !== "undefined" ? window.location.hostname : "",
    });
    if (!enabled) {
      setPlace(null);
      return undefined;
    }
    const origin = visitorOrigin(center);
    if (!origin) {
      setPlace(null);
      return undefined;
    }
    const local = safeLocalStorage();
    const sessionStore = safeSessionStorage();
    const storage = readBrowserLovedStorage(local);
    const session = readLovedSession(sessionStore);
    let cancelled = false;
    (async () => {
      let serverPlaces = [];
      if (signedIn) {
        if (!serverRef.current.promise) serverRef.current.promise = fetchOwnOutcomes();
        serverPlaces = await serverRef.current.promise;
      }
      if (dead || cancelled) return;
      const result = gatherLovedNearby({
        enabled: true,
        origin,
        storage,
        catalog,
        serverPlaces,
        now: Date.now(),
        session,
      });
      if (result.place && !session.shownId && sessionStore) {
        try { sessionStore.setItem(LOVED_NEARBY_SHOWN_KEY, result.place.id); } catch (e) {}
      }
      if (!dead) setPlace(result.place);
    })();
    return () => { dead = true; cancelled = true; };
  }, [center, catalog, signedIn]);

  useEffect(() => {
    if (!place || shownRef.current === place.id) return undefined;
    shownRef.current = place.id;
    track("loved_nearby_shown", lovedNearbyEventProps(place));
    return undefined;
  }, [place]);

  if (!place) return null;

  const onOpen = () => {
    track("loved_nearby_click", lovedNearbyEventProps(place));
  };
  const onDismiss = () => {
    track("loved_nearby_dismiss", lovedNearbyEventProps(place));
    const sessionStore = safeSessionStorage();
    if (sessionStore) {
      try { sessionStore.setItem(LOVED_NEARBY_DISMISS_KEY, "1"); } catch (e) {}
    }
    setPlace(null);
  };

  return (
    <section className="wf-loved-nearby" aria-label={LOVED_NEARBY_COPY} data-loved-nearby="1">
      <style dangerouslySetInnerHTML={styleHtml(LOVED_NEARBY_CSS)} />
      <a className="wf-loved-nearby-open" href={place.href} onClick={onOpen}>
        <span className="wf-loved-nearby-line">{LOVED_NEARBY_COPY}</span>
        <span className="wf-loved-nearby-name">{place.name}</span>
      </a>
      <button type="button" className="wf-loved-nearby-dismiss" onClick={onDismiss}>Close</button>
    </section>
  );
}
