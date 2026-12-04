"use client";
// app/components/SaveToCalendarSheet.js: the sheet behind "Save to calendar".
// Loaded on the first tap (next/dynamic from SaveToCalendar.js). One night is
// chosen (when the event runs more than one), then Apple, Google or Outlook.
// Apple is a same-site .ics download (the phone opens its Add Event sheet);
// Google and Outlook open their own "new event" pages in a new tab.
import { useEffect, useId, useRef, useState } from "react";
import { track } from "../../lib/track";
import { SITE_URL } from "../../lib/site";
import { siteTodayStr } from "../../lib/siteTime";
import { clockText, dayLabel, reminderNights } from "../../lib/eventReminder.js";
import { CALENDAR_PROVIDERS, calendarDownloadPath, calendarPageUrl, googleCalendarLink, outlookCalendarLink } from "../../lib/eventCalendar.js";

const C = { bg: "#111821", panel: "#161B22", line: "#2D3748", text: "#F1F5F9", sub: "#9AA7B8", accent: "#F97316" };
const S = {
  back: { position: "fixed", inset: 0, zIndex: 2147483000, background: "rgba(2,6,12,.66)", display: "flex", alignItems: "flex-end", justifyContent: "center", WebkitTapHighlightColor: "transparent" },
  sheet: { width: "100%", maxWidth: 520, maxHeight: "90dvh", overflowY: "auto", overscrollBehavior: "contain", boxSizing: "border-box", background: C.bg, color: C.text, border: "1px solid " + C.line, borderBottom: 0, borderRadius: "20px 20px 0 0", padding: "16px 16px calc(18px + env(safe-area-inset-bottom, 0px))", fontFamily: "var(--wf-sans, system-ui, sans-serif)", boxShadow: "0 -18px 48px rgba(0,0,0,.5)", outline: "none" },
  head: { display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10 },
  h: { margin: 0, fontSize: 20, fontWeight: 800, lineHeight: 1.25, color: C.text },
  ev: { margin: "4px 0 0", fontSize: 13.5, color: C.sub, lineHeight: 1.4 },
  x: { flex: "0 0 auto", width: 44, height: 44, marginTop: -6, marginRight: -8, border: 0, borderRadius: 12, background: "transparent", color: C.sub, fontSize: 24, lineHeight: 1, cursor: "pointer" },
  h2: { margin: "16px 0 8px", fontSize: 13, fontWeight: 800, letterSpacing: ".04em", textTransform: "uppercase", color: C.sub },
  note: { margin: "6px 0 0", fontSize: 13, color: C.sub, lineHeight: 1.45 },
  date: { width: "100%", boxSizing: "border-box", minHeight: 48, padding: "10px 12px", borderRadius: 12, border: "1.5px solid " + C.line, background: C.panel, color: C.text, font: "inherit", fontSize: 16, colorScheme: "dark" },
  list: { display: "grid", gap: 8 },
  row: { display: "flex", alignItems: "center", gap: 12, minHeight: 56, boxSizing: "border-box", padding: "10px 14px", borderRadius: 14, border: "1.5px solid " + C.line, background: C.panel, color: C.text, textDecoration: "none", cursor: "pointer" },
  tile: { width: 36, height: 36, flex: "0 0 auto", borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15, fontWeight: 900 },
  status: { margin: "10px 0 0", fontSize: 14, color: "#8ED6C4", lineHeight: 1.45 },
};
const chip = (on) => ({ minHeight: 44, padding: "8px 12px", borderRadius: 12, cursor: "pointer", font: "inherit", fontSize: 14.5, fontWeight: 750, border: "1.5px solid " + (on ? C.accent : C.line), background: on ? "rgba(249,115,22,.14)" : C.panel, color: C.text });
const TILE = {
  apple: { background: "#F1F5F9", color: "#0D1117" },
  google: { background: "#1A73E8", color: "#FFFFFF" },
  outlook: { background: "#0F6CBD", color: "#FFFFFF" },
};
const MARK = { google: "G", outlook: "O" };
function DayTile() {
  return <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <rect x="3" y="4.5" width="18" height="16.5" rx="3" /><path d="M8 2.5v4M16 2.5v4M3 10h18" />
  </svg>;
}
const FOCUSABLE = 'a[href],button:not([disabled]),input:not([disabled]),[tabindex]:not([tabindex="-1"])';
const STOP = ["onClick", "onKeyDown", "onKeyUp", "onMouseDown", "onMouseUp", "onPointerDown", "onPointerUp", "onTouchStart", "onTouchEnd"]
  .reduce((o, k) => { o[k] = (e) => e.stopPropagation(); return o; }, {});

export default function SaveToCalendarSheet({ facts, slug = null, pagePath = null, surface, eventId = null, onClose }) {
  const uid = useId();
  const today = siteTodayStr();
  const nights = reminderNights(facts, today);
  const [night, setNight] = useState(nights.default || "");
  const [saved, setSaved] = useState("");
  const ref = useRef(null);

  useEffect(() => {
    const opener = typeof document !== "undefined" ? document.activeElement : null;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (ref.current) ref.current.focus();
    return () => {
      document.body.style.overflow = prev;
      if (opener && typeof opener.focus === "function") { try { opener.focus(); } catch {} }
    };
  }, []);

  function onKey(e) {
    if (e.key === "Escape") { e.preventDefault(); onClose(); return; }
    if (e.key !== "Tab" || !ref.current) return;
    const items = Array.from(ref.current.querySelectorAll(FOCUSABLE)).filter((el) => el.offsetParent !== null || el === document.activeElement);
    if (!items.length) { e.preventDefault(); return; }
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && (document.activeElement === first || document.activeElement === ref.current)) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  const path = slug ? "/florida-events/" + slug : pagePath;
  const pageUrl = calendarPageUrl(path, SITE_URL);
  const links = night ? {
    apple: calendarDownloadPath({ slug, pagePath, night }),
    google: googleCalendarLink({ facts, night, pageUrl }),
    outlook: outlookCalendarLink({ facts, night, pageUrl }),
  } : null;

  function onSave(provider) {
    setSaved(provider);
    try { track("calendar_save", { provider, slug: slug || null, event_id: eventId || null, night, surface }); } catch {}
  }

  const timeSuffix = facts.start_time ? " at " + clockText(Number(facts.start_time.slice(0, 2)), Number(facts.start_time.slice(3, 5))) : "";
  const titleId = uid + "-t";

  return (
    <div style={S.back} data-calendar-backdrop {...STOP} onClick={(e) => { e.stopPropagation(); if (e.target === e.currentTarget) onClose(); }}>
      <div ref={ref} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1} style={S.sheet} onKeyDown={onKey} data-calendar-sheet>
        <div style={S.head}>
          <div>
            <h2 id={titleId} style={S.h}>Save to your calendar</h2>
            <p style={S.ev}>{facts.name}{facts.location ? " · " + facts.location : ""}</p>
          </div>
          <button type="button" style={S.x} onClick={onClose} aria-label="Close">&times;</button>
        </div>

        {nights.kind === "list" ? (
          <>
            <h3 style={S.h2} id={uid + "-n"}>Which date?</h3>
            <div role="radiogroup" aria-labelledby={uid + "-n"} style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
              {nights.nights.map((n) => (
                <button key={n} type="button" role="radio" aria-checked={n === night} style={chip(n === night)} onClick={() => { setNight(n); setSaved(""); }}>{dayLabel(n)}</button>
              ))}
            </div>
            {nights.more ? <p style={S.note}>{nights.more} more {nights.more === 1 ? "date is" : "dates are"} listed on the event page.</p> : null}
          </>
        ) : nights.kind === "range" ? (
          <>
            <h3 style={S.h2} id={uid + "-n"}>Which date?</h3>
            <input type="date" aria-labelledby={uid + "-n"} style={S.date} value={night} min={nights.min} max={nights.max}
              onChange={(e) => { const v = e.target.value; if (v && v >= nights.min && v <= nights.max) { setNight(v); setSaved(""); } }} />
            <p style={S.note}>{facts.select_nights ? "It runs on select nights. Pick the one you plan to go." : "Pick the day you plan to go."}</p>
          </>
        ) : night ? <p style={{ ...S.note, fontSize: 14.5, color: C.text, fontWeight: 700 }}>{dayLabel(night)}{timeSuffix}</p> : null}

        <h3 style={S.h2}>Add it to</h3>
        <div style={S.list}>
          {links ? CALENDAR_PROVIDERS.map((p) => {
            const href = links[p.id];
            if (!href) return null;
            const own = p.id === "apple";
            return (
              <a key={p.id} href={href} style={S.row} data-calendar-provider={p.id} onClick={() => onSave(p.id)}
                {...(own ? { download: "" } : { target: "_blank", rel: "noopener noreferrer" })}>
                <span aria-hidden="true" style={{ ...S.tile, ...TILE[p.id] }}>{MARK[p.id] || <DayTile />}</span>
                <span style={{ minWidth: 0 }}>
                  <span style={{ display: "block", fontSize: 15.5, fontWeight: 800 }}>{p.label}</span>
                  <span style={{ display: "block", fontSize: 13, color: C.sub }}>{p.sub}</span>
                </span>
              </a>
            );
          }) : null}
        </div>
        {saved ? <p role="status" style={S.status}>{saved === "apple" ? "Your calendar will ask you to add it. Tap Add to save it." : "Finish in the tab that opened, then come back for tickets and details."}</p> : null}
        <p style={{ ...S.note, marginTop: 12 }}>The entry links back to this page, so the tickets and the map are one tap away.</p>
      </div>
    </div>
  );
}
