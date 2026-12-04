"use client";
// app/components/SaveToCalendar.js: the "Save to calendar" button every event
// page carries (owner standard, 2026-12-04). The sheet it opens lives in
// SaveToCalendarSheet.js and is fetched on the first tap.
//
// The page passes the same facts "Remind me" uses (lib/eventReminderFacts.js);
// null facts (undated, called off, past) render nothing. Everything the sheet
// offers is built by lib/eventCalendar.js. Taps are tracked as calendar_open
// and calendar_save in PostHog.
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import dynamic from "next/dynamic";
import { track } from "../../lib/track";
import { siteTodayStr } from "../../lib/siteTime";
import { reminderNights } from "../../lib/eventReminder.js";

const SaveToCalendarSheet = dynamic(() => import("./SaveToCalendarSheet.js"), { ssr: false });

export function CalendarIcon({ size = 15 }) {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke="currentColor" strokeWidth="2"
      strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={{ display: "block", flex: "0 0 auto" }}>
      <rect x="3" y="4.5" width="18" height="16.5" rx="3" /><path d="M8 2.5v4M16 2.5v4M3 10h18" /><path d="M12 13.5v4M10 15.5h4" />
    </svg>
  );
}

/**
 * @param {object} p
 * @param {object|null} p.facts    reminderFactsFor(row) from the server page
 * @param {string|null} p.slug     curated event slug (/florida-events/<slug>)
 * @param {string|null} p.pagePath provider event page path (/events/<city>/<title--id>)
 * @param {string} p.surface       analytics surface
 * @param {string|null} p.eventId  analytics id
 * @param {boolean} p.block        full-width variant
 */
export default function SaveToCalendar({ facts, slug = null, pagePath = null, surface = "event_page", eventId = null, block = false, now = null, defaultOpen = false, portal = true }) {
  const [open, setOpen] = useState(!!defaultOpen);
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!facts || (!slug && !pagePath)) return null;
  if (reminderNights(facts, siteTodayStr(now != null ? new Date(now) : new Date())).kind === "none") return null;

  const onOpen = (e) => {
    if (e) { e.stopPropagation(); e.preventDefault(); }
    setOpen(true);
    try { track("calendar_open", { slug: slug || null, event_id: eventId || null, surface }); } catch {}
  };
  const sheet = open ? <SaveToCalendarSheet facts={facts} slug={slug} pagePath={pagePath} surface={surface} eventId={eventId} onClose={() => setOpen(false)} /> : null;

  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={onOpen} data-save-to-calendar=""
        style={{
          display: block ? "flex" : "inline-flex", width: block ? "100%" : undefined, boxSizing: "border-box",
          alignItems: "center", justifyContent: "center", gap: 8, minHeight: 44, padding: "11px 18px", borderRadius: 999,
          cursor: "pointer", font: "inherit", fontSize: 14, fontWeight: 800, lineHeight: 1,
          background: "rgba(249,115,22,.10)", color: "#FFD3AE", border: "1.5px solid rgba(249,115,22,.55)",
          WebkitTapHighlightColor: "transparent",
        }}>
        <CalendarIcon /><span>Save to calendar</span>
      </button>
      {sheet && portal && mounted && typeof document !== "undefined" ? createPortal(sheet, document.body) : null}
      {sheet && !portal ? sheet : null}
    </>
  );
}
