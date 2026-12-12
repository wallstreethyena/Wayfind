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
import { pinSpeech } from "../../lib/plannerPicksMap.js";

setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");

// The dark map (owner 2026-12-11: the light map looked "a little weird" inside the black chat and should read more
// premium). Same free OpenFreeMap tiles as before, their dark style, so the map sits in the thread like the cards do.
const MAP_STYLE = "https://tiles.openfreemap.org/styles/dark";
const HEIGHT = 220;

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
  num.style.cssText = "position:absolute;left:-6px;top:-6px;min-width:19px;height:19px;padding:0 4px;box-sizing:border-box;border-radius:10px;background:#F97316;color:#fff;font:800 11px/19px -apple-system,BlinkMacSystemFont,sans-serif;text-align:center;box-shadow:0 0 0 2px #0E1116";
  if (pin.photo) {
    const img = document.createElement("img");
    img.alt = "";
    img.loading = "lazy";
    img.decoding = "async";
    img.style.cssText = "position:absolute;inset:0;width:100%;height:100%;border-radius:50%;object-fit:cover;display:block";
    img.onerror = () => { try { img.remove(); } catch (e) {} };
    img.src = pin.photo;
    el.appendChild(img);
  }
  if (!pin.photo) {
    // A pin with no photo is the number itself, large and centered.
    num.style.cssText = "position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#fff;font:800 18px/1 -apple-system,BlinkMacSystemFont,sans-serif";
  }
  el.appendChild(num);
  if (pin.distance) {
    const d = document.createElement("span");
    d.textContent = pin.distance;
    d.setAttribute("aria-hidden", "true");
    d.style.cssText = "position:absolute;left:50%;top:51px;transform:translateX(-50%);white-space:nowrap;padding:2px 8px;border-radius:10px;background:#fff;color:#0E1116;font:700 11px/15px -apple-system,BlinkMacSystemFont,sans-serif;box-shadow:0 2px 6px rgba(0,0,0,.5)";
    el.appendChild(d);
  }
  return el;
}

export default function PlannerPicksMap({ pins }) {
  const containerRef = useRef(null);
  const [failed, setFailed] = useState(false);
  const signature = pins.map((p) => `${p.n}:${p.lng},${p.lat}:${p.distance || ""}:${p.photo || ""}`).join("|");

  useEffect(() => {
    if (!containerRef.current || !pins.length) return undefined;
    let map;
    const markers = [];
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
        markers.push(new Marker({ element: pinElement(p), anchor: "center" }).setLngLat([p.lng, p.lat]).addTo(map));
        bounds.extend([p.lng, p.lat]);
      });
      // No animation, so a visitor who prefers reduced motion never sees the map fly.
      map.fitBounds(bounds, { padding: { top: 38, bottom: 66, left: 42, right: 42 }, maxZoom: 14, duration: 0 });
    } catch (e) {}
    const fit = () => {
      try {
        map.resize();
        map.fitBounds(bounds, { padding: { top: 38, bottom: 66, left: 42, right: 42 }, maxZoom: 14, duration: 0 });
      } catch (e) {}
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
