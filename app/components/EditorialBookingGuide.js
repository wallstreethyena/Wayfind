"use client";
// app/components/EditorialBookingGuide.js — "How to get a table: Gulf Coast
// Michelin" (owner Phase 3G, Dec 10 2026). Six tabs and a filter bar over rows
// built server side from the venue records (lib/editorialIndex.js bookingView),
// so held facts never reach this file. Every Book button goes to the venue's
// own reservations or ordering page.
import { useMemo, useState } from "react";
import styles from "./EditorialIndex.module.css";

const DAYS = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"];

function Row({ row, asOf }) {
  return (
    <li className={styles.bookRow}>
      <div className={styles.bookHead}>
        <div>
          <h4 className={styles.bookName}>{row.name}</h4>
          <p className={styles.bookCity}>{row.city}</p>
        </div>
        {row.badge ? <a className={`${styles.badge} ${styles.badgeMichelin}`} href={row.badge.url} target="_blank" rel="noopener nofollow">{row.badge.label}</a> : null}
      </div>
      {row.lines.length ? <ul className={styles.bookLines}>{row.lines.map((l) => <li key={l}>{l}</li>)}</ul> : null}
      <div className={styles.bookFoot}>
        <a className={styles.bookBtn} href={row.url} target="_blank" rel="noopener nofollow">{row.section === "pickup" || row.platformKey === "walk-in" ? "See hours and order" : "Book"}</a>
        <span className={styles.asOf}>{asOf}</span>
      </div>
    </li>
  );
}

export default function EditorialBookingGuide({ tabs, rows, cities, platforms, asOf, policyNote, updatedLabel }) {
  const [tab, setTab] = useState(tabs[0].key);
  const [city, setCity] = useState("");
  const [platform, setPlatform] = useState("");
  const [walkIns, setWalkIns] = useState(false);
  const [ahead, setAhead] = useState(false);
  const filtered = useMemo(() => rows.filter((r) =>
    (!city || r.city === city) && (!platform || r.platformKey === platform) && (!walkIns || r.walkInsOk) && (!ahead || r.booksAhead30)), [rows, city, platform, walkIns, ahead]);
  const current = tabs.find((t) => t.key === tab) || tabs[0];
  const inTab = tab === "closed" ? filtered : tab === "parking" ? filtered.filter((r) => r.parking) : filtered.filter((r) => r.section === tab);

  return (
    <section className={styles.bookingGuide} aria-labelledby="booking-guide-title">
      <h2 id="booking-guide-title" className={styles.h2}>How to get a table: Gulf Coast Michelin</h2>
      <p className={styles.sub}>Who to book, when, and where you can just walk in.</p>

      <div className={styles.tabs} role="tablist" aria-label="Booking guide sections">
        {tabs.map((t) => (
          <button key={t.key} type="button" role="tab" id={`bg-tab-${t.key}`} aria-controls="bg-panel" aria-selected={tab === t.key} className={tab === t.key ? `${styles.tab} ${styles.tabOn}` : styles.tab} onClick={() => setTab(t.key)}>
            {t.label}
          </button>
        ))}
      </div>

      <div className={styles.filterBar} aria-label="Filter the booking guide">
        <label className={styles.filter} htmlFor="bg-city">
          <span>City</span>
          <select id="bg-city" value={city} onChange={(e) => setCity(e.target.value)}>
            <option value="">All</option>
            {cities.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </label>
        <label className={styles.filter} htmlFor="bg-platform">
          <span>Booking</span>
          <select id="bg-platform" value={platform} onChange={(e) => setPlatform(e.target.value)}>
            <option value="">All</option>
            {platforms.map((p) => <option key={p.key} value={p.key}>{p.label}</option>)}
          </select>
        </label>
        <label className={styles.check}>
          <input type="checkbox" checked={walkIns} onChange={(e) => setWalkIns(e.target.checked)} />
          <span>Walk ins OK</span>
        </label>
        <label className={styles.check}>
          <input type="checkbox" checked={ahead} onChange={(e) => setAhead(e.target.checked)} />
          <span>Books 30+ days ahead</span>
        </label>
      </div>

      <div id="bg-panel" role="tabpanel" aria-labelledby={`bg-tab-${current.key}`} className={styles.tabPanel}>
        <p className={styles.tabBlurb}>{current.blurb}</p>
        {inTab.length === 0 ? (
          <p className={styles.empty}>No places match these filters in this section.</p>
        ) : tab === "closed" ? (
          <div className={styles.tableWrap}>
            <table className={styles.table}>
              <thead><tr><th scope="col">Restaurant</th><th scope="col">Closed</th></tr></thead>
              <tbody>
                {inTab.map((r) => (
                  <tr key={r.id}>
                    <th scope="row">{r.name}<span className={styles.tableCity}>{r.city}</span></th>
                    <td>{r.closedDays == null ? "Check with the restaurant" : r.closedDays.length === 0 ? "Open daily" : r.closedDays.slice().sort((a, b) => DAYS.indexOf(a) - DAYS.indexOf(b)).join(", ")}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : tab === "parking" ? (
          <ul className={styles.parkingList}>
            {inTab.map((r) => <li key={r.id}><strong>{r.name}</strong> <span className={styles.tableCity}>{r.city}</span><p>{r.parking}</p></li>)}
          </ul>
        ) : (
          <ul className={styles.bookList}>{inTab.map((r) => <Row key={r.id} row={r} asOf={asOf} />)}</ul>
        )}
      </div>
      <p className={styles.policy}>{updatedLabel}. {policyNote}</p>
    </section>
  );
}
