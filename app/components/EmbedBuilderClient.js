"use client";
// app/components/EmbedBuilderClient.js — zero-network interactive builder on
// /embed for Florida Data Stat Cards (2027 Free Things Index) and Verified
// Florida Event Organizer Cards. Uses visible textarea select +
// document.execCommand("copy") (navigator.clipboard stays reserved for the
// unified share chooser).
import { useMemo, useState } from "react";
import { SITE_URL } from "../../lib/site";
import {
  EVENT_CARD_H,
  EVENT_CARD_W,
  FREE_INDEX_PUBLIC_CSV,
  FREE_INDEX_PUBLIC_JSON,
  STAT_CARD_H,
  STAT_CARD_W,
  buildOrganizerEventEmbedSnippets,
  buildStatCardEmbedSnippets,
  slugifyCity,
} from "../../lib/trustEmbed";

const FEATURED_CITIES = [
  "Sarasota",
  "Tampa",
  "St. Petersburg",
  "Venice",
  "Bradenton",
  "Orlando",
  "Fort Lauderdale",
  "Key West",
  "Miami",
];

const S = {
  shell: {
    background: "#0b121b",
    border: "1px solid #26313b",
    borderRadius: 16,
    padding: 20,
    marginTop: 18,
  },
  modeTabs: {
    display: "flex",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 18,
  },
  modeBtn: (active) => ({
    minHeight: 44,
    padding: "0 16px",
    borderRadius: 999,
    border: active ? "1px solid #F97316" : "1px solid #2a3748",
    background: active ? "#F97316" : "#111924",
    color: active ? "#0D1117" : "#edf0f2",
    fontSize: 14,
    fontWeight: 800,
    cursor: "pointer",
  }),
  controls: {
    display: "grid",
    gridTemplateColumns: "minmax(0, 1fr) auto",
    gap: 12,
    alignItems: "end",
    marginBottom: 14,
  },
  label: {
    display: "block",
    fontSize: 11.5,
    fontWeight: 800,
    letterSpacing: "0.1em",
    textTransform: "uppercase",
    color: "#f6a36c",
    marginBottom: 6,
  },
  input: {
    width: "100%",
    boxSizing: "border-box",
    minHeight: 46,
    padding: "10px 14px",
    borderRadius: 12,
    border: "1px solid #2f3c4a",
    background: "#040810",
    color: "#ffffff",
    fontSize: 16,
  },
  chipRow: {
    display: "flex",
    flexWrap: "wrap",
    gap: 6,
    marginBottom: 16,
  },
  chip: (active) => ({
    minHeight: 36,
    padding: "0 12px",
    borderRadius: 999,
    border: active ? "1px solid #F97316" : "1px solid #26313b",
    background: active ? "rgba(249,115,22,0.18)" : "#040810",
    color: active ? "#fde2c9" : "#c3ccd5",
    fontSize: 13,
    fontWeight: 700,
    cursor: "pointer",
  }),
  previewBox: (theme) => ({
    background: theme === "light" ? "#F1F5F9" : "#040810",
    border: theme === "light" ? "1px solid #CBD5E1" : "1px solid #1e293b",
    borderRadius: 14,
    padding: 18,
    display: "flex",
    flexDirection: "column",
    alignItems: "center",
    gap: 8,
    marginBottom: 16,
  }),
  previewCaption: (theme) => ({
    margin: 0,
    fontSize: 12.5,
    color: theme === "light" ? "#334155" : "#9aa6b3",
    textAlign: "center",
  }),
  subTabs: {
    display: "flex",
    flexWrap: "wrap",
    gap: 8,
    marginBottom: 10,
  },
  subTab: (active) => ({
    minHeight: 40,
    padding: "0 13px",
    borderRadius: 999,
    border: active ? "1px solid #F97316" : "1px solid #26313b",
    background: active ? "rgba(249,115,22,0.16)" : "#111924",
    color: active ? "#fde2c9" : "#c3ccd5",
    fontSize: 13,
    fontWeight: 700,
    cursor: "pointer",
  }),
  textarea: {
    display: "block",
    width: "100%",
    boxSizing: "border-box",
    minHeight: 112,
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
  actions: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 10,
    marginTop: 12,
  },
  copyBtn: {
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
  eventList: {
    listStyle: "none",
    margin: "10px 0 14px",
    padding: 0,
    display: "grid",
    gap: 8,
  },
  eventRow: (active) => ({
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
    padding: "10px 12px",
    borderRadius: 12,
    border: active ? "1px solid #F97316" : "1px solid #1e293b",
    background: active ? "rgba(249,115,22,0.12)" : "#040810",
  }),
  eventName: {
    margin: 0,
    fontSize: 14.5,
    fontWeight: 750,
    color: "#ffffff",
  },
  eventMeta: {
    margin: "2px 0 0",
    fontSize: 12.5,
    color: "#9aa6b3",
  },
  pickBtn: {
    minHeight: 38,
    padding: "0 12px",
    borderRadius: 999,
    border: "1px solid #f6a36c",
    background: "transparent",
    color: "#fde2c9",
    fontSize: 13,
    fontWeight: 700,
    cursor: "pointer",
  },
};

export default function EmbedBuilderClient({ summary, cities, events, initialCity = "" }) {
  const [tool, setTool] = useState("data-card");
  const [theme, setTheme] = useState("dark");
  const [selectedCity, setSelectedCity] = useState(initialCity);
  const [dataFormat, setDataFormat] = useState("figure");
  const [eventQuery, setEventQuery] = useState("");
  const [selectedEventSlug, setSelectedEventSlug] = useState(events[0]?.slug || "");
  const [eventFormat, setEventFormat] = useState("figure");
  const [status, setStatus] = useState("");

  const modelStub = useMemo(
    () => ({
      asOf: summary.asOf,
      totalFree: summary.totalFree,
      cityCount: summary.cityCount,
      statewideFreeSharePct: summary.statewideFreeSharePct,
      topCities: cities.slice(0, 3),
      cities,
    }),
    [summary, cities]
  );

  const dataSnippets = useMemo(
    () =>
      buildStatCardEmbedSnippets({
        siteUrl: SITE_URL,
        model: modelStub,
        cityQuery: selectedCity,
        theme,
      }),
    [modelStub, selectedCity, theme]
  );

  const matchingEvents = useMemo(() => {
    const q = eventQuery.trim().toLowerCase();
    if (!q) return events.slice(0, 6);
    const tokens = q.split(/\s+/).filter(Boolean);
    return events
      .filter((e) => {
        const hay = `${e.name} ${e.city} ${e.slug}`.toLowerCase();
        return tokens.every((tok) => hay.includes(tok));
      })
      .slice(0, 6);
  }, [events, eventQuery]);

  const activeEvent = useMemo(
    () => events.find((e) => e.slug === selectedEventSlug) || matchingEvents[0] || events[0] || null,
    [events, selectedEventSlug, matchingEvents]
  );

  const eventSnippets = useMemo(
    () =>
      buildOrganizerEventEmbedSnippets({
        siteUrl: SITE_URL,
        event: activeEvent,
        theme,
      }),
    [activeEvent, theme]
  );

  const codeFieldId = tool === "data-card" ? "wf-embed-data-code" : "wf-embed-event-code";
  const codeValue =
    tool === "data-card"
      ? dataFormat === "figure"
        ? dataSnippets.figureHtml
        : dataFormat === "html"
          ? dataSnippets.editorialHtml
          : dataFormat === "markdown"
            ? dataSnippets.markdown
            : dataSnippets.plainText
      : eventFormat === "figure"
        ? eventSnippets.figureHtml
        : eventFormat === "html"
          ? eventSnippets.htmlLink
          : eventSnippets.plainText;

  function copyCode() {
    const el = document.getElementById(codeFieldId);
    let copied = false;
    if (el) {
      el.focus();
      el.select();
      try {
        el.setSelectionRange(0, codeValue.length);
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
        ? "Copied. Paste straight into WordPress, Substack, Squarespace, or your CMS."
        : "Selected. Copy with your keyboard or long press."
    );
  }

  const dataPreviewSrc = `/api/embed/stat-card?dataset=free-things-2027&theme=${theme}${
    dataSnippets.city ? `&city=${encodeURIComponent(slugifyCity(dataSnippets.city))}` : ""
  }`;
  const eventPreviewSrc = activeEvent
    ? `/api/embed/stat-card?dataset=event&slug=${encodeURIComponent(activeEvent.slug)}&theme=${theme}`
    : `/api/embed/stat-card?dataset=event&theme=${theme}`;

  return (
    <div style={S.shell} data-embed-builder="">
      <div style={S.modeTabs} role="tablist" aria-label="Choose embeddable Wayfind asset">
        <button
          type="button"
          role="tab"
          aria-selected={tool === "data-card"}
          style={S.modeBtn(tool === "data-card")}
          onClick={() => {
            setTool("data-card");
            setStatus("");
          }}
        >
          Florida City Data Cards (2027)
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={tool === "event-card"}
          style={S.modeBtn(tool === "event-card")}
          onClick={() => {
            setTool("event-card");
            setStatus("");
          }}
        >
          Verified Event Organizer Cards
        </button>
      </div>

      {tool === "data-card" ? (
        <>
          <div style={S.controls}>
            <div>
              <label htmlFor="wf-embed-city-select" style={S.label}>
                Select Florida city or statewide summary ({cities.length} ranked cities)
              </label>
              <select
                id="wf-embed-city-select"
                value={selectedCity}
                onChange={(e) => {
                  setSelectedCity(e.target.value);
                  setStatus("");
                }}
                style={S.input}
              >
                <option value="">Statewide Florida Summary ({summary.totalFree} free across {summary.cityCount} cities)</option>
                {cities.map((c) => (
                  <option key={c.city} value={slugifyCity(c.city)}>
                    #{c.rank} {c.city}, FL ({c.freeTotal} free, {c.freeSharePct}% share)
                  </option>
                ))}
              </select>
            </div>
            <div>
              <span style={S.label}>Card style</span>
              <div style={{ display: "flex", gap: 6 }}>
                <button
                  type="button"
                  style={S.chip(theme === "dark")}
                  aria-pressed={theme === "dark"}
                  onClick={() => setTheme("dark")}
                >
                  Dark
                </button>
                <button
                  type="button"
                  style={S.chip(theme === "light")}
                  aria-pressed={theme === "light"}
                  onClick={() => setTheme("light")}
                >
                  Light
                </button>
              </div>
            </div>
          </div>

          <div style={S.chipRow} aria-label="Quick city picks">
            <button
              type="button"
              style={S.chip(selectedCity === "")}
              onClick={() => {
                setSelectedCity("");
                setStatus("");
              }}
            >
              All Florida
            </button>
            {FEATURED_CITIES.map((name) => {
              const slug = slugifyCity(name);
              return (
                <button
                  key={slug}
                  type="button"
                  style={S.chip(selectedCity === slug)}
                  onClick={() => {
                    setSelectedCity(slug);
                    setStatus("");
                  }}
                >
                  {name}
                </button>
              );
            })}
          </div>

          <div style={S.previewBox(theme)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={dataPreviewSrc}
              alt={dataSnippets.city ? `${dataSnippets.city} Florida Free Things Index 2027 stat card` : "Florida Free Things Index 2027 stat card"}
              width={STAT_CARD_W}
              height={STAT_CARD_H}
              style={{ maxWidth: "100%", height: "auto", display: "block" }}
            />
            <p style={S.previewCaption(theme)}>
              Live zero JavaScript SVG graphic ({STAT_CARD_W}&times;{STAT_CARD_H}) with canonical Wayfind source attribution.
            </p>
          </div>

          <div style={S.subTabs} role="group" aria-label="Embed snippet format">
            <button type="button" style={S.subTab(dataFormat === "figure")} aria-pressed={dataFormat === "figure"} onClick={() => { setDataFormat("figure"); setStatus(""); }}>
              HTML stat card embed
            </button>
            <button type="button" style={S.subTab(dataFormat === "html")} aria-pressed={dataFormat === "html"} onClick={() => { setDataFormat("html"); setStatus(""); }}>
              Editorial HTML link
            </button>
            <button type="button" style={S.subTab(dataFormat === "markdown")} aria-pressed={dataFormat === "markdown"} onClick={() => { setDataFormat("markdown"); setStatus(""); }}>
              Markdown
            </button>
            <button type="button" style={S.subTab(dataFormat === "plain")} aria-pressed={dataFormat === "plain"} onClick={() => { setDataFormat("plain"); setStatus(""); }}>
              AP plain text
            </button>
          </div>
        </>
      ) : (
        <>
          <div style={S.controls}>
            <div>
              <label htmlFor="wf-embed-event-search" style={S.label}>
                Search verified Florida events ({events.length} verified listings)
              </label>
              <input
                id="wf-embed-event-search"
                type="search"
                value={eventQuery}
                onChange={(e) => setEventQuery(e.target.value)}
                placeholder="Search parade, festival, city, or venue..."
                style={S.input}
                autoComplete="off"
              />
            </div>
            <div>
              <span style={S.label}>Card style</span>
              <div style={{ display: "flex", gap: 6 }}>
                <button
                  type="button"
                  style={S.chip(theme === "dark")}
                  aria-pressed={theme === "dark"}
                  onClick={() => setTheme("dark")}
                >
                  Dark
                </button>
                <button
                  type="button"
                  style={S.chip(theme === "light")}
                  aria-pressed={theme === "light"}
                  onClick={() => setTheme("light")}
                >
                  Light
                </button>
              </div>
            </div>
          </div>

          <ul style={S.eventList} aria-label="Matching verified Florida events">
            {matchingEvents.map((ev) => {
              const active = activeEvent && activeEvent.slug === ev.slug;
              return (
                <li key={ev.slug} style={S.eventRow(active)}>
                  <div>
                    <p style={S.eventName}>{ev.name}</p>
                    <p style={S.eventMeta}>
                      {ev.city}, FL{ev.start_date ? ` · ${ev.start_date}` : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    style={S.pickBtn}
                    onClick={() => {
                      setSelectedEventSlug(ev.slug);
                      setStatus("");
                    }}
                  >
                    {active ? "Selected" : "Use event"}
                  </button>
                </li>
              );
            })}
          </ul>

          <div style={S.previewBox(theme)}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={eventPreviewSrc}
              alt={activeEvent ? `${activeEvent.name} verified event card` : "Wayfind verified Florida event card"}
              width={EVENT_CARD_W}
              height={EVENT_CARD_H}
              style={{ maxWidth: "100%", height: "auto", display: "block" }}
            />
            <p style={S.previewCaption(theme)}>
              Links directly to{" "}
              <a href={eventSnippets.eventUrl} style={{ color: theme === "light" ? "#C2410C" : "#fde68a", fontWeight: 700 }}>
                {eventSnippets.eventUrl}
              </a>
            </p>
          </div>

          <div style={S.subTabs} role="group" aria-label="Event embed snippet format">
            <button type="button" style={S.subTab(eventFormat === "figure")} aria-pressed={eventFormat === "figure"} onClick={() => { setEventFormat("figure"); setStatus(""); }}>
              HTML event card
            </button>
            <button type="button" style={S.subTab(eventFormat === "html")} aria-pressed={eventFormat === "html"} onClick={() => { setEventFormat("html"); setStatus(""); }}>
              HTML resource link
            </button>
            <button type="button" style={S.subTab(eventFormat === "plain")} aria-pressed={eventFormat === "plain"} onClick={() => { setEventFormat("plain"); setStatus(""); }}>
              Press release text
            </button>
          </div>
        </>
      )}

      <label htmlFor={codeFieldId} style={S.label}>
        Ready to paste snippet
      </label>
      <textarea
        id={codeFieldId}
        readOnly
        value={codeValue}
        style={S.textarea}
        onFocus={(e) => e.target.select()}
      />

      <div style={S.actions}>
        <button type="button" onClick={copyCode} style={S.copyBtn}>
          Copy snippet
        </button>
        {tool === "data-card" ? (
          <>
            <a href={FREE_INDEX_PUBLIC_CSV} download style={S.dataLink}>
              Download CSV
            </a>
            <a href={FREE_INDEX_PUBLIC_JSON} target="_blank" rel="noopener" style={S.dataLink}>
              JSON API
            </a>
          </>
        ) : (
          <a href="/press#submit-event" style={S.dataLink}>
            Submit another event (free)
          </a>
        )}
        <span role="status" aria-live="polite" style={S.status}>
          {status}
        </span>
      </div>
    </div>
  );
}
