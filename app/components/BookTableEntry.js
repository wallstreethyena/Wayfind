"use client";
// "Book a table" for the main nav, the home feed, and the menu sheet.
// Renders nothing until booking_visibility_v1 is exactly on, so flag off
// leaves the nav and the feed unchanged.
import { useEffect, useState } from "react";
import { bookingVisibilityOn, readBookingVisibilityEnabled } from "../../lib/bookingVisibilityFlags.js";
import { C } from "./kit";

const navBtn = { minHeight: 44 };

const blockBtn = {
  width: "100%",
  minHeight: 44,
  margin: "8px 0",
  padding: "0 14px",
  borderRadius: 12,
  border: `1px solid ${C.border}`,
  background: C.card,
  color: C.text,
  fontSize: 14,
  fontWeight: 800,
  cursor: "pointer",
  fontFamily: "inherit",
  boxSizing: "border-box",
};

export function BookTableNavEntry({ surface = "nav" }) {
  const [on, setOn] = useState(() => readBookingVisibilityEnabled({ env: { NEXT_PUBLIC_BOOKING_VISIBILITY_OFF: process.env.NEXT_PUBLIC_BOOKING_VISIBILITY_OFF } }));
  useEffect(() => {
    let live = false;
    try { live = bookingVisibilityOn(); } catch (e) { live = false; }
    setOn(live);
  }, []);
  if (!on) return null;
  const open = () => {
    import("../../lib/reserveOpen.js").then((m) => m.openBookTable({ surface })).catch(() => {});
  };
  if (surface === "nav") {
    return (
      <button type="button" className="wf-dest" data-book-table="nav" aria-label="Book a table" onClick={open} style={navBtn}>
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true"><path d="M4 10h16M6 10v8M18 10v8M4 18h16M8 10V7a4 4 0 0 1 8 0v3" /></svg>
        <span>Book a table</span>
      </button>
    );
  }
  return (
    <button type="button" data-book-table={surface} aria-label="Book a table" onClick={open} style={blockBtn}>
      Book a table
    </button>
  );
}

export default BookTableNavEntry;
