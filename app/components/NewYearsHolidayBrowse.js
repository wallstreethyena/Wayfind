"use client";

import { Fragment, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { TicketCard } from "./ChristmasTicketCard";
import { ticketCardSlots } from "../../lib/ticketCardSlots.js";
import NewYearsFilter from "./NewYearsFilter";
import NewYearsPlan from "./NewYearsPlan";
import useChristmasLocation from "./useChristmasLocation";
import { matchesNyeWhen, nyeDaypartCounts } from "../../lib/newYearsEveExtras";
import { exactFloridaPin, nyeNearOrder } from "../../lib/newYearsEveNear";
import { townPins } from "../../lib/floridaTownPoints";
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
// Daytime and Evening use the event start. Midnight uses the confirmed
// countdown or show, which may be later than that start.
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

// The weekly email card lands after this many listing cards, as on the
// Christmas hub (holiday page standard).
const SIGNUP_AFTER = 4;

export default function NewYearsHolidayBrowse({ rows, regions, initialLimit = 18, signup = null, sharePath = "/new-years-in-florida" }) {
  const pageSize = Number.isInteger(initialLimit) && initialLimit > 0 ? initialLimit : 18;
  const [filter, setFilter] = useState(FILTERS[0]);
  const [area, setArea] = useState("");
  const [daypart, setDaypart] = useState("");
  // "time" is an explicit choice. Null displays start order until the visitor
  // chooses an order or the quiet location lookup finds a match.
  const [sort, setSort] = useState(null);
  const [nearLoc, setNearLoc] = useState(null);
  const [urlReady, setUrlReady] = useState(false);
  const locationRequest = useRef(0);
  const [limit, setLimit] = useState(pageSize);
  const [mapOpen, setMapOpen] = useState(false);
  const [pickedId, setPickedId] = useState(null);
  const [sharedCard, setSharedCard] = useState(null);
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
  const daypartCounts = nyeDaypartCounts(scoped);
  const timed = scoped.filter((row) => matchesNyeWhen(row, daypart));
  const matches = located ? nyeNearOrder(timed, nearLoc) : timed;
  const visible = matches.slice(0, limit);
  const slots = ticketCardSlots(visible);
  // A plan with an exact spot has its own pin; the rest share one pin per town.
  const exact = matches.map((row) => [row, exactFloridaPin(row)]);
  const towns = townPins(exact.filter(([, pin]) => !pin).map(([row]) => row));
  const pins = [...exact.map(([, pin]) => pin).filter(Boolean), ...towns];
  const mapped = pins.length - towns.length + towns.reduce((sum, town) => sum + town.plans.length, 0);
  const picked = pins.find((pin) => pin.id === pickedId);
  const areas = regions.filter((region) => region.count > 0);
  const hasFilters = area || filter.id !== "all" || daypart;

  // Shared filter links (?type=fireworks&area=tampa-bay&when=late), read once
  // after load because the page HTML is the same for every visitor.
  useEffect(() => {
    let params;
    try { params = new URLSearchParams(window.location.search); } catch { setUrlReady(true); return; }
    const type = FILTERS.find((option) => option.id === params.get("type"));
    if (type) setFilter(type);
    const linkedArea = params.get("area");
    if (linkedArea && regions.some((region) => region.id === linkedArea && region.count > 0)) setArea(linkedArea);
    const when = DAYPARTS.find((part) => part.id && part.id === params.get("when"));
    if (when) setDaypart(when.id);
    if (params.get("sort") === "time") setSort("time");
    setUrlReady(true);
    // Once, on load.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep the address shareable: only our own keys change, nothing else moves.
  useEffect(() => {
    if (!urlReady) return;
    try {
      const next = new URLSearchParams(window.location.search);
      const values = { type: filter.id === "all" ? "" : filter.id, area, when: daypart, sort: sort === "time" ? "time" : "" };
      for (const key of URL_KEYS) {
        if (values[key]) next.set(key, values[key]);
        else next.delete(key);
      }
      const query = next.toString();
      if (query !== window.location.search.replace(/^\?/, "")) {
        window.history.replaceState(window.history.state, "", window.location.pathname + (query ? "?" + query : "") + window.location.hash);
      }
    } catch {}
  }, [urlReady, filter, area, daypart, sort]);

  // "Near me": the precise device location, asked only when the visitor taps.
  function nearMe() {
    if (located) return;
    const request = ++locationRequest.current;
    if (nearLoc) setSort("near");
    setLimit(pageSize);
    try {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          if (request !== locationRequest.current) return;
          setNearLoc({ lat: pos.coords.latitude.toFixed(3), lng: pos.coords.longitude.toFixed(3) });
          setSort("near");
        },
        () => {},
        { timeout: 8000 },
      );
    } catch {}
  }

  function byStartTime() {
    locationRequest.current++;
    setSort("time");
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
    // Counted over listing items only: the email card is a list item too.
    resultList.current?.querySelectorAll("[data-nye-item]")[firstNewIndex.current]?.focus();
    firstNewIndex.current = null;
  }, [limit]);

  function focusFilters() {
    try { document.getElementById("nye-filters-trigger")?.focus(); } catch {}
  }

  function chooseType(id) {
    const option = FILTERS.find((item) => item.id === id) || FILTERS[0];
    if (option === filter) return;
    setFilter(option);
    setLimit(pageSize);
    setPickedId(null);
  }

  function chooseArea(id) {
    setArea(id);
    setLimit(pageSize);
    setPickedId(null);
  }

  function resetFilters() {
    setFilter(FILTERS[0]);
    setArea("");
    setDaypart("");
    setLimit(pageSize);
    setPickedId(null);
  }

  function resetFromPage() {
    resetFilters();
    focusFilters();
  }

  function showMore() {
    firstNewIndex.current = visible.length;
    setLimit((current) => current + pageSize);
  }

  return (
    <section id="nye-listings" className={styles.browse} aria-labelledby="nye-listings-heading" data-nye-browse="">
      <NewYearsPlan rows={rows} />
      <h2 id="nye-listings-heading" className={styles.srOnly}>Browse New Year&rsquo;s Eve plans</h2>
      <div className={styles.dayparts} role="group" aria-label="When to go" data-nye-when="">
        {DAYPARTS.map((part) => (
          <button key={part.id || "all"} type="button" className={styles.daypart} aria-pressed={daypart === part.id}
            aria-controls="nye-listings-results" data-daypart={part.id || "all"} onClick={() => {
              if (daypart === part.id) return;
              setDaypart(part.id);
              setLimit(pageSize);
              setPickedId(null);
            }}>
            <span>{part.label}</span> <span className={styles.daypartCount}>({daypartCounts[part.id || "all"]})</span>
          </button>
        ))}
      </div>
      {/* One tidy row, as on the Christmas page (owner 2026-12-02: the
          buttons did not line up): Filters (type, order, area) and Map on the
          left, the count on the right, Reset only while a filter is on. */}
      <div className={styles.toolbar} role="toolbar" aria-label="Filter New Year's Eve plans" data-boo-clear="">
        <NewYearsFilter types={FILTERS} type={filter.id} onType={chooseType}
          areas={areas} area={area} onArea={chooseArea}
          near={located} onNear={nearMe} onTime={byStartTime}
          onReset={hasFilters ? resetFilters : null} />
        {pins.length || mapOpen ? (
          <button type="button" className={styles.mapToggle} aria-expanded={mapOpen}
            aria-controls={mapOpen ? "nye-listings-map" : undefined} onClick={() => {
              if (mapOpen && !pins.length) focusFilters();
              setMapOpen(!mapOpen);
              setPickedId(null);
            }}>
            {mapOpen ? "Hide the map" : "Map"}
          </button>
        ) : null}
        {hasFilters ? <button type="button" className={styles.clear} onClick={resetFromPage}>Reset</button> : null}
        <p className={styles.count} role="status" aria-atomic="true" data-nye-near={located ? "" : undefined}>
          {matches.length} New Year&rsquo;s {matches.length === 1 ? "plan" : "plans"}{located ? " · nearest first" : ""}
        </p>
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
                {mapped} {mapped === 1 ? "plan" : "plans"} on the map.{towns.length ? " Plans without an exact address share one pin at the center of their town." : ""}{mapped < matches.length ? " The rest are in the list below." : ""}
              </p>
              {picked?.town ? (
                <p className={styles.mapNote}>
                  <strong>Around {picked.city}:</strong> {picked.plans.slice(0, 6).map((plan, i) => <span key={plan.id}>{i ? ", " : ""}<a href={"#nye-" + plan.id} style={{ color: "inherit" }}>{plan.name}</a></span>)}{picked.plans.length > 6 ? ` and ${picked.plans.length - 6} more in the list below` : ""}
                </p>
              ) : picked ? (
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
          ) : <p className={styles.mapNote} role="status">No plans in this filter have a map location.</p>}
        </div>
      ) : null}

      <div id="nye-listings-results">
        {visible.length ? (
          <ul ref={resultList} className={styles.grid} role="list">
            {visible.map((row, index) => (
              <Fragment key={row.id}>
                <li className={styles.item} tabIndex={-1} data-nye-item="">
                  <TicketCard row={row} chrome={CARD_CHROME} idPrefix="nye-" headingLevel={3}
                    surface="nye_hub" sharePath={sharePath} priority={index === 0} slots={slots} />
                </li>
                {signup && index === Math.min(SIGNUP_AFTER, visible.length) - 1 ? <li className={styles.signupSlot} data-signup-slot="">{signup}</li> : null}
              </Fragment>
            ))}
          </ul>
        ) : (
          <div className={styles.empty}>
            <p>{hasFilters ? "No plans match these filters." : "New Year’s Eve plans will appear here as organizers confirm them."}</p>
            {hasFilters ? <button type="button" className={styles.reset} onClick={resetFromPage}>Reset filters</button> : null}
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
