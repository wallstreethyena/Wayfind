"use client";

import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { styleHtml } from "../../lib/styleHtml.js";

// The New Year's twin of ChristmasFilter (owner 2026-12-02: the New Year's page
// should look like the Christmas page, and its filter buttons did not line up).
// One "Filters" button opens a sheet with the plan type, the order and the
// area, so the page shows one tidy row: Filters, Map, the count. Same layout
// as the Christmas sheet, in the night's navy and gold.
const CSS = `
.nye-filter-trigger{display:inline-flex;align-items:center;justify-content:center;gap:10px;min-height:48px;padding:11px 19px;border:1px solid #F0CA83;border-radius:999px;background:linear-gradient(180deg,#FFE9B8,#F0CA83);color:#1F1721;font:inherit;font-size:15px;font-weight:800;cursor:pointer;box-shadow:0 3px 12px #00000026;white-space:nowrap}
.nye-filter-trigger svg{flex:none}.nye-filter-caret{font-size:12px;opacity:.65}.nye-filter-badge{display:inline-grid;place-items:center;min-width:20px;height:20px;padding:0 4px;border-radius:999px;background:#222222;color:#FFF6E8;font-size:11px}
.nye-filter-trigger:focus-visible,.nye-menu button:focus-visible,.nye-menu select:focus-visible{outline:2px solid #FFE6B1;outline-offset:3px}
.nye-menu-overlay{position:fixed;inset:0;z-index:1200;display:flex;align-items:center;justify-content:center;padding:24px;background:#000000bf;backdrop-filter:blur(7px)}
.nye-menu{box-sizing:border-box;display:flex;flex-direction:column;width:min(100%,520px);max-height:min(85dvh,760px);border:1px solid #F0CA8366;border-radius:24px;background:linear-gradient(160deg,#1C1C1C,#0D0D0D 75%);color:#FFF6E8;box-shadow:0 24px 90px #0008;font-family:inherit;overflow:hidden}
.nye-menu-head{display:flex;justify-content:space-between;align-items:center;gap:16px;padding:24px 24px 19px;border-bottom:1px solid #F0CA8326}.nye-menu-kicker{display:block;margin:0 0 6px;color:#F0CA83;font-size:10px;font-weight:750;letter-spacing:2px;text-transform:uppercase}.nye-menu h2{margin:0;color:#FFF6E8;font-family:Georgia,serif;font-size:25px;font-weight:500;line-height:1.2;letter-spacing:-.5px}
.nye-menu-close{display:grid;place-items:center;flex:none;width:44px;height:44px;border:1px solid #F0CA8340;border-radius:50%;background:transparent;color:#FFE6B1;font-size:24px;cursor:pointer}
.nye-menu-body{overflow-y:auto;overscroll-behavior:contain;padding:22px 24px;min-height:0}.nye-menu-group{margin:0 0 24px}.nye-menu-group:last-child{margin-bottom:0}.nye-menu-label{display:block;margin:0 0 10px;color:#F0CA83;font-size:11px;font-weight:750;letter-spacing:1.3px;text-transform:uppercase}.nye-menu-options{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}
.nye-menu-choice{min-width:0;min-height:46px;padding:11px 12px;border:1px solid #F0CA8335;border-radius:12px;background:#0000003b;color:#E4DCEA;font:inherit;font-size:13px;line-height:1.35;text-align:left;cursor:pointer;transition:background .15s,border-color .15s}.nye-menu-choice[aria-pressed="true"]{border-color:#F0CA83;background:#F0CA8320;color:#FFF6E8;font-weight:750}.nye-menu-choice:hover{border-color:#F0CA8399}.nye-menu-hint{margin:9px 0 0;color:#C8C3D8;font-size:12px;line-height:1.5}
.nye-menu-select{box-sizing:border-box;min-width:0;width:100%;min-height:48px;padding:10px 12px;border:1px solid #F0CA8355;border-radius:12px;background:#131313;color:#FFF6E8;font:inherit;font-size:14px;color-scheme:dark}.nye-menu-foot{display:flex;align-items:center;gap:16px;padding:16px 24px max(16px,env(safe-area-inset-bottom));border-top:1px solid #F0CA8326;background:#0D0D0D}.nye-menu-reset{min-height:44px;padding:8px 4px;border:0;background:transparent;color:#F0CA83;font:inherit;font-size:14px;cursor:pointer}.nye-menu-done{flex:1;min-height:48px;border:1px solid #F0CA83;border-radius:12px;background:linear-gradient(180deg,#FFE9B8,#F0CA83);color:#1F1721;font:inherit;font-size:15px;font-weight:800;cursor:pointer}
@media(max-width:600px){.nye-menu-overlay{align-items:flex-end;padding:0}.nye-menu{width:100%;max-height:88dvh;border-radius:24px 24px 0 0;border-bottom:0}.nye-menu-head{padding:20px 20px 17px}.nye-menu-body{padding:20px}.nye-menu-foot{padding-left:20px;padding-right:20px}}
@media(prefers-reduced-motion:reduce){.nye-menu-choice{transition:none}}
`;

function Choice({ on, text, onClick }) {
  return <button type="button" className="nye-menu-choice" aria-pressed={on} onClick={onClick}>{text}</button>;
}

// types: [{ id, label }]; areas: [{ id, label }]. `near` is true while the
// list is nearest first. Every change is applied at once, as on Christmas.
export default function NewYearsFilter({ types, type, onType, areas, area, onArea, near, onNear, onTime, onReset }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const trigger = useRef(null), dialog = useRef(null), close = useRef(null);
  const active = (type && type !== "all" ? 1 : 0) + (area ? 1 : 0);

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

  return <div data-nye-filter="" data-collection-filter="">
    <style dangerouslySetInnerHTML={styleHtml(CSS)} />
    <button ref={trigger} id="nye-filters-trigger" type="button" className="nye-filter-trigger" aria-expanded={open} aria-haspopup="dialog" aria-controls={open ? id : undefined} onClick={() => setOpen(true)}>
      <svg aria-hidden="true" width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"><path d="M4 6h16M4 12h16M4 18h16"/></svg>
      Filters{active ? <span className="nye-filter-badge" aria-label={active + " filters on"}>{active}</span> : null}
      <span aria-hidden="true" className="nye-filter-caret">▾</span>
    </button>
    {open ? createPortal(<div className="nye-menu-overlay" onClick={(event) => { if (event.target === event.currentTarget) setOpen(false); }}>
      <div ref={dialog} id={id} className="nye-menu" role="dialog" aria-modal="true" aria-labelledby={id + "-title"} data-boo-clear="">
        <div className="nye-menu-head"><div><span className="nye-menu-kicker">New Year&rsquo;s Eve in Florida</span><h2 id={id + "-title"}>Your night, your way</h2></div><button ref={close} type="button" className="nye-menu-close" aria-label="Close filter" onClick={() => setOpen(false)}>×</button></div>
        <div className="nye-menu-body">
          <div className="nye-menu-group" role="group" aria-label="Type of plan"><span className="nye-menu-label">Type of plan</span><div className="nye-menu-options">
            {types.map((option) => <Choice key={option.id} on={type === option.id} text={option.label} onClick={() => onType(option.id)} />)}
          </div></div>
          <div className="nye-menu-group" role="group" aria-label="Order"><span className="nye-menu-label">Order</span><div className="nye-menu-options">
            <Choice on={near} text="Nearest first" onClick={onNear} />
            <Choice on={!near} text="By start time" onClick={onTime} />
          </div><p className="nye-menu-hint">{near ? "Plans closest to you first." : "Earliest start first. Tap Nearest first to use your location."}</p></div>
          {areas.length ? <div className="nye-menu-group"><label htmlFor={id + "-area"} className="nye-menu-label">Where</label><select id={id + "-area"} className="nye-menu-select" aria-label="Area" value={area || ""} onChange={(event) => onArea(event.target.value)}><option value="">All of Florida</option>{areas.map((region) => <option key={region.id} value={region.id}>{region.label}</option>)}</select></div> : null}
        </div>
        <div className="nye-menu-foot">
          {onReset ? <button type="button" className="nye-menu-reset" onClick={() => {
            onReset();
            close.current?.focus();
          }}>Reset</button> : null}
          <button type="button" className="nye-menu-done" onClick={() => setOpen(false)}>Show New Year&rsquo;s plans</button>
        </div>
      </div>
    </div>, document.body) : null}
  </div>;
}
