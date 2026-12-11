"use client";
// app/components/BadgeCopyBox.js — one badge style on /badge/[id]: the live
// preview, the exact code to paste, and a Copy button. The code is built on
// the server (lib/topRatedBadge.js badgeEmbedHtml) and only displayed here.
import { useState } from "react";

const S = {
  card: { background: "#0b121b", border: "1px solid #26313b", borderRadius: 14, padding: 18, margin: "0 0 16px" },
  headRow: { display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8, margin: "0 0 10px" },
  label: { fontSize: 12, fontWeight: 800, color: "#9aa6b3", textTransform: "uppercase", letterSpacing: "0.06em", margin: 0 },
  pill: { fontSize: 11.5, fontWeight: 700, color: "#f6a36c", background: "rgba(249, 115, 22, 0.12)", border: "1px solid rgba(249, 115, 22, 0.35)", borderRadius: 999, padding: "3px 10px" },
  previewDark: { background: "#040810", border: "1px solid #1e293b", borderRadius: 12, padding: 20, display: "flex", justifyContent: "center", margin: "0 0 14px" },
  previewLight: { background: "#F8FAFC", border: "1px solid #CBD5E1", borderRadius: 12, padding: 20, display: "flex", justifyContent: "center", margin: "0 0 14px" },
  code: { display: "block", width: "100%", boxSizing: "border-box", minHeight: 96, resize: "vertical", background: "#040810", color: "#e2e8f0", border: "1px solid #26313b", borderRadius: 10, padding: 12, fontSize: 16, fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace", lineHeight: 1.45, marginTop: 6 },
  row: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, marginTop: 10 },
  btn: { padding: "0 18px", borderRadius: 999, border: 0, background: "#F97316", color: "#0D1117", fontWeight: 800, fontSize: 14, cursor: "pointer", minHeight: 44 },
  ok: { fontSize: 13, color: "#86EFAC" },
};

export default function BadgeCopyBox({ title, theme, imgSrc, alt, code }) {
  const [state, setState] = useState("");
  const id = "badge-code-" + theme;
  // Copies from the visible code box itself (select + copy, inside the tap).
  // Deliberately not navigator.clipboard: that transport is reserved for the
  // share chooser and coupon copy (scripts/test-unified-share-flow.mjs).
  function copy() {
    const el = document.getElementById(id);
    let copied = false;
    if (el) {
      el.focus();
      el.select();
      try { el.setSelectionRange(0, code.length); } catch { /* older iOS */ }
      try { copied = document.execCommand("copy") === true; } catch { copied = false; }
    }
    setState(copied ? "Copied! Now paste it into your website." : "Code selected. Copy it with your keyboard or long press.");
  }
  return (
    <div style={S.card}>
      <div style={S.headRow}>
        <p style={S.label}>{title}</p>
        <span style={S.pill}>Zero JS &middot; 220&times;80 SVG</span>
      </div>
      <div style={theme === "light" ? S.previewLight : S.previewDark}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={imgSrc} alt={alt} width={220} height={80} style={{ maxWidth: "100%", height: "auto" }} />
      </div>
      <label htmlFor={id} style={{ ...S.label, display: "block" }}>HTML code to paste</label>
      <textarea id={id} readOnly value={code} style={S.code} onFocus={(e) => e.target.select()} />
      <div style={S.row}>
        <button type="button" onClick={copy} style={S.btn}>Copy code</button>
        <span role="status" aria-live="polite" style={S.ok}>{state}</span>
      </div>
    </div>
  );
}
