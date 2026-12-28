"use client";
// The Christmas filter sheet (app/components/ChristmasFilter.js) for the other
// holiday pages: the same button, sheet and groups, drawn from the same CSS
// (lib/holidayBrowseCss.js). The page supplies its own choices and words.
import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { styleHtml } from "../../lib/styleHtml.js";
import { HOLIDAY_SHEET_CSS } from "../../lib/holidayBrowseCss.js";

function Choice({ on, text, onClick }) {
  return <button type="button" className="xm-menu-choice" aria-pressed={on} onClick={onClick}>{text}</button>;
}

export default function HolidayFilter({ theme, copy, types, type, onType, sort, near, onNear, onTickets, areas, area, onArea, onReset }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const trigger = useRef(null), dialog = useRef(null), close = useRef(null);
  const active = (type ? 1 : 0) + (area ? 1 : 0);

  useEffect(() => {
    if (!open) return undefined;
    const back = trigger.current;
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    close.current?.focus();
    window.dispatchEvent(new CustomEvent("wf:dialog", { detail: { open: true } }));
    const onKey = (event) => {
      if (event.key === "Escape") { event.preventDefault(); setOpen(false); }
      if (event.key !== "Tab") return;
      const controls = dialog.current?.querySelectorAll('button:not([disabled]),select:not([disabled])');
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
      back?.focus();
    };
  }, [open]);

  return <div data-holiday-filter="" data-collection-filter="">
    <style dangerouslySetInnerHTML={styleHtml(HOLIDAY_SHEET_CSS)} />
    <button ref={trigger} id="wf-hp-filters" data-holiday-jump-target="" type="button" className="xm-filter-trigger" aria-expanded={open} aria-haspopup="dialog" aria-controls={open ? id : undefined} onClick={() => setOpen(true)}>
      <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 6h16M4 12h16M4 18h16" /></svg>
      Filters{active ? <span className="xm-filter-badge" aria-label={active + " filters on"}>{active}</span> : null}
      <span aria-hidden="true" className="xm-filter-caret">▾</span>
    </button>
    {open ? createPortal(<div className="xm-menu-overlay" data-holiday-theme={theme} onClick={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>
      <div ref={dialog} id={id} className="xm-menu" role="dialog" aria-modal="true" aria-labelledby={id + "-title"} data-boo-clear="">
        <div className="xm-menu-head"><div><span className="xm-menu-kicker">{copy.kicker}</span><h2 id={id + "-title"}>{copy.sheetTitle}</h2></div><button ref={close} type="button" className="xm-menu-close" aria-label="Close filter" onClick={() => setOpen(false)}>×</button></div>
        <div className="xm-menu-body">
          {types.length ? <div className="xm-menu-group" role="group" aria-label="Experience"><span className="xm-menu-label">Experience</span><div className="xm-menu-options">
            <Choice on={!type} text={copy.allChoices} onClick={() => onType("")} />
            {types.map((option) => <Choice key={option.id} on={type === option.id} text={option.label} onClick={() => onType(option.id)} />)}
          </div></div> : null}
          <div className="xm-menu-group" role="group" aria-label="Sort by"><span className="xm-menu-label">Order</span><div className="xm-menu-options">
            <Choice on={sort !== "tickets"} text="Best near you" onClick={onNear} />
            <Choice on={sort === "tickets"} text="Tickets first" onClick={onTickets} />
          </div><p className="xm-menu-hint">{sort === "tickets" ? "Plans you can book online come first." : near ? "Plans in your part of Florida first." : "Popular plans across Florida. Tap Best near you to use your location."}</p></div>
          {areas.length > 1 ? <div className="xm-menu-group"><label htmlFor={id + "-area"} className="xm-menu-label">Where</label><select id={id + "-area"} className="xm-menu-select" value={area} onChange={(event) => onArea(event.target.value)}><option value="">All of Florida</option>{areas.map((a) => <option key={a.id} value={a.id}>{a.label} ({a.count})</option>)}</select></div> : null}
        </div>
        <div className="xm-menu-foot"><button type="button" className="xm-menu-reset" onClick={onReset}>Reset</button><button type="button" className="xm-menu-done" onClick={() => setOpen(false)}>{copy.done}</button></div>
      </div>
    </div>, document.body) : null}
  </div>;
}
