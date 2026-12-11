"use client";
import { useEffect, useRef, useState } from "react";
import { loadAppleMapKit } from "../../lib/appleMapsLoader.js";

export default function CreatorAppleMap({ places, onSelect, selectedId = null, deviceLoc = null, deferUntilVisible = false }) {
  const host = useRef(null);
  const selectRef = useRef(onSelect);
  selectRef.current = onSelect;
  const selectedRef = useRef(selectedId);
  selectedRef.current = selectedId;
  const [visible, setVisible] = useState(!deferUntilVisible);
  const [status, setStatus] = useState("loading");
  const [attempt, setAttempt] = useState(0);
  const [grantedLoc, setGrantedLoc] = useState(null);
  const hasExplicitDeviceLoc = !!(deviceLoc && Number.isFinite(Number(deviceLoc.lat)) && Number.isFinite(Number(deviceLoc.lng)));
  useEffect(() => {
    if (!deferUntilVisible || visible) return undefined;
    if (!host.current || typeof IntersectionObserver === "undefined") { setVisible(true); return undefined; }
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        setVisible(true);
        observer.disconnect();
      }
    }, { rootMargin: "300px" });
    observer.observe(host.current);
    return () => observer.disconnect();
  }, [deferUntilVisible, visible]);
  useEffect(() => {
    if (!visible || hasExplicitDeviceLoc) return undefined;
    let dead = false;
    let stop = null;
    import("../../lib/mapPinStandard.js").then((mod) => {
      if (!dead && mod && typeof mod.readGrantedDeviceLocation === "function") {
        stop = mod.readGrantedDeviceLocation(setGrantedLoc);
      }
    }).catch(() => {});
    return () => { dead = true; if (typeof stop === "function") stop(); };
  }, [visible, hasExplicitDeviceLoc]);
  const effectiveDeviceLoc = hasExplicitDeviceLoc
    ? { lat: Number(deviceLoc.lat), lng: Number(deviceLoc.lng) }
    : grantedLoc;
  const deviceLocRef = useRef(effectiveDeviceLoc);
  deviceLocRef.current = effectiveDeviceLoc;
  const controllerRef = useRef(null);
  useEffect(() => {
    if (!visible) return undefined;
    let dead = false;
    let controller;
    setStatus("loading");
    Promise.all([
      loadAppleMapKit(process.env.NEXT_PUBLIC_APPLE_MAPS_TOKEN),
      import("../../lib/creatorAppleMap.js"),
    ]).then(([mapkit, creatorMapMod]) => {
      if (dead || !host.current) return;
      controller = creatorMapMod.createCreatorAppleMap({
        mapkit, container: host.current, places,
        onSelect: id => selectRef.current?.(id),
        deviceLoc: deviceLocRef.current,
      });
      controllerRef.current = controller;
      if (selectedRef.current != null) controller.select?.(selectedRef.current);
      setStatus("ready");
    }).catch(() => { if (!dead) setStatus("error"); });
    return () => { dead = true; if (controllerRef.current === controller) controllerRef.current = null; controller?.destroy(); };
  }, [places, attempt, visible]);

  useEffect(() => {
    if (status !== "ready") return;
    controllerRef.current?.select?.(selectedId);
  }, [selectedId, status]);

  useEffect(() => {
    if (status !== "ready") return;
    controllerRef.current?.setUserLocation?.(effectiveDeviceLoc || null);
  }, [effectiveDeviceLoc?.lat, effectiveDeviceLoc?.lng, status]);

  return <>
    <div ref={host} role="region" aria-label="Apple map of reviewed places" style={{ position: "absolute", inset: 0 }} />
    {status !== "ready" ? <div role="status" style={{ position: "absolute", inset: 0, display: "grid", placeContent: "center", padding: 28, textAlign: "center", background: "#142022", color: "#dce5df" }}>
      <p>{status === "error" ? "Apple Maps is unavailable right now. Explore every reviewed place in the collection below." : "Opening reviewed places in Apple Maps…"}</p>
      {status === "error" ? <button type="button" onClick={() => setAttempt(a => a + 1)} style={{ padding: 12, borderRadius: 20, cursor: "pointer" }}>Retry map</button> : null}
    </div> : null}
  </>;
}
