"use client";
// How to reach a place, right under its main button (2026-12-31). Call and
// Website used to sit near the bottom of the sheet, and the card said nothing at
// all when the hours were unknown. Nothing renders that we cannot back: no phone,
// no row; no checked website, no button (the caller passes only a link that
// /api/outbound/verdict read and allowed).
import { C } from "./kit";

const box = {
  flex: "1 1 46%", minWidth: 128, minHeight: 44, padding: "8px 12px", background: C.card, border: `1px solid ${C.border}`,
  borderRadius: 12, color: C.text, fontSize: 13.5, fontWeight: 700, textDecoration: "none", display: "inline-flex",
  alignItems: "center", justifyContent: "center", textAlign: "center", lineHeight: 1.3,
};

export default function PlaceContact({ phone = null, websiteHref = null, hoursKnown = false, settled = false, onTap = null }) {
  const tel = phone ? String(phone).replace(/[^\d+]/g, "") : "";
  const tap = (action) => () => { if (onTap) onTap(action); };
  if (!tel && !websiteHref) return null;
  const ask = [tel ? "call" : null, websiteHref ? "check the website" : null].filter(Boolean).join(" or ");
  return (
    <div data-place-contact style={{ marginBottom: 16 }}>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {tel ? <a href={"tel:" + tel} onClick={tap("call")} aria-label={`Call ${phone}`} style={box}>Call {phone}</a> : null}
        {websiteHref ? <a href={websiteHref} target="_blank" rel="noreferrer" onClick={tap("website")} style={box}>Website ↗</a> : null}
      </div>
      {settled && !hoursKnown ? (
        <div data-hours-unknown style={{ marginTop: 7, fontSize: 12, lineHeight: 1.45, color: C.muted }}>
          We do not have confirmed hours yet, so {ask} before you go.
        </div>
      ) : null}
    </div>
  );
}
