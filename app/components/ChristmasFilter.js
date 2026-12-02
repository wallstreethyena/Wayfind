"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { styleHtml } from "../../lib/styleHtml.js";

// One Christmas control, using the page's burgundy, cream and gold palette.
// The default order is the best rated, trending choices near the visitor
// (owner 2026-11-11); Tickets first is the opt in alternative.
const SORTS = [["best", "Best near you"], ["tickets", "Tickets first"]];
const CSS = `
.xm-filter-trigger{display:inline-flex;align-items:center;justify-content:center;gap:10px;min-height:48px;padding:11px 19px;border:1px solid #E8B48A;border-radius:999px;background:linear-gradient(180deg,#FFE9C8,#E8C395);color:#3D0914;font:inherit;font-size:15px;font-weight:800;cursor:pointer;box-shadow:0 3px 12px #18020826;white-space:nowrap}
.xm-filter-trigger svg{flex:none}.xm-filter-caret{font-size:12px;opacity:.65}.xm-filter-badge{display:inline-grid;place-items:center;min-width:20px;height:20px;padding:0 4px;border-radius:999px;background:#630F22;color:#FFF7ED;font-size:11px}
.xm-filter-trigger:focus-visible,.xm-menu button:focus-visible,.xm-menu select:focus-visible{outline:2px solid #FFE9C8;outline-offset:3px}
.xm-menu-overlay{position:fixed;inset:0;z-index:1200;display:flex;align-items:center;justify-content:center;padding:24px;background:#120207b8;backdrop-filter:blur(7px)}
.xm-menu{box-sizing:border-box;display:flex;flex-direction:column;width:min(100%,520px);max-height:min(85dvh,760px);border:1px solid #E8B48A66;border-radius:24px;background:linear-gradient(160deg,#3E0C19,#230710 75%);color:#FFF7ED;box-shadow:0 24px 90px #0008;font-family:inherit;overflow:hidden}
.xm-menu-head{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:24px 24px 19px;border-bottom:1px solid #E8B48A26}.xm-menu-kicker{display:block;margin:0 0 6px;color:#E8B48A;font-size:10px;font-weight:750;letter-spacing:2px;text-transform:uppercase}.xm-menu h2{margin:0;color:#FFF7ED;font-family:Georgia,serif;font-size:25px;font-weight:500;line-height:1.2;letter-spacing:-.5px}
.xm-menu-close{display:grid;place-items:center;flex:none;width:44px;height:44px;border:1px solid #E8B48A40;border-radius:50%;background:transparent;color:#FFE9C8;font-size:24px;cursor:pointer}
.xm-menu-body{overflow-y:auto;overscroll-behavior:contain;padding:22px 24px;min-height:0}.xm-menu-group{margin:0 0 24px}.xm-menu-group:last-child{margin-bottom:0}.xm-menu-label{display:block;margin:0 0 10px;color:#E8B48A;font-size:11px;font-weight:750;letter-spacing:1.3px;text-transform:uppercase}.xm-menu-options{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.xm-menu-choice{min-width:0;min-height:46px;padding:11px 12px;border:1px solid #E8B48A35;border-radius:12px;background:#1802083b;color:#E5D0C6;font:inherit;font-size:13px;line-height:1.35;text-align:left;cursor:pointer;transition:background .15s,border-color .15s}.xm-menu-choice[aria-pressed="true"]{border-color:#E8B48A;background:#E8B48A20;color:#FFF7ED;font-weight:750}.xm-menu-choice:hover{border-color:#E8B48A99}.xm-menu-hint{margin:9px 0 0;color:#C9B8B0;font-size:12px;line-height:1.5}
.xm-menu-dates{display:flex;flex-wrap:wrap;gap:8px}.xm-menu-dates .xm-menu-choice{text-align:center;flex:1 0 auto;padding:10px 13px}
.xm-menu-select{box-sizing:border-box;min-width:0;width:100%;min-height:48px;padding:10px 12px;border:1px solid #E8B48A55;border-radius:12px;background:#2A0A12;color:#FFF7ED;font:inherit;font-size:14px}.xm-menu-foot{display:flex;align-items:center;gap:16px;padding:16px 24px max(16px,env(safe-area-inset-bottom));border-top:1px solid #E8B48A26;background:#230710}.xm-menu-reset{min-height:44px;padding:8px 4px;border:0;background:transparent;color:#E8B48A;font:inherit;font-size:14px;cursor:pointer}.xm-menu-done{flex:1;min-height:48px;border:1px solid #E8B48A;border-radius:12px;background:linear-gradient(180deg,#FFE9C8,#E8C395);color:#3D0914;font:inherit;font-size:15px;font-weight:800;cursor:pointer}
@media(max-width:600px){.xm-menu-overlay{align-items:flex-end;padding:0}.xm-menu{width:100%;max-height:88dvh;border-radius:24px 24px 0 0;border-bottom:0}.xm-menu-head{padding:20px 20px 17px}.xm-menu-body{padding:20px}.xm-menu-foot{padding-left:20px;padding-right:20px}}
@media(prefers-reduced-motion:reduce){.xm-menu-choice{transition:none}}
`;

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
    <style dangerouslySetInnerHTML={styleHtml(CSS)} />
    <button ref={trigger} id="xm-filters-trigger" data-holiday-jump-target="" type="button" className="xm-filter-trigger" aria-expanded={open} aria-haspopup="dialog" aria-controls={open ? id : undefined} onClick={() => setOpen(true)}>
      <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
      Filters{active ? <span className="xm-filter-badge" aria-label={active + " filters on"}>{active}</span> : null}
      <span aria-hidden="true" className="xm-filter-caret">▾</span>
    </button>
    {open ? createPortal(<div className="xm-menu-overlay" onClick={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>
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
