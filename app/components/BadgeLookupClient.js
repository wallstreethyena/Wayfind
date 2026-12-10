"use client";
// app/components/BadgeLookupClient.js — instant venue finder for /badge.
// Filters server-loaded verified Florida places by name or city in memory
// (zero network calls, zero Google spend) AND accepts a pasted Wayfind
// /places/{slug} URL, slug, or Place ID via parseBadgeLookupInput().
import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { filterBadgeDirectory, parseBadgeLookupInput } from "../../lib/topRatedBadge";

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
  form: {
    display: "flex",
    flexWrap: "wrap",
    gap: 10,
  },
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
  hint: {
    margin: "10px 0 0",
    fontSize: 13,
    color: "#9aa6b3",
    lineHeight: 1.5,
  },
  error: {
    margin: "10px 0 0",
    fontSize: 13.5,
    color: "#FCA5A5",
    fontWeight: 600,
  },
  directBar: {
    marginTop: 14,
    padding: "12px 14px",
    borderRadius: 12,
    border: "1px solid rgba(249, 115, 22, 0.45)",
    background: "rgba(249, 115, 22, 0.1)",
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  directText: {
    margin: 0,
    fontSize: 14,
    color: "#fde2c9",
    fontWeight: 650,
  },
  directLink: {
    display: "inline-flex",
    alignItems: "center",
    minHeight: 40,
    padding: "0 14px",
    borderRadius: 999,
    background: "#F97316",
    color: "#0D1117",
    fontWeight: 800,
    fontSize: 13.5,
    textDecoration: "none",
  },
  listHead: {
    margin: "18px 0 10px",
    fontSize: 12.5,
    fontWeight: 750,
    color: "#9aa6b3",
    textTransform: "uppercase",
    letterSpacing: "0.06em",
  },
  list: {
    listStyle: "none",
    margin: 0,
    padding: 0,
    display: "grid",
    gap: 8,
  },
  row: {
    display: "flex",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    padding: "12px 14px",
    borderRadius: 12,
    border: "1px solid #1e293b",
    background: "#040810",
  },
  name: {
    margin: 0,
    fontSize: 15,
    fontWeight: 750,
    color: "#ffffff",
  },
  meta: {
    margin: "2px 0 0",
    fontSize: 13,
    color: "#9aa6b3",
  },
  checkLink: {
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
    whiteSpace: "nowrap",
  },
  empty: {
    margin: "14px 0 0",
    fontSize: 14,
    color: "#c3ccd5",
    lineHeight: 1.55,
  },
  inlineLink: {
    color: "#fde68a",
    fontWeight: 700,
    textDecoration: "underline",
    textDecorationColor: "rgba(253, 230, 138, 0.45)",
    textUnderlineOffset: 4,
  },
};

export default function BadgeLookupClient({ places }) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [feedback, setFeedback] = useState("");

  const directTarget = useMemo(() => {
    const trimmed = query.trim();
    if (!trimmed) return null;
    if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith("/") || /^ChIJ[A-Za-z0-9_-]{10,}$/.test(trimmed)) {
      return parseBadgeLookupInput(trimmed);
    }
    return null;
  }, [query]);

  const matches = useMemo(() => filterBadgeDirectory(places, query, 14), [places, query]);

  function handleSubmit(e) {
    e.preventDefault();
    setFeedback("");
    const parsed = parseBadgeLookupInput(query);
    if (parsed && (/^https?:\/\//i.test(query.trim()) || query.trim().startsWith("/") || matches.length === 0)) {
      router.push(parsed.badgeHref);
      return;
    }
    if (matches.length > 0) {
      const top = matches[0];
      router.push(`/badge/${encodeURIComponent(top.segment || top.id)}`);
      return;
    }
    setFeedback("Enter a Florida venue name, city, or paste your full gowayfind.com/places/... link.");
  }

  return (
    <div style={S.box}>
      <label htmlFor="wf-badge-lookup-input" style={S.label}>
        Find your Florida venue or paste your Wayfind URL
      </label>
      <form onSubmit={handleSubmit} style={S.form}>
        <input
          id="wf-badge-lookup-input"
          type="search"
          value={query}
          onChange={(e) => {
            setQuery(e.target.value);
            if (feedback) setFeedback("");
          }}
          placeholder="Search venue name, Florida city, or paste gowayfind.com/places/..."
          style={S.input}
          autoComplete="off"
        />
        <button type="submit" style={S.btn}>
          Check eligibility
        </button>
      </form>
      <p style={S.hint}>
        Checks live merit eligibility with zero sign up. Works for any verified Florida restaurant, beach, museum, attraction, or local spot on Wayfind.
      </p>
      {feedback ? <p role="alert" style={S.error}>{feedback}</p> : null}

      {directTarget ? (
        <div style={S.directBar}>
          <p style={S.directText}>Direct Wayfind link recognized: {directTarget.placeHref}</p>
          <a href={directTarget.badgeHref} style={S.directLink}>
            Open badge page →
          </a>
        </div>
      ) : null}

      <p style={S.listHead}>
        {query.trim()
          ? `Matching Florida venues (${matches.length})`
          : `Browse Florida venues (${places.length} indexed)`}
      </p>

      {matches.length > 0 ? (
        <ul style={S.list}>
          {matches.map((p) => (
            <li key={p.id} style={S.row}>
              <div>
                <p style={S.name}>{p.name}</p>
                <p style={S.meta}>
                  {[p.city, p.category].filter(Boolean).join(" · ") || "Florida"}
                </p>
              </div>
              <a href={`/badge/${encodeURIComponent(p.segment || p.id)}`} style={S.checkLink}>
                Check badge →
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p style={S.empty}>
          No instant match in this preview list. You can still paste your full{" "}
          <code>gowayfind.com/places/...</code> link above, browse the{" "}
          <a href="/places" style={S.inlineLink}>Florida places directory</a>, or email{" "}
          <a href="mailto:hello@gowayfind.com" style={S.inlineLink}>hello@gowayfind.com</a>{" "}
          for a free listing check.
        </p>
      )}
    </div>
  );
}
