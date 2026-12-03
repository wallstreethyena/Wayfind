"use client";

// The map is browser-only. This shim keeps EventWhere server-rendered and
// defers MapKit JS until the map is near the viewport.
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { useEventMapPins } from "./EventMapPlaces.js";
import EventDrivingRoute from "./EventDrivingRoute.js";
import VenueMapLoading from "./VenueMapLoading.js";

const EventVenueMap = dynamic(() => import("./EventVenueMap").catch(() => ({ default: function MapChunkMissed() { return null; } })), {
  ssr: false,
  loading: () => <VenueMapLoading />,
});

function MapPreviewUnavailable({ name }) {
  return <div role="status" style={{ minHeight: 180, display: "grid", placeItems: "center", padding: 18, textAlign: "center", borderRadius: 20, border: "1px solid rgba(148,163,184,.2)", background: "#0F1520" }}>
    <div>
      <div style={{ fontSize: 14, fontWeight: 800, color: "#F8FAFC" }}>{name || "This place"}</div>
      <div style={{ maxWidth: 280, margin: "6px auto 0", color: "#94A3B8", fontSize: 12, lineHeight: 1.5 }}>The map preview is unavailable. The address and the map link are still on this page.</div>
    </div>
  </div>;
}

export default function EventVenueMapLoader(props) {
  // Nearby picks (the browser's re-anchored list once Apple moved the venue
  // point, otherwise the server's) merged with the stays the rail displays.
  const mapPicks = useEventMapPins(props.picks);
  const host = useRef(null);
  const [visible, setVisible] = useState(false);
  const [mapController, setMapController] = useState(null);
  const [timedOut, setTimedOut] = useState(false);
  useEffect(() => {
    if (!host.current || typeof IntersectionObserver === "undefined") { setVisible(true); return undefined; }
    const observer = new IntersectionObserver((entries) => { if (entries.some((entry) => entry.isIntersecting)) { setVisible(true); observer.disconnect(); } }, { rootMargin: "300px" });
    observer.observe(host.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => {
    if (!visible || mapController) return undefined;
    const timer = setTimeout(() => setTimedOut(true), 12000);
    return () => clearTimeout(timer);
  }, [visible, mapController]);
  return <div ref={host}>
    {visible && timedOut && !mapController ? <MapPreviewUnavailable name={props.venue && props.venue.name} /> : (visible ? <EventVenueMap {...props} picks={mapPicks} onMapReady={(controller) => { setMapController(controller); setTimedOut(false); }} /> : <VenueMapLoading />)}
    {props.showDrivingRoute !== false ? <EventDrivingRoute venue={props.venue?.drivingDestination || props.venue} directionsHref={props.directionsHref} mapController={mapController} /> : null}
  </div>;
}
