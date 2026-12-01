"use client";

import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { TicketCard } from "./ChristmasTicketCard";
import { eventMapPoint } from "../../lib/eventLocation";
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
const CARD_CHROME = { eventPage: "Full event page" };
const FLORIDA_CENTER = { lat: 28.2, lng: -82.3 };

function exactFloridaPin(row) {
  if (row.approxLocation || row.coord_approx || row.coord_kind === "city_approx") return null;
  const point = eventMapPoint(row);
  if (!point || point.lat <= 24 || point.lat >= 31.2 || point.lng <= -88 || point.lng >= -79.5) return null;
  return {
    ...point,
    id: row.id,
    name: row.name,
    city: row.city,
    venue: row.venue,
    href: row.eventHref || row.sourceHref,
  };
}

export default function NewYearsHolidayBrowse({ rows, regions, initialLimit = 18 }) {
  const pageSize = Number.isInteger(initialLimit) && initialLimit > 0 ? initialLimit : 18;
  const [filter, setFilter] = useState(FILTERS[0]);
  const [area, setArea] = useState("");
  const [limit, setLimit] = useState(pageSize);
  const [mapOpen, setMapOpen] = useState(false);
  const [pickedId, setPickedId] = useState(null);
  const [sharedCard, setSharedCard] = useState(null);
  const allPlans = useRef(null);
  const resultList = useRef(null);
  const firstNewIndex = useRef(null);
  const matches = rows.filter((row) => (!area || row.regionId === area) && filter.matches(row));
  const visible = matches.slice(0, limit);
  const pins = matches.map(exactFloridaPin).filter(Boolean);
  const picked = pins.find((pin) => pin.id === pickedId);
  const areas = regions.filter((region) => region.count > 0);
  const hasFilters = area || filter.id !== "all";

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
      <h2 id="nye-listings-heading" className={styles.heading}>Browse New Year&rsquo;s Eve plans</h2>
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
            </p>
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
