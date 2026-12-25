"use client";
import { openShareFlow } from "../../lib/shareFlow.js";
import { shareOut } from "../../lib/shareOut.js";

import { useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import RankedExperiencePage from "./RankedExperiencePage";
import NightOutRails from "./NightOutRails";
import { BackControl } from "../best-beaches/[metro]/parts";
import { editorialIntentHeader } from "../../lib/collectionHeader";
import { INTENT_PAGES } from "../../lib/intentPages";
import { areaSeasonalContext } from "../../lib/areaSeasonalContext";
import { currentSeason } from "../../lib/seasons";
import { usePosterEvents } from "./usePosterEvents";
import PosterEventCard from "./PosterEventCard";
import { readStoredCenter, INTENT_CHOOSER_CITIES } from "../../lib/intentLocationFallback.js";
import { requestDevicePoint } from "../../lib/visitorLocation.js";
import {
  resolveTonightLocation,
  sameTonightLocation,
  deviceOverrideMatchesUrl,
  tonightLocationNotice,
  tonightLocationSourceCopy,
  buildTonightCityHref,
  buildTonightShareUrl,
  tonightPageTitle,
} from "../../lib/tonightLocation.js";
import { styleHtml } from "../../lib/styleHtml.js";
import IntentLocationChooser from "./IntentLocationChooser";
import VisitorAreaNotice from "./VisitorAreaNotice";

export default function NightOutIntentPage() {
  const def = INTENT_PAGES.tonight;
  const sp = useSearchParams();
  const [copied, setCopied] = useState(false);
  const urlCity = (sp.get("city") || "").slice(0, 80);
  const rawLat = sp.get("lat");
  const rawLng = sp.get("lng");
  const hasUrlParams = Boolean(urlCity.trim() || (rawLat && rawLat.trim()) || (rawLng && rawLng.trim()));

  // SSR and initial client render use URL params only so hydration never drifts.
  // Explicit known Florida cities immediately win over mismatched URL coords.
  // Cold bare /tonight is strictly picker-first: locating stays false so the
  // chooser renders immediately with zero background /api/geo or rail fetches.
  const [loc, setLoc] = useState(() => resolveTonightLocation({ urlCity, urlLat: rawLat, urlLng: rawLng }));
  const locating = false;
  const [gpsState, setGpsState] = useState("idle"); // idle | asking | denied | outside
  const requestSeqRef = useRef(0);
  const deviceOverrideRef = useRef(null);

  useEffect(() => {
    const seq = ++requestSeqRef.current;
    const liveSp = typeof window !== "undefined" ? new URLSearchParams(window.location.search || "") : null;
    const effCity = liveSp ? (liveSp.get("city") || "").slice(0, 80) : urlCity;
    const effLat = liveSp ? liveSp.get("lat") : rawLat;
    const effLng = liveSp ? liveSp.get("lng") : rawLng;

    const activeOverride = deviceOverrideRef.current;
    if (deviceOverrideMatchesUrl(activeOverride, { urlCity: effCity, urlLat: effLat, urlLng: effLng })) {
      setLoc((prev) => (sameTonightLocation(prev, activeOverride) ? prev : activeOverride));
      return undefined;
    }
    deviceOverrideRef.current = null;

    const stored = readStoredCenter();
    const next = resolveTonightLocation({ urlCity: effCity, urlLat: effLat, urlLng: effLng, stored });
    setLoc((prev) => (sameTonightLocation(prev, next) ? prev : next));
    if (!next.needsAsyncLookup) {
      return undefined;
    }

    // Cold bare /tonight: never call /api/geo in the background and never hide
    // the city picker behind a loading placeholder. Only adopt an already-granted
    // browser fix silently (never prompting); otherwise stay picker-first.
    let cancelled = false;
    requestDevicePoint({
      geolocation: typeof navigator !== "undefined" ? navigator.geolocation : null,
      permissions: typeof navigator !== "undefined" ? navigator.permissions : null,
      ask: "granted",
    }).then((device) => {
      if (cancelled || requestSeqRef.current !== seq) return;
      if (!device) return;
      const fromDevice = resolveTonightLocation({ device });
      deviceOverrideRef.current = fromDevice;
      setLoc((prev) => (sameTonightLocation(prev, fromDevice) ? prev : fromDevice));
    });
    return () => { cancelled = true; };
  }, [urlCity, rawLat, rawLng, hasUrlParams]);

  useEffect(() => {
    if (typeof document === "undefined") return;
    document.title = tonightPageTitle(loc.ready ? loc.city : "");
  }, [loc.ready, loc.city]);

  const handleSelectCity = (city) => {
    if (!city || !city.name) return;
    requestSeqRef.current += 1;
    deviceOverrideRef.current = null;
    setGpsState("idle");
    const next = resolveTonightLocation({ urlCity: city.name });
    setLoc((prev) => (sameTonightLocation(prev, next) ? prev : next));
    if (typeof window !== "undefined" && window.history && typeof window.history.replaceState === "function") {
      const nextHref = buildTonightCityHref(window.location.search, city);
      window.history.replaceState(null, "", nextHref);
    }
  };

  const handleUseLocation = () => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      setGpsState("denied");
      return;
    }
    const seq = ++requestSeqRef.current;
    setGpsState("asking");
    navigator.geolocation.getCurrentPosition(
      (position) => {
        if (requestSeqRef.current !== seq) return;
        const resolved = resolveTonightLocation({
          device: {
            lat: position?.coords?.latitude,
            lng: position?.coords?.longitude,
          },
        });
        // Retain fresh deliberate GPS (or out-of-coverage status) across the
        // coordinate-free replaceState("/tonight?city=..." or "/tonight")
        // re-render so useEffect never silently reverts off-center GPS back
        // to downtown city-center coords or conflicting stored wf_center.
        deviceOverrideRef.current = resolved;
        setGpsState("idle");
        setLoc(resolved);
        // Never write precise GPS coordinates into the URL bar.
        if (typeof window !== "undefined" && window.history && typeof window.history.replaceState === "function") {
          const nextCity = resolved.ready && resolved.city ? { name: resolved.city } : null;
          window.history.replaceState(null, "", buildTonightCityHref(window.location.search, nextCity));
        }
      },
      () => {
        if (requestSeqRef.current !== seq) return;
        setGpsState("denied");
      },
      { timeout: 8000, maximumAge: 300000 },
    );
  };

  const areaCtx = areaSeasonalContext(loc.ready ? loc.city : "", currentSeason());
  const header = editorialIntentHeader("tonight", loc.headingCity || "Florida", areaCtx);
  const posterEvents = usePosterEvents({
    active: loc.ready,
    center: loc.ready ? { lat: loc.lat, lng: loc.lng } : null,
    city: loc.ready ? loc.city : "",
    mode: "night-out",
  });
  const eventSurface = useMemo(() => ({
    pending: posterEvents.pending,
    failed: posterEvents.failed,
    byRail: Object.fromEntries(Object.entries(posterEvents.byRail || {}).map(([railId, events]) => [
      railId,
      (Array.isArray(events) ? events : []).map((event, index) => <PosterEventCard
        key={event.id} event={event} rank={index + 1} surface={`night_out_${railId}`} />),
    ])),
  }), [posterEvents]);

  const share = () => {
    const url = buildTonightShareUrl(typeof window !== "undefined" ? window.location.href : "/tonight", loc);
    openShareFlow({ title: header.eyebrow || "Night Out", url }, () => { setCopied(true); setTimeout(() => setCopied(false), 1800); });
  };

  const unresolvedNotice = !loc.ready && !locating ? tonightLocationNotice(loc.noticeKind) : "";
  const activeGpsNotice = loc.ready && gpsState === "denied" ? tonightLocationNotice("gps-denied") : "";
  const sourceCopy = loc.ready ? tonightLocationSourceCopy(loc) : "";

  return <RankedExperiencePage
    topLeft={<BackControl fallback="/" variant="editorial" />}
    titleTop={header.title} subtitle={header.deck}
    actionSlot={<button onClick={share} style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8, minHeight: 46, padding: "10px 20px", borderRadius: 14, border: "1px solid rgba(17,24,36,.12)", background: def.accent, color: "#111824", fontSize: 12.5, fontWeight: 850, cursor: "pointer", whiteSpace: "nowrap" }}>
      {copied ? "Link copied" : "Share this list"} <span aria-hidden="true">↗</span>
    </button>}
  >
    <style dangerouslySetInnerHTML={styleHtml(SWITCHER_CSS)} />
    <VisitorAreaNotice source={loc.source} />
    {loc.ready ? (
      <nav aria-label="Switch Florida city" className="wf-tonight-switcher" data-tonight-city-switcher="">
        <div className="wf-tonight-switcher-top">
          <span className="wf-tonight-switcher-label" data-tonight-location-source={loc.source}>
            {sourceCopy}
          </span>
          <button
            type="button"
            className={loc.source === "device" ? "wf-tonight-switcher-gps is-active" : "wf-tonight-switcher-gps"}
            aria-pressed={loc.source === "device"}
            onClick={handleUseLocation}
            disabled={gpsState === "asking"}
          >
            {gpsState === "asking" ? "Finding you…" : "Use my location"}
          </button>
        </div>
        <div className="wf-tonight-switcher-cities" role="group" aria-label="Florida cities">
          {INTENT_CHOOSER_CITIES.map((city) => {
            const activeCity = loc.source !== "device" && loc.citySlug === city.slug;
            return (
              <button
                key={city.slug}
                type="button"
                className={activeCity ? "wf-tonight-pill is-active" : "wf-tonight-pill"}
                data-city-slug={city.slug}
                aria-pressed={activeCity}
                onClick={() => handleSelectCity(city)}
              >
                {city.name}
              </button>
            );
          })}
        </div>
        {activeGpsNotice ? <p role="status" className="wf-tonight-notice-inline">{activeGpsNotice}</p> : null}
      </nav>
    ) : null}
    {unresolvedNotice ? (
      <p role="status" className="wf-tonight-notice" data-tonight-location-notice={loc.noticeKind}>
        {unresolvedNotice}
      </p>
    ) : null}
    <NightOutRails
      active
      center={loc.ready ? { lat: loc.lat, lng: loc.lng } : null}
      city={loc.ready ? loc.city : ""}
      eventsSlot={(mode) => mode === "night-out" ? eventSurface : null}
      emptyLocation={
        <IntentLocationChooser
          intent="tonight"
          locating={locating}
          onSelectCity={handleSelectCity}
          onUseLocation={handleUseLocation}
          gpsStatus={gpsState}
        />
      }
    />
  </RankedExperiencePage>;
}

const SWITCHER_CSS = `
.wf-tonight-switcher{margin:0 0 18px;padding:12px 14px;border:1px solid rgba(255,255,255,.1);border-radius:14px;background:#0A0F18;max-width:100%;box-sizing:border-box}
.wf-tonight-switcher-top{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:8px;margin-bottom:10px}
.wf-tonight-switcher-label{font-size:12.5px;font-weight:800;letter-spacing:.03em;color:#E6EBF2}
.wf-tonight-switcher-gps{min-height:34px;padding:6px 12px;border:1px solid rgba(249,115,22,.45);border-radius:999px;background:rgba(249,115,22,.12);color:#FDBA74;font:inherit;font-size:12px;font-weight:800;cursor:pointer;white-space:nowrap}
.wf-tonight-switcher-gps.is-active{border-color:#F97316;background:#F97316;color:#111824;font-weight:850}
.wf-tonight-switcher-gps[disabled]{opacity:.65;cursor:progress}
.wf-tonight-switcher-cities{display:flex;flex-wrap:wrap;gap:6px}
.wf-tonight-pill{display:inline-flex;align-items:center;min-height:34px;padding:6px 11px;border:1px solid rgba(255,255,255,.14);border-radius:999px;background:#131D2B;color:#E6EBF2;font:inherit;font-size:12.5px;font-weight:750;cursor:pointer;max-width:100%}
.wf-tonight-pill:hover,.wf-tonight-pill:focus-visible{border-color:#F97316;color:#FDBA74}
.wf-tonight-pill.is-active{border-color:#F97316;background:#F97316;color:#111824;font-weight:850}
.wf-tonight-notice{margin:0 0 12px;padding:12px 14px;border:1px solid rgba(249,115,22,.28);border-radius:12px;background:rgba(249,115,22,.08);color:#F1F5F9;font-size:13.5px;line-height:1.45}
.wf-tonight-notice-inline{margin:10px 0 0;color:#AEB9C8;font-size:12.5px;line-height:1.45}
`;
