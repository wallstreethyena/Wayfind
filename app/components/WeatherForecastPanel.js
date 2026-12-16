"use client";
import { C, hourIcon, weatherFromCode } from "./kit";

export default function WeatherForecastPanel({ weather, wxIconNow }) {
  if (!weather || !Array.isArray(weather.hourly) || weather.hourly.length === 0) return null;
  return (
    <div style={{ marginTop: -6, marginBottom: 12, background: `linear-gradient(160deg, ${C.adim} 0%, ${C.panel} 62%)`, border: "none", borderRadius: "0 0 18px 18px", padding: "12px 8px 14px", boxShadow: "0 12px 26px rgba(0,0,0,.4)" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 8px 10px" }}>
        <span style={{ fontSize: 12, fontWeight: 800, color: C.accent, letterSpacing: "0.5px", textTransform: "uppercase" }}>Next 18 hours</span>
        <span style={{ fontSize: 11, color: C.muted }}>Feels-like · every 3h</span>
      </div>
      <div style={{ display: "flex", gap: 4, overflowX: "auto", overscrollBehaviorX: "contain", scrollSnapType: "x mandatory", WebkitOverflowScrolling: "touch", scrollbarWidth: "none", padding: "0 6px" }}>
        {weather.hourly.map((h, idx) => {
          const hi = idx === 0
            ? { icon: wxIconNow({ ...weather, icon: weatherFromCode(h.code).icon, img: weatherFromCode(h.code).img }), label: weatherFromCode(h.code).label }
            : hourIcon(h.code, h.day, h.ms);
          const dt = new Date(h.ms);
          const tl = idx === 0 ? "Now" : dt.toLocaleTimeString([], { hour: "numeric" }).replace(" ", "");
          return (
            <div key={h.ms} style={{ scrollSnapAlign: "center", flexShrink: 0, width: 64, textAlign: "center", padding: "8px 4px", borderRadius: 12, background: idx === 0 ? C.adim : "transparent", border: `1px solid ${idx === 0 ? C.accent : "transparent"}` }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: idx === 0 ? C.accent : C.muted, marginBottom: 5 }}>{tl}</div>
              <div style={{ fontSize: 23, lineHeight: 1, marginBottom: 5 }}>{hi.icon}</div>
              <div style={{ fontSize: 14, fontWeight: 800, color: C.text }}>{h.feels}°</div>
              <div style={{ fontSize: 8.5, fontWeight: 600, color: C.muted, marginTop: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>{weatherFromCode(h.code).label}</div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
