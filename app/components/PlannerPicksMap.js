"use client";
// One compact map above a chat answer's picks (owner 2026-12-09). Loaded lazily by the chat sheet, only when the
// answer has at least two picks with verified coordinates, so the map library never joins the chat's own chunk.
// Same MapLibre worker, OpenFreeMap style and teardown as the trip route map. A pin is a small round photo of the
// place (a numbered pin when it has none), numbered like the pick cards below; it opens the place the way its card
// does. A straight line distance shows under a pin only when the sheet already knows where the visitor is.
import { useEffect, useRef, useState } from "react";
import { LngLatBounds, Map as MapLibreMap, Marker, setWorkerUrl } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { safeRemoveMap } from "../../lib/mapTeardown";
import { hiddenLabelPins, pinPhotoPlan, pinSpeech } from "../../lib/plannerPicksMap.js";
import { fetchCardPhoto, photoPlaceIdFromSrc } from "../../lib/cardPhotoRequest.js";
import { peekPlacePhoto } from "../../lib/photoAnswers.js";

setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");

// The dark map (owner 2026-12-11: the light map looked "a little weird" inside the black chat and should read more
// premium). Same free OpenFreeMap tiles as before, their dark style, so the map sits in the thread like the cards do.
const MAP_STYLE = "https://tiles.openfreemap.org/styles/dark";
const HEIGHT = 220;
// A deep max zoom so pins a few hundred meters apart spread out instead of stacking. Padding stays wide enough
// for the miles label under a pin on the dark map.
const FIT = { padding: { top: 38, bottom: 66, left: 42, right: 42 }, maxZoom: 16, duration: 0 };

const NUM_BIG = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#fff;font:800 16px/1 -apple-system,BlinkMacSystemFont,sans-serif";
const NUM_BADGE = "position:absolute;left:-5px;top:-5px;min-width:17px;height:17px;padding:0 3px;box-sizing:border-box;border-radius:9px;background:#0F172A;color:#fff;font:800 10px/17px -apple-system,BlinkMacSystemFont,sans-serif;text-align:center;border:1.5px solid #fff;z-index:2";

// A pin always starts as its big centered number, so it is never an empty circle. A photo is added only once it has
// loaded (the number then shrinks to a corner badge); a photo that cannot load leaves the big number as it was.
function pinElement(pin) {
  const el = pin.href ? document.createElement("a") : document.createElement("div");
  if (pin.href) {
    el.href = pin.href;
    if (pin.external) { el.target = "_blank"; el.rel = pin.rel || "noopener noreferrer"; }
  }
  el.setAttribute("aria-label", pinSpeech(pin));
  el.setAttribute("data-wf-picks-pin", String(pin.n));
  // No position here: MapLibre sets the marker to absolute, and its pieces below position against it.
  el.style.cssText = "display:block;width:46px;height:46px;border-radius:50%;border:2.5px solid #fff;background:#F97316;box-shadow:0 0 0 1px rgba(0,0,0,.55),0 6px 14px rgba(0,0,0,.6);cursor:" + (pin.href ? "pointer" : "default") + ";text-decoration:none;box-sizing:border-box";
  const num = document.createElement("span");
  num.textContent = String(pin.n);
  num.setAttribute("aria-hidden", "true");
  num.style.cssText = NUM_BIG;
  el.appendChild(num);
  let dead = false;
  const showPhoto = (src) => {
    if (dead || !src) return;
    const img = document.createElement("img");
    img.alt = "";
    img.decoding = "async";
    img.style.cssText = "position:absolute;inset:0;width:100%;height:100%;border-radius:50%;object-fit:cover;display:block";
    img.onload = () => { if (dead) return; num.style.cssText = NUM_BADGE; };
    img.onerror = () => { try { img.remove(); } catch (e) {} num.style.cssText = NUM_BIG; };
    el.insertBefore(img, num);
    img.src = src;
  };
  // The same photo the card shows: ordinary image URLs directly, a Wayfind photo link through the card's own photo
  // lane (peek the page's answer first, else ask it once; nospend stays on, so nothing is ever bought for a pin).
  const plan = pinPhotoPlan(pin.photo);
  if (plan.kind === "direct") showPhoto(plan.src);
  else if (plan.kind === "lane") {
    const pid = photoPlaceIdFromSrc(pin.photo);
    const nospend = /[?&]nospend=1(?:&|$)/.test(plan.request);
    const usable = (ph) => (ph && ph.src && !(pin.href && ph.source === "google" && !String(ph.src).startsWith("/api/photo/stored/")) ? ph.src : null);
    const peeked = usable(peekPlacePhoto(pid, { nospend }));
    if (peeked) showPhoto(peeked);
    else fetchCardPhoto(plan.request).then((ph) => showPhoto(usable(ph))).catch(() => {});
  }
  // A tapped or hovered pin comes to the front, so a pin underneath is never out of reach.
  // Resting order: pin 1 on top, so when two pins overlap the lower number stays whole.
  const rest = String(100 - Math.min(pin.n, 90));
  el.style.zIndex = rest;
  const raise = () => { el.style.zIndex = "200"; };
  const lower = () => { el.style.zIndex = rest; };
  el.addEventListener("pointerenter", raise);
  el.addEventListener("pointerdown", raise);
  el.addEventListener("focus", raise);
  el.addEventListener("pointerleave", lower);
  el.addEventListener("blur", lower);
  let label = null;
  if (pin.distance) {
    label = document.createElement("span");
    label.textContent = pin.distance;
    label.setAttribute("aria-hidden", "true");
    label.style.cssText = "position:absolute;left:50%;top:51px;transform:translateX(-50%);white-space:nowrap;padding:2px 8px;border-radius:10px;background:#fff;color:#0E1116;font:700 11px/15px -apple-system,BlinkMacSystemFont,sans-serif;box-shadow:0 2px 6px rgba(0,0,0,.5)";
    el.appendChild(label);
  }
  return { el, label, destroy: () => { dead = true; } };
}

export default function PlannerPicksMap({ pins }) {
  const containerRef = useRef(null);
  const [failed, setFailed] = useState(false);
  const signature = pins.map((p) => `${p.n}:${p.lng},${p.lat}:${p.distance || ""}:${p.photo || ""}`).join("|");

  useEffect(() => {
    if (!containerRef.current || !pins.length) return undefined;
    let map;
    const markers = [];
    const parts = [];
    try {
      map = new MapLibreMap({
        container: containerRef.current,
        style: MAP_STYLE,
        center: [pins[0].lng, pins[0].lat],
        zoom: 11,
        attributionControl: { compact: true },
        dragRotate: false,
        pitchWithRotate: false,
        cooperativeGestures: true,
        fadeDuration: 0,
      });
    } catch (e) {
      setFailed(true);
      return undefined;
    }
    map.on("styleimagemissing", (e) => {
      try { if (!map.hasImage(e.id)) map.addImage(e.id, { width: 1, height: 1, data: new Uint8Array(4) }); } catch (err) {}
    });
    const bounds = new LngLatBounds();
    try {
      pins.forEach((p) => {
        const part = pinElement(p);
        parts.push({ n: p.n, lng: p.lng, lat: p.lat, ...part });
        markers.push(new Marker({ element: part.el, anchor: "center" }).setLngLat([p.lng, p.lat]).addTo(map));
        bounds.extend([p.lng, p.lat]);
      });
      // No animation, so a visitor who prefers reduced motion never sees the map fly.
      map.fitBounds(bounds, FIT);
    } catch (e) {}
    // Pins never move. A miles label is hidden when it would sit on another pin or label; the miles stay in the text list.
    const declutter = () => {
      try {
        const points = parts.map((q) => { const pt = map.project([q.lng, q.lat]); return { n: q.n, x: pt.x, y: pt.y, label: q.label ? q.label.textContent : "" }; });
        const hide = hiddenLabelPins(points);
        parts.forEach((q) => { if (q.label) q.label.style.display = hide.includes(q.n) ? "none" : ""; });
      } catch (e) {}
    };
    const fit = () => {
      try {
        map.resize();
        map.fitBounds(bounds, FIT);
      } catch (e) {}
      declutter();
    };
    // The chat sheet is still sizing itself when the map starts: fit again once the style is in and whenever the box changes.
    map.on("load", () => {
      fit();
      try {
        const attrib = containerRef.current && containerRef.current.querySelector(".maplibregl-ctrl-attrib");
        if (attrib) { attrib.classList.remove("maplibregl-compact-show"); attrib.removeAttribute("open"); }
      } catch (e) {}
    });
    let ro = null;
    try {
      if (typeof ResizeObserver !== "undefined") { ro = new ResizeObserver(fit); ro.observe(containerRef.current); }
    } catch (e) {}
    map.on("error", (event) => {
      if (event && event.error && !map.loaded() && /style|tile|network/i.test(String(event.error.message || event.error))) setFailed(true);
    });
    return () => {
      try { if (ro) ro.disconnect(); } catch (e) {}
      parts.forEach((q) => { try { q.destroy(); } catch (e) {} });
      markers.forEach((m) => { try { m.remove(); } catch (e) {} });
      safeRemoveMap(map);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  // A map that cannot start (no WebGL, tiles blocked) shows nothing; the picks below still stand.
  if (failed) return null;
  return (
    <div role="group" aria-label="Map of the picks" data-wf-picks-map={pins.length}
      style={{ position: "relative", height: HEIGHT, borderRadius: 16, overflow: "hidden", margin: "8px 0 0", border: "1px solid #2A2F3A", background: "#0E1116", boxShadow: "0 10px 24px rgba(0,0,0,.45)" }}>
      <div ref={containerRef} style={{ position: "absolute", inset: 0 }} />
      <ul style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap", margin: 0, padding: 0, listStyle: "none" }}>
        {pins.map((p) => <li key={p.id}>{pinSpeech(p)}</li>)}
      </ul>
    </div>
  );
}
