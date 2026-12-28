"use client";
// One compact map above a chat answer's picks (owner 2026-12-09). Loaded lazily by the chat sheet, only when the
// answer has at least two picks with verified coordinates, so the map library never joins the chat's own chunk.
// Apple Maps first, with the existing MapLibre worker and a bright OpenFreeMap fallback. A pin is a small round photo of the
// place (a numbered pin when it has none), numbered like the pick cards below; it opens the place the way its card
// does. A straight line distance shows under a pin only when the sheet already knows where the visitor is.
import { useEffect, useRef, useState } from "react";
import { LngLatBounds, Map as MapLibreMap, Marker, setWorkerUrl } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { loadAppleMapKit, isMapkitSafePoint } from "../../lib/appleMapsRuntime.js";
import { describeAppleMapsToken } from "../../lib/appleMapsToken.js";
import { pinRenderSignature, startPicksRenderer } from "../../lib/plannerPicksRenderer.js";
import { safeRemoveMap } from "../../lib/mapTeardown";
import { hiddenLabelPins, pinPhotoPlan, pinSpeech } from "../../lib/plannerPicksMap.js";
import { fetchCardPhoto, photoPlaceIdFromSrc } from "../../lib/cardPhotoRequest.js";
import { peekPlacePhoto } from "../../lib/photoAnswers.js";

setWorkerUrl("/maplibre/maplibre-gl-worker.mjs");

// Owner 2026-12-24: use bright Apple Maps, with a bright fallback if the SDK or token fails.
const MAP_STYLE = "https://tiles.openfreemap.org/styles/bright";
const HEIGHT = 220;
// A deep max zoom so pins a few hundred meters apart spread out instead of stacking. Padding stays wide enough
// for the miles label under a pin.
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
  return { el, label, destroy: () => {
    dead = true;
    for (const [event, listener] of [["pointerenter", raise], ["pointerdown", raise], ["focus", raise], ["pointerleave", lower], ["blur", lower]]) el.removeEventListener(event, listener);
    for (const img of el.querySelectorAll("img")) { img.onload = null; img.onerror = null; }
  } };
}

// Both renderers share the single set of DOM pins and their photo requests. If Apple fails,
// moving the nodes into the fallback does not ask the photo lane twice.
function mountApple({ mapkit, container, pins, parts, fail, declutter }) {
  let map, ro, dead = false;
  const listeners = [];
  const listen = (target, name, listener) => {
    target.addEventListener(name, listener);
    listeners.push(() => target.removeEventListener(name, listener));
  };
  const destroy = () => {
    if (dead) return;
    dead = true;
    ro?.disconnect();
    listeners.splice(0).forEach((remove) => { try { remove(); } catch (e) {} });
    try { map?.destroy(); } catch (e) {}
  };
  try {
    // MapKit can report authorization failure asynchronously after its library callback.
    listen(mapkit, "error", fail);
    listen(mapkit, "load-error", fail);
    map = new mapkit.Map(container, {
      center: new mapkit.Coordinate(pins[0].lat, pins[0].lng),
      colorScheme: (mapkit.ColorScheme || mapkit.Map.ColorSchemes).Light,
      mapType: (mapkit.MapType || mapkit.Map.MapTypes).Standard,
      isRotationEnabled: false, showsMapTypeControl: false, showsZoomControl: false,
      showsUserLocation: false, showsUserLocationControl: false, tracksUserLocation: false,
      showsCompass: "hidden",
    });
    const annotations = parts.map((q) => {
      const wrapper = document.createElement("div");
      wrapper.style.cssText = "position:relative;width:46px;height:46px;overflow:visible";
      q.el.style.position = "relative";
      wrapper.appendChild(q.el);
      const ann = new mapkit.Annotation(new mapkit.Coordinate(q.lat, q.lng), () => wrapper, {
        anchorOffset: new DOMPoint(0, -23), calloutEnabled: false,
        displayPriority: 1000, accessibilityLabel: q.el.getAttribute("aria-label"),
        appearanceAnimation: "none",
      });
      return ann;
    });
    map.addAnnotations(annotations);
    const project = () => { if (!dead) declutter((q) => map.convertCoordinateToPointOnPage(new mapkit.Coordinate(q.lat, q.lng))); };
    const fit = () => {
      if (dead || container.clientWidth <= 84 || container.clientHeight <= 104) return;
      try { map.showItems(annotations, { animate: false, padding: new mapkit.Padding(38, 42, 66, 42) }); project(); } catch (e) { fail(); }
    };
    listen(map, "region-change-end", project);
    fit();
    if (typeof ResizeObserver !== "undefined") { ro = new ResizeObserver(fit); ro.observe(container); }
    return destroy;
  } catch (error) { destroy(); throw error; }
}

function mountLibre({ container, pins, parts, fail, declutter }) {
  let map, ro, timer;
  let loaded = false;
  const markers = [];
  const destroy = () => {
    clearTimeout(timer);
    try { ro?.disconnect(); } catch (e) {}
    markers.forEach((m) => { try { m.remove(); } catch (e) {} });
    safeRemoveMap(map);
  };
  try {
    map = new MapLibreMap({
      container, style: MAP_STYLE, center: [pins[0].lng, pins[0].lat], zoom: 11,
      attributionControl: { compact: true }, dragRotate: false, pitchWithRotate: false,
      cooperativeGestures: true, fadeDuration: 0,
    });
    map.on("styleimagemissing", (e) => {
      try { if (!map.hasImage(e.id)) map.addImage(e.id, { width: 1, height: 1, data: new Uint8Array(4) }); } catch (err) {}
    });
    const bounds = new LngLatBounds();
    pins.forEach((p, i) => {
      parts[i].el.style.position = "";
      markers.push(new Marker({ element: parts[i].el, anchor: "center" }).setLngLat([p.lng, p.lat]).addTo(map));
      bounds.extend([p.lng, p.lat]);
    });
    const project = () => declutter((q) => map.project([q.lng, q.lat]));
    const fit = () => {
      try { map.resize(); map.fitBounds(bounds, FIT); } catch (e) {}
      project();
    };
    map.on("load", () => {
      loaded = true; clearTimeout(timer);
      fit();
      try {
        const attrib = container.querySelector(".maplibregl-ctrl-attrib");
        if (attrib) { attrib.classList.remove("maplibregl-compact-show"); attrib.removeAttribute("open"); }
      } catch (e) {}
    });
    map.on("moveend", project);
    fit();
    if (typeof ResizeObserver !== "undefined") { ro = new ResizeObserver(fit); ro.observe(container); }
    map.on("error", (event) => {
      if (!loaded && event?.error && /style|tile|network|webgl/i.test(String(event.error.message || event.error))) fail();
    });
    timer = setTimeout(() => { if (!loaded) fail(); }, 12000);
    return destroy;
  } catch (error) { destroy(); throw error; }
}

export default function PlannerPicksMap({ pins: inputPins }) {
  // Projectable verified coordinates only; keep the original numbering gaps.
  const pins = (Array.isArray(inputPins) ? inputPins : []).filter((p) =>
    p && typeof p.lat === "number" && typeof p.lng === "number" && !(p.lat === 0 && p.lng === 0) && isMapkitSafePoint(p));
  if (pins.length < 2) return null;
  return <PlannerPicksMapView key={pinRenderSignature(pins)} pins={pins} />;
}

function PlannerPicksMapView({ pins }) {
  const containerRef = useRef(null);
  const [failed, setFailed] = useState(false);
  const signature = pinRenderSignature(pins);
  useEffect(() => {
    const container = containerRef.current;
    if (!container || pins.length < 2) return undefined;
    const parts = pins.map((p) => ({ n: p.n, lng: p.lng, lat: p.lat, ...pinElement(p) }));
    const declutter = (project) => {
      try {
        const points = parts.map((q) => { const pt = project(q); return { n: q.n, x: pt.x, y: pt.y, label: q.label ? q.label.textContent : "" }; });
        const hide = hiddenLabelPins(points);
        parts.forEach((q) => { if (q.label) q.label.style.display = hide.includes(q.n) ? "none" : ""; });
      } catch (e) {}
    };
    const token = process.env.NEXT_PUBLIC_APPLE_MAPS_TOKEN;
    const meta = describeAppleMapsToken(token);
    // Only reject an explicit exact-origin mismatch; opaque and wildcard tokens
    // are judged by Apple's SDK. Never log the token or change restrictions.
    const exactOrigins = meta.origins.every((origin) => /^https?:\/\/[^/*]+$/.test(origin));
    const mismatch = meta.originRestricted && exactOrigins && !meta.origins.includes(window.location.origin);
    const cleanup = startPicksRenderer({
      loadApple: () => mismatch ? Promise.reject(new Error("Apple Maps origin unavailable")) : loadAppleMapKit(token),
      mountApple: (mapkit, fail) => mountApple({ mapkit, container, pins, parts, fail, declutter }),
      mountFallback: (fail) => mountLibre({ container, pins, parts, fail, declutter }),
      clear: () => container.replaceChildren(),
      onFailed: () => setFailed(true),
    });
    return () => {
      cleanup();
      parts.forEach((q) => { try { q.destroy(); } catch (e) {} });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);

  // A map that cannot start (no WebGL, tiles blocked) shows nothing; the picks below still stand.
  if (failed) return null;
  return (
    <div role="group" aria-label="Map of the picks" data-wf-picks-map={pins.length}
      style={{ position: "relative", height: HEIGHT, borderRadius: 16, overflow: "hidden", margin: "8px 0 0", border: "1px solid #2A2F3A", background: "#F3F0E8", boxShadow: "0 10px 24px rgba(0,0,0,.45)" }}>
      <div ref={containerRef} style={{ position: "absolute", inset: 0 }} />
      <ul style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)", whiteSpace: "nowrap", margin: 0, padding: 0, listStyle: "none" }}>
        {pins.map((p) => <li key={p.id}>{pinSpeech(p)}</li>)}
      </ul>
    </div>
  );
}
