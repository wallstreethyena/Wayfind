"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { TicketCard } from "./ChristmasTicketCard";
import NewYearsPlan from "./NewYearsPlan";
import useChristmasLocation from "./useChristmasLocation";
import { exactFloridaPin, nyeNearOrder } from "../../lib/newYearsEveNear";
import styles from "./NewYearsHolidayBrowse.module.css";

const AppleExplorerMap = dynamic(() => import("./AppleExplorerMap"), {
  ssr: false,
  loading: () => <p role="status" className={styles.mapLoading}>Loading the map…</p>,
});

const FILTERS = [
  { id: "all", label: "All plans", matches: () => true },
  { id: "tickets", label: "Tickets", matches: (row) => !!row.cta?.href },
  { id: "fireworks", label: "Fireworks", matches: (row) => row.fireworks },
  { id: "family", label: "Family", matches: (row) => row.family },
  { id: "free", label: "Free", matches: (row) => row.isFree },
];
// When to go, the New Year's version of the Christmas page's time strip
// (owner 2026-12-01). Built from each listing's own start time
// (lib/newYearsEveExtras.js nyeDaypart); a listing without an announced time
// shows only under "All day".
const DAYPARTS = [
  { id: "", label: "All day" },
  { id: "day", label: "Daytime and noon countdowns" },
  { id: "evening", label: "Evening" },
  { id: "late", label: "Midnight countdown" },
];
const CARD_CHROME = { eventPage: "Full event page" };
const FLORIDA_CENTER = { lat: 28.2, lng: -82.3 };
// Only these keys are ours to read and rewrite in the address; ad tags, click
// ids and a shared ?plan= stay exactly where they are.
const URL_KEYS = ["type", "area", "when", "sort"];

export default function NewYearsHolidayBrowse({ rows, regions, initialLimit = 18 }) {
  const pageSize = Number.isInteger(initialLimit) && initialLimit > 0 ? initialLimit : 18;
  const [filter, setFilter] = useState(FILTERS[0]);
  const [area, setArea] = useState("");
  const [daypart, setDaypart] = useState("");
  // "near" (nearest first) or "time" (by start time). Null until the visitor
  // or the quiet location lookup decides; null reads as start time.
  const [sort, setSort] = useState(null);
  const [nearLoc, setNearLoc] = useState(null);
  const urlRead = useRef(false);
  const [limit, setLimit] = useState(pageSize);
  const [mapOpen, setMapOpen] = useState(false);
  const [pickedId, setPickedId] = useState(null);
  const [sharedCard, setSharedCard] = useState(null);
  const allPlans = useRef(null);
  const resultList = useRef(null);
  const firstNewIndex = useRef(null);
  // One quiet location lookup, as on the Christmas page: the device position
  // only when already allowed, else the coarse city lookup. Never a prompt,
  // never written to the address bar.
  const found = useChristmasLocation(() => {
    try { return new URLSearchParams(window.location.search).get("sort") === "time"; } catch { return false; }
  });
  useEffect(() => {
    if (!found) return;
    setNearLoc((current) => current || found);
    setSort((current) => current || "near");
  }, [found]);
  const located = sort === "near" && !!nearLoc;
  const scoped = rows.filter((row) => (!area || row.regionId === area) && filter.matches(row));
  const daypartCounts = DAYPARTS.reduce((acc, part) => {
    acc[part.id] = part.id ? scoped.filter((row) => row.daypart === part.id).length : scoped.length;
    return acc;
  }, {});
  const timed = scoped.filter((row) => !daypart || row.daypart === daypart);
  const matches = located ? nyeNearOrder(timed, nearLoc) : timed;
  const visible = matches.slice(0, limit);
  const pins = matches.map(exactFloridaPin).filter(Boolean);
  const picked = pins.find((pin) => pin.id === pickedId);
  const areas = regions.filter((region) => region.count > 0);
  const hasFilters = area || filter.id !== "all" || daypart;

  // Shared filter links (?type=fireworks&area=tampa-bay&when=late), read once
  // after load because the page HTML is the same for every visitor.
  useEffect(() => {
    let params;
    try { params = new URLSearchParams(window.location.search); } catch { urlRead.current = true; return; }
    const type = FILTERS.find((option) => option.id === params.get("type"));
    if (type) setFilter(type);
    const linkedArea = params.get("area");
    if (linkedArea && regions.some((region) => region.id === linkedArea && region.count > 0)) setArea(linkedArea);
    const when = DAYPARTS.find((part) => part.id && part.id === params.get("when"));
    if (when) setDaypart(when.id);
    if (params.get("sort") === "time") setSort("time");
    urlRead.current = true;
    // Once, on load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the address shareable: only our own keys change, nothing else moves.
  useEffect(() => {
    if (!urlRead.current) return;
    try {
      const next = new URLSearchParams(window.location.search);
      for (const key of URL_KEYS) next.delete(key);
      if (filter.id !== "all") next.set("type", filter.id);
      if (area) next.set("area", area);
      if (daypart) next.set("when", daypart);
      if (sort === "time" && nearLoc) next.set("sort", "time");
      const query = next.toString();
      if (query !== window.location.search.replace(/^\?/, "")) {
        window.history.replaceState(window.history.state, "", window.location.pathname + (query ? "?" + query : "") + window.location.hash);
      }
    } catch {}
  }, [filter, area, daypart, sort, nearLoc]);

  // "Near me": the precise device location, asked only when the visitor taps.
  function nearMe() {
    if (located) { setSort("time"); return; }
    setSort("near");
    setLimit(pageSize);
    try {
      navigator.geolocation.getCurrentPosition(
        (pos) => setNearLoc({ lat: pos.coords.latitude.toFixed(3), lng: pos.coords.longitude.toFixed(3) }),
        () => { if (!nearLoc) setSort("time"); },
        { timeout: 8000 },
      );
    } catch { if (!nearLoc) setSort("time"); }
  }

  useEffect(() => {
    function openSharedCard() {
      const hash = window.location.hash;
      if (!hash.startsWith("#nye-")) return;
      let id;
      try {
        id = decodeURIComponent(hash.slice("#nye-".length));
      } catch {
        return;
      }
      const index = rows.findIndex((row) => String(row.id) === id);
      if (index === -1) return;

      setFilter(FILTERS[0]);
      setArea("");
      setDaypart("");
      setPickedId(null);
      const required = Math.ceil((index + 1) / pageSize) * pageSize;
      setLimit((current) => Math.max(current, required));
      setSharedCard("nye-" + id);
    }
    openSharedCard();
    window.addEventListener("hashchange", openSharedCard);
    return () => window.removeEventListener("hashchange", openSharedCard);
  }, [pageSize, rows]);

  useEffect(() => {
    if (!sharedCard) return;
    const card = document.getElementById(sharedCard);
    if (!card || !resultList.current?.contains(card)) return;
    card.scrollIntoView({ block: "start" });
    setSharedCard(null);
  }, [sharedCard]);

  useEffect(() => {
    if (firstNewIndex.current === null) return;
    resultList.current?.children[firstNewIndex.current]?.focus();
    firstNewIndex.current = null;
  }, [limit]);

  function resetFilters() {
    setFilter(FILTERS[0]);
    setArea("");
    setDaypart("");
    setLimit(pageSize);
    setPickedId(null);
    allPlans.current?.focus();
  }

  function showMore() {
    firstNewIndex.current = visible.length;
    setLimit((current) => current + pageSize);
  }

  return (
    <section id="nye-listings" className={styles.browse} aria-labelledby="nye-listings-heading" data-nye-browse="">
      <NewYearsPlan rows={rows} />
      <h2 id="nye-listings-heading" className={styles.heading}>Browse New Year&rsquo;s Eve plans</h2>
      <div className={styles.dayparts} role="group" aria-label="When to go" data-nye-when="">
        {DAYPARTS.map((part) => (
          <button key={part.id || "all"} type="button" className={styles.daypart} aria-pressed={daypart === part.id}
            aria-controls="nye-listings-results" data-daypart={part.id || "all"} onClick={() => {
              if (daypart === part.id) return;
              setDaypart(part.id);
              setLimit(pageSize);
              setPickedId(null);
            }}>
            <span>{part.label}</span> <span className={styles.daypartCount}>({daypartCounts[part.id]})</span>
          </button>
        ))}
      </div>
      <div className={styles.controls}>
        <div className={styles.chips} role="group" aria-label="Filter by type">
          {FILTERS.map((option) => (
            <button key={option.id} type="button" className={styles.chip} ref={option.id === "all" ? allPlans : null} aria-pressed={filter.id === option.id}
              aria-controls="nye-listings-results" onClick={() => {
                if (option === filter) return;
                setFilter(option);
                setLimit(pageSize);
                setPickedId(null);
              }}>
              {option.label}
            </button>
          ))}
        </div>
        <div className={styles.details}>
          {areas.length ? (
            <label className={styles.area}>
              <span>Area</span>
              <select value={area} aria-controls="nye-listings-results" onChange={(event) => {
                setArea(event.target.value);
                setLimit(pageSize);
                setPickedId(null);
              }}>
                <option value="">All of Florida</option>
                {areas.map((region) => <option key={region.id} value={region.id}>{region.label}</option>)}
              </select>
            </label>
          ) : null}
          <div className={styles.resultTools}>
            <p className={styles.count} role="status" aria-atomic="true">
              {visible.length < matches.length
                ? `Showing ${visible.length} of ${matches.length} plans`
                : `${matches.length} ${matches.length === 1 ? "plan" : "plans"}`}
              {located ? " · nearest first" : ""}
            </p>
            <button type="button" className={styles.mapToggle} aria-pressed={located} data-nye-near=""
              aria-controls="nye-listings-results" onClick={nearMe}>
              {located ? "Sort by start time" : "Near me"}
            </button>
            {pins.length || mapOpen ? (
              <button type="button" className={styles.mapToggle} aria-expanded={mapOpen}
                aria-controls={mapOpen ? "nye-listings-map" : undefined} onClick={() => {
                  if (mapOpen && !pins.length) allPlans.current?.focus();
                  setMapOpen(!mapOpen);
                  setPickedId(null);
                }}>
                {mapOpen ? "Close map" : "Map"}
              </button>
            ) : null}
          </div>
        </div>
      </div>

      {mapOpen ? (
        <div id="nye-listings-map" className={styles.map} data-map-pins={pins.length}>
          {pins.length ? (
            <>
              <div className={styles.mapBox}>
                <AppleExplorerMap center={FLORIDA_CENTER} compact events={pins} fit showOrigin={false}
                  selectedId={pickedId} onSelectEvent={(event) => setPickedId(event?.id ?? null)} />
              </div>
              <p className={styles.mapNote} role="status">
                {pins.length} {pins.length === 1 ? "plan" : "plans"} on the map. Plans without an exact location are in the list below.
              </p>
              {picked ? (
                <div className={styles.mapPick}>
                  <div><strong>{picked.name}</strong><p>{[picked.venue, picked.city].filter(Boolean).join(" · ")}</p></div>
                  {picked.href ? (
                    <a href={picked.href} {...(picked.href.startsWith("/") ? {} : { target: "_blank", rel: "noopener noreferrer" })}>
                      Open details
                    </a>
                  ) : null}
                </div>
              ) : null}
            </>
          ) : <p className={styles.mapNote} role="status">No plans in this filter have an exact map location.</p>}
        </div>
      ) : null}

      <div id="nye-listings-results">
        {visible.length ? (
          <ul ref={resultList} className={styles.grid} role="list">
            {visible.map((row, index) => (
              <li key={row.id} className={styles.item} tabIndex={-1}>
                <TicketCard row={row} chrome={CARD_CHROME} idPrefix="nye-" headingLevel={3}
                  surface="nye_hub" sharePath="/new-years-in-florida" priority={index === 0} />
              </li>
            ))}
          </ul>
        ) : (
          <div className={styles.empty}>
            <p>{hasFilters ? "No plans match these filters." : "New Year’s Eve plans will appear here as organizers confirm them."}</p>
            {hasFilters ? <button type="button" className={styles.reset} onClick={resetFilters}>Reset filters</button> : null}
          </div>
        )}
        {visible.length < matches.length ? (
          <button type="button" className={styles.more} onClick={showMore}>
            Show more plans
          </button>
        ) : null}
      </div>
    </section>
  );
}
