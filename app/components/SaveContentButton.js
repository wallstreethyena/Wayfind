"use client";

import { useContentCardActions } from "../../lib/contentCardActions";

function Heart({ filled }) {
  return (
    <svg viewBox="0 0 24 24" width="16" height="16" fill={filled ? "currentColor" : "none"} stroke="currentColor"
      strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
      style={{ display: "block", flex: "0 0 auto" }}>
      <path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.6l-1-1a5.5 5.5 0 0 0-7.8 7.8l1 1L12 21l7.8-7.6 1-1a5.5 5.5 0 0 0 0-7.8Z" />
    </svg>
  );
}

export default function SaveContentButton({ id, type, title, image, url, legacySaveId }) {
  const actions = useContentCardActions(id ? { id, type, title, legacySaveId, image: image || null, url: url || null } : null);
  if (!id) return null;
  return (
    <button
      type="button"
      aria-pressed={actions.saved}
      onClick={actions.toggleSave}
      style={{
        display: "inline-flex", alignItems: "center", justifyContent: "center", gap: 8,
        padding: "11px 18px", borderRadius: 999, cursor: "pointer",
        font: "inherit", fontSize: 14, fontWeight: 800, lineHeight: 1,
        background: actions.saved ? "#F97316" : "transparent",
        color: actions.saved ? "#0D1117" : "#F1F5F9",
        border: actions.saved ? "1.5px solid #F97316" : "1.5px solid #2D3748",
        WebkitTapHighlightColor: "transparent",
      }}
    >
      <Heart filled={actions.saved} />
      <span>{actions.saved ? "Saved" : "Save"}</span>
    </button>
  );
}
