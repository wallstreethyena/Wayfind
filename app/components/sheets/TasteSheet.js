"use client";
import { C, Grabber, SHEET_EASE, sheet, sheetBg } from "../kit";

export default function TasteSheet({ top, onClose, onForget, onTurnOff, onReset }) {
  return (
    <div role="dialog" aria-label="Your taste" onClick={onClose} style={{ ...sheetBg }}>
      <div className="wf-taste-sheet" onClick={(e) => e.stopPropagation()} style={{ ...sheet, maxWidth: 480, maxHeight: "82vh", padding: "6px 18px calc(22px + env(safe-area-inset-bottom))", overscrollBehaviorY: "contain", transition: SHEET_EASE }}>
        <Grabber />
        <div className="wf-taste-body">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, marginBottom: 4 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 7, minWidth: 0 }}>
              <span className="wf-taste-mark" aria-hidden="true">✦</span>
              <div style={{ fontSize: 18, fontWeight: 800, letterSpacing: "-.015em", color: C.text }}>Your taste</div>
            </div>
            <button onClick={onClose} aria-label="Close" style={{ flexShrink: 0, minWidth: 40, minHeight: 40, display: "inline-flex", alignItems: "center", justifyContent: "center", background: "transparent", border: "none", color: C.muted, fontSize: 20, cursor: "pointer" }}>✕</button>
          </div>
          <p style={{ fontSize: 12.5, color: C.muted, lineHeight: 1.5, margin: "0 0 14px" }}>Everything Wayfind has learned from what you like, save, and share. Remove anything, or clear it all.</p>
          {top.length ? (
            <div className="wf-taste-cloud">
              {top.map((c) => (
                <span key={c.dim + "|" + c.label} className={"wf-taste-chip" + (c.w >= 0 ? "" : " is-neg")}>
                  {c.w >= 0 ? null : <span className="wf-taste-chip-neg">not</span>}
                  {c.label}
                  <button onClick={() => onForget(c.dim, c.vals)} aria-label={"Forget " + c.label} className="wf-taste-x">✕</button>
                </span>
              ))}
            </div>
          ) : (
            <p style={{ fontSize: 13, color: C.muted }}>Nothing learned yet. Like, save, and share a few places and your taste shows up here.</p>
          )}
          <div style={{ display: "flex", gap: 9, marginTop: 20 }}>
            <button onClick={onTurnOff} className="wf-taste-btn is-quiet">Turn off</button>
            <button onClick={onReset} className="wf-taste-btn is-danger">Reset</button>
          </div>
        </div>
      </div>
    </div>
  );
}
