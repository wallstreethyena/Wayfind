"use client";
// app/components/EventSubmitKitClient.js — zero-DB-write interactive Florida
// event submission & verification kit on /press#submit-event. Uses visible
// textarea select + document.execCommand("copy") (never navigator.clipboard).
import { useMemo, useState } from "react";
import { SITE_URL } from "../../lib/site";
import { buildEventSubmissionDraft } from "../../lib/venueOutreachKit";

const S = {
  wrap: {
    marginTop: 14,
    paddingTop: 14,
    borderTop: "1px solid #26313b",
  },
  toggleBtn: {
    minHeight: 44,
    padding: "0 16px",
    borderRadius: 999,
    border: "1px solid #f6a36c",
    background: "rgba(249,115,22,0.12)",
    color: "#fde2c9",
    fontSize: 13.5,
    fontWeight: 750,
    cursor: "pointer",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
    gap: 10,
    marginTop: 12,
  },
  label: {
    display: "block",
    fontSize: 11.5,
    fontWeight: 800,
    letterSpacing: "0.08em",
    textTransform: "uppercase",
    color: "#9aa6b3",
    marginBottom: 4,
  },
  input: {
    width: "100%",
    boxSizing: "border-box",
    minHeight: 42,
    padding: "8px 12px",
    borderRadius: 10,
    border: "1px solid #2f3c4a",
    background: "#040810",
    color: "#ffffff",
    fontSize: 15,
  },
  textarea: {
    display: "block",
    width: "100%",
    boxSizing: "border-box",
    minHeight: 92,
    resize: "vertical",
    background: "#040810",
    color: "#e2e8f0",
    border: "1px solid #26313b",
    borderRadius: 10,
    padding: 10,
    fontSize: 14,
    fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
    lineHeight: 1.45,
    marginTop: 4,
  },
  row: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    gap: 8,
    marginTop: 12,
  },
  primary: {
    display: "inline-flex",
    alignItems: "center",
    minHeight: 44,
    padding: "0 16px",
    borderRadius: 999,
    border: 0,
    background: "#F97316",
    color: "#0D1117",
    fontSize: 13.5,
    fontWeight: 800,
    textDecoration: "none",
    cursor: "pointer",
  },
  outline: {
    display: "inline-flex",
    alignItems: "center",
    minHeight: 44,
    padding: "0 14px",
    borderRadius: 999,
    border: "1px solid #f6a36c",
    background: "transparent",
    color: "#fde2c9",
    fontSize: 13.5,
    fontWeight: 700,
    textDecoration: "none",
    cursor: "pointer",
  },
  status: {
    fontSize: 13,
    color: "#86EFAC",
  },
};

export default function EventSubmitKitClient() {
  const [open, setOpen] = useState(false);
  const [eventName, setEventName] = useState("");
  const [organizer, setOrganizer] = useState("");
  const [city, setCity] = useState("");
  const [dates, setDates] = useState("");
  const [admission, setAdmission] = useState("Free");
  const [officialUrl, setOfficialUrl] = useState("");
  const [notes, setNotes] = useState("");
  const [status, setStatus] = useState("");

  const draft = useMemo(
    () =>
      buildEventSubmissionDraft({
        eventName,
        organizer,
        city,
        dates,
        admission,
        officialUrl,
        notes,
        siteUrl: SITE_URL,
      }),
    [eventName, organizer, city, dates, admission, officialUrl, notes]
  );

  function copyField(fieldId, okMessage) {
    const el = document.getElementById(fieldId);
    let copied = false;
    if (el) {
      el.focus();
      el.select();
      try {
        el.setSelectionRange(0, el.value.length);
      } catch {
        /* older iOS */
      }
      try {
        copied = document.execCommand("copy") === true;
      } catch {
        copied = false;
      }
    }
    setStatus(copied ? okMessage : "Selected. Copy with your keyboard or long press.");
  }

  return (
    <div style={S.wrap} data-event-submit-kit="">
      <button
        type="button"
        style={S.toggleBtn}
        aria-expanded={open}
        onClick={() => {
          setOpen((v) => !v);
          setStatus("");
        }}
      >
        {open ? "Hide quick event submission builder" : "Build submission & Gmail draft here"}
      </button>

      {open ? (
        <div>
          <div style={S.grid}>
            <div>
              <label htmlFor="wf-ev-name" style={S.label}>Event name</label>
              <input id="wf-ev-name" type="text" value={eventName} onChange={(e) => setEventName(e.target.value)} placeholder="e.g. St. Pete Pier Market" style={S.input} />
            </div>
            <div>
              <label htmlFor="wf-ev-org" style={S.label}>Organizer</label>
              <input id="wf-ev-org" type="text" value={organizer} onChange={(e) => setOrganizer(e.target.value)} placeholder="City, chamber, or nonprofit" style={S.input} />
            </div>
            <div>
              <label htmlFor="wf-ev-city" style={S.label}>City &amp; venue</label>
              <input id="wf-ev-city" type="text" value={city} onChange={(e) => setCity(e.target.value)} placeholder="St. Petersburg, FL" style={S.input} />
            </div>
            <div>
              <label htmlFor="wf-ev-dates" style={S.label}>Date(s) &amp; start time</label>
              <input id="wf-ev-dates" type="text" value={dates} onChange={(e) => setDates(e.target.value)} placeholder="Jan 18, 2027 at 10:00 AM" style={S.input} />
            </div>
            <div>
              <label htmlFor="wf-ev-admission" style={S.label}>Admission</label>
              <select id="wf-ev-admission" value={admission} onChange={(e) => setAdmission(e.target.value)} style={S.input}>
                <option value="Free">Free admission</option>
                <option value="Ticketed">Ticketed event</option>
                <option value="Free with optional paid activities">Free entry, optional paid activities</option>
              </select>
            </div>
            <div>
              <label htmlFor="wf-ev-url" style={S.label}>Official event page URL</label>
              <input id="wf-ev-url" type="url" value={officialUrl} onChange={(e) => setOfficialUrl(e.target.value)} placeholder="https://..." style={S.input} />
            </div>
          </div>

          <div style={{ marginTop: 10 }}>
            <label htmlFor="wf-ev-notes" style={S.label}>Parking, route, or viewing notes (optional)</label>
            <input id="wf-ev-notes" type="text" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Waterfront viewing spots, free garage, rain plan" style={S.input} />
          </div>

          <div style={S.row}>
            <a href={draft.gmailHref} target="_blank" rel="noopener noreferrer" style={S.primary}>
              Send via Gmail Web
            </a>
            <a href={draft.mailtoHref} style={S.outline}>
              Open default email app
            </a>
            <button
              type="button"
              style={S.outline}
              onClick={() => copyField("wf-ev-draft-body", "Submission text copied. Paste into any email to hello@gowayfind.com.")}
            >
              Copy submission text
            </button>
          </div>

          <div style={{ marginTop: 12 }}>
            <label htmlFor="wf-ev-draft-body" style={S.label}>Formatted submission (for hello@gowayfind.com)</label>
            <textarea id="wf-ev-draft-body" readOnly value={draft.body} style={S.textarea} onFocus={(e) => e.target.select()} />
          </div>

          <div style={{ marginTop: 12 }}>
            <label htmlFor="wf-ev-backlink-html" style={S.label}>Optional calendar link for your event website</label>
            <textarea id="wf-ev-backlink-html" readOnly value={draft.calendarHtml} style={{ ...S.textarea, minHeight: 62 }} onFocus={(e) => e.target.select()} />
            <div style={S.row}>
              <button
                type="button"
                style={S.outline}
                onClick={() => copyField("wf-ev-backlink-html", "Calendar HTML link copied.")}
              >
                Copy calendar HTML link
              </button>
              <span role="status" aria-live="polite" style={S.status}>{status}</span>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
