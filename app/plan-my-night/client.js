"use client";

import { useEffect, useRef, useState } from "react";
import { PLAN_MY_NIGHT_FLAG, PLAN_NIGHT_COPY } from "../../lib/planMyNightFlag.js";
import { styleHtml } from "../../lib/styleHtml.js";
import { track } from "../../lib/track.js";

const COPY = PLAN_NIGHT_COPY;
const ROLE = { dinner: COPY.dinner, show: COPY.show, late: COPY.late };

function messageFor(reason) {
  if (reason === "unknown_city") return COPY.unknownCity;
  if (reason === "bad_time") return COPY.badTime;
  if (reason === "bad_date") return COPY.badDate;
  if (reason === "unavailable") return COPY.unavailable;
  return COPY.empty;
}

export default function Client({ city = "", start = "" }) {
  const [cityValue, setCityValue] = useState(city);
  const [startValue, setStartValue] = useState(start || "19:00");
  const [plan, setPlan] = useState(null);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const seen = useRef("");
  const skip = useRef({ dinner: [], show: [], late: [] });

  async function load(nextCity, nextStart, swapping) {
    const name = String(nextCity || "").trim();
    if (!name) return;
    setBusy(true);
    if (!swapping) setNote("");
    const q = new URLSearchParams();
    q.set("city", name);
    if (nextStart) q.set("start", nextStart);
    try {
      if (typeof window !== "undefined" && new URLSearchParams(window.location.search).get(PLAN_MY_NIGHT_FLAG) === "1") {
        q.set(PLAN_MY_NIGHT_FLAG, "1");
      }
    } catch (e) {}
    for (const role of ["dinner", "show", "late"]) {
      if (skip.current[role].length) q.set(role === "dinner" ? "skipDinner" : role === "show" ? "skipShow" : "skipLate", skip.current[role].join(","));
    }
    let data = null;
    try {
      const res = await fetch("/api/plan-my-night?" + q.toString(), { headers: { accept: "application/json" } });
      data = await res.json();
      if (res.status === 404) data = { ok: false, reason: "off" };
    } catch (e) {
      data = { ok: false, reason: "unavailable" };
    }
    setBusy(false);
    if (!data || data.ok !== true || !Array.isArray(data.stops) || data.stops.length !== 3) {
      if (swapping && plan) {
        setNote(COPY.swapEmpty);
        return;
      }
      setPlan(null);
      setNote(data && data.reason === "off" ? "" : messageFor(data && data.reason));
      return;
    }
    setPlan(data);
    setNote("");
    const key = data.stops.map((stop) => stop.id).join("|");
    if (seen.current !== key) {
      seen.current = key;
      try { track("plan_night_view", { city: data.city || name }); } catch (e) {}
    }
  }

  useEffect(() => {
    if (city) load(city, start || "19:00", false);
    // The first paint uses the URL. Later edits go through the form.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function onSubmit(event) {
    event.preventDefault();
    skip.current = { dinner: [], show: [], late: [] };
    seen.current = "";
    load(cityValue, startValue, false);
  }

  function onSwap(stop) {
    if (!stop || !stop.role || busy) return;
    try { track("plan_night_swap", { role: stop.role }); } catch (e) {}
    const list = skip.current[stop.role] || [];
    if (!list.includes(stop.id)) list.push(stop.id);
    skip.current[stop.role] = list;
    load(cityValue, startValue, true);
  }

  return (
    <main className="plan-night wf-xmas-canvas" style={{ background: "#0D1117", minHeight: "70vh" }}>
      <style dangerouslySetInnerHTML={styleHtml(`}
        .plan-night { box-sizing: border-box; max-width: 28rem; margin: 0 auto; padding: 20px 16px 72px; color: #E6EDF3; font-family: var(--wf-sans, system-ui, sans-serif); }
        .plan-night * { box-sizing: border-box; }
        .plan-night h1 { font-size: 1.75rem; line-height: 1.15; margin: 4px 0 8px; color: #F8FAFC; }
        .plan-night p { margin: 0 0 12px; line-height: 1.45; }
        .plan-night label { display: block; font-weight: 700; margin: 0 0 6px; }
        .plan-night input { width: 100%; min-height: 44px; font-size: 16px; padding: 8px 12px; border-radius: 10px; border: 1px solid #334155; background: #111827; color: #F8FAFC; }
        .plan-night button, .plan-night a.plan-night-btn { display: flex; align-items: center; justify-content: center; width: 100%; min-height: 44px; font-size: 16px; font-weight: 800; border-radius: 12px; text-decoration: none; }
        .plan-night button:focus, .plan-night a:focus, .plan-night input:focus { outline: 2px solid #F97316; outline-offset: 2px; }
        .plan-night article { border: 1px solid #1F2937; border-radius: 16px; padding: 14px; margin: 0 0 12px; background: #111827; }
        .plan-night .role { color: #FDBA74; font-size: 12px; font-weight: 800; letter-spacing: .08em; text-transform: uppercase; margin: 0 0 4px; }
        .plan-night h2 { font-size: 1.25rem; line-height: 1.25; margin: 0 0 6px; color: #F8FAFC; overflow-wrap: anywhere; }
        .plan-night .gap { color: #CBD5E1; font-size: 14px; }
      `)} />
      <h1>{COPY.title}</h1>
      <p style={{ color: "#CBD5E1" }}>{COPY.lede}</p>
      <form onSubmit={onSubmit}>
        <div style={{ marginBottom: 12 }}>
          <label htmlFor="plan-night-city">{COPY.cityLabel}</label>
          <input id="plan-night-city" name="city" value={cityValue} autoComplete="address-level2" required onChange={(e) => setCityValue(e.target.value)} />
        </div>
        <div style={{ marginBottom: 8 }}>
          <label htmlFor="plan-night-start">{COPY.timeLabel}</label>
          <input id="plan-night-start" name="start" type="time" value={startValue} onChange={(e) => setStartValue(e.target.value)} />
        </div>
        <p className="gap">{COPY.hint}</p>
        <button type="submit" disabled={busy} style={{ background: "#F97316", color: "#1C1917", border: 0 }}>
          {busy ? COPY.loading : COPY.submit}
        </button>
      </form>
      <div aria-live="polite" style={{ marginTop: 16 }}>
        {note ? <p>{note}</p> : null}
        {plan && Array.isArray(plan.stops) ? (
          <ol style={{ listStyle: "none", padding: 0, margin: 0 }}>
            {plan.stops.map((stop, index) => (
              <li key={stop.role + ":" + stop.id}>
                <article aria-busy={busy ? "true" : "false"}>
                  <p className="role">{ROLE[stop.role] || COPY.show}</p>
                  <h2>{stop.name}</h2>
                  <p>{stop.when}</p>
                  {stop.href ? <p><a href={stop.href}>{COPY.details}</a></p> : null}
                  {stop.directions ? <p><a href={stop.directions} rel="noopener noreferrer">{COPY.directions}</a></p> : null}
                  {stop.cta && typeof stop.cta.href === "string" && stop.cta.href.startsWith("/api/") ? (
                    <p>
                      <a className="plan-night-btn" href={stop.cta.href} style={{ background: "#F97316", color: "#1C1917" }} onClick={() => { try { track("plan_night_stop_cta_click", { partner: stop.cta.partner }); } catch (e) {} }}>
                        {stop.cta.label}
                      </a>
                    </p>
                  ) : null}
                  <button type="button" onClick={() => onSwap(stop)} disabled={busy} style={{ background: "transparent", color: "#F8FAFC", border: "1px solid #475569" }} aria-label={COPY.swap + " " + (ROLE[stop.role] || "")}>
                    {COPY.swap}
                  </button>
                </article>
                {plan.gaps && plan.gaps[index] && Number.isFinite(plan.gaps[index].minutes) ? (
                  <p className="gap">{plan.gaps[index].minutes} {COPY.gap}</p>
                ) : null}
              </li>
            ))}
          </ol>
        ) : null}
      </div>
    </main>
  );
}
