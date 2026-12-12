"use client";
// app/components/BadgeOutreachKit.js — editorial "Featured on Wayfind" press
// mention & ready-to-send venue outreach kit on /badge/[id]. Uses visible
// textarea select + document.execCommand("copy") (navigator.clipboard stays
// reserved for the unified share chooser).
import { useState } from "react";

const S = {
  card: {
    background: "#0b121b",
    border: "1px solid #26313b",
    borderRadius: 14,
    padding: 18,
    margin: "18px 0 0",
  },
  kicker: {
    margin: "0 0 6px",
    fontSize: 11.5,
    fontWeight: 800,
    letterSpacing: "0.12em",
    textTransform: "uppercase",
    color: "#f6a36c",
  },
  title: {
    margin: "0 0 6px",
    fontSize: 18,
    fontWeight: 800,
    color: "#ffffff",
    lineHeight: 1.3,
  },
  desc: {
    margin: "0 0 12px",
    fontSize: 14,
    color: "#afbac6",
    lineHeight: 1.55,
  },
  tabs: {
    display: "flex",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 12,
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
    marginBottom: 6,
  },
  box: {
    display: "block",
    width: "100%",
    boxSizing: "border-box",
    minHeight: 88,
    resize: "vertical",
    background: "#040810",
    color: "#e2e8f0",
    border: "1px solid #26313b",
    borderRadius: 10,
    padding: 12,
    fontSize: 15,
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
    lineHeight: 1.45,
  },
  row: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 10,
    marginTop: 12,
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
  linkBtn: {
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

export default function BadgeOutreachKit({
  venueName,
  htmlMention,
  plainMention,
  outreachBody,
  mailtoHref,
  gmailHref,
}) {
  const [mode, setMode] = useState("html");
  const [status, setStatus] = useState("");
  const fieldId = "wf-venue-kit-text";
  const value = mode === "html" ? htmlMention : mode === "plain" ? plainMention : outreachBody;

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
        ? "Copied. Ready to paste into your press page, bio, or email."
        : "Selected. Copy with your keyboard or long press."
    );
  }

  return (
    <section style={S.card} aria-labelledby="wf-venue-kit-h" data-venue-editorial-kit="">
      <p style={S.kicker}>Press Page &amp; Bio Kit</p>
      <h2 id="wf-venue-kit-h" style={S.title}>
        Text mention &amp; shareable owner kit for {venueName}
      </h2>
      <p style={S.desc}>
        Prefer a clean text credit on your Press page, About section, or social bio, or want to send this verified badge link to your web developer or marketing team? Pick a format below.
      </p>
      <div style={S.tabs} role="group" aria-label={`Mention formats for ${venueName}`}>
        <button
          type="button"
          style={S.tab(mode === "html")}
          aria-pressed={mode === "html"}
          onClick={() => {
            setMode("html");
            setStatus("");
          }}
        >
          HTML press mention
        </button>
        <button
          type="button"
          style={S.tab(mode === "plain")}
          aria-pressed={mode === "plain"}
          onClick={() => {
            setMode("plain");
            setStatus("");
          }}
        >
          Bio / plain text
        </button>
        <button
          type="button"
          style={S.tab(mode === "email")}
          aria-pressed={mode === "email"}
          onClick={() => {
            setMode("email");
            setStatus("");
          }}
        >
          Send to web team
        </button>
      </div>
      <label htmlFor={fieldId} style={S.label}>
        {mode === "html" ? "Editorial HTML link" : mode === "plain" ? "Plain text mention" : "Ready to send email note"}
      </label>
      <textarea
        id={fieldId}
        readOnly
        value={value}
        style={mode === "email" ? { ...S.box, minHeight: 168 } : S.box}
        onFocus={(e) => e.target.select()}
      />
      <div style={S.row}>
        <button type="button" onClick={handleCopy} style={S.btn}>
          Copy text
        </button>
        <a href={gmailHref} target="_blank" rel="noopener noreferrer" style={S.linkBtn}>
          Open in Gmail
        </a>
        <a href={mailtoHref} style={S.linkBtn}>
          Email web team
        </a>
        <span role="status" aria-live="polite" style={S.status}>
          {status}
        </span>
      </div>
    </section>
  );
}
