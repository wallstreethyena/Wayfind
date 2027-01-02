"use client";

import { useEffect, useRef, useState } from "react";
import { track } from "../../lib/track";
import { styleHtml } from "../../lib/styleHtml.js";
import { siteTodayStr } from "../../lib/siteTime.js";
import { siteHourFloat } from "../../lib/nowContext.js";
import { readOneMoveEnabled, readOneMoveSample } from "../../lib/oneMoveFlags.js";
import { mintRecId, readOutcomeLoopEnabled, withRec } from "../../lib/outcomeLoopFlags.js";
import CommerceClickBeacon from "./CommerceClickBeacon";
import SavedPhotoCredit from "./SavedPhotoCredit.js";
import SafeImg from "./SafeImg";
import {
  ONE_MOVE_COPY as COPY,
  ONE_MOVE_CITIES,
  intentFromVibe,
  searchSpec,
  partnerIntent,
  buildPool,
  choosePick,
  nextAfterReject,
  whyLine,
  cleanWhy,
  milesLabel,
  kindLabel,
  ctaForPick,
  detailHref,
  listHref,
  previewOrdered,
} from "../../lib/oneMove.js";
import { readStoredCenter, fetchIpCenter } from "../../lib/intentLocationFallback.js";
import { linkPointFromSearch, resolveVisitorLocationAsync, visitorAreaLabel } from "../../lib/visitorLocation.js";
import VisitorAreaNotice from "./VisitorAreaNotice.js";

const ENERGIES = ["chill", "balanced", "lively"];
const DISTANCES = ["close", "middle", "drive"];
const COMPANIES = ["solo", "date", "friends", "family"];
const WHENS = ["now", "tonight", "weekend"];
const BUDGETS = [
  ["free", COPY.free],
  ["1", COPY.dollar1],
  ["2", COPY.dollar2],
  ["3", COPY.dollar3],
];
const REASONS = [
  ["too_far", COPY.tooFar],
  ["not_vibe", COPY.notVibe],
  ["pricey", COPY.pricey],
  ["been", COPY.been],
];

const CSS = `
.wf-om-shell{position:fixed;inset:0;z-index:960;display:flex;align-items:flex-end;justify-content:center;background:rgba(0,0,0,.72)}
.wf-om-panel{width:100%;max-height:92vh;overflow:auto;background:#040810;color:#F1F5F9;border-radius:20px 20px 0 0;padding:18px 16px calc(18px + env(safe-area-inset-bottom))}
.wf-om-page{min-height:100vh;background:#040810;color:#F1F5F9;padding:24px 16px 48px}
.wf-om-page .wf-om-panel{max-width:560px;margin:0 auto;max-height:none;border:1px solid #2D3748;border-radius:20px}
.wf-om-pad{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
.wf-om-row{display:flex;flex-wrap:wrap;gap:8px}
@media (min-width:900px){
  .wf-om-shell{align-items:center;padding:24px}
  .wf-om-shell .wf-om-panel{max-width:560px;max-height:86vh;border:1px solid #2D3748;border-radius:20px}
}
@media (prefers-reduced-motion: reduce){
  .wf-om-panel{scroll-behavior:auto}
}
`;

function emit(name, props) {
  try { track(name, props || {}); } catch (e) {}
}

function cityLabel(value) {
  const name = String(value || "").split(",")[0].trim();
  if (!name || /^this map area$/i.test(name)) return "";
  return name;
}

function Chip({ pressed, onClick, children }) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      onClick={onClick}
      style={{
        minHeight: 40,
        padding: "8px 12px",
        borderRadius: 999,
        border: "1px solid " + (pressed ? "#F97316" : "#2D3748"),
        background: pressed ? "#F97316" : "transparent",
        color: pressed ? "#111824" : "#F1F5F9",
        fontWeight: 750,
        fontSize: 14,
        cursor: "pointer",
      }}
    >{children}</button>
  );
}

function movePad(energy, distance, key) {
  let x = ENERGIES.indexOf(energy);
  let y = DISTANCES.indexOf(distance);
  if (key === "ArrowRight") x = Math.min(2, x + 1);
  else if (key === "ArrowLeft") x = Math.max(0, x - 1);
  else if (key === "ArrowDown") y = Math.min(2, y + 1);
  else if (key === "ArrowUp") y = Math.max(0, y - 1);
  else return null;
  return { energy: ENERGIES[x], distance: DISTANCES[y] };
}

export default function OneMoveSheet({
  mode = "page",
  entry = "route",
  center: centerProp = null,
  city: cityProp = "",
  clear = false,
  onClose = null,
  onClassic = null,
}) {
  const page = mode !== "sheet";
  const [enabled, setEnabled] = useState(mode === "sheet" ? true : null);
  const [sample, setSample] = useState(false);
  const [energy, setEnergy] = useState("balanced");
  const [distance, setDistance] = useState("middle");
  const [company, setCompany] = useState("solo");
  const [when, setWhen] = useState("tonight");
  const [budget, setBudget] = useState("2");
  const [text, setText] = useState("");
  const [center, setCenter] = useState(centerProp);
  const [cityName, setCityName] = useState(cityLabel(cityProp));
  const [phase, setPhase] = useState("form");
  const [ordered, setOrdered] = useState([]);
  const [rejected, setRejected] = useState([]);
  const [pick, setPick] = useState(null);
  const [vibe, setVibe] = useState(null);
  const [reason, setReason] = useState("");
  const [cta, setCta] = useState(undefined);
  const [apiWhy, setApiWhy] = useState("");
  const [areaSource, setAreaSource] = useState("");
  const placesRef = useRef([]);
  const areaPick = useRef(false);
  const opened = useRef(false);
  const shown = useRef("");
  const sampleBoot = useRef(false);
  const recRef = useRef("");
  const [recStamp, setRecStamp] = useState("");

  useEffect(() => {
    if (areaPick.current) return undefined;
    if (centerProp && centerProp.lat != null && centerProp.lng != null) {
      setCenter({ lat: Number(centerProp.lat), lng: Number(centerProp.lng) });
      setAreaSource("provided");
      return undefined;
    }
    let cancelled = false;
    (async () => {
      const link = typeof window !== "undefined" ? linkPointFromSearch(window.location.search) : null;
      const stored = link ? null : readStoredCenter();
      const point = await resolveVisitorLocationAsync({ link, stored });
      if (cancelled || areaPick.current) return;
      setCenter({ lat: point.lat, lng: point.lng });
      setCityName(point.source === "default" ? "Tampa Bay" : (visitorAreaLabel(point) || "Tampa Bay"));
      setAreaSource(point.source);
    })();
    return () => { cancelled = true; };
  }, [centerProp]);
  useEffect(() => {
    const label = cityLabel(cityProp);
    if (label) setCityName(label);
  }, [cityProp]);

  useEffect(() => {
    setSample(readOneMoveSample({
      search: window.location.search,
      hostname: window.location.hostname,
    }));
    if (mode === "sheet") {
      setEnabled(true);
      return undefined;
    }
    setEnabled(readOneMoveEnabled({
      posthog: window.posthog,
      search: window.location.search,
      hostname: window.location.hostname,
    }));
    return undefined;
  }, [mode]);

  useEffect(() => {
    if (!enabled || opened.current) return undefined;
    opened.current = true;
    emit("one_move_open", { entry });
    return undefined;
  }, [enabled, entry]);

  useEffect(() => {
    if (!enabled || !sample || sampleBoot.current) return undefined;
    sampleBoot.current = true;
    const next = intentFromVibe({ energy: "balanced", distance: "middle", company: "date", when: "weekend", budget: "3" });
    setEnergy("balanced");
    setDistance("middle");
    setCompany("date");
    setWhen("weekend");
    setBudget("3");
    setVibe(next);
    load(next);
    return undefined;
  }, [enabled, sample]);

  useEffect(() => {
    if (!pick) {
      setCta(undefined);
      setApiWhy("");
      return undefined;
    }
    let cancel = false;
    setCta(undefined);
    setApiWhy("");
    if (sample || pick.kind !== "place") {
      setCta(ctaForPick(pick));
    } else {
      (async () => {
        let product = null;
        try {
          const response = await fetch("/api/place-products", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: JSON.stringify({ ids: [pick.sourceId] }),
          });
          const body = response.ok ? await response.json() : null;
          product = body && body.products ? body.products[pick.sourceId] : null;
        } catch (e) {
          product = null;
        }
        if (!cancel) setCta(ctaForPick({ ...pick, product: product || null }));
      })();
    }
    if (!sample && pick.kind === "place" && placesRef.current.length >= 3 && vibe) {
      const ctrl = new AbortController();
      const timer = setTimeout(() => ctrl.abort(), 2500);
      (async () => {
        try {
          const response = await fetch("/api/moment/picks", {
            method: "POST",
            headers: { "content-type": "application/json" },
            signal: ctrl.signal,
            body: JSON.stringify({
              intent: vibe.intent,
              city: cityName.split(",")[0],
              candidates: placesRef.current.slice(0, 12),
            }),
          });
          const body = response.ok ? await response.json() : null;
          const mine = body && Array.isArray(body.picks) ? body.picks.find((row) => row && row.id === pick.sourceId) : null;
          const line = mine ? cleanWhy(mine.why) : "";
          if (!cancel && line) setApiWhy(line);
        } catch (e) {}
        clearTimeout(timer);
      })();
      return () => { cancel = true; clearTimeout(timer); };
    }
    return () => { cancel = true; };
  }, [pick, sample, vibe, cityName]);

  useEffect(() => {
    if (!pick || cta === undefined) return undefined;
    const key = pick.id + ":" + (cta ? "1" : "0");
    if (shown.current === key) return undefined;
    shown.current = key;
    const rank = ordered.findIndex((item) => item.id === pick.id) + 1;
    let stamp = "";
    try {
      if (readOutcomeLoopEnabled({ posthog: window.posthog, search: window.location.search, hostname: window.location.hostname })) {
        if (!recRef.current) {
          recRef.current = mintRecId();
          setRecStamp(recRef.current);
        }
        stamp = recRef.current;
        const payload = {
          surface: "one_move",
          recId: stamp,
          context: { source: "one_move", intent: vibe && vibe.intent ? vibe.intent : "" },
          items: [{
            item_type: pick.kind,
            item_id: pick.sourceId,
            rank: rank >= 1 ? rank : 1,
            cta_partner: cta && cta.partner ? cta.partner : null,
          }],
        };
        import("../../lib/outcomeLoopClient.js").then((m) => { try { m.sendImpressions(payload, { enabled: true }); } catch (e) {} }).catch(() => {});
      }
    } catch (e) {}
    emit("one_move_shown", withRec({
      kind: pick.kind,
      id: pick.sourceId,
      intent: vibe ? vibe.intent : "",
      has_cta: !!cta,
      cta_partner: cta ? cta.partner : "",
      rank,
    }, stamp));
    return undefined;
  }, [pick, cta, ordered, vibe]);

  async function load(nextVibe) {
    recRef.current = "";
    setRecStamp("");
    setPhase("loading");
    setRejected([]);
    setReason("");
    setPick(null);
    const today = siteTodayStr();
    if (sample) {
      const rows = previewOrdered(today);
      placesRef.current = [];
      setOrdered(rows);
      setPick(choosePick(rows, []));
      setPhase(rows.length ? "ready" : "empty");
      return;
    }
    try {
      const spec = searchSpec(nextVibe.intent);
      const meters = Math.max(1000, Math.round(nextVibe.radiusMi * 1609.34));
      const [places, events, experiences] = await Promise.all([
        center ? fetchPlaces(spec, center, meters) : Promise.resolve([]),
        fetchEvents(),
        cityName ? fetchExperiences(cityName, partnerIntent(nextVibe)) : Promise.resolve([]),
      ]);
      placesRef.current = (places || []).slice(0, 12).map((row) => ({
        id: row.id,
        name: row.name,
        rating: row.rating,
        reviews: row.reviews,
        distMi: row.distMi,
        openNow: row.openNow,
        price: row.price || "",
      })).filter((row) => row.id && row.name);
      const rows = buildPool({ places, events, experiences }, nextVibe, { today, city: cityName });
      setOrdered(rows);
      const first = choosePick(rows, []);
      setPick(first);
      setPhase(first ? "ready" : "empty");
    } catch (e) {
      setPhase("error");
    }
  }

  function submit(event) {
    event.preventDefault();
    if (!sample && !center) return;
    let hour = null;
    try { hour = siteHourFloat(); } catch (e) { hour = null; }
    const next = intentFromVibe({ energy, distance, company, when, budget, text, hour, clear });
    setVibe(next);
    emit("one_move_input", {
      axes: energy + "," + distance,
      with: company,
      when,
      budget,
      has_text: text.trim() ? 1 : 0,
    });
    load(next);
  }

  function goNext() {
    if (!pick) return;
    const rank = ordered.findIndex((item) => item.id === pick.id) + 1;
    emit("one_move_next", withRec({ reason: reason || "skip", rank, kind: pick.kind, id: pick.sourceId }, recRef.current));
    const step = nextAfterReject(ordered, rejected, pick.id);
    setRejected(step.rejectedIds);
    setReason("");
    setPick(step.pick);
    setPhase(step.pick ? "ready" : "empty");
  }

  function useCity(row) {
    areaPick.current = true;
    setAreaSource("picked");
    setCityName(row.name);
    setCenter({ lat: row.lat, lng: row.lng });
  }

  function useLocation() {
    if (typeof navigator === "undefined" || !navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition((pos) => {
      areaPick.current = true;
      setAreaSource("device");
      setCenter({ lat: pos.coords.latitude, lng: pos.coords.longitude });
      setCityName((current) => (current && current !== "Tampa Bay" ? current : ""));
    }, () => {}, { enableHighAccuracy: false, timeout: 8000, maximumAge: 600000 });
  }

  const shellClass = page ? "wf-om-page" : "wf-om-shell";
  const shownWhy = apiWhy || (pick && vibe ? whyLine(pick, vibe) : "");
  const details = detailHref(pick);
  const list = vibe ? listHref(vibe.intent, cityName) : "/nearby";

  let body = null;
  if (enabled === false) {
    body = (
      <div>
        <h1 id="one-move-title" style={{ fontSize: 28, margin: "0 0 8px" }}>{COPY.title}</h1>
        <p style={{ color: "#94A3B8" }}>{COPY.off}</p>
        <a href="/" style={{ color: "#F97316", fontWeight: 750 }}>{COPY.home}</a>
      </div>
    );
  } else if (enabled === null) {
    body = <h1 id="one-move-title" style={{ fontSize: 28, margin: 0 }}>{COPY.title}</h1>;
  } else if (phase === "form") {
    body = (
      <form onSubmit={submit}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12, alignItems: "flex-start" }}>
          <h1 id="one-move-title" style={{ fontSize: 28, margin: "0 0 4px" }}>{COPY.title}</h1>
          {!page && onClose ? <button type="button" onClick={onClose} style={{ background: "transparent", color: "#94A3B8", border: "none", fontWeight: 750, cursor: "pointer" }}>{COPY.closeBtn}</button> : null}
        </div>
        <p style={{ margin: "0 0 16px", color: "#94A3B8" }}>{COPY.dek}</p>
        <div style={{ fontSize: 13, fontWeight: 750, marginBottom: 8 }}>{COPY.mood}</div>
        <div className="wf-om-pad" role="grid" aria-label={COPY.mood}>
          {DISTANCES.map((row) => ENERGIES.map((col) => {
            const pressed = distance === row && energy === col;
            const id = "om-" + row + "-" + col;
            return (
              <button
                key={id}
                id={id}
                type="button"
                role="gridcell"
                aria-pressed={pressed}
                aria-label={COPY[row] + ", " + COPY[col]}
                onClick={() => { setDistance(row); setEnergy(col); }}
                onKeyDown={(event) => {
                  const next = movePad(energy, distance, event.key);
                  if (!next) return;
                  event.preventDefault();
                  setEnergy(next.energy);
                  setDistance(next.distance);
                  const node = document.getElementById("om-" + next.distance + "-" + next.energy);
                  if (node) node.focus();
                }}
                style={{
                  minHeight: 56,
                  borderRadius: 14,
                  border: "1px solid " + (pressed ? "#F97316" : "#2D3748"),
                  background: pressed ? "#F97316" : "#1C2230",
                  color: pressed ? "#111824" : "#F1F5F9",
                  fontWeight: 750,
                  fontSize: 13,
                  cursor: "pointer",
                }}
              >{COPY[row]}<span style={{ display: "block", fontWeight: 650, opacity: 0.8 }}>{COPY[col]}</span></button>
            );
          }))}
        </div>
        <Field label={COPY.with}>
          <div className="wf-om-row" role="radiogroup" aria-label={COPY.with}>
            {COMPANIES.map((id) => <Chip key={id} pressed={company === id} onClick={() => setCompany(id)}>{COPY[id]}</Chip>)}
          </div>
        </Field>
        <Field label={COPY.when}>
          <div className="wf-om-row" role="radiogroup" aria-label={COPY.when}>
            {WHENS.map((id) => <Chip key={id} pressed={when === id} onClick={() => setWhen(id)}>{COPY[id]}</Chip>)}
          </div>
        </Field>
        <Field label={COPY.budget}>
          <div className="wf-om-row" role="radiogroup" aria-label={COPY.budget}>
            {BUDGETS.map(([id, label]) => <Chip key={id} pressed={budget === id} onClick={() => setBudget(id)}>{label}</Chip>)}
          </div>
        </Field>
        <VisitorAreaNotice source={areaSource} />
        <Field label={COPY.city}>
          <div className="wf-om-row">
            {ONE_MOVE_CITIES.map((row) => (
              <Chip key={row.name} pressed={cityName === row.name} onClick={() => useCity(row)}>{row.name}</Chip>
            ))}
            <Chip pressed={false} onClick={useLocation}>{COPY.location}</Chip>
          </div>
        </Field>
        <Field label={COPY.textLabel}>
          <input
            value={text}
            onChange={(event) => setText(event.target.value.slice(0, 140))}
            placeholder={COPY.textPlaceholder}
            aria-label={COPY.textLabel}
            style={{ width: "100%", boxSizing: "border-box", minHeight: 44, borderRadius: 12, border: "1px solid #2D3748", background: "#1C2230", color: "#F1F5F9", padding: "10px 12px", fontSize: 15 }}
          />
        </Field>
        <button type="submit" disabled={!sample && !center} style={primaryStyle(!sample && !center)}>{COPY.go}</button>
      </form>
    );
  } else if (phase === "loading") {
    body = (
      <div aria-live="polite">
        <h1 id="one-move-title" style={{ fontSize: 28, margin: "0 0 12px" }}>{COPY.title}</h1>
        <div style={{ height: 180, borderRadius: 16, background: "#1C2230" }} />
        <p>{COPY.loading}</p>
      </div>
    );
  } else if (phase === "error" || (phase === "empty" && !pick)) {
    body = (
      <div>
        <h1 id="one-move-title" style={{ fontSize: 28, margin: "0 0 8px" }}>{COPY.title}</h1>
        <p>{phase === "error" ? COPY.error : COPY.empty}</p>
        <div className="wf-om-row" style={{ margin: "12px 0" }}>
          <button type="button" onClick={() => { setBudget("3"); const next = { ...(vibe || intentFromVibe({ energy, distance, company, when, budget: "3", text, clear })), budget: "3" }; setVibe(next); load(next); }} style={GHOST}>{COPY.relaxBudget}</button>
          <button type="button" onClick={() => { setDistance("drive"); const next = intentFromVibe({ energy, distance: "drive", company, when, budget, text, clear }); setVibe(next); load(next); }} style={GHOST}>{COPY.relaxRadius}</button>
        </div>
        <button type="button" onClick={() => setPhase("form")} style={GHOST}>{COPY.change}</button>
        {onClassic ? <button type="button" onClick={onClassic} style={{ ...GHOST, marginLeft: 8 }}>{COPY.classic}</button> : null}
        {rejected.length >= 3 ? <p><a href={list} style={{ color: "#F97316", fontWeight: 750 }}>{COPY.list}</a></p> : null}
      </div>
    );
  } else if (pick) {
    body = (
      <div data-one-move-pick={pick.kind}>
        <div style={{ display: "flex", justifyContent: "space-between", gap: 12 }}>
          <h1 id="one-move-title" style={{ fontSize: 22, margin: "0 0 8px" }}>{COPY.title}</h1>
          {!page && onClose ? <button type="button" onClick={onClose} style={{ background: "transparent", color: "#94A3B8", border: "none", fontWeight: 750, cursor: "pointer" }}>{COPY.closeBtn}</button> : null}
        </div>
        {sample ? <p style={{ color: "#FBBF24", fontSize: 13, marginTop: 0 }}>{COPY.sample}</p> : null}
        <div style={{ position: "relative", borderRadius: 16, overflow: "hidden", background: "#1C2230", minHeight: 180, marginBottom: 12 }}>
          {pick.photo ? <SafeImg src={pick.photo} alt={pick.name} style={{ width: "100%", height: 220, objectFit: "cover", display: "block" }} /> : <div style={{ height: 180 }} />}
          <SavedPhotoCredit src={pick.photo} />
        </div>
        <div style={{ fontSize: 12, fontWeight: 750, letterSpacing: "0.04em", textTransform: "uppercase", color: "#94A3B8" }}>{kindLabel(pick.kind)}</div>
        <h2 style={{ fontSize: 26, margin: "4px 0 8px" }}>{pick.name}</h2>
        <p style={{ margin: "0 0 8px", color: "#CBD5E1" }}>
          {pick.openNow === true ? COPY.open : ""}
          {pick.openNow === true && Number.isFinite(pick.distMi) ? " · " : ""}
          {milesLabel(pick.distMi)}
        </p>
        {shownWhy ? (
          <div style={{ background: "#1C2230", borderRadius: 14, padding: "12px 14px", marginBottom: 14 }}>
            <div style={{ fontSize: 12, fontWeight: 800, letterSpacing: "0.04em", textTransform: "uppercase", color: "#94A3B8", marginBottom: 6 }}>{COPY.why}</div>
            <div>{shownWhy}</div>
          </div>
        ) : null}
        {cta ? (
          <a
            href={cta.href}
            data-one-move-cta="1"
            data-wf-rec-id={recStamp || undefined}
            target="_blank"
            rel="sponsored nofollow noopener noreferrer"
            onClick={() => emit("one_move_cta_click", withRec({ kind: pick.kind, partner: cta.partner, id: pick.sourceId }, recStamp))}
            style={primaryStyle(false)}
          >{cta.label}</a>
        ) : cta === undefined ? <p style={{ color: "#94A3B8" }}>{COPY.checking}</p> : <p style={{ color: "#94A3B8" }}>{COPY.noCta}</p>}
        {cta ? <p style={{ fontSize: 12, color: "#94A3B8" }}>{COPY.disclosure}</p> : null}
        {details ? <a href={details} style={{ color: "#F97316", fontWeight: 750 }}>{COPY.details}</a> : null}
        <div style={{ marginTop: 16 }}>
          <div style={{ fontSize: 13, fontWeight: 750, marginBottom: 8 }}>{COPY.reason}</div>
          <div className="wf-om-row" style={{ marginBottom: 10 }}>
            {REASONS.map(([id, label]) => <Chip key={id} pressed={reason === id} onClick={() => setReason(id)}>{label}</Chip>)}
          </div>
          <button type="button" data-one-move-next="1" onClick={goNext} style={{ ...GHOST, display: "block", width: "100%", boxSizing: "border-box" }}>{COPY.next}</button>
        </div>
        {rejected.length >= 3 ? <p style={{ marginTop: 14 }}><a href={list} style={{ color: "#F97316", fontWeight: 750 }}>{COPY.list}</a></p> : null}
        <button type="button" onClick={() => setPhase("form")} style={{ ...GHOST, marginTop: 12 }}>{COPY.change}</button>
      </div>
    );
  }

  return (
    <div className={shellClass} data-one-move="1">
      <style dangerouslySetInnerHTML={styleHtml(CSS)} />
      {enabled ? <CommerceClickBeacon surface="one_move" /> : null}
      <div className="wf-om-panel" role={page ? undefined : "dialog"} aria-modal={page ? undefined : "true"} aria-labelledby="one-move-title">
        {body}
      </div>
    </div>
  );
}

function Field({ label, children }) {
  return (
    <div style={{ margin: "16px 0" }}>
      <div style={{ fontSize: 13, fontWeight: 750, marginBottom: 8 }}>{label}</div>
      {children}
    </div>
  );
}

function primaryStyle(disabled) {
  return {
    display: "block",
    width: "100%",
    boxSizing: "border-box",
    minHeight: 48,
    marginTop: 8,
    border: "none",
    borderRadius: 14,
    background: disabled ? "#2D3748" : "#F97316",
    color: disabled ? "#94A3B8" : "#111824",
    fontWeight: 800,
    fontSize: 16,
    textAlign: "center",
    textDecoration: "none",
    lineHeight: "48px",
    cursor: disabled ? "default" : "pointer",
  };
}

const GHOST = {
  minHeight: 44,
  padding: "0 14px",
  borderRadius: 12,
  border: "1px solid #2D3748",
  background: "transparent",
  color: "#F1F5F9",
  fontWeight: 750,
  cursor: "pointer",
};

async function fetchPlaces(spec, center, meters) {
  const { searchPlaces } = await import("../../lib/sources.js");
  return searchPlaces(spec.cat, "all", { lat: center.lat, lng: center.lng }, meters, "all", spec.keyword || "");
}

async function fetchEvents() {
  const response = await fetch("/api/events/this-week");
  if (!response.ok) return [];
  const body = await response.json();
  return Array.isArray(body?.events) ? body.events : [];
}

async function fetchExperiences(city, intent) {
  const response = await fetch("/api/viator/curated?city=" + encodeURIComponent(city) + "&intent=" + encodeURIComponent(intent));
  if (!response.ok) return [];
  const body = await response.json();
  return Array.isArray(body?.items) ? body.items : [];
}
