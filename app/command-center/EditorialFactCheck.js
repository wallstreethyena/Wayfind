"use client";
// app/command-center/EditorialFactCheck.js — the Editorial Index fact-check
// queue in the owner-only Command Center (owner spec Dec 10 2026: flag every
// record with no last_verified date as "needs fact-check" in the CMS).
// Read only. The server re-checks the owner on every request.
import { useCallback, useEffect, useMemo, useState } from "react";
import { C, RADII } from "../components/kit";

const box = { background: C.panel, border: `1px solid ${C.border}`, borderRadius: RADII.card, padding: 14, minWidth: 0, overflowWrap: "anywhere" };
const pill = (tone) => ({ display: "inline-block", padding: "2px 8px", borderRadius: 999, fontSize: 11, fontWeight: 800, background: tone === "good" ? "rgba(34,197,94,.15)" : tone === "warn" ? "rgba(249,115,22,.15)" : "rgba(148,163,184,.15)", color: tone === "good" ? "#86efac" : tone === "warn" ? "#fdba74" : "#cbd5e1" });

function state(r) {
  if (r.card) return { label: "On site, photo card", tone: "good" };
  if (r.listing) return { label: "On site, listing only", tone: "good" };
  return { label: "Held", tone: "warn" };
}

export default function EditorialFactCheck({ auth, authHeaders }) {
  const [data, setData] = useState(null);
  const [err, setErr] = useState(null);
  const [q, setQ] = useState("");
  const [only, setOnly] = useState("live");
  const load = useCallback(async () => {
    if (auth.status !== "ready") return;
    try {
      const r = await fetch("/api/command-center/editorial-index", { headers: authHeaders(auth), cache: "no-store" });
      const body = await r.json();
      if (!r.ok || !body.ok) { setErr(body.reason || `HTTP ${r.status}`); return; }
      setData(body); setErr(null);
    } catch { setErr("unreachable"); }
  }, [auth, authHeaders]);
  useEffect(() => { load(); }, [load]);

  const rows = useMemo(() => {
    if (!data) return [];
    const needle = q.trim().toLowerCase();
    return data.rows.filter((r) => (only === "all" || (only === "live" ? r.listing : !r.listing)) && (!needle || `${r.name} ${r.city}`.toLowerCase().includes(needle)));
  }, [data, q, only]);

  return (
    <section style={{ display: "grid", gap: 12 }} aria-labelledby="ei-fc">
      <h2 id="ei-fc" style={{ margin: 0, fontSize: 20, color: C.light }}>Editorial Index fact checks</h2>
      {err ? <p style={{ color: C.muted }}>Could not load the queue ({err}).</p> : null}
      {data ? (
        <>
          <div style={box}>
            <p style={{ margin: 0, color: C.light }}>
              {data.summary.needsFactCheck} of {data.summary.records} records need a fact check. {data.summary.listed} are on the site ({data.summary.cards} with a photo card).
            </p>
            <p style={{ margin: "6px 0 0", color: C.muted, fontSize: 13 }}>Pages live: {data.summary.pages.join(", ") || "none"}</p>
          </div>
          <div style={box}>
            <strong style={{ color: C.light }}>Nightly re-check alerts</strong>
            {!data.alerts.ok ? <p style={{ color: C.muted, margin: "6px 0 0" }}>Alerts unavailable ({data.alerts.reason}).</p> : data.alerts.rows.length === 0 ? <p style={{ color: C.muted, margin: "6px 0 0" }}>No changes spotted.</p> : (
              <ul style={{ margin: "8px 0 0", paddingLeft: 18, color: C.light }}>
                {data.alerts.rows.map((a) => <li key={a.url}><strong>{a.venue_id}</strong>: {a.alert} <a href={a.url} target="_blank" rel="noopener nofollow" style={{ color: C.accent }}>Open page</a></li>)}
              </ul>
            )}
          </div>
          <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
            <input aria-label="Search venues" placeholder="Search venues" value={q} onChange={(e) => setQ(e.target.value)} style={{ minHeight: 44, flex: "1 1 200px", background: C.panel, color: C.light, border: `1px solid ${C.border}`, borderRadius: 10, padding: "0 10px" }} />
            <select aria-label="Show" value={only} onChange={(e) => setOnly(e.target.value)} style={{ minHeight: 44, background: C.panel, color: C.light, border: `1px solid ${C.border}`, borderRadius: 10 }}>
              <option value="live">On the site</option>
              <option value="held">Held</option>
              <option value="all">All</option>
            </select>
          </div>
          <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
            {rows.slice(0, 200).map((r) => {
              const st = state(r);
              return (
                <li key={r.id} style={box}>
                  <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
                    <strong style={{ color: C.light }}>{r.name}</strong>
                    <span style={{ color: C.muted, fontSize: 13 }}>{r.city}</span>
                    {r.needsFactCheck ? <span style={pill("warn")}>Needs fact-check</span> : null}
                    <span style={pill(st.tone)}>{st.label}</span>
                  </div>
                  {r.blockers.length ? <p style={{ margin: "6px 0 0", color: C.muted, fontSize: 13 }}>Not a photo card yet: {r.blockers.join(", ")}.</p> : null}
                  {r.holds.length ? <p style={{ margin: "4px 0 0", color: C.muted, fontSize: 13 }}>Hidden until checked: {r.holds.join(", ")}.</p> : null}
                  {r.flags.length ? <ul style={{ margin: "6px 0 0", paddingLeft: 18, color: C.muted, fontSize: 13 }}>{r.flags.map((f) => <li key={f}>{f}</li>)}</ul> : null}
                  {r.evidenceUrl ? <p style={{ margin: "6px 0 0", fontSize: 13 }}><a href={r.evidenceUrl} target="_blank" rel="noopener nofollow" style={{ color: C.accent }}>Source checked</a>{r.checkedBy ? ` (${r.checkedBy})` : ""}</p> : null}
                </li>
              );
            })}
          </ul>
          {rows.length > 200 ? <p style={{ color: C.muted }}>Showing 200 of {rows.length}. Search to narrow.</p> : null}
        </>
      ) : null}
    </section>
  );
}
