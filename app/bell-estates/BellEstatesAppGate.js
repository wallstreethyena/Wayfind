"use client";
// Keeps the Bell Estates resident portal out of the Wayfind iPhone app (App
// Store readiness 2026-12-16). The portal is a private page for one condo
// association, with its own dues payment link, and is not part of what Apple
// reviews as Wayfind; App Store guideline 2.5.19 asks that an app not hold
// hidden or undocumented features. On the website nothing changes. Inside the
// app the portal does not render; residents use it in Safari. The app's
// universal links also skip /bell-estates (app/api/aasa/route.js), so a
// portal link never opens the app in the first place.
import { useEffect, useState } from "react";
import { isNative } from "../../lib/isNativeQuick";

export default function BellEstatesAppGate({ children }) {
  const [inApp, setInApp] = useState(false);
  useEffect(() => { setInApp(isNative()); }, []);
  if (!inApp) return children;
  return (
    <div style={{ minHeight: "60vh", display: "flex", alignItems: "center", justifyContent: "center", padding: 24, textAlign: "center", color: "#E6EDF3" }}>
      <div style={{ maxWidth: 340 }}>
        <div style={{ fontSize: 17, fontWeight: 800, marginBottom: 8 }}>This page isn't part of the Wayfind app</div>
        <p style={{ fontSize: 14, lineHeight: 1.5, color: "#8B98A5", margin: "0 0 16px" }}>Bell Estates residents can open their portal in Safari at gowayfind.com/bell-estates.</p>
        <a href="/" style={{ display: "inline-block", padding: "11px 18px", borderRadius: 12, background: "#F97316", color: "#fff", fontWeight: 800, textDecoration: "none" }}>Back to Wayfind</a>
      </div>
    </div>
  );
}
