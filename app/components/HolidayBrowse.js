"use client";
// The one list on a holiday page, working as it does on Christmas in Florida
// (app/components/ChristmasBrowse.js): a strip of quick choices with counts, a
// Filters sheet, a map, the count, photo cards and Show more. Owner 2026-12-24:
// every holiday page keeps that appearance and those functions; only the theme
// and the picks change. All the rows arrive with the page, so filters are
// instant and need no request.
//
// rows: TicketCard rows plus { types: [], tabs: [], regionId, lat, lng }, best first.
// hashPrefixes: how older links named a card or a section ("#vday-tampa-bay").
import { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { TicketCard } from "./ChristmasTicketCard.js";
import { ticketCardSlots } from "../../lib/ticketCardSlots.js";
import HolidayFilter from "./HolidayFilter.js";
import useChristmasLocation from "./useChristmasLocation.js";
import { distanceKm, exactFloridaPin } from "../../lib/newYearsEveNear.js";
import { townPins } from "../../lib/floridaTownPoints.js";
import { HOLIDAY_STRIP_CSS } from "../../lib/holidayBrowseCss.js";
import { styleHtml } from "../../lib/styleHtml.js";

const AppleExplorerMap = dynamic(() => import("./AppleExplorerMap.js"), { ssr: false, loading: () => <p className="xm-count" role="status">Loading the map…</p> });
const CARD_CHROME = { eventPage: "Full event page" };
const FLORIDA_CENTER = { lat: 28.2, lng: -82.3 };
// Only these keys are ours in the address. Ad tags, click ids and shared plans stay put.
const URL_KEYS = ["type", "area", "when", "sort"];
const PAGE_SIZE = 24;

/** Rows from the visitor's own part of Florida first, then the next nearest. Inside an area the page's order stands. */
export function holidayNearOrder(rows, areas, loc) {
  if (!loc) return rows;
  const here = { lat: Number(loc.lat), lng: Number(loc.lng) };
  const km = new Map(areas.map((a) => [a.id, a.lat == null ? Infinity : distanceKm(here, a)]));
  const far = (row) => km.get(row.regionId) ?? Infinity;
  return rows.map((row, i) => ({ row, i, d: far(row) })).sort((a, b) => (a.d === b.d ? a.i - b.i : a.d - b.d)).map((s) => s.row);
}

export default function HolidayBrowse({ rows, types = [], tabs = [], areas = [], copy, theme, surface, sharePath, hashPrefixes = [] }) {
  const [type, setType] = useState("");
  const [tab, setTab] = useState("");
  const [area, setArea] = useState("");
  const [sort, setSort] = useState("");
  const [loc, setLoc] = useState(null);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const [mapOpen, setMapOpen] = useState(false);
  const [pickedId, setPickedId] = useState(null);
  const [ready, setReady] = useState(false);
  const [jumpTo, setJumpTo] = useState("");
  const grid = useRef(null);
  const focusAt = useRef(null);
  const has = (list, id) => list.some((item) => item.id === id);

  // One quiet lookup, the same one Christmas uses: never a prompt, never in the address.
  const found = useChristmasLocation();
  useEffect(() => { if (found) setLoc((now) => now || found); }, [found]);

  // Shared filter links, read once after load: the page is the same for everyone.
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const linked = (key) => params.get(key) || "";
      if (has(types, linked("type"))) setType(linked("type"));
      if (has(areas, linked("area"))) setArea(linked("area"));
      if (has(tabs, linked("when"))) setTab(linked("when"));
      if (linked("sort") === "tickets") setSort("tickets");
    } catch {}
    setReady(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => {
    if (!ready) return;
    try {
      const next = new URLSearchParams(window.location.search);
      const values = { type, area, when: tab, sort };
      for (const key of URL_KEYS) { if (values[key]) next.set(key, values[key]); else next.delete(key); }
      const query = next.toString();
      if (query !== window.location.search.replace(/^\?/, "")) window.history.replaceState(window.history.state, "", window.location.pathname + (query ? "?" + query : "") + window.location.hash);
    } catch {}
  }, [ready, type, area, tab, sort]);

  // A link to one card, or an old link to a section or an area of the page.
  useEffect(() => {
    const open = () => {
      let raw = "";
      try { raw = decodeURIComponent(window.location.hash.slice(1)); } catch {}
      if (!raw) return;
      const prefix = hashPrefixes.find((p) => raw.startsWith(p));
      const bare = prefix ? raw.slice(prefix.length) : raw;
      const index = rows.findIndex((row) => [raw, bare].includes(String(row.id)) || raw === "hp-" + row.id);
      if (index >= 0) { setType(""); setArea(""); setTab(""); setSort(""); setLimit((n) => Math.max(n, rows.length)); setJumpTo("hp-" + rows[index].id); }
      else if (has(types, bare)) { setType(bare); setJumpTo("browse"); }
      else if (has(areas, bare)) { setArea(bare); setJumpTo("browse"); }
    };
    open();
    window.addEventListener("hashchange", open);
    return () => window.removeEventListener("hashchange", open);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rows]);
  useEffect(() => {
    const target = jumpTo ? document.getElementById(jumpTo) : null;
    if (target) { target.scrollIntoView({ block: "start" }); setJumpTo(""); }
  }, [jumpTo, limit]);
  useEffect(() => {
    if (focusAt.current === null) return;
    grid.current?.children[focusAt.current]?.focus();
    focusAt.current = null;
  }, [limit]);

  const change = (set) => (value) => { set(value); setLimit(PAGE_SIZE); setPickedId(null); };
  const reset = () => { setType(""); setTab(""); setArea(""); setSort(""); setLimit(PAGE_SIZE); setPickedId(null); };
  const nearMe = () => {
    change(setSort)("");
    try { navigator.geolocation.getCurrentPosition((pos) => setLoc({ lat: pos.coords.latitude.toFixed(3), lng: pos.coords.longitude.toFixed(3) }), () => {}, { timeout: 8000 }); } catch {}
  };

  const scoped = rows.filter((row) => (!area || row.regionId === area) && (!type || row.types.includes(type)));
  const picked = tab ? scoped.filter((row) => row.tabs.includes(tab)) : scoped;
  const matches = sort === "tickets"
    ? [...picked.filter((row) => row.cta?.href), ...picked.filter((row) => !row.cta?.href)]
    : holidayNearOrder(picked, areas, loc);
  const visible = matches.slice(0, limit);
  const slots = ticketCardSlots(visible);
  // A plan with an exact spot gets its own pin; the rest share one pin per town.
  const exact = mapOpen ? matches.map((row) => [row, exactFloridaPin(row)]) : [];
  const towns = townPins(exact.filter(([, p]) => !p).map(([row]) => row));
  const pins = [...exact.map(([, p]) => p).filter(Boolean), ...towns];
  const mapped = exact.filter(([, p]) => p).length + towns.reduce((sum, t) => sum + t.plans.length, 0);
  const pin = pins.find((p) => p.id === pickedId);
  const anyFilter = !!(type || tab || area || sort);
  const summary = [(types.find((t) => t.id === type) || {}).label, (areas.find((a) => a.id === area) || {}).label].filter(Boolean).join(" · ");
  const strip = [{ id: "", label: copy.all, count: scoped.length }, ...tabs.map((t) => ({ ...t, count: scoped.filter((row) => row.tabs.includes(t.id)).length }))];

  return <section id="browse" aria-label={copy.listLabel} style={{ margin: "0 0 28px" }} data-holiday-browse={surface} data-holiday-jump-target="">
    <style dangerouslySetInnerHTML={styleHtml(HOLIDAY_STRIP_CSS)} />
    <div className="xm-temporal-bar" role="group" aria-label={copy.stripLabel} data-boo-clear="">
      {strip.map((t) => <button key={t.id || "all"} type="button" className="xm-temporal-btn" aria-pressed={tab === t.id} data-holiday-tab={t.id || "all"} onClick={() => change(setTab)(t.id)}>
        <span>{t.label}</span> <span className="xm-temporal-cnt">({t.count})</span>
      </button>)}
    </div>
    <div className="xm-controls" data-boo-clear="" role="toolbar" aria-label={"Filter " + copy.plural}>
      <HolidayFilter theme={theme} copy={copy} types={types} type={type} onType={change(setType)} sort={sort} near={!!loc}
        onNear={nearMe} onTickets={() => change(setSort)("tickets")} areas={areas} area={area} onArea={change(setArea)} onReset={reset} />
      <button type="button" className="xm-map-toggle" aria-expanded={mapOpen} aria-controls={mapOpen ? "wf-hp-map" : undefined} onClick={() => { setMapOpen(!mapOpen); setPickedId(null); }}>{mapOpen ? "Hide the map" : "Map"}</button>
      {anyFilter ? <button type="button" className="xm-clear" onClick={reset}>Reset</button> : null}
      <p className="xm-count xm-count-inline" role="status" aria-live="polite">{matches.length} {matches.length === 1 ? copy.singular : copy.plural}{summary ? " · " + summary : ""}</p>
    </div>
    {mapOpen ? <div id="wf-hp-map" className="wf-hp-map" data-map-pins={pins.length} data-boo-clear="">
      {pins.length ? <>
        <div className="wf-hp-mapbox"><AppleExplorerMap center={FLORIDA_CENTER} compact events={pins} fit showOrigin={false} selectedId={pickedId} onSelectEvent={(event) => setPickedId(event?.id ?? null)} /></div>
        {pin?.town ? <p className="wf-hp-mappick"><strong>Around {pin.city}:</strong> {pin.plans.slice(0, 6).map((plan, i) => <span key={plan.id}>{i ? ", " : ""}<a href={"#hp-" + plan.id}>{plan.name}</a></span>)}{pin.plans.length > 6 ? ` and ${pin.plans.length - 6} more in the list below` : ""}</p>
          : pin ? <p className="wf-hp-mappick"><strong>{pin.name}</strong> {[pin.venue, pin.city].filter(Boolean).join(" · ")} {pin.href ? <a href={pin.href}>Open details</a> : null}</p> : null}
        <p className="xm-count">{mapped} {mapped === 1 ? copy.singular : copy.plural} on the map.{towns.length ? " Plans without an exact address share one pin at the center of their town." : ""}{mapped < matches.length ? " The rest are in the list below." : ""}</p>
      </> : <p className="xm-count">No plans in this filter have a map location. They are all in the list below.</p>}
    </div> : null}
    <div className="xm-grid" ref={grid} data-browse-total={matches.length} data-browse-shown={visible.length}>
      {visible.map((row, i) => <div key={row.id} tabIndex={-1} style={{ minWidth: 0 }} data-holiday-item={row.id}>
        <TicketCard row={row} chrome={CARD_CHROME} idPrefix="hp-" headingLevel={3} surface={surface} sharePath={sharePath} priority={i === 0} slots={slots} />
      </div>)}
    </div>
    {!matches.length ? <p className="xm-empty">{copy.empty}</p> : null}
    {visible.length < matches.length ? <button type="button" className="xm-more" onClick={() => { focusAt.current = visible.length; setLimit(limit + PAGE_SIZE); }}>Show more</button> : null}
  </section>;
}
