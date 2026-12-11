"use client";
// app/components/PressCopySnippet.js — click to copy editorial citation and
// HTML resource link card for /press. Uses visible textarea select +
// document.execCommand("copy"), matching app/components/BadgeCopyBox.js
// (navigator.clipboard stays reserved for the unified share chooser).
import { useState } from "react";

const S = {
  card: {
    background: "#0b121b",
    border: "1px solid #26313b",
    borderRadius: 14,
    padding: 18,
    display: "flex",
    flexDirection: "column",
    gap: 10,
  },
  audience: {
    margin: 0,
    fontSize: 11,
    fontWeight: 800,
    letterSpacing: "0.12em",
    textTransform: "uppercase",
    color: "#f6a36c",
  },
  title: {
    margin: 0,
    fontSize: 17,
    fontWeight: 750,
    color: "#ffffff",
    lineHeight: 1.3,
  },
  desc: {
    margin: 0,
    fontSize: 14,
    color: "#afbac6",
    lineHeight: 1.5,
  },
  tabs: {
    display: "flex",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 2,
  },
  tab: (active) => ({
    minHeight: 40,
    padding: "0 14px",
    borderRadius: 999,
    border: active ? "1px solid #F97316" : "1px solid #26313b",
    background: active ? "rgba(249,115,22,0.16)" : "#111924",
    color: active ? "#fde2c9" : "#c3ccd5",
    fontSize: 13,
    fontWeight: 700,
    cursor: "pointer",
  }),
  label: {
    display: "block",
    fontSize: 12,
    fontWeight: 750,
    color: "#9aa6b3",
    textTransform: "uppercase",
    letterSpacing: "0.06em",
  },
  box: {
    display: "block",
    width: "100%",
    boxSizing: "border-box",
    minHeight: 84,
    resize: "vertical",
    background: "#040810",
    color: "#e2e8f0",
    border: "1px solid #26313b",
    borderRadius: 10,
    padding: 12,
    fontSize: 16,
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
    lineHeight: 1.45,
  },
  row: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 10,
  },
  btn: {
    minHeight: 44,
    padding: "0 18px",
    borderRadius: 999,
    border: 0,
    background: "#F97316",
    color: "#0D1117",
    fontWeight: 800,
    fontSize: 14,
    cursor: "pointer",
  },
  dataLink: {
    display: "inline-flex",
    alignItems: "center",
    minHeight: 44,
    padding: "0 14px",
    borderRadius: 999,
    border: "1px solid #f6a36c",
    color: "#fde2c9",
    fontSize: 13.5,
    fontWeight: 700,
    textDecoration: "none",
  },
  status: {
    fontSize: 13,
    color: "#86EFAC",
  },
};

const FESTIVE = {
  card: {
    background: "rgba(34,4,9,0.72)",
    border: "1px solid rgba(245,196,81,0.42)",
  },
  audience: { color: "#F5C451" },
  desc: { color: "#f3dccb" },
  box: {
    background: "rgba(20,2,6,0.82)",
    color: "#fff7ee",
    border: "1px solid rgba(245,196,81,0.35)",
  },
  btn: {
    background: "#F5C451",
    color: "#220409",
  },
  dataLink: {
    border: "1px solid rgba(245,196,81,0.65)",
    color: "#ffe9b8",
  },
};

export default function PressCopySnippet({
  id,
  audience,
  title,
  description,
  html,
  plainText,
  csvHref = null,
  jsonHref = null,
  tone = "dark",
}) {
  const [mode, setMode] = useState("html");
  const [status, setStatus] = useState("");
  const fieldId = `press-snippet-${id}`;
  const value = mode === "html" ? html : plainText;
  const festive = tone === "festive";

  function handleCopy() {
    const el = document.getElementById(fieldId);
    let copied = false;
    if (el) {
      el.focus();
      el.select();
      try {
        el.setSelectionRange(0, value.length);
      } catch {
        /* older iOS */
      }
      try {
        copied = document.execCommand("copy") === true;
      } catch {
        copied = false;
      }
    }
    setStatus(
      copied
        ? "Copied. Paste it into your article, calendar, or site."
        : "Selected. Copy with your keyboard or long press."
    );
  }

  return (
    <div style={festive ? { ...S.card, ...FESTIVE.card } : S.card}>
      <p style={festive ? { ...S.audience, ...FESTIVE.audience } : S.audience}>{audience}</p>
      <h3 style={S.title}>{title}</h3>
      <p style={festive ? { ...S.desc, ...FESTIVE.desc } : S.desc}>{description}</p>
      <div style={S.tabs} role="group" aria-label={`Format for ${title}`}>
        <button
          type="button"
          style={S.tab(mode === "html")}
          aria-pressed={mode === "html"}
          onClick={() => {
            setMode("html");
            setStatus("");
          }}
        >
          HTML link
        </button>
        <button
          type="button"
          style={S.tab(mode === "text")}
          aria-pressed={mode === "text"}
          onClick={() => {
            setMode("text");
            setStatus("");
          }}
        >
          Plain text citation
        </button>
      </div>
      <label htmlFor={fieldId} style={S.label}>
        {mode === "html" ? "HTML code" : "Plain text"}
      </label>
      <textarea
        id={fieldId}
        readOnly
        value={value}
        style={festive ? { ...S.box, ...FESTIVE.box } : S.box}
        onFocus={(e) => e.target.select()}
      />
      <div style={S.row}>
        <button type="button" onClick={handleCopy} style={festive ? { ...S.btn, ...FESTIVE.btn } : S.btn}>
          Copy snippet
        </button>
        {csvHref ? (
          <a href={csvHref} download style={festive ? { ...S.dataLink, ...FESTIVE.dataLink } : S.dataLink}>
            Download CSV
          </a>
        ) : null}
        {jsonHref ? (
          <a href={jsonHref} target="_blank" rel="noopener" style={festive ? { ...S.dataLink, ...FESTIVE.dataLink } : S.dataLink}>
            JSON data
          </a>
        ) : null}
        <span role="status" aria-live="polite" style={S.status}>
          {status}
        </span>
      </div>
    </div>
  );
}
