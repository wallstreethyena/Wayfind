"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { christmasBackdropActive } from "../../lib/christmasBackdrop.js";
import { AFTER_CHRISTMAS_THEME } from "../../lib/holidayThemes.js";
import { styleHtml } from "../../lib/styleHtml.js";
import { HOLIDAY_SHEET_CSS } from "../../lib/holidayBrowseCss.js";

// One Christmas control, using the page's burgundy, cream and gold palette.
// The default order is the best rated, trending choices near the visitor
// (owner 2026-11-11); Tickets first is the opt in alternative.
const SORTS = [["best", "Best near you"], ["tickets", "Tickets first"]];

// Calm sheet (owner 2026-11-26, "strip the gimmicky animations"): no lights
// border, no wreaths, no spotlight on an unselected chip. Only a chosen
// filter shows an active state.
function Choice({ on, text, onClick }) {
  return <button type="button" className="xm-menu-choice" aria-pressed={on} onClick={onClick}>{text}</button>;
}

// The time pills (All Christmas, Open tonight, Open this weekend, Opening soon)
// sit on the page itself, so the sheet only offers the date ranges the page
// strip does not (Next 7 days, November, December, January).
export const PAGE_TIME_PILLS = new Set(["tonight", "weekend", "opening-soon"]);

export default function ChristmasFilter({ query, facets, onSet, onNear, onReset }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const trigger = useRef(null), dialog = useRef(null), close = useRef(null);
  const tickets = query.sort === "tickets";
  const near = !tickets && query.lat != null && query.lat !== "";
  const dates = (Array.isArray(facets.dates) ? facets.dates : []).filter((d) => d && !PAGE_TIME_PILLS.has(d.id));
  const regions = Array.isArray(facets.regions) ? facets.regions : [];
  const pills = Array.isArray(facets.pills) ? facets.pills : [];
  const active = [query.category, query.when || query.date, query.region].filter(Boolean).length;

  useEffect(() => {
    if (!open) return undefined;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    close.current?.focus();
    window.dispatchEvent(new CustomEvent("wf:dialog", { detail: { open: true } }));
    const onKey = (event) => {
      if (event.key === "Escape") { event.preventDefault(); setOpen(false); }
      if (event.key !== "Tab") return;
      const controls = dialog.current?.querySelectorAll('button:not([disabled]),select:not([disabled]),[tabindex="0"]');
      if (!controls?.length) return;
      const first = controls[0], last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = oldOverflow;
      window.dispatchEvent(new CustomEvent("wf:dialog", { detail: { open: false } }));
      trigger.current?.focus();
    };
  }, [open]);

  return <div data-christmas-filter="" data-collection-filter="">
    <style dangerouslySetInnerHTML={styleHtml(HOLIDAY_SHEET_CSS)} />
    <button ref={trigger} id="xm-filters-trigger" data-holiday-jump-target="" type="button" className="xm-filter-trigger" aria-expanded={open} aria-haspopup="dialog" aria-controls={open ? id : undefined} onClick={() => setOpen(true)}>
      <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
      Filters{active ? <span className="xm-filter-badge" aria-label={active + " filters on"}>{active}</span> : null}
      <span aria-hidden="true" className="xm-filter-caret">▾</span>
    </button>
    {open ? createPortal(<div className="xm-menu-overlay" data-holiday-theme={christmasBackdropActive() ? undefined : AFTER_CHRISTMAS_THEME} onClick={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>
      <div ref={dialog} id={id} className="xm-menu" role="dialog" aria-modal="true" aria-labelledby={id + "-title"} data-boo-clear="">
        <div className="xm-menu-head"><div><span className="xm-menu-kicker">Christmas in Florida</span><h2 id={id + "-title"}>Christmas, your way</h2></div><button ref={close} type="button" className="xm-menu-close" aria-label="Close filter" onClick={() => setOpen(false)}>×</button></div>
        <div className="xm-menu-body">
          <div className="xm-menu-group" role="group" aria-label="Category"><span className="xm-menu-label">Experience</span><div className="xm-menu-options">
            <Choice on={!query.category} text="All Christmas choices" onClick={() => onSet("category", "")} />
            {pills.map((pill) => <Choice key={pill.id} on={query.category === pill.id} text={pill.label} onClick={() => onSet("category", pill.id)} />)}
          </div></div>
          <div className="xm-menu-group" role="group" aria-label="Sort by"><span className="xm-menu-label">Order</span><div className="xm-menu-options">
            {SORTS.map(([key, text]) => <Choice key={key} on={key === "tickets" ? tickets : !tickets} text={text} onClick={key === "tickets" ? () => onSet("sort", "tickets") : onNear} />)}
          </div><p className="xm-menu-hint">{tickets ? "Tickets first, with popular choices leading." : near ? "Top rated and trending, closest to you first." : "Top rated and trending across Florida. Tap Best near you to use your location."}</p></div>
          {dates.length ? <div className="xm-menu-group" role="group" aria-label="Dates"><span className="xm-menu-label">Dates</span><div className="xm-menu-dates">
            {dates.map((date) => <Choice key={date.id} on={query.when === date.id} text={date.label} onClick={() => onSet("when", query.when === date.id ? "" : date.id)} />)}
          </div></div> : null}
          <div className="xm-menu-group"><label htmlFor={id + "-region"} className="xm-menu-label">Where</label><select id={id + "-region"} className="xm-menu-select" aria-label="Region" value={query.region || ""} onChange={(event) => onSet("region", event.target.value)}><option value="">All of Florida</option>{regions.map((region) => <option key={region} value={region}>{region}</option>)}</select></div>
        </div>
        <div className="xm-menu-foot">{onReset ? <button type="button" className="xm-menu-reset" onClick={onReset}>Reset</button> : null}<button type="button" className="xm-menu-done" onClick={() => setOpen(false)}>Show Christmas plans</button></div>
      </div>
    </div>, document.body) : null}
  </div>;
}
