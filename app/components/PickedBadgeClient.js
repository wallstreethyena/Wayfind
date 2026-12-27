"use client";
// app/components/PickedBadgeClient.js: URL selector and copy boxes for
// /picked-by-wayfind. Parsing and snippet HTML stay in lib/pickedByWayfind.js.
import { useEffect, useMemo, useState } from "react";
import {
  PICKED_BADGE_CHECK_API,
  PICKED_BADGE_COPY,
  PICKED_BADGE_DEFAULT_GUIDE,
  PICKED_BADGE_DEFAULT_PLACE,
  PICKED_BADGE_H,
  PICKED_BADGE_W,
  defaultPickedBadgeTarget,
  parsePickedBadgeInput,
  pickedBadgeEmbedHtml,
  pickedBadgeHref,
} from "../../lib/pickedByWayfind";

const S = {
  box: {
    background: "#0b121b",
    border: "1px solid #26313b",
    borderRadius: 16,
    padding: 18,
    marginTop: 22,
  },
  label: {
    display: "block",
    fontSize: 12,
    fontWeight: 800,
    color: "#f6a36c",
    textTransform: "uppercase",
    letterSpacing: "0.1em",
    marginBottom: 8,
  },
  form: { display: "flex", flexWrap: "wrap", gap: 10 },
  input: {
    flex: "1 1 260px",
    minHeight: 46,
    padding: "10px 14px",
    borderRadius: 12,
    border: "1px solid #2f3c4a",
    background: "#040810",
    color: "#ffffff",
    fontSize: 16,
    lineHeight: 1.4,
    boxSizing: "border-box",
  },
  btn: {
    minHeight: 46,
    padding: "0 20px",
    borderRadius: 999,
    border: 0,
    background: "#F97316",
    color: "#0D1117",
    fontWeight: 800,
    fontSize: 14.5,
    cursor: "pointer",
  },
  hint: { margin: "10px 0 0", fontSize: 13, color: "#9aa6b3", lineHeight: 1.5 },
  error: { margin: "10px 0 0", fontSize: 13.5, color: "#FCA5A5", fontWeight: 600 },
  examples: { display: "flex", flexWrap: "wrap", gap: 10, marginTop: 12 },
  example: {
    display: "inline-flex",
    alignItems: "center",
    minHeight: 40,
    padding: "0 14px",
    borderRadius: 999,
    border: "1px solid #f6a36c",
    color: "#fde2c9",
    fontSize: 13.5,
    fontWeight: 750,
    textDecoration: "none",
    background: "transparent",
    cursor: "pointer",
  },
  dest: { margin: "16px 0 0", fontSize: 14, color: "#c3ccd5", lineHeight: 1.55, overflowWrap: "anywhere" },
  destLink: { color: "#fde68a", fontWeight: 700 },
  themeRow: { display: "flex", flexWrap: "wrap", gap: 8, margin: "18px 0 12px" },
  themeBtn: {
    minHeight: 40,
    padding: "0 14px",
    borderRadius: 999,
    border: "1px solid #2f3c4a",
    background: "#040810",
    color: "#e2e8f0",
    fontWeight: 750,
    fontSize: 13.5,
    cursor: "pointer",
  },
  themeOn: { borderColor: "#F97316", color: "#ffffff", background: "rgba(249, 115, 22, 0.16)" },
  previewDark: {
    background: "#040810",
    border: "1px solid #1e293b",
    borderRadius: 12,
    padding: 20,
    display: "flex",
    justifyContent: "center",
    margin: "0 0 14px",
  },
  previewLight: {
    background: "#F8FAFC",
    border: "1px solid #CBD5E1",
    borderRadius: 12,
    padding: 20,
    display: "flex",
    justifyContent: "center",
    margin: "0 0 14px",
  },
  code: {
    display: "block",
    width: "100%",
    boxSizing: "border-box",
    minHeight: 96,
    resize: "vertical",
    background: "#040810",
    color: "#e2e8f0",
    border: "1px solid #26313b",
    borderRadius: 10,
    padding: 12,
    fontSize: 16,
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
    lineHeight: 1.45,
    marginTop: 6,
  },
  row: { display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10, marginTop: 10 },
  ok: { fontSize: 13, color: "#86EFAC" },
};

function readPlaceQuery() {
  try {
    return new URLSearchParams(window.location.search).get("place") || "";
  } catch {
    return "";
  }
}

export default function PickedBadgeClient({ siteUrl, guideSlugs }) {
  const fallback = defaultPickedBadgeTarget(guideSlugs);
  const [query, setQuery] = useState(PICKED_BADGE_DEFAULT_PLACE);
  // `applied` is the link the visitor asked a badge for (the example, the
  // ?place= in the address, or a submitted form). Typing alone asks nothing.
  const [applied, setApplied] = useState(PICKED_BADGE_DEFAULT_PLACE);
  // The server's answer for one place: { key, status: "yes" | "no" | "error" }.
  // The code box only renders on "yes" (lib/pickedByWayfind.js checkPickedBadgeTarget).
  const [checked, setChecked] = useState(null);
  const [theme, setTheme] = useState("dark");
  const [feedback, setFeedback] = useState("");
  const [copyState, setCopyState] = useState("");

  useEffect(() => {
    const asked = readPlaceQuery();
    if (asked) {
      setQuery(asked);
      setApplied(asked);
    }
  }, []);

  const target = useMemo(() => {
    const parsed = parsePickedBadgeInput(applied, guideSlugs);
    return parsed || null;
  }, [applied, guideSlugs]);

  // A guide is checked against the published list the page was built with.
  // A place is checked on the server: a well formed link is not proof that
  // Wayfind features it.
  const checkKey = target && target.kind === "place" ? target.slug : "";
  useEffect(() => {
    if (!checkKey) return undefined;
    let cancelled = false;
    setChecked(null);
    fetch(PICKED_BADGE_CHECK_API + "?place=" + encodeURIComponent(checkKey), { headers: { accept: "application/json" } })
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => {
        if (cancelled) return;
        const status = body && body.ok === true ? "yes" : body && body.reason === "not_public" ? "no" : body && body.reason === "invalid" ? "no" : "error";
        setChecked({ key: checkKey, status });
      })
      .catch(() => {
        if (!cancelled) setChecked({ key: checkKey, status: "error" });
      });
    return () => {
      cancelled = true;
    };
  }, [checkKey]);
  const placeStatus = checkKey ? (checked && checked.key === checkKey ? checked.status : "pending") : "";
  // Our own example place is shown before the answer arrives (so the page
  // reads without scripts), and is hidden like any other the moment the
  // server says it has no public page.
  const isExample = !!fallback && !!target && target.kind === fallback.kind && target.id === fallback.id;
  const verified = !!target && (target.kind === "guide" || placeStatus === "yes" || (isExample && placeStatus !== "no"));

  const active = target || fallback;
  const code = pickedBadgeEmbedHtml({ siteUrl, target: active, theme });
  const href = pickedBadgeHref(siteUrl, active);
  const codeId = "picked-badge-code";

  function applyQuery(next) {
    setQuery(next);
    setApplied(next);
    setFeedback("");
    setCopyState("");
    try {
      const url = new URL(window.location.href);
      if (next) url.searchParams.set("place", next);
      else url.searchParams.delete("place");
      window.history.replaceState({}, "", url.pathname + url.search);
    } catch {
      /* ignore */
    }
  }

  function handleSubmit(e) {
    e.preventDefault();
    const parsed = parsePickedBadgeInput(query, guideSlugs);
    if (!parsed) {
      setFeedback(PICKED_BADGE_COPY.invalid);
      return;
    }
    applyQuery(query.trim());
  }

  function copy() {
    const el = document.getElementById(codeId);
    let copied = false;
    if (el) {
      el.focus();
      el.select();
      try {
        el.setSelectionRange(0, code.length);
      } catch {
        /* older iOS */
      }
      try {
        copied = document.execCommand("copy") === true;
      } catch {
        copied = false;
      }
    }
    setCopyState(copied ? PICKED_BADGE_COPY.copied : PICKED_BADGE_COPY.copyFallback);
  }

  return (
    <div style={S.box} data-picked-badge-builder="">
      <label htmlFor="wf-picked-badge-input" style={S.label}>
        {PICKED_BADGE_COPY.finderLabel}
      </label>
      <form onSubmit={handleSubmit} style={S.form}>
        <input
          id="wf-picked-badge-input"
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (feedback) setFeedback("");
          }}
          placeholder={PICKED_BADGE_COPY.finderPlaceholder}
          style={S.input}
          autoComplete="off"
        />
        <button type="submit" style={S.btn}>
          {PICKED_BADGE_COPY.finderButton}
        </button>
      </form>
      <p style={S.hint}>{PICKED_BADGE_COPY.finderHint}</p>
      <div style={S.examples}>
        <button type="button" style={S.example} onClick={() => applyQuery(PICKED_BADGE_DEFAULT_PLACE)}>
          {PICKED_BADGE_COPY.examplePlace}
        </button>
        <button
          type="button"
          style={S.example}
          onClick={() => applyQuery("/guides/" + PICKED_BADGE_DEFAULT_GUIDE)}
        >
          {PICKED_BADGE_COPY.exampleGuide}
        </button>
      </div>
      {feedback ? (
        <p role="alert" style={S.error}>
          {feedback}
        </p>
      ) : null}
      {target && placeStatus === "pending" && !isExample ? (
        <p role="status" style={S.hint} data-picked-badge-state="checking">
          {PICKED_BADGE_COPY.checking}
        </p>
      ) : null}
      {target && (placeStatus === "no" || (placeStatus === "error" && !isExample)) ? (
        <p role="alert" style={S.error} data-picked-badge-state={placeStatus === "no" ? "not-public" : "unavailable"}>
          {placeStatus === "no" ? PICKED_BADGE_COPY.notPublic : PICKED_BADGE_COPY.unavailable}
        </p>
      ) : null}
      {verified ? (
        <>
          <p style={S.dest}>
            {PICKED_BADGE_COPY.destination}{" "}
            <a href={active.path} style={S.destLink}>
              {href.split("?")[0]}
            </a>
          </p>

          <div style={S.themeRow} role="group" aria-label="Badge style">
            <button
              type="button"
              style={{ ...S.themeBtn, ...(theme === "dark" ? S.themeOn : null) }}
              onClick={() => setTheme("dark")}
            >
              {PICKED_BADGE_COPY.darkLabel}
            </button>
            <button
              type="button"
              style={{ ...S.themeBtn, ...(theme === "light" ? S.themeOn : null) }}
              onClick={() => setTheme("light")}
            >
              {PICKED_BADGE_COPY.lightLabel}
            </button>
          </div>

          <div style={theme === "light" ? S.previewLight : S.previewDark}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={`/api/picked-by-wayfind?theme=${theme}`}
              alt={theme === "light" ? PICKED_BADGE_COPY.previewLight : PICKED_BADGE_COPY.previewDark}
              width={PICKED_BADGE_W}
              height={PICKED_BADGE_H}
              style={{ maxWidth: "100%", height: "auto" }}
            />
          </div>

          <label htmlFor={codeId} style={{ ...S.label, display: "block" }}>
            {PICKED_BADGE_COPY.snippetLabel}
          </label>
          <textarea id={codeId} readOnly value={code} style={S.code} onFocus={(e) => e.target.select()} />
          <div style={S.row}>
            <button type="button" onClick={copy} style={S.btn}>
              {PICKED_BADGE_COPY.copyButton}
            </button>
            <span role="status" aria-live="polite" style={S.ok}>
              {copyState}
            </span>
          </div>
        </>
      ) : null}
    </div>
  );
}
