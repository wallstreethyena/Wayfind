"use client";
import { eventActionFields } from "../../lib/shareContext.js";
import { listingCardPhoto } from "../../lib/placePhoto.js";
import { openShareFlow } from "../../lib/shareFlow.js";
import { shareOut } from "../../lib/shareOut.js";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import RankedExperiencePage from "./RankedExperiencePage";
import RailLoading from "./RailLoading";
import RailHeading from "./RailHeading";
import RailCard, { RailNav, RailDots } from "./RailCard";
import IconicPlaceCard from "./IconicPlaceCard";
import ThemeParkRail from "./ThemeParkRail";
import IntentPartnerPick from "./IntentPartnerPick";
import { usePagedRail } from "./usePagedRail";
import { BackControl } from "../best-beaches/[metro]/parts";
import { FAMILY_DAY_RAILS, FAMILY_EVENT_PAGE_SIZE, matchesFamilyFilters } from "../../lib/familyDayTaxonomy";
import { familyFilterFacts } from "../../lib/familyDayEvidence";
import { resolveLocationContext, milesBetween } from "../../lib/locationHonesty";
import { nowContext } from "../../lib/nowContext";
import { canonicalShareUrl } from "../../lib/site";
import { track } from "../../lib/track";
import { readStoredCenter, fetchIpCenter } from "../../lib/intentLocationFallback.js";
import { resolveVisitorLocation } from "../../lib/visitorLocation.js";
import IntentLocationChooser from "./IntentLocationChooser";
import VisitorAreaNotice from "./VisitorAreaNotice";
import { useCuratedRows } from "../../lib/curatorPicks.js";
import { normalizePartnerCity } from "../../lib/intentPartnerPicks.js";
import { styleHtml } from "../../lib/styleHtml.js";

const COLORS = { text: "#F1F5F9", muted: "#9AA6B6", border: "rgba(255,255,255,.11)", panel: "#0B111B", accent: "#22C55E" };
const DISTANCES = [10, 25, 50];
// Official iFLY Orlando structured geo, 8969 International Drive:
// https://www.iflyworld.com/orlando (verified 2026-10-15).
const IFLY_ORLANDO = Object.freeze({ lat: 28.4342664, lng: -81.4716144 });
const INDOOR_FAMILY_OFFERS = Object.freeze(["orlando-ifly-adrenaline"]);

const FILTERS = [
  { key: "ages", label: "Published ages", options: [
    ["baby", "Babies"], ["toddler", "Toddlers"], ["kid", "Kids"], ["tween", "Tweens"], ["teen", "Teens"], ["all-ages", "All ages"],
  ] },
  { key: "weather", label: "Weather fit", options: [
    ["indoor", "Indoors"], ["outdoor", "Outdoors"], ["shaded", "Shade available"], ["heat-friendly", "Heat friendly"],
  ] },
  { key: "cost", label: "Cost", options: [
    ["free", "Free"], ["ticketed", "Ticketed"],
  ] },
  { key: "duration", label: "Time", options: [
    ["quick", "Quick stop"], ["half-day", "Half day"], ["full-day", "Full day"],
  ] },
  { key: "logistics", label: "Planning", options: [
    ["parking", "Parking info"], ["reservation", "Reservations"], ["walk-up", "Walk-up"], ["stroller", "Strollers"], ["stroller-parking", "Stroller parking"], ["changing", "Changing facilities"], ["height", "Height rules"],
  ] },
  { key: "style", label: "Style", options: [
    ["hands-on", "Hands-on"], ["educational", "Educational"], ["animal-focused", "Animals"], ["nature", "Nature"], ["show", "Show"], ["active", "Active"],
  ] },
  { key: "composition", label: "Group", options: [
    ["mixed-ages", "Mixed ages"], ["young-children", "Young children"], ["older-kids", "Older kids"],
  ] },
];

function familyLocation({ urlCity = "", urlLat = NaN, urlLng = NaN, stored = null } = {}) {
  const point = { lat: Number(urlLat), lng: Number(urlLng) };
  const hasUrlPoint = Number.isFinite(point.lat) && Number.isFinite(point.lng);
  let city = String(urlCity || "").slice(0, 40);
  if (!city && hasUrlPoint && stored) {
    const distance = milesBetween(point, stored);
    if (Number.isFinite(distance) && distance <= 25) city = stored.loc || "";
  }
  const ctx = resolveLocationContext({ urlCity: city, urlLat, urlLng, stored: hasUrlPoint ? null : stored });
  return { lat: ctx.lat, lng: ctx.lng, city: ctx.city || "" };
}


const FACT_LABELS = {
  indoor: "Indoors", outdoor: "Outdoors", shaded: "Shade", "heat-friendly": "Heat friendly",
  free: "Free", ticketed: "Ticketed", quick: "Quick stop", "half-day": "Half day", "full-day": "Full day",
  "hands-on": "Hands-on", educational: "Educational", "animal-focused": "Animal-focused", nature: "Nature", show: "Show", active: "Active",
  "mixed-ages": "Mixed ages", "young-children": "Young children", "older-kids": "Older kids",
};

function PlanningFacts({ place }) {
  const facts = familyFilterFacts(place && (place.place_id || place.id));
  if (!facts) return null;
  const labels = [];
  if (FACT_LABELS[facts.duration_recommendation]) labels.push(FACT_LABELS[facts.duration_recommendation]);
  if (facts.stroller === true) labels.push("Strollers");
  if (facts.stroller_parking === true) labels.push("Stroller parking");
  if (facts.changing_facilities === true) labels.push("Changing facilities");
  else if (facts.changing_facilities === false) labels.push("No changing facilities listed");
  if (facts.height_restrictions === true) labels.push("Height rules");
  if (facts.reservation_required === true) labels.push("Reservation needed");
  else if (facts.reservation_required === false) labels.push("Walk-up possible");
  if (facts.parking === true) labels.push("Parking info");
  for (const value of facts.weather_fit || []) if (FACT_LABELS[value]) labels.push(FACT_LABELS[value]);
  if (FACT_LABELS[facts.cost]) labels.push(FACT_LABELS[facts.cost]);
  for (const value of facts.style || []) if (FACT_LABELS[value]) labels.push(FACT_LABELS[value]);
  for (const value of facts.composition || []) if (FACT_LABELS[value]) labels.push(FACT_LABELS[value]);
  const unique = [...new Set(labels)].slice(0, 4);
  const source = Array.isArray(facts.sources) ? facts.sources[0] : null;
  if (!unique.length && !source) return null;
  return (
    <span className="wf-family-fact" title={unique.join(" · ") || "Verified family planning information"}>
      {unique.length ? unique.join(" · ") : "Verified info"}
      {source ? <a href={source} target="_blank" rel="noopener noreferrer" onClick={(event) => event.stopPropagation()} aria-label={`Open verified planning source for ${place.name}`}>Source ↗</a> : null}
    </span>
  );
}

async function fetchFamilyRail({ lat, lng, radiusMi, railId, filters, indoorOnly, signal }) {
  const query = new URLSearchParams({
    lat: String(lat), lng: String(lng), radiusMi: String(radiusMi), rail: railId,
  });
  if (indoorOnly) query.set("indoorOnly", "1");
  if (Object.keys(filters).length) query.set("filters", JSON.stringify(filters));
  const response = await fetch("/api/family-day?" + query.toString(), { signal });
  let body = null;
  try { body = await response.json(); } catch (error) {}
  if (!response.ok || !body || !Array.isArray(body.places)) {
    throw new Error((body && body.error) || `Request returned ${response.status}`);
  }
  return body;
}

export function FamilyEventCard({ event, eager = false }) {
  const href = event.href || event.dest || null;
  const rawDistance = event.distMi ?? event.distanceMi;
  const distance = rawDistance != null && Number.isFinite(Number(rawDistance))
    ? `${Number(rawDistance) < 10 ? Number(rawDistance).toFixed(1) : Math.round(Number(rawDistance))} mi`
    : null;
  const photo = listingCardPhoto(event) || null;
  const raw = typeof event.image === "string" ? event.image : "";
  return <RailCard
    photo={photo}
    photoFallback={raw && photo && raw !== photo ? raw : null}
    eagerMedia={eager}
    mediaPriority={eager ? "high" : "low"}
    title={event.name}
    eyebrow="Family event"
    facts={[event.whenFact, event.venue, distance, event.price].filter(Boolean)}
    href={href}
    ariaLabel={`Open ${event.name}`}
    cta={href ? { label: "Event details", href } : null}
    actionItem={{ ...eventActionFields(event), id: event.id, type: "event", title: event.name, image: photo, url: href }}
    surface="family_day_event"
  />;
}

function FamilyRail({ rail, loc, radiusMi, filters, weatherSettled, weatherPaused, retryAll, onOpenPlace, cardActions, indoorOnly }) {
  const sectionRef = useRef(null);
  const cardRailRef = useRef(null);
  const [visible, setVisible] = useState(false);
  const [state, setState] = useState({ status: "idle", places: [], truncated: false, more: false, matched: 0 });
  const [retry, setRetry] = useState(0);
  const filterKey = useMemo(() => JSON.stringify(filters), [filters]);

  useEffect(() => {
    const node = sectionRef.current;
    if (!node || visible) return undefined;
    if (typeof IntersectionObserver === "undefined") { setVisible(true); return undefined; }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) { setVisible(true); observer.disconnect(); }
    }, { rootMargin: "500px 0px" });
    observer.observe(node);
    return () => observer.disconnect();
  }, [visible]);

  useEffect(() => {
    if (!visible || weatherPaused || !Number.isFinite(loc.lat) || !Number.isFinite(loc.lng)) return undefined;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(new Error("family rail deadline")), 12000);
    let live = true;
    setState({ status: "loading", places: [], truncated: false, more: false, matched: 0 });
    fetchFamilyRail({ lat: loc.lat, lng: loc.lng, radiusMi, railId: rail.id, filters, indoorOnly, signal: controller.signal })
      .then((payload) => {
        if (!live) return;
        const places = payload.places.filter((place) => matchesFamilyFilters(place, filters));
        const eventsAvailable = rail.id !== "culture" ? null : payload.eventsFailed === true || !Array.isArray(payload.events) ? false : true;
        // Culture events are filtered against their reviewed event evidence in
        // the server adapter. They are not place IDs, so the place-evidence
        // helper below deliberately cannot re-classify them in the browser.
        const events = eventsAvailable ? payload.events : [];
        setState({ status: "ready", places, truncated: payload.truncated === true, more: payload.more === true, matched: Number(payload.matched) || places.length,
          events, eventsAvailable, eventsTruncated: payload.eventsTruncated === true, eventMatched: Number(payload.eventMatched) || events.length });
        try { track("family_day_rail_loaded", { rail: rail.id, places: places.length, radius_mi: radiusMi }); } catch (error) {}
      })
      .catch((error) => {
        if (live) setState({ status: "failed", places: [], truncated: false, more: false, matched: 0, error: error && error.message });
      })
      .finally(() => clearTimeout(timer));
    return () => { live = false; clearTimeout(timer); controller.abort(); };
  }, [visible, weatherPaused, loc.lat, loc.lng, radiusMi, rail.id, filterKey, indoorOnly, retry, retryAll]);

  const pageParams = useMemo(() => ({ lat: loc.lat, lng: loc.lng, radiusMi, rail: rail.id,
    filters: filterKey, indoorOnly: indoorOnly ? "1" : null }), [loc.lat, loc.lng, radiusMi, rail.id, filterKey, indoorOnly]);
  const paging = usePagedRail("/api/family-day", pageParams, {
    enabled: visible && !weatherPaused && state.status === "ready" && state.places.length > 0,
    seedItems: state.places, seedTotal: state.matched, itemsKey: "places", timeoutMs: 12000,
  });
  const cards = useCuratedRows(paging.items, { ranked: true }); // owner picks before render (lib/curatorPicks.js)
  const ready = !weatherPaused && weatherSettled && state.status === "ready";
  const eventPaging = usePagedRail("/api/family-day", { ...pageParams, view: "events" }, {
    enabled: rail.id === "culture" && ready && state.eventsAvailable === true && state.events.length > 0,
    seedItems: state.events, seedTotal: state.eventMatched, itemsKey: "events", size: FAMILY_EVENT_PAGE_SIZE, timeoutMs: 12000,
  });
  useEffect(() => {
    paging.sentinelRef(ready ? cardRailRef.current?.children[paging.sentinelIndex] : null);
    return () => paging.sentinelRef(null);
  }, [ready, cards.length, paging.sentinelIndex, paging.sentinelRef]);
  // Match the shared poster rule: a completed empty search is not a shelf.
  // Keep failed or incomplete reads visible so they can be retried.
  if (ready && state.places.length === 0 && !state.truncated
      && (rail.id !== "culture" || (state.eventsAvailable === true && !state.events.length && !state.eventsTruncated))) return null;
  return (
    <section ref={sectionRef} className="wf-family-section" aria-labelledby={`family-${rail.id}-title`}>
      <RailHeading id={`family-${rail.id}-title`} title={rail.title} description={`${rail.description} Within ${radiusMi} miles.`}>
        {ready && cards.length ? <RailNav railId={`family-${rail.id}`} loaded={cards.length}
          count={state.more && !state.truncated ? state.matched : cards.length}
          total={state.more && !state.truncated ? state.matched : cards.length} unit="picks" /> : null}
      </RailHeading>
      {weatherPaused ? <p className="wf-family-empty">Outdoor matches are paused because current weather is not a safe fit. Choose Indoors or clear the weather filter to see verified indoor options.</p> : null}
      {!weatherPaused && (!visible || !weatherSettled || state.status === "idle" || state.status === "loading") ? <RailLoading label={`Loading ${rail.title}`} /> : null}
      {!weatherPaused && state.status === "failed" ? (
        <div className="wf-family-message" role="alert">
          <p>These picks are taking longer than usual. Try again or come back shortly.</p>
          <button type="button" onClick={() => setRetry((value) => value + 1)}>Try this rail again</button>
        </div>
      ) : null}
      {ready && !cards.length ? (
        <p className="wf-family-empty">{state.truncated ? "This search reached its limit before finding a match. Try a smaller distance." : "No nearby place has enough explicit evidence for this rail and these filters. Unknown age, cost, access, or planning details are left unknown."}</p>
      ) : null}
      {ready && cards.length ? (
        <>
          <ol ref={cardRailRef} data-rail={`family-${rail.id}`} className="wf-family-card-rail wf-rail wf-rail-exploding" tabIndex="0" aria-label={`${rail.title}, horizontal list`}>
            {cards.map((place, index) => (
              <IconicPlaceCard
                key={place.id}
                place={place}
                rank={index + 1}
                href={`/p/${encodeURIComponent(place.id)}`}
                editorial={place.editorial || null}
                rankingNote={place.rankingNote || place.ranking_note || null}
                badge={<PlanningFacts place={place} />}
                onOpen={onOpenPlace ? () => onOpenPlace(place) : undefined}
                saved={cardActions.isSaved ? !!cardActions.isSaved(place.id) : undefined}
                liked={cardActions.isLiked ? !!cardActions.isLiked(place.id) : cardActions.liked ? !!cardActions.liked[place.id] : undefined}
                disliked={cardActions.isDisliked ? !!cardActions.isDisliked(place.id) : cardActions.disliked ? !!cardActions.disliked[place.id] : undefined}
                onSave={cardActions.onSave ? (event) => cardActions.onSave(event, place) : undefined}
                onLike={cardActions.onLike ? (event) => cardActions.onLike(event, place) : undefined}
                onDislike={cardActions.onDislike ? (event) => cardActions.onDislike(event, place) : undefined}
                onShare={cardActions.onShare ? () => cardActions.onShare(place, { city: loc.city }) : undefined}
                surface={`family_day_${rail.id}`}
                eagerMedia={rail.id === "beach" && index < 2}
              />
            ))}
          </ol>
          <RailDots railId={`family-${rail.id}`} count={cards.length} />
          {paging.loadingMore ? <p role="status" className="wf-family-note">Loading more picks…</p> : null}
          {paging.error ? <button type="button" className="wf-family-clear" onClick={paging.fetchMore}>Try loading more picks</button> : null}
          {state.truncated ? <p className="wf-family-note">Some places have not been checked in this area yet. Try a smaller distance.</p> : null}
        </>
      ) : null}
      {rail.id === "culture" && ready ? (
        <div className="wf-family-events">
          <h3>Family events happening nearby</h3>
          {state.eventsAvailable === false ? <p className="wf-family-empty">These event picks are taking longer than usual. Try again or come back shortly.</p> : null}
          {state.eventsAvailable === true && !state.events.length ? <p className="wf-family-empty">No verified family events match this location and these filters right now.</p> : null}
          {state.eventsAvailable === true && state.events.length ? (
            <>
              <ol className="wf-family-event-rail wf-rail wf-rail-exploding" tabIndex="0" aria-label="Family events, horizontal list">
                {eventPaging.items.map((event) => <FamilyEventCard key={event.id} event={event} />)}
              </ol>
              {eventPaging.loadingMore ? <p role="status" className="wf-family-note">Loading more events…</p> : null}
              {eventPaging.hasMore ? <button type="button" className="wf-family-clear" disabled={eventPaging.loadingMore}
                onClick={eventPaging.fetchMore}>{eventPaging.error ? "Try loading more events" : "Load more events"}</button> : null}
            </>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

function FamilyFilters({ filters, onChange, radiusMi, onRadius }) {
  return (
    <section className="wf-family-filters" aria-label="Family day filters">
      <div className="wf-family-distance">
        <strong>Distance</strong>
        <div>{DISTANCES.map((miles) => <button key={miles} type="button" aria-pressed={radiusMi === miles} className={radiusMi === miles ? "is-on" : ""} onClick={() => onRadius(miles)}>{miles} mi</button>)}</div>
      </div>
      <div className="wf-family-filter-grid">
        {FILTERS.map((facet) => (
          <label key={facet.key}>
            <span>{facet.label}</span>
            <select value={filters[facet.key] || ""} onChange={(event) => onChange(facet.key, event.target.value)}>
              <option value="">Any verified fit</option>
              {facet.options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
            </select>
          </label>
        ))}
      </div>
      {Object.keys(filters).length ? <button className="wf-family-clear" type="button" onClick={() => onChange("", "")}>Clear family filters</button> : null}
      <p>Filters use explicit family evidence only. Published age tags describe venue guidance, not suitability for every child. Missing details never count as a match.</p>
    </section>
  );
}

export default function FamilyDayPage({ embedded = false, center = null, city = "", onOpenPlace = null, ...cardActions } = {}) {
  const searchParams = useSearchParams();
  const urlCity = (searchParams.get("city") || "").slice(0, 40);
  const urlLat = parseFloat(searchParams.get("lat"));
  const urlLng = parseFloat(searchParams.get("lng"));
  const requestedRadius = Number(searchParams.get("radiusMi"));
  const providedLat = center?.lat == null ? NaN : Number(center.lat);
  const providedLng = center?.lng == null ? NaN : Number(center.lng);
  const hasProvidedPoint = Number.isFinite(providedLat) && Number.isFinite(providedLng);
  const [loc, setLoc] = useState(() => hasProvidedPoint
    ? { lat: providedLat, lng: providedLng, city: String(city || "").slice(0, 40) }
    : familyLocation({ urlCity, urlLat, urlLng }));
  const [radiusMi, setRadiusMi] = useState(DISTANCES.includes(requestedRadius) ? requestedRadius : 25);
  const [filters, setFilters] = useState({});
  const [weather, setWeather] = useState(null);
  const [weatherSettled, setWeatherSettled] = useState(false);
  const [moment, setMoment] = useState(null);
  const [retryAll, setRetryAll] = useState(0);
  const [copied, setCopied] = useState(false);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    if (hasProvidedPoint) {
      setLoc({ lat: providedLat, lng: providedLng, city: String(city || "").slice(0, 40) });
      return;
    }
    const stored = readStoredCenter();
    const next = familyLocation({ urlCity, urlLat, urlLng, stored });
    if (Number.isFinite(next.lat) && Number.isFinite(next.lng)) {
      setLoc({ ...next, source: (Number.isFinite(urlLat) && Number.isFinite(urlLng)) || String(urlCity || "").trim() ? "url" : "stored" });
      setLocating(false);
      return undefined;
    }
    // No URL point and no saved homepage location: try the free IP location,
    // and until it answers rank from the labeled Tampa Bay default.
    const fallback = resolveVisitorLocation({});
    setLoc({ lat: fallback.lat, lng: fallback.lng, city: "Tampa Bay", source: "default" });
    setLocating(false);
    let cancelled = false;
    fetchIpCenter().then((ip) => {
      if (cancelled || !ip) return;
      setLoc({ ...familyLocation({ urlCity, urlLat, urlLng, stored: ip }), source: "ip" });
    });
    return () => { cancelled = true; };
  }, [urlCity, urlLat, urlLng, hasProvidedPoint, providedLat, providedLng, city, embedded]);

  useEffect(() => {
    if (DISTANCES.includes(requestedRadius)) setRadiusMi(requestedRadius);
  }, [requestedRadius]);

  useEffect(() => {
    if (!Number.isFinite(loc.lat) || !Number.isFinite(loc.lng)) { setWeatherSettled(true); return undefined; }
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1500);
    let live = true;
    setWeather(null);
    setMoment(null);
    setWeatherSettled(false);
    fetch(`/api/weather?lat=${loc.lat.toFixed(2)}&lng=${loc.lng.toFixed(2)}`, { signal: controller.signal })
      .then((response) => response.ok ? response.json() : null)
      .then((payload) => { if (live) setWeather(payload); })
      .catch(() => {})
      .finally(() => { clearTimeout(timer); if (live) setWeatherSettled(true); });
    return () => { live = false; clearTimeout(timer); controller.abort(); };
  }, [loc.lat, loc.lng]);

  useEffect(() => {
    if (!weatherSettled) return;
    setMoment(nowContext({ lat: loc.lat, lng: loc.lng, city: loc.city, weather }));
  }, [loc.lat, loc.lng, loc.city, weather, weatherSettled]);

  const outdoorGateClosed = !!(weatherSettled && moment && !moment.outdoorOK);
  const weatherPaused = outdoorGateClosed && !!filters.weather && filters.weather !== "indoor";
  // Current-weather suppression uses owned indoor identity; user-selected
  // planning filters still require published evidence for that exact place.
  const indoorOnly = outdoorGateClosed && !weatherPaused;

  const changeFilter = useCallback((key, value) => {
    if (!key) { setFilters({}); return; }
    setFilters((current) => {
      const next = { ...current };
      if (value) next[key] = value; else delete next[key];
      return next;
    });
  }, []);

  const share = () => {
    const url = canonicalShareUrl(typeof window !== "undefined" ? window.location.href : "/family");
    openShareFlow({ title: "Family day, solved", url }, () => { setCopied(true); setTimeout(() => setCopied(false), 1800); });
  };

  const hasPoint = Number.isFinite(loc.lat) && Number.isFinite(loc.lng);
  const partnerCity = hasProvidedPoint ? city : urlCity || loc.city;
  const requestedPoint = hasProvidedPoint ? { lat: providedLat, lng: providedLng }
    : Number.isFinite(urlLat) && Number.isFinite(urlLng) ? { lat: urlLat, lng: urlLng } : null;
  const currentPartnerLocation = !requestedPoint || (requestedPoint.lat === loc.lat && requestedPoint.lng === loc.lng);
  // No suitability claim is made for an unreviewed filter. Only this exact
  // indoor product has a verified point, so it alone can honor the radius and
  // remain truthful when weather restricts the page to indoor experiences.
  const showCuratedPartner = hasPoint && currentPartnerLocation && weatherSettled
    && moment?.lat === loc.lat && moment?.lng === loc.lng && !weatherPaused
    && !Object.keys(filters).length && normalizePartnerCity(partnerCity) === "orlando"
    && milesBetween(loc, IFLY_ORLANDO) <= radiusMi;
  const content = (
    <>
      <style dangerouslySetInnerHTML={styleHtml(`
        .wf-family-embedded{padding:4px 0 18px}
        .wf-family-embedded-title{margin:2px 0 14px;color:${COLORS.text};font:500 27px/1.1 Georgia,'Times New Roman',serif;letter-spacing:-.025em}
        .wf-family-embedded-title span{display:block;margin-top:6px;color:${COLORS.muted};font:500 12.5px/1.45 system-ui,sans-serif;letter-spacing:0}
        .wf-family-share{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:46px;padding:10px 20px;border-radius:14px;border:1px solid rgba(17,24,36,.12);background:#22C55E;color:#07130B;font-size:12.5px;font-weight:850;cursor:pointer;white-space:nowrap}
        .wf-family-filters{padding:17px;border:1px solid ${COLORS.border};border-radius:18px;background:${COLORS.panel};box-shadow:0 14px 36px rgba(0,0,0,.2)}
        .wf-family-distance{display:flex;align-items:center;justify-content:space-between;gap:12px}.wf-family-distance strong{font-size:13px}.wf-family-distance div{display:flex;gap:6px}.wf-family-distance button,.wf-family-message button,.wf-family-clear{border:1px solid rgba(255,255,255,.16);border-radius:999px;background:#131D2B;color:${COLORS.text};padding:7px 11px;font:inherit;font-size:12px;font-weight:800;cursor:pointer}.wf-family-distance button.is-on{background:${COLORS.accent};border-color:${COLORS.accent};color:#07130B}
        .wf-family-filter-grid{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:9px;margin-top:14px}.wf-family-filter-grid label span{display:block;margin:0 0 5px;color:#BEC8D6;font-size:10px;font-weight:850;letter-spacing:.07em;text-transform:uppercase}.wf-family-filter-grid select{width:100%;min-height:39px;border:1px solid rgba(255,255,255,.14);border-radius:10px;background:#111A27;color:${COLORS.text};padding:7px;font:inherit;font-size:12px}.wf-family-filters>p,.wf-family-note{margin:10px 0 0;color:${COLORS.muted};font-size:11.5px;line-height:1.45}.wf-family-clear{margin-top:11px;color:#BBF7D0}
        .wf-family-weather{margin:16px 0 0;padding:12px 14px;border-left:3px solid #F59E0B;border-radius:8px;background:rgba(245,158,11,.09);color:#FDE68A;font-size:12.5px;line-height:1.5}
        .wf-family-section{min-height:170px;margin-top:30px;scroll-margin-top:20px}
        .wf-family-events{margin-top:18px}.wf-family-events>h3{margin:0 0 10px;color:${COLORS.text};font-size:15px}
        .wf-family-fact{display:inline-flex!important;align-items:center;gap:7px;max-width:100%;overflow:hidden;color:#D1FAE5!important;background:rgba(34,197,94,.1)!important;border:1px solid rgba(74,222,128,.25)!important}.wf-family-fact>a{flex:none;color:#86EFAC;text-decoration:none;font-weight:850}.wf-family-message,.wf-family-empty{margin:0;padding:16px;border:1px solid rgba(255,255,255,.08);border-radius:14px;background:#0A0F18;color:${COLORS.muted};font-size:13px;line-height:1.55}.wf-family-message p{margin:0 0 11px}
        @media(max-width:720px){.wf-family-filter-grid{grid-template-columns:repeat(2,minmax(0,1fr))}.wf-family-distance{align-items:flex-start;flex-direction:column}.wf-family-section{margin-top:26px}}

      `)} />
      {!embedded ? <FamilyFilters filters={filters} onChange={changeFilter} radiusMi={radiusMi} onRadius={setRadiusMi} /> : null}
      <VisitorAreaNotice source={loc.source} />
      {outdoorGateClosed ? <p className="wf-family-weather">Outdoor picks are paused because {moment.gateWhy || "current weather is not a safe fit"}. {weatherPaused ? "Your weather choice is preserved; choose Indoors or clear it to continue." : "The rails are using verified indoor evidence."}</p> : null}
      <ThemeParkRail mode="family" familyContext={{ lat: loc.lat, lng: loc.lng, radiusMi, filters, indoorOnly, ready: weatherSettled && !!moment, paused: weatherPaused }} onOpenPlace={onOpenPlace} {...cardActions} />
      {showCuratedPartner ? <IntentPartnerPick city={partnerCity} intent="family" lat={loc.lat} lng={loc.lng} curatedOnly curatedOfferIds={INDOOR_FAMILY_OFFERS} photoNoSpend /> : null}
      {!hasPoint ? (embedded
        ? <div className="wf-family-message"><p>This page needs a location before it can rank nearby family picks. Open the Family Day poster after choosing a location.</p></div>
        : <IntentLocationChooser intent="family" locating={locating} />) : (
        <>
          {FAMILY_DAY_RAILS.map((rail) => <FamilyRail key={rail.id} rail={rail} loc={loc} radiusMi={embedded && ["water", "animals"].includes(rail.id) ? 50 : radiusMi} filters={filters} indoorOnly={indoorOnly} weatherSettled={weatherSettled && !!moment} weatherPaused={weatherPaused} retryAll={retryAll} onOpenPlace={onOpenPlace} cardActions={cardActions} />)}
          <button type="button" className="wf-family-clear" onClick={() => setRetryAll((value) => value + 1)}>Refresh loaded rails</button>
        </>
      )}
    </>
  );
  if (embedded) return <div className="wf-family-embedded" aria-label="Family Day, Solved picks">{content}</div>;
  return (
    <RankedExperiencePage
      topLeft={<BackControl fallback="/" variant="editorial" />}
      titleTop="Family day, solved"
      subtitle={loc.city ? `${FAMILY_DAY_RAILS.length} ways to plan a family day around ${loc.city}, ranked from real place evidence.` : `${FAMILY_DAY_RAILS.length} ways to plan a family day, ranked from real place evidence.`}
      actionSlot={<button type="button" onClick={share} className="wf-family-share">{copied ? "Link copied" : "Share this list"} <span aria-hidden="true">↗</span></button>}
    >{content}</RankedExperiencePage>
  );
}
