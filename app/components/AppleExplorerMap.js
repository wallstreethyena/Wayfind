"use client";

import { useEffect, useRef, useState } from "react";
import { loadAppleMapKit } from "../../lib/appleMapsRuntime.js";
import { appleEventKey, createAppleExplorerController, uniqueAppleExplorerEvents } from "../../lib/appleExplorerMap.js";

function MapFallback({ count, onRetry }) {
  return <div role="status" style={{ position: "absolute", inset: 0, background: "#F3F0E8", display: "grid", placeItems: "center", padding: 24, textAlign: "center", color: "#334155" }}>
    <div><strong>{count ? `${count} places ready to explore` : "Map preview"}</strong><div style={{ marginTop: 8, fontSize: 13 }}>Apple Maps could not load right now.</div>{onRetry ? <button onClick={onRetry} style={{ marginTop: 14, padding: "9px 18px", borderRadius: 999, border: "1px solid #F97316", background: "#FFF", color: "#C2410C", fontWeight: 800 }}>Try again</button> : null}</div>
  </div>;
}

export default function AppleExplorerMap({
  places, center, category, deviceLoc, onSelect, onSelectCluster, events, onSelectEvent, focus,
  fit, rings, compact = false, styleMode = "bright", onRetry, onLoadError,
  selectedId = null, onAreaChange = null, onViewportChange = null,
  showOrigin = true, onReady = null,
}) {
  const hostRef = useRef(null);
  const controllerRef = useRef(null);
  const eventClusterRef = useRef(null);
  const callbacksRef = useRef({ onSelect, onSelectCluster, onSelectEvent, onAreaChange, onViewportChange, onLoadError, onReady });
  const dataRef = useRef({ places, center, category, deviceLoc, events, selectedId, fit, rings, showOrigin, focus });
  callbacksRef.current = { onSelect, onSelectCluster, onSelectEvent, onAreaChange, onViewportChange, onLoadError, onReady };
  // MapKit loads asynchronously. Keep the newest result set here so a category
  // response that arrives during SDK startup cannot be dropped and leave a
  // fully loaded Apple map with zero markers until some unrelated rerender.
  dataRef.current = { places, center, category, deviceLoc, events, selectedId, fit, rings, showOrigin, focus };
  // MapScreen derives its event slice during render, so the array identity may
  // change even when its contents do not. Key the expensive annotation rebuild
  // to the actual event contract; selecting one place must stay an in-place
  // selection update rather than tearing down every native pin.
  const eventsKey = JSON.stringify((events || []).map((event) => [event?.id, event?.lat, event?.lng, event?.name, event?.venue]));
  const [failed, setFailed] = useState(false);
  const [eventClusterKeys, setEventClusterKeys] = useState([]);
  // Resolve selected IDs against current props. A delayed SDK selection cannot
  // resurrect an event removed by the active date or inventory filter.
  const clusterEvents = uniqueAppleExplorerEvents(events).filter((event) => eventClusterKeys.includes(appleEventKey(event)));
  useEffect(() => setEventClusterKeys([]), [eventsKey]);
  useEffect(() => { if (eventClusterKeys.length) eventClusterRef.current?.focus(); }, [eventClusterKeys]);
  const closeEventCluster = () => { setEventClusterKeys([]); hostRef.current?.focus(); };
  const hasCenter = !!(center && Number.isFinite(Number(center.lat)) && Number.isFinite(Number(center.lng)));

  useEffect(() => {
    if (!hasCenter || !hostRef.current || controllerRef.current) return undefined;
    let dead = false;
    loadAppleMapKit(process.env.NEXT_PUBLIC_APPLE_MAPS_TOKEN).then((mapkit) => {
      if (dead || !hostRef.current) return;
      const controller = createAppleExplorerController({
        mapkit, container: hostRef.current, ...dataRef.current, compact,
        onSelect: (place) => { setEventClusterKeys([]); callbacksRef.current.onSelect?.(place); },
        onSelectCluster: (clusterPlaces) => { setEventClusterKeys([]); callbacksRef.current.onSelectCluster?.(clusterPlaces); },
        onSelectEvent: (event) => {
          setEventClusterKeys([]);
          const current = uniqueAppleExplorerEvents(dataRef.current.events).find((item) => appleEventKey(item) === appleEventKey(event));
          if (current) callbacksRef.current.onSelectEvent?.(current);
        },
        onSelectEventCluster: (members) => setEventClusterKeys(members.map(appleEventKey)),
        onAreaChange: (area) => callbacksRef.current.onAreaChange?.(area),
        onViewportChange: (bounds) => callbacksRef.current.onViewportChange?.(bounds),
      });
      controllerRef.current = controller;
      callbacksRef.current.onReady?.(mapkit);
      const latest = dataRef.current;
      if (latest.focus && latest.focus.lat != null && latest.focus.lng != null) controller.focusOn(latest.focus, latest.selectedId);
    }).catch(() => {
      if (dead) return;
      setFailed(true);
      // Area inventory may still be loading independently. Let the screen
      // prioritize this renderer failure over its area-status overlay.
      callbacksRef.current.onLoadError?.();
    });
    return () => {
      dead = true;
      controllerRef.current?.destroy();
      controllerRef.current = null;
    };
    // A refined GPS fix updates the existing map; it must not remount MapKit.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hasCenter]);

  useEffect(() => {
    controllerRef.current?.update({ places, center, category, deviceLoc, events, selectedId, fit, rings, showOrigin });
  }, [places, center, category, deviceLoc, eventsKey, fit, rings, showOrigin]);

  useEffect(() => { controllerRef.current?.selectId(selectedId); }, [selectedId]);

  useEffect(() => {
    if (focus && focus.lat != null && focus.lng != null) controllerRef.current?.focusOn(focus, selectedId);
    // Selection rerenders must not replay an older camera command under the
    // reader's finger. Only a new focus timestamp drives the camera.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focus && focus.ts]);

  // The main screen retains its explicit 3D control through MapView; flat
  // discovery uses MapKit. These compatibility props never imply Apple pitch.
  void styleMode;

  if (failed) return <MapFallback count={(places || []).length} onRetry={onRetry} />;
  return <div style={{ position: "absolute", inset: 0, overflow: "hidden", background: "#F3F0E8" }}>
    <div ref={hostRef} tabIndex={-1} role="region" aria-label="Interactive Apple map" style={{ position: "absolute", inset: 0 }} />
    {clusterEvents.length > 0 && <div ref={eventClusterRef} tabIndex={-1} role="group" aria-label={`${clusterEvents.length} events near this point`} onKeyDown={(event) => { if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); closeEventCluster(); } }} data-wf-event-cluster style={{ position: "absolute", left: 12, right: 12, bottom: compact ? 12 : 100, zIndex: 10, maxWidth: 420, maxHeight: compact ? "calc(100% - 36px)" : "min(42%, 320px)", overflowY: "auto", overscrollBehavior: "contain", background: "#0F172A", color: "#FFF", border: "1px solid #475569", borderRadius: 14, boxShadow: "0 8px 24px rgba(0,0,0,.3)" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 12px", gap: 8 }}>
        <strong>{clusterEvents.length} nearby events</strong>
        <button type="button" onClick={closeEventCluster} aria-label="Close event list" style={{ minHeight: 44, minWidth: 44, color: "#FFF", background: "transparent", border: "none", cursor: "pointer" }}>Close</button>
      </div>
      {clusterEvents.map((event) => <button key={appleEventKey(event)} type="button" onClick={() => { closeEventCluster(); callbacksRef.current.onSelectEvent?.(event); }} style={{ display: "block", width: "100%", minHeight: 44, padding: "10px 12px", textAlign: "left", color: "#FFF", background: "transparent", border: "none", borderTop: "1px solid #475569", cursor: "pointer" }}><strong>{event.name || "Event"}</strong>{(event.date || event.time || event.venue) && <span style={{ display: "block", fontSize: 12, color: "#CBD5E1" }}>{[event.date, event.time, event.venue].filter(Boolean).join(" · ")}</span>}</button>)}
    </div>}
  </div>;
}
