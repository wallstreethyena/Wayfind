"use client";
import { priceLabel } from "../../lib/price.js";
// Up to three "pick" chips from POST /api/reserve/find. Used three ways: similar places inside the reserve sheet
// (placeId mode), and table picks for a request typed to Santa or Boo (intent mode). A tap reopens the Reserve sheet for
// that place, prefilled with the day, time and party. Lazy: the sheet and the companion import it on demand.
import { useEffect, useState } from "react";
import { C } from "./kit";
import { reserveFind } from "../../lib/reserveClientApi.js";

export function openPick(pick, prefill) {
  return import("./ReserveSheet.js").then((m) => m.showReserveSheet({ id: pick.placeId, name: pick.name }, { surface: "reserve_picks", prefill: prefill || null }));
}

// What each pick can honestly do (owner 2026-11-14): book here, hand off to OpenTable, or no online route.
const PATH_NOTE = { wayfind: "Book on Wayfind", opentable: "Book on OpenTable", none: "No online booking" };
const SANTA_PATH_NOTE = { wayfind: "Book on Wayfind", opentable: "Check times on OpenTable", none: "See contact options" };

export default function ReservePicks({ placeId, intent, point, area, title, exclude, onOpen, picks: given, onPick, santa = false, disabled = false }) {
  // `picks` (from the concierge's alternatives card) skips the lookup; `onPick` keeps the tap inside the chat.
  const fixed = Array.isArray(given) ? given.filter((p) => p && p.placeId && p.name && p.placeId !== exclude).slice(0, 3) : null;
  const [state, setState] = useState(fixed ? { s: "ready", picks: fixed } : { s: "loading", picks: [] });
  const [wide, setWide] = useState(false); // the visitor's explicit "look wider" choice, never automatic
  const where = area && Number.isFinite(area.lat) && Number.isFinite(area.lng) ? area : point;
  const key = JSON.stringify([placeId || "", intent || null, where ? [where.lat, where.lng] : null, wide, santa]);
  useEffect(() => {
    if (fixed) return undefined;
    let stop = false;
    const body = placeId
      ? { placeId, date: intent && intent.date, time: intent && intent.time, party: intent && intent.partySize }
      : { query: intent && intent.query, cuisine: intent && intent.cuisine, date: intent && intent.date, time: intent && intent.time, party: intent && intent.partySize };
    if (where && Number.isFinite(where.lat) && Number.isFinite(where.lng)) { body.lat = where.lat; body.lng = where.lng; }
    if (wide) body.wide = true;
    if (santa) body.recommend = true;
    for (const k of Object.keys(body)) if (body[k] == null || body[k] === "") delete body[k];
    setState({ s: "loading", picks: [] });
    reserveFind(body).then((r) => {
      if (stop) return;
      const picks = r && r.ok && Array.isArray(r.picks) ? r.picks.filter((p) => p && p.placeId && p.name && p.placeId !== exclude).slice(0, 3) : null;
      setState(picks ? { s: "ready", picks, needsArea: Boolean(r.needsArea), online: r.online !== false, lookup: r.lookup === true } : { s: "error", picks: [] });
    });
    return () => { stop = true; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  if (state.s === "error") return null;
  const prefill = intent ? { date: intent.date || "", time: intent.time || "", partySize: intent.partySize || null } : null;
  return (
    <div data-reserve-picks="1" style={{ margin: "10px 0 4px" }}>
      <div style={{ fontSize: 14, fontWeight: 800, color: C.text, marginBottom: 8 }}>{title || "Try one of these"}</div>
      {state.s === "loading" ? <div style={{ fontSize: 13, color: C.muted }}>Looking for good spots</div> : null}
      {state.s === "ready" && !state.picks.length && state.needsArea ? <div data-reserve-picks-empty="area" style={{ fontSize: 13, color: C.muted }}>Tell me which city and I'll look there.</div> : null}
      {state.s === "ready" && !state.picks.length && !state.needsArea ? (
        <div data-reserve-picks-empty="none" style={{ fontSize: 13, color: C.muted }}>
          {santa && intent?.date && intent?.time && intent?.partySize
            ? (wide ? "I found no online booking options for those details within 60 miles." : "I found no online booking options for those details nearby.")
            : (wide ? "No matches within 60 miles. Try another city or a restaurant name." : where ? "No matches within 25 miles." : "No matching restaurants.")}
          {!wide && where && !placeId ? (
            <button type="button" data-reserve-picks-wider="1" onClick={() => setWide(true)} disabled={disabled}
              style={{ display: "block", marginTop: 8, minHeight: 44, padding: "8px 14px", background: C.card, border: `1px solid ${C.border}`, borderRadius: 999, color: C.text, fontSize: 14, fontWeight: 700, cursor: disabled ? "default" : "pointer", fontFamily: "inherit" }}>
              Look up to 60 miles away
            </button>
          ) : null}
        </div>
      ) : null}
      {santa && state.s === "ready" && state.picks.length && state.online === false ? (
        <div data-reserve-picks-offline="1" style={{ fontSize: 13, lineHeight: 1.4, color: C.light, marginBottom: 8 }}>
          {intent?.date && intent?.time ? "None of these take online bookings through Wayfind yet. " : "These don't take online bookings through Wayfind yet. "}
          {state.lookup ? "Tap one and I'll look for its online booking page." : "Tap one for its phone number and website."}
        </div>
      ) : null}
      <div style={{ display: "grid", gap: 8 }}>
        {state.picks.map((p, index) => {
          const firstPick = santa && index === 0;
          const path = santa ? (p.requestOnly ? "Request a table on Wayfind" : (p.path === "none" && state.lookup ? "Check for online booking" : SANTA_PATH_NOTE[p.path])) : PATH_NOTE[p.path];
          const reasons = santa && Array.isArray(p.reasons) ? p.reasons.join(" · ") : "";
          return (
            <button key={p.placeId} type="button" data-reserve-pick={p.placeId} disabled={disabled} onClick={() => { if (onOpen) onOpen(p); if (onPick) onPick(p); else openPick(p, prefill); }}
              style={{ width: "100%", minHeight: 52, padding: firstPick ? "12px 14px" : "8px 14px", textAlign: "left", background: firstPick ? "#34232A" : C.card, border: `1px solid ${firstPick ? "#A3775D" : C.border}`, borderRadius: 14, color: C.text, cursor: disabled ? "default" : "pointer", opacity: disabled ? 0.68 : 1, fontFamily: "inherit", boxSizing: "border-box" }}>
              {firstPick ? <span style={{ display: "block", marginBottom: 4, fontSize: 12, fontWeight: 800, color: "#FFDCB8" }}>Santa’s first pick</span> : null}
              <span style={{ display: "block", fontSize: firstPick ? 17 : 15, fontWeight: 800, overflowWrap: "anywhere" }}>{p.name}</span>
              <span style={{ display: "block", fontSize: 12.5, color: C.muted, overflowWrap: "anywhere" }}>{[p.locality, Array.isArray(p.cuisines) ? p.cuisines.slice(0, 2).join(", ") : "", santa ? priceLabel(p.priceLevel) : path].filter(Boolean).join(" · ")}</span>
              {santa && p.detail ? <span style={{ display: "block", marginTop: 5, fontSize: 13, lineHeight: 1.4, color: C.light }}>{p.detail}</span> : null}
              {reasons ? <span style={{ display: "block", marginTop: 5, fontSize: 13, lineHeight: 1.4, color: C.light }}>{reasons}</span> : null}
              {santa && path ? <span style={{ display: "block", marginTop: 5, fontSize: 13, fontWeight: 750, color: firstPick ? "#FFDCB8" : C.light }}>{path}</span> : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
