"use client";
// Reserve concierge: one thread, used inside the Reserve sheet and inline in Boo / Santa.
// The server picks the model. This file only renders the reply and the card.
// Contract: docs/reserve-concierge-contract.md. Each turn POSTs /api/reserve/concierge; the server writes every
// availability and booking sentence from database results, and a table is only ever created by a tap that posts to /api/reserve/book.
//
// Truth rules: nothing here says "Booked" unless the server returned a booking with status confirmed; a request says
// "Request sent"; a handoff never claims a table; times shown are only the ones a times card carries.
// Lazy: Boo and the Reserve sheet load this file with a dynamic import, so none of it ships in the main bundle.
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { C } from "./kit";
import { mainBtn, quietBtn, linkBtn, field, label, chip, errStyle, keepVisible, Bubble } from "./reserveUi.js";
import ReservePicks from "./ReservePicks.js";
import { ReserveProfileView } from "./ReserveProfile.js";
import {
  RESERVE_LIMITS, conciergeTurn, bookTable, confirmPhoneRequest, getPhoneRequest, cancelBooking, saveProfile, profileBody, cleanPhoneInput, newIdempotencyKey,
  addToItinerary, directionsUrl, addHandoff, downloadIcs, timeLabel, dateLabel, weekdayLabel,
  startBookingAgent, bookingAgentStatus, cancelBookingAgent, submitBookingAgentCode,
  openLiveBrowser, closeLiveBrowser,
} from "../../lib/reserveClientApi.js";
import { consentParagraph } from "../../lib/bookingAgent/copy.js";
import { isTerminal } from "../../lib/bookingAgent/stateMachine.js";
import { trackReserve, savePendingReserve, clearPendingReserve } from "../../lib/reserveOpen.js";
import { phoneGuestLine } from "../../lib/reservePhone/copy.js";
import { ensureAiConsent } from "../../lib/aiConsent.js";

const NAME_NEEDED = ["INVALID_NAME", "NAME_REQUIRED", "NEEDS_NAME", "PROFILE_REQUIRED", "NEEDS_PROFILE", "GUEST_NAME_REQUIRED"];
const KEEP = ["booked", "requested", "cancelled", "phone_outcome", "agent_progress", "live_browser", "directions", "tickets"]; // cards that stay in the thread after later messages

const safe = (fn) => { try { return fn(); } catch (e) { return undefined; } };
const track = (name, props) => { safe(() => trackReserve(name, props)); };
const partyWord = (n) => n + (n === 1 ? " person" : " people");

export function RouteCard({ card }) {
  const href = typeof card.href === "string" ? card.href : "";
  const label = typeof card.label === "string" ? card.label : "";
  const internal = href.startsWith("/api/");
  const maps = href.startsWith("https://www.google.com/maps/");
  if (!label || (!internal && !maps)) return null;
  return (
    <div data-reserve-card={card.type} style={box}>
      <a data-reserve-route={card.type} href={href} target="_blank" rel="noreferrer" style={linkBtn}>{label}</a>
    </div>
  );
}

function greeting(name) {
  return name ? "What day and time for " + name + ", and how many people?" : "Which restaurant, what day and time, and how many people?";
}

function Note({ children }) { return <div style={{ fontSize: 12.5, color: C.muted, marginTop: 6, overflowWrap: "anywhere" }}>{children}</div>; }
const box = { background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, padding: "12px 14px", margin: "0 0 10px" };

function TimesCard({ card, busy, onPick }) {
  const opts = Array.isArray(card.options) ? card.options : [];
  return (
    <div data-reserve-card="times" style={{ margin: "0 0 10px" }}>
      <div style={{ fontSize: 13, color: C.light, marginBottom: 8 }}>{[exactDay(card.date), card.partySize ? partyWord(card.partySize) : ""].filter(Boolean).join(" · ")}</div>
      <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
        {opts.map((o) => <button key={o.time} type="button" data-reserve-time={o.time} style={chip} disabled={busy} onClick={() => onPick(o.time)}>{o.label || timeLabel(o.time)}</button>)}
      </div>
    </div>
  );
}

// Tapping a time never books. It shows this card first; only "Confirm booking" posts /api/reserve/book.
// Exact consent words the server stores with the text (lib/reserveSms.js SMS_CONSENT_TEXT says the same).
const TEXT_ME = "Text me this confirmation";
const TEXT_ME_FINE = "One text about this booking. Msg and data rates may apply. Reply STOP to opt out.";

function ConfirmCard({ card, name, who, busy, sms, onConfirm, onBack }) {
  const [textMe, setTextMe] = useState(false); // opt in: never pre-ticked
  const when = [exactDay(card.date), timeLabel(card.time)].filter(Boolean).join(" at ");
  const line = (name || "the restaurant") + ", " + when + (card.partySize ? " for " + card.partySize : "") + "." + (who ? " Booking as " + who + (/\.$/.test(who) ? "" : ".") : "");
  return (
    <div data-reserve-card="confirm" style={box}>
      <div style={{ fontSize: 16, fontWeight: 800, color: C.text, lineHeight: 1.35, overflowWrap: "anywhere" }}>{line}</div>
      {sms && sms.tail ? (
        <label style={{ display: "flex", alignItems: "flex-start", gap: 10, minHeight: 44, padding: "10px 0 0", fontSize: 14, color: C.light, cursor: "pointer" }}>
          <input type="checkbox" data-reserve-text-me="1" checked={textMe} onChange={(ev) => setTextMe(ev.target.checked)} style={{ width: 24, height: 24, flexShrink: 0 }} />
          <span>{TEXT_ME} to the number ending in {sms.tail}. <span style={{ color: C.muted }}>{TEXT_ME_FINE}</span></span>
        </label>
      ) : null}
      <div style={{ display: "grid", gap: 8, marginTop: 10 }}>
        <button type="button" data-reserve-confirm="1" style={{ ...mainBtn, opacity: busy ? 0.7 : 1 }} disabled={busy} onClick={() => onConfirm(Boolean(sms && sms.tail && textMe))}>Confirm booking</button>
        <button type="button" data-reserve-back="1" style={quietBtn} disabled={busy} onClick={onBack}>Pick another time</button>
      </div>
    </div>
  );
}

// Same words lib/reserveSms.js stores as REQUEST_CONSENT_TEXT. Not imported: that module is server only.
const TEXT_REQUEST = "Text me about this request. One text when we receive it, one text when the restaurant accepts or declines, and one text if that confirmed table is later cancelled. Msg and data rates may apply. Reply STOP to opt out.";

function RequestCard({ card, name, busy, sms, onSend }) {
  const [textMe, setTextMe] = useState(false); // opt in: never pre-ticked
  return (
    <div data-reserve-card="request" style={box}>
      <div style={{ fontSize: 15, fontWeight: 800, color: C.text, lineHeight: 1.4 }}>{[exactDay(card.date), timeLabel(card.time), card.partySize ? partyWord(card.partySize) : ""].filter(Boolean).join(" · ")}</div>
      <Note>{name || "The restaurant"} answers requests on its own time. Nothing is confirmed until they say yes.</Note>
      {sms && sms.tail ? (
        <label style={{ display: "flex", alignItems: "flex-start", gap: 10, minHeight: 44, padding: "10px 0 0", fontSize: 14, color: C.light, cursor: "pointer" }}>
          <input type="checkbox" data-reserve-text-request="1" checked={textMe} onChange={(ev) => setTextMe(ev.target.checked)} style={{ width: 24, height: 24, flexShrink: 0 }} />
          <span>{TEXT_REQUEST} <span style={{ color: C.muted }}>Number ending in {sms.tail}.</span></span>
        </label>
      ) : null}
      <div style={{ marginTop: 10 }}><button type="button" style={{ ...mainBtn, opacity: busy ? 0.7 : 1 }} disabled={busy} onClick={() => onSend(Boolean(sms && sms.tail && textMe))}>Send request</button></div>
    </div>
  );
}

// The booking form itself, inside the chat (owner 2026-12-09: "Wayfind needs to find a way to book it"). This is
// OpenTable's own reservation form for this restaurant, opened through our /api/reserve/go link with the day, time and
// party filled in. The guest picks a time and confirms here, in their own browser. It is sandboxed: it can run its form
// but can never move the Wayfind page. Wayfind cannot see inside it, so nothing here ever says "booked".
// Owner 2026-12-23: it was a bare 600px frame in the thread, so on a weak signal it was "a massive white box" and people
// tapped the link out ("we cannot have people leave our app"). Now it fills the screen, says it is loading until the
// form arrives, and offers the way out only when the form has not arrived.
export const PANEL_SLOW_MS = 12_000;
export function BookingPanel({ url, name, summary, placeId, onClose }) {
  const [state, setState] = useState("loading"); // loading | ready | slow
  const [attempt, setAttempt] = useState(0);
  const closeRef = useRef(null);
  const doneRef = useRef(onClose);
  doneRef.current = onClose;
  useEffect(() => {
    setState("loading");
    const slow = setTimeout(() => setState((s) => (s === "loading" ? "slow" : s)), PANEL_SLOW_MS);
    return () => clearTimeout(slow);
  }, [attempt]);
  useEffect(() => {
    const back = document.activeElement;
    closeRef.current?.focus({ preventScroll: true });
    // Captured first, so Escape closes this panel and not the chat behind it.
    const onKey = (e) => { if (e.key === "Escape") { e.stopPropagation(); e.preventDefault(); doneRef.current(); } };
    document.addEventListener("keydown", onKey, true);
    return () => { document.removeEventListener("keydown", onKey, true); safe(() => back?.focus({ preventScroll: true })); };
  }, []);
  const title = "Book " + name + " on OpenTable";
  return createPortal(
    <div data-reserve-panel={state} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}
      style={{ position: "fixed", inset: 0, zIndex: 2147483000, display: "flex", flexDirection: "column", background: "#1C1C1E", paddingTop: "env(safe-area-inset-top)" }}>
      <div style={{ display: "flex", alignItems: "center", gap: 10, padding: "8px 8px 8px 16px", borderBottom: "1px solid #38383A" }}>
        <div style={{ flex: "1 1 auto", minWidth: 0 }}>
          <div style={{ fontSize: 16, fontWeight: 800, color: "#fff", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{name}</div>
          <div style={{ fontSize: 13, color: "#AEAEB2", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{summary}</div>
        </div>
        <button ref={closeRef} type="button" data-reserve-panel-close="1" onClick={onClose}
          style={{ minHeight: 44, padding: "0 14px", border: 0, background: "transparent", color: "#0A84FF", font: "inherit", fontSize: 16, fontWeight: 700, cursor: "pointer" }}>Done</button>
      </div>
      <div style={{ position: "relative", flex: "1 1 auto", minHeight: 0 }}>
        <iframe key={attempt} data-reserve-embed="1" title={title} src={url} referrerPolicy="no-referrer" sandbox="allow-scripts allow-forms allow-same-origin allow-popups"
          onLoad={() => { setState("ready"); track("reserve_opentable_embed_shown", { place_id: placeId }); }}
          style={{ display: "block", width: "100%", height: "100%", border: 0, background: state === "ready" ? "#fff" : "#1C1C1E" }} />
        {state === "ready" ? null : (
          <div role="status" data-reserve-panel-wait={state} style={{ position: "absolute", inset: 0, display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", gap: 12, padding: 24, textAlign: "center", background: "#1C1C1E", color: "#fff" }}>
            <div style={{ fontSize: 17, fontWeight: 700 }}>{state === "slow" ? "Slow signal. Still opening the open times." : "Getting the open times"}</div>
            <div style={{ fontSize: 14, color: "#AEAEB2", lineHeight: 1.45 }}>{summary}</div>
            {state === "slow" ? (
              <>
                <button type="button" data-reserve-panel-retry="1" style={{ ...mainBtn, maxWidth: 280 }} onClick={() => setAttempt((n) => n + 1)}>Try again</button>
                <a data-reserve-go="1" href={url} target="_blank" rel="noopener noreferrer" style={{ minHeight: 44, display: "inline-flex", alignItems: "center", color: "#AEAEB2", fontSize: 14 }}>Open it on OpenTable instead</a>
              </>
            ) : null}
          </div>
        )}
      </div>
      {/* A page Wayfind cannot see inside can still paint nothing. Reload is always here; the way out only after one. */}
      {state === "ready" ? (
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 18, padding: "0 12px env(safe-area-inset-bottom)", borderTop: "1px solid #38383A", fontSize: 13, color: "#AEAEB2" }}>
          <button type="button" data-reserve-panel-reload="1" onClick={() => setAttempt((n) => n + 1)}
            style={{ minHeight: 44, border: 0, background: "transparent", color: "#AEAEB2", font: "inherit", fontSize: 13, cursor: "pointer" }}>Not showing? <span style={{ color: "#0A84FF", fontWeight: 700 }}>Reload</span></button>
          {attempt > 0 ? <a data-reserve-go="1" href={url} target="_blank" rel="noopener noreferrer" style={{ minHeight: 44, display: "inline-flex", alignItems: "center", color: "#AEAEB2" }}>Open it on OpenTable</a> : null}
        </div>
      ) : null}
    </div>,
    document.body,
  );
}

function HandoffCard({ card, state, place }) {
  const [opened, setOpened] = useState(false);
  const [panel, setPanel] = useState(false);
  const name = (place && place.name) || (state && state.restaurantName) || "this restaurant";
  const q = safe(() => new URL(card.url, "https://gowayfind.com").searchParams);
  const date = (q && q.get("date")) || (state && state.date) || "";
  const asked = (q && q.get("time")) || (state && state.time) || "";
  // sentTime is the half hour OpenTable's form actually receives (lib/reservePath.js roundToHalfHour).
  const shown = (card && card.sentTime) || asked;
  const party = Number((q && q.get("party")) || (state && state.partySize)) || null;
  const summary = [exactDay(date), timeLabel(shown), party ? partyWord(party) : ""].filter(Boolean).join(" · ");
  const rounded = Boolean(card && card.sentTime && asked && card.sentTime !== asked);
  // embed false: the restaurant's own OpenTable page (found by the booking page finder). OpenTable refuses to show that
  // page inside another site, so it is a link only. Every card with a verified restaurant id gets the form in the chat.
  const embed = !(card && card.embed === false);
  const log = () => safe(() => addHandoff({
    placeId: (q && q.get("placeId")) || (place && place.id) || "",
    name: (place && place.name) || (state && state.restaurantName) || "",
    date,
    time: shown,
    party,
  }));
  return (
    <div data-reserve-card="handoff" style={{ margin: "0 0 10px" }}>
      {summary ? <div data-reserve-handoff-summary="1" style={{ fontSize: 15, fontWeight: 800, color: C.text, lineHeight: 1.35, marginBottom: 8, overflowWrap: "anywhere" }}>{summary}</div> : null}
      {rounded ? <div data-reserve-handoff-rounded="1" style={{ fontSize: 12.5, color: C.light, margin: "-2px 0 8px", overflowWrap: "anywhere" }}>OpenTable books on the half hour, so I filled in {timeLabel(card.sentTime)}.</div> : null}
      {embed ? (
        <>
          <button type="button" data-reserve-open-form="1" style={mainBtn} onClick={() => { log(); setOpened(true); setPanel(true); track("reserve_opentable_handoff", { place_id: place && place.id }); }}>
            {opened ? "Back to the open times" : "See open times and book here"}
          </button>
          <Note>{opened ? "Saved to My reservations. If you finished, OpenTable emails your confirmation." : "You stay right here in the chat. OpenTable confirms the table by email. Wayfind hasn't booked this yet."}</Note>
          {panel ? <BookingPanel url={card.url} name={name} summary={summary} placeId={place && place.id} onClose={() => setPanel(false)} /> : null}
        </>
      ) : (
        <>
          <a data-reserve-go="1" href={card.url} target="_blank" rel="noopener noreferrer" onClick={() => { log(); setOpened(true); track("reserve_opentable_handoff", { place_id: place && place.id }); }}
            style={{ ...mainBtn, display: "flex", alignItems: "center", justifyContent: "center", textDecoration: "none", boxSizing: "border-box", textAlign: "center" }}>{card.label}</a>
          <div role="status" data-reserve-handoff-opened={opened ? "1" : undefined} style={{ fontSize: 13.5, fontWeight: 700, color: C.accent, marginTop: opened ? 8 : 0, overflowWrap: "anywhere" }}>{opened ? "Opened on OpenTable. Saved to My reservations." : ""}</div>
          <Note>Pick a time and finish on OpenTable. Your confirmation comes from OpenTable by email. Wayfind hasn't booked this yet.</Note>
        </>
      )}
    </div>
  );
}

function ProfileCard({ busy, error, onSubmit }) {
  const [first, setFirst] = useState("");
  const [last, setLast] = useState("");
  const [phone, setPhone] = useState("");
  const [save, setSave] = useState(true);
  return (
    <form data-reserve-card="profile" noValidate style={box} onSubmit={(e) => { e.preventDefault(); onSubmit({ first: first.trim(), last: last.trim(), phone: phone.trim(), save }); }}>
      <label htmlFor="wf-rc-first" style={{ ...label, marginTop: 0 }}>First name</label>
      <input id="wf-rc-first" value={first} onChange={(e) => setFirst(e.target.value)} onFocus={keepVisible} maxLength={RESERVE_LIMITS.nameMax} autoComplete="given-name" style={field} />
      <label htmlFor="wf-rc-last" style={label}>Last name</label>
      <input id="wf-rc-last" value={last} onChange={(e) => setLast(e.target.value)} onFocus={keepVisible} maxLength={RESERVE_LIMITS.nameMax} autoComplete="family-name" style={field} />
      <label htmlFor="wf-rc-phone" style={label}>Mobile (optional)</label>
      <input id="wf-rc-phone" type="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} onFocus={keepVisible} maxLength={20} autoComplete="tel" style={field} />
      <label style={{ display: "flex", alignItems: "flex-start", gap: 10, minHeight: 44, padding: "10px 0", fontSize: 14, color: C.light, cursor: "pointer" }}>
        <input type="checkbox" data-reserve-save-name="1" checked={save} onChange={(e) => setSave(e.target.checked)} style={{ width: 24, height: 24, flexShrink: 0 }} />
        <span>Save for future bookings</span>
      </label>
      {error ? <div role="alert" style={errStyle}>{error}</div> : null}
      <button type="submit" style={{ ...mainBtn, opacity: busy ? 0.7 : 1 }} disabled={busy}>Continue</button>
    </form>
  );
}

function SigninCard({ onSignedIn, place, prefill }) {
  const [waiting, setWaiting] = useState(false);
  const door = safe(() => document.querySelector(".wf-signin-button"));
  const remember = () => savePendingReserve(place, prefill);
  useEffect(() => {
    if (!waiting) return undefined;
    let sub = null; let dead = false;
    import("../../lib/supabase").then((m) => {
      if (dead || !m.supabase) return;
      const res = m.supabase.auth.onAuthStateChange((evt, session) => { if (session && session.user && !dead) { dead = true; onSignedIn(); } });
      sub = res && res.data && res.data.subscription;
    }).catch(() => {});
    return () => { dead = true; safe(() => sub && sub.unsubscribe()); };
  }, [waiting]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div data-reserve-card="signin" style={{ margin: "0 0 10px" }}>
      {door ? (
        <button type="button" style={mainBtn} onClick={() => { remember(); setWaiting(true); window.dispatchEvent(new CustomEvent("wf:reserve-signin")); door.click(); }}>Sign in to book</button>
      ) : <a href="/favorites" style={linkBtn} onClick={remember}>Sign in to book</a>}
      {waiting ? <Note>I'll pick up right where we left off.</Note> : null}
    </div>
  );
}

// "Friday, Nov 20": the weekday AND the calendar date, so a review never leaves the day in doubt (2026-11-14).
function exactDay(iso) {
  return dateLabel(iso) || weekdayLabel(iso);
}

// "Which Friday?": the two real calendar dates, one tap each (the server asked; nothing is assumed).
function DatesCard({ card, busy, onPick }) {
  const opts = Array.isArray(card.options) ? card.options : [];
  return (
    <div data-reserve-card="dates" style={{ display: "flex", flexWrap: "wrap", gap: 8, margin: "0 0 10px" }}>
      {opts.map((o) => (
        <button key={o.date} type="button" data-reserve-date={o.date} disabled={busy} onClick={() => onPick(o)}
          style={{ minHeight: 44, padding: "8px 14px", background: C.card, border: `1px solid ${C.accent}`, borderRadius: 999, color: C.text, fontSize: 14.5, fontWeight: 700, cursor: "pointer", fontFamily: "inherit" }}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

function ChooseCard({ card, busy, onChoose }) {
  const list = Array.isArray(card.restaurants) ? card.restaurants : [];
  return (
    <div data-reserve-card="choose" style={{ display: "grid", gap: 8, margin: "0 0 10px" }}>
      {list.map((r) => (
        <button key={r.placeId} type="button" data-reserve-choose={r.placeId} disabled={busy} onClick={() => onChoose(r)}
          style={{ width: "100%", minHeight: 52, padding: "8px 14px", textAlign: "left", background: C.card, border: `1px solid ${C.accent}`, borderRadius: 14, color: C.text, cursor: "pointer", fontFamily: "inherit", boxSizing: "border-box" }}>
          <div style={{ fontSize: 15, fontWeight: 800, overflowWrap: "anywhere" }}>{r.name}</div>
          {r.address ? <div style={{ fontSize: 12.5, color: C.muted, overflowWrap: "anywhere" }}>{r.address}</div> : null}
        </button>
      ))}
    </div>
  );
}

// Booked, requested and cancelled all come from the server's saved booking row.
function BookedCard({ card, place }) {
  const b = card.booking || {};
  const name = b.restaurantName || (place && place.name) || "the restaurant";
  const [added, setAdded] = useState(false);
  const [asking, setAsking] = useState(false);
  const [gone, setGone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const when = [exactDay(b.date), timeLabel(b.time)].filter(Boolean).join(" at ");
  const target = place && place.id ? place : { id: b.placeId, name };
  const doCancel = async () => {
    if (busy) return;
    setBusy(true); setError("");
    const r = await cancelBooking(b.id);
    setBusy(false);
    if (r && r.ok && r.booking) { track("reserve_cancelled", { place_id: b.placeId }); setGone(true); return; }
    setError((r && r.message) || "We could not cancel that. Please try again, or call the restaurant.");
  };
  if (gone) return <div data-reserve-card="cancelled" data-reserve-status="cancelled" style={box}><div style={{ fontSize: 16, fontWeight: 800, color: C.text }}>Your table is cancelled.</div></div>;
  return (
    <div data-reserve-card="booked" data-reserve-status="confirmed" style={box}>
      <div style={{ fontSize: 18, fontWeight: 800, color: C.green, lineHeight: 1.3, overflowWrap: "anywhere" }}>{"Booked. " + name + ", " + when + " for " + b.partySize + "."}</div>
      {b.confirmationCode ? <div data-reserve-code="1" style={{ fontSize: 14, color: C.light, margin: "8px 0" }}>Confirmation code <strong style={{ color: C.text, letterSpacing: 1.5, fontSize: 18 }}>{b.confirmationCode}</strong></div> : null}
      {error ? <div role="alert" style={errStyle}>{error}</div> : null}
      {asking ? (
        <div style={{ display: "grid", gap: 8 }}>
          <div style={{ fontSize: 15, fontWeight: 700, color: C.text }}>Cancel this table?</div>
          <button type="button" style={{ ...mainBtn, opacity: busy ? 0.7 : 1 }} disabled={busy} onClick={doCancel}>Yes, cancel it</button>
          <button type="button" style={quietBtn} disabled={busy} onClick={() => setAsking(false)}>Keep my table</button>
        </div>
      ) : (
        <div style={{ display: "grid", gap: 8 }}>
          <button type="button" data-reserve-itinerary="1" style={quietBtn} disabled={added} onClick={() => { const r = addToItinerary(target); if (r && r.ok) { setAdded(true); track("reserve_itinerary_add", { place_id: target.id }); } }}>{added ? "Added to your itinerary" : "Add to itinerary"}</button>
          <a data-reserve-directions="1" href={directionsUrl(target)} target="_blank" rel="noopener noreferrer" style={linkBtn}>Directions</a>
          <button type="button" style={quietBtn} onClick={() => safe(() => downloadIcs(Object.assign({ restaurantName: name }, b)))}>Add to calendar</button>
          <button type="button" style={quietBtn} onClick={() => { setError(""); setAsking(true); }}>Cancel</button>
        </div>
      )}
    </div>
  );
}

function PhoneRequestCard({ card, name, busy, onConfirm }) {
  const when = [exactDay(card.date), timeLabel(card.time)].filter(Boolean).join(" at ");
  return (
    <div data-reserve-card="phone_request" style={box}>
      <div style={{ fontSize: 16, fontWeight: 800, color: C.text, lineHeight: 1.35, overflowWrap: "anywhere" }}>{"Call " + (name || "the restaurant") + " for " + when + " for " + card.partySize + "."}</div>
      <Note>Nothing is confirmed until the restaurant says yes.</Note>
      <div style={{ marginTop: 10 }}><button type="button" data-reserve-phone-confirm="1" style={{ ...mainBtn, opacity: busy ? 0.7 : 1 }} disabled={busy} onClick={onConfirm}>Confirm</button></div>
    </div>
  );
}

function PhoneOutcomeCard({ card }) {
  const phone = card.phone || {};
  const line = phone.line || phoneGuestLine(phone);
  return (
    <div data-reserve-card="phone_outcome" data-reserve-status={phone.outcome || "calling"} data-reserve-booked="0" style={box}>
      <div style={{ fontSize: 16, fontWeight: 800, color: phone.outcome === "confirmed" ? C.green : C.text, lineHeight: 1.35, overflowWrap: "anywhere" }}>{line}</div>
      {phone.outcome === "confirmed" && phone.confirmationDetail ? <Note>The restaurant gave us <strong>{phone.confirmationDetail}</strong> for your reservation.</Note> : null}
    </div>
  );
}

function RequestedCard({ card, place }) {
  const b = card.booking || {};
  const name = b.restaurantName || (place && place.name) || "the restaurant";
  const when = [exactDay(b.date), timeLabel(b.time)].filter(Boolean).join(" at ");
  return (
    <div data-reserve-card="requested" data-reserve-status="requested" style={box}>
      <div style={{ fontSize: 16, fontWeight: 800, color: C.text, lineHeight: 1.35, overflowWrap: "anywhere" }}>{"Request sent to " + name + " for " + when + " for " + b.partySize + ". We'll show their answer in My reservations."}</div>
      <button type="button" data-reserve-mine="1" style={{ ...quietBtn, marginTop: 10 }} onClick={() => safe(() => import("./ReserveHistory.js").then((m) => m.showReserveHistory()))}>My reservations</button>
    </div>
  );
}

export function AgentOfferCard({ card, state, place, busy, sms, onStart, onRefresh }) {
  const handoff = card.handoff || {};
  const [textMe, setTextMe] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  if (card.setup) {
    return (
      <div data-reserve-card="agent_setup" style={box}>
        <HandoffCard card={handoff} state={state} place={place} />
        <Note>Want Wayfind to help fill the form? {card.setup === "signin" ? "Sign in to use your Booking Profile." : "Save your first and last name, email and mobile number in your Booking Profile."}</Note>
        {card.setup === "signin" ? <SigninCard onSignedIn={onRefresh} place={place} prefill={card} /> : editingProfile ? (
          <ReserveProfileView inline onClose={() => setEditingProfile(false)} onSaved={onRefresh} />
        ) : <button type="button" style={{ ...quietBtn, marginTop: 8 }} disabled={busy} onClick={() => setEditingProfile(true)}>Edit Booking Profile</button>}
      </div>
    );
  }
  return (
    <div data-reserve-card="agent_offer" data-booking-agent-consent={card.consentVersion || "agent-consent-v1"} style={box}>
      <div style={{ fontSize: 14.5, color: C.light, lineHeight: 1.45 }}>{consentParagraph({ restaurantName: card.restaurantName, date: card.date, time: card.time, party: card.partySize })}</div>
      {sms && sms.tail ? (
        <label style={{ display: "flex", alignItems: "flex-start", gap: 10, minHeight: 44, padding: "10px 0 0", fontSize: 14, color: C.light, cursor: "pointer" }}>
          <input type="checkbox" data-reserve-text-me="1" checked={textMe} onChange={(ev) => setTextMe(ev.target.checked)} style={{ width: 24, height: 24, flexShrink: 0 }} />
          <span>{TEXT_ME} to the number ending in {sms.tail}. <span style={{ color: C.muted }}>{TEXT_ME_FINE}</span></span>
        </label>
      ) : null}
      <div style={{ display: "grid", gap: 8, marginTop: 10 }}>
        <button type="button" data-booking-agent-fill="1" style={{ ...mainBtn, opacity: busy ? 0.7 : 1 }} disabled={busy} onClick={() => onStart(textMe)}>Fill it in for me</button>
      </div>
      {!busy && <div style={{ marginTop: 8 }}><HandoffCard card={handoff} state={state} place={place} /></div>}
    </div>
  );
}

export function AgentProgressCard({ card }) {
  const [view, setView] = useState(card.run || null);
  const [delayed, setDelayed] = useState(false);
  const [cancelled, setCancelled] = useState(null);
  const [smsCode, setSmsCode] = useState("");
  const [codeBusy, setCodeBusy] = useState(false);
  const [codeSent, setCodeSent] = useState(false);
  const [codeErr, setCodeErr] = useState("");
  useEffect(() => {
    let dead = false;
    let timer = null;
    const startedAt = Date.now();
    const tick = async () => {
      const r = await bookingAgentStatus(card.runId);
      if (dead) return;
      const run = r && r.run;
      if (run) setView(run);
      if (isTerminal(run?.status)) return;
      const elapsed = Date.now() - startedAt;
      const slow = elapsed >= 30000;
      setDelayed(slow);
      timer = setTimeout(tick, slow ? 5000 : 2000);
    };
    if (!cancelled && !isTerminal(card.run?.status)) tick();
    return () => { dead = true; if (timer) clearTimeout(timer); };
  }, [card.runId, card.run?.status, cancelled]);
  const run = cancelled || view;
  const cancel = async () => {
    const r = await cancelBookingAgent(card.runId);
    if (r?.ok && r.run) setCancelled(r.run);
  };
  const sentence = (run && run.sentence) || "Wayfind is filling OpenTable's form for you.";
  if (run && run.status === "confirmed") {
    return (
      <div data-reserve-card="agent_confirmed" data-reserve-status="confirmed" style={box}>
        <div style={{ fontSize: 16, fontWeight: 800, color: C.green, lineHeight: 1.4 }}>{sentence}</div>
      </div>
    );
  }
  if (run && run.status === "unknown_after_submit") {
    return (
      <div data-reserve-card="agent_unknown" style={box}>
        <div style={{ fontSize: 15, fontWeight: 700, color: C.text, lineHeight: 1.4 }}>{sentence}</div>
      </div>
    );
  }
  if (run?.status === "cancelled_by_user") {
    return <div data-reserve-card="agent_cancelled" style={box}><div style={{ fontSize: 15, fontWeight: 700, color: C.text }}>Wayfind stopped booking help.</div></div>;
  }
  if (isTerminal(run?.status)) {
    const handoffUrl = run.handoffUrl || card.handoff?.url;
    return (
      <div data-reserve-card="agent_handback" style={box}>
        <div style={{ fontSize: 15, fontWeight: 700, color: C.text, lineHeight: 1.4 }}>{sentence}</div>
        {handoffUrl ? <a href={handoffUrl} target="_blank" rel="noopener noreferrer" style={{ ...linkBtn, marginTop: 10 }}>Finish on OpenTable</a> : null}
      </div>
    );
  }
  if (run && run.status === "awaiting_user_action" && run.liveViewUrl) {
    return (
      <div data-reserve-card="agent_live_view" style={box}>
        <div style={{ fontSize: 15, fontWeight: 700, color: C.text, lineHeight: 1.4, marginBottom: 10 }}>{sentence}</div>
        <div style={{ width: "100%", height: 480, borderRadius: 12, overflow: "hidden", border: `1px solid ${C.border}`, background: "#000" }}>
          <iframe
            data-booking-agent-live-view="1"
            src={run.liveViewUrl}
            title="Complete your OpenTable reservation"
            allow="clipboard-read; clipboard-write"
            style={{ width: "100%", height: "100%", border: 0, display: "block" }}
          />
        </div>
        {run.cancellable ? <button type="button" data-booking-agent-cancel="1" style={{ ...quietBtn, marginTop: 10 }} onClick={cancel}>Cancel</button> : null}
      </div>
    );
  }
  if (run && run.status === "awaiting_sms_code") {
    const sendCode = async (e) => {
      e.preventDefault();
      if (codeBusy) return;
      const digits = smsCode.replace(/\D/g, "");
      if (digits.length < 4 || digits.length > 8) { setCodeErr("Enter the 4 to 8 digit code from your text."); return; }
      setCodeBusy(true); setCodeErr("");
      const r = await submitBookingAgentCode(card.runId, digits);
      setCodeBusy(false);
      if (r && r.ok) { setCodeSent(true); return; }
      setCodeErr((r && r.message) || "Could not send that code. Please try again.");
    };
    return (
      <form data-reserve-card="agent_sms_code" style={box} onSubmit={sendCode} noValidate>
        <div style={{ fontSize: 15, fontWeight: 700, color: C.text, lineHeight: 1.4 }}>{sentence}</div>
        {codeSent ? <Note>Code sent. Finishing your reservation on OpenTable...</Note> : (
          <div style={{ display: "grid", gap: 8, marginTop: 10 }}>
            <input data-booking-agent-sms-code="1" inputMode="numeric" autoComplete="one-time-code" placeholder="Verification code" maxLength={8} value={smsCode} onChange={(e) => setSmsCode(e.target.value)} onFocus={keepVisible} style={field} />
            {codeErr ? <div role="alert" style={errStyle}>{codeErr}</div> : null}
            <button type="submit" data-booking-agent-sms-submit="1" style={{ ...mainBtn, opacity: codeBusy ? 0.7 : 1 }} disabled={codeBusy}>Submit code</button>
          </div>
        )}
        {run.cancellable ? <button type="button" data-booking-agent-cancel="1" style={{ ...quietBtn, marginTop: 8 }} onClick={cancel}>Cancel</button> : null}
      </form>
    );
  }
  return (
    <div data-reserve-card="agent_progress" style={box}>
      <div role="status" style={{ fontSize: 15, fontWeight: 700, color: C.text, lineHeight: 1.4 }}>{delayed ? "Booking help is taking longer than expected. We'll keep checking here." : sentence}</div>
      {run?.cancellable ? <button type="button" data-booking-agent-cancel="1" style={{ ...quietBtn, marginTop: 10 }} onClick={cancel}>Cancel</button> : null}
    </div>
  );
}

export function LiveBrowserCard({ card }) {
  const [opening, setOpening] = useState(false);
  const [session, setSession] = useState(null);
  const [closed, setClosed] = useState(false);
  const [error, setError] = useState("");
  const sessionRef = useRef(null);
  const pendingOpen = useRef(null);
  useEffect(() => () => {
    pendingOpen.current = null;
    const sid = sessionRef.current;
    if (sid) { sessionRef.current = null; safe(() => closeLiveBrowser(sid)); }
  }, []);
  const summary = [card.date ? exactDay(card.date) : "", card.time ? timeLabel(card.time) : "", card.partySize ? partyWord(card.partySize) : ""].filter(Boolean).join(" · ");
  const via = card.provider && card.provider !== "website" ? card.provider : "restaurant site";
  const directUrl = typeof card.targetUrl === "string" && card.targetUrl.startsWith("https://") ? card.targetUrl : null;
  const launch = async () => {
    if (pendingOpen.current || sessionRef.current) return;
    const attempt = {};
    pendingOpen.current = attempt;
    setOpening(true); setError(""); setClosed(false);
    const r = await openLiveBrowser({
      placeId: card.placeId,
      url: card.targetUrl,
      restaurantName: card.restaurantName,
      date: card.date,
      time: card.time,
      partySize: card.partySize,
    });
    if (pendingOpen.current !== attempt) {
      if (r?.ok && r.sessionId) await closeLiveBrowser(r.sessionId);
      return;
    }
    pendingOpen.current = null;
    setOpening(false);
    if (r && r.ok && r.sessionId && r.liveViewUrl) {
      sessionRef.current = r.sessionId;
      setSession({ id: r.sessionId, liveViewUrl: r.liveViewUrl });
      return;
    }
    setError((r && r.message) || "The booking page didn't open inside Wayfind.");
  };
  const close = async () => {
    const sid = sessionRef.current || (session && session.id);
    sessionRef.current = null;
    setSession(null);
    setClosed(true);
    if (sid) await closeLiveBrowser(sid);
  };
  if (session && session.liveViewUrl) {
    return (
      <div data-reserve-card="live_browser" style={box}>
        <div style={{ fontSize: 15, fontWeight: 800, color: C.text, lineHeight: 1.35 }}>{card.restaurantName || "Booking browser"}{summary ? ` · ${summary}` : ""}</div>
        <Note>Complete your reservation on {via} below. Save the confirmation before you close the browser.</Note>
        <div style={{ width: "100%", height: 500, marginTop: 10, borderRadius: 12, overflow: "hidden", border: `1px solid ${C.border}`, background: "#000" }}>
          <iframe
            data-live-browser-frame="1"
            src={session.liveViewUrl}
            title={`Book ${card.restaurantName || "table"} on ${via}`}
            allow="clipboard-read; clipboard-write"
            style={{ width: "100%", height: "100%", border: 0, display: "block" }}
          />
        </div>
        <button type="button" data-live-browser-close="1" style={{ ...quietBtn, marginTop: 10 }} onClick={close}>Done, close browser</button>
      </div>
    );
  }
  return (
    <div data-reserve-card="live_browser" style={box}>
      {summary ? <div style={{ fontSize: 15, fontWeight: 800, color: C.text, lineHeight: 1.4, marginBottom: 4 }}>{summary}</div> : null}
      {closed ? <Note>Live browser closed.</Note> : null}
      {error ? <div role="alert" style={errStyle}>{error}</div> : null}
      <div style={{ display: "grid", gap: 8, marginTop: 8 }}>
        <button type="button" data-live-browser-open="1" style={{ ...mainBtn, opacity: opening ? 0.7 : 1 }} disabled={opening} onClick={launch}>{opening ? "Opening live browser..." : `Book on ${via} right here`}</button>
        {error && directUrl ? <a href={directUrl} target="_blank" rel="noopener noreferrer" style={linkBtn}>Open the booking page</a> : null}
      </div>
    </div>
  );
}

// `thread` (2026-11-14, one Santa conversation): the concierge renders NOTHING itself. The Santa iMessage chat
// (WayfindPlannerSheet) owns the one thread and the one composer; it drives this concierge through `controlRef`
// ({ send(text), choose(pick) }) and draws each item from `onSnapshot({ items, busy, who, renderCard })`, so
// picks, questions, the review card and the result all land in the same bubbles. The booking state (place, date,
// time, party, idempotency keys) still lives here, once, and a table is still only ever created by the Confirm tap.
export default function ReserveConcierge({ initialPlace, initialMessage, embedded, onClose, thread, controlRef, onSnapshot, getAvoid }) {
  const startPlace = initialPlace && initialPlace.id ? initialPlace : null;
  const idRef = useRef(1);
  const [items, setItems] = useState(() => (thread ? [] : [{ id: 0, role: "assistant", text: greeting(startPlace && startPlace.name), card: null }]));
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [cardError, setCardError] = useState("");
  const [who, setWho] = useState("");
  const [sms, setSms] = useState(null); // { tail } when the server can text a confirmation and knows a number
  const alive = useRef(true);
  const started = useRef(false);
  const busyRef = useRef(false);
  const logRef = useRef(null);
  const convo = useRef([]); // what the server sees: the guest's words and its own `say`
  const pid = useRef(startPlace ? startPlace.id : "");
  const getAvoidRef = useRef(getAvoid);
  getAvoidRef.current = getAvoid;
  const place = useRef(startPlace);
  const srv = useRef({ placeId: null, date: null, time: null, partySize: null });
  const last = useRef({ kind: "turn" });
  const keys = useRef({});
  const guest = useRef(null); // contact details for one reservation at one place
  const phonePoll = useRef(null);
  useEffect(() => { alive.current = true; return () => { alive.current = false; if (phonePoll.current) clearInterval(phonePoll.current); }; }, []);
  useEffect(() => { const el = logRef.current; if (el) el.scrollTop = el.scrollHeight; }, [items, busy]);

  const push = useCallback((it) => { setItems((cur) => cur.concat([Object.assign({ id: idRef.current++, role: "assistant", text: "", card: null }, it)])); }, []);
  const setBusyBoth = (v) => { busyRef.current = v; setBusy(v); };
  const adopt = (st) => {
    if (!st || typeof st !== "object") return;
    srv.current = Object.assign({}, srv.current, st);
    if (st.placeId) {
      if (guest.current && guest.current.placeId !== st.placeId) {
        guest.current = null;
        setWho("");
      }
      pid.current = st.placeId;
      if (!place.current || place.current.id !== st.placeId) place.current = { id: st.placeId, name: st.restaurantName || "Restaurant" };
      else if (st.restaurantName && !place.current.name) place.current = Object.assign({}, place.current, { name: st.restaurantName });
    }
  };

  const runTurn = useCallback(async () => {
    if (busyRef.current) return;
    const history = convo.current;
    let end = history.length;
    while (end > 0 && history[end - 1].role !== "user") end--;
    const messages = history.slice(Math.max(0, end - 12), end);
    while (messages[0] && messages[0].role !== "user") messages.shift();
    if (!messages.length) return;
    // App Store 5.1.2(i): ask once before typed text goes to an AI company.
    if (!(await ensureAiConsent({ surface: "reserve" }))) return;
    const context = pid.current ? { placeId: pid.current } : {};
    if (guest.current?.guestName && guest.current.placeId === context.placeId) context.hasGuestName = true;
    // The chat's allergies and ruled out kinds, so other places offered never include what the visitor refused.
    const held = typeof getAvoidRef.current === "function" ? getAvoidRef.current() : null;
    if (held?.refused?.length) context.avoid = held.refused;
    if (held?.allergies?.length) context.avoidAllergies = held.allergies;
    last.current = { kind: "turn" };
    setBusyBoth(true); setCardError("");
    const r = await conciergeTurn({ messages, context, state: srv.current });
    if (!alive.current) return;
    setBusyBoth(false);
    if (r && r.status === 401) { push({ text: "Sign in and I'll take it from here.", card: { type: "signin" } }); return; }
    if (!r || !r.ok || typeof r.say !== "string") {
      push({ text: (r && r.message) || "I could not reach the concierge just now. Please try again.", card: { type: "retry" } });
      return;
    }
    adopt(r.state);
    convo.current.push({ role: "assistant", content: r.say.slice(0, 500) });
    if (!guest.current && r.profile && typeof r.profile.display === "string") setWho(r.profile.display);
    if (r.profile) setSms(r.profile.smsReady === true && typeof r.profile.phoneTail === "string" && /^\d{2}$/.test(r.profile.phoneTail) ? { tail: r.profile.phoneTail } : null);
    const card = r.card && typeof r.card === "object" && r.card.type ? r.card : null;
    track("reserve_concierge_turn", { place_id: pid.current || null, card: card ? card.type : "none" });
    push({ text: r.say, card });
  }, [push]);

  const send = useCallback((raw) => {
    const text = String(raw || "").trim().slice(0, 500);
    if (!text || busyRef.current) return;
    convo.current.push({ role: "user", content: text });
    if (!thread) push({ role: "user", text }); // in a thread the chat already shows the visitor's bubble
    runTurn();
  }, [push, runTurn, thread]);

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    if (initialMessage && String(initialMessage).trim()) send(initialMessage);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // The only thing that creates a table: a tap, with one idempotency key per slot, reused on retry.
  const book = useCallback(async (a) => {
    if (busyRef.current) return;
    const placeId = srv.current.placeId || pid.current;
    const bookingGuest = guest.current?.placeId === placeId ? guest.current : null;
    const sig = [placeId, a.date, a.time, a.partySize].join("|");
    const key = keys.current[sig] || (keys.current[sig] = newIdempotencyKey());
    last.current = { kind: "book", a };
    setBusyBoth(true); setCardError("");
    const req = { placeId, date: a.date, time: a.time, partySize: a.partySize, idempotencyKey: key };
    if (bookingGuest?.guestName) req.guestName = bookingGuest.guestName;
    if (bookingGuest?.phone) {
      req.phone = bookingGuest.phone;
      req.phoneConsent = true;
    }
    if (a.textMe === true) req.smsConsent = true; // the guest ticked "Text me this confirmation" on this card
    const r = await bookTable(req);
    if (!alive.current) return;
    setBusyBoth(false);
    const b = r && r.booking;
    if (r?.ok && bookingGuest && (b?.status === "confirmed" || b?.status === "requested")) {
      guest.current = null;
      setWho("");
    }
    if (r && r.ok && b && b.status === "confirmed") {
      delete keys.current[sig];
      track("reserve_booked", { place_id: placeId, party_size: a.partySize, via: "concierge" });
      push({ card: { type: "booked", booking: Object.assign({ date: a.date, time: a.time, partySize: a.partySize, placeId }, b) } });
      return;
    }
    if (r && r.ok && b && b.status === "requested") {
      delete keys.current[sig];
      track("reserve_requested", { place_id: placeId, party_size: a.partySize, via: "concierge" });
      push({ card: { type: "requested", booking: Object.assign({ date: a.date, time: a.time, partySize: a.partySize, placeId }, b) } });
      return;
    }
    if (r && r.status === 401) { push({ text: "Sign in to book.", card: { type: "signin" } }); return; }
    if (r && r.status === 409 && r.error === "SLOT_FULL") {
      const alts = (Array.isArray(r.alternatives) ? r.alternatives : []).filter((t) => typeof t === "string").slice(0, 4);
      if (alts.length) push({ text: timeLabel(a.time) + " just filled up. These are open.", card: { type: "times", date: a.date, partySize: a.partySize, options: alts.map((t) => ({ time: t, label: timeLabel(t) })) } });
      else push({ text: timeLabel(a.time) + " just filled up, and nothing else is open that day. Want to try another day?" });
      return;
    }
    if (r && NAME_NEEDED.includes(r.error)) { push({ text: "What name should I put it under?", card: { type: "profile" } }); return; }
    if (r && (r.error === "CLOSED" || r.error === "TOO_SOON" || r.error === "OUT_OF_WINDOW")) { push({ text: r.message || "That time will not work. Want to try another?" }); return; }
    // Not confirmed (network or server): keep the key so a retry can never book twice.
    push({ text: (r && r.message) || "We could not confirm that. Please try again.", card: { type: "retry" } });
  }, [push]);

  // Phone requests dial only from this tap. The outcome replaces the calling card in the same thread.
  const confirmPhone = useCallback(async (a) => {
    if (busyRef.current) return;
    const placeId = srv.current.placeId || pid.current;
    const bookingGuest = guest.current?.placeId === placeId ? guest.current : null;
    const sig = ["phone", placeId, a.date, a.time, a.partySize].join("|");
    const key = keys.current[sig] || (keys.current[sig] = newIdempotencyKey());
    last.current = { kind: "phone", a };
    setBusyBoth(true); setCardError("");
    const req = { placeId, date: a.date, time: a.time, partySize: a.partySize, idempotencyKey: key };
    if (bookingGuest?.guestName) req.guestName = bookingGuest.guestName;
    const r = await confirmPhoneRequest(req);
    if (!alive.current) return;
    setBusyBoth(false);
    const phone = r && r.phone;
    if (r && r.ok && phone && phone.id) {
      if (bookingGuest) {
        guest.current = null;
        setWho("");
      }
      if (phone.outcome) delete keys.current[sig];
      push({ card: { type: "phone_outcome", phone }, phonePoll: phone.id });
      if (!phone.outcome) {
        let n = 0;
        if (phonePoll.current) clearInterval(phonePoll.current);
        phonePoll.current = setInterval(async () => {
          n += 1;
          const next = await getPhoneRequest(phone.id);
          if (!alive.current) return;
          const got = next && next.ok && next.phone;
          if (got && (next.phone.outcome || n >= 40)) {
            clearInterval(phonePoll.current);
            phonePoll.current = null;
            if (next.phone.outcome) delete keys.current[sig];
            setItems((cur) => cur.map((it) => it.phonePoll === phone.id ? Object.assign({}, it, { card: { type: "phone_outcome", phone: next.phone } }) : it));
          }
        }, 3000);
      }
      return;
    }
    if (r && r.status === 401) { push({ text: "Sign in to ask the restaurant.", card: { type: "signin" } }); return; }
    push({ text: (r && r.message) || "We could not start that call. Please try again.", card: { type: "retry" } });
  }, [push]);

  const retry = () => { const l = last.current; if (l.kind === "book") book(l.a); else if (l.kind === "phone") confirmPhone(l.a); else runTurn(); };
  const afterSignIn = () => retry();

  const submitProfile = async (v) => {
    if (busyRef.current) return;
    if (v.first.length < 1 || v.first.length > RESERVE_LIMITS.nameMax || v.last.length > RESERVE_LIMITS.nameMax) { setCardError("Add a first name for the table, up to 40 letters."); return; }
    let phone = null;
    if (v.phone) { phone = cleanPhoneInput(v.phone); if (!phone) { setCardError("Add a phone number with 10 digits, or leave it empty."); return; } }
    setCardError("");
    const display = v.first + (v.last ? " " + v.last.slice(0, 1).toUpperCase() + "." : "");
    if (v.save) {
      setBusyBoth(true);
      const r = await saveProfile(profileBody(null, { firstName: v.first, lastName: v.last || undefined, mobilePhone: phone || undefined, consent: true }));
      if (!alive.current) return;
      setBusyBoth(false);
      if (r.status === 401) { push({ text: "Sign in to save that.", card: { type: "signin" } }); return; }
      if (!r.ok) { setCardError(r.message || "We could not save that. Please try again."); return; }
      guest.current = null;
    } else guest.current = { placeId: srv.current.placeId || pid.current, guestName: (v.first + " " + v.last).trim(), phone };
    setWho(display);
    retry();
  };

  const startAgent = useCallback(async (card, textMe) => {
    if (busyRef.current || !card) return;
    const sig = ["agent", card.placeId, card.date, card.time, card.partySize].join("|");
    const key = keys.current[sig] || (keys.current[sig] = newIdempotencyKey());
    setBusyBoth(true);
    const r = await startBookingAgent({ placeId: card.placeId, date: card.date, time: card.time, partySize: card.partySize, idempotencyKey: key, consentVersion: card.consentVersion, smsConsent: textMe === true });
    if (!alive.current) return;
    setBusyBoth(false);
    if (r && r.ok && r.run && r.run.id) {
      push({ card: { type: "agent_progress", runId: r.run.id, run: r.run, handoff: card.handoff } });
      return;
    }
    if (r?.status === 401 || r?.error === "PROFILE_INCOMPLETE") {
      push({ text: r.message, card: { ...card, setup: r.status === 401 ? "signin" : "profile" } });
      return;
    }
    if (!r || r.status === 0 || r.error === "BAD_RESPONSE" || r.status >= 500) {
      push({ text: "We couldn't check whether booking help started. Try again to check the same request.", card: { type: "agent_retry", offer: card, textMe } });
      return;
    }
    push({ text: r.message || "We could not start booking help. You can still open OpenTable yourself.", card: card.handoff });
  }, [push]);

  const choose = (r) => {
    pid.current = r.placeId;
    srv.current = Object.assign({}, srv.current, { placeId: r.placeId, restaurantName: r.name });
    place.current = { id: r.placeId, name: r.name, address: r.address };
    push({ role: "user", text: r.name });
    runTurn();
  };
  // keepTime: a cuisine browse ("Italian in Sarasota at 7") keeps the asked time; a "no tables then" list does not.
  const pickAlt = (p, keepTime = false) => {
    pid.current = p.placeId;
    srv.current = Object.assign({}, srv.current, { placeId: p.placeId, restaurantName: p.name, lane: undefined, time: keepTime ? srv.current.time || null : null });
    place.current = { id: p.placeId, name: p.name };
    push({ role: "user", text: p.name });
    runTurn();
  };

  // A pick tapped in the chat (or offered by the chat): the same path as a tapped alternative.
  const choosePick = (p, prefill) => {
    if (!p || !p.placeId || busyRef.current) return;
    const content = [p.name, prefill?.datePhrase].filter(Boolean).join(" ");
    convo.current.push({ role: "user", content });
    pid.current = p.placeId;
    const details = prefill
      ? { date: prefill.date || null, time: prefill.time || null, partySize: prefill.partySize || null }
      : { time: srv.current.time || null };
    srv.current = { ...srv.current, ...details, placeId: p.placeId, restaurantName: p.name, lane: undefined };
    place.current = { id: p.placeId, name: p.name };
    if (!thread) push({ role: "user", text: p.name });
    runTurn();
  };
  if (controlRef) controlRef.current = { send, choose: choosePick, busy: () => busyRef.current, resume: () => { clearPendingReserve(); retry(); } };

  const renderCard = (it, i) => {
    const c = it.card;
    if (!c) return null;
    const isLast = i === items.length - 1;
    if (!isLast && !KEEP.includes(c.type)) return null;
    const pl = place.current;
    switch (c.type) {
      case "times": return <TimesCard card={c} busy={busy} onPick={(t) => { if (!busyRef.current) push({ card: { type: "confirm", date: c.date, time: t, partySize: c.partySize, back: c } }); }} />;
      case "confirm": return <ConfirmCard card={c} name={srv.current.restaurantName || (pl && pl.name)} who={who} busy={busy} sms={sms} onConfirm={(textMe) => book({ date: c.date, time: c.time, partySize: c.partySize, textMe })} onBack={() => { if (!busyRef.current && c.back) push({ card: c.back }); }} />;
      case "request": return <RequestCard card={c} name={srv.current.restaurantName || (pl && pl.name)} busy={busy} sms={sms} onSend={(textMe) => book({ date: c.date, time: c.time, partySize: c.partySize, textMe })} />;
      case "phone_request": return <PhoneRequestCard card={c} name={srv.current.restaurantName || (pl && pl.name)} busy={busy} onConfirm={() => confirmPhone({ date: c.date, time: c.time, partySize: c.partySize })} />;
      case "phone_outcome": return <PhoneOutcomeCard card={c} />;
      case "handoff": return <HandoffCard card={c} state={srv.current} place={pl} />;
      case "agent_offer": return <AgentOfferCard card={c} state={srv.current} place={pl} busy={busy} sms={sms} onStart={(textMe) => startAgent(c, textMe)} onRefresh={runTurn} />;
      case "agent_retry": return <button type="button" style={quietBtn} disabled={busy} onClick={() => startAgent(c.offer, c.textMe)}>Check booking request</button>;
      case "agent_progress": return <AgentProgressCard card={c} />;
      case "live_browser": return <LiveBrowserCard card={c} />;
      case "profile": return <ProfileCard busy={busy} error={cardError} onSubmit={submitProfile} />;
      case "signin": return <SigninCard onSignedIn={() => { clearPendingReserve(); afterSignIn(); }} place={pl} />;
      case "choose": return <ChooseCard card={c} busy={busy} onChoose={choose} />;
      case "dates": return <DatesCard card={c} busy={busy} onPick={(o) => { if (!busyRef.current) { push({ role: "user", text: o.label }); convo.current.push({ role: "user", content: o.label }); runTurn(); } }} />;
      case "directions":
      case "tickets": return <RouteCard card={c} />;
      case "alternatives": return (
        <div data-reserve-card="alternatives">
          {c.contact && c.contact.url ? <a data-reserve-contact="1" href={c.contact.url} style={{ ...linkBtn, margin: "0 0 10px" }}>{c.contact.label}</a> : null}
          {Array.isArray(c.picks) && c.picks.length ? <ReservePicks picks={c.picks} title={typeof c.title === "string" && c.title ? c.title : "Similar places nearby"} exclude={pid.current} onPick={(p) => pickAlt(p, c.keepTime === true)} /> : null}
        </div>
      );
      case "booked": return <BookedCard card={c} place={pl} />;
      case "requested": return <RequestedCard card={c} place={pl} />;
      case "retry": return <div style={{ margin: "0 0 10px" }}><button type="button" style={quietBtn} disabled={busy} onClick={retry}>Try again</button></div>;
      default: return null;
    }
  };

  useEffect(() => { if (thread && onSnapshot) onSnapshot({ items, busy, who, renderCard }); });
  if (thread) return null;

  return (
    <div data-reserve-concierge="1" style={embedded ? { margin: "8px 0 0" } : undefined}>
      {who ? (
        <div data-reserve-as="1" style={{ fontSize: 13, color: C.light, margin: "0 0 6px" }}>
          Booking as {who} {"·"} <button type="button" onClick={() => safe(() => import("./ReserveProfile.js").then((m) => m.showReserveProfile()))} style={{ background: "none", border: "none", padding: "12px 4px", minHeight: 44, color: C.accent, fontWeight: 800, fontSize: 13, cursor: "pointer", fontFamily: "inherit" }}>Change</button>
        </div>
      ) : null}
      <div ref={logRef} role="log" aria-live="polite" aria-label="Reservation chat" style={{ maxHeight: embedded ? "46dvh" : "52dvh", overflowY: "auto", padding: "2px 0 4px" }}>
        {items.map((it, i) => (
          <div key={it.id}>
            {it.text ? <Bubble role={it.role}>{it.text}</Bubble> : null}
            {renderCard(it, i)}
          </div>
        ))}
        {busy ? <Bubble role="assistant">{"…"}</Bubble> : null}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); const t = input; setInput(""); send(t); }} style={{ display: "flex", gap: 8, marginTop: 8 }}>
        <label htmlFor="wf-reserve-msg" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>Your message</label>
        <input id="wf-reserve-msg" value={input} onChange={(e) => setInput(e.target.value)} onFocus={keepVisible} maxLength={500} autoComplete="off" placeholder="Example: 4 people Saturday at 7" style={{ ...field, flex: 1, minWidth: 0 }} />
        <button type="submit" disabled={busy || !input.trim()} style={{ ...mainBtn, width: "auto", padding: "0 16px", opacity: busy || !input.trim() ? 0.6 : 1 }}>Send</button>
      </form>
      {embedded && onClose ? <button type="button" onClick={onClose} style={{ ...quietBtn, marginTop: 8, border: "none", color: C.muted }}>Close</button> : null}
    </div>
  );
}
